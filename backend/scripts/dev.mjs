#!/usr/bin/env node
/**
 * ECar Stations — one-command local launcher.
 *
 *   npm start            (or double-click start.bat on Windows)
 *
 * First run: installs what is missing (Composer packages, .env, app key, dashboard packages),
 * starts MySQL if it is a local XAMPP one, creates the database and loads the data.
 * Every run: starts the API, the scheduler that drives the charging simulator and the
 * dashboard, waits until they answer, prints the URLs and opens the browser.
 * Admin 2FA codes, driver OTPs and confirmation links that Laravel writes to the log are
 * printed in this window as [codes] lines, so there is no need to open laravel.log.
 *
 * Needs only Node 20+ and PHP 8.3+ (Composer too on the very first run). No npm packages.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, copyFileSync, readFileSync, readdirSync, statSync, openSync, readSync, closeSync } from 'node:fs'
import net from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WIN = process.platform === 'win32'

// ---------------------------------------------------------------------------- options
const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const value = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : fallback
}

if (flag('help') || flag('h')) {
  console.log(`
ECar Stations launcher

  npm start [-- options]        (Windows: start.bat [options])

  --no-open        do not open the browser
  --no-demo        first run only: skip the demo data (30 drivers, 60 days of activity)
  --live           start a few demo charging sessions once everything is up (php artisan demo:live)
  --api-only       do not start the dashboard
  --verbose        also show every API request and scheduler tick
  --setup-only     do the first-run setup, then exit
  --stop-db        stop the XAMPP MySQL that this launcher started
  --api-port=8000  --web-port=5173
`)
  process.exit(0)
}

const OPEN = !flag('no-open')
const DEMO = !flag('no-demo')
const VERBOSE = flag('verbose')
const API_ONLY = flag('api-only')
const API_PORT = Number(value('api-port', 8000))
const WEB_PORT = Number(value('web-port', 5173))

// ---------------------------------------------------------------------------- output
const ansi = (code) => (process.stdout.isTTY ? (s) => `\x1b[${code}m${s}\x1b[0m` : (s) => s)
const paint = { api: ansi(36), scheduler: ansi(33), dashboard: ansi(35), stripe: ansi(34), codes: ansi('1;32'), ecar: ansi(2) }
const dim = ansi(2)
const bold = ansi(1)
const red = ansi(31)
const green = ansi(32)

const say = (name, text) => process.stdout.write(`${paint[name](`[${name}]`.padEnd(12))} ${text}\n`)
const info = (text) => say('ecar', text)
const fail = (text, code = 1) => {
  process.stderr.write(`\n${red('✖')} ${text}\n\n`)
  process.exit(code)
}

// ---------------------------------------------------------------------------- helpers
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function parseEnv(file) {
  const out = {}
  if (!existsSync(file)) return out
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = raw.match(/^\s*([A-Za-z_][A-Za-z0-9_.]*)\s*=\s*(.*?)\s*$/)
    if (!m) continue
    let v = m[2]
    if (/^".*"$|^'.*'$/.test(v)) v = v.slice(1, -1)
    else v = v.replace(/\s+#.*$/, '')
    out[m[1]] = v === 'null' ? '' : v
  }
  return out
}

// The settings this script reads. Like Laravel, a real environment variable beats the .env file.
const ENV_KEYS = ['APP_ENV', 'APP_KEY', 'DB_CONNECTION', 'DB_HOST', 'DB_PORT', 'DB_DATABASE', 'DB_USERNAME', 'DB_PASSWORD', 'STRIPE_SECRET', 'STRIPE_WEBHOOK_SECRET']
let env = {}
function loadEnv() {
  env = parseEnv(join(ROOT, '.env'))
  for (const key of ENV_KEYS) if (process.env[key] !== undefined) env[key] = process.env[key]
}

/** Run a command and capture its output. `command` is one string when `shell` is true. */
function capture(command, commandArgs = [], opts = {}) {
  const r = spawnSync(command, commandArgs, { cwd: ROOT, encoding: 'utf8', windowsHide: true, ...opts })
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

/** Run a command with its output shown as it happens (installs, migrations). */
function runLive(title, command, commandArgs = [], opts = {}) {
  info(title)
  const r = spawnSync(command, commandArgs, { cwd: ROOT, stdio: 'inherit', windowsHide: true, ...opts })
  if (r.status !== 0) fail(`"${title.replace(/…$/, '')}" failed (exit code ${r.status ?? r.error?.code}). Scroll up to see why.`)
}

const canConnect = (host, port, timeout = 800) =>
  new Promise((done) => {
    const socket = net.connect({ host, port })
    const finish = (ok) => (socket.destroy(), done(ok))
    socket.setTimeout(timeout, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })

const portInUse = async (port) => (await canConnect('127.0.0.1', port)) || (await canConnect('::1', port))

async function freePort(wanted) {
  for (let port = wanted; port < wanted + 20; port++) if (!(await portInUse(port))) return port
  return fail(`No free port found near ${wanted}. Close the other copy of the app and try again.`)
}

async function waitFor(label, url, seconds = 90) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2500) })
      if (res.status < 500) return true
    } catch {
      /* not up yet */
    }
    await sleep(500)
  }
  info(red(`${label} did not answer at ${url} within ${seconds}s — see its [${label}] lines above.`))
  return false
}

// ---------------------------------------------------------------------------- 1. tools
const DASH = [process.env.ECAR_DASHBOARD, join(ROOT, 'dashboard'), join(ROOT, '..', 'dashboard')]
  .filter(Boolean)
  .map((p) => resolve(p))
  .find((p) => existsSync(join(p, 'package.json')))
const withDashboard = !API_ONLY && !!DASH

function checkTools() {
  const probe = "echo PHP_VERSION, '|', implode(',', array_filter(['pdo_mysql', 'mbstring', 'openssl', 'curl', 'fileinfo', 'xml', 'zip'], fn ($e) => ! extension_loaded($e)));"
  const php = capture('php', ['-r', probe])
  if (!php.ok) fail('PHP was not found. Install PHP 8.3+ and make sure `php -v` works in a terminal (XAMPP users: add C:\\xampp\\php to PATH).')
  const parsed = php.out.match(/(\d+\.\d+\.\d+\S*?)\|(.*)$/m)
  if (!parsed) fail(`PHP answered something unexpected:
${php.out}`)
  const [, version, missing] = parsed
  const [major, minor] = version.split('.').map(Number)
  if (major < 8 || (major === 8 && minor < 3)) fail(`PHP 8.3 or newer is required — found ${version}.`)
  if (missing) fail(`These PHP extensions are off: ${missing.replaceAll(',', ', ')}. Enable them in php.ini (remove the ; before extension=...), then run this again.`)
  if (withDashboard && Number(process.versions.node.split('.')[0]) < 20) fail(`Node 20.19+ is needed for the dashboard — found ${process.versions.node}.`)
}

// ---------------------------------------------------------------------------- 2. project files
function prepareProject() {
  if (!existsSync(join(ROOT, 'vendor', 'autoload.php'))) {
    if (!capture('composer --version', [], { shell: true }).ok) fail('Composer is needed once, to download the PHP packages: https://getcomposer.org/download/')
    runLive('First run — installing the PHP packages (composer install)…', 'composer install --no-interaction --prefer-dist', [], { shell: true })
  }

  if (!existsSync(join(ROOT, '.env'))) {
    copyFileSync(join(ROOT, '.env.example'), join(ROOT, '.env'))
    info('Created .env from .env.example')
  }
  loadEnv()

  if (!env.APP_KEY) {
    runLive('Generating the application key…', 'php', ['artisan', 'key:generate', '--force'])
    loadEnv()
  }

  if (env.APP_ENV && env.APP_ENV !== 'local') {
    fail(`APP_ENV is "${env.APP_ENV}". This launcher is for a local machine only (APP_ENV=local) — it migrates and seeds the database.`)
  }

  if (withDashboard) {
    if (!existsSync(join(DASH, '.env')) && existsSync(join(DASH, '.env.example'))) {
      copyFileSync(join(DASH, '.env.example'), join(DASH, '.env'))
      info('Created the dashboard .env from .env.example')
    }
    if (!existsSync(join(DASH, 'node_modules', 'vite'))) {
      runLive('First run — installing the dashboard packages (npm install)…', 'npm install --no-audit --no-fund', [], { cwd: DASH, shell: true })
    }
  }
}

// ---------------------------------------------------------------------------- 3. database server
function findXampp() {
  const roots = [process.env.XAMPP_DIR, 'C:\\xampp', 'D:\\xampp', 'E:\\xampp', join(process.env.ProgramFiles ?? 'C:\\Program Files', 'xampp')].filter(Boolean)
  return roots.find((r) => existsSync(join(r, 'mysql', 'bin', 'mysqld.exe')))
}

async function ensureDatabaseServer() {
  if (!['mysql', 'mariadb'].includes(env.DB_CONNECTION || 'mysql')) return
  const host = env.DB_HOST || '127.0.0.1'
  const port = Number(env.DB_PORT || 3306)
  if (await canConnect(host, port, 1500)) return

  const xampp = WIN && ['127.0.0.1', 'localhost', '::1'].includes(host) ? findXampp() : null
  if (!xampp) {
    fail(
      `MySQL is not reachable at ${host}:${port}.\n` +
        (WIN
          ? '  Start it from the XAMPP Control Panel (MySQL → Start), then run this again.'
          : '  Start your MySQL/MariaDB server (for example: sudo systemctl start mysql), then run this again.'),
    )
  }

  info(`MySQL is not running — starting the XAMPP one (${join(xampp, 'mysql')})…`)
  spawn(join(xampp, 'mysql', 'bin', 'mysqld.exe'), [`--defaults-file=${join(xampp, 'mysql', 'bin', 'my.ini')}`, '--standalone'], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  }).unref()

  for (let i = 0; i < 60; i++) {
    if (await canConnect('127.0.0.1', port, 1000)) {
      info(green('MySQL is up.') + dim('  It keeps running after you stop this launcher; stop it with `npm run stop-db` or the XAMPP Control Panel.'))
      return
    }
    await sleep(500)
  }
  fail(`MySQL did not start. Start it from the XAMPP Control Panel to see the error (is port ${port} used by another MySQL?).`)
}

function stopDatabaseServer() {
  const xampp = WIN ? findXampp() : null
  if (!xampp) fail('--stop-db only works with the XAMPP MySQL on Windows.')
  const r = capture(join(xampp, 'mysql', 'bin', 'mysqladmin.exe'), ['--user=root', ...(env.DB_PASSWORD ? [`--password=${env.DB_PASSWORD}`] : []), 'shutdown'])
  if (!r.ok) fail(`Could not stop MySQL: ${r.out}`)
  info('MySQL stopped.')
}

/** `php artisan app:install`: migrations (creating the database if needed) and the starting data on a new one. */
function prepareDatabase() {
  info('Preparing the database…')
  const r = capture('php', ['artisan', 'app:install', '--no-ansi', ...(DEMO ? ['--demo'] : [])], { maxBuffer: 32 * 1024 * 1024 })
  if (!r.ok) fail(`Preparing the database failed:\n\n${r.out}`)
  for (const raw of r.out.split(/\r?\n/)) {
    const line = raw.trim()
    const note = line.match(/^INFO\s+(.*?)\.?$/)
    if (note && !/^Seeding database/.test(note[1])) info(`  ${note[1]}`)
    else if (/^Demo data seeded/.test(line)) info(`  ${line}`)
  }
}

// ---------------------------------------------------------------------------- 4. long-running processes
const children = new Map() // name -> { child, restarts, startedAt, spec }
let stopping = false

function pipeLines(stream, onLine) {
  let buffer = ''
  stream.setEncoding('utf8')
  stream.on('data', (chunk) => {
    buffer += chunk
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop()
    lines.forEach(onLine)
  })
  stream.on('end', () => buffer && onLine(buffer))
}

// Lines that only say "a request happened" or "a scheduled task ran" are hidden unless --verbose.
const noise = {
  api: [/^\s*\d{4}-\d\d-\d\d \d\d:\d\d:\d\d \S+ \.+ ~ [\d.]+m?s\s*$/, /Server running on \[/, /Press Ctrl\+C to stop the server/, /^\s*$/],
  scheduler: [/Running scheduled tasks/, /Running \[.*\].*DONE\s*$/, /^\s*$/],
  dashboard: [/^\s*$/],
  stripe: [],
}
const isNoise = (name, line) => !VERBOSE && (noise[name] ?? []).some((re) => re.test(line))

function start(name, command, commandArgs, { cwd = ROOT, env: extraEnv = {} } = {}) {
  const entry = children.get(name) ?? { restarts: 0 }
  const child = spawn(command, commandArgs, {
    cwd,
    env: { ...process.env, ...extraEnv, FORCE_COLOR: '0', NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    detached: !WIN, // own process group on macOS/Linux so the whole tree can be stopped
  })
  Object.assign(entry, { child, startedAt: Date.now(), spec: [name, command, commandArgs, { cwd, env: extraEnv }] })
  children.set(name, entry)

  const onLine = (line) => {
    const clean = line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
    if (!isNoise(name, clean)) say(name, clean)
  }
  pipeLines(child.stdout, onLine)
  pipeLines(child.stderr, onLine)

  child.on('error', (err) => say(name, red(`could not start: ${err.message}`)))
  child.on('exit', (code, signal) => {
    if (stopping) return
    if (Date.now() - entry.startedAt > 60_000) entry.restarts = 0
    say(name, red(`stopped (${signal ?? `exit code ${code}`})`))
    if (entry.restarts >= 3) {
      info(red(`${name} keeps stopping — shutting everything down.`))
      shutdown(1)
      return
    }
    entry.restarts += 1
    say(name, dim(`restarting (${entry.restarts}/3)…`))
    setTimeout(() => !stopping && start(...entry.spec), 1500)
  })
}

function killTree(child) {
  if (!child?.pid || child.exitCode !== null) return
  try {
    if (WIN) spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore', windowsHide: true })
    else process.kill(-child.pid, 'SIGTERM')
  } catch {
    /* already gone */
  }
}

function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  process.stdout.write('\n')
  info('Stopping…')
  for (const { child } of children.values()) killTree(child)
  info('Everything stopped. Start it again any time with: npm start')
  process.exit(code)
}

// ---------------------------------------------------------------------------- 5. [codes] — sign-in codes from the log
function watchLog() {
  const file = join(ROOT, 'storage', 'logs', 'laravel.log')
  const size = () => (existsSync(file) ? statSync(file).size : 0)
  let offset = size()
  let carry = ''
  let recipient = ''
  let announced = new Set()

  const handle = (line) => {
    if (/^\[\d{4}-\d\d-\d\d[ T]/.test(line)) {
      recipient = ''
      announced = new Set()
    }
    const to = line.match(/^To: (?:.*<)?([\w.+-]+@[\w.-]+)>?\s*$/i)
    if (to) recipient = to[1]

    let m = line.match(/OTP for (\S+): (\d{4,8})/)
    if (m) return say('codes', `${bold(m[2])}   ${dim(`driver OTP for ${m[1]}`)}`)

    m = line.match(/^Your verification code is: (\d{4,8})\s*$/)
    if (m && !announced.has(m[1])) {
      announced.add(m[1])
      return say('codes', `${bold(m[1])}   ${dim(`dashboard 2FA code${recipient ? ` for ${recipient}` : ''}`)}`)
    }

    m = line.match(/(https?:\/\/[\w.:-]+\/[\w\-./]*verify-email\/\d+\/\w+\?[\w\-.~%+=&]+)/)
    if (m && !announced.has('link')) {
      announced.add('link')
      say('codes', `${dim('confirm the new staff email:')} ${m[1]}`)
    }
  }

  setInterval(() => {
    const now = size()
    if (now < offset) offset = 0 // the log was cleared
    if (now === offset) return
    const fd = openSync(file, 'r')
    try {
      const buffer = Buffer.alloc(Math.min(now - offset, 2_000_000))
      const read = readSync(fd, buffer, 0, buffer.length, offset)
      offset += read
      const lines = (carry + buffer.toString('utf8', 0, read)).split(/\r?\n/)
      carry = lines.pop()
      lines.forEach(handle)
    } finally {
      closeSync(fd)
    }
  }, 700).unref()
}

// ---------------------------------------------------------------------------- 6. Stripe CLI (optional)
function findStripeCli() {
  if (process.env.STRIPE_CLI && existsSync(process.env.STRIPE_CLI)) return process.env.STRIPE_CLI
  const onPath = capture(WIN ? 'where' : 'which', ['stripe'])
  if (onPath.ok) return onPath.out.split(/\r?\n/)[0]
  if (WIN) {
    for (const base of ['C:\\strip', 'C:\\stripe']) {
      if (!existsSync(base)) continue
      const hit = [base, ...readdirSync(base).map((d) => join(base, d))].map((d) => join(d, 'stripe.exe')).find(existsSync)
      if (hit) return hit
    }
  }
  return null
}

// ---------------------------------------------------------------------------- main
async function main() {
  if (flag('stop-db')) {
    loadEnv()
    stopDatabaseServer()
    return
  }

  console.log(`\n${bold('ECar Stations')} ${dim('· local launcher')}\n`)
  checkTools()
  prepareProject()
  await ensureDatabaseServer()
  prepareDatabase()
  if (flag('setup-only')) {
    info(green('Setup finished.') + ' Start the app with: npm start')
    return
  }

  const apiPort = await freePort(API_PORT)
  const webPort = withDashboard ? await freePort(WEB_PORT) : null
  const apiUrl = `http://localhost:${apiPort}`
  const webUrl = withDashboard ? `http://localhost:${webPort}` : null
  if (apiPort !== API_PORT) info(`Port ${API_PORT} is busy — the API uses ${apiPort} instead.`)
  if (withDashboard && webPort !== WEB_PORT) info(`Port ${WEB_PORT} is busy — the dashboard uses ${webPort} instead.`)

  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(signal, () => shutdown(0))
  process.on('exit', () => {
    for (const { child } of children.values()) killTree(child)
  })
  process.on('uncaughtException', (err) => {
    process.stderr.write(`\n${red('✖')} ${err?.stack ?? err}\n`)
    shutdown(1)
  })
  // Typing "q" and Enter also stops everything (and lets a parent process do it by writing to stdin).
  let typed = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (chunk) => {
    typed += chunk
    const lines = typed.split(/\r?\n/)
    typed = lines.pop()
    if (lines.some((l) => /^\s*(q|quit|exit|stop)\s*$/i.test(l))) shutdown(0)
  })
  process.stdin.on('error', () => {})
  process.stdin.unref?.()

  watchLog()

  start('api', 'php', ['artisan', 'serve', '--host=127.0.0.1', `--port=${apiPort}`], { env: { APP_URL: apiUrl } })
  // A scheduler that was killed mid-task can leave its overlap lock behind; clear it first.
  capture('php', ['artisan', 'schedule:clear-cache'])
  start('scheduler', 'php', ['artisan', 'schedule:work'])
  if (withDashboard) {
    start('dashboard', process.execPath, [join(DASH, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(webPort), '--strictPort'], {
      cwd: DASH,
      env: { API_PROXY: apiUrl },
    })
  }

  const stripe = env.STRIPE_SECRET && env.STRIPE_WEBHOOK_SECRET ? findStripeCli() : null
  if (stripe) start('stripe', stripe, ['listen', '--forward-to', `localhost:${apiPort}/api/v1/stripe/webhook`])
  else if (env.STRIPE_SECRET) info(dim('Stripe is configured but the Stripe CLI was not found, so webhooks will not arrive (put `stripe` on PATH or set STRIPE_CLI).'))

  const apiUp = await waitFor('api', `${apiUrl}/up`)
  const webUp = withDashboard ? await waitFor('dashboard', `${webUrl}/`) : true
  if (!apiUp || !webUp) {
    shutdown(1)
    return
  }

  if (flag('live')) {
    const r = capture('php', ['artisan', 'demo:live'])
    info(r.ok ? 'Started demo charging sessions — watch them climb on the dashboard.' : red(`demo:live: ${r.out.split('\n').pop()}`))
  }

  const line = '─'.repeat(64)
  console.log(`
${green('✔')} ${bold('ECar Stations is running')}
${dim(line)}
  ${withDashboard ? `Dashboard   ${bold(webUrl)}` : 'Dashboard   (not started: --api-only)'}
  API         ${apiUrl}/api/v1        docs  ${apiUrl}/docs/index.html
  Sign in     admin@ecarstations.test  /  password
              the 6-digit 2FA code appears below as a [codes] line
${dim(line)}
  Stop everything with Ctrl+C.${VERBOSE ? '' : dim('   (add --verbose to see every request)')}
`)

  if (OPEN) {
    const target = withDashboard ? webUrl : `${apiUrl}/docs/index.html`
    if (WIN) spawn('cmd.exe', ['/c', 'start', '', target], { detached: true, stdio: 'ignore', windowsHide: true }).unref()
    else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [target], { detached: true, stdio: 'ignore' }).unref()
  }
}

main().catch((err) => {
  process.stderr.write(`\n${red('✖')} ${err?.stack ?? err}\n`)
  shutdown(1)
})

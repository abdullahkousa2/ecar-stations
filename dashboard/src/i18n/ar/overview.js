// Arabic for the sign-in screen, the overview page and the placeholder page.
// Shared words (Stations, Charging, Power, Energy, EV drivers…) come from core.js.
export default {
  // sign in — credentials step
  'Welcome back': 'مرحباً بعودتك',
  'Sign in with your staff account. We’ll email you a 6‑digit code to finish.':
    'سجّل الدخول بحساب الموظف، وسنرسل إلى بريدك رمزاً من 6 أرقام لإتمام الدخول.',
  'Work email': 'البريد الإلكتروني للعمل',
  Password: 'كلمة المرور',
  'Hide password': 'إخفاء كلمة المرور',
  'Show password': 'إظهار كلمة المرور',
  Continue: 'متابعة',
  'Two-step verification protects every staff account': 'التحقق بخطوتين يحمي كل حسابات الموظفين',

  // sign in — code step
  'New code sent': 'أُرسل رمز جديد',
  'Your previous code no longer works.': 'الرمز السابق لم يعد صالحاً.',
  'Check your email': 'تحقّق من بريدك الإلكتروني',
  'We sent a 6‑digit code to {email}. It expires in 10 minutes.':
    'أرسلنا رمزاً من 6 أرقام إلى {email}. تنتهي صلاحيته خلال 10 دقائق.',
  'Verify and sign in': 'تحقّق وسجّل الدخول',
  'Different account': 'حساب آخر',
  'Sending…': 'جارٍ الإرسال…',
  'Resend in {seconds}s': 'إعادة الإرسال بعد {seconds} ث',
  'Resend code': 'إعادة إرسال الرمز',
  'Local mode:': 'الوضع المحلي:',
  'emails aren’t sent. The code is the last line of the Laravel log — run {command} in {path}.':
    'لا تُرسَل رسائل بريد فعلية. الرمز هو السطر الأخير في سجل Laravel — نفّذ {command} في {path}.',
  'Step {step} of {total}': 'الخطوة {step} من {total}',

  // sign in — hero
  'Network online': 'الشبكة متصلة',
  'Every charger.': 'كل شاحن.',
  'Every session.': 'كل جلسة.',
  'One live view.': 'عرض مباشر واحد.',
  'Up to 150 kW DC fast charging': 'شحن سريع DC حتى 150 kW',
  'Live SOC every 10 seconds': 'قراءة SOC مباشرة كل 10 ثوانٍ',
  'Wallet · Cash · Stripe': 'المحفظة · نقداً · Stripe',
  'Bay 2 · DC': 'الموقف 2 · DC',
  'Auto-stop': 'إيقاف تلقائي',
  'at 80 % SOC': 'عند 80% SOC',

  // overview — greeting
  'Good morning, {name}': 'صباح الخير، {name}',
  'Good afternoon, {name}': 'طاب يومك، {name}',
  'Good evening, {name}': 'مساء الخير، {name}',
  'Here’s what’s happening at {station}.': 'إليك ما يجري في {station}.',
  'Here’s what’s happening across the network.': 'إليك ما يجري في أنحاء الشبكة.',

  // overview — live hero
  'Live station load': 'حمل المحطة المباشر',
  'Live network load': 'حمل الشبكة المباشر',
  'Network overview': 'نظرة عامة على الشبكة',
  'charging now': 'تشحن الآن',
  'kWh this week': 'kWh هذا الأسبوع',
  'revenue this week': 'إيرادات هذا الأسبوع',

  // overview — KPI cards
  'Revenue collected': 'الإيرادات المحصّلة',
  'Paid sessions': 'الجلسات المدفوعة',
  'Energy delivered': 'الطاقة المُسلَّمة',
  'Completed sessions': 'الجلسات المكتملة',
  'Sessions (30 days)': 'الجلسات (30 يوماً)',
  '{count} charging now': '{count} تشحن الآن',
  'No earlier data': 'لا بيانات سابقة',
  'Last 7 complete days compared with the 7 days before': 'آخر 7 أيام مكتملة مقارنةً بالأيام السبعة التي سبقتها',
  '7-day': 'خلال 7 أيام',
  'Drivers at this station': 'السائقون في هذه المحطة',
  '{count} active': '{count} نشط',

  // overview — live sessions
  'Live charging': 'الشحن المباشر',
  'Readings update on their own as the simulator ticks': 'تتحدّث القراءات تلقائياً مع كل نبضة من المحاكي',
  'All sessions': 'كل الجلسات',

  // overview — trend card
  'Last 30 days': 'آخر 30 يوماً',
  '{total} · complete days': '{total} · أيام مكتملة',
  'Chart metric': 'مؤشر المخطط',
  Revenue: 'الإيرادات',
  Sessions: 'الجلسات',
  '1 session': 'جلسة واحدة',
  '{count} sessions': '{count} جلسة',

  // overview — busiest stations
  'Busiest stations': 'المحطات الأكثر نشاطاً',
  'By sessions, last 30 days': 'حسب عدد الجلسات، آخر 30 يوماً',
  'Rankings appear once drivers start charging.': 'يظهر الترتيب بعد أن يبدأ السائقون الشحن.',

  // overview — network strip
  'Chargers in service': 'الشواحن في الخدمة',
  'Upcoming reservations': 'الحجوزات القادمة',
  'Open tickets': 'التذاكر المفتوحة',

  // overview — role without reports or sessions
  'Welcome to the control center': 'مرحباً بك في مركز التحكم',
  'Your role doesn’t include the live overview. Use the menu to open the areas you work in.':
    'دورك لا يشمل النظرة العامة المباشرة. استخدم القائمة لفتح الأقسام التي تعمل عليها.',

  // placeholder page
  '{page} — coming next': '{page} — قريباً',
  'This screen is part of the upcoming build steps. The API behind it is already live.':
    'هذه الشاشة ضمن مراحل البناء القادمة، وواجهة API الخاصة بها تعمل بالفعل.',
}

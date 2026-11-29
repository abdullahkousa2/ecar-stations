import { Route, Routes } from 'react-router'
import SessionsList from './SessionsList'
import SessionDetail from './SessionDetail'

/** /sessions and /sessions/:id */
export default function SessionsPage() {
  return (
    <Routes>
      <Route index element={<SessionsList />} />
      <Route path=":id" element={<SessionDetail />} />
    </Routes>
  )
}

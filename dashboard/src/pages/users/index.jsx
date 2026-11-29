import { Route, Routes } from 'react-router'
import UsersList from './UsersList'
import UserDetail from './UserDetail'

/** /users and /users/:id */
export default function UsersPage() {
  return (
    <Routes>
      <Route index element={<UsersList />} />
      <Route path=":id" element={<UserDetail />} />
    </Routes>
  )
}

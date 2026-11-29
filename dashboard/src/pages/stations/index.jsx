import { Route, Routes } from 'react-router'
import StationsList from './StationsList'
import StationDetail from './StationDetail'

/** /stations and /stations/:id */
export default function StationsPage() {
  return (
    <Routes>
      <Route index element={<StationsList />} />
      <Route path=":id" element={<StationDetail />} />
    </Routes>
  )
}

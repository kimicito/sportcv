import { Routes, Route, Navigate } from 'react-router'
import Portfolio from './pages/Portfolio'
import Admin from './pages/Admin'
import Home from './pages/Home'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/p/:slug" element={<Portfolio />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

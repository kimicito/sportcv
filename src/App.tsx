import { Routes, Route, Navigate } from 'react-router'
import Portfolio from './pages/Portfolio'
import FamilyEdit from './pages/FamilyEdit';
import Intake from './pages/Intake';
import Demo from './pages/Demo';
import Privacy from './pages/Privacy';
import Admin from './pages/Admin'
import Home from './pages/Home'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/p/:slug" element={<Portfolio />} />
      <Route path="/edit/:slug" element={<FamilyEdit />} />
      <Route path="/intake" element={<Intake />} />
      <Route path="/demo" element={<Demo />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

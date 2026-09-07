import { Routes, Route } from 'react-router'
import Portfolio from './pages/Portfolio'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Portfolio />} />
    </Routes>
  )
}

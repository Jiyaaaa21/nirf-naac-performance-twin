import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import TopBar from './components/TopBar'
import { SelectionProvider } from './context/SelectionContext'
import ExecutiveDashboard from './pages/ExecutiveDashboard'
import Benchmarking from './pages/Benchmarking'
import TwinSimulator from './pages/TwinSimulator'
import BudgetOptimizer from './pages/BudgetOptimizer'
import Explainability from './pages/Explainability'
import ScenarioLab from './pages/ScenarioLab'

export default function App() {
  return (
    <SelectionProvider>
      <BrowserRouter>
        <div className="flex min-h-screen bg-bg">
          <Sidebar />
          <div className="flex-1 min-w-0 flex flex-col">
            <TopBar />
            <div className="flex-1 p-6 max-w-[1240px] w-full mx-auto">
              <Routes>
                <Route path="/" element={<ExecutiveDashboard />} />
                <Route path="/benchmarking" element={<Benchmarking />} />
                <Route path="/simulator" element={<TwinSimulator />} />
                <Route path="/budget" element={<BudgetOptimizer />} />
                <Route path="/explainability" element={<Explainability />} />
                <Route path="/scenarios" element={<ScenarioLab />} />
              </Routes>
            </div>
          </div>
        </div>
      </BrowserRouter>
    </SelectionProvider>
  )
}

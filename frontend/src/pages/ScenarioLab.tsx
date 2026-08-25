import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Legend } from 'recharts'
import { IconPlus, IconTrash, IconPlayerPlay } from '@tabler/icons-react'
import { useSelection } from '../context/SelectionContext'
import { api } from '../api/client'
import type { SimulateResponse } from '../types/api'
import Card from '../components/Card'

interface Scenario {
  id: string
  name: string
  lever: string
  pct: number
  result: SimulateResponse | null
}

const LEVER_OPTIONS = [
  'Faculty_Salary_Cr', 'Faculty_Count', 'Research_Funding_Cr', 'Publications',
  'Patents', 'Consultancy_Revenue_Cr', 'Placement_Rate', 'Lab_Expenditure_Cr',
]

const COLORS = ['#7367f0', '#28c76f', '#ff9f43']

export default function ScenarioLab() {
  const { university, year, loading: selectionLoading } = useSelection()
  const [scenarios, setScenarios] = useState<Scenario[]>([
    { id: 'a', name: 'Scenario A', lever: 'Faculty_Salary_Cr', pct: 15, result: null },
    { id: 'b', name: 'Scenario B', lever: 'Research_Funding_Cr', pct: 15, result: null },
  ])
  const [running, setRunning] = useState(false)

  useEffect(() => {
    setScenarios((s) => s.map((sc) => ({ ...sc, result: null })))
  }, [university, year])

  const addScenario = () => {
    if (scenarios.length >= 3) return
    const id = String(scenarios.length)
    setScenarios((s) => [...s, { id, name: `Scenario ${String.fromCharCode(65 + s.length)}`, lever: LEVER_OPTIONS[0], pct: 15, result: null }])
  }

  const removeScenario = (id: string) => setScenarios((s) => s.filter((sc) => sc.id !== id))

  const updateScenario = (id: string, patch: Partial<Scenario>) =>
    setScenarios((s) => s.map((sc) => (sc.id === id ? { ...sc, ...patch, result: null } : sc)))

  const runAll = async () => {
    if (!university || !year) return
    setRunning(true)
    const updated = await Promise.all(
      scenarios.map(async (sc) => {
        const result = await api.simulate({ university, year, lever_deltas: { [sc.lever]: sc.pct / 100 } })
        return { ...sc, result }
      }),
    )
    setScenarios(updated)
    setRunning(false)
  }

  if (selectionLoading) return <Card><span className="text-text-secondary">Loading...</span></Card>

  const chartData = scenarios
    .filter((s) => s.result)
    .map((s) => ({
      name: s.name,
      Baseline: s.result!.baseline.nirf_score,
      Scenario: s.result!.scenario.nirf_score,
    }))

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] text-text-muted">{university} &middot; {year} &middot; compare up to 3 scenarios</span>
        <div className="flex gap-2">
          {scenarios.length < 3 && (
            <button onClick={addScenario} className="flex items-center gap-1 text-[12px] text-text-secondary border border-border rounded-full px-4 py-1.5 hover:border-border-strong transition-colors">
              <IconPlus size={13} stroke={1.75} />
              Add scenario
            </button>
          )}
          <button onClick={runAll} disabled={running} className="flex items-center gap-1.5 bg-accent text-white text-[12.5px] font-semibold px-5 py-2 rounded-full hover:opacity-90 transition-opacity disabled:opacity-50">
            <IconPlayerPlay size={13} stroke={2} />
            {running ? 'Running...' : 'Run all'}
          </button>
        </div>
      </div>

      <div className={`grid gap-4`} style={{ gridTemplateColumns: `repeat(${scenarios.length}, 1fr)` }}>
        {scenarios.map((sc, i) => (
          <Card key={sc.id} action={scenarios.length > 1 ? (
            <button onClick={() => removeScenario(sc.id)} className="text-text-muted hover:text-danger-text transition-colors">
              <IconTrash size={14} stroke={1.75} />
            </button>
          ) : undefined}>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
              <input
                value={sc.name}
                onChange={(e) => updateScenario(sc.id, { name: e.target.value })}
                className="text-[13.5px] font-semibold font-display bg-transparent outline-none w-full"
              />
            </div>
            <select
              value={sc.lever}
              onChange={(e) => updateScenario(sc.id, { lever: e.target.value })}
              className="text-[12px] w-full px-2.5 py-1.5 rounded-lg border border-border bg-surface mb-3"
            >
              {LEVER_OPTIONS.map((l) => <option key={l} value={l}>{l.replace(/_/g, ' ')}</option>)}
            </select>
            <div className="flex justify-between text-[12px] mb-1.5">
              <span className="text-text-secondary">Change</span>
              <span className="font-medium text-accent-text">{sc.pct > 0 ? '+' : ''}{sc.pct}%</span>
            </div>
            <input type="range" min={-30} max={50} step={5} value={sc.pct} onChange={(e) => updateScenario(sc.id, { pct: Number(e.target.value) })} />

            {sc.result && (
              <div className="mt-4 pt-3 border-t border-border">
                <div className="text-[11px] text-text-secondary">Predicted score</div>
                <div className="font-display text-[22px] font-semibold text-text-primary">{sc.result.scenario.nirf_score.toFixed(2)}</div>
                <div className={`text-[11.5px] font-medium ${sc.result.scenario.nirf_score >= sc.result.baseline.nirf_score ? 'text-success-text' : 'text-danger-text'}`}>
                  {sc.result.scenario.nirf_score >= sc.result.baseline.nirf_score ? '+' : ''}
                  {(sc.result.scenario.nirf_score - sc.result.baseline.nirf_score).toFixed(2)} vs baseline
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>

      {chartData.length > 0 && (
        <Card title="Comparison" subtitle="Baseline vs each scenario's predicted score">
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#6e6b7b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, background: '#ffffff', color: '#2f2b3d' }} />
                <Legend wrapperStyle={{ fontSize: 11.5 }} />
                <Bar dataKey="Baseline" fill="rgba(47,43,61,0.16)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Scenario" fill="#7367f0" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  )
}

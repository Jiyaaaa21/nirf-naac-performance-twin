import { useEffect, useState } from 'react'
import { BarChart, Bar, Cell, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, LineChart, Line } from 'recharts'
import { IconCoin, IconInfoCircle, IconPlayerPlay } from '@tabler/icons-react'
import { useSelection } from '../context/SelectionContext'
import { api } from '../api/client'
import type { AllocateBudgetResponse, FundableLever } from '../types/api'
import Card from '../components/Card'

const COLORS = ['#7367f0', '#28c76f', '#ff9f43', '#ea5455', '#9e95f5', '#6e6b7b']

export default function BudgetOptimizer() {
  const { university, year, loading: selectionLoading } = useSelection()
  const [budget, setBudget] = useState(100)
  const [fundable, setFundable] = useState<{ levers: FundableLever[]; note: string } | null>(null)
  const [result, setResult] = useState<AllocateBudgetResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.fundableLevers().then(setFundable).catch((e) => setError(e.message))
  }, [])

  const runAllocation = () => {
    if (!university || !year) return
    setRunning(true)
    setError(null)
    api.allocateBudget(university, year, budget, 5.0)
      .then(setResult)
      .catch((e) => setError(e.message))
      .finally(() => setRunning(false))
  }

  if (selectionLoading) return <Card><span className="text-text-secondary">Loading...</span></Card>

  const allocationChartData = result
    ? Object.entries(result.allocation_summary).map(([lever, cr], i) => ({ lever, cr, fill: COLORS[i % COLORS.length] }))
    : []

  return (
    <div className="flex flex-col gap-5">
      <Card title="Budget input" subtitle={`${university} \u00b7 ${year}`}>
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <div className="flex justify-between text-[12.5px] mb-1.5">
              <span className="text-text-secondary">Discretionary budget</span>
              <span className="font-medium text-accent-text">₹{budget} Cr</span>
            </div>
            <input type="range" min={10} max={300} step={10} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
          </div>
          <button
            onClick={runAllocation}
            disabled={running}
            className="flex items-center gap-1.5 bg-accent text-white text-[12.5px] font-semibold px-5 py-2.5 rounded-full hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <IconPlayerPlay size={14} stroke={2} />
            {running ? 'Running...' : 'Run allocation'}
          </button>
        </div>
      </Card>

      {error && <Card><span className="text-danger-text">{error}</span></Card>}

      {fundable && (
        <div className="flex items-start gap-2.5 bg-accent-bg rounded-xl p-3.5">
          <IconInfoCircle size={16} stroke={1.75} className="text-accent-text shrink-0 mt-0.5" />
          <span className="text-[12px] text-accent-text leading-relaxed">{fundable.note}</span>
        </div>
      )}

      {result && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <div className="text-[11px] text-text-secondary mb-1">Baseline score</div>
              <div className="font-display text-[22px] font-semibold text-text-primary">{result.baseline_score.toFixed(2)}</div>
            </Card>
            <Card className="!bg-success-bg !border-transparent">
              <div className="text-[11px] text-success-text mb-1">Final score</div>
              <div className="font-display text-[22px] font-semibold text-success-text">{result.final_score.toFixed(2)}</div>
              <div className="text-[11px] text-success-text mt-0.5">+{result.total_gain} gain</div>
            </Card>
            <Card>
              <div className="text-[11px] text-text-secondary mb-1">Budget spent</div>
              <div className="font-display text-[22px] font-semibold text-text-primary">₹{result.budget_spent_cr} Cr</div>
              <div className="text-[11px] text-text-muted mt-0.5">₹{result.budget_unspent_cr} Cr unspent</div>
            </Card>
          </div>

          <Card title="Allocation by lever" subtitle="Where the budget went, ranked by marginal ROI at each step">
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={allocationChartData} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="lever" tick={{ fill: '#6e6b7b', fontSize: 11 }} axisLine={false} tickLine={false} width={220} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, background: '#ffffff', color: '#2f2b3d' }} formatter={(v: any) => [`₹${v} Cr`, 'Allocated']} />
                  <Bar dataKey="cr" radius={[0, 4, 4, 0]}>
                    {allocationChartData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Cumulative score as budget is spent" subtitle="Each step is Rs.5 Cr allocated to the best marginal-ROI lever at that moment">
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.step_log.map((s, i) => ({ step: i + 1, score: s.cumulative_score }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" vertical={false} />
                  <XAxis dataKey="step" tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} label={{ value: 'Step', position: 'insideBottom', offset: -5, fontSize: 11, fill: '#a5a3b0' }} />
                  <YAxis domain={['dataMin - 0.2', 'dataMax + 0.2']} tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, background: '#ffffff', color: '#2f2b3d' }} />
                  <Line type="monotone" dataKey="score" stroke="#7367f0" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="text-[11px] text-text-muted mt-2 leading-relaxed">
              This line stays close to straight because the same lever wins the marginal-ROI check at every step (see "Allocation by lever" above) &mdash; the underlying model for that pillar has a roughly constant, not diminishing, return within this budget range. A curve that visibly bends would mean a different lever took over partway through.
            </div>
          </Card>
        </>
      )}

      {!result && !running && (
        <div className="flex flex-col items-center justify-center py-16 text-text-muted gap-2">
          <IconCoin size={28} stroke={1.5} />
          <span className="text-[13px]">Set a budget and run the allocator to see results.</span>
        </div>
      )}
    </div>
  )
}

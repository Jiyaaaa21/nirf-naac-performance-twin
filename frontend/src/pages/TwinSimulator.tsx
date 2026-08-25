import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useLocation } from 'react-router-dom'
import {
  IconRefresh, IconTrendingUp, IconTrendingDown, IconMinus, IconBolt,
} from '@tabler/icons-react'
import { useSelection } from '../context/SelectionContext'
import { api } from '../api/client'
import type { BaselineResponse, SimulateResponse } from '../types/api'
import Card from '../components/Card'

interface LeverDef { key: string; label: string; min: number; max: number }
interface LeverGroup { key: string; label: string; description: string; levers: LeverDef[] }

const LEVER_GROUPS: LeverGroup[] = [
  {
    key: 'tlr', label: 'Teaching & resources', description: 'Feeds the TLR pillar (30% weight)',
    levers: [
      { key: 'Faculty_Count', label: 'Faculty count', min: -30, max: 50 },
      { key: 'Faculty_Salary_Cr', label: 'Faculty salary budget', min: -30, max: 50 },
      { key: 'Library_Expenditure_Cr', label: 'Library expenditure', min: -30, max: 50 },
      { key: 'Lab_Expenditure_Cr', label: 'Lab expenditure', min: -30, max: 50 },
      { key: 'Infrastructure_Expenditure_Cr', label: 'Infrastructure spend', min: -30, max: 50 },
    ],
  },
  {
    key: 'rpc', label: 'Research & practice', description: 'Feeds the RPC pillar (30% weight)',
    levers: [
      { key: 'Publications', label: 'Publications', min: -30, max: 50 },
      { key: 'Citations', label: 'Citations', min: -30, max: 50 },
      { key: 'Patents', label: 'Patents', min: -30, max: 50 },
      { key: 'Research_Funding_Cr', label: 'Research funding', min: -30, max: 50 },
      { key: 'Consultancy_Revenue_Cr', label: 'Consultancy revenue', min: -30, max: 50 },
      { key: 'Sponsored_Projects', label: 'Sponsored projects', min: -30, max: 50 },
      { key: 'Thesis_Count', label: 'Thesis output', min: -30, max: 50 },
    ],
  },
  {
    key: 'go', label: 'Graduation outcomes', description: 'Feeds the GO pillar (20% weight)',
    levers: [
      { key: 'Placement_Rate', label: 'Placement rate', min: -30, max: 50 },
      { key: 'Median_Salary_LPA', label: 'Median salary', min: -30, max: 50 },
      { key: 'Higher_Studies_Percentage', label: 'Higher studies %', min: -30, max: 50 },
      { key: 'Graduated_Students', label: 'Graduated students', min: -30, max: 50 },
    ],
  },
  {
    key: 'oi', label: 'Outreach & inclusion', description: 'Feeds the OI pillar (10% weight)',
    levers: [
      { key: 'Female_Percentage', label: 'Female percentage', min: -30, max: 50 },
      { key: 'Outside_State_Students', label: 'Outside-state students', min: -30, max: 50 },
      { key: 'International_Students', label: 'International students', min: -30, max: 50 },
      { key: 'EWS_Students', label: 'EWS students', min: -30, max: 50 },
    ],
  },
]

export default function TwinSimulator() {
  const { university, year, loading: selectionLoading } = useSelection()
  const location = useLocation()
  const incoming = location.state as { lever?: string; pct?: number } | null
  const [activeTab, setActiveTab] = useState(() => {
    if (incoming?.lever) {
      const group = LEVER_GROUPS.find((g) => g.levers.some((l) => l.key === incoming.lever))
      return group?.key ?? 'tlr'
    }
    return 'tlr'
  })
  const [deltas, setDeltas] = useState<Record<string, number>>(() =>
    incoming?.lever ? { [incoming.lever]: incoming.pct ?? 15 } : {},
  )
  const [baseline, setBaseline] = useState<BaselineResponse | null>(null)
  const [result, setResult] = useState<SimulateResponse | null>(null)
  const [simulating, setSimulating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isFirstLoad = useRef(true)

  useEffect(() => {
    if (selectionLoading || !university || !year) return
    if (!isFirstLoad.current) {
      setDeltas({})
    }
    isFirstLoad.current = false
    api.getBaseline(university, year).then(setBaseline).catch((e) => setError(e.message))
  }, [university, year, selectionLoading])

  const activeDeltas = useMemo(
    () => Object.fromEntries(Object.entries(deltas).filter(([, v]) => v !== 0)),
    [deltas],
  )

  useEffect(() => {
    if (!university || !year || !baseline) return
    setSimulating(true)
    const t = setTimeout(() => {
      if (Object.keys(activeDeltas).length === 0) {
        setResult(null)
        setSimulating(false)
        return
      }
      api
        .simulate({ university, year, lever_deltas: Object.fromEntries(Object.entries(activeDeltas).map(([k, v]) => [k, v / 100])) })
        .then((r) => setResult(r))
        .catch((e) => setError(e.message))
        .finally(() => setSimulating(false))
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeltas, university, year, baseline])

  if (error) return <Card><span className="text-danger-text">Failed to load: {error}</span></Card>
  if (!baseline) return <Card><span className="text-text-secondary">Loading twin engine...</span></Card>

  const displayResult = result?.scenario ?? baseline.twin
  const scoreDelta = result ? result.scenario.nirf_score - result.baseline.nirf_score : 0
  const rankDelta = result ? result.scenario.approx_rank - result.baseline.approx_rank : 0

  const activeGroup = LEVER_GROUPS.find((g) => g.key === activeTab)!
  const changedCount = Object.keys(activeDeltas).length

  return (
    <div className="flex flex-col gap-4">
    {incoming?.lever && (
      <div className="flex items-center gap-2 bg-accent-bg text-accent-text text-[12px] rounded-lg px-3 py-2">
        <IconBolt size={13} stroke={1.75} />
        Opened from dashboard recommendation &mdash; {incoming.lever.replace(/_/g, ' ')} pre-set to {incoming.pct ?? 15}%
      </div>
    )}
    <div className="grid grid-cols-[1.15fr_0.85fr] gap-5 items-start">
      <Card
        title="Scenario controls"
        subtitle={`${university} \u00b7 ${year} baseline`}
        action={
          changedCount > 0 ? (
            <button
              onClick={() => setDeltas({})}
              className="flex items-center gap-1 text-[11.5px] text-text-secondary hover:text-text-primary px-2 py-1 rounded-md hover:bg-surface-sunken transition-colors"
            >
              <IconRefresh size={13} stroke={1.75} />
              Reset ({changedCount})
            </button>
          ) : undefined
        }
      >
        <div className="flex gap-1 mb-5 border-b border-border">
          {LEVER_GROUPS.map((g) => {
            const groupChanged = g.levers.some((l) => deltas[l.key])
            return (
              <button
                key={g.key}
                onClick={() => setActiveTab(g.key)}
                className={`relative px-3 py-2 text-[12.5px] font-medium transition-colors ${
                  activeTab === g.key ? 'text-accent-text' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {g.label}
                {groupChanged && <span className="absolute top-1.5 right-0.5 w-1.5 h-1.5 rounded-full bg-accent" />}
                {activeTab === g.key && (
                  <motion.div layoutId="sim-tab" className="absolute -bottom-px left-0 right-0 h-[2px] bg-accent" />
                )}
              </button>
            )
          })}
        </div>

        <div className="text-[11.5px] text-text-muted mb-4">{activeGroup.description}</div>

        <div className="flex flex-col gap-5">
          {activeGroup.levers.map((lever) => {
            const value = deltas[lever.key] ?? 0
            return (
              <div key={lever.key}>
                <div className="flex justify-between text-[12.5px] mb-1.5">
                  <span className="text-text-secondary">{lever.label}</span>
                  <span className={`font-medium ${value !== 0 ? 'text-accent-text' : 'text-text-muted'}`}>
                    {value > 0 ? '+' : ''}{value}%
                  </span>
                </div>
                <input
                  type="range"
                  min={lever.min}
                  max={lever.max}
                  step={5}
                  value={value}
                  onChange={(e) => setDeltas((d) => ({ ...d, [lever.key]: Number(e.target.value) }))}
                />
              </div>
            )
          })}
        </div>
      </Card>

      <div className="flex flex-col gap-4 sticky top-[88px]">
        <Card
          className="relative overflow-hidden"
          action={simulating ? <div className="flex items-center gap-1 text-[10.5px] text-accent-text"><IconBolt size={12} className="animate-pulse" />live</div> : undefined}
        >
          <div className="text-[11px] text-text-secondary mb-1">Predicted nirf score</div>
          <div className="flex items-baseline gap-2">
            <motion.span
              key={displayResult.nirf_score}
              initial={{ opacity: 0.4 }}
              animate={{ opacity: 1 }}
              className="font-display text-[34px] font-semibold text-text-primary"
            >
              {displayResult.nirf_score.toFixed(2)}
            </motion.span>
            <AnimatePresence>
              {result && (
                <motion.span
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className={`flex items-center gap-0.5 text-[13px] font-medium ${scoreDelta > 0 ? 'text-success-text' : scoreDelta < 0 ? 'text-danger-text' : 'text-text-muted'}`}
                >
                  {scoreDelta > 0 ? <IconTrendingUp size={14} /> : scoreDelta < 0 ? <IconTrendingDown size={14} /> : <IconMinus size={14} />}
                  {scoreDelta > 0 ? '+' : ''}{scoreDelta.toFixed(2)}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          <div className="text-[11px] text-text-muted mt-1">baseline {baseline.twin.nirf_score.toFixed(2)}</div>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <div className="text-[11px] text-text-secondary mb-1">Approx rank</div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-[20px] font-semibold text-text-primary">{displayResult.approx_rank.toFixed(1)}</span>
              {result && rankDelta !== 0 && (
                <span className={`text-[11px] font-medium ${rankDelta < 0 ? 'text-success-text' : 'text-danger-text'}`}>
                  {rankDelta > 0 ? '+' : ''}{rankDelta.toFixed(1)}
                </span>
              )}
            </div>
          </Card>
          <Card>
            <div className="text-[11px] text-text-secondary mb-1">Naac cgpa</div>
            <div className="font-display text-[20px] font-semibold text-text-primary">{displayResult.naac_cgpa.toFixed(2)}</div>
          </Card>
        </div>

        <Card title="Pillar impact">
          <div className="flex flex-col gap-2.5">
            {(['TLR', 'RPC', 'GO', 'OI', 'Perception'] as const).map((p) => {
              const base = baseline.twin.pillars[p]
              const scenario = displayResult.pillars[p]
              const delta = scenario - base
              return (
                <div key={p} className="flex items-center gap-2">
                  <span className="text-[11.5px] text-text-secondary w-20 shrink-0">{p}</span>
                  <div className="flex-1 bg-surface-sunken rounded h-1.5 relative overflow-hidden">
                    <motion.div
                      className="h-full bg-accent rounded"
                      initial={false}
                      animate={{ width: `${Math.min(scenario, 100)}%` }}
                      transition={{ duration: 0.4 }}
                    />
                  </div>
                  <span className="text-[11.5px] font-medium text-text-primary w-12 text-right">{scenario.toFixed(1)}</span>
                  {result && Math.abs(delta) > 0.01 && (
                    <span className={`text-[10.5px] font-medium w-10 text-right ${delta > 0 ? 'text-success-text' : 'text-danger-text'}`}>
                      {delta > 0 ? '+' : ''}{delta.toFixed(1)}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </Card>

        {changedCount === 0 && (
          <div className="text-[12px] text-text-muted text-center py-2">Adjust a slider to see the twin recompute in real time.</div>
        )}
      </div>
    </div>
    </div>
  )
}

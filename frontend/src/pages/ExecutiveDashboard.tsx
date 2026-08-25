import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  IconTrophy, IconUsers, IconTrendingUp, IconTrendingDown,
  IconAlertTriangle, IconSparkles, IconBrain, IconShieldCheck, IconArrowRight,
  IconChartRadar, IconChartBar as IconBarChart2, IconBolt,
} from '@tabler/icons-react'
import { AreaChart, Area, ResponsiveContainer, YAxis, XAxis, Tooltip, CartesianGrid, ScatterChart, Scatter, ZAxis, Treemap } from 'recharts'
import { useSelection } from '../context/SelectionContext'
import { api } from '../api/client'
import type { BaselineResponse, TrendPoint, LeverRankRow, CohortStats, TwinValidation, CohortScatterPoint, PillarTrendPoint, PillarCorrelations } from '../types/api'
import Card from '../components/Card'
import KpiCard from '../components/KpiCard'
import HeroCard from '../components/HeroCard'
import PillarRadar from '../components/PillarRadar'
import ConfidenceRing from '../components/ConfidenceRing'
import PillarHeatmap from '../components/PillarHeatmap'
import { DashboardSkeleton } from '../components/Skeleton'

const PILLAR_COLORS: Record<string, string> = {
  TLR: '#7367f0', RPC: '#9e95f5', GO: '#28c76f', OI: '#ff9f43', Perception: '#ea5455',
}

export default function ExecutiveDashboard() {
  const { university, year, setYear, loading: selectionLoading } = useSelection()
  const navigate = useNavigate()
  const [baseline, setBaseline] = useState<BaselineResponse | null>(null)
  const [trend, setTrend] = useState<TrendPoint[]>([])
  const [levers, setLevers] = useState<LeverRankRow[]>([])
  const [cohort, setCohort] = useState<CohortStats | null>(null)
  const [validation, setValidation] = useState<TwinValidation | null>(null)
  const [modelReport, setModelReport] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [pillarView, setPillarView] = useState<'radar' | 'bar'>('radar')
  const [quickPct, setQuickPct] = useState(0)
  const [quickResult, setQuickResult] = useState<number | null>(null)
  const [quickLoading, setQuickLoading] = useState(false)
  const [scatter, setScatter] = useState<CohortScatterPoint[]>([])
  const [pillarHistory, setPillarHistory] = useState<PillarTrendPoint[]>([])
  const [correlations, setCorrelations] = useState<PillarCorrelations | null>(null)

  useEffect(() => {
    if (selectionLoading || !university || !year) return
    setError(null)
    setQuickPct(0)
    setQuickResult(null)
    Promise.all([
      api.getBaseline(university, year),
      api.getTrend(university),
      api.rankLevers(university, year, 0.15),
      api.cohortStats(year),
      api.twinValidation(),
      api.modelReport(),
      api.cohortScatter(year),
      api.pillarTrend(university),
      api.pillarCorrelations(),
    ])
      .then(([b, t, l, c, v, mr, sc, ph, pc]) => {
        setBaseline(b); setTrend(t); setLevers(l); setCohort(c); setValidation(v); setModelReport(mr); setScatter(sc); setPillarHistory(ph); setCorrelations(pc)
      })
      .catch((e) => setError(e.message))
  }, [university, year, selectionLoading])

  useEffect(() => {
    if (!university || !year || !levers[0]) return
    if (quickPct === 0) {
      setQuickResult(null)
      return
    }
    setQuickLoading(true)
    const t = setTimeout(() => {
      api
        .simulate({ university, year, lever_deltas: { [levers[0].lever]: quickPct / 100 } })
        .then((r) => setQuickResult(r.scenario.nirf_score))
        .catch(() => {})
        .finally(() => setQuickLoading(false))
    }, 300)
    return () => clearTimeout(t)
  }, [quickPct, university, year, levers])

  if (error) return <Card><span className="text-danger-text">Failed to load: {error}. Is the backend running on port 8000?</span></Card>
  if (!baseline) return <DashboardSkeleton />

  const { twin, naac_exempt, raw } = baseline
  const topLever = levers[0]
  const worstLever = levers[levers.length - 1]
  const facultyCount = raw.Faculty_Count as number | undefined
  const studentFacultyRatio = facultyCount && raw.Total_Students ? ((raw.Total_Students as number) / facultyCount).toFixed(1) : '--'

  const currentYearIdx = trend.findIndex((t) => t.year === year)
  const prevPoint = currentYearIdx > 0 ? trend[currentYearIdx - 1] : null
  const scoreTrend = prevPoint
    ? { value: `${twin.nirf_score - prevPoint.nirf_score >= 0 ? '+' : ''}${(twin.nirf_score - prevPoint.nirf_score).toFixed(2)}`, positive: twin.nirf_score >= prevPoint.nirf_score }
    : null
  const rankTrend = prevPoint
    ? { value: `${Math.round(twin.approx_rank) - prevPoint.nirf_rank >= 0 ? '+' : ''}${Math.round(twin.approx_rank) - prevPoint.nirf_rank}`, positive: Math.round(twin.approx_rank) <= prevPoint.nirf_rank }
    : null

  const yoyDeltas = trend.slice(1).map((t, i) => t.nirf_score - trend[i].nirf_score)
  const avgYoy = yoyDeltas.length ? yoyDeltas.reduce((a, b) => a + b, 0) / yoyDeltas.length : 0

  const naacHeadline = naac_exempt ? 'Exempt' : twin.naac_grade
  const sparkline = trend.map((t) => t.nirf_score)
  const pillarModels = modelReport?.pillar_best_model as Record<string, { model: string; r2_cv: number }> | undefined

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-[2fr_1fr_1fr] gap-3 items-start">
        <HeroCard
          label="Predicted nirf score"
          value={twin.nirf_score}
          decimals={2}
          actualValue={`Actual published score: ${(raw.NIRF_Score as number)?.toFixed(2) ?? '--'}`}
          trend={scoreTrend}
          sparkline={sparkline}
          chips={[
            { label: 'Rank', value: `#${Math.round(twin.approx_rank)} of 28`, tone: 'accent' },
            { label: 'Percentile', value: `Top ${Math.round((Math.round(twin.approx_rank) / 28) * 100)}%`, tone: 'success' },
            { label: 'Naac', value: naacHeadline, tone: 'warning' },
          ]}
        />
        <KpiCard icon={IconUsers} label="Faculty" value={facultyCount ?? 0} sublabel={`student-faculty ${studentFacultyRatio}`} accent="success" delay={0.1} />
        <KpiCard icon={IconTrophy} label="Nirf rank" value={Math.round(twin.approx_rank)} sublabel="of 28 in cohort" trend={rankTrend} accent="accent" delay={0.15} />
      </div>

      <div className="grid grid-cols-[1.3fr_1fr] gap-4">
        <Card title="Nirf score trend" subtitle={`Click a point to jump years \u00b7 avg ${avgYoy >= 0 ? '+' : ''}${avgYoy.toFixed(2)}/yr`} delay={0.1}>
          <div className="h-[190px] -ml-2 cursor-pointer">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trend}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                onClick={(e: any) => {
                  const pt = e?.activePayload?.[0]?.payload
                  if (pt?.year) setYear(pt.year)
                }}
              >
                <defs>
                  <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7367f0" stopOpacity={0.30} />
                    <stop offset="100%" stopColor="#7367f0" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" vertical={false} />
                <XAxis dataKey="year" tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} width={32} />
                <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, boxShadow: 'var(--shadow-md)', background: '#ffffff', color: '#2f2b3d' }} />
                <Area
                  type="monotone" dataKey="nirf_score" stroke="#7367f0" strokeWidth={2.5} fill="url(#scoreFill)"
                  dot={(props: any) => (
                    <circle
                      key={props.payload.year}
                      cx={props.cx} cy={props.cy} r={props.payload.year === year ? 5 : 3}
                      fill={props.payload.year === year ? '#7367f0' : '#f8f7fa'}
                      stroke="#7367f0" strokeWidth={props.payload.year === year ? 0 : 2}
                    />
                  )}
                  activeDot={{ r: 6 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Pillar breakdown"
          subtitle="vs top-10 in cohort"
          delay={0.15}
          action={
            <div className="flex bg-surface-sunken rounded-lg p-0.5">
              <button
                onClick={() => setPillarView('radar')}
                className={`p-1.5 rounded-md transition-colors ${pillarView === 'radar' ? 'bg-surface shadow-[var(--shadow-xs)] text-accent-text' : 'text-text-muted'}`}
              >
                <IconChartRadar size={14} stroke={1.75} />
              </button>
              <button
                onClick={() => setPillarView('bar')}
                className={`p-1.5 rounded-md transition-colors ${pillarView === 'bar' ? 'bg-surface shadow-[var(--shadow-xs)] text-accent-text' : 'text-text-muted'}`}
              >
                <IconBarChart2 size={14} stroke={1.75} />
              </button>
            </div>
          }
        >
          {pillarView === 'radar' ? (
            <PillarRadar pillars={twin.pillars} top10={cohort?.top10_avg} />
          ) : (
            <div className="flex flex-col gap-2.5 py-1">
              {(['TLR', 'RPC', 'GO', 'OI', 'Perception'] as const).map((p) => (
                <div key={p}>
                  <div className="flex justify-between text-[12px] text-text-secondary mb-1">
                    <span>{p}</span>
                    <span className="font-medium text-text-primary">{twin.pillars[p].toFixed(1)}</span>
                  </div>
                  <div className="bg-surface-sunken rounded h-2">
                    <motion.div
                      className="h-full rounded bg-accent"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(twin.pillars[p], 100)}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-[1fr_0.9fr] gap-4">
        <Card
          title="Peer position"
          subtitle={`Research (RPC) vs Outcomes (GO) \u00b7 bubble size = NIRF score \u00b7 all ${scatter.length} cohort institutions`}
          delay={0.18}
        >
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" />
                <XAxis
                  type="number" dataKey="rpc" name="RPC" domain={['dataMin - 3', 'dataMax + 3']}
                  tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false}
                  label={{ value: 'RPC (research)', position: 'insideBottom', offset: -18, fontSize: 11, fill: '#a5a3b0' }}
                />
                <YAxis
                  type="number" dataKey="go" name="GO" domain={['dataMin - 3', 'dataMax + 3']}
                  tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false}
                  label={{ value: 'GO (outcomes)', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#a5a3b0' }}
                />
                <ZAxis type="number" dataKey="nirf_score" range={[40, 400]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, background: '#ffffff', color: '#2f2b3d' }}
                  formatter={(value, name) => [value, name ?? '']}
                  content={({ active, payload }) => {
                    if (!active || !payload?.[0]) return null
                    const p = payload[0].payload as CohortScatterPoint
                    return (
                      <div className="bg-surface border border-border rounded-lg px-2.5 py-1.5 text-[11.5px] shadow-[var(--shadow-md)]">
                        <div className="font-medium text-text-primary">{p.university}</div>
                        <div className="text-text-muted">RPC {p.rpc} \u00b7 GO {p.go} \u00b7 Score {p.nirf_score} \u00b7 Rank #{p.nirf_rank}</div>
                      </div>
                    )
                  }}
                />
                <Scatter data={scatter.filter((s) => s.university !== university)} fill="#9e95f5" />
                <Scatter data={scatter.filter((s) => s.university === university)} fill="#7367f0" shape="star" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[11px] text-text-muted mt-1">Star = {university}. Larger bubble = higher NIRF score.</div>
        </Card>

        <Card title="Score contribution by pillar" subtitle="Weighted: 30/30/20/10/10 \u00d7 pillar score" delay={0.2}>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <Treemap
                data={(['TLR', 'RPC', 'GO', 'OI', 'Perception'] as const).map((p) => ({
                  name: p,
                  size: Math.round(twin.pillars[p] * ({ TLR: 0.3, RPC: 0.3, GO: 0.2, OI: 0.1, Perception: 0.1 } as Record<string, number>)[p] * 100) / 100,
                  fill: { TLR: '#7367f0', RPC: '#9e95f5', GO: '#28c76f', OI: '#ff9f43', Perception: '#ea5455' }[p],
                }))}
                dataKey="size"
                stroke="#fff"
                content={(props: any) => {
                  const { x, y, width, height, name, size, fill } = props
                  if (width < 2 || height < 2) return null as any
                  return (
                    <g>
                      <rect x={x} y={y} width={width} height={height} fill={fill} rx={6} />
                      {width > 45 && height > 30 && (
                        <>
                          <text x={x + 8} y={y + 18} fill="white" fontSize={12} fontWeight={600}>{name}</text>
                          <text x={x + 8} y={y + 34} fill="white" fontSize={11} opacity={0.85}>{size} pts</text>
                        </>
                      )}
                    </g>
                  )
                }}
              />
            </ResponsiveContainer>
          </div>
          <div className="text-[11px] text-text-muted mt-1">Area = each pillar's actual contribution to the {twin.nirf_score.toFixed(2)} composite score.</div>
        </Card>
      </div>

      <Card title="Pillar performance over time" subtitle={`${university} \u00b7 darker = higher score`} delay={0.21}>
        <PillarHeatmap data={pillarHistory} />
      </Card>

      <div className="grid grid-cols-[1fr_1fr] gap-4">
        {pillarModels && (
          <ConfidenceRing
            pillars={(['TLR', 'RPC', 'GO', 'OI', 'Perception'] as const).map((p) => ({
              pillar: p, r2: pillarModels[p]?.r2_cv ?? 0, color: PILLAR_COLORS[p],
            }))}
          />
        )}
        <Card delay={0.22}>
          <div className="flex items-center gap-3 h-full">
            <div className="w-12 h-12 rounded-full bg-success-bg flex items-center justify-center shrink-0">
              <IconShieldCheck size={22} stroke={1.75} className="text-success-text" />
            </div>
            <div>
              <div className="text-[12px] text-text-secondary">Twin validated to</div>
              <div className="font-display text-[22px] font-extrabold text-text-primary">
                &plusmn;{validation?.mean_abs_diff ?? '--'} <span className="text-[13px] font-normal text-text-muted">points</span>
              </div>
              <div className="text-[11px] text-text-muted">across {validation?.n_test_institutions ?? 0} held-out institutions</div>
            </div>
          </div>
        </Card>
      </div>

      {topLever && (
        <Card title="Quick simulate" subtitle={`Try the top lever right here \u2014 ${topLever.lever.replace(/_/g, ' ')}`} delay={0.22}>
          <div className="flex items-center gap-5">
            <div className="flex-1">
              <div className="flex justify-between text-[12px] mb-1.5">
                <span className="text-text-secondary">Change</span>
                <span className="font-medium text-accent-text">{quickPct > 0 ? '+' : ''}{quickPct}%</span>
              </div>
              <input type="range" min={-30} max={50} step={5} value={quickPct} onChange={(e) => setQuickPct(Number(e.target.value))} />
            </div>
            <div className="text-right shrink-0 w-28">
              <div className="text-[11px] text-text-secondary">Predicted score</div>
              <div className="flex items-center justify-end gap-1">
                {quickLoading && <IconBolt size={12} className="text-accent-text animate-pulse" />}
                <span className="font-display text-[20px] font-semibold text-text-primary">
                  {(quickResult ?? twin.nirf_score).toFixed(2)}
                </span>
              </div>
            </div>
            <button
              onClick={() => navigate('/simulator', { state: { lever: topLever.lever, pct: quickPct || 15 } })}
              className="flex items-center gap-1 text-[12px] font-medium text-white bg-accent px-4 py-2 rounded-full hover:opacity-90 transition-opacity shrink-0"
            >
              Open full simulator
              <IconArrowRight size={13} stroke={2} />
            </button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4">
        <motion.button
          onClick={() => topLever && navigate('/simulator', { state: { lever: topLever.lever, pct: 15 } })}
          whileHover={{ y: -2 }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="text-left bg-success-bg rounded-2xl p-5 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-shadow group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11.5px] text-success-text font-semibold">
              <IconTrendingUp size={15} stroke={2} />
              TOP RECOMMENDATION
            </div>
            <IconArrowRight size={14} className="text-success-text opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          {topLever && (
            <>
              <div className="text-[13.5px] text-text-primary mt-2 font-medium">{topLever.lever.replace(/_/g, ' ')}</div>
              <div className="font-display text-[24px] font-semibold text-success-text mt-0.5">
                {topLever.nirf_score_delta > 0 ? '+' : ''}{topLever.nirf_score_delta.toFixed(2)} <span className="text-[13px] font-medium text-text-secondary">score</span>
              </div>
              <div className="text-[11px] text-text-muted mt-1">per {topLever.change} \u00b7 click to explore in the simulator</div>
            </>
          )}
        </motion.button>

        <motion.button
          onClick={() => worstLever && navigate('/simulator', { state: { lever: worstLever.lever, pct: 15 } })}
          whileHover={{ y: -2 }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-left bg-danger-bg rounded-2xl p-5 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-shadow group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11.5px] text-danger-text font-semibold">
              <IconTrendingDown size={15} stroke={2} />
              AVOID WITHOUT OFFSET
            </div>
            <IconArrowRight size={14} className="text-danger-text opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
          {worstLever && (
            <>
              <div className="text-[13.5px] text-text-primary mt-2 font-medium">{worstLever.lever.replace(/_/g, ' ')}</div>
              <div className="font-display text-[24px] font-semibold text-danger-text mt-0.5">
                {worstLever.nirf_score_delta.toFixed(2)} <span className="text-[13px] font-medium text-text-secondary">score</span>
              </div>
              <div className="text-[11px] text-text-muted mt-1">lowest-return lever \u00b7 click to verify in the simulator</div>
            </>
          )}
        </motion.button>
      </div>

      <Card title="Model insights" subtitle="Generated live from real correlation data" delay={0.35}>
        <div className="flex flex-col gap-2.5">
          {correlations && (
            <>
              <div className="flex items-start gap-2.5">
                <IconBrain size={15} stroke={1.75} className="text-accent-text shrink-0 mt-0.5" />
                <span className="text-[12.5px] text-text-secondary leading-relaxed">
                  <strong className="font-medium text-text-primary">{correlations.strongest}</strong> correlates most strongly with the composite NIRF score
                  (r={correlations.correlations[correlations.strongest]} across {correlations.n_institution_years} institution-years) &mdash; this pillar
                  explains the most variance in ranking between institutions.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <IconBrain size={15} stroke={1.75} className="text-accent-text shrink-0 mt-0.5" />
                <span className="text-[12.5px] text-text-secondary leading-relaxed">
                  <strong className="font-medium text-text-primary">{correlations.weakest}</strong> correlates only r={correlations.correlations[correlations.weakest]} with the final score within
                  this 28-institution cohort &mdash; it barely varies among elite institutions, so it won't discriminate rank here even though it matters nationally.
                </span>
              </div>
            </>
          )}
        </div>
      </Card>

      {(naac_exempt || twin.naac_warning) && (
        <div className="flex items-start gap-2.5 bg-warning-bg rounded-xl p-3.5">
          <IconAlertTriangle size={16} stroke={1.75} className="text-warning-text shrink-0 mt-0.5" />
          <span className="text-[12px] text-warning-text leading-relaxed">
            {naac_exempt ? 'This institution is NAAC-exempt (autonomous). The grade above is a hypothetical twin projection, not an actual accreditation.' : twin.naac_warning}
            {' '}The underlying model was trained only on A++/A+ labeled institutions.
          </span>
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
        <IconSparkles size={12} stroke={1.75} />
        Every number on this page is computed live by the trained twin.
      </div>
    </div>
  )
}

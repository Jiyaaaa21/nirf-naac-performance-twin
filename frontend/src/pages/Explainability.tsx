import { useEffect, useState } from 'react'
import { BarChart, Bar, Cell, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, ReferenceLine, ScatterChart, Scatter } from 'recharts'
import { IconInfoCircle, IconAlertTriangle } from '@tabler/icons-react'
import { api } from '../api/client'
import type { ThesisImpact } from '../types/api'
import { useSelection } from '../context/SelectionContext'
import Card from '../components/Card'

interface ExplainEntry { type: string; note?: string; values: Record<string, number> }

const PILLARS = ['TLR', 'RPC', 'GO', 'OI', 'Perception'] as const

export default function Explainability() {
  const { university } = useSelection()
  const [report, setReport] = useState<Record<string, ExplainEntry> | null>(null)
  const [modelReport, setModelReport] = useState<any>(null)
  const [thesis, setThesis] = useState<ThesisImpact | null>(null)
  const [activePillar, setActivePillar] = useState<string>('RPC')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([api.explainabilityReport(), api.modelReport(), api.thesisImpact()])
      .then(([e, m, t]) => { setReport(e); setModelReport(m); setThesis(t) })
      .catch((err) => setError(err.message))
  }, [])

  if (error) return <Card><span className="text-danger-text">Failed to load: {error}</span></Card>
  if (!report) return <Card><span className="text-text-secondary">Loading explainability data...</span></Card>

  const entry = report[activePillar]
  const chartData = entry
    ? Object.entries(entry.values).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k, v]) => ({ feature: k.replace(/_/g, ' '), value: v }))
    : []

  const modelInfo = modelReport?.pillar_best_model?.[activePillar]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        {PILLARS.map((p) => (
          <button
            key={p}
            onClick={() => setActivePillar(p)}
            className={`text-[13px] px-4 py-2 transition-colors ${
              activePillar === p ? 'bg-accent text-white font-semibold rounded-full' : 'bg-surface-sunken border border-border text-text-secondary hover:border-border-strong hover:text-text-primary rounded-full'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      <Card
        title={`${activePillar} \u2014 feature contribution`}
        subtitle={entry?.type === 'shap_mean_abs' ? 'Mean |SHAP value| across all institution-years' : 'Standardized coefficients (effect of +1 std-dev)'}
      >
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="feature" tick={{ fill: '#6e6b7b', fontSize: 11 }} axisLine={false} tickLine={false} width={200} />
              <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, background: '#ffffff', color: '#2f2b3d' }} />
              {entry?.type !== 'shap_mean_abs' && <ReferenceLine x={0} stroke="rgba(47,43,61,0.16)" />}
              <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                {chartData.map((d, i) => <Cell key={i} fill={d.value >= 0 ? '#7367f0' : '#ea5455'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {modelInfo && (
        <div className="flex items-start gap-2.5 bg-accent-bg rounded-xl p-3.5">
          <IconInfoCircle size={16} stroke={1.75} className="text-accent-text shrink-0 mt-0.5" />
          <span className="text-[12px] text-accent-text leading-relaxed">
            {activePillar} is predicted by <strong className="font-medium">{modelInfo.model}</strong>, cross-validated R\u00b2 = {modelInfo.r2_cv}, MAE = {modelInfo.mae_cv} (n={modelInfo.n}).
            {entry?.type !== 'shap_mean_abs'
              ? ' As a linear model, values above are exact effect sizes, not approximations.'
              : ' As a tree ensemble, values above are mean absolute SHAP contributions -- direction (positive/negative) is not shown by this aggregate view.'}
          </span>
        </div>
      )}

      {thesis && (
        <Card
          title="Thesis output impact on ranking"
          subtitle="Answers the problem statement's explicit question: how much does thesis output affect RPC / ranking?"
        >
          <div className="flex items-baseline gap-3 mb-4">
            <span className="font-display text-[26px] font-semibold text-text-primary">
              r = {thesis.thesis_per_faculty_vs_rpc_correlation}
            </span>
            <span className="text-[12.5px] text-text-secondary">correlation between thesis output per faculty and RPC score</span>
          </div>

          <div className="h-[240px] mb-4">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" />
                <XAxis
                  type="number" dataKey="thesis_per_faculty" name="Thesis / faculty"
                  tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false}
                  label={{ value: 'Thesis count per faculty', position: 'insideBottom', offset: -18, fontSize: 11, fill: '#a5a3b0' }}
                />
                <YAxis
                  type="number" dataKey="rpc" name="RPC score"
                  tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false}
                  label={{ value: 'RPC score', angle: -90, position: 'insideLeft', fontSize: 11, fill: '#a5a3b0' }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, background: '#ffffff', color: '#2f2b3d' }}
                  formatter={(value, name) => [value, name ?? '']}
                  labelFormatter={() => ''}
                />
                <Scatter
                  data={thesis.scatter.filter((s) => s.university !== university)}
                  fill="#9e95f5"
                />
                <Scatter
                  data={thesis.scatter.filter((s) => s.university === university)}
                  fill="#7367f0"
                  shape="star"
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>

          <div className="text-[11.5px] text-text-muted mb-4">
            Purple points = other institution-years in the cohort. Highlighted star = {university}'s own history.
          </div>

          <div className="mb-4">
            <div className="text-[12px] font-medium text-text-primary mb-2">RPC driver strength, ranked</div>
            <div className="flex flex-col gap-1.5">
              {Object.entries(thesis.rpc_driver_correlations_ranked).map(([driver, corr]) => (
                <div key={driver} className="flex items-center gap-2">
                  <span className="text-[11.5px] text-text-secondary w-52 shrink-0">{driver.replace(/_/g, ' ')}</span>
                  <div className="flex-1 bg-surface-sunken rounded h-1.5">
                    <div
                      className={`h-full rounded ${driver === 'Thesis_per_Faculty' ? 'bg-warning' : 'bg-accent'}`}
                      style={{ width: `${Math.abs(corr) * 100}%` }}
                    />
                  </div>
                  <span className="text-[11.5px] font-medium text-text-primary w-10 text-right">{corr}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-warning-bg rounded-xl p-3">
            <IconAlertTriangle size={15} stroke={1.75} className="text-warning-text shrink-0 mt-0.5" />
            <span className="text-[11.5px] text-warning-text leading-relaxed">{thesis.limitation}</span>
          </div>
        </Card>
      )}
    </div>
  )
}

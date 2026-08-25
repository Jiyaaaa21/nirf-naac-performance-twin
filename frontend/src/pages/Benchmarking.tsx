import { useEffect, useState, Fragment } from 'react'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Legend } from 'recharts'
import { IconUsersGroup, IconCheck } from '@tabler/icons-react'
import { useSelection } from '../context/SelectionContext'
import { api } from '../api/client'
import type { BenchmarkRow, CohortTableRow } from '../types/api'
import Card from '../components/Card'
import CohortTable from '../components/CohortTable'

const METRIC_GROUPS: Record<string, string[]> = {
  'Nirf pillars': ['NIRF_Score', 'TLR', 'RPC', 'GO', 'OI', 'Perception'],
  Research: ['Publications', 'Citations', 'Patents', 'Research_Funding_Cr', 'Sponsored_Projects'],
  Resources: ['Faculty_Count', 'Faculty_Salary_Cr', 'Infrastructure_Expenditure_Cr'],
  Outcomes: ['Placement_Rate', 'Median_Salary_LPA', 'Higher_Studies_Percentage'],
}

export default function Benchmarking() {
  const { university, year, universities, loading: selectionLoading } = useSelection()
  const [peers, setPeers] = useState<string[]>([])
  const [metricGroup, setMetricGroup] = useState('Nirf pillars')
  const [rows, setRows] = useState<BenchmarkRow[]>([])
  const [tableRows, setTableRows] = useState<CohortTableRow[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (selectionLoading || universities.length === 0) return
    setPeers(universities.filter((u) => u !== university).slice(0, 5))
  }, [university, universities, selectionLoading])

  useEffect(() => {
    if (!university || !year || peers.length === 0) return
    api.benchmark(university, year, peers, METRIC_GROUPS[metricGroup])
      .then(setRows)
      .catch((e) => setError(e.message))
  }, [university, year, peers, metricGroup])

  useEffect(() => {
    if (!year) return
    api.cohortTable(year).then(setTableRows).catch((e) => setError(e.message))
  }, [year])

  const togglePeer = (u: string) => {
    setPeers((p) => (p.includes(u) ? p.filter((x) => x !== u) : [...p, u]))
  }

  if (error) return <Card><span className="text-danger-text">Failed to load: {error}</span></Card>

  const chartData = rows.map((r) => ({
    metric: r.metric.replace(/_/g, ' '),
    'This institution': r.university,
    'Peer average': r.peer_avg,
    'Peer best': r.peer_best,
  }))

  const biggestGap = rows.length ? rows.reduce((a, b) => ((b.gap_to_best ?? 0) > (a.gap_to_best ?? 0) ? b : a)) : null

  return (
    <div className="flex flex-col gap-5">
      <Card title="Peer group" subtitle="Choose which institutions to benchmark against">
        <div className="flex flex-wrap gap-2">
          {universities.filter((u) => u !== university).map((u) => (
            <button
              key={u}
              onClick={() => togglePeer(u)}
              className={`flex items-center gap-1.5 text-[11.5px] px-3 py-1.5 rounded-full border transition-colors ${
                peers.includes(u)
                  ? 'bg-accent text-white border-accent font-medium shadow-[var(--shadow-xs)]'
                  : 'bg-surface-sunken text-text-secondary border-border hover:border-border-strong hover:text-text-primary'
              }`}
            >
              {peers.includes(u) && <IconCheck size={12} stroke={2.5} />}
              {u}
            </button>
          ))}
        </div>
      </Card>

      <div className="flex gap-2">
        {Object.keys(METRIC_GROUPS).map((g) => (
          <button
            key={g}
            onClick={() => setMetricGroup(g)}
            className={`text-[12.5px] px-4 py-2 transition-colors ${
              metricGroup === g ? 'bg-accent text-white font-semibold rounded-full' : 'bg-surface-sunken border border-border text-text-secondary hover:border-border-strong hover:text-text-primary rounded-full'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      {peers.length === 0 ? (
        <Card><span className="text-text-muted text-[13px]">Select at least one peer institution above.</span></Card>
      ) : (
        <>
          <Card title={`${university} vs peers`} subtitle={`${year} \u00b7 ${peers.length} peer institution(s)`}>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(47,43,61,0.06)" vertical={false} />
                  <XAxis dataKey="metric" tick={{ fill: '#6e6b7b', fontSize: 11 }} axisLine={false} tickLine={false} interval={0} angle={-20} textAnchor="end" height={60} />
                  <YAxis tick={{ fill: '#a5a3b0', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, boxShadow: 'var(--shadow-md)', background: '#ffffff', color: '#2f2b3d' }} />
                  <Legend wrapperStyle={{ fontSize: 11.5 }} />
                  <Bar dataKey="This institution" fill="#7367f0" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Peer average" fill="#9e95f5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Peer best" fill="#28c76f" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {biggestGap && (
            <div className="flex items-start gap-2.5 bg-warning-bg rounded-xl p-3.5">
              <IconUsersGroup size={16} stroke={1.75} className="text-warning-text shrink-0 mt-0.5" />
              <span className="text-[12px] text-warning-text leading-relaxed">
                Largest gap to peer-best: <strong className="font-medium">{biggestGap.metric.replace(/_/g, ' ')}</strong> ({biggestGap.university} vs peer-best {biggestGap.peer_best}, gap {biggestGap.gap_to_best})
              </span>
            </div>
          )}

          <Card title="Detail">
            <div className="grid grid-cols-4 gap-x-4 gap-y-2 text-[12px]">
              <div className="text-text-muted font-medium">Metric</div>
              <div className="text-text-muted font-medium text-right">This institution</div>
              <div className="text-text-muted font-medium text-right">Peer avg</div>
              <div className="text-text-muted font-medium text-right">Peer best</div>
              {rows.map((r) => (
                <Fragment key={r.metric}>
                  <div className="text-text-secondary py-1 border-t border-border">{r.metric.replace(/_/g, ' ')}</div>
                  <div className="text-text-primary text-right py-1 border-t border-border">{r.university ?? '--'}</div>
                  <div className="text-text-secondary text-right py-1 border-t border-border">{r.peer_avg ?? '--'}</div>
                  <div className="text-text-secondary text-right py-1 border-t border-border">{r.peer_best ?? '--'}</div>
                </Fragment>
              ))}
            </div>
          </Card>
        </>
      )}

      <Card title="Full cohort explorer" subtitle="All 28 institutions, sortable, searchable, exportable">
        <CohortTable rows={tableRows} year={year} />
      </Card>
    </div>
  )
}

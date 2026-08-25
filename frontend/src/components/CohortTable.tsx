import { useMemo, useState } from 'react'
import { IconArrowUp, IconArrowDown, IconDownload, IconSearch } from '@tabler/icons-react'
import type { CohortTableRow } from '../types/api'

type SortKey = keyof CohortTableRow

const COLUMNS: { key: SortKey; label: string; align?: 'right' }[] = [
  { key: 'nirf_rank', label: 'Rank', align: 'right' },
  { key: 'university', label: 'University' },
  { key: 'nirf_score', label: 'Score', align: 'right' },
  { key: 'tlr', label: 'TLR', align: 'right' },
  { key: 'rpc', label: 'RPC', align: 'right' },
  { key: 'go', label: 'GO', align: 'right' },
  { key: 'oi', label: 'OI', align: 'right' },
  { key: 'perception', label: 'Perception', align: 'right' },
  { key: 'faculty_count', label: 'Faculty', align: 'right' },
]

function toCsv(rows: CohortTableRow[]): string {
  const headers = ['Rank', 'University', 'Score', 'TLR', 'RPC', 'GO', 'OI', 'Perception', 'Faculty', 'NAAC']
  const lines = rows.map((r) =>
    [r.nirf_rank, `"${r.university}"`, r.nirf_score, r.tlr, r.rpc, r.go, r.oi, r.perception, r.faculty_count, r.naac_exempt ? 'Exempt' : r.naac_grade ?? '--'].join(','),
  )
  return [headers.join(','), ...lines].join('\n')
}

export default function CohortTable({ rows, year }: { rows: CohortTableRow[]; year: number }) {
  const [sortKey, setSortKey] = useState<SortKey>('nirf_rank')
  const [sortAsc, setSortAsc] = useState(true)
  const [search, setSearch] = useState('')

  const filtered = useMemo(
    () => rows.filter((r) => r.university.toLowerCase().includes(search.toLowerCase())),
    [rows, search],
  )

  const sorted = useMemo(() => {
    const copy = [...filtered]
    copy.sort((a, b) => {
      const av = a[sortKey]
      const bv = b[sortKey]
      if (typeof av === 'string' && typeof bv === 'string') return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av)
      return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av)
    })
    return copy
  }, [filtered, sortKey, sortAsc])

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) setSortAsc((a) => !a)
    else { setSortKey(key); setSortAsc(true) }
  }

  const exportCsv = () => {
    const csv = toCsv(sorted)
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nirf_cohort_${year}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div className="relative">
          <IconSearch size={13} stroke={1.75} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search institutions..."
            className="text-[12px] pl-7 pr-3 py-1.5 rounded-lg bg-surface-sunken border border-border outline-none w-56"
          />
        </div>
        <button
          onClick={exportCsv}
          className="flex items-center gap-1.5 text-[12px] font-medium text-text-secondary border border-border rounded-lg px-3 py-1.5 hover:border-border-strong hover:text-text-primary transition-colors"
        >
          <IconDownload size={13} stroke={1.75} />
          Export CSV
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-border">
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  onClick={() => toggleSort(col.key)}
                  className={`py-2 px-2 text-text-muted font-medium cursor-pointer select-none hover:text-text-secondary transition-colors ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.label}
                    {sortKey === col.key && (sortAsc ? <IconArrowUp size={11} /> : <IconArrowDown size={11} />)}
                  </span>
                </th>
              ))}
              <th className="py-2 px-2 text-text-muted font-medium text-left">NAAC</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.university} className="border-b border-border/50 hover:bg-surface-sunken transition-colors">
                <td className="py-2 px-2 text-right text-text-secondary tabular-nums">
                  #{r.nirf_rank}
                  {r.is_top10 && <span className="ml-1.5 text-[9px] font-medium bg-accent-bg text-accent-text px-1.5 py-0.5 rounded-full">TOP 10</span>}
                </td>
                <td className="py-2 px-2 text-text-primary font-medium">{r.university}</td>
                <td className="py-2 px-2 text-right text-text-primary tabular-nums font-medium">{r.nirf_score}</td>
                <td className="py-2 px-2 text-right text-text-secondary tabular-nums">{r.tlr}</td>
                <td className="py-2 px-2 text-right text-text-secondary tabular-nums">{r.rpc}</td>
                <td className="py-2 px-2 text-right text-text-secondary tabular-nums">{r.go}</td>
                <td className="py-2 px-2 text-right text-text-secondary tabular-nums">{r.oi}</td>
                <td className="py-2 px-2 text-right text-text-secondary tabular-nums">{r.perception}</td>
                <td className="py-2 px-2 text-right text-text-secondary tabular-nums">{r.faculty_count}</td>
                <td className="py-2 px-2">
                  {r.naac_exempt ? (
                    <span className="text-[10px] font-medium bg-surface-sunken text-text-muted px-1.5 py-0.5 rounded-full">Exempt</span>
                  ) : (
                    <span className="text-[10px] font-medium bg-success-bg text-success-text px-1.5 py-0.5 rounded-full">{r.naac_grade}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-[11px] text-text-muted mt-2">{sorted.length} of {rows.length} institutions &middot; {year}</div>
    </div>
  )
}

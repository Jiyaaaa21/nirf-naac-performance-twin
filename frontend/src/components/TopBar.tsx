import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { IconSearch, IconBell, IconAlertTriangle, IconInfoCircle, IconChevronDown } from '@tabler/icons-react'
import { useSelection } from '../context/SelectionContext'
import { api } from '../api/client'

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Dashboard', subtitle: 'Live predictions from the trained twin engine' },
  '/benchmarking': { title: 'Benchmarking', subtitle: 'Compare against a chosen peer group' },
  '/simulator': { title: 'Twin simulator', subtitle: 'Adjust levers and see predicted impact instantly' },
  '/budget': { title: 'Budget optimizer', subtitle: 'Allocate a budget across fundable levers by ROI' },
  '/explainability': { title: 'Explainability', subtitle: 'Why the twin predicts what it predicts' },
  '/scenarios': { title: 'Scenario lab', subtitle: 'Compare multiple what-if scenarios side by side' },
}

interface Flag { level: 'warning' | 'info'; text: string }

export default function TopBar() {
  const location = useLocation()
  const meta = PAGE_META[location.pathname] ?? { title: '', subtitle: '' }
  const { universities, university, setUniversity, years, year, setYear } = useSelection()
  const [flags, setFlags] = useState<Flag[]>([])
  const [showNotifs, setShowNotifs] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    if (!university || !year) return
    api.getBaseline(university, year).then((b) => {
      const f: Flag[] = []
      if (b.naac_exempt) {
        f.push({ level: 'info', text: `${university} is NAAC-exempt -- any grade shown is a hypothetical twin projection, not an actual accreditation.` })
      } else if (b.twin.naac_warning) {
        f.push({ level: 'warning', text: b.twin.naac_warning })
      }
      const weakPillars = (Object.entries(b.twin.pillars) as [string, number][]).filter(([, v]) => v < 70)
      if (weakPillars.length > 0) {
        f.push({
          level: 'warning',
          text: `${weakPillars.map(([k, v]) => `${k} (${v.toFixed(1)})`).join(', ')} ${weakPillars.length > 1 ? 'are' : 'is'} below 70 -- weak relative to this cohort.`,
        })
      }
      f.push({ level: 'info', text: 'Twin engine validated to within \u00b11.55 points across 4 held-out institutions.' })
      setFlags(f)
    }).catch(() => setFlags([]))
  }, [university, year])

  const filteredUniversities = searchQuery
    ? universities.filter((u) => u.toLowerCase().includes(searchQuery.toLowerCase()))
    : universities

  return (
    <div className="h-20 glass sticky top-0 z-20 flex items-center justify-between px-7 shadow-[var(--shadow-xs)]">
      <div>
        <h1 className="font-display text-[16px] font-semibold text-text-primary leading-tight flex items-center gap-2">
          {meta.title}
          <span className="flex items-center gap-1 text-[9.5px] font-medium text-success-text bg-success-bg px-1.5 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-success live-dot" />
            LIVE
          </span>
        </h1>
        <p className="text-[11.5px] text-text-muted leading-tight">{meta.subtitle}</p>
      </div>

      <div className="flex items-center gap-2 relative">
        <div className="relative">
          <button
            onClick={() => { setSearchOpen((s) => !s); setSearchQuery('') }}
            className="text-[12.5px] px-3 py-1.5 rounded-full border border-border bg-surface-sunken max-w-[240px] flex items-center gap-1.5 text-text-primary truncate"
          >
            <IconSearch size={13} stroke={1.75} className="text-text-muted shrink-0" />
            <span className="truncate">{university}</span>
            <IconChevronDown size={13} stroke={1.75} className="text-text-muted shrink-0 ml-auto" />
          </button>
          <AnimatePresence>
            {searchOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                className="absolute top-full mt-1.5 left-0 w-72 bg-surface rounded-2xl border border-border/50 shadow-[var(--shadow-lg)] p-2 z-30"
              >
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search institutions..."
                  className="w-full text-[12.5px] px-2.5 py-1.5 rounded-lg bg-surface-sunken border border-border mb-1.5 outline-none"
                />
                <div className="max-h-64 overflow-y-auto flex flex-col gap-0.5">
                  {filteredUniversities.map((u) => (
                    <button
                      key={u}
                      onClick={() => { setUniversity(u); setSearchOpen(false) }}
                      className={`text-left text-[12px] px-2.5 py-1.5 rounded-lg transition-colors ${
                        u === university ? 'bg-accent-bg text-accent-text' : 'text-text-secondary hover:bg-surface-sunken hover:text-text-primary'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                  {filteredUniversities.length === 0 && (
                    <div className="text-[12px] text-text-muted px-2.5 py-2">No matches</div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="text-[12.5px] px-3 py-1.5 rounded-full border border-border bg-surface-sunken w-[80px]"
        >
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <div className="w-px h-6 bg-border mx-1" />

        <div className="relative">
          <button
            onClick={() => setShowNotifs((s) => !s)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:bg-surface-sunken hover:text-text-secondary transition-colors relative"
          >
            <IconBell size={16} stroke={1.75} />
            {flags.some((f) => f.level === 'warning') && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-warning" />
            )}
          </button>
          <AnimatePresence>
            {showNotifs && (
              <motion.div
                initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                className="absolute top-full mt-1.5 right-0 w-80 bg-surface rounded-2xl border border-border/50 shadow-[var(--shadow-lg)] p-2 z-30"
              >
                <div className="text-[11px] font-medium text-text-muted uppercase tracking-wide px-2 py-1.5">
                  Data & model flags &middot; {university}
                </div>
                <div className="flex flex-col gap-1.5 max-h-72 overflow-y-auto">
                  {flags.map((f, i) => (
                    <div key={i} className={`flex items-start gap-2 rounded-lg p-2.5 text-[11.5px] leading-relaxed ${f.level === 'warning' ? 'bg-warning-bg text-warning-text' : 'bg-accent-bg text-accent-text'}`}>
                      {f.level === 'warning' ? <IconAlertTriangle size={14} stroke={1.75} className="shrink-0 mt-0.5" /> : <IconInfoCircle size={14} stroke={1.75} className="shrink-0 mt-0.5" />}
                      {f.text}
                    </div>
                  ))}
                  {flags.length === 0 && <div className="text-[12px] text-text-muted px-2 py-2">No flags for this institution.</div>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

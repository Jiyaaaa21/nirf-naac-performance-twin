import { motion } from 'framer-motion'
import { useState } from 'react'
import { IconChevronDown } from '@tabler/icons-react'

interface PillarR2 { pillar: string; r2: number; color: string }

export default function ConfidenceRing({ pillars }: { pillars: PillarR2[] }) {
  const [expanded, setExpanded] = useState(false)
  const avg = pillars.reduce((sum, p) => sum + p.r2, 0) / pillars.length
  const pct = Math.round(avg * 100)

  const size = 128
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - avg)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-[20px] p-5 shadow-[var(--shadow-sm)]"
    >
      <div className="flex items-center gap-5">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(115,103,240,0.12)" strokeWidth={10} fill="none" />
            <motion.circle
              cx={size / 2} cy={size / 2} r={radius} stroke="#7367f0" strokeWidth={10} fill="none" strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: 1.1, ease: 'easeOut' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-[28px] font-extrabold text-text-primary">{pct}%</span>
            <span className="text-[10px] text-text-muted">avg R\u00b2</span>
          </div>
        </div>
        <div className="flex-1">
          <div className="text-[14.5px] font-bold text-text-primary font-display">Twin confidence</div>
          <div className="text-[12px] text-text-muted mt-0.5 mb-3">Average cross-validated R\u00b2 across all 5 pillar models</div>
          <button
            onClick={() => setExpanded((e) => !e)}
            className="flex items-center gap-1 text-[11.5px] font-medium text-accent-text hover:text-accent-hover transition-colors"
          >
            {expanded ? 'Hide' : 'Show'} per-pillar breakdown
            <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <IconChevronDown size={13} stroke={2} />
            </motion.span>
          </button>
        </div>
      </div>

      <motion.div
        initial={false}
        animate={{ height: expanded ? 'auto' : 0, opacity: expanded ? 1 : 0 }}
        transition={{ duration: 0.25 }}
        className="overflow-hidden"
      >
        <div className="grid grid-cols-5 gap-2 mt-4 pt-4 border-t border-border">
          {pillars.map((p) => (
            <div key={p.pillar} className="text-center">
              <div className="text-[15px] font-bold" style={{ color: p.color }}>{Math.round(p.r2 * 100)}%</div>
              <div className="text-[10px] text-text-muted mt-0.5">{p.pillar}</div>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  )
}

import { motion } from 'framer-motion'
import type { PillarTrendPoint } from '../types/api'

const PILLARS = ['TLR', 'RPC', 'GO', 'OI', 'Perception'] as const

function cellColor(value: number): string {
  // 0-100 scale -> interpolate from dim to bright accent
  const pct = Math.max(0, Math.min(100, value)) / 100
  const alpha = 0.08 + pct * 0.55
  return `rgba(123, 121, 255, ${alpha.toFixed(2)})`
}

export default function PillarHeatmap({ data }: { data: PillarTrendPoint[] }) {
  if (data.length === 0) return null

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate" style={{ borderSpacing: 4 }}>
        <thead>
          <tr>
            <th className="text-left text-[11px] text-text-muted font-medium pb-1 pl-1">Pillar</th>
            {data.map((d) => (
              <th key={d.year} className="text-[11px] text-text-muted font-medium pb-1 w-16">{d.year}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PILLARS.map((pillar, pIdx) => (
            <tr key={pillar}>
              <td className="text-[11.5px] text-text-secondary pr-2 pl-1 whitespace-nowrap">{pillar}</td>
              {data.map((d, yIdx) => (
                <td key={d.year}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25, delay: (pIdx * data.length + yIdx) * 0.02 }}
                    className="rounded-lg h-11 flex items-center justify-center text-[12px] font-medium text-text-primary tabular-nums"
                    style={{ background: cellColor(d[pillar]) }}
                    title={`${pillar} ${d.year}: ${d[pillar]}`}
                  >
                    {d[pillar].toFixed(0)}
                  </motion.div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

import type { Icon } from '@tabler/icons-react'
import { IconArrowUpRight, IconArrowDownRight } from '@tabler/icons-react'
import { motion } from 'framer-motion'
import { LineChart, Line, YAxis, ResponsiveContainer } from 'recharts'
import AnimatedNumber from './AnimatedNumber'

interface KpiCardProps {
  icon: Icon
  label: string
  value: number
  decimals?: number
  suffix?: string
  displayOverride?: string
  sublabel?: string
  trend?: { value: string; positive: boolean } | null
  accent?: 'accent' | 'success' | 'warning' | 'danger' | 'info'
  sparkline?: number[]
  delay?: number
}

const ACCENT_MAP = {
  accent: { bg: 'bg-accent-bg', text: 'text-accent-text', stroke: '#7367f0' },
  success: { bg: 'bg-success-bg', text: 'text-success-text', stroke: '#28c76f' },
  warning: { bg: 'bg-warning-bg', text: 'text-warning-text', stroke: '#ff9f43' },
  danger: { bg: 'bg-danger-bg', text: 'text-danger-text', stroke: '#ea5455' },
  info: { bg: 'bg-info-bg', text: 'text-info-text', stroke: '#00cfe8' },
}

export default function KpiCard({
  icon: Icon, label, value, decimals = 0, suffix = '', displayOverride, sublabel, trend, accent = 'accent', sparkline, delay = 0,
}: KpiCardProps) {
  const colors = ACCENT_MAP[accent]
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: 'easeOut' }}
      whileHover={{ y: -3, boxShadow: 'var(--shadow-md)' }}
      className="bg-surface shine rounded-[20px] p-5 shadow-[var(--shadow-sm)]"
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`w-11 h-11 rounded-full ${colors.bg} flex items-center justify-center`}>
          <Icon size={20} stroke={1.75} className={colors.text} />
        </div>
        {trend && (
          <div className={`flex items-center gap-0.5 text-[11px] font-semibold ${trend.positive ? 'text-success-text' : 'text-danger-text'}`}>
            {trend.positive ? <IconArrowUpRight size={13} stroke={2.25} /> : <IconArrowDownRight size={13} stroke={2.25} />}
            {trend.value}
          </div>
        )}
      </div>
      <div className="font-display text-[24px] font-bold tracking-tight text-text-primary">
        {displayOverride ?? (<><AnimatedNumber value={value} decimals={decimals} />{suffix}</>)}
      </div>
      <div className="text-[12.5px] text-text-secondary mt-0.5">{label}</div>
      {sublabel && <div className="text-[11px] text-text-muted mt-1">{sublabel}</div>}
      {sparkline && sparkline.length > 1 && (
        <div className="h-6 mt-2 -mb-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sparkline.map((v, i) => ({ i, v }))}>
              <YAxis hide domain={['dataMin - 0.5', 'dataMax + 0.5']} />
              <Line type="monotone" dataKey="v" stroke={colors.stroke} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </motion.div>
  )
}

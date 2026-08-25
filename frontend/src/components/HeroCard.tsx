import { motion } from 'framer-motion'
import { LineChart, Line, YAxis, ResponsiveContainer } from 'recharts'
import { IconArrowUpRight, IconArrowDownRight, IconTrophy } from '@tabler/icons-react'
import AnimatedNumber from './AnimatedNumber'

interface HeroCardProps {
  label: string
  value: number
  decimals?: number
  actualValue?: string
  trend?: { value: string; positive: boolean } | null
  sparkline: number[]
  chips: { label: string; value: string; tone?: 'accent' | 'success' | 'warning' }[]
}

export default function HeroCard({ label, value, decimals = 2, actualValue, trend, sparkline, chips }: HeroCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="rounded-[20px] p-6 shadow-[var(--shadow-md)] relative overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #7367f0, #8b7ff3)' }}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[12.5px] text-white/75 font-medium">{label}</div>
          <div className="flex items-baseline gap-2.5 mt-1.5">
            <span className="font-display text-[42px] font-extrabold tabular-nums tracking-tight text-white leading-none">
              <AnimatedNumber value={value} decimals={decimals} />
            </span>
            {trend && (
              <span className={`flex items-center gap-0.5 text-[13px] font-semibold mb-1 ${trend.positive ? 'text-white' : 'text-white/80'}`}>
                {trend.positive ? <IconArrowUpRight size={15} stroke={2.25} /> : <IconArrowDownRight size={15} stroke={2.25} />}
                {trend.value}
              </span>
            )}
          </div>
          {actualValue && <div className="text-[11.5px] text-white/70 mt-1.5">{actualValue}</div>}
        </div>
        <div className="w-14 h-14 rounded-full bg-white/15 flex items-center justify-center shrink-0">
          <IconTrophy size={26} stroke={1.75} className="text-white" />
        </div>
      </div>
      <div className="w-28 h-12 mt-2 opacity-90">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={sparkline.map((v, i) => ({ i, v }))}>
            <YAxis hide domain={['dataMin - 0.5', 'dataMax + 0.5']} />
            <Line type="monotone" dataKey="v" stroke="white" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex gap-2 mt-3 flex-wrap">
        {chips.map((chip) => (
          <div key={chip.label} className="px-3 py-1.5 rounded-full text-[11.5px] bg-white/15 text-white">
            <span className="opacity-70">{chip.label}</span> <span className="font-semibold">{chip.value}</span>
          </div>
        ))}
      </div>
    </motion.div>
  )
}

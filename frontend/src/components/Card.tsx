import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

export default function Card({
  title, subtitle, children, className = '', delay = 0, action,
}: { title?: string; subtitle?: string; children: ReactNode; className?: string; delay?: number; action?: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay, ease: 'easeOut' }}
      className={`bg-surface rounded-[20px] p-5 shadow-[var(--shadow-sm)] ${className}`}
    >
      {(title || action) && (
        <div className="flex items-start justify-between mb-4">
          <div>
            {title && <div className="text-[14.5px] font-bold text-text-primary font-display">{title}</div>}
            {subtitle && <div className="text-[12px] text-text-muted mt-0.5">{subtitle}</div>}
          </div>
          {action}
        </div>
      )}
      {children}
    </motion.div>
  )
}

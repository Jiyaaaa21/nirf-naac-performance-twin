import { NavLink } from 'react-router-dom'
import {
  IconLayoutDashboard, IconScale, IconAdjustments, IconWallet, IconBulb, IconFlask,
  IconHexagonLetterT,
} from '@tabler/icons-react'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: IconLayoutDashboard, exact: true, badge: 28 },
  { to: '/benchmarking', label: 'Benchmarking', icon: IconScale },
  { to: '/simulator', label: 'Twin simulator', icon: IconAdjustments },
  { to: '/budget', label: 'Budget optimizer', icon: IconWallet },
  { to: '/explainability', label: 'Explainability', icon: IconBulb },
  { to: '/scenarios', label: 'Scenario lab', icon: IconFlask },
]

export default function Sidebar() {
  return (
    <div className="w-[236px] shrink-0 bg-surface flex flex-col h-screen sticky top-0 shadow-[var(--shadow-xs)]">
      <div className="flex items-center gap-2.5 px-6 h-20">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'linear-gradient(135deg, #7367f0, #9e95f5)' }}
        >
          <IconHexagonLetterT size={18} stroke={2} className="text-white" />
        </div>
        <div className="leading-tight">
          <div className="font-display font-bold text-[14.5px] text-text-primary">Performance twin</div>
          <div className="text-[10.5px] text-text-muted">NIRF &middot; NAAC</div>
        </div>
      </div>

      <div className="flex-1 px-4 py-2 flex flex-col gap-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon, exact, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all ${
                isActive
                  ? 'text-white font-medium shadow-[0_2px_8px_rgba(115,103,240,0.35)]'
                  : 'text-text-secondary hover:bg-surface-sunken'
              }`
            }
            style={({ isActive }: { isActive: boolean }) => isActive ? { background: 'linear-gradient(135deg, #7367f0, #8b7ff3)' } : {}}
          >
            {({ isActive }) => (
              <>
                <Icon size={18} stroke={1.75} className={isActive ? 'text-white' : 'text-text-muted'} />
                {label}
                {badge && (
                  <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-accent-bg text-accent-text'}`}>
                    {badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>

      <div className="p-4">
        <div className="rounded-2xl p-4 glass" style={{ background: 'linear-gradient(135deg, rgba(235,233,253,0.7), rgba(244,243,254,0.7))' }}>
          <div className="text-[10.5px] text-accent-text uppercase tracking-wide font-semibold">Cohort</div>
          <div className="text-[13px] text-text-primary font-medium mt-1.5">28 institutions</div>
          <div className="text-[11.5px] text-text-secondary">2021&ndash;2025 panel data</div>
        </div>
      </div>
    </div>
  )
}

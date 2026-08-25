import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip, Legend } from 'recharts'
import type { PillarScores } from '../types/api'

export default function PillarRadar({ pillars, top10 }: { pillars: PillarScores; top10?: PillarScores | null }) {
  const data = (['TLR', 'RPC', 'GO', 'OI', 'Perception'] as const).map((key) => ({
    pillar: key,
    institution: Number(pillars[key].toFixed(1)),
    ...(top10 ? { top10: Number(top10[key].toFixed(1)) } : {}),
  }))

  return (
    <div>
      <div className="h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%">
            <PolarGrid stroke="rgba(47,43,61,0.10)" />
            <PolarAngleAxis dataKey="pillar" tick={{ fill: '#6e6b7b', fontSize: 12 }} />
            {top10 && (
              <Radar name="Top-10 avg" dataKey="top10" stroke="#a5a3b0" fill="#a5a3b0" fillOpacity={0.10} strokeWidth={1.5} strokeDasharray="4 3" />
            )}
            <Radar name="This institution" dataKey="institution" stroke="#7367f0" fill="#7367f0" fillOpacity={0.22} strokeWidth={2} />
            <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid rgba(47,43,61,0.10)', fontSize: 12, boxShadow: 'var(--shadow-md)', background: '#ffffff', color: '#2f2b3d' }} />
            {top10 && <Legend wrapperStyle={{ fontSize: 11, color: '#6e6b7b' }} />}
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-5 gap-1 mt-1">
        {data.map((d) => (
          <div key={d.pillar} className="text-center">
            <div className="text-[13px] font-semibold text-text-primary">{d.institution.toFixed(1)}</div>
            <div className="text-[10px] text-text-muted">{d.pillar}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

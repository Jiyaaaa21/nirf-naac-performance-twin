import axios from 'axios'
import type {
  BaselineResponse, TrendPoint, SimulateRequest, SimulateResponse,
  BenchmarkRow, LeverRankRow, FundableLever, AllocateBudgetResponse,
  CohortStats, TwinValidation, ThesisImpact, CohortScatterPoint,
  PillarTrendPoint, CohortTableRow, PillarCorrelations,
} from '../types/api'

const client = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' })

export const api = {
  listUniversities: () => client.get<string[]>('/universities').then((r) => r.data),

  listYears: (university: string) =>
    client.get<number[]>(`/universities/${encodeURIComponent(university)}/years`).then((r) => r.data),

  getBaseline: (university: string, year: number) =>
    client.get<BaselineResponse>(`/baseline/${encodeURIComponent(university)}/${year}`).then((r) => r.data),

  getTrend: (university: string) =>
    client.get<TrendPoint[]>(`/trend/${encodeURIComponent(university)}`).then((r) => r.data),

  simulate: (req: SimulateRequest) =>
    client.post<SimulateResponse>('/simulate', req).then((r) => r.data),

  benchmark: (university: string, year: number, peers: string[], metrics: string[]) =>
    client.post<BenchmarkRow[]>('/benchmark', { university, year, peers, metrics }).then((r) => r.data),

  rankLevers: (university: string, year: number, pct = 0.15) =>
    client.post<LeverRankRow[]>('/rank-levers', { university, year, pct }).then((r) => r.data),

  fundableLevers: () =>
    client.get<{ levers: FundableLever[]; note: string }>('/fundable-levers').then((r) => r.data),

  allocateBudget: (university: string, year: number, budget_cr: number, step_cr = 5.0) =>
    client
      .post<AllocateBudgetResponse>('/allocate-budget', { university, year, budget_cr, step_cr })
      .then((r) => r.data),

  modelReport: () => client.get('/model-report').then((r) => r.data),
  explainabilityReport: () => client.get('/explainability-report').then((r) => r.data),
  cohortStats: (year: number) => client.get<CohortStats>(`/cohort-stats/${year}`).then((r) => r.data),
  twinValidation: () => client.get<TwinValidation>('/twin-validation').then((r) => r.data),
  thesisImpact: () => client.get<ThesisImpact>('/thesis-impact').then((r) => r.data),
  cohortScatter: (year: number) => client.get<CohortScatterPoint[]>(`/cohort-scatter/${year}`).then((r) => r.data),
  pillarTrend: (university: string) => client.get<PillarTrendPoint[]>(`/pillar-trend/${encodeURIComponent(university)}`).then((r) => r.data),
  cohortTable: (year: number) => client.get<CohortTableRow[]>(`/cohort-table/${year}`).then((r) => r.data),
  pillarCorrelations: () => client.get<PillarCorrelations>('/pillar-correlations').then((r) => r.data),
}
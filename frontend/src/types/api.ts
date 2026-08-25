// Mirrors backend/schemas.py -- keep in sync manually (documented tradeoff,
// same as twin_engine.py's relationship to notebook 03).

export interface PillarScores {
  TLR: number
  RPC: number
  GO: number
  OI: number
  Perception: number
}

export interface TwinResult {
  pillars: PillarScores
  nirf_score: number
  approx_rank: number
  naac_cgpa: number
  naac_grade: string
  naac_is_extrapolation: boolean
  naac_warning: string | null
}

export interface BaselineResponse {
  university: string
  year: number
  naac_exempt: boolean
  raw: Record<string, unknown>
  twin: TwinResult
}

export interface TrendPoint {
  year: number
  nirf_score: number
  nirf_rank: number
}

export interface SimulateRequest {
  university: string
  year: number
  lever_deltas: Record<string, number>
}

export interface SimulateResponse {
  baseline: TwinResult
  scenario: TwinResult
  changed_levers: Record<string, number>
}

export interface BenchmarkRow {
  metric: string
  university: number | null
  peer_avg: number | null
  peer_best: number | null
  gap_to_best: number | null
}

export interface LeverRankRow {
  lever: string
  change: string
  nirf_score_delta: number
  new_score: number
}

export interface FundableLever {
  key: string
  label: string
}

export interface AllocationStep {
  lever: string
  step_cr: number
  score_gain: number
  roi_per_cr: number
  cumulative_score: number
}

export interface CohortStats {
  year: number
  n_institutions: number
  top10_avg: PillarScores
  cohort_avg: PillarScores
}

export interface TwinValidation {
  mean_abs_diff: number
  n_test_institutions: number
  detail: { university: string; year: number; actual: number; predicted: number; diff: number }[]
}

export interface PillarTrendPoint {
  year: number
  TLR: number
  RPC: number
  GO: number
  OI: number
  Perception: number
}

export interface CohortTableRow {
  university: string
  nirf_rank: number
  nirf_score: number
  tlr: number
  rpc: number
  go: number
  oi: number
  perception: number
  faculty_count: number
  naac_exempt: boolean
  naac_grade: string | null
  is_top10: boolean
}

export interface PillarCorrelations {
  correlations: Record<string, number>
  strongest: string
  weakest: string
  n_institution_years: number
}

export interface CohortScatterPoint {
  university: string
  rpc: number
  go: number
  nirf_score: number
  nirf_rank: number
}

export interface ThesisImpact {
  thesis_per_faculty_vs_rpc_correlation: number
  rpc_driver_correlations_ranked: Record<string, number>
  scatter: { university: string; year: number; thesis_per_faculty: number; rpc: number }[]
  limitation: string
}

export interface AllocateBudgetResponse {
  baseline_score: number
  final_score: number
  total_gain: number
  budget_spent_cr: number
  budget_unspent_cr: number
  step_log: AllocationStep[]
  allocation_summary: Record<string, number>
  unfundable_note: string
}

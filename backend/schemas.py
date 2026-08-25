"""
backend/schemas.py
Pydantic models for the Institutional Performance Twin API.
"""
from pydantic import BaseModel
from typing import Optional


class PillarScores(BaseModel):
    TLR: float
    RPC: float
    GO: float
    OI: float
    Perception: float


class TwinResult(BaseModel):
    pillars: PillarScores
    nirf_score: float
    approx_rank: float
    naac_cgpa: float
    naac_grade: str
    naac_is_extrapolation: bool
    naac_warning: Optional[str] = None


class BaselineResponse(BaseModel):
    university: str
    year: int
    naac_exempt: bool
    raw: dict
    twin: TwinResult


class TrendPoint(BaseModel):
    year: int
    nirf_score: float
    nirf_rank: int


class SimulateRequest(BaseModel):
    university: str
    year: int
    lever_deltas: dict[str, float]  # e.g. {"Faculty_Salary_Cr": 0.15}


class SimulateResponse(BaseModel):
    baseline: TwinResult
    scenario: TwinResult
    changed_levers: dict[str, float]


class BenchmarkRequest(BaseModel):
    university: str
    year: int
    peers: list[str]
    metrics: list[str]


class BenchmarkRow(BaseModel):
    metric: str
    university: Optional[float]
    peer_avg: Optional[float]
    peer_best: Optional[float]
    gap_to_best: Optional[float]


class RankLeversRequest(BaseModel):
    university: str
    year: int
    pct: float = 0.15


class LeverRankRow(BaseModel):
    lever: str
    change: str
    nirf_score_delta: float
    new_score: float


class AllocateBudgetRequest(BaseModel):
    university: str
    year: int
    budget_cr: float
    step_cr: float = 5.0


class AllocationStep(BaseModel):
    lever: str
    step_cr: float
    score_gain: float
    roi_per_cr: float
    cumulative_score: float


class AllocateBudgetResponse(BaseModel):
    baseline_score: float
    final_score: float
    total_gain: float
    budget_spent_cr: float
    budget_unspent_cr: float
    step_log: list[AllocationStep]
    allocation_summary: dict[str, float]
    unfundable_note: str

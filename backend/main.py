"""
backend/main.py
FastAPI backend for the Institutional Performance Twin.

Does NOT reimplement any modeling/simulation logic -- every endpoint calls
directly into src/digital_twin/twin_engine.py and
src/recommendation/recommendation_engine.py, both already validated across
Phases 7-10 (notebooks 04-07). This file is a thin HTTP wrapper, nothing more.

Run:  uvicorn main:app --reload --port 8000   (from inside backend/)
"""
import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from src.digital_twin.twin_engine import (
    run_twin, benchmark_peers, marginal_impact_ranking, TARGETS, RAW_LEVERS
)
from src.recommendation.recommendation_engine import (
    rank_all_levers, allocate_budget, FUNDABLE_LEVERS, UNFUNDABLE_NOTE
)
from src.digital_twin.naac_grade_mapping import cgpa_to_grade

from schemas import (
    TwinResult, PillarScores, BaselineResponse, TrendPoint,
    SimulateRequest, SimulateResponse, BenchmarkRequest, BenchmarkRow,
    RankLeversRequest, LeverRankRow, AllocateBudgetRequest,
    AllocateBudgetResponse, AllocationStep,
)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

app = FastAPI(title="Institutional Performance Twin API")

# CORS origins: comma-separated list via env var (set this in your hosting
# platform's dashboard to your deployed frontend's real URL). Falls back to
# local dev origins if unset, so nothing changes for local development.
_default_origins = "http://localhost:5173,http://127.0.0.1:5173"
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", _default_origins).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----------------------------------------------------------------------------
# Load data + models ONCE at startup (not per-request)
# ----------------------------------------------------------------------------
df = pd.read_csv(os.path.join(ROOT, "data", "processed", "processed_dataset.csv"))
models = {t: joblib.load(os.path.join(ROOT, "artifacts", "models", f"model_{t}.joblib")) for t in TARGETS}
naac_model = joblib.load(os.path.join(ROOT, "artifacts", "models", "model_NAAC.joblib"))
naac_feats = joblib.load(os.path.join(ROOT, "artifacts", "models", "naac_features.joblib"))
rank_curve = pd.read_csv(os.path.join(ROOT, "artifacts", "metrics", "rank_curve.csv"))
MODELS_BUNDLE = (models, naac_model, naac_feats, rank_curve)


def _get_baseline_row(university: str, year: int) -> dict:
    row = df[(df["University"] == university) & (df["Year"] == year)]
    if row.empty:
        raise HTTPException(status_code=404, detail=f"No data for {university}, {year}")
    return row.iloc[0].to_dict()


def _twin_result_with_grade(baseline_row: dict) -> TwinResult:
    result = run_twin(baseline_row, *MODELS_BUNDLE)
    grade_info = cgpa_to_grade(result["naac_cgpa"])
    return TwinResult(
        pillars=PillarScores(**result["pillars"]),
        nirf_score=result["nirf_score"],
        approx_rank=result["approx_rank"],
        naac_cgpa=result["naac_cgpa"],
        naac_grade=grade_info["grade"],
        naac_is_extrapolation=grade_info["is_extrapolation"],
        naac_warning=grade_info["warning"],
    )


# ----------------------------------------------------------------------------
# Endpoints
# ----------------------------------------------------------------------------
@app.get("/universities")
def list_universities():
    return sorted(df["University"].unique().tolist())


@app.get("/universities/{university}/years")
def list_years(university: str):
    years = sorted(df[df["University"] == university]["Year"].unique().tolist())
    if not years:
        raise HTTPException(status_code=404, detail=f"Unknown university: {university}")
    return years


@app.get("/baseline/{university}/{year}", response_model=BaselineResponse)
def get_baseline(university: str, year: int):
    baseline_row = _get_baseline_row(university, year)
    twin = _twin_result_with_grade(baseline_row)
    naac_exempt = pd.isna(baseline_row.get("NAAC_Grade"))
    # raw payload: only JSON-serializable primitives, drop NaNs
    raw = {k: (v if not (isinstance(v, float) and pd.isna(v)) else None) for k, v in baseline_row.items()}
    return BaselineResponse(university=university, year=year, naac_exempt=naac_exempt, raw=raw, twin=twin)


@app.get("/trend/{university}", response_model=list[TrendPoint])
def get_trend(university: str):
    sub = df[df["University"] == university].sort_values("Year")
    if sub.empty:
        raise HTTPException(status_code=404, detail=f"Unknown university: {university}")
    return [
        TrendPoint(year=int(r["Year"]), nirf_score=float(r["NIRF_Score"]), nirf_rank=int(r["NIRF_Rank"]))
        for _, r in sub.iterrows()
    ]


@app.post("/simulate", response_model=SimulateResponse)
def simulate(req: SimulateRequest):
    baseline_row = _get_baseline_row(req.university, req.year)
    baseline_twin = _twin_result_with_grade(baseline_row)

    scenario_row = dict(baseline_row)
    for lever, pct in req.lever_deltas.items():
        if lever not in baseline_row:
            raise HTTPException(status_code=400, detail=f"Unknown lever: {lever}")
        scenario_row[lever] = baseline_row[lever] * (1 + pct)
    scenario_twin = _twin_result_with_grade(scenario_row)

    return SimulateResponse(baseline=baseline_twin, scenario=scenario_twin, changed_levers=req.lever_deltas)


@app.post("/benchmark", response_model=list[BenchmarkRow])
def benchmark(req: BenchmarkRequest):
    _get_baseline_row(req.university, req.year)  # 404 if missing
    bdf = benchmark_peers(df, req.university, req.year, req.peers, req.metrics)
    return [
        BenchmarkRow(
            metric=r["Metric"], university=r["University"], peer_avg=r["Peer_Avg"],
            peer_best=r["Peer_Best"], gap_to_best=r["Gap_to_Best"],
        ) for _, r in bdf.iterrows()
    ]


@app.post("/rank-levers", response_model=list[LeverRankRow])
def rank_levers(req: RankLeversRequest):
    baseline_row = _get_baseline_row(req.university, req.year)
    ranking = rank_all_levers(baseline_row, MODELS_BUNDLE, pct=req.pct)
    return [
        LeverRankRow(
            lever=r["Lever"], change=r["Change"],
            nirf_score_delta=r["NIRF_Score_Delta"], new_score=r["New_Score"],
        ) for _, r in ranking.iterrows()
    ]


@app.get("/fundable-levers")
def fundable_levers():
    return {"levers": [{"key": k, "label": v["label"]} for k, v in FUNDABLE_LEVERS.items()], "note": UNFUNDABLE_NOTE}


@app.post("/allocate-budget", response_model=AllocateBudgetResponse)
def allocate(req: AllocateBudgetRequest):
    baseline_row = _get_baseline_row(req.university, req.year)
    result = allocate_budget(baseline_row, MODELS_BUNDLE, budget_cr=req.budget_cr, step_cr=req.step_cr)

    step_log = [
        AllocationStep(
            lever=r["Lever"], step_cr=r["Step_Cr"], score_gain=r["Score_Gain"],
            roi_per_cr=r["ROI_per_Cr"], cumulative_score=r["Cumulative_Score"],
        ) for _, r in result["step_log"].iterrows()
    ] if not result["step_log"].empty else []

    allocation_summary = (
        dict(zip(result["allocation_summary"]["Lever"], result["allocation_summary"]["Total_Cr_Allocated"]))
        if not result["allocation_summary"].empty else {}
    )

    return AllocateBudgetResponse(
        baseline_score=result["baseline_score"], final_score=result["final_score"],
        total_gain=result["total_gain"], budget_spent_cr=result["budget_spent_cr"],
        budget_unspent_cr=result["budget_unspent_cr"], step_log=step_log,
        allocation_summary=allocation_summary, unfundable_note=result["unfundable_note"],
    )


@app.get("/model-report")
def model_report():
    import json
    with open(os.path.join(ROOT, "artifacts", "metrics", "model_report.json")) as f:
        return json.load(f)


@app.get("/explainability-report")
def explainability_report():
    import json
    with open(os.path.join(ROOT, "artifacts", "metrics", "explainability_report.json")) as f:
        return json.load(f)


@app.get("/thesis-impact")
def thesis_impact():
    """Real cohort-wide analysis of thesis output vs RPC, answering the
    problem statement's explicit question. Computed live from the dataset,
    not cached/hardcoded -- so it stays correct if the dataset changes."""
    d = df.copy()
    d["thesis_per_faculty"] = d["Thesis_Count"] / d["Faculty_Count"]
    corr = float(d["thesis_per_faculty"].corr(d["RPC"]))

    rpc_feats_corr = {}
    for feat, col in [
        ("Patents_per_Faculty", d["Patents"] / d["Faculty_Count"]),
        ("Research_Funding_per_Faculty", d["Research_Funding_Cr"] / d["Faculty_Count"]),
        ("Publications_per_Faculty", d["Publications"] / d["Faculty_Count"]),
        ("Thesis_per_Faculty", d["thesis_per_faculty"]),
    ]:
        rpc_feats_corr[feat] = round(float(col.corr(d["RPC"])), 3)

    scatter = [
        {"university": r["University"], "year": int(r["Year"]), "thesis_per_faculty": round(r["thesis_per_faculty"], 3), "rpc": round(r["RPC"], 2)}
        for _, r in d.iterrows()
    ]

    return {
        "thesis_per_faculty_vs_rpc_correlation": round(corr, 3),
        "rpc_driver_correlations_ranked": dict(sorted(rpc_feats_corr.items(), key=lambda x: -abs(x[1]))),
        "scatter": scatter,
        "limitation": (
            "This dataset contains thesis VOLUME only (Thesis_Count) -- no thesis metadata "
            "(subject area, examiner scores, thesis-level citations, completion time). This "
            "analysis can show whether thesis quantity correlates with RPC, but cannot speak "
            "to thesis quality's impact on ranking."
        ),
    }


@app.get("/pillar-trend/{university}")
def pillar_trend(university: str):
    """Real historical pillar scores for one institution across all its
    years -- powers the heatmap. No interpolation for missing years."""
    sub = df[df["University"] == university].sort_values("Year")
    if sub.empty:
        raise HTTPException(status_code=404, detail=f"Unknown university: {university}")
    return [
        {"year": int(r["Year"]), "TLR": round(r["TLR"], 1), "RPC": round(r["RPC"], 1),
         "GO": round(r["GO"], 1), "OI": round(r["OI"], 1), "Perception": round(r["Perception"], 1)}
        for _, r in sub.iterrows()
    ]


@app.get("/cohort-table/{year}")
def cohort_table(year: int):
    """Full per-institution data for the sortable/filterable cohort table."""
    year_df = df[df["Year"] == year]
    if year_df.empty:
        raise HTTPException(status_code=404, detail=f"No data for year {year}")
    top10_cutoff = year_df["NIRF_Rank"].nsmallest(10).max()
    return [
        {
            "university": r["University"],
            "nirf_rank": int(r["NIRF_Rank"]),
            "nirf_score": round(float(r["NIRF_Score"]), 2),
            "tlr": round(float(r["TLR"]), 1), "rpc": round(float(r["RPC"]), 1),
            "go": round(float(r["GO"]), 1), "oi": round(float(r["OI"]), 1),
            "perception": round(float(r["Perception"]), 1),
            "faculty_count": int(r["Faculty_Count"]),
            "naac_exempt": bool(pd.isna(r["NAAC_Grade"])),
            "naac_grade": None if pd.isna(r["NAAC_Grade"]) else r["NAAC_Grade"],
            "is_top10": bool(r["NIRF_Rank"] <= top10_cutoff),
        }
        for _, r in year_df.sort_values("NIRF_Rank").iterrows()
    ]


@app.get("/cohort-scatter/{year}")
def cohort_scatter(year: int):
    """Real per-institution positions for the peer scatter plot: every
    institution's RPC, GO, NIRF_Score, and rank for the given year --
    computed directly from the dataset, not synthesized."""
    year_df = df[df["Year"] == year]
    if year_df.empty:
        raise HTTPException(status_code=404, detail=f"No data for year {year}")
    return [
        {
            "university": r["University"],
            "rpc": round(float(r["RPC"]), 2),
            "go": round(float(r["GO"]), 2),
            "nirf_score": round(float(r["NIRF_Score"]), 2),
            "nirf_rank": int(r["NIRF_Rank"]),
        }
        for _, r in year_df.iterrows()
    ]


@app.get("/cohort-stats/{year}")
def cohort_stats(year: int):
    """Real aggregate stats for the cohort in a given year -- top-10 average
    per pillar, used for radar-chart overlays. Computed directly from the
    dataset, not a separate model."""
    year_df = df[df["Year"] == year]
    if year_df.empty:
        raise HTTPException(status_code=404, detail=f"No data for year {year}")
    top10 = year_df.nsmallest(10, "NIRF_Rank")  # lowest rank number = best
    return {
        "year": year,
        "n_institutions": len(year_df),
        "top10_avg": {t: round(float(top10[t].mean()), 2) for t in TARGETS},
        "cohort_avg": {t: round(float(year_df[t].mean()), 2) for t in TARGETS},
    }


@app.get("/twin-validation")
def twin_validation():
    """Re-runs the Phase 9 validation check live: predicts known institution-years
    and reports how close the twin gets to the real published NIRF_Score. This
    is the honest, real basis for any 'model confidence' or 'accuracy' claim
    shown in the UI -- not a fabricated health score."""
    test_cases = [
        ("Indian Institute of Science Bengaluru", 2025),
        ("National Institute of Technology Karnataka Surathkal", 2024),
        ("Aligarh Muslim University", 2023),
        ("Manipal Academy of Higher Education", 2025),
    ]
    diffs = []
    detail = []
    for uni, yr in test_cases:
        row = df[(df["University"] == uni) & (df["Year"] == yr)]
        if row.empty:
            continue
        baseline_row = row.iloc[0].to_dict()
        result = run_twin(baseline_row, *MODELS_BUNDLE)
        diff = abs(result["nirf_score"] - baseline_row["NIRF_Score"])
        diffs.append(diff)
        detail.append({"university": uni, "year": yr, "actual": baseline_row["NIRF_Score"], "predicted": result["nirf_score"], "diff": round(diff, 2)})
    return {
        "mean_abs_diff": round(sum(diffs) / len(diffs), 2) if diffs else None,
        "n_test_institutions": len(diffs),
        "detail": detail,
    }


@app.get("/pillar-correlations")
def pillar_correlations():
    """Real, live-computed correlation of each pillar with the composite
    NIRF_Score across the full cohort. Powers the dashboard's 'Model insights'
    card -- this used to be hardcoded text; now it's actually queried from
    the dataset on every request, so it can never go stale if the data changes."""
    cols = ["TLR", "RPC", "GO", "OI", "Perception"]
    corr = df[cols + ["NIRF_Score"]].corr()["NIRF_Score"].drop("NIRF_Score")
    ranked = corr.sort_values(ascending=False)
    return {
        "correlations": {k: round(float(v), 3) for k, v in ranked.items()},
        "strongest": ranked.index[0],
        "weakest": ranked.index[-1],
        "n_institution_years": len(df),
    }


@app.get("/health")
def health():
    return {"status": "ok", "universities_loaded": int(df["University"].nunique()), "models_loaded": list(models.keys())}
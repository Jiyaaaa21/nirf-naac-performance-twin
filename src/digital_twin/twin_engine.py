"""
src/digital_twin/twin_engine.py

The reusable simulation core of the Institutional Performance Twin.

Given a baseline institution-year (all raw + engineered columns from
processed_dataset.csv) and a set of lever overrides, this module:
  1. recomputes every engineered ratio feature affected by those levers
     (exactly mirroring the formulas in notebooks/03_feature_engineering.ipynb
     -- kept in sync deliberately, see note at bottom of file)
  2. re-predicts each of the 5 pillar scores using the Phase 7 winning models
     (a mix of LinearRegression and CatBoost, loaded per-pillar)
  3. recombines them into NIRF_Score via the verified weighted formula
  4. interpolates an approximate cohort-relative rank
  5. predicts NAAC CGPA (flagged low-confidence per Phase 7/8 findings)

Also provides peer-benchmarking and marginal-impact-ranking utilities used by
the Recommendation Engine (Phase 10).

NOT UI code. The dashboard (Phase 11) imports and calls into this module —
it does not reimplement any of this logic.
"""
import numpy as np
import pandas as pd

TARGETS = ["TLR", "RPC", "GO", "OI", "Perception"]
NIRF_WEIGHTS = {"TLR": 0.30, "RPC": 0.30, "GO": 0.20, "OI": 0.10, "Perception": 0.10}

FEATURE_SETS = {
    "TLR": ["Student_Faculty_Ratio", "Faculty_Salary_per_Faculty_Lakh",
            "Infra_Lab_Expenditure_per_Student_Lakh", "Library_Expenditure_per_Student_Lakh",
            "Expenditure_per_Student_Lakh", "PhD_Student_Ratio"],
    "RPC": ["Publications_per_Faculty", "Citations_per_Faculty", "Citations_per_Publication",
            "Patents_per_Faculty", "Research_Funding_per_Faculty", "Sponsored_Projects_per_Faculty",
            "Consultancy_per_Faculty", "Thesis_per_PhD_Student", "Thesis_per_Faculty"],
    "GO":  ["Placement_Rate", "Median_Salary_LPA", "Higher_Studies_Percentage",
            "Graduation_Rate", "Placed_of_Graduated"],
    "OI":  ["Female_Percentage", "Outside_State_Pct", "International_Pct",
            "EWS_Pct", "SC_ST_OBC_Pct"],
    "Perception": ["Prior_NIRF_Score", "Prior_NIRF_Rank", "Prior_Perception",
                   "Publications_per_Faculty"],
}

# Levers a user can realistically change in the What-If Simulator (raw, not engineered)
RAW_LEVERS = [
    "Faculty_Count", "Total_Students", "PhD_Students", "Publications", "Citations", "Patents",
    "Research_Funding_Cr", "Consultancy_Revenue_Cr", "Sponsored_Projects",
    "Library_Expenditure_Cr", "Lab_Expenditure_Cr", "Faculty_Salary_Cr",
    "Infrastructure_Expenditure_Cr", "Placement_Rate", "Median_Salary_LPA",
    "Higher_Studies_Percentage", "Graduated_Students", "Placed_Students",
    "Female_Percentage", "Outside_State_Students", "International_Students",
    "EWS_Students", "SC_ST_OBC_Students", "Thesis_Count",
]


def _safe_div(a, b):
    try:
        b = float(b)
        if b == 0 or pd.isna(b):
            return np.nan
        return float(a) / b
    except (TypeError, ValueError):
        return np.nan


def recompute_engineered(baseline_row: dict) -> dict:
    """Given a dict with ALL of a university's baseline columns (as found in
    processed_dataset.csv), with zero or more RAW_LEVERS overridden, recompute
    every engineered ratio feature that depends on those levers. Formulas
    mirror notebooks/03_feature_engineering.ipynb exactly.

    Lag/momentum features (Prior_*) are intentionally left as the baseline
    row's own historical values -- a what-if change this year cannot rewrite
    last year's history (see Phase 6 note on panel gaps).
    """
    r = dict(baseline_row)

    r["Total_Students_Incl_PhD"] = r.get("Total_Students", 0) + r.get("PhD_Students", 0)
    r["Student_Faculty_Ratio"] = _safe_div(r.get("Total_Students"), r.get("Faculty_Count"))
    r["PhD_Student_Ratio"] = _safe_div(r.get("PhD_Students"), r["Total_Students_Incl_PhD"])

    r["Publications_per_Faculty"] = _safe_div(r.get("Publications"), r.get("Faculty_Count"))
    r["Citations_per_Faculty"] = _safe_div(r.get("Citations"), r.get("Faculty_Count"))
    r["Citations_per_Publication"] = _safe_div(r.get("Citations"), r.get("Publications"))
    r["Patents_per_Faculty"] = _safe_div(r.get("Patents"), r.get("Faculty_Count"))
    r["Research_Funding_per_Faculty"] = _safe_div(r.get("Research_Funding_Cr"), r.get("Faculty_Count"))
    r["Sponsored_Projects_per_Faculty"] = _safe_div(r.get("Sponsored_Projects"), r.get("Faculty_Count"))
    r["Consultancy_per_Faculty"] = _safe_div(r.get("Consultancy_Revenue_Cr"), r.get("Faculty_Count"))
    r["Thesis_per_PhD_Student"] = _safe_div(r.get("Thesis_Count"), r.get("PhD_Students"))
    r["Thesis_per_Faculty"] = _safe_div(r.get("Thesis_Count"), r.get("Faculty_Count"))

    total_exp = (r.get("Library_Expenditure_Cr", 0) + r.get("Lab_Expenditure_Cr", 0) +
                 r.get("Faculty_Salary_Cr", 0) + r.get("Infrastructure_Expenditure_Cr", 0))
    r["Total_Expenditure_Cr"] = total_exp
    r["Expenditure_per_Student_Lakh"] = _safe_div(total_exp * 100, r["Total_Students_Incl_PhD"])
    r["Infra_Lab_Expenditure_per_Student_Lakh"] = _safe_div(
        (r.get("Lab_Expenditure_Cr", 0) + r.get("Infrastructure_Expenditure_Cr", 0)) * 100,
        r["Total_Students_Incl_PhD"])
    r["Library_Expenditure_per_Student_Lakh"] = _safe_div(r.get("Library_Expenditure_Cr", 0) * 100, r["Total_Students_Incl_PhD"])
    r["Faculty_Salary_per_Faculty_Lakh"] = _safe_div(r.get("Faculty_Salary_Cr", 0) * 100, r.get("Faculty_Count"))

    r["Graduation_Rate"] = _safe_div(r.get("Graduated_Students"), r.get("Total_Students"))
    r["Placed_of_Graduated"] = _safe_div(r.get("Placed_Students"), r.get("Graduated_Students"))

    total_students = r.get("Total_Students")
    r["Outside_State_Pct"] = _safe_div(r.get("Outside_State_Students"), total_students) * 100 if total_students else np.nan
    r["International_Pct"] = _safe_div(r.get("International_Students"), total_students) * 100 if total_students else np.nan
    r["EWS_Pct"] = _safe_div(r.get("EWS_Students"), total_students) * 100 if total_students else np.nan
    r["SC_ST_OBC_Pct"] = _safe_div(r.get("SC_ST_OBC_Students"), total_students) * 100 if total_students else np.nan

    return r


def predict_pillars(engineered_row: dict, models: dict) -> dict:
    preds = {}
    for target in TARGETS:
        feats = FEATURE_SETS[target]
        X = pd.DataFrame([{f: engineered_row.get(f, np.nan) for f in feats}])
        preds[target] = float(np.clip(models[target].predict(X)[0], 0, 100))
    return preds


def composite_score(pillar_preds: dict) -> float:
    return round(sum(NIRF_WEIGHTS[k] * pillar_preds[k] for k in NIRF_WEIGHTS), 2)


def score_to_rank(score: float, rank_curve: pd.DataFrame) -> float:
    sc = rank_curve.sort_values("NIRF_Score")
    return float(np.interp(score, sc["NIRF_Score"], sc["NIRF_Rank"]))


def predict_naac(engineered_row: dict, naac_model, naac_feats) -> float:
    X = pd.DataFrame([{f: engineered_row.get(f, np.nan) for f in naac_feats}])
    return float(np.clip(naac_model.predict(X)[0], 0, 4))


def run_twin(raw_row: dict, models: dict, naac_model, naac_feats, rank_curve: pd.DataFrame) -> dict:
    eng = recompute_engineered(raw_row)
    pillars = predict_pillars(eng, models)
    score = composite_score(pillars)
    rank = score_to_rank(score, rank_curve)
    naac = predict_naac(eng, naac_model, naac_feats)
    return {
        "pillars": pillars,
        "nirf_score": score,
        "approx_rank": round(rank, 1),
        "naac_cgpa": round(naac, 2),
    }


def benchmark_peers(df: pd.DataFrame, university: str, year: int, peers: list, metrics: list) -> pd.DataFrame:
    own = df[(df["University"] == university) & (df["Year"] == year)]
    peer_rows = df[(df["University"].isin(peers)) & (df["Year"] == year)]
    rows = []
    for m in metrics:
        own_val = own[m].values[0] if len(own) else np.nan
        peer_avg = peer_rows[m].mean()
        peer_best = peer_rows[m].min() if m == "NIRF_Rank" else peer_rows[m].max()
        gap_to_best = peer_best - own_val if pd.notna(own_val) else np.nan
        rows.append({
            "Metric": m,
            "University": round(own_val, 2) if pd.notna(own_val) else None,
            "Peer_Avg": round(peer_avg, 2) if pd.notna(peer_avg) else None,
            "Peer_Best": round(peer_best, 2) if pd.notna(peer_best) else None,
            "Gap_to_Best": round(gap_to_best, 2) if pd.notna(gap_to_best) else None,
        })
    return pd.DataFrame(rows)


def marginal_impact_ranking(raw_row: dict, models_bundle, lever_deltas: dict) -> pd.DataFrame:
    """models_bundle = (models, naac_model, naac_feats, rank_curve)."""
    base = run_twin(raw_row, *models_bundle)
    base_score = base["nirf_score"]
    impacts = []
    for lever, pct in lever_deltas.items():
        new_row = dict(raw_row)
        new_row[lever] = raw_row[lever] * (1 + pct)
        new_result = run_twin(new_row, *models_bundle)
        delta = round(new_result["nirf_score"] - base_score, 3)
        impacts.append({
            "Lever": lever, "Change": f"{'+' if pct >= 0 else ''}{int(pct*100)}%",
            "NIRF_Score_Delta": delta, "New_Score": new_result["nirf_score"],
        })
    return pd.DataFrame(impacts).sort_values("NIRF_Score_Delta", ascending=False).reset_index(drop=True)


def marginal_impact_ranking_generic(raw_row: dict, models_bundle, candidate_levers: list, pct: float) -> pd.DataFrame:
    """Rank a list of candidate levers by NIRF_Score gain from a uniform +pct
    change, simulated one at a time (holding all else constant). Answers
    'what should improve first / which metric gives maximum gain' generically
    for ANY lever list -- used by the Recommendation Engine (Phase 10) for
    the full candidate set, not just the 6-lever demo from Phase 9."""
    deltas = {lever: pct for lever in candidate_levers}
    return marginal_impact_ranking(raw_row, models_bundle, deltas)


# ----------------------------------------------------------------------------
# NOTE ON KEEPING THIS IN SYNC WITH notebooks/03_feature_engineering.ipynb
# ----------------------------------------------------------------------------
# recompute_engineered() intentionally duplicates the formulas from notebook 03
# rather than importing pandas groupby logic from it, because this function must
# work on a SINGLE row with NO access to the full panel (a what-if scenario has
# no "other years" to group over). If a formula changes in notebook 03, it must
# be changed here too -- there is no single source of truth to import from
# without restructuring notebook 03 into src/features/ as importable functions,
# which is a reasonable follow-up but out of scope for this phase.

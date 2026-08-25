"""
src/recommendation/recommendation_engine.py

Answers the 5 required recommendation questions:
  1. What should improve first?          -> rank_all_levers()
  2. Which metric gives maximum gain?     -> rank_all_levers()
  3. Where should funding be allocated?   -> allocate_budget()
  4. Which interventions give highest ROI?-> allocate_budget() (per-Cr gain)
  5. Shortest path to ranking improvement?-> rank_all_levers() + allocate_budget() combined

Design decision (stated explicitly, not hidden): only levers with a genuine,
defensible cost-per-unit are included in the BUDGET allocator. Publications,
Patents, Placement_Rate etc. are real outcomes a university cares about, but
you cannot "buy" a publication with a rupee figure in a way this dataset
supports -- they stay in the general ranking (Q1/Q2) but are excluded from
the budget optimizer (Q3/Q4) rather than assigning them a fabricated cost.
"""
import numpy as np
import pandas as pd

from src.digital_twin.twin_engine import run_twin, RAW_LEVERS


# Fundable levers: (raw column(s) touched, cost function given a baseline row)
# Faculty hiring intentionally touches BOTH Faculty_Count and Faculty_Salary_Cr
# together -- funding new headcount without funding their salary is exactly
# the dilution bug the Phase 9 what-if demo caught. This mirrors reality:
# the money you spend on a new faculty position IS their salary.
FUNDABLE_LEVERS = {
    "Faculty_Compensation": {
        "label": "Faculty compensation increase (existing headcount)",
        "cost_per_unit_cr": lambda row: 1.0,  # 1 Cr spent = 1 Cr added to Faculty_Salary_Cr, headcount unchanged
        "apply": lambda row, n_units: {"Faculty_Salary_Cr": row["Faculty_Salary_Cr"] + n_units},
    },
    "Faculty_Hiring": {
        "label": "Faculty hiring (new headcount, incl. salary)",
        "cost_per_unit_cr": lambda row: row["Faculty_Salary_Cr"] / row["Faculty_Count"],
        "apply": lambda row, n_units: {
            "Faculty_Count": row["Faculty_Count"] + n_units,
            "Faculty_Salary_Cr": row["Faculty_Salary_Cr"] + n_units * (row["Faculty_Salary_Cr"] / row["Faculty_Count"]),
        },
    },
    "Research_Funding": {
        "label": "Research funding",
        "cost_per_unit_cr": lambda row: 1.0,  # 1 Cr spent = 1 Cr of Research_Funding_Cr
        "apply": lambda row, n_units: {"Research_Funding_Cr": row["Research_Funding_Cr"] + n_units},
    },
    "Lab_Infrastructure": {
        "label": "Research labs / lab infrastructure",
        "cost_per_unit_cr": lambda row: 1.0,
        "apply": lambda row, n_units: {"Lab_Expenditure_Cr": row["Lab_Expenditure_Cr"] + n_units},
    },
    "General_Infrastructure": {
        "label": "General infrastructure",
        "cost_per_unit_cr": lambda row: 1.0,
        "apply": lambda row, n_units: {"Infrastructure_Expenditure_Cr": row["Infrastructure_Expenditure_Cr"] + n_units},
    },
    "Library": {
        "label": "Library resources",
        "cost_per_unit_cr": lambda row: 1.0,
        "apply": lambda row, n_units: {"Library_Expenditure_Cr": row["Library_Expenditure_Cr"] + n_units},
    },
}

# Excluded from budget allocation, explicitly, with reason:
UNFUNDABLE_NOTE = (
    "Publications, Citations, Patents, Placement_Rate, and similar outcome "
    "metrics are excluded from the budget optimizer -- this dataset has no "
    "defensible rupees-to-output conversion for them. They remain available "
    "in the general lever ranking (rank_all_levers), which asks 'what if this "
    "changed', not 'what would money buy'."
)


def rank_all_levers(raw_row: dict, models_bundle, pct: float = 0.15) -> pd.DataFrame:
    """Q1/Q2: rank every simulatable raw lever by NIRF_Score gain from a
    uniform +pct change. This is the general-purpose version of the Phase 9
    demo, run across the FULL lever list, not a hand-picked 6."""
    from src.digital_twin.twin_engine import marginal_impact_ranking
    deltas = {lever: pct for lever in RAW_LEVERS}
    return marginal_impact_ranking(raw_row, models_bundle, deltas)


def allocate_budget(raw_row: dict, models_bundle, budget_cr: float,
                     step_cr: float = 5.0, levers: dict = None) -> dict:
    """Q3/Q4: greedy marginal allocation. At each step_cr increment, simulate
    spending it on EVERY fundable lever, pick whichever gives the highest
    NIRF_Score gain per crore spent, commit that spend, repeat until budget
    is exhausted. Because each step re-runs the full twin (not a fixed
    elasticity), this naturally captures diminishing returns and dilution
    effects -- it will correctly stop favoring a lever once its marginal ROI
    drops below another's, exactly as seen in the Phase 9 what-if demo.
    """
    if levers is None:
        levers = FUNDABLE_LEVERS

    current_row = dict(raw_row)
    remaining = budget_cr
    spend_log = []
    base_result = run_twin(current_row, *models_bundle)
    prev_score = base_result["nirf_score"]

    while remaining >= step_cr:
        best_lever, best_gain, best_new_row = None, -np.inf, None
        for name, spec in levers.items():
            cost_per_unit = spec["cost_per_unit_cr"](current_row)
            if cost_per_unit <= 0 or pd.isna(cost_per_unit):
                continue
            n_units = step_cr / cost_per_unit
            trial_row = dict(current_row)
            trial_row.update(spec["apply"](current_row, n_units))
            trial_result = run_twin(trial_row, *models_bundle)
            gain = trial_result["nirf_score"] - prev_score
            if gain > best_gain:
                best_lever, best_gain, best_new_row = name, gain, trial_row

        if best_lever is None or best_gain <= 0:
            # no lever gives a positive return on the next step -- stop spending
            break

        current_row = best_new_row
        new_score = prev_score + best_gain
        spend_log.append({
            "Step_Cr": step_cr, "Lever": levers[best_lever]["label"],
            "Score_Gain": round(best_gain, 3), "ROI_per_Cr": round(best_gain / step_cr, 4),
            "Cumulative_Score": round(new_score, 2),
        })
        prev_score = new_score
        remaining -= step_cr

    final_result = run_twin(current_row, *models_bundle)
    log_df = pd.DataFrame(spend_log)
    allocation_summary = (
        log_df.groupby("Lever")["Step_Cr"].sum().rename("Total_Cr_Allocated").reset_index()
        if not log_df.empty else pd.DataFrame(columns=["Lever", "Total_Cr_Allocated"])
    )

    return {
        "baseline_score": base_result["nirf_score"],
        "final_score": final_result["nirf_score"],
        "total_gain": round(final_result["nirf_score"] - base_result["nirf_score"], 2),
        "budget_spent_cr": budget_cr - remaining,
        "budget_unspent_cr": remaining,
        "step_log": log_df,
        "allocation_summary": allocation_summary,
        "unfundable_note": UNFUNDABLE_NOTE,
    }

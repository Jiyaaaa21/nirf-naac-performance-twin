"""
tests/test_twin_engine.py

Locks in the Phase 9 validation result. If a future change to twin_engine.py
or a retrained model silently breaks accuracy, this test catches it instead
of it being discovered only when the dashboard "looks wrong."
"""
import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pandas as pd
import joblib
import pytest

from src.digital_twin.twin_engine import run_twin, TARGETS
from src.digital_twin.naac_grade_mapping import cgpa_to_grade, OBSERVED_CGPA_RANGE

ROOT = os.path.join(os.path.dirname(__file__), "..")


@pytest.fixture(scope="module")
def loaded_models():
    models = {t: joblib.load(os.path.join(ROOT, "artifacts", "models", f"model_{t}.joblib")) for t in TARGETS}
    naac_model = joblib.load(os.path.join(ROOT, "artifacts", "models", "model_NAAC.joblib"))
    naac_feats = joblib.load(os.path.join(ROOT, "artifacts", "models", "naac_features.joblib"))
    rank_curve = pd.read_csv(os.path.join(ROOT, "artifacts", "metrics", "rank_curve.csv"))
    return models, naac_model, naac_feats, rank_curve


@pytest.fixture(scope="module")
def df():
    return pd.read_csv(os.path.join(ROOT, "data", "processed", "processed_dataset.csv"))


@pytest.mark.parametrize("university,year,tolerance", [
    ("Indian Institute of Technology Bombay", 2025, 3.0),
    ("Indian Institute of Science Bengaluru", 2025, 3.0),
    ("National Institute of Technology Karnataka Surathkal", 2024, 3.0),
    ("Aligarh Muslim University", 2023, 3.0),
])
def test_twin_reproduces_known_scores(loaded_models, df, university, year, tolerance):
    row = df[(df["University"] == university) & (df["Year"] == year)]
    assert len(row) == 1, f"{university} {year} not found in dataset"
    baseline_row = row.iloc[0].to_dict()

    result = run_twin(baseline_row, *loaded_models)
    diff = abs(result["nirf_score"] - baseline_row["NIRF_Score"])
    assert diff < tolerance, f"{university} {year}: predicted {result['nirf_score']}, actual {baseline_row['NIRF_Score']}, diff {diff}"


def test_naac_grade_mapping_boundaries():
    assert cgpa_to_grade(3.75)["grade"] == "A++"
    assert cgpa_to_grade(3.40)["grade"] == "A+"
    assert cgpa_to_grade(3.10)["grade"] == "A"
    assert cgpa_to_grade(0.5)["grade"] == "D"


def test_naac_grade_mapping_flags_extrapolation():
    within = cgpa_to_grade((OBSERVED_CGPA_RANGE[0] + OBSERVED_CGPA_RANGE[1]) / 2)
    assert within["is_extrapolation"] is False

    below = cgpa_to_grade(2.0)
    assert below["is_extrapolation"] is True
    assert below["warning"] is not None

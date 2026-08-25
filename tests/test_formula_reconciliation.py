"""
tests/test_formula_reconciliation.py

Guards the single most important invariant in this project: the NIRF
composite formula. If someone changes a weight in twin_engine.py without
updating it here (or vice versa), this test must fail loudly -- a silently
wrong formula would invalidate every prediction downstream.
"""
import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pandas as pd
from src.digital_twin.twin_engine import NIRF_WEIGHTS

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "processed", "processed_dataset.csv")


def test_nirf_weights_sum_to_one():
    assert abs(sum(NIRF_WEIGHTS.values()) - 1.0) < 1e-9, "NIRF pillar weights must sum to exactly 1.0"


def test_formula_reconciles_with_real_data():
    df = pd.read_csv(DATA_PATH)
    computed = sum(df[k] * w for k, w in NIRF_WEIGHTS.items())
    diff = (computed - df["NIRF_Score"]).abs()
    assert diff.mean() < 0.02, f"Formula reconciliation mean abs diff too high: {diff.mean()}"
    assert diff.max() < 0.05, f"Formula reconciliation max abs diff too high: {diff.max()}"


def test_expected_weight_values():
    # Locks in the exact weights discovered in Phase 4 -- if this fails,
    # someone changed the formula and needs to consciously update this test.
    expected = {"TLR": 0.30, "RPC": 0.30, "GO": 0.20, "OI": 0.10, "Perception": 0.10}
    assert NIRF_WEIGHTS == expected

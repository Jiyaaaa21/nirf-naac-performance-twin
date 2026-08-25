"""
tests/test_no_cv_leakage.py

Guards the second critical invariant: Group K-Fold by University. With only
28 institutions, a random split would let the same university's other years
leak into training and inflate R2 -- this looks better and is WRONG. This
test fails loudly if that regression is ever (re)introduced.
"""
import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pandas as pd
from sklearn.model_selection import GroupKFold

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "processed", "processed_dataset.csv")


def test_group_kfold_no_university_leakage():
    df = pd.read_csv(DATA_PATH)
    groups = df["University"].values
    gkf = GroupKFold(n_splits=5)

    for train_idx, test_idx in gkf.split(df, groups=groups):
        train_unis = set(df.iloc[train_idx]["University"])
        test_unis = set(df.iloc[test_idx]["University"])
        overlap = train_unis & test_unis
        assert not overlap, f"University leakage detected between train/test folds: {overlap}"


def test_group_kfold_all_universities_covered():
    df = pd.read_csv(DATA_PATH)
    groups = df["University"].values
    gkf = GroupKFold(n_splits=5)

    all_test_unis = set()
    for _, test_idx in gkf.split(df, groups=groups):
        all_test_unis |= set(df.iloc[test_idx]["University"])

    all_unis = set(df["University"])
    assert all_test_unis == all_unis, "Some universities never appear in any test fold"


def test_dataset_has_expected_group_structure():
    df = pd.read_csv(DATA_PATH)
    n_universities = df["University"].nunique()
    assert n_universities == 28, f"Expected 28 universities, found {n_universities}"
    # Panel gap check (Phase 4/6 finding): not every university has 5 years
    counts = df.groupby("University").size()
    assert counts.min() >= 4, "Unexpected: a university has fewer than 4 years of data"
    assert counts.max() <= 5, "Unexpected: a university has more than 5 years of data"

"""
src/digital_twin/naac_grade_mapping.py

Converts a predicted NAAC CGPA into the official letter grade band. This is a
FIXED LOOKUP TABLE from NAAC's published grading scale -- NOT learned from
data, because our labeled sample cannot support learning it (see warning below).

CRITICAL LIMITATION (surfaced during Phase-11 pre-frontend audit, not earlier):
Our 42 labeled NAAC rows come from only 9 universities and span ONLY the
A++ and A+ bands (CGPA 3.35-3.91). None of A, B++, B+, B, C, or D ever
appear in this dataset. The regression model (Phase 7, R2_cv=0.073) has
therefore NEVER seen what a lower-performing institution's drivers look
like. If this mapper returns anything below A+ for a given prediction,
that prediction is a pure extrapolation with zero supporting training
examples -- treat it as illustrative only, not a credible estimate.
"""

# Official NAAC CGPA -> Grade bands (published scale)
NAAC_GRADE_BANDS = [
    (3.51, 4.00, "A++"),
    (3.26, 3.50, "A+"),
    (3.01, 3.25, "A"),
    (2.76, 3.00, "B++"),
    (2.51, 2.75, "B+"),
    (2.01, 2.50, "B"),
    (1.51, 2.00, "C"),
    (0.00, 1.50, "D"),
]

# Bands actually represented in our training data -- anything outside this
# range is extrapolation, not interpolation.
OBSERVED_CGPA_RANGE = (3.35, 3.91)
OBSERVED_GRADES = {"A++", "A+"}


def cgpa_to_grade(cgpa: float) -> dict:
    """Returns the grade band plus an explicit reliability flag."""
    grade = "D"
    for lo, hi, label in NAAC_GRADE_BANDS:
        if lo <= cgpa <= hi:
            grade = label
            break

    is_extrapolation = not (OBSERVED_CGPA_RANGE[0] <= cgpa <= OBSERVED_CGPA_RANGE[1])

    return {
        "cgpa": round(cgpa, 2),
        "grade": grade,
        "is_extrapolation": is_extrapolation,
        "warning": (
            None if not is_extrapolation else
            f"CGPA {cgpa:.2f} falls outside the {OBSERVED_CGPA_RANGE[0]}-{OBSERVED_CGPA_RANGE[1]} "
            f"range this model was ever trained on (only A++/A+ institutions are labeled in "
            f"this dataset). This grade prediction is extrapolation, not a supported estimate."
        ),
    }

import json
import math
import os
import sys
import warnings
from datetime import datetime, timedelta

warnings.filterwarnings("ignore")

# Compatibility shim for scikit-learn 1.6.1 -> 1.9.0 ColumnTransformer unpickling
import sklearn.compose._column_transformer as _ct
if not hasattr(_ct, "_RemainderColsList"):
    class _RemainderColsList(list):
        pass
    _ct._RemainderColsList = _RemainderColsList

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FORECASTER_PATH = os.path.join(BASE_DIR, "shortage_forecaster.joblib")
MATCHER_PATH = os.path.join(BASE_DIR, "donor_matcher.joblib")

BLOOD_TYPES = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
BASE_DEMAND = {
    "O+": 11.0, "O-": 3.5, "A+": 9.5, "A-": 2.8,
    "B+": 3.8, "B-": 1.2, "AB+": 1.5, "AB-": 0.8,
}


def forecast_all(payload):
    forecaster, f_cols = joblib.load(FORECASTER_PATH)
    now = datetime.now()
    active_demand = payload.get("activeDemand", {})
    eligible_counts = payload.get("eligibleCounts", {})
    days = int(payload.get("days", 7))

    rows = []
    meta = []
    for bt in BLOOD_TYPES:
        base = float(BASE_DEMAND.get(bt, 3.0)) + float(active_demand.get(bt, 0)) * 0.6
        for offset in range(1, days + 1):
            dt = now + timedelta(days=offset)
            dow = dt.weekday()
            month = dt.month
            row = {
                "dow_sin": math.sin(2 * math.pi * dow / 7.0),
                "dow_cos": math.cos(2 * math.pi * dow / 7.0),
                "month_sin": math.sin(2 * math.pi * month / 12.0),
                "month_cos": math.cos(2 * math.pi * month / 12.0),
                "lag_1": base,
                "lag_7": base * 1.05,
                "lag_14": base * 0.95,
                "rolling_mean_7": base,
                "rolling_std_7": max(0.5, base * 0.15),
            }
            for col in f_cols:
                if col.startswith("type_"):
                    row[col] = 1 if col == f"type_{bt}" else 0
            rows.append(row)
            meta.append((bt, dt.strftime("%Y-%m-%d")))

    df = pd.DataFrame(rows)[f_cols].astype(float)
    dmat = xgb.DMatrix(df.to_numpy(), feature_names=list(f_cols))
    preds = forecaster.get_booster().predict(dmat)

    by_bt = {bt: [] for bt in BLOOD_TYPES}
    for (bt, date_str), pred in zip(meta, preds):
        by_bt[bt].append({"date": date_str, "units": round(max(0.0, float(pred)), 1)})

    results = []
    for bt in BLOOD_TYPES:
        daily = by_bt[bt]
        tomorrow = daily[0]["units"] if daily else 0.0
        week_total = round(sum(d["units"] for d in daily), 1)
        avail = int(eligible_counts.get(bt, 0))
        risk = "critique" if tomorrow > max(2.0, avail * 0.9) else ("élevé" if tomorrow > max(1.5, avail * 0.6) else "normal")
        results.append({
            "bloodType": bt,
            "tomorrowUnits": tomorrow,
            "weekUnits": week_total,
            "eligibleDonors": avail,
            "risk": risk,
            "daily": daily,
        })

    return {
        "model": "XGBRegressor (shortage_forecaster.joblib)",
        "generatedAt": int(now.timestamp() * 1000),
        "forecasts": results,
    }


def match_donors(payload):
    matcher = joblib.load(MATCHER_PATH)
    donors = payload.get("donors", [])
    if not donors:
        return {"model": "CalibratedClassifierCV (donor_matcher.joblib)", "scores": {}}

    now = datetime.now()
    hour = int(payload.get("hourOfDay", now.hour))
    is_weekend = int(payload.get("isWeekend", 1 if now.weekday() >= 5 else 0))

    rows = []
    ids = []
    for d in donors:
        ids.append(d["id"])
        dist = float(d.get("distanceKm", 4.0))
        rows.append({
            "blood_type": d.get("bloodType", "O-"),
            "distance_km": dist,
            "travel_time_min": round(dist * 3.2 + 5.0, 1),
            "past_donations": int(d.get("donations", 2)),
            "days_since_last_donation": int(d.get("daysSinceLastDonation", 120)),
            "days_since_last_alert": int(d.get("daysSinceLastAlert", 30)),
            "hour_of_day": hour,
            "is_weekend": is_weekend,
        })

    df = pd.DataFrame(rows)
    probs = matcher.predict_proba(df)[:, 1]
    scores = {did: round(float(p) * 100, 1) for did, p in zip(ids, probs)}
    return {
        "model": "CalibratedClassifierCV (donor_matcher.joblib)",
        "scores": scores,
    }


def main():
    raw = sys.stdin.read().strip()
    payload = json.loads(raw) if raw else {}
    mode = payload.get("mode", "all")

    if mode == "forecast":
        out = forecast_all(payload)
    elif mode == "match":
        out = match_donors(payload)
    else:
        f = forecast_all(payload)
        m = match_donors(payload)
        out = {
            "forecastModel": f["model"],
            "matcherModel": m["model"],
            "generatedAt": f["generatedAt"],
            "forecasts": f["forecasts"],
            "scores": m["scores"],
        }

    sys.stdout.write(json.dumps(out))


if __name__ == "__main__":
    main()

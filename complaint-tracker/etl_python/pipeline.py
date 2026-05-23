"""
Python ETL Pipeline — Complaint Tracker Phase 2
================================================
Orchestrates Extract -> Transform -> Load for complaint analytics.

Usage:
    python etl_python/pipeline.py
"""
import sys
import time
from extract   import extract
from transform import transform
from load      import load


def run_pipeline():
    print("=" * 60)
    print(" COMPLAINT TRACKER  |  Python ETL Pipeline")
    print("=" * 60)
    start = time.time()

    raw        = extract()
    transformed = transform(raw)
    result     = load(transformed)

    elapsed = round(time.time() - start, 2)
    print("\n" + "=" * 60)
    print(f" Pipeline complete in {elapsed}s")
    print(f"   Complaints loaded : {result['complaints']}")
    print(f"   SLA report rows   : {result['sla_rows']}")
    print(f"   Agent perf rows   : {result['agent_rows']}")
    print("=" * 60)
    return result


if __name__ == '__main__':
    try:
        run_pipeline()
    except Exception as e:
        print(f"\n[ERROR] Pipeline failed: {e}", file=sys.stderr)
        sys.exit(1)

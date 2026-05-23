"""
EXTRACT stage — reads raw CSV datasets into Pandas DataFrames.
"""
import pandas as pd
import os

DATASETS = os.path.join(os.path.dirname(__file__), '..', 'datasets')


def extract():
    print("[EXTRACT] Reading CSV datasets...")

    complaints = pd.read_csv(os.path.join(DATASETS, 'complaints_raw.csv'), parse_dates=[
        'created_at', 'updated_at', 'resolved_at', 'closed_at', 'sla_deadline'])

    feedback   = pd.read_csv(os.path.join(DATASETS, 'feedback.csv'))
    sla_rules  = pd.read_csv(os.path.join(DATASETS, 'sla_rules.csv'))
    customers  = pd.read_csv(os.path.join(DATASETS, 'customers.csv'))
    agents     = pd.read_csv(os.path.join(DATASETS, 'agents.csv'))
    categories = pd.read_csv(os.path.join(DATASETS, 'categories.csv'))

    print(f"  complaints : {len(complaints):>4} rows")
    print(f"  feedback   : {len(feedback):>4} rows")
    print(f"  customers  : {len(customers):>4} rows")
    print(f"  agents     : {len(agents):>4} rows")
    print(f"  categories : {len(categories):>4} rows")
    print(f"  sla_rules  : {len(sla_rules):>4} rows")

    return dict(
        complaints=complaints,
        feedback=feedback,
        sla_rules=sla_rules,
        customers=customers,
        agents=agents,
        categories=categories,
    )

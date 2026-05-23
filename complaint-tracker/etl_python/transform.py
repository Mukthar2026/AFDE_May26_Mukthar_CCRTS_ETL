"""
TRANSFORM stage — cleans raw data and computes all analytics fields using Pandas.
Produces three analytics DataFrames:
  - complaints_analytics   (one row per complaint)
  - sla_report             (one row per date + priority)
  - agent_performance      (one row per month + agent)
"""
import pandas as pd
import numpy as np


def transform(data: dict) -> dict:
    print("\n[TRANSFORM] Cleaning and enriching data...")

    df        = data['complaints'].copy()
    feedback  = data['feedback'].copy()
    sla_rules = data['sla_rules'].copy()

    # ── 1. DATA CLEANING ────────────────────────────────────────────────────
    # Standardise column types
    df['priority'] = df['priority'].fillna('Medium').str.strip()
    df['status']   = df['status'].fillna('Open').str.strip()
    df['category_name'] = df['category_name'].fillna('Unknown').str.strip()
    df['agent_name']    = df['agent_name'].fillna('Unassigned').str.strip()
    df['customer_name'] = df['customer_name'].fillna('Unknown').str.strip()

    # Parse dates (already done in extract for main cols; handle NaT gracefully)
    for col in ['created_at', 'resolved_at', 'closed_at', 'sla_deadline']:
        if col in df.columns:
            df[col] = pd.to_datetime(df[col], errors='coerce')

    # Remove rows with no created_at (data quality filter)
    before = len(df)
    df = df[df['created_at'].notna()]
    removed = before - len(df)
    if removed:
        print(f"  Dropped {removed} rows with null created_at")

    # ── 2. DERIVED FIELDS ───────────────────────────────────────────────────
    now = pd.Timestamp.now()

    # Resolution hours
    df['resolution_hours'] = np.where(
        df['resolved_at'].notna(),
        (df['resolved_at'] - df['created_at']).dt.total_seconds() / 3600,
        np.nan
    )
    df['resolution_hours'] = df['resolution_hours'].round(2)

    # SLA breach: compare resolved_at (or now) vs sla_deadline
    compare_time = df['resolved_at'].fillna(now)
    df['is_sla_breached'] = (
        df['sla_deadline'].notna() & (compare_time > df['sla_deadline'])
    ).astype(int)

    df['breach_hours'] = np.where(
        df['is_sla_breached'] == 1,
        ((compare_time - df['sla_deadline']).dt.total_seconds() / 3600).round(2),
        0.0
    )

    # Time dimensions
    df['created_date'] = df['created_at'].dt.date
    df['resolved_date'] = df['resolved_at'].dt.date
    df['month_year']  = df['created_at'].dt.strftime('%Y-%m')
    df['quarter']     = df['created_at'].dt.year.astype(str) + '-Q' + \
                        df['created_at'].dt.quarter.astype(str)
    df['year']        = df['created_at'].dt.year

    # Merge customer ratings from feedback
    rating_map = feedback.groupby('complaint_id')['rating'].first()
    df['customer_rating'] = df['complaint_id'].map(rating_map)

    print(f"  Complaints processed     : {len(df)}")
    print(f"  SLA breaches detected    : {df['is_sla_breached'].sum()}")
    print(f"  Resolved with hours data : {df['resolution_hours'].notna().sum()}")
    print(f"  Avg resolution hours     : {df['resolution_hours'].mean():.1f} hrs")

    # ── 3. SLA REPORT AGGREGATION ───────────────────────────────────────────
    df['report_date'] = df['created_at'].dt.date

    sla_report = (
        df.groupby(['report_date', 'priority'])
        .agg(
            total_complaints=('complaint_id', 'count'),
            sla_met         =('is_sla_breached', lambda x: (x == 0).sum()),
            sla_breached    =('is_sla_breached', 'sum'),
            avg_resolution_hours=('resolution_hours', 'mean'),
            avg_breach_hours    =('breach_hours', lambda x: x[x > 0].mean()),
        )
        .reset_index()
    )
    sla_report['breach_rate'] = (
        sla_report['sla_breached'] / sla_report['total_complaints'] * 100
    ).round(2)
    sla_report['avg_resolution_hours'] = sla_report['avg_resolution_hours'].round(2)
    sla_report['avg_breach_hours']     = sla_report['avg_breach_hours'].round(2).fillna(0)
    print(f"  SLA report rows          : {len(sla_report)}")

    # ── 4. AGENT PERFORMANCE AGGREGATION ────────────────────────────────────
    agent_df = df[df['agent_name'] != 'Unassigned'].copy()
    agent_perf = (
        agent_df.groupby(['month_year', 'agent_name'])
        .agg(
            total_assigned  =('complaint_id', 'count'),
            total_resolved  =('status', lambda x: x.isin(['Resolved', 'Closed']).sum()),
            avg_resolution_hours=('resolution_hours', 'mean'),
            sla_compliance  =('is_sla_breached', lambda x: (x == 0).mean() * 100),
            avg_rating      =('customer_rating', 'mean'),
            escalation_count=('status', lambda x: (x == 'Escalated').sum()),
        )
        .reset_index()
    )
    agent_perf.rename(columns={
        'month_year': 'report_month',
        'sla_compliance': 'sla_compliance_rate',
        'avg_rating': 'avg_customer_rating',
    }, inplace=True)
    agent_perf['avg_resolution_hours'] = agent_perf['avg_resolution_hours'].round(2)
    agent_perf['sla_compliance_rate']  = agent_perf['sla_compliance_rate'].round(2)
    agent_perf['avg_customer_rating']  = agent_perf['avg_customer_rating'].round(2)
    print(f"  Agent performance rows   : {len(agent_perf)}")

    return dict(
        complaints_analytics=df,
        sla_report=sla_report,
        agent_performance=agent_perf,
    )

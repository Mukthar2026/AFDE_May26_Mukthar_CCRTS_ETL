"""
LOAD stage — upserts transformed DataFrames into MySQL analytics tables.
"""
import pandas as pd
from sqlalchemy import create_engine, text

ENGINE_URL = 'mysql+pymysql://root:root@localhost:3306/complaint_tracker'


def _upsert_complaints(df: pd.DataFrame, conn, job_id: int):
    cols = [
        'complaint_id', 'complaint_number', 'category_name', 'priority', 'status',
        'created_date', 'resolved_date', 'resolution_hours', 'sla_hours',
        'sla_deadline', 'is_sla_breached', 'breach_hours',
        'agent_name', 'customer_name', 'customer_rating',
        'month_year', 'quarter', 'year',
    ]

    rows = []
    for _, r in df.iterrows():
        rows.append((
            str(r['complaint_id']),
            str(r['complaint_number']),
            str(r.get('category_name', 'Unknown')),
            str(r['priority']),
            str(r['status']),
            r['created_date'] if pd.notna(r.get('created_date')) else None,
            r['resolved_date'] if pd.notna(r.get('resolved_date')) else None,
            float(r['resolution_hours']) if pd.notna(r.get('resolution_hours')) else None,
            int(r['sla_resolution_hours']) if pd.notna(r.get('sla_resolution_hours')) else None,
            r['sla_deadline'].isoformat() if pd.notna(r.get('sla_deadline')) else None,
            int(r['is_sla_breached']),
            float(r['breach_hours']) if pd.notna(r.get('breach_hours')) else 0.0,
            str(r.get('agent_name', 'Unassigned')),
            str(r.get('customer_name', 'Unknown')),
            int(r['customer_rating']) if pd.notna(r.get('customer_rating')) else None,
            str(r['month_year']),
            str(r['quarter']),
            int(r['year']),
            job_id,
        ))

    sql = text("""
        INSERT INTO analytics_complaints
          (complaint_id, complaint_number, category_name, priority, status,
           created_date, resolved_date, resolution_hours, sla_hours,
           sla_deadline, is_sla_breached, breach_hours,
           agent_name, customer_name, customer_rating,
           month_year, quarter, year, etl_run_id)
        VALUES
          (:c1,:c2,:c3,:c4,:c5,:c6,:c7,:c8,:c9,:c10,:c11,:c12,:c13,:c14,:c15,:c16,:c17,:c18,:c19)
        ON DUPLICATE KEY UPDATE
          status=VALUES(status), resolution_hours=VALUES(resolution_hours),
          is_sla_breached=VALUES(is_sla_breached), breach_hours=VALUES(breach_hours),
          agent_name=VALUES(agent_name), customer_rating=VALUES(customer_rating),
          month_year=VALUES(month_year), quarter=VALUES(quarter),
          etl_run_id=VALUES(etl_run_id), etl_processed_at=NOW()
    """)

    params = [dict(
        c1=r[0],c2=r[1],c3=r[2],c4=r[3],c5=r[4],c6=r[5],c7=r[6],c8=r[7],c9=r[8],
        c10=r[9],c11=r[10],c12=r[11],c13=r[12],c14=r[13],c15=r[14],c16=r[15],
        c17=r[16],c18=r[17],c19=r[18]
    ) for r in rows]

    conn.execute(sql, params)
    return len(rows)


def _upsert_sla_report(df: pd.DataFrame, conn, job_id: int):
    sql = text("""
        INSERT INTO analytics_sla_reports
          (report_date, priority, total_complaints, sla_met, sla_breached,
           breach_rate, avg_resolution_hours, avg_breach_hours, etl_run_id)
        VALUES (:d,:p,:tc,:sm,:sb,:br,:arh,:abh,:job)
        ON DUPLICATE KEY UPDATE
          total_complaints=VALUES(total_complaints), sla_met=VALUES(sla_met),
          sla_breached=VALUES(sla_breached), breach_rate=VALUES(breach_rate),
          avg_resolution_hours=VALUES(avg_resolution_hours),
          avg_breach_hours=VALUES(avg_breach_hours), etl_run_id=VALUES(etl_run_id)
    """)
    params = [dict(
        d=str(r['report_date']), p=r['priority'],
        tc=int(r['total_complaints']), sm=int(r['sla_met']), sb=int(r['sla_breached']),
        br=float(r['breach_rate']),
        arh=float(r['avg_resolution_hours']) if pd.notna(r['avg_resolution_hours']) else 0.0,
        abh=float(r['avg_breach_hours'])     if pd.notna(r['avg_breach_hours'])     else 0.0,
        job=job_id,
    ) for _, r in df.iterrows()]
    conn.execute(sql, params)
    return len(params)


def _upsert_agent_perf(df: pd.DataFrame, conn, job_id: int):
    # Fetch agent_id map from users table
    aid_map = dict(conn.execute(text(
        "SELECT u.name, u.user_id FROM users u JOIN roles r ON u.role_id=r.role_id "
        "WHERE r.role_name='Support Agent'"
    )).fetchall())

    sql = text("""
        INSERT INTO analytics_agent_performance
          (report_month, agent_id, agent_name, total_assigned, total_resolved,
           avg_resolution_hours, sla_compliance_rate, avg_customer_rating,
           escalation_count, etl_run_id)
        VALUES (:rm,:aid,:an,:ta,:tr,:arh,:scr,:acr,:ec,:job)
        ON DUPLICATE KEY UPDATE
          total_assigned=VALUES(total_assigned), total_resolved=VALUES(total_resolved),
          avg_resolution_hours=VALUES(avg_resolution_hours),
          sla_compliance_rate=VALUES(sla_compliance_rate),
          avg_customer_rating=VALUES(avg_customer_rating),
          escalation_count=VALUES(escalation_count), etl_run_id=VALUES(etl_run_id)
    """)
    params = [dict(
        rm=r['report_month'],
        aid=aid_map.get(r['agent_name']),
        an=r['agent_name'],
        ta=int(r['total_assigned']),
        tr=int(r['total_resolved']),
        arh=float(r['avg_resolution_hours']) if pd.notna(r['avg_resolution_hours']) else 0.0,
        scr=float(r['sla_compliance_rate'])  if pd.notna(r['sla_compliance_rate'])  else 0.0,
        acr=float(r['avg_customer_rating'])  if pd.notna(r['avg_customer_rating'])  else None,
        ec=int(r['escalation_count']),
        job=job_id,
    ) for _, r in df.iterrows()]
    conn.execute(sql, params)
    return len(params)


def load(transformed: dict) -> dict:
    print("\n[LOAD] Writing to MySQL analytics tables...")
    engine = create_engine(ENGINE_URL)

    with engine.begin() as conn:
        # Create ETL job log entry
        result = conn.execute(text(
            "INSERT INTO etl_job_log (job_name, status) VALUES ('python_etl_pipeline','running')"
        ))
        job_id = result.lastrowid
        print(f"  ETL job #{job_id} started")

        try:
            n_complaints = _upsert_complaints(
                transformed['complaints_analytics'], conn, job_id)
            print(f"  Loaded complaints_analytics : {n_complaints} rows")

            n_sla = _upsert_sla_report(transformed['sla_report'], conn, job_id)
            print(f"  Loaded analytics_sla_reports: {n_sla} rows")

            n_agents = _upsert_agent_perf(transformed['agent_performance'], conn, job_id)
            print(f"  Loaded agent_performance    : {n_agents} rows")

            conn.execute(text(
                "UPDATE etl_job_log SET status='completed', completed_at=NOW(), "
                "records_extracted=:re, records_transformed=:rt, records_loaded=:rl, "
                "duration_seconds=TIMESTAMPDIFF(SECOND,started_at,NOW()) "
                "WHERE id=:id"
            ), dict(re=n_complaints, rt=n_complaints, rl=n_complaints + n_sla + n_agents, id=job_id))

            print(f"\n  ETL job #{job_id} completed successfully.")
            return dict(job_id=job_id, complaints=n_complaints,
                        sla_rows=n_sla, agent_rows=n_agents)

        except Exception as exc:
            conn.execute(text(
                "UPDATE etl_job_log SET status='failed', error_message=:err, "
                "completed_at=NOW() WHERE id=:id"
            ), dict(err=str(exc)[:500], id=job_id))
            raise

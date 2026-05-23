"""
Export MySQL tables to CSV files in the datasets/ folder.
Run once to populate the datasets/ folder as ETL input sources.
"""
import pandas as pd
import os
from sqlalchemy import create_engine, text

ENGINE_URL = 'mysql+pymysql://root:root@localhost:3306/complaint_tracker'
OUT = os.path.join(os.path.dirname(__file__), '..', 'datasets')
os.makedirs(OUT, exist_ok=True)

engine = create_engine(ENGINE_URL)

queries = {
    'complaints_raw': """
        SELECT
            c.complaint_id, c.complaint_number, c.title, c.description,
            c.priority, c.status,
            c.created_at, c.updated_at, c.resolved_at, c.closed_at,
            c.sla_deadline,
            cu.name  AS customer_name, cu.email AS customer_email,
            ag.name  AS agent_name,   ag.email AS agent_email,
            cat.category_name,
            sr.resolution_hours AS sla_resolution_hours
        FROM complaints c
        LEFT JOIN users      cu  ON c.customer_id = cu.user_id
        LEFT JOIN users      ag  ON c.agent_id    = ag.user_id
        LEFT JOIN categories cat ON c.category_id = cat.category_id
        LEFT JOIN sla_rules  sr  ON c.priority    = sr.priority
        ORDER BY c.created_at
    """,
    'customers': """
        SELECT u.user_id, u.name, u.email, u.phone, u.created_at,
               COUNT(c.complaint_id) AS total_complaints
        FROM users u
        LEFT JOIN complaints c ON u.user_id = c.customer_id
        JOIN roles r ON u.role_id = r.role_id
        WHERE r.role_name = 'Customer'
        GROUP BY u.user_id, u.name, u.email, u.phone, u.created_at
    """,
    'agents': """
        SELECT u.user_id, u.name, u.email, u.phone, u.created_at,
               COUNT(c.complaint_id) AS total_assigned
        FROM users u
        LEFT JOIN complaints c ON u.user_id = c.agent_id
        JOIN roles r ON u.role_id = r.role_id
        WHERE r.role_name = 'Support Agent'
        GROUP BY u.user_id, u.name, u.email, u.phone, u.created_at
    """,
    'categories': """
        SELECT cat.category_id, cat.category_name, cat.description, cat.is_active,
               COUNT(c.complaint_id) AS total_complaints
        FROM categories cat
        LEFT JOIN complaints c ON cat.category_id = c.category_id
        GROUP BY cat.category_id, cat.category_name, cat.description, cat.is_active
    """,
    'feedback': """
        SELECT f.feedback_id, f.complaint_id, f.rating, f.comments,
               u.name AS customer_name, c.complaint_number
        FROM feedback f
        JOIN users u ON f.customer_id = u.user_id
        JOIN complaints c ON f.complaint_id = c.complaint_id
        ORDER BY f.feedback_id
    """,
    'sla_rules': """
        SELECT priority, resolution_hours, escalation_hours
        FROM sla_rules ORDER BY resolution_hours
    """,
}

print("Exporting datasets to CSV...\n")
with engine.connect() as conn:
    for name, sql in queries.items():
        df = pd.read_sql(text(sql), conn)
        path = os.path.join(OUT, f'{name}.csv')
        df.to_csv(path, index=False)
        print(f"  [OK]  {name}.csv  --  {len(df)} rows  ->  {path}")

print("\nAll datasets exported successfully.")

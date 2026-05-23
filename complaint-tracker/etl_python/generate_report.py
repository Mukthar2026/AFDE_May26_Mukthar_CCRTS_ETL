"""
Generate Phase 2 Submission Report as a multi-page PDF.
"""
import os
import datetime
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.image as mpimg
import matplotlib.patches as patches
from matplotlib.backends.backend_pdf import PdfPages
import pandas as pd
from sqlalchemy import create_engine, text
import warnings
warnings.filterwarnings('ignore')

ENGINE_URL = 'mysql+pymysql://root:root@localhost:3306/complaint_tracker'
BASE = os.path.join(os.path.dirname(__file__), '..')
SS  = os.path.join(BASE, 'screenshots')
OUT = os.path.join(BASE, 'reports', 'Phase2_Submission_Report.pdf')
os.makedirs(os.path.join(BASE, 'reports'), exist_ok=True)

DARK  = '#0f1624'
CARD  = '#161d2e'
ACC   = '#6366f1'
TEXT  = '#e8edf5'
SUB   = '#8892a4'
GREEN = '#10b981'
RED   = '#ef4444'
YEL   = '#f59e0b'

engine = create_engine(ENGINE_URL)

def q(sql):
    with engine.connect() as c:
        return pd.read_sql(text(sql), c)

def fig_dark(w=14, h=9):
    f = plt.figure(figsize=(w, h), facecolor=DARK)
    return f

def add_header(fig, title, subtitle=''):
    fig.text(0.5, 0.97, title,    ha='center', va='top', fontsize=16,
             fontweight='bold', color=TEXT)
    if subtitle:
        fig.text(0.5, 0.935, subtitle, ha='center', va='top', fontsize=10, color=SUB)

with PdfPages(OUT) as pdf:

    # ── Cover Page ─────────────────────────────────────────────────────────
    fig = fig_dark(14, 9)
    ax  = fig.add_axes([0, 0, 1, 1])
    ax.set_facecolor(DARK); ax.axis('off')
    ax.add_patch(plt.Rectangle((0,0.6), 1, 0.4, color=CARD, transform=ax.transAxes, zorder=1))
    fig.text(0.5, 0.84, 'Customer Complaint & Resolution Tracking System',
             ha='center', fontsize=18, fontweight='bold', color=TEXT)
    fig.text(0.5, 0.77, 'Capstone Phase 2 — ETL Pipeline & Analytics Dashboard',
             ha='center', fontsize=13, color=ACC)
    fig.text(0.5, 0.65, f'Submitted on: {datetime.date.today().strftime("%B %d, %Y")}',
             ha='center', fontsize=11, color=SUB)

    # Quick stats
    s = q("SELECT COUNT(*) AS t, SUM(is_sla_breached) AS b, "
          "ROUND(AVG(resolution_hours),1) AS avg FROM analytics_complaints").iloc[0]
    stats = [
        ('267', 'Complaint Records'),
        (str(int(s['t'])), 'Analytics Rows'),
        (f"{int(s['b'])}", 'SLA Breaches'),
        (f"{s['avg']}h", 'Avg Resolution'),
    ]
    for i, (val, lbl) in enumerate(stats):
        x = 0.1 + i * 0.22
        ax.add_patch(plt.Rectangle((x, 0.3), 0.18, 0.18, color=CARD,
                                   transform=ax.transAxes, zorder=2, linewidth=0))
        fig.text(x+0.09, 0.435, val,  ha='center', fontsize=20,
                 fontweight='bold', color=ACC)
        fig.text(x+0.09, 0.345, lbl, ha='center', fontsize=9, color=SUB)

    # Tech stack
    stack = 'Stack:  Python 3.14  |  Pandas  |  SQLAlchemy  |  MySQL 8  |  Node.js / Express  |  React 18'
    fig.text(0.5, 0.2, stack, ha='center', fontsize=9, color=SUB)
    fig.text(0.5, 0.13,
             'ETL: CSV Datasets  ->  Pandas Transform  ->  MySQL Analytics Tables  ->  React Dashboard',
             ha='center', fontsize=10, color=TEXT)
    pdf.savefig(fig, facecolor=DARK); plt.close(fig)

    # ── ETL Workflow Summary ────────────────────────────────────────────────
    fig = fig_dark(14, 9)
    add_header(fig, 'ETL Workflow — Phase 2', 'Extract → Transform → Load')
    ax = fig.add_axes([0.05, 0.05, 0.9, 0.82])
    ax.set_facecolor(DARK); ax.axis('off')

    stages = [
        ('EXTRACT', 'etl_python/extract.py',
         ['Read complaints_raw.csv (267 rows)',
          'Read feedback.csv (114 rows)',
          'Read customers.csv, agents.csv',
          'Read categories.csv, sla_rules.csv',
          'Parse date columns with Pandas']),
        ('TRANSFORM', 'etl_python/transform.py',
         ['Clean nulls & standardise strings',
          'Compute resolution_hours from timestamps',
          'Detect SLA breaches (deadline vs resolved)',
          'Extract month_year, quarter, year dimensions',
          'Aggregate SLA report (241 rows)',
          'Aggregate agent performance (60 rows)']),
        ('LOAD', 'etl_python/load.py',
         ['Upsert 267 rows into analytics_complaints',
          'Upsert 241 rows into analytics_sla_reports',
          'Upsert 60 rows into analytics_agent_performance',
          'Log job status in etl_job_log',
          'Dashboard reads from analytics tables']),
    ]

    colors = [ACC, '#10b981', '#f59e0b']
    for i, (stage, script, points) in enumerate(stages):
        bx = 0.03 + i * 0.33
        ax.add_patch(patches.FancyBboxPatch((bx, 0.1), 0.29, 0.8,
                                        boxstyle='round,pad=0.02',
                                        facecolor=CARD, edgecolor=colors[i], linewidth=2))
        ax.text(bx+0.145, 0.87, stage, ha='center', va='center', fontsize=13,
                fontweight='bold', color=colors[i])
        ax.text(bx+0.145, 0.8,  script, ha='center', va='center', fontsize=7.5,
                color=SUB, style='italic')
        for j, pt in enumerate(points):
            ax.text(bx+0.03, 0.71 - j*0.1, f'• {pt}', va='center',
                    fontsize=8.5, color=TEXT)
        if i < 2:
            ax.annotate('', xy=(bx+0.33, 0.5), xytext=(bx+0.3, 0.5),
                        arrowprops=dict(arrowstyle='->', color=TEXT, lw=2))

    pdf.savefig(fig, facecolor=DARK); plt.close(fig)

    # ── Screenshot pages ───────────────────────────────────────────────────
    pages = [
        ('01_etl_execution.png',    'ETL Pipeline Execution',           'Python ETL terminal output showing Extract, Transform, Load stages'),
        ('02_dashboard_overview.png','Analytics Dashboard — Overview',  'KPI cards, status donut, priority bars, and monthly trend'),
        ('03_sla_analysis.png',      'SLA Performance Analysis',        'Breach rate by priority, resolution hours, and monthly SLA trend'),
        ('04_category_analysis.png', 'Category Analysis',               'Complaint volume and SLA breach rate per category'),
        ('05_agent_performance.png', 'Agent Performance Dashboard',     'Assigned vs resolved, SLA compliance, and customer ratings'),
        ('06_resolution_trends.png', 'Resolution Trends',               'Monthly complaint volume and average resolution time'),
    ]

    for fname, title, desc in pages:
        path = os.path.join(SS, fname)
        if not os.path.exists(path):
            continue
        fig = fig_dark(14, 9)
        fig.text(0.5, 0.975, title, ha='center', va='top',
                 fontsize=14, fontweight='bold', color=TEXT)
        fig.text(0.5, 0.945, desc, ha='center', va='top', fontsize=9, color=SUB)
        ax = fig.add_axes([0.02, 0.02, 0.96, 0.9])
        ax.imshow(mpimg.imread(path))
        ax.axis('off')
        pdf.savefig(fig, facecolor=DARK); plt.close(fig)

    # ── Data Summary Table ─────────────────────────────────────────────────
    fig = fig_dark(14, 7)
    add_header(fig, 'Dataset & Analytics Summary', 'Phase 2 Submission Data')

    summary_data = [
        ['complaints_raw.csv',  '267', 'Raw complaint records with customer, agent, category info'],
        ['customers.csv',        '21',  'Customer profiles with complaint count'],
        ['agents.csv',            '6',  'Support agent profiles with assignment count'],
        ['categories.csv',       '14',  'Complaint categories with volume'],
        ['feedback.csv',        '114',  'Customer satisfaction ratings'],
        ['sla_rules.csv',         '4',  'SLA thresholds per priority level'],
    ]
    analytics_data = [
        ['analytics_complaints',       '267', 'One row per complaint with all computed fields'],
        ['analytics_sla_reports',      '241', 'Daily SLA report aggregated by priority'],
        ['analytics_agent_performance', '60', 'Monthly agent KPIs'],
        ['etl_job_log',                  '3+', 'ETL run history'],
    ]

    ax = fig.add_axes([0.02, 0.05, 0.96, 0.82])
    ax.set_facecolor(DARK); ax.axis('off')

    ax.text(0.02, 0.95, 'Input CSV Datasets (datasets/)',
            fontsize=11, fontweight='bold', color=ACC, transform=ax.transAxes)
    headers = ['File', 'Rows', 'Description']
    col_x   = [0.0, 0.28, 0.38]
    for j, h in enumerate(headers):
        ax.text(col_x[j], 0.88, h, fontsize=9, fontweight='bold', color=SUB, transform=ax.transAxes)
    for i, row in enumerate(summary_data):
        y = 0.80 - i * 0.09
        bg = CARD if i % 2 == 0 else DARK
        ax.add_patch(plt.Rectangle((0, y-0.02), 1, 0.085, color=bg, transform=ax.transAxes))
        for j, cell in enumerate(row):
            ax.text(col_x[j], y+0.015, cell, fontsize=8.5, color=TEXT, transform=ax.transAxes)

    ax.text(0.52, 0.95, 'Analytics Tables (MySQL)',
            fontsize=11, fontweight='bold', color=GREEN, transform=ax.transAxes)
    for j, h in enumerate(headers):
        ax.text(0.52 + col_x[j], 0.88, h, fontsize=9, fontweight='bold', color=SUB, transform=ax.transAxes)
    for i, row in enumerate(analytics_data):
        y = 0.80 - i * 0.09
        bg = CARD if i % 2 == 0 else DARK
        ax.add_patch(plt.Rectangle((0.52, y-0.02), 0.48, 0.085, color=bg, transform=ax.transAxes))
        for j, cell in enumerate(row):
            ax.text(0.52 + col_x[j], y+0.015, cell, fontsize=8.5, color=TEXT, transform=ax.transAxes)

    pdf.savefig(fig, facecolor=DARK); plt.close(fig)

    # Set metadata
    d = pdf.infodict()
    d['Title']   = 'Capstone Phase 2 Submission Report'
    d['Subject'] = 'ETL Pipeline & Analytics Dashboard'
    d['Author']  = 'Complaint Tracker Team'
    d['CreationDate'] = datetime.datetime.now()

print(f"Report saved: {OUT}")

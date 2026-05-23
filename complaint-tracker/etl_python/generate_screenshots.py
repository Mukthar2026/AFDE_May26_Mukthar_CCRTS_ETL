"""
Generate screenshot-quality chart images from the analytics data.
Saves PNGs to screenshots/ folder.
"""
import os
import sys
import subprocess
import textwrap
import pandas as pd
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.gridspec import GridSpec
import warnings
warnings.filterwarnings('ignore')

from sqlalchemy import create_engine, text

ENGINE_URL = 'mysql+pymysql://root:root@localhost:3306/complaint_tracker'
OUT = os.path.join(os.path.dirname(__file__), '..', 'screenshots')
os.makedirs(OUT, exist_ok=True)

DARK_BG   = '#0f1624'
CARD_BG   = '#161d2e'
ACCENT    = '#6366f1'
GREEN     = '#10b981'
RED       = '#ef4444'
YELLOW    = '#f59e0b'
BLUE      = '#3b82f6'
TEXT      = '#e8edf5'
SUBTEXT   = '#8892a4'
GRID      = '#1f2d4a'

PRIORITY_COLORS = {'Critical': RED, 'High': YELLOW, 'Medium': BLUE, 'Low': GREEN}
CAT_COLORS = [ACCENT, BLUE, GREEN, YELLOW, RED, '#8b5cf6', '#ec4899', '#14b8a6']

engine = create_engine(ENGINE_URL)

def q(sql):
    with engine.connect() as conn:
        return pd.read_sql(text(sql), conn)


# ── helper ──────────────────────────────────────────────────────────────────
def save(fig, name):
    path = os.path.join(OUT, name)
    fig.savefig(path, dpi=150, bbox_inches='tight',
                facecolor=DARK_BG, edgecolor='none')
    plt.close(fig)
    print(f"  Saved: {path}")


# ============================================================
# 1. ETL EXECUTION TERMINAL SCREENSHOT
# ============================================================
def screenshot_etl_execution():
    output = subprocess.run(
        [sys.executable, 'pipeline.py'],
        capture_output=True, text=True,
        cwd=os.path.dirname(__file__)
    ).stdout

    fig, ax = plt.subplots(figsize=(10, 7))
    fig.patch.set_facecolor('#0d1117')
    ax.set_facecolor('#0d1117')
    ax.axis('off')

    # Title bar
    fig.text(0.5, 0.96, 'ETL Pipeline Execution — Terminal Output',
             ha='center', va='top', fontsize=11, color='#8b949e',
             fontfamily='monospace')

    lines = output.strip().split('\n')
    y = 0.92
    for line in lines:
        color = GREEN if 'Loaded' in line or 'complete' in line or '[OK]' in line \
                else (YELLOW if '[EXTRACT]' in line else
                      (ACCENT if '[TRANSFORM]' in line else
                       (BLUE if '[LOAD]' in line else TEXT)))
        ax.text(0.03, y, line, transform=ax.transAxes,
                fontsize=8.5, color=color, fontfamily='monospace', va='top')
        y -= 0.038
        if y < 0.02:
            break

    save(fig, '01_etl_execution.png')


# ============================================================
# 2. DASHBOARD OVERVIEW
# ============================================================
def screenshot_dashboard_overview():
    summary = q("""
        SELECT COUNT(*) AS total, SUM(is_sla_breached) AS breached,
               SUM(1-is_sla_breached) AS sla_met,
               ROUND(AVG(resolution_hours),1) AS avg_hours,
               ROUND(SUM(is_sla_breached)/COUNT(*)*100,1) AS breach_rate
        FROM analytics_complaints
    """).iloc[0]

    by_status = q("""
        SELECT status, COUNT(*) AS cnt FROM analytics_complaints
        GROUP BY status ORDER BY cnt DESC
    """)
    by_priority = q("""
        SELECT priority, COUNT(*) AS cnt FROM analytics_complaints
        GROUP BY priority ORDER BY FIELD(priority,'Critical','High','Medium','Low')
    """)
    monthly = q("""
        SELECT month_year, COUNT(*) AS total, SUM(is_sla_breached) AS breached
        FROM analytics_complaints GROUP BY month_year ORDER BY month_year LIMIT 12
    """)

    fig = plt.figure(figsize=(14, 9), facecolor=DARK_BG)
    gs  = GridSpec(3, 4, figure=fig, hspace=0.5, wspace=0.4)

    # KPI cards
    kpis = [
        ('Total Complaints', int(summary['total']), ACCENT),
        ('SLA Breached',     int(summary['breached']), RED),
        ('SLA Met',          int(summary['sla_met']),  GREEN),
        ('Breach Rate',      f"{summary['breach_rate']}%", YELLOW),
    ]
    for i, (label, value, color) in enumerate(kpis):
        ax = fig.add_subplot(gs[0, i])
        ax.set_facecolor(CARD_BG)
        for sp in ax.spines.values(): sp.set_color(GRID)
        ax.text(0.5, 0.65, str(value), ha='center', va='center',
                fontsize=26, fontweight='bold', color=color,
                transform=ax.transAxes)
        ax.text(0.5, 0.2, label, ha='center', va='center',
                fontsize=9, color=SUBTEXT, transform=ax.transAxes)
        ax.set_xticks([]); ax.set_yticks([])

    # Status donut
    ax2 = fig.add_subplot(gs[1, :2])
    ax2.set_facecolor(CARD_BG)
    colors_s = [ACCENT, BLUE, GREEN, RED, YELLOW, SUBTEXT]
    wedges, _ = ax2.pie(by_status['cnt'], labels=None, colors=colors_s[:len(by_status)],
                        startangle=90, wedgeprops=dict(width=0.5))
    ax2.legend(wedges, by_status['status'], loc='lower right',
               fontsize=7, labelcolor=TEXT,
               facecolor=CARD_BG, edgecolor=GRID)
    ax2.set_title('Complaints by Status', color=TEXT, fontsize=10, pad=8)

    # Priority bar
    ax3 = fig.add_subplot(gs[1, 2:])
    ax3.set_facecolor(CARD_BG)
    colors_p = [PRIORITY_COLORS.get(p, ACCENT) for p in by_priority['priority']]
    bars = ax3.bar(by_priority['priority'], by_priority['cnt'], color=colors_p, width=0.5)
    ax3.bar_label(bars, fmt='%d', color=TEXT, fontsize=8, padding=3)
    ax3.set_facecolor(CARD_BG)
    ax3.tick_params(colors=TEXT, labelsize=8)
    ax3.set_title('Complaints by Priority', color=TEXT, fontsize=10)
    for sp in ax3.spines.values(): sp.set_color(GRID)
    ax3.yaxis.set_tick_params(labelcolor=SUBTEXT)
    ax3.set_ylabel('Count', color=SUBTEXT, fontsize=8)

    # Monthly trend
    ax4 = fig.add_subplot(gs[2, :])
    ax4.set_facecolor(CARD_BG)
    x = range(len(monthly))
    ax4.bar(x, monthly['total'],   label='Total',   color=ACCENT, alpha=0.8)
    ax4.bar(x, monthly['breached'], label='Breached', color=RED,   alpha=0.9)
    ax4.set_xticks(list(x))
    ax4.set_xticklabels(monthly['month_year'], rotation=45, ha='right',
                        fontsize=7, color=TEXT)
    ax4.tick_params(colors=TEXT, labelsize=8)
    ax4.set_title('Monthly Complaint Trend', color=TEXT, fontsize=10)
    ax4.legend(facecolor=CARD_BG, labelcolor=TEXT, fontsize=8, edgecolor=GRID)
    for sp in ax4.spines.values(): sp.set_color(GRID)
    ax4.set_facecolor(CARD_BG)

    fig.suptitle('Complaint Tracker — Analytics Dashboard', color=TEXT,
                 fontsize=14, fontweight='bold', y=1.01)
    save(fig, '02_dashboard_overview.png')


# ============================================================
# 3. SLA ANALYSIS
# ============================================================
def screenshot_sla_analysis():
    by_priority = q("""
        SELECT priority,
               SUM(total_complaints) AS total,
               SUM(sla_breached)     AS breached,
               ROUND(SUM(sla_breached)/SUM(total_complaints)*100,1) AS breach_rate,
               ROUND(AVG(avg_resolution_hours),1) AS avg_hours
        FROM analytics_sla_reports
        GROUP BY priority ORDER BY FIELD(priority,'Critical','High','Medium','Low')
    """)
    monthly = q("""
        SELECT DATE_FORMAT(report_date,'%Y-%m') AS month_year,
               ROUND(SUM(sla_breached)/SUM(total_complaints)*100,1) AS breach_rate
        FROM analytics_sla_reports
        GROUP BY DATE_FORMAT(report_date,'%Y-%m')
        ORDER BY month_year LIMIT 12
    """)

    fig, axes = plt.subplots(1, 3, figsize=(14, 5), facecolor=DARK_BG)

    # Breach rate by priority
    ax = axes[0]; ax.set_facecolor(CARD_BG)
    colors = [PRIORITY_COLORS.get(p, ACCENT) for p in by_priority['priority']]
    bars = ax.bar(by_priority['priority'], by_priority['breach_rate'], color=colors)
    ax.bar_label(bars, fmt='%.1f%%', color=TEXT, fontsize=8, padding=3)
    ax.set_title('SLA Breach Rate by Priority', color=TEXT, fontsize=10)
    ax.set_ylabel('Breach Rate (%)', color=SUBTEXT, fontsize=8)
    ax.tick_params(colors=TEXT, labelsize=8)
    for sp in ax.spines.values(): sp.set_color(GRID)

    # Avg resolution hours by priority
    ax2 = axes[1]; ax2.set_facecolor(CARD_BG)
    bars2 = ax2.bar(by_priority['priority'], by_priority['avg_hours'], color=colors)
    ax2.bar_label(bars2, fmt='%.1fh', color=TEXT, fontsize=8, padding=3)
    ax2.set_title('Avg Resolution Hours by Priority', color=TEXT, fontsize=10)
    ax2.set_ylabel('Hours', color=SUBTEXT, fontsize=8)
    ax2.tick_params(colors=TEXT, labelsize=8)
    for sp in ax2.spines.values(): sp.set_color(GRID)

    # Monthly breach rate trend
    ax3 = axes[2]; ax3.set_facecolor(CARD_BG)
    x = range(len(monthly))
    ax3.plot(list(x), monthly['breach_rate'], color=RED, marker='o', linewidth=2)
    ax3.fill_between(list(x), monthly['breach_rate'], alpha=0.2, color=RED)
    ax3.set_xticks(list(x))
    ax3.set_xticklabels(monthly['month_year'], rotation=45, ha='right', fontsize=6, color=TEXT)
    ax3.set_title('Monthly SLA Breach Rate Trend', color=TEXT, fontsize=10)
    ax3.set_ylabel('Breach Rate (%)', color=SUBTEXT, fontsize=8)
    ax3.tick_params(colors=TEXT, labelsize=8)
    for sp in ax3.spines.values(): sp.set_color(GRID)

    for ax in axes:
        ax.yaxis.label.set_color(SUBTEXT)
        ax.tick_params(axis='y', labelcolor=SUBTEXT)

    fig.suptitle('SLA Performance Analysis', color=TEXT, fontsize=13, fontweight='bold')
    plt.tight_layout()
    save(fig, '03_sla_analysis.png')


# ============================================================
# 4. CATEGORY ANALYSIS
# ============================================================
def screenshot_category_analysis():
    cats = q("""
        SELECT category_name, COUNT(*) AS total,
               SUM(is_sla_breached) AS breached,
               ROUND(AVG(resolution_hours),1) AS avg_hours,
               ROUND(SUM(is_sla_breached)/COUNT(*)*100,1) AS breach_rate
        FROM analytics_complaints
        GROUP BY category_name ORDER BY total DESC LIMIT 8
    """)

    fig, axes = plt.subplots(1, 2, figsize=(13, 6), facecolor=DARK_BG)

    # Horizontal bar — volume
    ax = axes[0]; ax.set_facecolor(CARD_BG)
    colors = CAT_COLORS[:len(cats)]
    bars = ax.barh(cats['category_name'], cats['total'], color=colors)
    ax.bar_label(bars, fmt='%d', color=TEXT, fontsize=8, padding=3)
    ax.set_title('Complaints by Category', color=TEXT, fontsize=10)
    ax.tick_params(colors=TEXT, labelsize=8)
    ax.invert_yaxis()
    for sp in ax.spines.values(): sp.set_color(GRID)
    ax.set_xlabel('Complaints', color=SUBTEXT, fontsize=8)

    # Breach rate per category
    ax2 = axes[1]; ax2.set_facecolor(CARD_BG)
    bars2 = ax2.barh(cats['category_name'], cats['breach_rate'], color=RED, alpha=0.8)
    ax2.bar_label(bars2, fmt='%.1f%%', color=TEXT, fontsize=8, padding=3)
    ax2.set_title('SLA Breach Rate by Category', color=TEXT, fontsize=10)
    ax2.tick_params(colors=TEXT, labelsize=8)
    ax2.invert_yaxis()
    for sp in ax2.spines.values(): sp.set_color(GRID)
    ax2.set_xlabel('Breach Rate (%)', color=SUBTEXT, fontsize=8)

    fig.suptitle('Category Analysis', color=TEXT, fontsize=13, fontweight='bold')
    plt.tight_layout()
    save(fig, '04_category_analysis.png')


# ============================================================
# 5. AGENT PERFORMANCE
# ============================================================
def screenshot_agent_performance():
    agents = q("""
        SELECT agent_name,
               SUM(total_assigned) AS assigned,
               SUM(total_resolved) AS resolved,
               ROUND(AVG(sla_compliance_rate),1) AS sla_compliance,
               ROUND(AVG(avg_customer_rating),2) AS rating
        FROM analytics_agent_performance
        WHERE agent_name IS NOT NULL
        GROUP BY agent_name ORDER BY resolved DESC
    """)

    fig, axes = plt.subplots(1, 3, figsize=(14, 5), facecolor=DARK_BG)
    names = [n.split()[0] for n in agents['agent_name']]  # first name only
    colors = [ACCENT, BLUE, GREEN, YELLOW, RED][:len(agents)]

    # Resolved vs Assigned
    ax = axes[0]; ax.set_facecolor(CARD_BG)
    x = range(len(names))
    ax.bar([i - 0.2 for i in x], agents['assigned'], width=0.35,
           label='Assigned', color=BLUE, alpha=0.9)
    ax.bar([i + 0.2 for i in x], agents['resolved'], width=0.35,
           label='Resolved', color=GREEN, alpha=0.9)
    ax.set_xticks(list(x)); ax.set_xticklabels(names, fontsize=8, color=TEXT)
    ax.set_title('Assigned vs Resolved', color=TEXT, fontsize=10)
    ax.legend(facecolor=CARD_BG, labelcolor=TEXT, fontsize=8, edgecolor=GRID)
    ax.tick_params(colors=TEXT, labelsize=8)
    for sp in ax.spines.values(): sp.set_color(GRID)

    # SLA compliance
    ax2 = axes[1]; ax2.set_facecolor(CARD_BG)
    bar_colors = [GREEN if v >= 70 else YELLOW if v >= 50 else RED
                  for v in agents['sla_compliance']]
    bars = ax2.bar(names, agents['sla_compliance'], color=bar_colors)
    ax2.bar_label(bars, fmt='%.1f%%', color=TEXT, fontsize=8, padding=3)
    ax2.axhline(70, color=GREEN, linestyle='--', alpha=0.5, linewidth=1)
    ax2.set_title('SLA Compliance Rate (%)', color=TEXT, fontsize=10)
    ax2.tick_params(colors=TEXT, labelsize=8)
    for sp in ax2.spines.values(): sp.set_color(GRID)

    # Rating
    ax3 = axes[2]; ax3.set_facecolor(CARD_BG)
    bars3 = ax3.bar(names, agents['rating'].fillna(0), color=YELLOW, alpha=0.9)
    ax3.bar_label(bars3, fmt='%.2f', color=TEXT, fontsize=8, padding=3)
    ax3.set_ylim(0, 5)
    ax3.set_title('Avg Customer Rating', color=TEXT, fontsize=10)
    ax3.tick_params(colors=TEXT, labelsize=8)
    for sp in ax3.spines.values(): sp.set_color(GRID)

    for ax in axes:
        ax.yaxis.label.set_color(SUBTEXT)
        ax.tick_params(axis='y', labelcolor=SUBTEXT)

    fig.suptitle('Agent Performance Dashboard', color=TEXT, fontsize=13, fontweight='bold')
    plt.tight_layout()
    save(fig, '05_agent_performance.png')


# ============================================================
# 6. RESOLUTION TRENDS
# ============================================================
def screenshot_resolution_trends():
    monthly = q("""
        SELECT month_year,
               COUNT(*) AS total,
               SUM(status IN ('Resolved','Closed')) AS resolved,
               ROUND(AVG(resolution_hours),1) AS avg_hours
        FROM analytics_complaints
        GROUP BY month_year ORDER BY month_year
    """)

    fig, axes = plt.subplots(1, 2, figsize=(13, 5), facecolor=DARK_BG)
    x = range(len(monthly))
    labels = monthly['month_year']

    ax = axes[0]; ax.set_facecolor(CARD_BG)
    ax.plot(list(x), monthly['total'],    color=ACCENT, marker='o', label='Total',    linewidth=2)
    ax.plot(list(x), monthly['resolved'], color=GREEN,  marker='s', label='Resolved', linewidth=2)
    ax.fill_between(list(x), monthly['total'],    alpha=0.1, color=ACCENT)
    ax.fill_between(list(x), monthly['resolved'], alpha=0.2, color=GREEN)
    ax.set_xticks(list(x)); ax.set_xticklabels(labels, rotation=45, ha='right', fontsize=7, color=TEXT)
    ax.set_title('Complaint Volume & Resolution', color=TEXT, fontsize=10)
    ax.legend(facecolor=CARD_BG, labelcolor=TEXT, fontsize=8, edgecolor=GRID)
    ax.tick_params(colors=TEXT, labelsize=8)
    for sp in ax.spines.values(): sp.set_color(GRID)

    ax2 = axes[1]; ax2.set_facecolor(CARD_BG)
    ax2.bar(list(x), monthly['avg_hours'], color=BLUE, alpha=0.8)
    ax2.set_xticks(list(x)); ax2.set_xticklabels(labels, rotation=45, ha='right', fontsize=7, color=TEXT)
    ax2.set_title('Avg Resolution Time (hrs)', color=TEXT, fontsize=10)
    ax2.set_ylabel('Hours', color=SUBTEXT, fontsize=8)
    ax2.tick_params(colors=TEXT, labelsize=8)
    for sp in ax2.spines.values(): sp.set_color(GRID)

    fig.suptitle('Resolution Trends Over Time', color=TEXT, fontsize=13, fontweight='bold')
    plt.tight_layout()
    save(fig, '06_resolution_trends.png')


# ============================================================
# MAIN
# ============================================================
if __name__ == '__main__':
    print("Generating dashboard screenshots...\n")
    screenshot_etl_execution()
    screenshot_dashboard_overview()
    screenshot_sla_analysis()
    screenshot_category_analysis()
    screenshot_agent_performance()
    screenshot_resolution_trends()
    print("\nAll screenshots saved to:", OUT)

import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend, CartesianGrid,
  ComposedChart, Area,
} from 'recharts';
import { RefreshCw, Play, CheckCircle, XCircle, Clock, AlertTriangle, TrendingUp, Users, Award } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import Layout from '../components/layout/Layout';

const COLORS = ['#3b82f6','#f59e0b','#ef4444','#10b981','#8b5cf6','#06b6d4','#f97316'];
const PRIORITY_COLORS = { Critical: '#7c3aed', High: '#ef4444', Medium: '#f59e0b', Low: '#10b981' };

const TP = { background: '#161d2e', border: '1px solid #1f2d4a', borderRadius: 8, color: '#e8edf5', fontSize: '0.82rem' };

// ── Sub-components ─────────────────────────────────────────────────────────────

function KPICard({ label, value, sub, color, icon: Icon }) {
  return (
    <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
      <div style={{ background: color + '22', borderRadius: 10, padding: '0.65rem', flexShrink: 0 }}>
        <Icon size={22} color={color} />
      </div>
      <div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', fontWeight: 700, color, lineHeight: 1.1 }}>
          {value ?? '—'}
        </div>
        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
        {sub && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 1 }}>{sub}</div>}
      </div>
    </div>
  );
}

function SectionCard({ title, children, style }) {
  return (
    <div className="card" style={style}>
      <h3 style={{ fontSize: '0.92rem', fontWeight: 600, marginBottom: '1.1rem', color: 'var(--text-primary)' }}>
        {title}
      </h3>
      {children}
    </div>
  );
}

function ETLStatusBadge({ status }) {
  const cfg = {
    completed: { color: '#10b981', icon: CheckCircle, label: 'Completed' },
    running:   { color: '#3b82f6', icon: Clock,        label: 'Running'   },
    failed:    { color: '#ef4444', icon: XCircle,      label: 'Failed'    },
  };
  const { color, icon: Icon, label } = cfg[status] || cfg.failed;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color, fontSize: '0.78rem', fontWeight: 600 }}>
      <Icon size={13} /> {label}
    </span>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function Analytics() {
  const [data,       setData]       = useState(null);
  const [etlJobs,    setEtlJobs]    = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [etlRunning, setEtlRunning] = useState(false);
  const [tab,        setTab]        = useState('overview'); // overview | sla | category | resolution | agents

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, etl] = await Promise.all([
        api.get('/analytics/dashboard'),
        api.get('/analytics/etl/status'),
      ]);
      setData(dash.data.data);
      setEtlJobs(etl.data.data || []);
    } catch {
      // Analytics tables might be empty — that's OK, show empty state
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  const handleRunETL = async () => {
    setEtlRunning(true);
    try {
      const res = await api.post('/analytics/etl/run');
      toast.success(`ETL complete — ${res.data.data.loaded} records processed in ${res.data.data.duration}s`);
      fetchDashboard();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'ETL pipeline failed');
    } finally {
      setEtlRunning(false);
    }
  };

  const lastJob   = etlJobs[0];
  const hasData   = data && parseInt(data.summary?.total || 0) > 0;
  const summary   = data?.summary || {};

  const TABS = [
    { id: 'overview',   label: 'Overview'      },
    { id: 'sla',        label: 'SLA Analysis'  },
    { id: 'category',   label: 'Categories'    },
    { id: 'resolution', label: 'Resolution'    },
    { id: 'agents',     label: 'Agents'        },
  ];

  return (
    <Layout>
      {/* ── Header ── */}
      <div className="page-header" style={{ marginBottom: '1.25rem' }}>
        <div>
          <h1 className="page-title">Analytics Dashboard</h1>
          <p className="page-subtitle">ETL-powered complaint analytics &amp; SLA reporting</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button className="btn btn-secondary" onClick={fetchDashboard} disabled={loading} style={{ gap: 6 }}>
            <RefreshCw size={14} className={loading ? 'spinning' : ''} /> Refresh
          </button>
          <button className="btn btn-primary" onClick={handleRunETL} disabled={etlRunning} style={{ gap: 6 }}>
            <Play size={14} /> {etlRunning ? 'Running ETL…' : 'Run ETL'}
          </button>
        </div>
      </div>

      {/* ── ETL Status Bar ── */}
      {lastJob && (
        <div className="card" style={{ padding: '0.75rem 1.1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Last ETL run:</span>
          <ETLStatusBadge status={lastJob.status} />
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            {new Date(lastJob.started_at).toLocaleString()}
          </span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {lastJob.records_loaded} records loaded · {lastJob.duration_seconds}s
          </span>
          {lastJob.error_message && (
            <span style={{ fontSize: '0.78rem', color: '#ef4444' }}>Error: {lastJob.error_message}</span>
          )}
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}>
          <span className="spinner" style={{ width: 36, height: 36, display: 'inline-block' }} />
        </div>
      ) : !hasData ? (
        <div className="card" style={{ textAlign: 'center', padding: '4rem' }}>
          <AlertTriangle size={48} color="#f59e0b" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem' }}>No analytics data yet</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            Run the ETL pipeline to process complaint records into analytics tables.
          </p>
          <button className="btn btn-primary" onClick={handleRunETL} disabled={etlRunning} style={{ gap: 6 }}>
            <Play size={14} /> {etlRunning ? 'Running…' : 'Run ETL Now'}
          </button>
        </div>
      ) : (
        <>
          {/* ── KPI Row ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
            <KPICard label="Total Processed"        value={summary.total}                     color="#3b82f6" icon={TrendingUp} />
            <KPICard label="SLA Compliance"          value={`${(100 - parseFloat(summary.breach_rate || 0)).toFixed(1)}%`} color="#10b981" icon={CheckCircle} sub={`${summary.sla_met} within SLA`} />
            <KPICard label="SLA Breaches"            value={summary.sla_breached}              color="#ef4444" icon={AlertTriangle} sub={`${summary.breach_rate}% breach rate`} />
            <KPICard label="Avg Resolution (hrs)"   value={summary.avg_resolution_hours}       color="#8b5cf6" icon={Clock} sub={`${summary.active_agents} active agents`} />
          </div>

          {/* ── Tab Bar ── */}
          <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)' }}>
            {TABS.map(t => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                style={{
                  padding: '0.55rem 1.1rem', border: 'none', background: 'none',
                  cursor: 'pointer', fontSize: '0.85rem', fontWeight: tab === t.id ? 700 : 400,
                  color: tab === t.id ? 'var(--accent)' : 'var(--text-muted)',
                  borderBottom: tab === t.id ? '2px solid var(--accent)' : '2px solid transparent',
                  marginBottom: -1,
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* ── Tab: Overview ── */}
          {tab === 'overview' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <SectionCard title="SLA Status by Priority">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={data.slaByPriority} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
                    <XAxis dataKey="priority" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#8b9ab8', fontSize: 11 }} />
                    <Tooltip contentStyle={TP} />
                    <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
                    <Bar dataKey="total"   name="Total"   fill="#3b82f6" radius={[3,3,0,0]} />
                    <Bar dataKey="breached" name="Breached" fill="#ef4444" radius={[3,3,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </SectionCard>

              <SectionCard title="Top Categories by Volume">
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={data.categoryStats} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
                    <XAxis type="number" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
                    <YAxis dataKey="category_name" type="category" width={130} tick={{ fill: '#8b9ab8', fontSize: 10 }} />
                    <Tooltip contentStyle={TP} />
                    <Bar dataKey="total" name="Total" radius={[0,3,3,0]}>
                      {data.categoryStats.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </SectionCard>

              <SectionCard title="Monthly Complaint Trend" style={{ gridColumn: '1 / -1' }}>
                <ResponsiveContainer width="100%" height={220}>
                  <ComposedChart data={data.monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
                    <XAxis dataKey="month_year" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
                    <YAxis yAxisId="left"  tick={{ fill: '#8b9ab8', fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
                    <Tooltip contentStyle={TP} />
                    <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
                    <Area yAxisId="left" type="monotone" dataKey="total"            name="Total"          stroke="#3b82f6" fill="#3b82f620" strokeWidth={2} />
                    <Bar  yAxisId="left"                 dataKey="breached"         name="Breached"       fill="#ef444440" radius={[3,3,0,0]} />
                    <Line yAxisId="right" type="monotone" dataKey="avg_resolution_hours" name="Avg Resolution (h)" stroke="#10b981" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </SectionCard>
            </div>
          )}

          {/* ── Tab: SLA Analysis ── */}
          {tab === 'sla' && <SLATab />}

          {/* ── Tab: Category ── */}
          {tab === 'category' && <CategoryTab />}

          {/* ── Tab: Resolution ── */}
          {tab === 'resolution' && <ResolutionTab />}

          {/* ── Tab: Agents ── */}
          {tab === 'agents' && <AgentsTab />}
        </>
      )}
    </Layout>
  );
}

// ── SLA Analysis Tab ──────────────────────────────────────────────────────────
function SLATab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/sla-report')
      .then(r => setData(r.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>;
  if (!data)   return <p style={{ color: 'var(--text-muted)' }}>No SLA data available. Run the ETL pipeline first.</p>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Summary table by priority */}
      <SectionCard title="SLA Summary by Priority">
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {['Priority','Total','Met','Breached','Breach Rate','Avg Resolution (h)'].map(h => (
                <th key={h} style={{ padding: '0.6rem 0.75rem', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.78rem' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(data.summary || []).map(row => (
              <tr key={row.priority} style={{ borderBottom: '1px solid var(--border-light)' }}>
                <td style={{ padding: '0.65rem 0.75rem' }}>
                  <span style={{ background: (PRIORITY_COLORS[row.priority] || '#8b9ab8') + '22', color: PRIORITY_COLORS[row.priority] || '#8b9ab8', borderRadius: 5, padding: '2px 8px', fontWeight: 600, fontSize: '0.78rem' }}>
                    {row.priority}
                  </span>
                </td>
                <td style={{ padding: '0.65rem 0.75rem', color: 'var(--text-primary)' }}>{row.total}</td>
                <td style={{ padding: '0.65rem 0.75rem', color: '#10b981' }}>{row.met}</td>
                <td style={{ padding: '0.65rem 0.75rem', color: '#ef4444' }}>{row.breached}</td>
                <td style={{ padding: '0.65rem 0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, background: '#1f2d4a', borderRadius: 4, height: 6 }}>
                      <div style={{ width: `${Math.min(parseFloat(row.breach_rate),100)}%`, background: '#ef4444', borderRadius: 4, height: '100%' }} />
                    </div>
                    <span style={{ color: '#ef4444', fontWeight: 600, minWidth: 38 }}>{row.breach_rate}%</span>
                  </div>
                </td>
                <td style={{ padding: '0.65rem 0.75rem', color: 'var(--text-secondary)' }}>{row.avg_resolution_hours}h</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>

      {/* Breach rate by priority chart */}
      <SectionCard title="Breach Rate by Priority (%)">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data.summary}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
            <XAxis dataKey="priority" tick={{ fill: '#8b9ab8', fontSize: 12 }} />
            <YAxis tick={{ fill: '#8b9ab8', fontSize: 12 }} unit="%" />
            <Tooltip contentStyle={TP} formatter={(v) => [`${v}%`, 'Breach Rate']} />
            <Bar dataKey="breach_rate" name="Breach Rate" radius={[4,4,0,0]}>
              {(data.summary || []).map((row) => (
                <Cell key={row.priority} fill={PRIORITY_COLORS[row.priority] || '#3b82f6'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>
    </div>
  );
}

// ── Category Analysis Tab ─────────────────────────────────────────────────────
function CategoryTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/category-analysis')
      .then(r => setData(r.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>;
  if (!data)   return <p style={{ color: 'var(--text-muted)' }}>No category data. Run the ETL pipeline first.</p>;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
      <SectionCard title="Complaints by Category">
        <ResponsiveContainer width="100%" height={300}>
          <PieChart>
            <Pie data={data.categories} dataKey="total" nameKey="category_name" cx="50%" cy="50%" outerRadius={100}
              label={({ category_name, percent }) => percent > 0.05 ? `${(percent*100).toFixed(0)}%` : ''}
              labelLine={false}>
              {(data.categories || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={TP} formatter={(v, n, p) => [v, p.payload.category_name]} />
            <Legend wrapperStyle={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }} formatter={(_, e) => e.payload.category_name} />
          </PieChart>
        </ResponsiveContainer>
      </SectionCard>

      <SectionCard title="Avg Resolution Time by Category (hrs)">
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data.categories} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
            <XAxis type="number" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
            <YAxis dataKey="category_name" type="category" width={140} tick={{ fill: '#8b9ab8', fontSize: 10 }} />
            <Tooltip contentStyle={TP} formatter={v => [`${v}h`, 'Avg Resolution']} />
            <Bar dataKey="avg_resolution_hours" name="Avg Resolution" radius={[0,3,3,0]}>
              {(data.categories || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>

      <SectionCard title="SLA Breach Rate by Category" style={{ gridColumn: '1 / -1' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {['Category','Total','Resolved','Breached','Breach Rate','Avg Resolution (h)'].map(h => (
                <th key={h} style={{ padding: '0.55rem 0.75rem', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.78rem' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(data.categories || []).map((row, i) => (
              <tr key={row.category_name} style={{ borderBottom: '1px solid var(--border-light)' }}>
                <td style={{ padding: '0.6rem 0.75rem', color: COLORS[i % COLORS.length], fontWeight: 600 }}>{row.category_name}</td>
                <td style={{ padding: '0.6rem 0.75rem' }}>{row.total}</td>
                <td style={{ padding: '0.6rem 0.75rem', color: '#10b981' }}>{row.resolved}</td>
                <td style={{ padding: '0.6rem 0.75rem', color: '#ef4444' }}>{row.breached}</td>
                <td style={{ padding: '0.6rem 0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, background: '#1f2d4a', borderRadius: 4, height: 6 }}>
                      <div style={{ width: `${Math.min(parseFloat(row.breach_rate || 0), 100)}%`, background: '#ef4444', borderRadius: 4, height: '100%' }} />
                    </div>
                    <span style={{ color: '#ef4444', fontWeight: 600, minWidth: 38 }}>{row.breach_rate}%</span>
                  </div>
                </td>
                <td style={{ padding: '0.6rem 0.75rem', color: 'var(--text-secondary)' }}>{row.avg_resolution_hours}h</td>
              </tr>
            ))}
          </tbody>
        </table>
      </SectionCard>
    </div>
  );
}

// ── Resolution Trends Tab ─────────────────────────────────────────────────────
function ResolutionTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/resolution-trends')
      .then(r => setData(r.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>;
  if (!data)   return <p style={{ color: 'var(--text-muted)' }}>No resolution data. Run the ETL pipeline first.</p>;

  // Build per-priority lines from byPriority data
  const priorities = ['Critical','High','Medium','Low'];
  const byMonth = {};
  (data.byPriority || []).forEach(row => {
    if (!byMonth[row.month_year]) byMonth[row.month_year] = { month_year: row.month_year };
    byMonth[row.month_year][row.priority] = parseFloat(row.avg_resolution_hours || 0);
  });
  const chartData = Object.values(byMonth).sort((a, b) => a.month_year.localeCompare(b.month_year));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <SectionCard title="Monthly Avg Resolution Time by Priority (hrs)">
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
            <XAxis dataKey="month_year" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
            <YAxis tick={{ fill: '#8b9ab8', fontSize: 11 }} unit="h" />
            <Tooltip contentStyle={TP} formatter={v => [`${v}h`]} />
            <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
            {priorities.map(p => (
              <Line key={p} type="monotone" dataKey={p} stroke={PRIORITY_COLORS[p]} strokeWidth={2}
                dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </SectionCard>

      <SectionCard title="Monthly Resolution Overview">
        <ResponsiveContainer width="100%" height={240}>
          <ComposedChart data={data.monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
            <XAxis dataKey="month_year" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
            <YAxis yAxisId="left"  tick={{ fill: '#8b9ab8', fontSize: 11 }} />
            <YAxis yAxisId="right" orientation="right" tick={{ fill: '#8b9ab8', fontSize: 11 }} unit="h" />
            <Tooltip contentStyle={TP} />
            <Legend wrapperStyle={{ fontSize: '0.78rem' }} />
            <Bar  yAxisId="left"  dataKey="resolved"             name="Resolved"       fill="#10b98140" radius={[3,3,0,0]} />
            <Bar  yAxisId="left"  dataKey="breached"             name="Breached"       fill="#ef444440" radius={[3,3,0,0]} />
            <Line yAxisId="right" type="monotone" dataKey="avg_resolution_hours" name="Avg Res. (h)" stroke="#3b82f6" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </SectionCard>
    </div>
  );
}

// ── Agent Performance Tab ─────────────────────────────────────────────────────
function AgentsTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/agent-performance')
      .then(r => setData(r.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>;
  if (!data)   return <p style={{ color: 'var(--text-muted)' }}>No agent data. Run the ETL pipeline first.</p>;

  const agents = data.agents || [];

  function RatingStars({ rating }) {
    if (!rating) return <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>;
    const r = parseFloat(rating);
    return (
      <span style={{ color: r >= 4 ? '#10b981' : r >= 3 ? '#f59e0b' : '#ef4444', fontWeight: 600, fontSize: '0.85rem' }}>
        {r.toFixed(1)} ★
      </span>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Leaderboard chart */}
      <SectionCard title="Agent Leaderboard — Total Resolved">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={agents.slice(0, 10)} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
            <XAxis type="number" tick={{ fill: '#8b9ab8', fontSize: 11 }} />
            <YAxis dataKey="agent_name" type="category" width={120} tick={{ fill: '#8b9ab8', fontSize: 10 }} />
            <Tooltip contentStyle={TP} />
            <Bar dataKey="total_resolved" name="Resolved" radius={[0,3,3,0]}>
              {agents.slice(0,10).map((_, i) => <Cell key={i} fill={i === 0 ? '#f59e0b' : COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>

      {/* SLA compliance chart */}
      <SectionCard title="SLA Compliance Rate by Agent (%)">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={agents}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
            <XAxis dataKey="agent_name" tick={{ fill: '#8b9ab8', fontSize: 10 }} angle={-15} textAnchor="end" height={40} />
            <YAxis tick={{ fill: '#8b9ab8', fontSize: 11 }} unit="%" />
            <Tooltip contentStyle={TP} formatter={v => [`${v}%`, 'SLA Compliance']} />
            <Bar dataKey="sla_compliance_rate" name="SLA Compliance" radius={[4,4,0,0]}>
              {agents.map((row) => (
                <Cell key={row.agent_name}
                  fill={parseFloat(row.sla_compliance_rate) >= 80 ? '#10b981' : parseFloat(row.sla_compliance_rate) >= 60 ? '#f59e0b' : '#ef4444'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </SectionCard>

      {/* Detailed table */}
      <SectionCard title="Agent Performance Details">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['#','Agent','Assigned','Resolved','Res. Rate','Avg Time (h)','SLA %','Rating','Escalations'].map(h => (
                  <th key={h} style={{ padding: '0.55rem 0.75rem', textAlign: 'left', color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.75rem', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {agents.map((row, i) => (
                <tr key={row.agent_name} style={{ borderBottom: '1px solid var(--border-light)' }}>
                  <td style={{ padding: '0.6rem 0.75rem', color: i === 0 ? '#f59e0b' : 'var(--text-muted)', fontWeight: 700 }}>
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                  </td>
                  <td style={{ padding: '0.6rem 0.75rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#3b82f622', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6', fontWeight: 700, fontSize: '0.75rem' }}>
                        {row.agent_name?.charAt(0)}
                      </div>
                      {row.agent_name}
                    </div>
                  </td>
                  <td style={{ padding: '0.6rem 0.75rem' }}>{row.total_assigned}</td>
                  <td style={{ padding: '0.6rem 0.75rem', color: '#10b981', fontWeight: 600 }}>{row.total_resolved}</td>
                  <td style={{ padding: '0.6rem 0.75rem' }}>
                    <span style={{ color: parseFloat(row.resolution_rate) >= 80 ? '#10b981' : '#f59e0b', fontWeight: 600 }}>
                      {row.resolution_rate}%
                    </span>
                  </td>
                  <td style={{ padding: '0.6rem 0.75rem' }}>{row.avg_resolution_hours}h</td>
                  <td style={{ padding: '0.6rem 0.75rem' }}>
                    <span style={{ color: parseFloat(row.sla_compliance_rate) >= 80 ? '#10b981' : parseFloat(row.sla_compliance_rate) >= 60 ? '#f59e0b' : '#ef4444', fontWeight: 600 }}>
                      {row.sla_compliance_rate}%
                    </span>
                  </td>
                  <td style={{ padding: '0.6rem 0.75rem' }}><RatingStars rating={row.avg_customer_rating} /></td>
                  <td style={{ padding: '0.6rem 0.75rem', color: row.escalation_count > 0 ? '#f59e0b' : 'var(--text-muted)' }}>{row.escalation_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

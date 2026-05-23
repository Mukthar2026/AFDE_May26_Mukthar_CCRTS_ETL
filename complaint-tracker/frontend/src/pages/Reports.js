import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend, CartesianGrid,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { BarChart3, TrendingUp, ArrowRight } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';

const COLORS = ['#3b82f6','#f59e0b','#ef4444','#10b981','#8b5cf6','#06b6d4'];
const PRIORITY_COLORS = { Low: '#10b981', Medium: '#f59e0b', High: '#ef4444', Critical: '#7c3aed' };
const TP = { background: '#161d2e', border: '1px solid #1f2d4a', borderRadius: 8, color: '#e8edf5' };

export default function Reports() {
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/complaints/stats')
      .then(res => setStats(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  const statusData = stats ? [
    { name: 'Open',           value: parseInt(stats.summary.open)         },
    { name: 'In Progress',    value: parseInt(stats.summary.in_progress)  },
    { name: 'Escalated',      value: parseInt(stats.summary.escalated)    },
    { name: 'Resolved',       value: parseInt(stats.summary.resolved)     },
    { name: 'Closed',         value: parseInt(stats.summary.closed)       },
  ].filter(d => d.value > 0) : [];

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports &amp; Analytics</h1>
          <p className="page-subtitle">Live complaint statistics from the operational database</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/analytics')} style={{ gap: 6 }}>
          <BarChart3 size={15} /> ETL Analytics <ArrowRight size={14} />
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}>
          <span className="spinner" style={{ width: 36, height: 36, display: 'inline-block' }} />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

          {/* ── ETL Analytics Banner ── */}
          <div style={{
            background: 'linear-gradient(135deg, #1e3a5f 0%, #0f2140 100%)',
            border: '1px solid #3b82f6',
            borderRadius: 12, padding: '1rem 1.25rem',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <TrendingUp size={24} color="#3b82f6" />
              <div>
                <div style={{ fontWeight: 700, color: '#e8edf5', fontSize: '0.92rem' }}>Phase 2 — ETL Analytics Available</div>
                <div style={{ fontSize: '0.78rem', color: '#8b9ab8' }}>Deep SLA analysis, category trends, agent performance &amp; resolution time reports</div>
              </div>
            </div>
            <button className="btn btn-primary" onClick={() => navigate('/analytics')} style={{ whiteSpace: 'nowrap', gap: 6 }}>
              Open Analytics <ArrowRight size={14} />
            </button>
          </div>

          {/* ── Summary KPI Row ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '1rem' }}>
            {[
              { label: 'Total Complaints',      value: stats?.summary?.total,                        color: '#3b82f6' },
              { label: 'Avg Resolution (hrs)',   value: stats?.summary?.avg_resolution_hours || '—',  color: '#10b981' },
              { label: 'SLA Breaches',           value: stats?.summary?.sla_breached,                 color: '#ef4444' },
              { label: 'Escalated',              value: stats?.summary?.escalated,                    color: '#f59e0b' },
            ].map((item, i) => (
              <div key={i} className="card" style={{ textAlign: 'center', padding: '1.5rem' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 700, color: item.color }}>{item.value}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{item.label}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>

            {/* Status Distribution */}
            <div className="card">
              <h3 style={{ marginBottom: '1.25rem', fontSize: '0.95rem' }}>Status Distribution</h3>
              {statusData.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                      {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={TP} />
                    <Legend wrapperStyle={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <div className="empty-state"><p>No data</p></div>}
            </div>

            {/* Category Breakdown */}
            <div className="card">
              <h3 style={{ marginBottom: '1.25rem', fontSize: '0.95rem' }}>Category Breakdown</h3>
              {stats?.byCategory?.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={stats.byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
                    <XAxis dataKey="category_name" tick={{ fill: '#8b9ab8', fontSize: 11 }} angle={-20} textAnchor="end" height={50} />
                    <YAxis tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <Tooltip contentStyle={TP} />
                    <Bar dataKey="count" fill="#3b82f6" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="empty-state"><p>No data</p></div>}
            </div>

            {/* Monthly Trend */}
            <div className="card" style={{ gridColumn: '1 / -1' }}>
              <h3 style={{ marginBottom: '1.25rem', fontSize: '0.95rem' }}>Monthly Complaint Trend</h3>
              {stats?.trend?.length ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={stats.trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
                    <XAxis dataKey="month" tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <Tooltip contentStyle={TP} />
                    <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2.5}
                      dot={{ fill: '#3b82f6', r: 5 }} activeDot={{ r: 7 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <div className="empty-state"><p>No trend data</p></div>}
            </div>

            {/* Priority Distribution */}
            <div className="card">
              <h3 style={{ marginBottom: '1.25rem', fontSize: '0.95rem' }}>Priority Distribution</h3>
              {stats?.byPriority?.length ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={stats.byPriority}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1f2d4a" />
                    <XAxis dataKey="priority" tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <Tooltip contentStyle={TP} />
                    <Bar dataKey="count" radius={[4,4,0,0]}>
                      {stats.byPriority.map((entry, i) => (
                        <Cell key={i} fill={PRIORITY_COLORS[entry.priority] || '#3b82f6'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="empty-state"><p>No data</p></div>}
            </div>

            {/* SLA Breach Summary */}
            <div className="card">
              <h3 style={{ marginBottom: '1.25rem', fontSize: '0.95rem' }}>Complaint Status Summary</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {[
                  { label: 'Open',                    value: stats?.summary?.open,          color: '#3b82f6' },
                  { label: 'Assigned',                value: stats?.summary?.assigned,      color: '#8b5cf6' },
                  { label: 'In Progress',             value: stats?.summary?.in_progress,   color: '#06b6d4' },
                  { label: 'Escalated',               value: stats?.summary?.escalated,     color: '#f59e0b' },
                  { label: 'Resolved',                value: stats?.summary?.resolved,      color: '#10b981' },
                  { label: 'Closed',                  value: stats?.summary?.closed,        color: '#4ade80' },
                  { label: 'SLA Breached (active)',   value: stats?.summary?.sla_breached,  color: '#ef4444' },
                ].map(item => {
                  const total = parseInt(stats?.summary?.total || 1);
                  const val   = parseInt(item.value || 0);
                  return (
                    <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', width: 145, flexShrink: 0 }}>{item.label}</div>
                      <div style={{ flex: 1, background: '#1f2d4a', borderRadius: 4, height: 8 }}>
                        <div style={{ width: `${Math.min((val / total) * 100, 100)}%`, background: item.color, borderRadius: 4, height: '100%' }} />
                      </div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: item.color, minWidth: 28, textAlign: 'right' }}>{val}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}

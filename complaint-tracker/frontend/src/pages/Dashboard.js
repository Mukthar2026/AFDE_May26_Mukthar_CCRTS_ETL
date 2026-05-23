import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { FileText, AlertTriangle, CheckCircle, Clock, TrendingUp, AlertCircle, XCircle, Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import './Dashboard.css';

const COLORS = ['#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#10b981'];

const StatCard = ({ icon: Icon, label, value, color, sub }) => (
  <div className="stat-card">
    <div className="stat-icon" style={{ background: `${color}20`, color }}>
      <Icon size={20} />
    </div>
    <div className="stat-info">
      <div className="stat-value">{value ?? '—'}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  </div>
);

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/complaints/stats')
      .then(res => setStats(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const s = stats?.summary;

  const statCards = [
    { icon: FileText, label: 'Total Complaints', value: s?.total, color: '#3b82f6' },
    { icon: AlertCircle, label: 'Open', value: s?.open, color: '#06b6d4' },
    { icon: TrendingUp, label: 'In Progress', value: s?.in_progress, color: '#f59e0b' },
    { icon: AlertTriangle, label: 'Escalated', value: s?.escalated, color: '#ef4444' },
    { icon: CheckCircle, label: 'Resolved', value: s?.resolved, color: '#10b981' },
    { icon: XCircle, label: 'SLA Breached', value: s?.sla_breached, color: '#7c3aed', sub: 'Requires attention' },
    { icon: Clock, label: 'Avg Resolution', value: s?.avg_resolution_hours ? `${s.avg_resolution_hours}h` : '—', color: '#8b5cf6' },
    { icon: Layers, label: 'Closed', value: s?.closed, color: '#6b7280' },
  ];

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Welcome back, {user?.name} · {user?.role}</p>
        </div>
        {(user?.role === 'Customer' || user?.role === 'Admin') && (
          <Link to="/complaints/new" className="btn btn-primary">
            + New Complaint
          </Link>
        )}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <span className="spinner" style={{ width: 36, height: 36 }} />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            {statCards.map((card, i) => <StatCard key={i} {...card} />)}
          </div>

          <div className="charts-grid">
            {/* Monthly Trend */}
            <div className="card chart-card">
              <h3 className="chart-title">Monthly Complaint Trend</h3>
              {stats?.trend?.length ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={stats.trend}>
                    <XAxis dataKey="month" tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <Tooltip contentStyle={{ background: '#161d2e', border: '1px solid #1f2d4a', borderRadius: 8, color: '#e8edf5' }} />
                    <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <div className="empty-state"><p>No trend data yet</p></div>}
            </div>

            {/* By Category */}
            <div className="card chart-card">
              <h3 className="chart-title">Top Categories</h3>
              {stats?.byCategory?.length ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={stats.byCategory} layout="vertical">
                    <XAxis type="number" tick={{ fill: '#8b9ab8', fontSize: 12 }} />
                    <YAxis dataKey="category_name" type="category" width={130} tick={{ fill: '#8b9ab8', fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: '#161d2e', border: '1px solid #1f2d4a', borderRadius: 8, color: '#e8edf5' }} />
                    <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="empty-state"><p>No category data yet</p></div>}
            </div>

            {/* By Priority */}
            <div className="card chart-card">
              <h3 className="chart-title">By Priority</h3>
              {stats?.byPriority?.length ? (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={stats.byPriority} dataKey="count" nameKey="priority" cx="50%" cy="50%" outerRadius={80} label={({ priority, count }) => `${priority}: ${count}`}>
                      {stats.byPriority.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#161d2e', border: '1px solid #1f2d4a', borderRadius: 8, color: '#e8edf5' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : <div className="empty-state"><p>No priority data yet</p></div>}
            </div>

            {/* Quick Actions */}
            <div className="card">
              <h3 className="chart-title">Quick Actions</h3>
              <div className="quick-actions">
                <Link to="/complaints?status=Open" className="quick-action-btn">
                  <AlertCircle size={20} style={{ color: '#06b6d4' }} />
                  <span>View Open Complaints</span>
                </Link>
                <Link to="/complaints?status=Escalated" className="quick-action-btn">
                  <AlertTriangle size={20} style={{ color: '#ef4444' }} />
                  <span>Escalated Issues</span>
                </Link>
                <Link to="/complaints" className="quick-action-btn">
                  <FileText size={20} style={{ color: '#3b82f6' }} />
                  <span>All Complaints</span>
                </Link>
                <Link to="/reports" className="quick-action-btn">
                  <TrendingUp size={20} style={{ color: '#10b981' }} />
                  <span>View Reports</span>
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}

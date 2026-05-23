import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Filter, Plus, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import { formatDate, getStatusClass, getPriorityClass, STATUS_OPTIONS, PRIORITY_OPTIONS } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import './Complaints.css';

export default function Complaints() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [complaints, setComplaints] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);

  const [filters, setFilters] = useState({
    status: searchParams.get('status') || '',
    priority: searchParams.get('priority') || '',
    category_id: '',
    search: '',
    page: 1,
  });

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const res = await api.get('/complaints', { params });
      setComplaints(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchComplaints(); }, [fetchComplaints]);

  useEffect(() => {
    api.get('/categories').then(res => setCategories(res.data.data));
  }, []);

  const setPage = (p) => setFilters(f => ({ ...f, page: p }));

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Complaints</h1>
          <p className="page-subtitle">
            {pagination.total ?? 0} total complaints
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-secondary" onClick={fetchComplaints}>
            <RefreshCw size={16} />
          </button>
          {(user?.role === 'Customer' || user?.role === 'Admin') && (
            <Link to="/complaints/new" className="btn btn-primary">
              <Plus size={16} /> New Complaint
            </Link>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card filters-card">
        <div className="filters-row">
          <div className="search-wrap">
            <Search size={15} className="search-icon" />
            <input
              className="form-control search-input"
              placeholder="Search by title or complaint ID..."
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value, page: 1 }))}
            />
          </div>
          <select className="form-control filter-select" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value, page: 1 }))}>
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
          </select>
          <select className="form-control filter-select" value={filters.priority} onChange={e => setFilters(f => ({ ...f, priority: e.target.value, page: 1 }))}>
            <option value="">All Priorities</option>
            {PRIORITY_OPTIONS.map(p => <option key={p}>{p}</option>)}
          </select>
          <select className="form-control filter-select" value={filters.category_id} onChange={e => setFilters(f => ({ ...f, category_id: e.target.value, page: 1 }))}>
            <option value="">All Categories</option>
            {categories.map(c => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="table-container">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center' }}>
            <span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} />
          </div>
        ) : complaints.length === 0 ? (
          <div className="empty-state">
            <Filter size={40} />
            <h3>No complaints found</h3>
            <p>Try adjusting your filters</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Complaint ID</th>
                <th>Title</th>
                <th>Category</th>
                <th>Customer</th>
                <th>Agent</th>
                <th>Priority</th>
                <th>Status</th>
                <th>SLA</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {complaints.map(c => (
                <tr key={c.complaint_id}>
                  <td><span style={{ fontFamily: 'monospace', color: 'var(--accent)', fontSize: '0.8rem' }}>{c.complaint_number}</span></td>
                  <td style={{ maxWidth: 200 }}>
                    <span style={{ color: 'var(--text-primary)', fontWeight: 500, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.title}
                    </span>
                  </td>
                  <td>{c.category_name || '—'}</td>
                  <td>{c.customer_name || '—'}</td>
                  <td>{c.agent_name || <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>}</td>
                  <td><span className={`badge badge-${c.priority?.toLowerCase()}`}>{c.priority}</span></td>
                  <td><span className={`badge ${getStatusClass(c.status)}`}>{c.status}</span></td>
                  <td>
                    {c.sla_breached ? (
                      <span className="badge badge-high">⚠ Breached</span>
                    ) : (
                      <span style={{ color: 'var(--success)', fontSize: '0.8rem' }}>✓ On Track</span>
                    )}
                  </td>
                  <td style={{ fontSize: '0.8rem' }}>{formatDate(c.created_at)}</td>
                  <td>
                    <Link to={`/complaints/${c.complaint_id}`} className="btn btn-secondary btn-sm">View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="pagination">
          <button className="btn btn-secondary btn-sm" onClick={() => setPage(filters.page - 1)} disabled={filters.page === 1}>
            <ChevronLeft size={15} />
          </button>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Page {filters.page} of {pagination.totalPages}
          </span>
          <button className="btn btn-secondary btn-sm" onClick={() => setPage(filters.page + 1)} disabled={filters.page >= pagination.totalPages}>
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </Layout>
  );
}

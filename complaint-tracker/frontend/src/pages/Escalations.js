import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import { formatDate, getPriorityClass } from '../utils/helpers';

export default function Escalations() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetch = async () => {
    setLoading(true);
    try {
      const res = await api.get('/complaints/escalations');
      setComplaints(res.data.data);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, []);

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Escalations</h1>
          <p className="page-subtitle">{complaints.length} escalated or SLA-breached complaints</p>
        </div>
        <button className="btn btn-secondary" onClick={fetch}><RefreshCw size={16} /></button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '4rem' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>
      ) : complaints.length === 0 ? (
        <div className="card empty-state">
          <AlertTriangle size={40} style={{ opacity: 0.3 }} />
          <h3>No escalations</h3>
          <p>All complaints are within SLA</p>
        </div>
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr><th>Complaint ID</th><th>Title</th><th>Customer</th><th>Agent</th><th>Priority</th><th>Status</th><th>SLA Deadline</th><th>Created</th><th>Action</th></tr>
            </thead>
            <tbody>
              {complaints.map(c => (
                <tr key={c.complaint_id}>
                  <td><span style={{ fontFamily: 'monospace', color: 'var(--accent)', fontSize: '0.8rem' }}>{c.complaint_number}</span></td>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 500, maxWidth: 200 }}>{c.title}</td>
                  <td>{c.customer_name}</td>
                  <td>{c.agent_name || <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>}</td>
                  <td><span className={`badge badge-${c.priority?.toLowerCase()}`}>{c.priority}</span></td>
                  <td>
                    {c.status === 'Escalated'
                      ? <span className="badge badge-escalated">Escalated</span>
                      : <span className="badge badge-high">SLA Breached</span>
                    }
                  </td>
                  <td style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{formatDate(c.sla_deadline)}</td>
                  <td style={{ fontSize: '0.8rem' }}>{formatDate(c.created_at)}</td>
                  <td><Link to={`/complaints/${c.complaint_id}`} className="btn btn-secondary btn-sm">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}

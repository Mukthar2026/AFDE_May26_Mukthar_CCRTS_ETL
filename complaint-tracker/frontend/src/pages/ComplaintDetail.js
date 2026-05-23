import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Clock, User, Tag, AlertTriangle, CheckCircle, Star, UserCheck, Download, Paperclip } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import { formatDate, timeAgo, getStatusClass, getPriorityClass, STATUS_OPTIONS } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function ComplaintDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [agents, setAgents] = useState([]);
  const [action, setAction] = useState({ status: '', comment: '', agent_id: '', rating: 0, feedback: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetch = async () => {
    try {
      const res = await api.get(`/complaints/${id}`);
      setData(res.data.data);
    } catch { navigate('/complaints'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, [id]);

  useEffect(() => {
    if (['Admin', 'Supervisor'].includes(user?.role)) {
      api.get('/users/agents').then(res => setAgents(res.data.data));
    }
  }, [user]);

  const handleStatusUpdate = async () => {
    if (!action.status) return toast.error('Select a status');
    setSubmitting(true);
    try {
      await api.put(`/complaints/${id}/status`, { status: action.status, comment: action.comment });
      toast.success('Status updated');
      setAction(a => ({ ...a, status: '', comment: '' }));
      fetch();
    } catch (err) { toast.error('Failed to update status'); }
    finally { setSubmitting(false); }
  };

  const handleAssign = async () => {
    if (!action.agent_id) return toast.error('Select an agent');
    setSubmitting(true);
    try {
      await api.put(`/complaints/${id}/assign`, { agent_id: action.agent_id });
      toast.success('Complaint assigned');
      fetch();
    } catch { toast.error('Failed to assign'); }
    finally { setSubmitting(false); }
  };

  const handleEscalate = async () => {
    setSubmitting(true);
    try {
      await api.put(`/complaints/${id}/escalate`, { comment: action.comment || 'Escalated by supervisor' });
      toast.success('Complaint escalated');
      fetch();
    } catch { toast.error('Failed to escalate'); }
    finally { setSubmitting(false); }
  };

  const handleFeedback = async () => {
    if (!action.rating) return toast.error('Please rate the resolution');
    setSubmitting(true);
    try {
      await api.post(`/complaints/${id}/feedback`, { rating: action.rating, comments: action.feedback });
      toast.success('Feedback submitted. Complaint closed!');
      fetch();
    } catch { toast.error('Failed to submit feedback'); }
    finally { setSubmitting(false); }
  };

  if (loading) return <Layout><div style={{ padding: '4rem', textAlign: 'center' }}><span className="spinner" style={{ width: 36, height: 36, display: 'inline-block' }} /></div></Layout>;
  if (!data) return null;

  const canUpdateStatus = ['Support Agent', 'Admin', 'Supervisor'].includes(user?.role);
  const canAssign = ['Admin', 'Supervisor'].includes(user?.role);
  const canFeedback = user?.role === 'Customer' && data.status === 'Resolved' && !data.feedback;

  return (
    <Layout>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}><ArrowLeft size={16} /></button>
          <div>
            <h1 className="page-title" style={{ fontSize: '1.25rem' }}>{data.title}</h1>
            <p className="page-subtitle" style={{ fontFamily: 'monospace' }}>{data.complaint_number}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <span className={`badge ${getPriorityClass(data.priority)}`}>{data.priority}</span>
          <span className={`badge ${getStatusClass(data.status)}`}>{data.status}</span>
          {data.sla_breached && <span className="badge badge-high">⚠ SLA Breached</span>}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '1.5rem' }}>
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Main Info */}
          <div className="card">
            <h3 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Complaint Details</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem 1.5rem', marginBottom: '1.25rem' }}>
              {[
                { icon: User, label: 'Customer', value: data.customer_name },
                { icon: Tag, label: 'Category', value: data.category_name },
                { icon: UserCheck, label: 'Assigned Agent', value: data.agent_name || 'Unassigned' },
                { icon: Clock, label: 'Created', value: formatDate(data.created_at) },
                { icon: Clock, label: 'SLA Deadline', value: formatDate(data.sla_deadline) },
                { icon: CheckCircle, label: 'Resolved', value: data.resolved_at ? formatDate(data.resolved_at) : '—' },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} style={{ display: 'flex', gap: '0.6rem' }}>
                  <Icon size={15} style={{ color: 'var(--text-muted)', marginTop: 2, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{label}</div>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-primary)', fontWeight: 500 }}>{value}</div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>Description</div>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: '0.9rem' }}>{data.description}</p>
            </div>
          </div>

          {/* History */}
          <div className="card">
            <h3 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Activity Timeline</h3>
            {data.history?.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
                {data.history.map((h, i) => (
                  <div key={h.history_id} style={{ display: 'flex', gap: '1rem', paddingBottom: '1rem', position: 'relative' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)', marginTop: 4, flexShrink: 0, zIndex: 1 }} />
                      {i < data.history.length - 1 && (
                        <div style={{ width: 1, flex: 1, background: 'var(--border)', marginTop: 4 }} />
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.875rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                        {h.old_status ? `${h.old_status} → ${h.new_status}` : h.new_status}
                      </div>
                      {h.comment && <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>{h.comment}</p>}
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {h.updated_by_name} · {timeAgo(h.updated_at)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No history yet.</p>}
          </div>

          {/* Attachments */}
          {data.attachments?.length > 0 && (
            <div className="card">
              <h3 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>
                <Paperclip size={15} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Attachments ({data.attachments.length})
              </h3>
              {data.attachments.map(a => (
                <div key={a.attachment_id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.6rem 0.75rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius)', marginBottom: '0.5rem' }}>
                  <Paperclip size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.875rem', color: 'var(--text-primary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.file_name}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', flexShrink: 0 }}>{timeAgo(a.uploaded_at)}</span>
                  <a
                    href={`${process.env.REACT_APP_API_URL || 'http://localhost:5000'}/${a.file_path.replace(/\\/g, '/')}`}
                    target="_blank"
                    rel="noreferrer"
                    download={a.file_name}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '0.2rem 0.5rem', flexShrink: 0 }}
                  >
                    <Download size={13} />
                  </a>
                </div>
              ))}
            </div>
          )}

          {/* Feedback */}
          {data.feedback && (
            <div className="card">
              <h3 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Customer Feedback</h3>
              <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '0.75rem' }}>
                {[1, 2, 3, 4, 5].map(s => (
                  <Star key={s} size={20} fill={s <= data.feedback.rating ? '#f59e0b' : 'none'} color={s <= data.feedback.rating ? '#f59e0b' : 'var(--border-light)'} />
                ))}
              </div>
              {data.feedback.comments && <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{data.feedback.comments}</p>}
            </div>
          )}
        </div>

        {/* Right Column - Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Update Status */}
          {canUpdateStatus && !['Closed'].includes(data.status) && (
            <div className="card">
              <h3 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Update Status</h3>
              <div className="form-group">
                <select className="form-control" value={action.status} onChange={e => setAction(a => ({ ...a, status: e.target.value }))}>
                  <option value="">Select new status</option>
                  {STATUS_OPTIONS.filter(s => s !== data.status && s !== 'Closed').map(s => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <textarea className="form-control" rows={3} placeholder="Add a comment..." value={action.comment} onChange={e => setAction(a => ({ ...a, comment: e.target.value }))} />
              </div>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleStatusUpdate} disabled={submitting}>
                Update Status
              </button>
            </div>
          )}

          {/* Assign Agent */}
          {canAssign && data.status !== 'Closed' && (
            <div className="card">
              <h3 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Assign Agent</h3>
              <select className="form-control" value={action.agent_id} onChange={e => setAction(a => ({ ...a, agent_id: e.target.value }))} style={{ marginBottom: '0.75rem' }}>
                <option value="">Select agent</option>
                {agents.map(a => (
                  <option key={a.user_id} value={a.user_id}>{a.name} ({a.active_complaints} active)</option>
                ))}
              </select>
              <button className="btn btn-secondary" style={{ width: '100%' }} onClick={handleAssign} disabled={submitting}>
                <UserCheck size={16} /> Assign
              </button>
            </div>
          )}

          {/* Escalate */}
          {canAssign && !['Escalated', 'Resolved', 'Closed'].includes(data.status) && (
            <div className="card">
              <h3 style={{ marginBottom: '0.75rem', fontSize: '0.95rem' }}>Escalate Complaint</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>Escalate this complaint for priority attention</p>
              <button className="btn btn-warning" style={{ width: '100%' }} onClick={handleEscalate} disabled={submitting}>
                <AlertTriangle size={16} /> Escalate
              </button>
            </div>
          )}

          {/* Customer Feedback */}
          {canFeedback && (
            <div className="card">
              <h3 style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>Rate Resolution</h3>
              <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1rem' }}>
                {[1, 2, 3, 4, 5].map(s => (
                  <button key={s} onClick={() => setAction(a => ({ ...a, rating: s }))} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.1rem' }}>
                    <Star size={24} fill={s <= action.rating ? '#f59e0b' : 'none'} color={s <= action.rating ? '#f59e0b' : 'var(--border-light)'} />
                  </button>
                ))}
              </div>
              <textarea className="form-control" rows={3} placeholder="Your feedback..." value={action.feedback} onChange={e => setAction(a => ({ ...a, feedback: e.target.value }))} style={{ marginBottom: '0.75rem' }} />
              <button className="btn btn-success" style={{ width: '100%' }} onClick={handleFeedback} disabled={submitting}>
                <CheckCircle size={16} /> Submit & Close
              </button>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

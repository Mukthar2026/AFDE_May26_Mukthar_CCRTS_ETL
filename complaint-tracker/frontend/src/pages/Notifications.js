import React, { useEffect, useState } from 'react';
import { Bell, BellOff, CheckCheck } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import { timeAgo } from '../utils/helpers';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

const typeColors = { info: '#3b82f6', assignment: '#8b5cf6', update: '#f59e0b', escalation: '#ef4444' };
const typeIcons = { info: '📋', assignment: '👤', update: '🔄', escalation: '⚠️' };

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);

  const fetch = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data);
      setUnread(res.data.unread_count);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, []);

  const markRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    fetch();
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    toast.success('All marked as read');
    fetch();
  };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">{unread} unread</p>
        </div>
        {unread > 0 && (
          <button className="btn btn-secondary" onClick={markAllRead}>
            <CheckCheck size={16} /> Mark all read
          </button>
        )}
      </div>

      <div style={{ maxWidth: 720 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>
        ) : notifications.length === 0 ? (
          <div className="card empty-state">
            <BellOff size={40} />
            <h3>No notifications</h3>
            <p>You're all caught up!</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {notifications.map(n => (
              <div
                key={n.notification_id}
                style={{
                  background: n.is_read ? 'var(--bg-card)' : 'var(--bg-card-hover)',
                  border: `1px solid ${n.is_read ? 'var(--border)' : 'var(--border-light)'}`,
                  borderRadius: 'var(--radius-lg)',
                  padding: '1rem 1.25rem',
                  display: 'flex',
                  gap: '0.75rem',
                  transition: 'all 0.2s',
                }}
              >
                <div style={{ fontSize: '1.25rem', width: 32, textAlign: 'center', flexShrink: 0 }}>
                  {typeIcons[n.type] || '📌'}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>{n.title}</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>{n.message}</div>
                    </div>
                    {!n.is_read && (
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: typeColors[n.type] || 'var(--accent)', flexShrink: 0, marginTop: 6 }} />
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{timeAgo(n.created_at)}</span>
                    {n.complaint_number && (
                      <Link to={`/complaints/${n.complaint_id}`} style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>
                        {n.complaint_number}
                      </Link>
                    )}
                    {!n.is_read && (
                      <button onClick={() => markRead(n.notification_id)} style={{ background: 'none', border: 'none', fontSize: '0.75rem', color: 'var(--text-muted)', cursor: 'pointer', marginLeft: 'auto' }}>
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

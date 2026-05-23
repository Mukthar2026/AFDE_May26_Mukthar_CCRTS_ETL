import React, { useEffect, useState } from 'react';
import { Clock, Save } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import toast from 'react-hot-toast';

export default function SLARules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);

  useEffect(() => {
    api.get('/sla-rules').then(res => setRules(res.data.data)).finally(() => setLoading(false));
  }, []);

  const update = async (rule) => {
    setSaving(rule.priority);
    try {
      await api.put(`/sla-rules/${rule.priority}`, { resolution_hours: rule.resolution_hours, escalation_hours: rule.escalation_hours });
      toast.success(`SLA for ${rule.priority} updated`);
    } catch { toast.error('Failed to update'); }
    finally { setSaving(null); }
  };

  const priorityColors = { Low: '#10b981', Medium: '#f59e0b', High: '#ef4444', Critical: '#7c3aed' };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">SLA Rules</h1>
          <p className="page-subtitle">Configure resolution time requirements by priority</p>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem', maxWidth: 900 }}>
          {rules.map(rule => (
            <div key={rule.sla_id} className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div style={{ width: 12, height: 12, borderRadius: '50%', background: priorityColors[rule.priority] }} />
                <h3 style={{ fontSize: '1rem', color: priorityColors[rule.priority] }}>{rule.priority}</h3>
                <Clock size={14} style={{ marginLeft: 'auto', color: 'var(--text-muted)' }} />
              </div>
              <div className="form-group">
                <label className="form-label">Resolution Time (hours)</label>
                <input
                  type="number"
                  className="form-control"
                  value={rule.resolution_hours}
                  min={1}
                  onChange={e => setRules(prev => prev.map(r => r.sla_id === rule.sla_id ? { ...r, resolution_hours: parseInt(e.target.value) } : r))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Escalation Trigger (hours)</label>
                <input
                  type="number"
                  className="form-control"
                  value={rule.escalation_hours}
                  min={1}
                  onChange={e => setRules(prev => prev.map(r => r.sla_id === rule.sla_id ? { ...r, escalation_hours: parseInt(e.target.value) } : r))}
                />
              </div>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => update(rule)} disabled={saving === rule.priority}>
                <Save size={15} /> {saving === rule.priority ? 'Saving...' : 'Save'}
              </button>
            </div>
          ))}
        </div>
      )}
    </Layout>
  );
}

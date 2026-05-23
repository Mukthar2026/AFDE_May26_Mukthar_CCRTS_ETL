import React, { useState } from 'react';
import { User, Lock, Save } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [pass, setPass] = useState({ oldPassword: '', newPassword: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/auth/profile', form);
      updateUser(res.data.data);
      toast.success('Profile updated');
    } catch { toast.error('Failed to update'); }
    finally { setSaving(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pass.newPassword !== pass.confirm) return toast.error('Passwords do not match');
    setChanging(true);
    try {
      await api.post('/auth/change-password', { oldPassword: pass.oldPassword, newPassword: pass.newPassword });
      toast.success('Password changed');
      setPass({ oldPassword: '', newPassword: '', confirm: '' });
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    finally { setChanging(false); }
  };

  return (
    <Layout>
      <div className="page-header">
        <h1 className="page-title">My Profile</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', maxWidth: 900 }}>
        <div className="card fade-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <User size={18} style={{ color: 'var(--accent)' }} />
            <h3 style={{ fontSize: '0.95rem' }}>Personal Information</h3>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
            <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent), var(--purple))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.75rem', fontWeight: 700, color: 'white' }}>
              {user?.name?.charAt(0).toUpperCase()}
            </div>
          </div>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{user?.name}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{user?.email}</div>
            <span className="badge badge-assigned" style={{ marginTop: '0.5rem', display: 'inline-flex' }}>{user?.role}</span>
          </div>
          <form onSubmit={saveProfile}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-control" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input className="form-control" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+91 XXXXX XXXXX" />
            </div>
            <div className="form-group">
              <label className="form-label">Email (read-only)</label>
              <input className="form-control" value={user?.email} disabled style={{ opacity: 0.6 }} />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={saving}>
              <Save size={15} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="card fade-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <Lock size={18} style={{ color: 'var(--accent)' }} />
            <h3 style={{ fontSize: '0.95rem' }}>Change Password</h3>
          </div>
          <form onSubmit={changePassword}>
            {[
              { key: 'oldPassword', label: 'Current Password', placeholder: 'Your current password' },
              { key: 'newPassword', label: 'New Password', placeholder: 'Min. 8 characters' },
              { key: 'confirm', label: 'Confirm New Password', placeholder: 'Repeat new password' },
            ].map(f => (
              <div className="form-group" key={f.key}>
                <label className="form-label">{f.label}</label>
                <input type="password" className="form-control" placeholder={f.placeholder} value={pass[f.key]} onChange={e => setPass(p => ({ ...p, [f.key]: e.target.value }))} required />
              </div>
            ))}
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={changing}>
              <Lock size={15} /> {changing ? 'Changing...' : 'Change Password'}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}

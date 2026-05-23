import React, { useState, useEffect } from 'react';
import { Plus, Search, ToggleLeft, ToggleRight, Shield, Pencil } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import { formatDate } from '../utils/helpers';
import toast from 'react-hot-toast';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role_name: 'Support Agent' });
  const [creating, setCreating] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '', role_name: '' });
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', { params: { search, role } });
      setUsers(res.data.data);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchUsers(); }, [search, role]);

  const toggleStatus = async (id) => {
    try {
      const res = await api.put(`/users/${id}/toggle-status`);
      toast.success(res.data.message);
      fetchUsers();
    } catch { toast.error('Failed to update status'); }
  };

  const createUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/users', form);
      toast.success('User created successfully');
      setShowModal(false);
      setForm({ name: '', email: '', phone: '', password: '', role_name: 'Support Agent' });
      fetchUsers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create user'); }
    finally { setCreating(false); }
  };

  const openEdit = (u) => {
    setEditUser(u);
    setEditForm({ name: u.name, phone: u.phone || '', role_name: u.role_name });
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/users/${editUser.user_id}`, editForm);
      toast.success('User updated successfully');
      setEditUser(null);
      fetchUsers();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to update user'); }
    finally { setSaving(false); }
  };

  const roleColors = { Admin: '#ef4444', 'Support Agent': '#3b82f6', Supervisor: '#f59e0b', Customer: '#10b981', 'Quality Team': '#8b5cf6' };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-subtitle">{users.length} users registered</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={16} /> Add User
        </button>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem', padding: '1rem 1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="form-control" style={{ paddingLeft: '2.25rem' }} placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <select className="form-control" style={{ minWidth: 160 }} value={role} onChange={e => setRole(e.target.value)}>
            <option value="">All Roles</option>
            {['Admin', 'Support Agent', 'Supervisor', 'Customer', 'Quality Team'].map(r => <option key={r}>{r}</option>)}
          </select>
        </div>
      </div>

      <div className="table-container">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center' }}><span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} /></div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th><th>Joined</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.user_id}>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.phone || '—'}</td>
                  <td>
                    <span className="badge" style={{ background: `${roleColors[u.role_name]}20`, color: roleColors[u.role_name] }}>
                      {u.role_name}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${u.is_active ? 'badge-resolved' : 'badge-closed'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem' }}>{formatDate(u.created_at)}</td>
                  <td style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => openEdit(u)} title="Edit user">
                      <Pencil size={14} />
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleStatus(u.user_id)}>
                      {u.is_active ? <ToggleRight size={15} style={{ color: 'var(--success)' }} /> : <ToggleLeft size={15} />}
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit Modal */}
      {editUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="card fade-in" style={{ width: 420, maxHeight: '90vh', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.1rem' }}><Pencil size={16} style={{ marginRight: 8, verticalAlign: 'middle', color: 'var(--accent)' }} />Edit User</h2>
              <button className="btn btn-secondary btn-sm" onClick={() => setEditUser(null)}>✕</button>
            </div>
            <div style={{ marginBottom: '1rem', padding: '0.75rem', background: 'var(--bg-secondary)', borderRadius: 'var(--radius)', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Email: <strong style={{ color: 'var(--text-primary)' }}>{editUser.email}</strong>
            </div>
            <form onSubmit={saveEdit}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input type="text" className="form-control" value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input type="tel" className="form-control" value={editForm.phone} onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="form-control" value={editForm.role_name} onChange={e => setEditForm(p => ({ ...p, role_name: e.target.value }))}>
                  {['Admin', 'Support Agent', 'Supervisor', 'Customer', 'Quality Team'].map(r => <option key={r}>{r}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditUser(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner" /> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="card fade-in" style={{ width: 460, maxHeight: '90vh', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.1rem' }}><Shield size={18} style={{ marginRight: 8, verticalAlign: 'middle', color: 'var(--accent)' }} />Create User</h2>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={createUser}>
              {[
                { key: 'name', label: 'Full Name', type: 'text', placeholder: 'Full name' },
                { key: 'email', label: 'Email', type: 'email', placeholder: 'email@example.com' },
                { key: 'phone', label: 'Phone', type: 'tel', placeholder: '+91 XXXXX XXXXX' },
                { key: 'password', label: 'Password', type: 'password', placeholder: 'Min. 8 characters' },
              ].map(f => (
                <div className="form-group" key={f.key}>
                  <label className="form-label">{f.label}</label>
                  <input type={f.type} className="form-control" placeholder={f.placeholder} value={form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} required />
                </div>
              ))}
              <div className="form-group">
                <label className="form-label">Role</label>
                <select className="form-control" value={form.role_name} onChange={e => setForm(p => ({ ...p, role_name: e.target.value }))}>
                  {['Admin', 'Support Agent', 'Supervisor', 'Customer', 'Quality Team'].map(r => <option key={r}>{r}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? <span className="spinner" /> : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

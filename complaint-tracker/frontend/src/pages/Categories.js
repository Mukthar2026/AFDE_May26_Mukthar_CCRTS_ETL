import React, { useState, useEffect } from 'react';
import { Plus, Tag, Edit2 } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import toast from 'react-hot-toast';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ category_name: '', description: '', is_active: true });
  const [saving, setSaving] = useState(false);

  const fetch = async () => {
    setLoading(true);
    try {
      const res = await api.get('/categories');
      setCategories(res.data.data);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(); }, []);

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({ category_name: cat.category_name, description: cat.description || '', is_active: cat.is_active });
    setShowModal(true);
  };

  const openNew = () => {
    setEditing(null);
    setForm({ category_name: '', description: '', is_active: true });
    setShowModal(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/categories/${editing.category_id}`, form);
        toast.success('Category updated');
      } else {
        await api.post('/categories', form);
        toast.success('Category created');
      }
      setShowModal(false);
      fetch();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">Categories</h1>
          <p className="page-subtitle">Manage complaint categories</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}><Plus size={16} /> Add Category</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', gridColumn: '1/-1' }}>
            <span className="spinner" style={{ width: 32, height: 32, display: 'inline-block' }} />
          </div>
        ) : categories.map(cat => (
          <div key={cat.category_id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Tag size={16} style={{ color: 'var(--accent)' }} />
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{cat.category_name}</span>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => openEdit(cat)}><Edit2 size={13} /></button>
            </div>
            {cat.description && <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{cat.description}</p>}
            <span className={`badge ${cat.is_active ? 'badge-resolved' : 'badge-closed'}`} style={{ alignSelf: 'flex-start' }}>
              {cat.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
        ))}
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="card fade-in" style={{ width: 420 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem' }}>{editing ? 'Edit Category' : 'New Category'}</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={save}>
              <div className="form-group">
                <label className="form-label">Category Name</label>
                <input className="form-control" value={form.category_name} onChange={e => setForm(f => ({ ...f, category_name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-control" rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              {editing && (
                <div className="form-group">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} />
                    <span className="form-label" style={{ margin: 0 }}>Active</span>
                  </label>
                </div>
              )}
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner" /> : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}

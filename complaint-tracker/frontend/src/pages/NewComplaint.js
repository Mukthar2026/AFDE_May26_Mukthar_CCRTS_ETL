import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Upload, X, AlertCircle } from 'lucide-react';
import api from '../utils/api';
import Layout from '../components/layout/Layout';
import toast from 'react-hot-toast';
import { PRIORITY_OPTIONS } from '../utils/helpers';

export default function NewComplaint() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category_id: '',
    priority: 'Medium',
  });

  useEffect(() => {
    api.get('/categories').then(res => setCategories(res.data.data));
  }, []);

  const handleFile = (e) => {
    const selected = Array.from(e.target.files);
    setFiles(prev => [...prev, ...selected].slice(0, 5));
  };

  const removeFile = (i) => setFiles(prev => prev.filter((_, idx) => idx !== i));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/complaints', form);
      const cid = res.data.data.complaint_id;

      // Upload attachments if any
      if (files.length) {
        const fd = new FormData();
        files.forEach(f => fd.append('files', f));
        await api.post(`/complaints/${cid}/attachments`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      toast.success(`Complaint ${res.data.data.complaint_number} submitted!`);
      navigate(`/complaints/${cid}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit complaint');
    } finally {
      setLoading(false);
    }
  };

  const priorityColors = { Low: '#10b981', Medium: '#f59e0b', High: '#ef4444', Critical: '#7c3aed' };

  return (
    <Layout>
      <div className="page-header">
        <div>
          <h1 className="page-title">New Complaint</h1>
          <p className="page-subtitle">Fill in the details below to register your complaint</p>
        </div>
      </div>

      <div style={{ maxWidth: 720 }}>
        <form onSubmit={handleSubmit} className="card fade-in">
          <div className="form-group">
            <label className="form-label">Complaint Title *</label>
            <input
              className="form-control"
              placeholder="Brief title describing your issue"
              value={form.title}
              onChange={e => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Category *</label>
              <select
                className="form-control"
                value={form.category_id}
                onChange={e => setForm({ ...form, category_id: e.target.value })}
                required
              >
                <option value="">Select a category</option>
                {categories.map(c => (
                  <option key={c.category_id} value={c.category_id}>{c.category_name}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Priority</label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {PRIORITY_OPTIONS.map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setForm({ ...form, priority: p })}
                    style={{
                      padding: '0.4rem 0.9rem',
                      borderRadius: 20,
                      border: `1px solid ${form.priority === p ? priorityColors[p] : 'var(--border)'}`,
                      background: form.priority === p ? `${priorityColors[p]}20` : 'var(--bg-secondary)',
                      color: form.priority === p ? priorityColors[p] : 'var(--text-muted)',
                      fontSize: '0.8rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Description *</label>
            <textarea
              className="form-control"
              rows={6}
              placeholder="Describe your issue in detail — what happened, when it occurred, and any steps you've already tried..."
              value={form.description}
              onChange={e => setForm({ ...form, description: e.target.value })}
              required
              style={{ resize: 'vertical' }}
            />
          </div>

          {/* File Upload */}
          <div className="form-group">
            <label className="form-label">Attachments (Optional, max 5 files, 5MB each)</label>
            <label className="file-upload-area">
              <Upload size={24} />
              <span>Click to upload files</span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Images, PDFs, documents</span>
              <input type="file" multiple accept="image/*,.pdf,.doc,.docx" onChange={handleFile} style={{ display: 'none' }} />
            </label>
            {files.length > 0 && (
              <div className="file-list">
                {files.map((f, i) => (
                  <div key={i} className="file-item">
                    <FileText size={15} />
                    <span>{f.name}</span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>({(f.size / 1024).toFixed(1)} KB)</span>
                    <button type="button" onClick={() => removeFile(i)} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', display: 'flex' }}>
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <><span className="spinner" /> Submitting...</> : 'Submit Complaint'}
            </button>
          </div>
        </form>
      </div>

      <style>{`
        .file-upload-area {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          border: 2px dashed var(--border-light);
          border-radius: var(--radius-lg);
          padding: 2rem;
          cursor: pointer;
          color: var(--text-muted);
          transition: all 0.2s;
          margin-top: 0.5rem;
        }
        .file-upload-area:hover { border-color: var(--accent); color: var(--accent); }
        .file-list { margin-top: 0.75rem; display: flex; flex-direction: column; gap: 0.4rem; }
        .file-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: var(--bg-secondary);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: 0.5rem 0.75rem;
          font-size: 0.85rem;
          color: var(--text-secondary);
        }
      `}</style>
    </Layout>
  );
}

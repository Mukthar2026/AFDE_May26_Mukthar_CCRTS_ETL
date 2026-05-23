import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, User, Mail, Phone, Lock, AlertCircle } from 'lucide-react';
import api from '../utils/api';
import toast from 'react-hot-toast';
import '../components/auth/Auth.css';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setError('Passwords do not match');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');
    setLoading(true);
    try {
      await api.post('/auth/register', { name: form.name, email: form.email, phone: form.phone, password: form.password });
      toast.success('Registration successful! Please log in.');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { key: 'name', label: 'Full Name', type: 'text', icon: User, placeholder: 'Your full name' },
    { key: 'email', label: 'Email Address', type: 'email', icon: Mail, placeholder: 'you@example.com' },
    { key: 'phone', label: 'Phone Number', type: 'tel', icon: Phone, placeholder: '+91 XXXXX XXXXX' },
    { key: 'password', label: 'Password', type: 'password', icon: Lock, placeholder: 'Min. 8 characters' },
    { key: 'confirm', label: 'Confirm Password', type: 'password', icon: Lock, placeholder: 'Repeat password' },
  ];

  return (
    <div className="auth-page">
      <div className="auth-bg">
        <div className="auth-orb auth-orb-1" />
        <div className="auth-orb auth-orb-2" />
        <div className="auth-grid" />
      </div>
      <div className="auth-card fade-in" style={{ maxWidth: 460 }}>
        <div className="auth-logo">
          <Shield size={28} />
          <h1>ComplaintHub</h1>
        </div>
        <p className="auth-subtitle">Create a customer account to file complaints</p>

        {error && <div className="auth-error"><AlertCircle size={16} />{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {fields.map(({ key, label, type, icon: Icon, placeholder }) => (
            <div className="form-group" key={key}>
              <label className="form-label">{label}</label>
              <div className="input-icon-wrap">
                <Icon size={16} className="input-icon" />
                <input
                  type={type}
                  className="form-control input-with-icon"
                  placeholder={placeholder}
                  value={form[key]}
                  onChange={e => setForm({ ...form, [key]: e.target.value })}
                  required={key !== 'phone'}
                />
              </div>
            </div>
          ))}
          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
            {loading ? <span className="spinner" /> : 'Create Account'}
          </button>
        </form>
        <p className="auth-link">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
    </div>
  );
}

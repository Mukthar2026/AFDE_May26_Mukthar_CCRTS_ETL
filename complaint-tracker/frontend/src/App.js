import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import './styles/global.css';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Complaints from './pages/Complaints';
import NewComplaint from './pages/NewComplaint';
import ComplaintDetail from './pages/ComplaintDetail';
import Users from './pages/Users';
import Notifications from './pages/Notifications';
import Reports from './pages/Reports';
import Profile from './pages/Profile';
import Escalations from './pages/Escalations';
import Categories from './pages/Categories';
import SLARules from './pages/SLARules';
import Analytics from './pages/Analytics';

const PrivateRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
      <span className="spinner" style={{ width: 40, height: 40 }} />
    </div>
  );
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" />;
  return children;
};

const PublicRoute = ({ children }) => {
  const { user } = useAuth();
  return user ? <Navigate to="/dashboard" /> : children;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#161d2e',
              color: '#e8edf5',
              border: '1px solid #1f2d4a',
              borderRadius: '10px',
              fontSize: '0.875rem',
            },
            success: { iconTheme: { primary: '#10b981', secondary: '#161d2e' } },
            error: { iconTheme: { primary: '#ef4444', secondary: '#161d2e' } },
          }}
        />
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" />} />
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

          <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/complaints" element={<PrivateRoute><Complaints /></PrivateRoute>} />
          <Route path="/complaints/new" element={<PrivateRoute roles={['Customer', 'Admin']}><NewComplaint /></PrivateRoute>} />
          <Route path="/complaints/:id" element={<PrivateRoute><ComplaintDetail /></PrivateRoute>} />
          <Route path="/escalations" element={<PrivateRoute roles={['Admin', 'Supervisor']}><Escalations /></PrivateRoute>} />
          <Route path="/reports"    element={<PrivateRoute roles={['Admin','Supervisor','Quality Team']}><Reports /></PrivateRoute>} />
          <Route path="/analytics" element={<PrivateRoute roles={['Admin','Supervisor','Quality Team']}><Analytics /></PrivateRoute>} />
          <Route path="/users" element={<PrivateRoute roles={['Admin']}><Users /></PrivateRoute>} />
          <Route path="/categories" element={<PrivateRoute roles={['Admin']}><Categories /></PrivateRoute>} />
          <Route path="/sla-rules" element={<PrivateRoute roles={['Admin']}><SLARules /></PrivateRoute>} />
          <Route path="/notifications" element={<PrivateRoute><Notifications /></PrivateRoute>} />
          <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />

          <Route path="*" element={<Navigate to="/dashboard" />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

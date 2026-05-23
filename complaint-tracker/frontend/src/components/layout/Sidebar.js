import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/api';
import {
  LayoutDashboard, FileText, PlusCircle, Users, Bell,
  Settings, LogOut, AlertTriangle, BarChart3, ChevronLeft,
  ChevronRight, Shield, Tag, Layers, TrendingUp,
} from 'lucide-react';
import './Sidebar.css';

const navItems = [
  { to: '/dashboard',      icon: LayoutDashboard, label: 'Dashboard',    roles: ['Admin','Support Agent','Supervisor','Customer','Quality Team'] },
  { to: '/complaints',     icon: FileText,         label: 'Complaints',   roles: ['Admin','Support Agent','Supervisor','Customer','Quality Team'] },
  { to: '/complaints/new', icon: PlusCircle,       label: 'New Complaint',roles: ['Customer','Admin'] },
  { to: '/escalations',    icon: AlertTriangle,    label: 'Escalations',  roles: ['Admin','Supervisor'] },
  { to: '/reports',        icon: BarChart3,        label: 'Reports',      roles: ['Admin','Supervisor','Quality Team'] },
  { to: '/analytics',      icon: TrendingUp,       label: 'Analytics',    roles: ['Admin','Supervisor','Quality Team'] },
  { to: '/users',          icon: Users,            label: 'Users',        roles: ['Admin'] },
  { to: '/categories',     icon: Tag,              label: 'Categories',   roles: ['Admin'] },
  { to: '/sla-rules',      icon: Layers,           label: 'SLA Rules',    roles: ['Admin'] },
  { to: '/notifications',  icon: Bell,             label: 'Notifications',roles: ['Admin','Support Agent','Supervisor','Customer','Quality Team'] },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const fetchUnread = () => {
      api.get('/notifications').then(res => {
        setUnreadCount(res.data.data?.filter(n => !n.is_read).length || 0);
      }).catch(() => {});
    };
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const allowed = navItems.filter(item => item.roles.includes(user?.role));

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <Shield size={22} />
          {!collapsed && <span>ComplaintHub</span>}
        </div>
        <button className="collapse-btn" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {!collapsed && (
        <div className="sidebar-user">
          <div className="user-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
          <div className="user-info">
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.role}</div>
          </div>
        </div>
      )}

      <nav className="sidebar-nav">
        {allowed.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            title={collapsed ? item.label : ''}
            onClick={item.to === '/notifications' ? () => setUnreadCount(0) : undefined}
          >
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <item.icon size={18} />
              {item.to === '/notifications' && unreadCount > 0 && (
                <span style={{
                  position: 'absolute', top: -6, right: -8,
                  background: 'var(--danger)', color: '#fff',
                  borderRadius: '50%', fontSize: '0.65rem',
                  minWidth: 16, height: 16, display: 'flex',
                  alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, lineHeight: 1,
                }}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </div>
            {!collapsed && <span>{item.label}{item.to === '/notifications' && unreadCount > 0 ? ` (${unreadCount})` : ''}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <NavLink to="/profile" className="nav-item" title={collapsed ? 'Profile' : ''}>
          <Settings size={18} />
          {!collapsed && <span>Profile</span>}
        </NavLink>
        <button className="nav-item logout-btn" onClick={handleLogout} title={collapsed ? 'Logout' : ''}>
          <LogOut size={18} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}

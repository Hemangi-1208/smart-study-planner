import { useState } from 'react';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, Layers, ListTodo, Calendar, Timer,
  BarChart3, ClipboardCheck, Bell, User, GraduationCap, Menu, Brain,
  LogOut
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ToastContainer from './ToastContainer';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/subjects', icon: BookOpen, label: 'My Subjects' },
  { to: '/topics', icon: Layers, label: 'Topics' },
  { to: '/tasks', icon: ListTodo, label: 'Tasks' },
  { to: '/quiz', icon: Brain, label: 'Quiz Module' },
  { to: '/timetable', icon: Calendar, label: 'Timetable' },
  { to: '/exams', icon: Timer, label: 'Exam Countdown' },
  { to: '/progress', icon: BarChart3, label: 'Progress' },
  { to: '/review', icon: ClipboardCheck, label: 'Weekly Review' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
  { to: '/profile', icon: User, label: 'Profile / Settings' },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { notifications, user, authLoading, dataLoading, signOut } = useApp();
  const navigate = useNavigate();
  const unreadCount = notifications.filter(n => !n.read).length;

  // App pages require a logged-in user
  if (authLoading) return null;
  if (!user) return <Navigate to="/" replace />;
  if (dataLoading) {
    return (
      <div className="loading-overlay" style={{ minHeight: '100vh' }}>
        <div className="loading-spinner" />
        <div className="loading-text">Loading your study planner...</div>
      </div>
    );
  }

  const dateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const initials = user.full_name.split(' ').filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="app-layout">
      {/* Sidebar overlay for mobile */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <GraduationCap size={20} />
          </div>
          <div>
            <div className="sidebar-title">Study Planner</div>
            <div className="sidebar-subtitle">AI Timetable Generator</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <item.icon size={18} />
              {item.label}
              {item.to === '/notifications' && unreadCount > 0 && (
                <span className="badge badge-danger" style={{ marginLeft: 'auto', fontSize: '0.68rem', padding: '2px 6px' }}>
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{initials}</div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{user.full_name}</div>
              <div className="sidebar-user-email">{user.email}</div>
            </div>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            style={{ width: '100%', marginTop: '8px', justifyContent: 'flex-start', gap: '8px' }}
            onClick={() => { signOut(); navigate('/'); }}
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-content">
        <header className="main-header">
          <div className="header-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(true)}>
              <Menu size={20} />
            </button>
            <div className="header-welcome">
              Welcome back, <strong>{user.full_name.split(' ')[0]}</strong>
            </div>
          </div>
          <div className="header-right">
            <span className="header-date">{dateStr}</span>
            <button className="notification-btn" onClick={() => navigate('/notifications')}>
              <Bell size={18} />
              {unreadCount > 0 && <span className="notification-badge" />}
            </button>
            <div className="header-avatar" onClick={() => navigate('/profile')}>
              {initials}
            </div>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}

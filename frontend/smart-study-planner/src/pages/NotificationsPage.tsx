import {
  Sun, Bell, XCircle, ClipboardCheck, AlertTriangle,
  Check, Trash2, CheckCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead, deleteNotification } = useApp();

  const unreadCount = notifications.filter(n => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case 'morning': return <Sun size={18} />;
      case 'reminder': return <Bell size={18} />;
      case 'missed': return <XCircle size={18} />;
      case 'review': return <ClipboardCheck size={18} />;
      case 'deadline': return <AlertTriangle size={18} />;
      default: return <Bell size={18} />;
    }
  };

  const getIconStyle = (type: string) => {
    switch (type) {
      case 'morning': return { background: 'var(--color-warning-muted)', color: 'var(--color-warning)' };
      case 'reminder': return { background: 'var(--color-info-muted)', color: 'var(--color-info)' };
      case 'missed': return { background: 'var(--color-danger-muted)', color: 'var(--color-danger)' };
      case 'review': return { background: 'var(--color-success-muted)', color: 'var(--color-success)' };
      case 'deadline': return { background: 'var(--color-warning-muted)', color: 'var(--color-warning)' };
      default: return { background: 'var(--color-primary-muted)', color: 'var(--color-primary)' };
    }
  };

  const formatTime = (timeStr: string) => {
    const d = new Date(timeStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays}d ago`;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">
            {unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button className="btn btn-secondary" onClick={markAllNotificationsRead}>
            <CheckCheck size={16} /> Mark All as Read
          </button>
        )}
      </div>

      <div className="notification-list">
        {notifications.map(notif => (
          <div key={notif.id} className={`notification-item ${!notif.read ? 'unread' : ''}`}>
            <div className="notification-icon-wrapper" style={getIconStyle(notif.type)}>
              {getIcon(notif.type)}
            </div>
            <div className="notification-content">
              <div className="notification-title">{notif.title}</div>
              <div className="notification-message">{notif.message}</div>
              <div className="notification-time">{formatTime(notif.time)}</div>
            </div>
            <div className="notification-actions">
              {!notif.read && (
                <button className="btn btn-ghost btn-icon sm" onClick={() => markNotificationRead(notif.id)} title="Mark as read">
                  <Check size={14} />
                </button>
              )}
              <button className="btn btn-ghost btn-icon sm" onClick={() => deleteNotification(notif.id)} title="Delete">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}

        {notifications.length === 0 && (
          <div className="empty-state">
            <Bell size={48} />
            <h3>No notifications</h3>
            <p>You're all caught up! Check back later for updates.</p>
          </div>
        )}
      </div>
    </div>
  );
}

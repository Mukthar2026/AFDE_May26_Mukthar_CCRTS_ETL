import { format, formatDistanceToNow, parseISO } from 'date-fns';

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try { return format(parseISO(dateStr), 'dd MMM yyyy, HH:mm'); } catch { return dateStr; }
};

export const timeAgo = (dateStr) => {
  if (!dateStr) return '—';
  try { return formatDistanceToNow(parseISO(dateStr), { addSuffix: true }); } catch { return dateStr; }
};

export const getStatusClass = (status) => {
  const map = {
    'Open': 'badge-open',
    'Assigned': 'badge-assigned',
    'In Progress': 'badge-in-progress',
    'Pending Customer Response': 'badge-pending',
    'Escalated': 'badge-escalated',
    'Resolved': 'badge-resolved',
    'Closed': 'badge-closed',
  };
  return map[status] || 'badge-open';
};

export const getPriorityClass = (priority) => {
  const map = {
    'Low': 'badge-low',
    'Medium': 'badge-medium',
    'High': 'badge-high',
    'Critical': 'badge-critical',
  };
  return map[priority] || 'badge-medium';
};

export const PRIORITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical'];
export const STATUS_OPTIONS = ['Open', 'Assigned', 'In Progress', 'Pending Customer Response', 'Escalated', 'Resolved', 'Closed'];
export const ROLES = ['Admin', 'Support Agent', 'Supervisor', 'Customer', 'Quality Team'];

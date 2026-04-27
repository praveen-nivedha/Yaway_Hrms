import { useState } from 'react';
import {
  useGetInboxQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  type InAppNotification,
} from './notificationsApi';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-IN');
}

export default function NotificationsPage() {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const { data, isLoading } = useGetInboxQuery(undefined, { pollingInterval: 30_000, skipPollingIfUnfocused: true });
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();

  const all = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;
  const visible = filter === 'unread' ? all.filter((n) => !n.isRead) : all;

  const handleClick = (n: InAppNotification) => {
    if (!n.isRead) markRead(n.id);
  };

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-gray-500 mt-0.5">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="secondary" onClick={() => markAllRead()} disabled={markingAll}>
            {markingAll ? 'Marking...' : 'Mark all read'}
          </Button>
        )}
      </div>

      <div className="flex gap-3 mb-4 border-b border-gray-200">
        {(['all', 'unread'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`pb-3 text-sm font-medium capitalize transition-colors ${
              filter === f ? 'border-b-2 border-[#1E3A5F] text-[#1E3A5F]' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {f === 'unread' ? `Unread (${unreadCount})` : 'All'}
          </button>
        ))}
      </div>

      {isLoading ? <Spinner /> : (
        <div className="space-y-2">
          {visible.map((n: InAppNotification) => (
            <button
              key={n.id}
              onClick={() => handleClick(n)}
              className={`w-full text-left rounded-lg border p-4 transition-colors hover:bg-gray-50 ${
                !n.isRead ? 'border-blue-200 bg-blue-50' : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex items-start gap-3">
                {!n.isRead && (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                )}
                <div className={`flex-1 min-w-0 ${n.isRead ? 'pl-5' : ''}`}>
                  <p className="text-sm font-medium text-gray-900">{n.title}</p>
                  {n.body && <p className="text-sm text-gray-500 mt-0.5">{n.body}</p>}
                  <p className="text-xs text-gray-400 mt-1">{formatTime(n.createdAt)}</p>
                </div>
              </div>
            </button>
          ))}
          {visible.length === 0 && (
            <p className="text-gray-400 text-sm text-center py-12">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

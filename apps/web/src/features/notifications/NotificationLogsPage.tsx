import { useGetNotificationLogsQuery, type NotificationLog } from './notificationsApi';
import Badge from '@/components/ui/Badge';
import Spinner from '@/components/ui/Spinner';

const statusColor: Record<string, 'yellow' | 'green' | 'red' | 'gray'> = {
  QUEUED: 'yellow',
  SENT: 'green',
  FAILED: 'red',
};

const channelColor: Record<string, 'blue' | 'green'> = {
  EMAIL: 'blue',
  WHATSAPP: 'green',
};

export default function NotificationLogsPage() {
  const { data: logs, isLoading } = useGetNotificationLogsQuery();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Notification Logs</h1>
        <span className="text-sm text-gray-500">{logs?.length ?? 0} entries (last 100)</span>
      </div>

      {isLoading ? (
        <Spinner />
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {!logs || logs.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-12">No notification logs found</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Timestamp</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Event</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Channel</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Sent At</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Error</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log: NotificationLog) => (
                    <tr key={log.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900">{log.event}</td>
                      <td className="px-4 py-3">
                        <Badge label={log.channel} variant={channelColor[log.channel] ?? 'gray'} />
                      </td>
                      <td className="px-4 py-3">
                        <Badge label={log.status} variant={statusColor[log.status] ?? 'gray'} />
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                        {log.sentAt ? new Date(log.sentAt).toLocaleString('en-IN') : '—'}
                      </td>
                      <td className="px-4 py-3 text-red-600 text-xs max-w-xs truncate">
                        {log.error ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

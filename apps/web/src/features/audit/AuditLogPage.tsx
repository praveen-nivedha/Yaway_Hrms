import { useState } from 'react';
import { useGetAuditLogsQuery } from './auditApi';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';

export default function AuditLogPage() {
  const [page, setPage] = useState(1);
  const [entity, setEntity] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [viewLog, setViewLog] = useState<any>(null);
  const limit = 20;

  const params: any = { page, limit };
  if (entity) params.entity = entity;
  if (from) params.from = from;
  if (to) params.to = to;

  const { data, isLoading } = useGetAuditLogsQuery(params);
  const logs = data?.logs ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const actionColor: Record<string, string> = {
    CREATE: 'text-green-700 bg-green-50',
    UPDATE: 'text-blue-700 bg-blue-50',
    DELETE: 'text-red-700 bg-red-50',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Audit Log</h1>
        <span className="text-sm text-gray-500">{total} entries</span>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <Input
          placeholder="Filter by entity..."
          value={entity}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setEntity(e.target.value); setPage(1); }}
          className="w-48"
        />
        <input
          type="date"
          value={from}
          onChange={(e) => { setFrom(e.target.value); setPage(1); }}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
          placeholder="From"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => { setTo(e.target.value); setPage(1); }}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
          placeholder="To"
        />
        {(entity || from || to) && (
          <Button variant="ghost" size="sm" onClick={() => { setEntity(''); setFrom(''); setTo(''); setPage(1); }}>
            Clear
          </Button>
        )}
      </div>

      {isLoading ? (
        <Spinner />
      ) : (
        <>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            {logs.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-8">No audit entries found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 bg-gray-50">
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Timestamp</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">User</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Action</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Entity</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Changes</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log: any) => (
                      <tr key={log.id} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3">
                          {log.userEmail
                            ? log.userEmail
                            : log.userId?.startsWith('kiosk:')
                              ? `Kiosk${log.changes?.employeeCode ? ` · ${log.changes.employeeCode}` : ''}`
                              : log.userId ?? '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${actionColor[log.action] ?? 'text-gray-700 bg-gray-100'}`}>
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium">{log.entity}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs max-w-xs truncate">
                          {log.changes
                            ? Object.entries(log.changes).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(' · ') + (Object.keys(log.changes).length > 3 ? ' …' : '')
                            : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <button onClick={() => setViewLog(log)} className="text-xs text-[#1E3A5F] hover:underline">View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* View Modal */}
          <Modal open={!!viewLog} onClose={() => setViewLog(null)} title="Audit Log Details"
            footer={<Button variant="secondary" onClick={() => setViewLog(null)}>Close</Button>}>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Timestamp</span>
                <span className="font-medium">{viewLog ? new Date(viewLog.createdAt).toLocaleString('en-IN') : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">User</span>
                <span className="font-medium">
                  {viewLog?.userEmail ?? (viewLog?.userId?.startsWith('kiosk:')
                    ? `Kiosk${viewLog.changes?.employeeCode ? ` · ${viewLog.changes.employeeCode}` : ''}`
                    : viewLog?.userId ?? '—')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Action</span>
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${actionColor[viewLog?.action] ?? 'text-gray-700 bg-gray-100'}`}>{viewLog?.action ?? '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Entity</span>
                <span className="font-medium">{viewLog?.entity ?? '—'}</span>
              </div>
              {viewLog?.ip && (
                <div className="flex justify-between">
                  <span className="text-gray-500">IP Address</span>
                  <span className="font-mono text-xs">{viewLog.ip}</span>
                </div>
              )}
              {viewLog?.changes && (
                <div>
                  <span className="text-gray-500 block mb-2">Changes</span>
                  <div className="bg-gray-50 rounded p-3 space-y-1">
                    {Object.entries(viewLog.changes).map(([k, v]) => (
                      <div key={k} className="flex gap-2 text-xs">
                        <span className="text-gray-500 min-w-[120px] shrink-0">{k}</span>
                        <span className="text-gray-800 break-all">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Modal>

          {/* Pagination */}
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

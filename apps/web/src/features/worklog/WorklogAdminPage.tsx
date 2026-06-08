import { useState } from 'react';
import { useGetWorklogsQuery } from './worklogApi';
import { useGetEmployeesQuery } from '@/features/employees/employeesApi';
import Badge from '@/components/ui/Badge';
import Spinner from '@/components/ui/Spinner';
import { format } from 'date-fns';

export default function WorklogAdminPage() {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [employeeId, setEmployeeId] = useState('');

  const { data: employees } = useGetEmployeesQuery({});
  const { data: logs, isLoading } = useGetWorklogsQuery(
    { date: date || undefined, employeeId: employeeId || undefined },
  );

  const statusColor: Record<string, 'gray' | 'yellow' | 'green'> = {
    TODO: 'gray', IN_PROGRESS: 'yellow', DONE: 'green',
  };

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Worklog</h1>

      <div className="flex flex-wrap gap-3 mb-6">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Employee</label>
          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm min-w-48"
          >
            <option value="">All Employees</option>
            {(employees ?? []).map((e) => (
              <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeCode})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Date</label>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
            {date ? (
              <button onClick={() => setDate('')} className="text-xs text-gray-500 hover:text-gray-700 underline whitespace-nowrap">
                Show all
              </button>
            ) : (
              <button onClick={() => setDate(format(new Date(), 'yyyy-MM-dd'))} className="text-xs text-gray-500 hover:text-gray-700 underline whitespace-nowrap">
                Today only
              </button>
            )}
          </div>
        </div>
      </div>

      {isLoading ? <Spinner /> : (
        <div className="space-y-3">
          {(logs ?? []).map((log: any) => (
            <div key={log.id} className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium text-gray-900">{log.title}</h3>
                    <Badge label={log.status ?? 'TODO'} variant={statusColor[log.status ?? 'TODO']} />
                    {log.billable && (
                      <span className="text-xs bg-green-50 text-green-700 border border-green-200 rounded px-1.5 py-0.5">Billable</span>
                    )}
                  </div>
                  {log.description && <p className="text-sm text-gray-500 mt-0.5">{log.description}</p>}
                  <div className="flex flex-wrap gap-3 mt-1.5 text-xs text-gray-400">
                    <span>{log.taskType}</span>
                    {!date && log.date && <span>{new Date(log.date).toLocaleDateString('en-IN')}</span>}
                    {log.projectName && <span>Project: {log.projectName}</span>}
                    {log.clientName && <span>Client: {log.clientName}</span>}
                    {log.durationMinutes > 0 && <span>Duration: {Math.floor(log.durationMinutes / 60)}h {log.durationMinutes % 60}m</span>}
                    {log.startTime && <span>Start: {new Date(log.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</span>}
                    {log.endTime && <span>End: {new Date(log.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</span>}
                  </div>
                </div>
                {log.employee && (
                  <div className="text-right text-sm text-gray-500 ml-4 shrink-0">
                    <p className="font-medium text-gray-700">{log.employee.firstName} {log.employee.lastName}</p>
                    <p className="text-xs">{log.employee.employeeCode}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
          {(!logs || logs.length === 0) && (
            <p className="text-gray-400 text-sm text-center py-12">No worklog entries found</p>
          )}
        </div>
      )}
    </div>
  );
}

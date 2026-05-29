import { useState } from 'react';
import { useGetMonthlyAttendanceQuery } from './attendanceApi';
import { useGetEmployeesQuery } from '@/features/employees/employeesApi';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Spinner from '@/components/ui/Spinner';
import { format } from 'date-fns';

export default function AttendanceAdminPage() {
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [empFilter, setEmpFilter] = useState('');
  const { data: records, isLoading } = useGetMonthlyAttendanceQuery({ month, employeeId: empFilter || undefined });
  const { data: employees } = useGetEmployeesQuery({});

  const statusColor: Record<string, 'green' | 'red' | 'yellow' | 'blue' | 'orange'> = {
    PRESENT: 'green', ABSENT: 'red', HALF_DAY: 'yellow', ON_LEAVE: 'blue', INCOMPLETE: 'orange',
  };

  const columns = [
    { key: 'date', header: 'Date', render: (r: any) => new Date(r.date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) },
    { key: 'employeeId', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    { key: 'checkIn', header: 'Check In', render: (r: any) => r.checkIn ? new Date(r.checkIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '-' },
    { key: 'checkOut', header: 'Check Out', render: (r: any) => r.checkOut ? new Date(r.checkOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '-' },
    { key: 'workedMinutes', header: 'Hours', render: (r: any) => `${Math.floor(r.workedMinutes / 60)}h ${r.workedMinutes % 60}m` },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Attendance</h1>
      <div className="flex gap-4 mb-4">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm" />
        <select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm">
          <option value="">All Employees</option>
          {employees?.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
        </select>
      </div>
      <Table columns={columns} data={records ?? []} />
    </div>
  );
}

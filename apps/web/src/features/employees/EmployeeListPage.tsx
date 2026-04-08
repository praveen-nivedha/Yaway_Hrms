import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGetEmployeesQuery } from './employeesApi';
import { useGetDepartmentsQuery } from '@/features/departments/departmentsApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';

export default function EmployeeListPage() {
  const { canManageRoles } = useAuth();
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { data: employees, isLoading } = useGetEmployeesQuery({
    departmentId: deptFilter || undefined,
    status: statusFilter || undefined,
  });
  const { data: departments } = useGetDepartmentsQuery();

  const statusColor: Record<string, 'green' | 'gray' | 'yellow' | 'red'> = {
    ACTIVE: 'green',
    ON_LEAVE: 'yellow',
    RESIGNED: 'gray',
    TERMINATED: 'red',
  };

  const columns = [
    { key: 'employeeCode', header: 'Code' },
    { key: 'name', header: 'Name', render: (r: any) => `${r.firstName} ${r.lastName}` },
    { key: 'email', header: 'Email', render: (r: any) => r.email ?? '-' },
    { key: 'department', header: 'Department', render: (r: any) => r.department?.name ?? '-' },
    { key: 'role', header: 'Role', render: (r: any) => r.user?.role ? <Badge label={r.user.role} variant="blue" /> : '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    { key: 'actions', header: '', render: (r: any) => <Link to={`/employees/${r.id}`} className="text-[#1E3A5F] text-xs hover:underline">View</Link> },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Employees</h1>
        {canManageRoles && (
          <Link to="/employees/new">
            <Button size="sm">Add Employee</Button>
          </Link>
        )}
      </div>
      <div className="flex gap-4 mb-4">
        <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm">
          <option value="">All Departments</option>
          {departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm">
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_LEAVE">On Leave</option>
          <option value="RESIGNED">Resigned</option>
          <option value="TERMINATED">Terminated</option>
        </select>
      </div>
      <Table columns={columns} data={employees ?? []} />
    </div>
  );
}

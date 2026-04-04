import { useParams } from 'react-router-dom';
import { useGetEmployeeQuery } from './employeesApi';
import { useAuth } from '@/hooks/useAuth';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const employeeId = id ?? user?.employeeId ?? '';
  const { data: employee, isLoading } = useGetEmployeeQuery(employeeId, { skip: !employeeId });

  if (isLoading) return <Spinner />;
  if (!employee) return <div className="p-4 text-gray-500">Employee not found</div>;

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">
        {employee.firstName} {employee.lastName}
      </h1>
      <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><span className="text-gray-500">Code:</span> <span className="font-medium">{employee.employeeCode}</span></div>
          <div><span className="text-gray-500">Status:</span> <Badge label={employee.status} variant={employee.status === 'ACTIVE' ? 'green' : 'gray'} /></div>
          <div><span className="text-gray-500">Email:</span> <span>{employee.email ?? '-'}</span></div>
          <div><span className="text-gray-500">Phone:</span> <span>{employee.phone ?? '-'}</span></div>
          <div><span className="text-gray-500">Department:</span> <span>{employee.department?.name ?? '-'}</span></div>
          <div><span className="text-gray-500">Joining Date:</span> <span>{new Date(employee.joiningDate).toLocaleDateString('en-IN')}</span></div>
          <div><span className="text-gray-500">PF Number:</span> <span>{employee.pfNumber ?? '-'}</span></div>
          <div><span className="text-gray-500">ESI Number:</span> <span>{employee.esiNumber ?? '-'}</span></div>
          <div><span className="text-gray-500">Bank:</span> <span>{employee.bankName ?? '-'}</span></div>
          <div><span className="text-gray-500">Account No:</span> <span>{employee.bankAccountNo ?? '-'}</span></div>
        </div>
      </div>
    </div>
  );
}

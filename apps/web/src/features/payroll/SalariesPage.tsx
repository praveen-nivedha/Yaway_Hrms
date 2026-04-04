import { useGetSalariesQuery } from './payrollApi';
import Table from '@/components/ui/Table';
import Spinner from '@/components/ui/Spinner';

export default function SalariesPage() {
  const { data: salaries, isLoading } = useGetSalariesQuery();

  const columns = [
    { key: 'employee', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'employeeCode', header: 'Code', render: (r: any) => r.employee?.employeeCode ?? '-' },
    { key: 'basicSalary', header: 'Basic Salary', render: (r: any) => `₹${(r.basicSalary ?? 0).toLocaleString('en-IN')}` },
    { key: 'hra', header: 'HRA', render: (r: any) => `₹${(r.hra ?? 0).toLocaleString('en-IN')}` },
    { key: 'specialAllowance', header: 'Special Allow.', render: (r: any) => `₹${(r.specialAllowance ?? 0).toLocaleString('en-IN')}` },
    { key: 'grossSalary', header: 'Gross', render: (r: any) => `₹${(r.grossSalary ?? 0).toLocaleString('en-IN')}` },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Salaries</h1>
      <Table columns={columns} data={salaries ?? []} />
    </div>
  );
}

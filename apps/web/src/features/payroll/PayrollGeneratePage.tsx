import { useState } from 'react';
import { toast } from 'react-toastify';
import { useGetPayrollsQuery, useGenerateAllPayrollMutation, useApprovePayrollMutation } from './payrollApi';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';

export default function PayrollGeneratePage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const { data: payrolls, isLoading } = useGetPayrollsQuery({ month: monthStr });
  const [generateAll, { isLoading: generating }] = useGenerateAllPayrollMutation();
  const [approvePayroll] = useApprovePayrollMutation();

  const handleGenerate = async () => {
    try {
      const result = await generateAll({ month: monthStr }).unwrap();
      if (result.generated === 0 && result.total > 0) {
        toast.error(`Payroll generation failed for all ${result.total} employees. Make sure salaries are configured.`);
      } else if (result.errors?.length > 0) {
        toast.warning(`Generated ${result.generated}/${result.total}. ${result.errors.length} employee(s) failed — check salary configuration.`);
      } else {
        toast.success(`Payroll generated for ${result.generated} employee(s)`);
      }
    } catch {
      toast.error('Failed to generate payroll');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await approvePayroll(id).unwrap();
      toast.success('Payroll approved');
    } catch {
      toast.error('Failed to approve payroll');
    }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'blue'> = {
    DRAFT: 'yellow', APPROVED: 'green', PAID: 'blue',
  };

  const columns = [
    { key: 'employee', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'basicSalary', header: 'Basic', render: (r: any) => `₹${((r.basicSalary ?? 0) / 100).toLocaleString('en-IN')}` },
    { key: 'grossSalary', header: 'Gross', render: (r: any) => `₹${((r.grossSalary ?? 0) / 100).toLocaleString('en-IN')}` },
    { key: 'netSalary', header: 'Net', render: (r: any) => `₹${((r.netSalary ?? 0) / 100).toLocaleString('en-IN')}` },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    {
      key: 'actions', header: '', render: (r: any) => r.status === 'DRAFT' ? (
        <Button size="sm" onClick={() => handleApprove(r.id)}>Approve</Button>
      ) : null,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Generate Payroll</h1>
        <Button onClick={handleGenerate} disabled={generating}>
          {generating ? 'Generating...' : 'Generate All'}
        </Button>
      </div>

      <div className="flex gap-4 mb-4">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Month</label>
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm">
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2000, i, 1).toLocaleString('en-IN', { month: 'long' })}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Year</label>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm">
            {[2023, 2024, 2025, 2026].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={payrolls ?? []} />}
    </div>
  );
}

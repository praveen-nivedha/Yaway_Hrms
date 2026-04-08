import { useState } from 'react';
import { Link } from 'react-router-dom';
import Badge from '@/components/ui/Badge';
import Spinner from '@/components/ui/Spinner';
import Table from '@/components/ui/Table';
import { useGetEmployeeSeparationsQuery } from './employeesApi';
import type { EmployeeSeparation } from '@/types';

export default function EmployeeSeparationsPage() {
  const [type, setType] = useState<EmployeeSeparation['type'] | ''>('');
  const [settlementStatus, setSettlementStatus] = useState<
    EmployeeSeparation['settlementStatus'] | ''
  >('');
  const { data, isLoading } = useGetEmployeeSeparationsQuery({
    type: type || undefined,
    settlementStatus: settlementStatus || undefined,
  });

  const columns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (row: any) => (
        <div>
          <div className="font-medium text-gray-900">
            {row.employee.firstName} {row.employee.lastName}
          </div>
          <div className="text-xs text-gray-500">
            {row.employee.employeeCode} | {row.employee.department?.name ?? 'No department'}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (row: any) => (
        <Badge label={row.type} variant={row.type === 'TERMINATED' ? 'red' : 'gray'} />
      ),
    },
    {
      key: 'effectiveDate',
      header: 'Effective',
      render: (row: any) => new Date(row.effectiveDate).toLocaleDateString('en-IN'),
    },
    {
      key: 'settlementStatus',
      header: 'Settlement',
      render: (row: any) => (
        <Badge
          label={row.settlementStatus}
          variant={
            row.settlementStatus === 'COMPLETED'
              ? 'green'
              : row.settlementStatus === 'WAIVED'
                ? 'gray'
                : 'yellow'
          }
        />
      ),
    },
    {
      key: 'status',
      header: 'Employee Status',
      render: (row: any) => (
        <Badge
          label={row.employee.status}
          variant={
            row.employee.status === 'ACTIVE'
              ? 'green'
              : row.employee.status === 'TERMINATED'
                ? 'red'
                : 'gray'
          }
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (row: any) => (
        <Link to={`/employees/${row.employee.id}/offboarding`} className="text-xs text-[#1E3A5F] hover:underline">
          Open
        </Link>
      ),
    },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Offboarding Records</h1>
          <p className="mt-1 text-sm text-gray-500">
            Review all resignations, terminations, settlement progress, and reinstatement status.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={type}
          onChange={(event) => setType(event.target.value as EmployeeSeparation['type'] | '')}
          className="rounded-md border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="RESIGNED">Resigned</option>
          <option value="TERMINATED">Terminated</option>
        </select>
        <select
          value={settlementStatus}
          onChange={(event) =>
            setSettlementStatus(
              event.target.value as EmployeeSeparation['settlementStatus'] | '',
            )
          }
          className="rounded-md border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Settlement States</option>
          <option value="PENDING">Pending</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="COMPLETED">Completed</option>
          <option value="WAIVED">Waived</option>
        </select>
      </div>

      <Table columns={columns} data={data ?? []} />
    </div>
  );
}

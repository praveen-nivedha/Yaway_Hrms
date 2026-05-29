import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  useGetMyAdvancesQuery,
  useGetAllAdvancesQuery,
  useRequestAdvanceMutation,
  useApproveAdvanceMutation,
  useRejectAdvanceMutation,
} from './payrollApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

interface Props {
  mode?: 'personal' | 'admin';
}

export default function SalaryAdvancePage({ mode }: Props) {
  const { isAdmin, isSuperAdmin } = useAuth();
  const showAdminView = mode === 'admin' || (mode === undefined && isAdmin);

  const [showForm, setShowForm] = useState(false);
  const [amountRupees, setAmountRupees] = useState('');
  const [reason, setReason] = useState('');
  const [totalMonths, setTotalMonths] = useState(1);

  const { data: myAdvances, isLoading: loadingMine } = useGetMyAdvancesQuery(undefined, { skip: showAdminView });
  const { data: allAdvances, isLoading: loadingAll } = useGetAllAdvancesQuery(undefined, { skip: !showAdminView });
  const [requestAdvance, { isLoading: requesting }] = useRequestAdvanceMutation();
  const [approveAdvance] = useApproveAdvanceMutation();
  const [rejectAdvance] = useRejectAdvanceMutation();

  const now = new Date();
  const nextMonth = now.getMonth() + 2 > 12 ? 1 : now.getMonth() + 2;
  const nextYear = now.getMonth() + 2 > 12 ? now.getFullYear() + 1 : now.getFullYear();

  const handleRequest = async () => {
    const amountPaise = Math.round(Number(amountRupees) * 100);
    if (amountPaise < 100) { toast.error('Minimum advance is ₹1'); return; }
    try {
      await requestAdvance({
        amount: amountPaise,
        reason,
        totalMonths,
        deductFromMonth: nextMonth,
        deductFromYear: nextYear,
      }).unwrap();
      toast.success('Advance requested successfully');
      setShowForm(false);
      setAmountRupees('');
      setReason('');
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Request failed');
    }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red' | 'blue'> = {
    PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red', REPAID: 'blue',
  };

  const myColumns = [
    { key: 'amount', header: 'Amount', render: (r: any) => `₹${(r.amount / 100).toLocaleString('en-IN')}` },
    { key: 'reason', header: 'Reason', render: (r: any) => r.reason ?? '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    { key: 'spread', header: 'Spread', render: (r: any) => `${r.deductedMonths}/${r.totalMonths} months` },
    { key: 'createdAt', header: 'Requested', render: (r: any) => new Date(r.createdAt).toLocaleDateString('en-IN') },
  ];

  const adminColumns = [
    { key: 'employee', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName} (${r.employee.employeeCode})` : '-' },
    { key: 'amount', header: 'Amount', render: (r: any) => `₹${(r.amount / 100).toLocaleString('en-IN')}` },
    { key: 'reason', header: 'Reason', render: (r: any) => r.reason ?? '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    { key: 'spread', header: 'Spread', render: (r: any) => `${r.deductedMonths}/${r.totalMonths} months` },
    {
      key: 'actions', header: '', render: (r: any) => r.status === 'PENDING' ? (
        <div className="flex gap-2">
          {isSuperAdmin && (
            <Button size="sm" onClick={async () => { try { await approveAdvance(r.id).unwrap(); toast.success('Approved'); } catch { toast.error('Failed'); } }}>Approve</Button>
          )}
          <Button size="sm" variant="danger" onClick={async () => { try { await rejectAdvance(r.id).unwrap(); toast.success('Rejected'); } catch { toast.error('Failed'); } }}>Reject</Button>
        </div>
      ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Salary Advance</h1>
        {!showAdminView && (
          <Button size="sm" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Cancel' : '+ Request Advance'}
          </Button>
        )}
      </div>

      {!showAdminView && showForm && (
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">New Advance Request</h2>
          <div className="grid grid-cols-2 gap-4 max-w-lg">
            <Input label="Amount (₹)" type="number" value={amountRupees} onChange={(e) => setAmountRupees(e.target.value)} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Repay Over (months)</label>
              <input type="number" min={1} max={12} value={totalMonths}
                onChange={(e) => setTotalMonths(Math.max(1, Number(e.target.value)))}
                className="border border-gray-300 rounded-md px-3 py-2 text-sm w-full" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
              <textarea value={reason} onChange={(e) => setReason(e.target.value)}
                rows={2} className="border border-gray-300 rounded-md px-3 py-2 text-sm w-full" />
            </div>
            <div className="col-span-2">
              <p className="text-xs text-gray-400 mb-2">
                Monthly deduction: ₹{totalMonths > 0 ? Math.round(Number(amountRupees) / totalMonths).toLocaleString('en-IN') : 0} starting {nextMonth}/{nextYear}
              </p>
              <Button onClick={handleRequest} disabled={requesting}>
                {requesting ? 'Requesting...' : 'Submit Request'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showAdminView ? (
        <section>
          <h2 className="text-base font-semibold text-gray-700 mb-3">All Advance Requests</h2>
          {loadingAll ? <Spinner /> : <Table columns={adminColumns} data={allAdvances ?? []} />}
        </section>
      ) : (
        <section>
          <h2 className="text-base font-semibold text-gray-700 mb-3">My Advances</h2>
          {loadingMine ? <Spinner /> : <Table columns={myColumns} data={myAdvances ?? []} />}
        </section>
      )}
    </div>
  );
}

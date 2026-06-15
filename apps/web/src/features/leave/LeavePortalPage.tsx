import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import {
  useGetLeaveRequestsQuery,
  useGetLeaveTypesQuery,
  useGetLeaveBalancesQuery,
  useCreateLeaveRequestMutation,
  useEncashLeaveMutation,
} from './leaveApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import Modal from '@/components/ui/Modal';

const schema = z.object({
  leaveTypeId: z.string().min(1, 'Leave type required'),
  startDate: z.string().min(1, 'Start date required'),
  endDate: z.string().min(1, 'End date required'),
  reason: z.string().min(3, 'Reason required'),
});

type LeaveForm = z.infer<typeof schema>;

export default function LeavePortalPage() {
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [encashModal, setEncashModal] = useState<{ open: boolean; balance: any }>({ open: false, balance: null });
  const [encashDays, setEncashDays] = useState(1);
  const { data: types } = useGetLeaveTypesQuery();
  const { data: balances, isLoading: loadingBalances } = useGetLeaveBalancesQuery({}, { pollingInterval: 30000 });
  const { data: requests, isLoading: loadingRequests } = useGetLeaveRequestsQuery(
    { employeeId: user?.employeeId || undefined },
    { pollingInterval: 30000 },
  );
  const [createLeave, { isLoading: submitting }] = useCreateLeaveRequestMutation();
  const [encashLeave, { isLoading: encashing }] = useEncashLeaveMutation();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<LeaveForm>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: LeaveForm) => {
    try {
      await createLeave(data).unwrap();
      toast.success('Leave request submitted');
      reset();
      setShowForm(false);
    } catch {
      toast.error('Failed to submit leave request');
    }
  };

  const handleEncash = async () => {
    try {
      const result = await encashLeave({
        leaveTypeId: encashModal.balance.leaveTypeId,
        days: encashDays,
      }).unwrap();
      toast.success(`Encashed ${result.encashedDays} days — ₹${result.amountRupees.toLocaleString('en-IN')}`);
      setEncashModal({ open: false, balance: null });
      setEncashDays(1);
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Encashment failed');
    }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red'> = {
    PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red',
  };

  const columns = [
    { key: 'leaveType', header: 'Type', render: (r: any) => r.leaveType?.name ?? r.leaveTypeId },
    { key: 'startDate', header: 'From', render: (r: any) => new Date(r.startDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) },
    { key: 'endDate', header: 'To', render: (r: any) => new Date(r.endDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) },
    { key: 'totalDays', header: 'Days' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
  ];

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">My Leave</h1>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Apply Leave'}
        </Button>
      </div>

      {loadingBalances ? <Spinner /> : (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {(balances ?? []).map((b: any) => (
            <div key={b.leaveTypeId} className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-xs text-gray-500 mb-1">{b.leaveType?.name ?? b.leaveTypeId}</p>
              <p className="text-2xl font-bold" style={{ color: '#1E3A5F' }}>{b.remaining ?? 0}</p>
              <p className="text-xs text-gray-400">{b.used ?? 0} used of {b.allocated ?? 0}</p>
              {(b.leaveType?.encashmentRate ?? 0) > 0 && (b.remaining ?? 0) > 0 && (
                <button
                  className="text-xs underline ml-0 mt-1 block"
                  style={{ color: '#1E3A5F' }}
                  onClick={() => { setEncashModal({ open: true, balance: b }); setEncashDays(1); }}
                >
                  Encash
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h2 className="text-base font-semibold text-gray-800 mb-4">Apply for Leave</h2>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Leave Type</label>
              <select {...register('leaveTypeId')}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="">Select type...</option>
                {types?.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {errors.leaveTypeId && <p className="text-red-500 text-xs mt-1">{errors.leaveTypeId.message}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                <input type="date" {...register('startDate')}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
                {errors.startDate && <p className="text-red-500 text-xs mt-1">{errors.startDate.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                <input type="date" {...register('endDate')}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
                {errors.endDate && <p className="text-red-500 text-xs mt-1">{errors.endDate.message}</p>}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
              <textarea {...register('reason')} rows={3}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
              {errors.reason && <p className="text-red-500 text-xs mt-1">{errors.reason.message}</p>}
            </div>
            <Button type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Request'}</Button>
          </form>
        </div>
      )}

      <h2 className="text-base font-semibold text-gray-700 mb-3">My Requests</h2>
      {loadingRequests ? <Spinner /> : <Table columns={columns} data={requests ?? []} />}

      <Modal
        open={encashModal.open}
        onClose={() => setEncashModal({ open: false, balance: null })}
        title="Encash Leave Days"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEncashModal({ open: false, balance: null })}>Cancel</Button>
            <Button onClick={handleEncash} disabled={encashing}>
              {encashing ? 'Processing...' : 'Confirm Encashment'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Available: <strong>{encashModal.balance?.remaining}</strong> days ·
            ₹{encashModal.balance?.leaveType?.encashmentRate
              ? (encashModal.balance.leaveType.encashmentRate / 100).toFixed(0)
              : 0}/day
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Days to Encash</label>
            <input
              type="number"
              min={1}
              max={encashModal.balance?.remaining ?? 1}
              value={encashDays}
              onChange={(e) => setEncashDays(Math.max(1, Number(e.target.value)))}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm w-32"
            />
          </div>
          <p className="text-sm font-medium" style={{ color: '#1E3A5F' }}>
            You will receive: ₹{encashModal.balance?.leaveType?.encashmentRate
              ? ((encashModal.balance.leaveType.encashmentRate * encashDays) / 100).toLocaleString('en-IN')
              : 0}
          </p>
        </div>
      </Modal>
    </div>
  );
}

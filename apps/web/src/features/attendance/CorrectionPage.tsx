import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useSubmitCorrectionMutation, useGetCorrectionsQuery, useReviewCorrectionMutation } from './attendanceApi';
import { useAuth } from '@/hooks/useAuth';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import Spinner from '@/components/ui/Spinner';

interface Props {
  mode?: 'personal' | 'admin';
}

export default function CorrectionPage({ mode }: Props) {
  const { canReviewCorrections } = useAuth();
  const showAdminView = mode === 'admin' || (mode === undefined && canReviewCorrections);
  return showAdminView ? <AdminCorrectionView /> : <EmployeeCorrectionView />;
}

function EmployeeCorrectionView() {
  const [submitCorrection, { isLoading }] = useSubmitCorrectionMutation();
  const [searchParams] = useSearchParams();
  const prefillDate = searchParams.get('date') ?? '';
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    defaultValues: { date: prefillDate, requestedCheckIn: '', requestedCheckOut: '', reason: '' },
  });

  const onSubmit = async (data: any) => {
    const payload: any = { date: data.date, reason: data.reason };
    if (data.requestedCheckIn) payload.requestedCheckIn = data.requestedCheckIn;
    if (data.requestedCheckOut) payload.requestedCheckOut = data.requestedCheckOut;
    try {
      await submitCorrection(payload).unwrap();
      toast.success('Correction request submitted');
      reset();
    } catch {
      toast.error('Failed to submit correction');
    }
  };

  return (
    <div className="max-w-lg">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Request Attendance Correction</h1>
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Date" type="date" error={errors.date ? 'Date is required' : undefined} {...register('date', { required: true })} />
          <Input label="Requested Check-In (optional)" type="time" {...register('requestedCheckIn')} />
          <Input label="Requested Check-Out (optional)" type="time" {...register('requestedCheckOut')} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reason *</label>
            <textarea
              {...register('reason', { required: true })}
              rows={3}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              placeholder="Explain why you need this correction..."
            />
            {errors.reason && <p className="text-xs text-red-500 mt-1">Reason is required</p>}
          </div>
          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? 'Submitting...' : 'Submit Request'}
          </Button>
        </form>
      </div>
    </div>
  );
}

function AdminCorrectionView() {
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const { data: corrections, isLoading } = useGetCorrectionsQuery({ status: statusFilter });
  const [reviewCorrection] = useReviewCorrectionMutation();

  const handleReview = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await reviewCorrection({ id, status }).unwrap();
      toast.success(`Correction ${status.toLowerCase()}`);
    } catch {
      toast.error('Failed to update correction');
    }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red'> = {
    PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red',
  };

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Attendance Corrections</h1>
        <div className="flex gap-2">
          {(['PENDING', 'APPROVED', 'REJECTED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                statusFilter === s ? 'bg-slate-800 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {(corrections ?? []).length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-8">No corrections found</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-4 py-3 font-medium text-gray-600">Employee</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Check-In</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Check-Out</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Reason</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(corrections ?? []).map((c: any) => (
                <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="px-4 py-3">{c.employee ? `${c.employee.firstName} ${c.employee.lastName}` : '—'}</td>
                  <td className="px-4 py-3">{new Date(c.date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                  <td className="px-4 py-3">{c.requestedCheckIn ? new Date(c.requestedCheckIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—'}</td>
                  <td className="px-4 py-3">{c.requestedCheckOut ? new Date(c.requestedCheckOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—'}</td>
                  <td className="px-4 py-3 max-w-xs truncate">{c.reason}</td>
                  <td className="px-4 py-3"><Badge label={c.status} variant={statusColor[c.status] ?? 'gray'} /></td>
                  <td className="px-4 py-3">
                    {c.status === 'PENDING' && (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleReview(c.id, 'APPROVED')}>Approve</Button>
                        <Button size="sm" variant="ghost" onClick={() => handleReview(c.id, 'REJECTED')} className="text-red-600">Reject</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

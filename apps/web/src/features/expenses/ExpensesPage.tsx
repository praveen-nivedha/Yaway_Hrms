import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetExpensesQuery,
  useCreateExpenseMutation,
  useApproveExpenseMutation,
  useRejectExpenseMutation,
} from './expensesApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

export default function ExpensesPage() {
  const { isAdmin } = useAuth();
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const { data: expenses, isLoading } = useGetExpensesQuery({ status: statusFilter || undefined });
  const [createExpense, { isLoading: submitting }] = useCreateExpenseMutation();
  const [approveExpense] = useApproveExpenseMutation();
  const [rejectExpense] = useRejectExpenseMutation();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { category: '', amount: 0, description: '', date: '' },
  });

  const onSubmit = async (data: any) => {
    try {
      await createExpense(data).unwrap();
      toast.success('Expense submitted');
      reset();
      setShowForm(false);
    } catch {
      toast.error('Failed to submit expense');
    }
  };

  const handleApprove = async (id: string) => {
    try { await approveExpense(id).unwrap(); toast.success('Expense approved'); } catch { toast.error('Failed'); }
  };

  const handleReject = async (id: string) => {
    try { await rejectExpense(id).unwrap(); toast.success('Expense rejected'); } catch { toast.error('Failed'); }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red'> = {
    PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red',
  };

  const columns = [
    { key: 'category', header: 'Category' },
    { key: 'amount', header: 'Amount', render: (r: any) => `₹${(r.amount ?? 0).toLocaleString('en-IN')}` },
    { key: 'date', header: 'Date', render: (r: any) => r.date ? new Date(r.date).toLocaleDateString('en-IN') : '-' },
    { key: 'description', header: 'Description' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    {
      key: 'actions', header: '', render: (r: any) => isAdmin && r.status === 'PENDING' ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => handleApprove(r.id)}>Approve</Button>
          <Button size="sm" variant="danger" onClick={() => handleReject(r.id)}>Reject</Button>
        </div>
      ) : null,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Expenses</h1>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Submit Expense'}
        </Button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-4">
            <Input label="Category" {...register('category')} />
            <Input label="Amount (₹)" type="number" {...register('amount', { valueAsNumber: true })} />
            <Input label="Date" type="date" {...register('date')} />
            <Input label="Description" {...register('description')} />
            <div className="col-span-2">
              <Button type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit'}</Button>
            </div>
          </form>
        </div>
      )}

      <div className="mb-4">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm">
          <option value="">All Status</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={expenses ?? []} />}
    </div>
  );
}

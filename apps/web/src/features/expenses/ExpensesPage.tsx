import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetExpensesQuery,
  useCreateExpenseMutation,
  useDeleteExpenseMutation,
  useApproveExpenseMutation,
  useRejectExpenseMutation,
  useReimburseExpenseMutation,
} from './expensesApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

export default function ExpensesPage() {
  const { canApproveExpenses, canManagePayroll } = useAuth();
  const accessToken = useSelector((state: any) => state.auth?.accessToken);
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const { data: expenses, isLoading } = useGetExpensesQuery({ status: statusFilter || undefined });
  const [createExpense, { isLoading: submitting }] = useCreateExpenseMutation();
  const [deleteExpense] = useDeleteExpenseMutation();
  const [approveExpense] = useApproveExpenseMutation();
  const [rejectExpense] = useRejectExpenseMutation();
  const [reimburseExpense] = useReimburseExpenseMutation();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { category: 'OTHER', amount: 0, description: '', date: '' },
  });

  const onSubmit = async (data: any) => {
    try {
      const payload = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== undefined));
      payload.amount = Math.round(Number(payload.amount) * 100); // convert rupees to paise
      await createExpense(payload).unwrap();
      toast.success('Expense submitted');
      reset();
      setShowForm(false);
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to submit expense'));
    }
  };

  const handleApprove = async (id: string) => {
    try { await approveExpense(id).unwrap(); toast.success('Expense approved'); } catch { toast.error('Failed'); }
  };

  const handleReject = async (id: string) => {
    try { await rejectExpense(id).unwrap(); toast.success('Expense rejected'); } catch { toast.error('Failed'); }
  };

  const handleReimburse = async (id: string) => {
    try { await reimburseExpense(id).unwrap(); toast.success('Expense reimbursed'); } catch { toast.error('Failed'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this expense?')) return;
    try { await deleteExpense(id).unwrap(); toast.success('Expense deleted'); } catch { toast.error('Failed to delete'); }
  };

  const handleExport = async () => {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    const res = await fetch(`/api/expenses/export/csv${params}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
    if (!res.ok) { toast.error('Export failed'); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `expenses-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red' | 'blue'> = {
    PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red', REIMBURSED: 'blue',
  };

  const columns = [
    { key: 'category', header: 'Category' },
    { key: 'amount', header: 'Amount', render: (r: any) => `₹${((r.amount ?? 0) / 100).toLocaleString('en-IN')}` },
    { key: 'date', header: 'Date', render: (r: any) => r.date ? new Date(r.date).toLocaleDateString('en-IN') : '-' },
    { key: 'description', header: 'Description' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    {
      key: 'actions', header: '', render: (r: any) => (
        <div className="flex gap-2">
          {r.status === 'PENDING' && canApproveExpenses && (
            <>
              <Button size="sm" onClick={() => handleApprove(r.id)}>Approve</Button>
              <Button size="sm" variant="danger" onClick={() => handleReject(r.id)}>Reject</Button>
            </>
          )}
          {r.status === 'APPROVED' && canManagePayroll && (
            <Button size="sm" variant="secondary" onClick={() => handleReimburse(r.id)}>Reimburse</Button>
          )}
          {r.status === 'PENDING' && (
            <Button size="sm" variant="danger" onClick={() => handleDelete(r.id)}>Delete</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Expenses</h1>
        <div className="flex gap-2">
          {canApproveExpenses && (
            <Button size="sm" variant="secondary" onClick={handleExport}>Export CSV</Button>
          )}
          <Button size="sm" onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Cancel' : '+ Submit Expense'}
          </Button>
        </div>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <select {...register('category')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="TRAVEL">Travel</option>
                <option value="FOOD">Food</option>
                <option value="ACCOMMODATION">Accommodation</option>
                <option value="OFFICE_SUPPLIES">Office Supplies</option>
                <option value="MEDICAL">Medical</option>
                <option value="TRAINING">Training</option>
                <option value="SHOPPING">Shopping</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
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
          <option value="REIMBURSED">Reimbursed</option>
        </select>
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={expenses ?? []} />}
    </div>
  );
}

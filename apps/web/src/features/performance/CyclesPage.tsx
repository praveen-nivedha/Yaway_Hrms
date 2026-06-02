import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useGetCyclesQuery, useCreateCycleMutation } from './performanceApi';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

export default function CyclesPage() {
  const [createModal, setCreateModal] = useState(false);
  const { data: cycles, isLoading } = useGetCyclesQuery();
  const [createCycle, { isLoading: creating }] = useCreateCycleMutation();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { name: '', startDate: '', endDate: '', reviewType: 'MANAGER' },
  });

  const onSubmit = async (data: any) => {
    try {
      await createCycle(data).unwrap();
      toast.success('Review cycle created');
      setCreateModal(false);
      reset();
    } catch {
      toast.error('Failed to create cycle');
    }
  };

  const statusColor: Record<string, 'blue' | 'green' | 'gray'> = {
    ACTIVE: 'green', COMPLETED: 'gray', DRAFT: 'blue',
  };

  const columns = [
    { key: 'name', header: 'Cycle Name' },
    { key: 'startDate', header: 'Start', render: (r: any) => r.startDate ? new Date(r.startDate).toLocaleDateString('en-IN') : '-' },
    { key: 'endDate', header: 'End', render: (r: any) => r.endDate ? new Date(r.endDate).toLocaleDateString('en-IN') : '-' },
    { key: 'reviewType', header: 'Type', render: (r: any) => r.reviewType?.replace(/_/g, ' ') ?? '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status ?? 'DRAFT'} variant={statusColor[r.status ?? 'DRAFT']} /> },
    { key: 'actions', header: '', render: (r: any) => <Link to={`/performance/${r.id}/reviews`} className="text-[#1E3A5F] text-xs hover:underline">View Reviews</Link> },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Performance Review Cycles</h1>
        <Button size="sm" onClick={() => setCreateModal(true)}>+ New Cycle</Button>
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={cycles ?? []} />}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Review Cycle"
        footer={<>
          <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={creating}>Create</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Cycle Name" {...register('name')} />
          <Input label="Start Date" type="date" {...register('startDate')} />
          <Input label="End Date" type="date" {...register('endDate')} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Review Type</label>
            <select
              {...register('reviewType')}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              defaultValue="MANAGER"
            >
              <option value="MANAGER">Manager Review (default)</option>
              <option value="SELF">Self Assessment</option>
              <option value="PEER">Peer Review</option>
              <option value="THREE_SIXTY">360° (Manager + Self + Peer)</option>
            </select>
            <p className="mt-1 text-xs text-gray-400">
              360° creates manager, self-assessment, and peer reviews for each employee.
            </p>
          </div>
        </form>
      </Modal>
    </div>
  );
}

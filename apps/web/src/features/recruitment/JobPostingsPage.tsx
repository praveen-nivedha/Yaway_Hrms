import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useGetPostingsQuery, useCreatePostingMutation } from './recruitmentApi';
import { useGetDepartmentsQuery } from '@/features/departments/departmentsApi';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';

export default function JobPostingsPage() {
  const [createModal, setCreateModal] = useState(false);
  const { data: postings, isLoading } = useGetPostingsQuery();
  const [createPosting, { isLoading: creating }] = useCreatePostingMutation();
  const { data: departments } = useGetDepartmentsQuery();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { title: '', departmentId: '', description: '', requirements: '', salaryMin: undefined, salaryMax: undefined, closingDate: '' },
  });

  const onSubmit = async (data: any) => {
    try {
      const payload = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== undefined && !Number.isNaN(v)));
      if (payload.salaryMin) payload.salaryMin = Math.round(Number(payload.salaryMin) * 100);
      if (payload.salaryMax) payload.salaryMax = Math.round(Number(payload.salaryMax) * 100);
      await createPosting(payload).unwrap();
      toast.success('Job posting created');
      setCreateModal(false);
      reset();
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to create posting'));
    }
  };

  const statusColor: Record<string, 'green' | 'gray' | 'red'> = {
    OPEN: 'green', CLOSED: 'gray', ON_HOLD: 'red',
  };

  const columns = [
    { key: 'title', header: 'Title' },
    { key: 'department', header: 'Department', render: (r: any) => r.department?.name ?? '-' },
    { key: 'salaryMin', header: 'Salary Range', render: (r: any) => r.salaryMin ? `₹${(r.salaryMin / 100).toLocaleString('en-IN')} – ₹${r.salaryMax ? (r.salaryMax / 100).toLocaleString('en-IN') : '?'}` : '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status ?? 'OPEN'} variant={statusColor[r.status ?? 'OPEN']} /> },
    { key: 'actions', header: '', render: (r: any) => <Link to={`/recruitment/${r.id}/applications`} className="text-[#1E3A5F] text-xs hover:underline">View Applications</Link> },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Recruitment</h1>
        <Button size="sm" onClick={() => setCreateModal(true)}>+ Post Job</Button>
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={postings ?? []} />}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Job Posting"
        footer={<>
          <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={creating}>Create</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Job Title" {...register('title')} />
          <Select label="Department" {...register('departmentId')}>
            <option value="">Select department...</option>
            {departments?.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea {...register('description')} rows={2}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Requirements</label>
            <textarea {...register('requirements')} rows={2}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Min Salary (₹)" type="number" {...register('salaryMin', { valueAsNumber: true })} />
            <Input label="Max Salary (₹)" type="number" {...register('salaryMax', { valueAsNumber: true })} />
          </div>
          <Input label="Closing Date" type="date" {...register('closingDate')} />
        </form>
      </Modal>
    </div>
  );
}

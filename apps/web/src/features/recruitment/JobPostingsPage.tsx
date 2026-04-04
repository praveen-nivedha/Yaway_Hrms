import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useGetPostingsQuery, useCreatePostingMutation } from './recruitmentApi';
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

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { title: '', department: '', location: '', type: 'FULL_TIME', description: '' },
  });

  const onSubmit = async (data: any) => {
    try {
      await createPosting(data).unwrap();
      toast.success('Job posting created');
      setCreateModal(false);
      reset();
    } catch {
      toast.error('Failed to create posting');
    }
  };

  const statusColor: Record<string, 'green' | 'gray' | 'red'> = {
    OPEN: 'green', CLOSED: 'gray', ON_HOLD: 'red',
  };

  const columns = [
    { key: 'title', header: 'Title' },
    { key: 'department', header: 'Department' },
    { key: 'location', header: 'Location' },
    { key: 'type', header: 'Type' },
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
          <Input label="Department" {...register('department')} />
          <Input label="Location" {...register('location')} />
          <Select label="Type" {...register('type')}>
            <option value="FULL_TIME">Full Time</option>
            <option value="PART_TIME">Part Time</option>
            <option value="CONTRACT">Contract</option>
            <option value="INTERNSHIP">Internship</option>
          </Select>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea {...register('description')} rows={3}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
        </form>
      </Modal>
    </div>
  );
}

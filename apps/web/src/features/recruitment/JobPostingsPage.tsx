import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetPostingsQuery,
  useCreatePostingMutation,
  useUpdatePostingMutation,
  useClosePostingMutation,
} from './recruitmentApi';
import { useGetDepartmentsQuery } from '@/features/departments/departmentsApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';

export default function JobPostingsPage() {
  const { isHrAdmin } = useAuth();
  const [createModal, setCreateModal] = useState(false);
  const [editPosting, setEditPosting] = useState<any>(null);
  const { data: postings, isLoading } = useGetPostingsQuery();
  const [createPosting, { isLoading: creating }] = useCreatePostingMutation();
  const [updatePosting, { isLoading: updating }] = useUpdatePostingMutation();
  const [closePosting] = useClosePostingMutation();
  const { data: departments } = useGetDepartmentsQuery();

  const createForm = useForm({
    defaultValues: { title: '', departmentId: '', description: '', requirements: '', salaryMin: undefined, salaryMax: undefined, closingDate: '' },
  });

  const editForm = useForm();

  const sanitize = (data: any) => {
    const payload = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== undefined && !Number.isNaN(v)));
    if (payload.salaryMin) payload.salaryMin = Math.round(Number(payload.salaryMin) * 100);
    if (payload.salaryMax) payload.salaryMax = Math.round(Number(payload.salaryMax) * 100);
    return payload;
  };

  const onSubmit = async (data: any) => {
    try {
      await createPosting(sanitize(data)).unwrap();
      toast.success('Job posting created');
      setCreateModal(false);
      createForm.reset();
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to create posting'));
    }
  };

  const openEdit = (posting: any) => {
    setEditPosting(posting);
    editForm.reset({
      title: posting.title,
      departmentId: posting.departmentId ?? '',
      description: posting.description ?? '',
      requirements: posting.requirements ?? '',
      salaryMin: posting.salaryMin ? posting.salaryMin / 100 : '',
      salaryMax: posting.salaryMax ? posting.salaryMax / 100 : '',
      closingDate: posting.closingDate ? posting.closingDate.slice(0, 10) : '',
    });
  };

  const onEdit = async (data: any) => {
    if (!editPosting) return;
    try {
      await updatePosting({ id: editPosting.id, data: sanitize(data) }).unwrap();
      toast.success('Posting updated');
      setEditPosting(null);
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to update posting'));
    }
  };

  const handleClose = async (id: string, title: string) => {
    if (!confirm(`Close posting "${title}"?`)) return;
    try {
      await closePosting(id).unwrap();
      toast.success('Posting closed');
    } catch {
      toast.error('Failed to close posting');
    }
  };

  const statusColor: Record<string, 'green' | 'gray' | 'red'> = {
    OPEN: 'green', CLOSED: 'gray', ON_HOLD: 'red',
  };

  const columns = [
    { key: 'title', header: 'Title' },
    { key: 'department', header: 'Department', render: (r: any) => r.department?.name ?? '-' },
    { key: 'salaryMin', header: 'Salary Range', render: (r: any) => r.salaryMin ? `₹${(r.salaryMin / 100).toLocaleString('en-IN')} – ₹${r.salaryMax ? (r.salaryMax / 100).toLocaleString('en-IN') : '?'}` : '-' },
    { key: 'closingDate', header: 'Closing Date', render: (r: any) => r.closingDate ? new Date(r.closingDate).toLocaleDateString('en-IN') : '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status ?? 'OPEN'} variant={statusColor[r.status ?? 'OPEN']} /> },
    {
      key: 'actions', header: '', render: (r: any) => (
        <div className="flex gap-2">
          <Link to={`/recruitment/${r.id}/applications`} className="text-[#1E3A5F] text-xs hover:underline">Applications</Link>
          {isHrAdmin && r.status !== 'CLOSED' && (
            <>
              <button onClick={() => openEdit(r)} className="text-xs text-gray-500 hover:text-gray-700">Edit</button>
              <button onClick={() => handleClose(r.id, r.title)} className="text-xs text-red-500 hover:text-red-700">Close</button>
            </>
          )}
        </div>
      ),
    },
  ];

  const PostingForm = ({ form }: { form: any }) => (
    <form className="space-y-3">
      <Input label="Job Title" {...form.register('title')} />
      <Select label="Department" {...form.register('departmentId')}>
        <option value="">Select department...</option>
        {departments?.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </Select>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
        <textarea {...form.register('description')} rows={2}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Requirements</label>
        <textarea {...form.register('requirements')} rows={2}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input label="Min Salary (₹)" type="number" {...form.register('salaryMin', { valueAsNumber: true })} />
        <Input label="Max Salary (₹)" type="number" {...form.register('salaryMax', { valueAsNumber: true })} />
      </div>
      <Input label="Closing Date" type="date" {...form.register('closingDate')} />
    </form>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Recruitment</h1>
        {isHrAdmin && <Button size="sm" onClick={() => setCreateModal(true)}>+ Post Job</Button>}
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={postings ?? []} />}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Job Posting"
        footer={<>
          <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
          <Button onClick={createForm.handleSubmit(onSubmit)} disabled={creating}>Create</Button>
        </>}>
        <PostingForm form={createForm} />
      </Modal>

      <Modal open={!!editPosting} onClose={() => setEditPosting(null)} title="Edit Job Posting"
        footer={<>
          <Button variant="secondary" onClick={() => setEditPosting(null)}>Cancel</Button>
          <Button onClick={editForm.handleSubmit(onEdit)} disabled={updating}>Save Changes</Button>
        </>}>
        <PostingForm form={editForm} />
      </Modal>
    </div>
  );
}

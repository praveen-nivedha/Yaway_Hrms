import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import { useGetDepartmentsQuery, useCreateDepartmentMutation } from './departmentsApi';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';

const schema = z.object({
  name: z.string().min(1, 'Name required'),
  code: z.string().min(1, 'Code required'),
  defaultAttendanceMode: z.enum(['IP_WHITELIST', 'GEO_FENCE', 'KIOSK']),
});

type DeptForm = z.infer<typeof schema>;

export default function DepartmentsPage() {
  const [createModal, setCreateModal] = useState(false);
  const { data: departments, isLoading } = useGetDepartmentsQuery();
  const [createDepartment, { isLoading: creating }] = useCreateDepartmentMutation();

  const { register, handleSubmit, reset, formState: { errors } } = useForm<DeptForm>({
    resolver: zodResolver(schema),
    defaultValues: { defaultAttendanceMode: 'IP_WHITELIST' },
  });

  const onSubmit = async (data: DeptForm) => {
    try {
      await createDepartment(data).unwrap();
      toast.success('Department created');
      setCreateModal(false);
      reset();
    } catch {
      toast.error('Failed to create department');
    }
  };

  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'code', header: 'Code' },
    { key: 'defaultAttendanceMode', header: 'Attendance Mode' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Departments</h1>
        <Button size="sm" onClick={() => setCreateModal(true)}>+ Add Department</Button>
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={departments ?? []} />}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Department"
        footer={<>
          <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={creating}>Create</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Department Name" {...register('name')} error={errors.name?.message} />
          <Input label="Code" {...register('code')} error={errors.code?.message} />
          <Select label="Default Attendance Mode" {...register('defaultAttendanceMode')}>
            <option value="IP_WHITELIST">IP Whitelist</option>
            <option value="GEO_FENCE">Geo Fence</option>
            <option value="KIOSK">Kiosk</option>
          </Select>
        </form>
      </Modal>
    </div>
  );
}

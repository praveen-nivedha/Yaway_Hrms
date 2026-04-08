import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'react-toastify';
import {
  useGetDepartmentsQuery,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeleteDepartmentMutation,
} from './departmentsApi';
import { useGetEmployeesQuery } from '@/features/employees/employeesApi';
import { useAuth } from '@/hooks/useAuth';
import type { Department } from '@/types';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';

const createSchema = z.object({
  name: z.string().min(1, 'Name required'),
  code: z.string().min(1, 'Code required'),
  defaultAttendanceMode: z.enum(['IP_WHITELIST', 'GEO_FENCE', 'KIOSK']),
});

const manageSchema = z.object({
  name: z.string().min(1, 'Name required'),
  defaultAttendanceMode: z.enum(['IP_WHITELIST', 'GEO_FENCE', 'KIOSK']),
  headEmployeeId: z.string().optional(),
});

type CreateForm = z.infer<typeof createSchema>;
type ManageForm = z.infer<typeof manageSchema>;

export default function DepartmentsPage() {
  const { canManageDepartments } = useAuth();
  const [createModal, setCreateModal] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const { data: departments, isLoading } = useGetDepartmentsQuery();
  const { data: employees } = useGetEmployeesQuery({});
  const [createDepartment, { isLoading: creating }] = useCreateDepartmentMutation();
  const [updateDepartment, { isLoading: updating }] = useUpdateDepartmentMutation();
  const [deleteDepartment] = useDeleteDepartmentMutation();

  const createForm = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { defaultAttendanceMode: 'IP_WHITELIST' },
  });

  const manageForm = useForm<ManageForm>({
    resolver: zodResolver(manageSchema),
    defaultValues: { name: '', defaultAttendanceMode: 'IP_WHITELIST', headEmployeeId: '' },
  });

  const employeesById = useMemo(
    () => Object.fromEntries((employees ?? []).map((employee) => [employee.id, employee])),
    [employees],
  );

  const departmentEmployees = useMemo(
    () => (employees ?? []).filter((employee) => employee.departmentId === selectedDepartment?.id),
    [employees, selectedDepartment?.id],
  );

  const openManageModal = (department: Department) => {
    setSelectedDepartment(department);
    manageForm.reset({
      name: department.name,
      defaultAttendanceMode: department.defaultAttendanceMode,
      headEmployeeId: department.headEmployeeId ?? '',
    });
  };

  const onCreate = async (data: CreateForm) => {
    try {
      await createDepartment(data).unwrap();
      toast.success('Department created');
      setCreateModal(false);
      createForm.reset({ name: '', code: '', defaultAttendanceMode: 'IP_WHITELIST' });
    } catch (err: any) {
      const message = err?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : (message ?? 'Failed to create department'));
    }
  };

  const onManage = async (data: ManageForm) => {
    if (!selectedDepartment) return;
    try {
      await updateDepartment({
        id: selectedDepartment.id,
        data: {
          name: data.name,
          defaultAttendanceMode: data.defaultAttendanceMode,
          headEmployeeId: data.headEmployeeId || null,
        },
      }).unwrap();
      toast.success('Department updated');
      setSelectedDepartment(null);
    } catch (err: any) {
      const message = err?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : (message ?? 'Failed to update department'));
    }
  };

  const handleDelete = async (department: Department) => {
    if (!confirm(`Delete department "${department.name}"? This cannot be undone.`)) return;
    try {
      await deleteDepartment(department.id).unwrap();
      toast.success('Department deleted');
    } catch (err: any) {
      const message = err?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : (message ?? 'Failed to delete department'));
    }
  };

  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'code', header: 'Code' },
    { key: 'defaultAttendanceMode', header: 'Attendance Mode' },
    {
      key: 'head',
      header: 'Department Head',
      render: (department: Department) => {
        const head = department.headEmployeeId ? employeesById[department.headEmployeeId] : null;
        return head ? `${head.firstName} ${head.lastName}` : '-';
      },
    },
    {
      key: 'actions',
      header: '',
      render: (department: Department) => canManageDepartments ? (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => openManageModal(department)}>Manage</Button>
          <Button size="sm" variant="danger" onClick={() => handleDelete(department)}>Delete</Button>
        </div>
      ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Departments</h1>
          <p className="mt-1 text-sm text-gray-500">
            Maintain attendance defaults and assign operational department heads.
          </p>
        </div>
        {canManageDepartments && (
          <Button size="sm" onClick={() => setCreateModal(true)}>Add Department</Button>
        )}
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={departments ?? []} />}

      <Modal
        open={createModal}
        onClose={() => setCreateModal(false)}
        title="Create Department"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
            <Button onClick={createForm.handleSubmit(onCreate)} disabled={creating}>
              {creating ? 'Creating...' : 'Create'}
            </Button>
          </>
        )}
      >
        <form className="space-y-3">
          <Input label="Department Name" {...createForm.register('name')} error={createForm.formState.errors.name?.message} />
          <Input label="Code" {...createForm.register('code')} error={createForm.formState.errors.code?.message} />
          <Select label="Default Attendance Mode" {...createForm.register('defaultAttendanceMode')}>
            <option value="IP_WHITELIST">IP Whitelist</option>
            <option value="GEO_FENCE">Geo Fence</option>
            <option value="KIOSK">Kiosk</option>
          </Select>
        </form>
      </Modal>

      <Modal
        open={!!selectedDepartment}
        onClose={() => setSelectedDepartment(null)}
        title={selectedDepartment ? `Manage ${selectedDepartment.name}` : 'Manage Department'}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setSelectedDepartment(null)}>Cancel</Button>
            <Button onClick={manageForm.handleSubmit(onManage)} disabled={updating}>
              {updating ? 'Saving...' : 'Save Changes'}
            </Button>
          </>
        )}
      >
        <form className="space-y-3">
          <Input label="Department Name" {...manageForm.register('name')} error={manageForm.formState.errors.name?.message} />
          <Select label="Default Attendance Mode" {...manageForm.register('defaultAttendanceMode')}>
            <option value="IP_WHITELIST">IP Whitelist</option>
            <option value="GEO_FENCE">Geo Fence</option>
            <option value="KIOSK">Kiosk</option>
          </Select>
          <Select label="Department Head" {...manageForm.register('headEmployeeId')}>
            <option value="">No department head assigned</option>
            {departmentEmployees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.firstName} {employee.lastName} ({employee.employeeCode})
              </option>
            ))}
          </Select>
          <p className="text-xs text-gray-500">
            Assigning an employee as department head promotes their linked account to the `DEPT_HEAD` role if needed.
          </p>
        </form>
      </Modal>
    </div>
  );
}

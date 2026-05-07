import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetShiftTypesQuery,
  useCreateShiftTypeMutation,
  useUpdateShiftTypeMutation,
  useDeleteShiftTypeMutation,
  useGetAssignmentsQuery,
  useCreateAssignmentMutation,
  useDeleteAssignmentMutation,
} from './shiftsApi';
import { useGetEmployeesQuery } from '@/features/employees/employeesApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';

type Tab = 'types' | 'assignments';

export default function ShiftsPage() {
  const { isHrAdmin, isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>('types');
  const [createTypeModal, setCreateTypeModal] = useState(false);
  const [editType, setEditType] = useState<any | null>(null);
  const [createAssignModal, setCreateAssignModal] = useState(false);

  const { data: types, isLoading: loadingTypes } = useGetShiftTypesQuery();
  const { data: assignments, isLoading: loadingAssignments } = useGetAssignmentsQuery();
  const { data: employees } = useGetEmployeesQuery({});
  const [createShiftType, { isLoading: creatingType }] = useCreateShiftTypeMutation();
  const [updateShiftType, { isLoading: updatingType }] = useUpdateShiftTypeMutation();
  const [deleteShiftType] = useDeleteShiftTypeMutation();
  const [createAssignment, { isLoading: creatingAssign }] = useCreateAssignmentMutation();
  const [deleteAssignment] = useDeleteAssignmentMutation();

  const typeForm = useForm({ defaultValues: { name: '', startTime: '', endTime: '', totalHours: 8 } });
  const editTypeForm = useForm({ defaultValues: { name: '', startTime: '', endTime: '', totalHours: 8 } });
  const assignForm = useForm({ defaultValues: { employeeId: '', shiftTypeId: '', effectiveFrom: '' } });

  const timePattern = { value: /^\d{2}:\d{2}$/, message: 'Use HH:MM format (e.g. 09:00)' };

  const onCreateType = async (data: any) => {
    try {
      await createShiftType({ ...data, totalHours: Number(data.totalHours) }).unwrap();
      toast.success('Shift type created');
      setCreateTypeModal(false);
      typeForm.reset();
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to create shift type'));
    }
  };

  const openEditType = (t: any) => {
    editTypeForm.reset({ name: t.name, startTime: t.startTime, endTime: t.endTime, totalHours: t.totalHours });
    setEditType(t);
  };

  const onEditType = async (data: any) => {
    try {
      await updateShiftType({ id: editType.id, data: { ...data, totalHours: Number(data.totalHours) } }).unwrap();
      toast.success('Shift type updated');
      setEditType(null);
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to update shift type'));
    }
  };

  const handleDeleteType = async (id: string, name: string) => {
    if (!confirm(`Delete shift type "${name}"?`)) return;
    try {
      await deleteShiftType(id).unwrap();
      toast.success('Shift type deleted');
    } catch {
      toast.error('Failed to delete shift type');
    }
  };

  const onCreateAssignment = async (data: any) => {
    try {
      await createAssignment(data).unwrap();
      toast.success('Shift assigned');
      setCreateAssignModal(false);
      assignForm.reset();
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to assign shift'));
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!confirm('Remove this shift assignment?')) return;
    try {
      await deleteAssignment(id).unwrap();
      toast.success('Assignment removed');
    } catch {
      toast.error('Failed to remove assignment');
    }
  };

  const typeColumns = [
    { key: 'name', header: 'Name' },
    { key: 'startTime', header: 'Start' },
    { key: 'endTime', header: 'End' },
    { key: 'totalHours', header: 'Total Hours' },
    {
      key: 'actions', header: '', render: (r: any) => isHrAdmin ? (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => openEditType(r)}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => handleDeleteType(r.id, r.name)}>Delete</Button>
        </div>
      ) : null,
    },
  ];

  const assignColumns = [
    { key: 'employee', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'shiftType', header: 'Shift', render: (r: any) => r.shiftType?.name ?? r.shiftTypeId },
    { key: 'effectiveFrom', header: 'From', render: (r: any) => new Date(r.effectiveFrom).toLocaleDateString('en-IN') },
    {
      key: 'actions', header: '', render: (r: any) => isAdmin ? (
        <Button size="sm" variant="danger" onClick={() => handleDeleteAssignment(r.id)}>Remove</Button>
      ) : null,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Shifts</h1>
        {tab === 'types' && isHrAdmin && (
          <Button size="sm" onClick={() => setCreateTypeModal(true)}>+ Shift Type</Button>
        )}
        {tab === 'assignments' && isAdmin && (
          <Button size="sm" onClick={() => setCreateAssignModal(true)}>+ Assign Shift</Button>
        )}
      </div>

      <div className="flex gap-4 mb-6 border-b border-gray-200">
        {(['types', 'assignments'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`pb-3 text-sm font-medium transition-colors capitalize ${tab === t ? 'border-b-2 border-[#1E3A5F] text-[#1E3A5F]' : 'text-gray-500 hover:text-gray-700'}`}>
            {t === 'types' ? 'Shift Types' : 'Assignments'}
          </button>
        ))}
      </div>

      {tab === 'types' && (loadingTypes ? <Spinner /> : <Table columns={typeColumns} data={types ?? []} />)}
      {tab === 'assignments' && (loadingAssignments ? <Spinner /> : <Table columns={assignColumns} data={assignments ?? []} />)}

      <Modal open={createTypeModal} onClose={() => { setCreateTypeModal(false); typeForm.reset(); }} title="Create Shift Type"
        footer={<>
          <Button variant="secondary" onClick={() => { setCreateTypeModal(false); typeForm.reset(); }}>Cancel</Button>
          <Button onClick={typeForm.handleSubmit(onCreateType)} disabled={creatingType}>Create</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Name" {...typeForm.register('name', { required: 'Name is required' })}
            error={typeForm.formState.errors.name?.message} />
          <Input label="Start Time" {...typeForm.register('startTime', { required: 'Required', pattern: timePattern })}
            placeholder="09:00" error={typeForm.formState.errors.startTime?.message} />
          <Input label="End Time" {...typeForm.register('endTime', { required: 'Required', pattern: timePattern })}
            placeholder="18:00" error={typeForm.formState.errors.endTime?.message} />
          <Input label="Total Hours" type="number" {...typeForm.register('totalHours', { required: 'Required', min: { value: 0.5, message: 'Min 0.5' } })}
            error={typeForm.formState.errors.totalHours?.message} />
        </form>
      </Modal>

      <Modal open={!!editType} onClose={() => setEditType(null)} title="Edit Shift Type"
        footer={<>
          <Button variant="secondary" onClick={() => setEditType(null)}>Cancel</Button>
          <Button onClick={editTypeForm.handleSubmit(onEditType)} disabled={updatingType}>Save</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Name" {...editTypeForm.register('name', { required: 'Name is required' })}
            error={editTypeForm.formState.errors.name?.message} />
          <Input label="Start Time" {...editTypeForm.register('startTime', { required: 'Required', pattern: timePattern })}
            placeholder="09:00" error={editTypeForm.formState.errors.startTime?.message} />
          <Input label="End Time" {...editTypeForm.register('endTime', { required: 'Required', pattern: timePattern })}
            placeholder="18:00" error={editTypeForm.formState.errors.endTime?.message} />
          <Input label="Total Hours" type="number" {...editTypeForm.register('totalHours', { required: 'Required', min: { value: 0.5, message: 'Min 0.5' } })}
            error={editTypeForm.formState.errors.totalHours?.message} />
        </form>
      </Modal>

      <Modal open={createAssignModal} onClose={() => { setCreateAssignModal(false); assignForm.reset(); }} title="Assign Shift"
        footer={<>
          <Button variant="secondary" onClick={() => { setCreateAssignModal(false); assignForm.reset(); }}>Cancel</Button>
          <Button onClick={assignForm.handleSubmit(onCreateAssignment)} disabled={creatingAssign}>Assign</Button>
        </>}>
        <form className="space-y-3">
          <Select label="Employee" {...assignForm.register('employeeId', { required: 'Select an employee' })}
            error={assignForm.formState.errors.employeeId?.message}>
            <option value="">Select employee...</option>
            {employees?.map((e) => <option key={e.id} value={e.id}>{e.firstName} {e.lastName}</option>)}
          </Select>
          <Select label="Shift Type" {...assignForm.register('shiftTypeId', { required: 'Select a shift type' })}
            error={assignForm.formState.errors.shiftTypeId?.message}>
            <option value="">Select shift...</option>
            {types?.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          <Input label="Effective From" type="date" {...assignForm.register('effectiveFrom', { required: 'Date is required' })}
            error={assignForm.formState.errors.effectiveFrom?.message} />
        </form>
      </Modal>
    </div>
  );
}

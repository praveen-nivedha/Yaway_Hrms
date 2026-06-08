import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetLeaveRequestsQuery,
  useGetLeaveTypesQuery,
  useCreateLeaveTypeMutation,
  useUpdateLeaveTypeMutation,
  useDeleteLeaveTypeMutation,
  useGetHolidaysQuery,
  useCreateHolidayMutation,
  useDeleteHolidayMutation,
  useGetWorkweekQuery,
  useSetWorkweekMutation,
  useApproveLeaveMutation,
  useRejectLeaveMutation,
  useCarryForwardMutation,
} from './leaveApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

type Tab = 'requests' | 'types' | 'holidays' | 'workweek';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

const DAY_TO_NUM: Record<string, number> = {
  SUNDAY: 0, MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6,
};
const NUM_TO_DAY: Record<number, string> = {
  0: 'SUNDAY', 1: 'MONDAY', 2: 'TUESDAY', 3: 'WEDNESDAY', 4: 'THURSDAY', 5: 'FRIDAY', 6: 'SATURDAY',
};

export default function LeaveAdminPage() {
  const { canApproveLeave, isHrAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>('requests');
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [rejectModal, setRejectModal] = useState<{ open: boolean; id: string }>({ open: false, id: '' });
  const [rejectNote, setRejectNote] = useState('');
  const [viewRequest, setViewRequest] = useState<any>(null);
  const [typeModal, setTypeModal] = useState(false);
  const [editType, setEditType] = useState<any>(null);
  const [holidayModal, setHolidayModal] = useState(false);

  const { data: requests, isLoading: loadingReqs } = useGetLeaveRequestsQuery({ status: statusFilter || undefined });
  const { data: types, isLoading: loadingTypes } = useGetLeaveTypesQuery();
  const { data: holidays, isLoading: loadingHolidays } = useGetHolidaysQuery();
  const { data: workweek, isLoading: loadingWorkweek } = useGetWorkweekQuery();
  const [approveLeave] = useApproveLeaveMutation();
  const [rejectLeave] = useRejectLeaveMutation();
  const [createLeaveType, { isLoading: creatingType }] = useCreateLeaveTypeMutation();
  const [updateLeaveType, { isLoading: updatingType }] = useUpdateLeaveTypeMutation();
  const [deleteLeaveType] = useDeleteLeaveTypeMutation();
  const [createHoliday, { isLoading: creatingHoliday }] = useCreateHolidayMutation();
  const [deleteHoliday] = useDeleteHolidayMutation();
  const [setWorkweek, { isLoading: savingWorkweek }] = useSetWorkweekMutation();
  const [carryForward, { isLoading: carryingForward }] = useCarryForwardMutation();

  const typeForm = useForm({
    defaultValues: { name: '', code: '', maxDaysPerYear: 12, isPaid: true, isEncashable: false },
  });
  const editTypeForm = useForm();
  const holidayForm = useForm({
    defaultValues: { name: '', date: '', isOptional: false },
  });
  const [workdays, setWorkdays] = useState<string[]>(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']);

  useEffect(() => {
    if (Array.isArray(workweek) && workweek.length > 0) {
      const loaded = workweek
        .filter((w: any) => w.isWorkday)
        .map((w: any) => NUM_TO_DAY[w.dayOfWeek])
        .filter(Boolean);
      if (loaded.length > 0) setWorkdays(loaded);
    }
  }, [workweek]);

  const handleApprove = async (id: string) => {
    try { await approveLeave(id).unwrap(); toast.success('Leave approved'); } catch { toast.error('Failed to approve'); }
  };

  const handleReject = async () => {
    try {
      await rejectLeave({ id: rejectModal.id, rejectionNote: rejectNote }).unwrap();
      toast.success('Leave rejected');
      setRejectModal({ open: false, id: '' });
      setRejectNote('');
    } catch { toast.error('Failed to reject'); }
  };

  const onCreateType = async (data: any) => {
    const { isEncashable, ...rest } = data;
    try {
      await createLeaveType({
        ...rest,
        maxDaysPerYear: Number(data.maxDaysPerYear),
        ...(isEncashable && { encashmentRate: 0 }),
      }).unwrap();
      toast.success('Leave type created');
      setTypeModal(false);
      typeForm.reset();
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed'));
    }
  };

  const openEditType = (type: any) => {
    setEditType(type);
    editTypeForm.reset({
      name: type.name,
      code: type.code,
      maxDaysPerYear: type.maxDaysPerYear,
      isPaid: type.isPaid,
      isEncashable: type.encashmentRate != null,
    });
  };

  const onEditType = async (data: any) => {
    if (!editType) return;
    const { isEncashable, ...rest } = data;
    try {
      await updateLeaveType({
        id: editType.id,
        data: {
          ...rest,
          maxDaysPerYear: Number(data.maxDaysPerYear),
          encashmentRate: isEncashable ? 0 : null,
        },
      }).unwrap();
      toast.success('Leave type updated');
      setEditType(null);
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed'));
    }
  };

  const handleDeleteType = async (id: string, name: string) => {
    if (!confirm(`Delete leave type "${name}"?`)) return;
    try { await deleteLeaveType(id).unwrap(); toast.success('Leave type deleted'); } catch { toast.error('Failed to delete'); }
  };

  const onCreateHoliday = async (data: any) => {
    try {
      await createHoliday(data).unwrap();
      toast.success('Holiday added');
      setHolidayModal(false);
      holidayForm.reset();
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed'));
    }
  };

  const handleDeleteHoliday = async (id: string, name: string) => {
    if (!confirm(`Remove holiday "${name}"?`)) return;
    try { await deleteHoliday(id).unwrap(); toast.success('Holiday removed'); } catch { toast.error('Failed'); }
  };

  const handleSaveWorkweek = async () => {
    try {
      const days = DAYS.map((day) => ({ dayOfWeek: DAY_TO_NUM[day], isWorkday: workdays.includes(day) }));
      await setWorkweek({ days }).unwrap();
      toast.success('Workweek policy saved');
    } catch { toast.error('Failed to save workweek'); }
  };

  const handleCarryForward = async () => {
    const year = new Date().getFullYear();
    if (!confirm(`Run carry-forward for year ${year}?`)) return;
    try {
      await carryForward({ year }).unwrap();
      toast.success('Carry-forward complete');
    } catch { toast.error('Failed'); }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red'> = {
    PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red',
  };

  const requestColumns = [
    { key: 'employeeId', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'leaveType', header: 'Type', render: (r: any) => r.leaveType?.name ?? r.leaveTypeId },
    { key: 'startDate', header: 'From', render: (r: any) => new Date(r.startDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) },
    { key: 'endDate', header: 'To', render: (r: any) => new Date(r.endDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) },
    { key: 'totalDays', header: 'Days' },
    { key: 'reason', header: 'Reason', render: (r: any) => <span className="block max-w-[180px] truncate text-gray-600">{r.reason ?? '—'}</span> },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    {
      key: 'actions', header: '', render: (r: any) => (
        <div className="flex gap-2 items-center">
          <button onClick={() => setViewRequest(r)} className="text-xs text-[#1E3A5F] hover:underline">View</button>
          {r.status === 'PENDING' && canApproveLeave && (
            <>
              <Button size="sm" onClick={() => handleApprove(r.id)}>Approve</Button>
              <Button size="sm" variant="danger" onClick={() => setRejectModal({ open: true, id: r.id })}>Reject</Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const typeColumns = [
    { key: 'name', header: 'Name' },
    { key: 'code', header: 'Code' },
    { key: 'maxDaysPerYear', header: 'Days/Year' },
    { key: 'isPaid', header: 'Paid', render: (r: any) => r.isPaid ? 'Yes' : 'No' },
    { key: 'encashmentRate', header: 'Encashable', render: (r: any) => r.encashmentRate != null ? 'Yes' : 'No' },
    {
      key: 'actions', header: '', render: (r: any) => isHrAdmin ? (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => openEditType(r)}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => handleDeleteType(r.id, r.name)}>Delete</Button>
        </div>
      ) : null,
    },
  ];

  const holidayColumns = [
    { key: 'name', header: 'Holiday' },
    { key: 'date', header: 'Date', render: (r: any) => new Date(r.date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) },
    { key: 'isOptional', header: 'Type', render: (r: any) => r.isOptional ? 'Optional' : 'Mandatory' },
    {
      key: 'actions', header: '', render: (r: any) => isHrAdmin ? (
        <Button size="sm" variant="danger" onClick={() => handleDeleteHoliday(r.id, r.name)}>Remove</Button>
      ) : null,
    },
  ];

  const tabs: { key: Tab; label: string }[] = [
    { key: 'requests', label: 'Leave Requests' },
    { key: 'types', label: 'Leave Types' },
    { key: 'holidays', label: 'Holidays' },
    { key: 'workweek', label: 'Workweek' },
  ];

  const LeaveTypeForm = ({ form }: { form: any }) => (
    <form className="space-y-3">
      <Input label="Name" {...form.register('name')} />
      <Input label="Code" placeholder="e.g. CL, SL, EL" {...form.register('code')} />
      <Input label="Days Per Year" type="number" {...form.register('maxDaysPerYear', { valueAsNumber: true })} />
      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register('isPaid')} /> Paid Leave
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register('isEncashable')} /> Encashable
        </label>
      </div>
    </form>
  );

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Leave Management</h1>

      <div className="flex gap-4 mb-6 border-b border-gray-200">
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`pb-3 text-sm font-medium transition-colors ${tab === t.key ? 'border-b-2 border-[#1E3A5F] text-[#1E3A5F]' : 'text-gray-500 hover:text-gray-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Leave Requests */}
      {tab === 'requests' && (
        <>
          <div className="mb-4">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm">
              <option value="">All</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
          {loadingReqs ? <Spinner /> : <Table columns={requestColumns} data={requests ?? []} />}
        </>
      )}

      {/* Leave Types */}
      {tab === 'types' && (
        <>
          {isHrAdmin && (
            <div className="flex justify-between items-center mb-4">
              <p className="text-sm text-gray-500">Define leave categories and their entitlements.</p>
              <Button size="sm" onClick={() => setTypeModal(true)}>+ Add Type</Button>
            </div>
          )}
          {loadingTypes ? <Spinner /> : <Table columns={typeColumns} data={types ?? []} />}
        </>
      )}

      {/* Holidays */}
      {tab === 'holidays' && (
        <>
          {isHrAdmin && (
            <div className="flex justify-between items-center mb-4">
              <p className="text-sm text-gray-500">Public and company holidays for the year.</p>
              <Button size="sm" onClick={() => setHolidayModal(true)}>+ Add Holiday</Button>
            </div>
          )}
          {loadingHolidays ? <Spinner /> : <Table columns={holidayColumns} data={holidays ?? []} />}
        </>
      )}

      {/* Workweek Policy */}
      {tab === 'workweek' && (
        <div className="max-w-lg">
          {loadingWorkweek ? <Spinner /> : (
            <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
              <p className="text-sm text-gray-600">Select which days count as working days for leave calculation.</p>
              <div className="flex flex-wrap gap-3">
                {DAYS.map((day) => (
                  <label key={day} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={workdays.includes(day)}
                      onChange={(e) => setWorkdays(e.target.checked ? [...workdays, day] : workdays.filter((d) => d !== day))}
                      disabled={!isHrAdmin}
                    />
                    {day.slice(0, 3)}
                  </label>
                ))}
              </div>
              {isHrAdmin && (
                <div className="flex gap-3 pt-2">
                  <Button onClick={handleSaveWorkweek} disabled={savingWorkweek}>
                    {savingWorkweek ? 'Saving...' : 'Save Workweek'}
                  </Button>
                  <Button variant="secondary" onClick={handleCarryForward} disabled={carryingForward}>
                    {carryingForward ? 'Running...' : 'Run Carry Forward'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* View Leave Request Modal */}
      <Modal open={!!viewRequest} onClose={() => setViewRequest(null)} title="Leave Request Details"
        footer={<Button variant="secondary" onClick={() => setViewRequest(null)}>Close</Button>}>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Employee</span>
            <span className="font-medium">{viewRequest?.employee ? `${viewRequest.employee.firstName} ${viewRequest.employee.lastName}` : '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Leave Type</span>
            <span className="font-medium">{viewRequest?.leaveType?.name ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">From</span>
            <span className="font-medium">{viewRequest?.startDate ? new Date(viewRequest.startDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">To</span>
            <span className="font-medium">{viewRequest?.endDate ? new Date(viewRequest.endDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Days</span>
            <span className="font-medium">{viewRequest?.totalDays ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Status</span>
            <Badge label={viewRequest?.status ?? 'PENDING'} variant={statusColor[viewRequest?.status ?? 'PENDING'] ?? 'gray'} />
          </div>
          <div>
            <span className="text-gray-500 block mb-1">Reason</span>
            <p className="bg-gray-50 rounded p-2 text-gray-800">{viewRequest?.reason ?? '—'}</p>
          </div>
          {viewRequest?.rejectionNote && (
            <div>
              <span className="text-gray-500 block mb-1">Rejection Note</span>
              <p className="bg-red-50 rounded p-2 text-red-800">{viewRequest.rejectionNote}</p>
            </div>
          )}
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal open={rejectModal.open} onClose={() => setRejectModal({ open: false, id: '' })} title="Reject Leave Request"
        footer={<>
          <Button variant="secondary" onClick={() => setRejectModal({ open: false, id: '' })}>Cancel</Button>
          <Button variant="danger" onClick={handleReject}>Reject</Button>
        </>}>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Rejection Note</label>
          <textarea value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} rows={3}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"
            placeholder="Enter reason for rejection..." />
        </div>
      </Modal>

      {/* Create Leave Type Modal */}
      <Modal open={typeModal} onClose={() => setTypeModal(false)} title="Add Leave Type"
        footer={<>
          <Button variant="secondary" onClick={() => setTypeModal(false)}>Cancel</Button>
          <Button onClick={typeForm.handleSubmit(onCreateType)} disabled={creatingType}>Create</Button>
        </>}>
        <LeaveTypeForm form={typeForm} />
      </Modal>

      {/* Edit Leave Type Modal */}
      <Modal open={!!editType} onClose={() => setEditType(null)} title="Edit Leave Type"
        footer={<>
          <Button variant="secondary" onClick={() => setEditType(null)}>Cancel</Button>
          <Button onClick={editTypeForm.handleSubmit(onEditType)} disabled={updatingType}>Save</Button>
        </>}>
        <LeaveTypeForm form={editTypeForm} />
      </Modal>

      {/* Add Holiday Modal */}
      <Modal open={holidayModal} onClose={() => setHolidayModal(false)} title="Add Holiday"
        footer={<>
          <Button variant="secondary" onClick={() => setHolidayModal(false)}>Cancel</Button>
          <Button onClick={holidayForm.handleSubmit(onCreateHoliday)} disabled={creatingHoliday}>Add</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Holiday Name" {...holidayForm.register('name')} />
          <Input label="Date" type="date" {...holidayForm.register('date')} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...holidayForm.register('isOptional')} /> Optional Holiday
          </label>
        </form>
      </Modal>
    </div>
  );
}

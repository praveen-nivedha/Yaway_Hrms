import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  useGetLeaveRequestsQuery,
  useGetLeaveTypesQuery,
  useGetHolidaysQuery,
  useApproveLeaveMutation,
  useRejectLeaveMutation,
} from './leaveApi';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';

type Tab = 'requests' | 'types' | 'holidays';

export default function LeaveAdminPage() {
  const [tab, setTab] = useState<Tab>('requests');
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [rejectModal, setRejectModal] = useState<{ open: boolean; id: string }>({ open: false, id: '' });
  const [rejectNote, setRejectNote] = useState('');

  const { data: requests, isLoading: loadingReqs } = useGetLeaveRequestsQuery({ status: statusFilter || undefined });
  const { data: types, isLoading: loadingTypes } = useGetLeaveTypesQuery();
  const { data: holidays, isLoading: loadingHolidays } = useGetHolidaysQuery();
  const [approveLeave] = useApproveLeaveMutation();
  const [rejectLeave] = useRejectLeaveMutation();

  const handleApprove = async (id: string) => {
    try {
      await approveLeave(id).unwrap();
      toast.success('Leave approved');
    } catch {
      toast.error('Failed to approve');
    }
  };

  const handleReject = async () => {
    try {
      await rejectLeave({ id: rejectModal.id, rejectionNote: rejectNote }).unwrap();
      toast.success('Leave rejected');
      setRejectModal({ open: false, id: '' });
      setRejectNote('');
    } catch {
      toast.error('Failed to reject');
    }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red'> = {
    PENDING: 'yellow', APPROVED: 'green', REJECTED: 'red',
  };

  const requestColumns = [
    { key: 'employeeId', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'leaveType', header: 'Type', render: (r: any) => r.leaveType?.name ?? r.leaveTypeId },
    { key: 'startDate', header: 'From', render: (r: any) => new Date(r.startDate).toLocaleDateString('en-IN') },
    { key: 'endDate', header: 'To', render: (r: any) => new Date(r.endDate).toLocaleDateString('en-IN') },
    { key: 'totalDays', header: 'Days' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    {
      key: 'actions', header: '', render: (r: any) => r.status === 'PENDING' ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => handleApprove(r.id)}>Approve</Button>
          <Button size="sm" variant="danger" onClick={() => setRejectModal({ open: true, id: r.id })}>Reject</Button>
        </div>
      ) : null,
    },
  ];

  const typeColumns = [
    { key: 'name', header: 'Name' },
    { key: 'daysAllowed', header: 'Days Allowed' },
    { key: 'carryForward', header: 'Carry Forward', render: (r: any) => r.carryForward ? 'Yes' : 'No' },
    { key: 'isPaid', header: 'Paid', render: (r: any) => r.isPaid ? 'Yes' : 'No' },
  ];

  const holidayColumns = [
    { key: 'name', header: 'Holiday' },
    { key: 'date', header: 'Date', render: (r: any) => new Date(r.date).toLocaleDateString('en-IN') },
    { key: 'type', header: 'Type' },
  ];

  const tabs: { key: Tab; label: string }[] = [
    { key: 'requests', label: 'Leave Requests' },
    { key: 'types', label: 'Leave Types' },
    { key: 'holidays', label: 'Holidays' },
  ];

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Leave Management</h1>

      <div className="flex gap-4 mb-6 border-b border-gray-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`pb-3 text-sm font-medium transition-colors ${tab === t.key ? 'border-b-2 border-[#1E3A5F] text-[#1E3A5F]' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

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

      {tab === 'types' && (
        loadingTypes ? <Spinner /> : <Table columns={typeColumns} data={types ?? []} />
      )}

      {tab === 'holidays' && (
        loadingHolidays ? <Spinner /> : <Table columns={holidayColumns} data={holidays ?? []} />
      )}

      <Modal
        open={rejectModal.open}
        onClose={() => setRejectModal({ open: false, id: '' })}
        title="Reject Leave Request"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectModal({ open: false, id: '' })}>Cancel</Button>
            <Button variant="danger" onClick={handleReject}>Reject</Button>
          </>
        }
      >
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Rejection Note</label>
          <textarea
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            rows={3}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]"
            placeholder="Enter reason for rejection..."
          />
        </div>
      </Modal>
    </div>
  );
}

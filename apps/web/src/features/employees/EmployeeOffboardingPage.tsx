import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import type { EmployeeSeparation } from '@/types';
import {
  useGetEmployeeOffboardingQuery,
  useOffboardEmployeeMutation,
  useReinstateEmployeeMutation,
} from './employeesApi';

type OffboardingForm = {
  type: 'RESIGNED' | 'TERMINATED';
  effectiveDate: string;
  lastWorkingDate: string;
  reason: string;
  clearanceNotes: string;
  settlementStatus: EmployeeSeparation['settlementStatus'];
  settlementNotes: string;
  assetsReturned: boolean;
  knowledgeTransferNotes: string;
  reassignReportsToEmployeeId: string;
};

type ReinstateForm = {
  reason: string;
  effectiveDate: string;
};

const SETTLEMENT_OPTIONS: EmployeeSeparation['settlementStatus'][] = [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'WAIVED',
];

function formatDate(value?: string | null) {
  return value ? new Date(value).toLocaleDateString('en-IN') : '-';
}

export default function EmployeeOffboardingPage() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [reinstateModalOpen, setReinstateModalOpen] = useState(false);
  const { data, isLoading } = useGetEmployeeOffboardingQuery(id, {
    skip: !id,
  });
  const [offboardEmployee, { isLoading: saving }] = useOffboardEmployeeMutation();
  const [reinstateEmployee, { isLoading: reinstating }] = useReinstateEmployeeMutation();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<OffboardingForm>({
    defaultValues: {
      type: 'RESIGNED',
      effectiveDate: new Date().toISOString().slice(0, 10),
      lastWorkingDate: '',
      reason: '',
      clearanceNotes: '',
      settlementStatus: 'PENDING',
      settlementNotes: '',
      assetsReturned: false,
      knowledgeTransferNotes: '',
      reassignReportsToEmployeeId: '',
    },
  });
  const {
    register: registerReinstatement,
    handleSubmit: handleReinstatementSubmit,
    reset: resetReinstatement,
    formState: { errors: reinstateErrors },
  } = useForm<ReinstateForm>({
    defaultValues: {
      reason: '',
      effectiveDate: new Date().toISOString().slice(0, 10),
    },
  });

  const offboardingType = watch('type');

  useEffect(() => {
    if (!data) return;

    reset({
      type:
        data.latestSeparation?.type ??
        (data.employee.status === 'TERMINATED' ? 'TERMINATED' : 'RESIGNED'),
      effectiveDate:
        data.latestSeparation?.effectiveDate?.slice(0, 10) ??
        new Date().toISOString().slice(0, 10),
      lastWorkingDate: data.latestSeparation?.lastWorkingDate?.slice(0, 10) ?? '',
      reason: data.latestSeparation?.reason ?? '',
      clearanceNotes: data.latestSeparation?.clearanceNotes ?? '',
      settlementStatus: data.latestSeparation?.settlementStatus ?? 'PENDING',
      settlementNotes: data.latestSeparation?.settlementNotes ?? '',
      assetsReturned: data.latestSeparation?.assetsReturned ?? false,
      knowledgeTransferNotes: data.latestSeparation?.knowledgeTransferNotes ?? '',
      reassignReportsToEmployeeId:
        data.latestSeparation?.reassignReportsToEmployeeId ?? '',
    });
  }, [data, reset]);

  useEffect(() => {
    if (!data?.latestSeparation) return;

    resetReinstatement({
      reason: '',
      effectiveDate: new Date().toISOString().slice(0, 10),
    });
  }, [data, resetReinstatement]);

  const onSubmit = async (values: OffboardingForm) => {
    if (!data) return;

    if (data.directReports.length > 0 && !values.reassignReportsToEmployeeId) {
      toast.error('Select an active manager to reassign direct reports.');
      return;
    }

    try {
      await offboardEmployee({
        id: data.employee.id,
        type: values.type,
        effectiveDate: values.effectiveDate,
        lastWorkingDate: values.lastWorkingDate || undefined,
        reason: values.reason.trim(),
        clearanceNotes: values.clearanceNotes.trim() || undefined,
        settlementStatus: values.settlementStatus,
        settlementNotes: values.settlementNotes.trim() || undefined,
        accessRevoked: true,
        assetsReturned: values.assetsReturned,
        knowledgeTransferNotes: values.knowledgeTransferNotes.trim() || undefined,
        reassignReportsToEmployeeId:
          values.reassignReportsToEmployeeId || undefined,
      }).unwrap();
      toast.success('Employee offboarding saved');
      navigate(`/employees/${data.employee.id}`);
    } catch (error: any) {
      const message = error?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : message ?? 'Failed to complete offboarding');
    }
  };

  const handleReinstate = async (values: ReinstateForm) => {
    if (!employee) return;

    try {
      await reinstateEmployee({
        id: employee.id,
        reason: values.reason.trim(),
        effectiveDate: values.effectiveDate,
      }).unwrap();
      toast.success('Employee reinstated');
      setReinstateModalOpen(false);
      navigate(`/employees/${employee.id}`);
    } catch (error: any) {
      const message = error?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : message ?? 'Failed to reinstate employee');
    }
  };

  if (isLoading) return <Spinner />;
  if (!data) return <div className="p-4 text-sm text-gray-500">Employee not found.</div>;

  const { employee, directReports, eligibleManagers, latestSeparation } = data;
  const { settlementPreview } = data;
  const isOffboarded =
    employee.status === 'RESIGNED' || employee.status === 'TERMINATED';

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-gray-500">
            HR Offboarding
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-gray-900">
            {employee.firstName} {employee.lastName}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {employee.employeeCode} | {employee.department?.name ?? 'No department'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            label={employee.status}
            variant={
              employee.status === 'ACTIVE'
                ? 'green'
                : employee.status === 'ON_LEAVE'
                  ? 'yellow'
                  : employee.status === 'TERMINATED'
                    ? 'red'
                    : 'gray'
            }
          />
          <Link to={`/employees/${employee.id}`}>
            <Button variant="secondary" size="sm">Back to Employee</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="space-y-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-gray-800">Offboarding Checklist</h2>
            <p className="mt-1 text-sm text-gray-500">
              This flow disables login immediately, clears active refresh tokens, and records the separation details in a dedicated HR record.
            </p>

            <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)}>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Separation Type</label>
                  <select
                    {...register('type')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="RESIGNED">Resigned</option>
                    <option value="TERMINATED">Terminated</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Effective Date</label>
                  <input
                    type="date"
                    {...register('effectiveDate', { required: 'Effective date is required' })}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                  {errors.effectiveDate && (
                    <p className="mt-1 text-xs text-red-600">{errors.effectiveDate.message}</p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Last Working Date</label>
                  <input
                    type="date"
                    {...register('lastWorkingDate')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Final Settlement</label>
                  <select
                    {...register('settlementStatus')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  >
                    {SETTLEMENT_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Reason
                </label>
                <textarea
                  rows={4}
                  {...register('reason', { required: 'Reason is required' })}
                  placeholder={
                    offboardingType === 'TERMINATED'
                      ? 'Document the termination reason clearly for HR records.'
                      : 'Document the resignation reason or handover context.'
                  }
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                />
                {errors.reason && (
                  <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Clearance Notes</label>
                  <textarea
                    rows={4}
                    {...register('clearanceNotes')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    placeholder="Exit clearance, assets, documents, and approvals."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">Settlement Notes</label>
                  <textarea
                    rows={4}
                    {...register('settlementNotes')}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    placeholder="Payroll settlement, pending reimbursements, or waiver details."
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Knowledge Transfer Notes
                </label>
                <textarea
                  rows={3}
                  {...register('knowledgeTransferNotes')}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Handover summary, access notes, and delivery commitments."
                />
              </div>

              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                <div className="flex items-start gap-3">
                  <input
                    id="assetsReturned"
                    type="checkbox"
                    {...register('assetsReturned')}
                    className="mt-1 h-4 w-4 rounded border-gray-300"
                  />
                  <label htmlFor="assetsReturned" className="text-sm text-gray-700">
                    Assets returned to HR or operations
                    <span className="mt-1 block text-xs text-gray-500">
                      Login access will be revoked automatically when you save this offboarding record.
                    </span>
                  </label>
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-800">Direct Report Reassignment</h3>
                    <p className="mt-1 text-xs text-gray-500">
                      Required when the employee is currently managing other employees.
                    </p>
                  </div>
                  <Badge
                    label={`${directReports.length} report${directReports.length === 1 ? '' : 's'}`}
                    variant={directReports.length > 0 ? 'yellow' : 'green'}
                  />
                </div>

                {directReports.length > 0 ? (
                  <div className="mt-4 space-y-4">
                    <div className="space-y-2">
                      {directReports.map((report) => (
                        <div
                          key={report.id}
                          className="flex items-center justify-between rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
                        >
                          <div>
                            <div className="font-medium text-gray-800">
                              {report.firstName} {report.lastName}
                            </div>
                            <div className="text-xs text-gray-500">
                              {report.employeeCode} | {report.department?.name ?? 'No department'}
                            </div>
                          </div>
                          <Badge
                            label={report.status}
                            variant={report.status === 'ACTIVE' ? 'green' : 'gray'}
                          />
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Reassign Reports To
                      </label>
                      <select
                        {...register('reassignReportsToEmployeeId')}
                        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                      >
                        <option value="">Select active manager</option>
                        {eligibleManagers.map((manager) => (
                          <option key={manager.id} value={manager.id}>
                            {manager.firstName} {manager.lastName} ({manager.employeeCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-gray-500">
                    This employee has no direct reports to reassign.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4">
                <Button type="button" variant="secondary" onClick={() => navigate(`/employees/${employee.id}`)}>
                  Cancel
                </Button>
                {isOffboarded && latestSeparation && !latestSeparation.reinstatedAt && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setReinstateModalOpen(true)}
                    disabled={reinstating}
                  >
                    {reinstating ? 'Reinstating...' : 'Reinstate Employee'}
                  </Button>
                )}
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Complete Offboarding'}
                </Button>
              </div>
            </form>
          </div>
        </section>

        <aside className="space-y-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-gray-800">Settlement Preview</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Final Payroll Period</dt>
                <dd className="font-medium text-gray-800">
                  {settlementPreview.finalPayrollYear}-{String(settlementPreview.finalPayrollMonth).padStart(2, '0')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Gross Salary</dt>
                <dd className="font-medium text-gray-800">
                  {settlementPreview.salary ? `Rs ${(settlementPreview.salary.grossSalaryPaise / 100).toLocaleString('en-IN')}` : 'Not configured'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Leave Encashment</dt>
                <dd className="font-medium text-gray-800">
                  Rs {(settlementPreview.totalLeaveEncashmentPaise / 100).toLocaleString('en-IN')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Advance Recovery</dt>
                <dd className="font-medium text-gray-800">
                  Rs {(settlementPreview.pendingAdvanceRecoveryPaise / 100).toLocaleString('en-IN')}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
                <dt className="text-gray-700">Projected Settlement</dt>
                <dd className="font-semibold text-gray-900">
                  Rs {(settlementPreview.projectedSettlementPaise / 100).toLocaleString('en-IN')}
                </dd>
              </div>
            </dl>

            {settlementPreview.leaveEncashments.length > 0 && (
              <div className="mt-4 space-y-2">
                {settlementPreview.leaveEncashments.map((entry) => (
                  <div key={entry.leaveTypeId} className="flex items-center justify-between rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-700">
                    <span>{entry.leaveTypeName} ({entry.remainingDays} days)</span>
                    <span>Rs {(entry.amountPaise / 100).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-gray-800">Current Employee State</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Employment Status</dt>
                <dd className="font-medium text-gray-800">{employee.status}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Attendance Mode</dt>
                <dd className="font-medium text-gray-800">{employee.attendanceMode}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Linked Login</dt>
                <dd className="font-medium text-gray-800">
                  {employee.user?.isActive ? 'Active' : 'Inactive'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-gray-500">Face Registered</dt>
                <dd className="font-medium text-gray-800">{employee.faceEncoding ? 'Yes' : 'No'}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-gray-800">Latest Separation</h2>
            {latestSeparation ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-gray-500">Type</dt>
                  <dd className="font-medium text-gray-800">{latestSeparation.type}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-gray-500">Effective Date</dt>
                  <dd className="font-medium text-gray-800">{formatDate(latestSeparation.effectiveDate)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-gray-500">Last Working Date</dt>
                  <dd className="font-medium text-gray-800">{formatDate(latestSeparation.lastWorkingDate)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-gray-500">Settlement</dt>
                  <dd className="font-medium text-gray-800">
                    {latestSeparation.settlementStatus.replace(/_/g, ' ')}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-gray-500">Access Revoked</dt>
                  <dd className="font-medium text-gray-800">
                    {latestSeparation.accessRevoked ? 'Yes' : 'No'}
                  </dd>
                </div>
                {latestSeparation.reinstatedAt && (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-gray-500">Reinstated At</dt>
                      <dd className="font-medium text-gray-800">
                        {formatDate(latestSeparation.reinstatedAt)}
                      </dd>
                    </div>
                    <div className="space-y-1">
                      <dt className="text-gray-500">Reinstatement Reason</dt>
                      <dd className="font-medium text-gray-800">
                        {latestSeparation.reinstatementReason ?? '-'}
                      </dd>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-gray-500">Assets Returned</dt>
                  <dd className="font-medium text-gray-800">
                    {latestSeparation.assetsReturned ? 'Yes' : 'No'}
                  </dd>
                </div>
                {latestSeparation.reassignReportsTo && (
                  <div className="space-y-1">
                    <dt className="text-gray-500">Reports Reassigned To</dt>
                    <dd className="font-medium text-gray-800">
                      {latestSeparation.reassignReportsTo.firstName} {latestSeparation.reassignReportsTo.lastName} ({latestSeparation.reassignReportsTo.employeeCode})
                    </dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-3 text-sm text-gray-500">
                No separation record exists yet for this employee.
              </p>
            )}
          </div>
        </aside>
      </div>

      <Modal
        open={reinstateModalOpen}
        onClose={() => {
          setReinstateModalOpen(false);
          resetReinstatement({
            reason: '',
            effectiveDate: new Date().toISOString().slice(0, 10),
          });
        }}
        title="Reinstate Employee"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setReinstateModalOpen(false);
                resetReinstatement({
                  reason: '',
                  effectiveDate: new Date().toISOString().slice(0, 10),
                });
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleReinstatementSubmit(handleReinstate)}
              disabled={reinstating}
            >
              {reinstating ? 'Reinstating...' : 'Confirm Reinstatement'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Reinstatement reactivates the linked login and marks the latest separation record as restored. Record the HR-approved reason clearly.
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Reinstatement Effective Date
            </label>
            <input
              type="date"
              {...registerReinstatement('effectiveDate', {
                required: 'Effective date is required',
              })}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            />
            {reinstateErrors.effectiveDate && (
              <p className="mt-1 text-xs text-red-600">
                {reinstateErrors.effectiveDate.message}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Reinstatement Reason
            </label>
            <textarea
              rows={4}
              {...registerReinstatement('reason', {
                required: 'Reinstatement reason is required',
              })}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              placeholder="Document the approval, business reason, and expected return context."
            />
            {reinstateErrors.reason && (
              <p className="mt-1 text-xs text-red-600">
                {reinstateErrors.reason.message}
              </p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

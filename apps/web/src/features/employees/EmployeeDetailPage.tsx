import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { api } from '@/app/api';
import { useAuth } from '@/hooks/useAuth';
import {
  useGetEmployeeQuery,
  useGetEmployeesQuery,
  useSetEmployeeRoleMutation,
  useUpdateEmployeeMutation,
  useUpdateEmployeeStatusMutation,
} from './employeesApi';
import { useGetDepartmentsQuery } from '../departments/departmentsApi';
import type { User } from '@/types';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';

const faceApi = api.injectEndpoints({
  endpoints: (builder) => ({
    registerFace: builder.mutation<{ success: boolean; message: string }, { id: string; imageBase64: string }>({
      query: ({ id, imageBase64 }) => ({
        url: `/employees/${id}/face`,
        method: 'POST',
        body: { imageBase64 },
      }),
      invalidatesTags: ['Employee'],
    }),
    deleteFace: builder.mutation<{ success: boolean; message: string }, { id: string }>({
      query: ({ id }) => ({
        url: `/employees/${id}/face`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Employee'],
    }),
  }),
  overrideExisting: false,
});

const { useRegisterFaceMutation, useDeleteFaceMutation } = faceApi;

const maskPan = (pan?: string | null) => pan ? `${pan.slice(0, 2)}XXXXXXX${pan.slice(-1)}` : '-';
const maskAadhaar = (n?: string | null) => n ? `XXXX XXXX ${n.slice(-4)}` : '-';
const maskAccount = (n?: string | null) => n ? `XXXX${n.slice(-4)}` : '-';

const ROLE_OPTIONS: User['role'][] = ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'];
const STATUS_OPTIONS = ['ACTIVE', 'ON_LEAVE'] as const;
const statusVariant: Record<UserFacingEmployeeStatus, 'green' | 'yellow' | 'gray' | 'red'> = {
  ACTIVE: 'green',
  ON_LEAVE: 'yellow',
  RESIGNED: 'gray',
  TERMINATED: 'red',
};
type UserFacingEmployeeStatus = 'ACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED';
type CameraState = 'idle' | 'capturing' | 'preview';

// ─── Face Registration Panel ──────────────────────────────────────────────────

function FaceRegistrationPanel({ employeeId, hasface }: { employeeId: string; hasface: boolean }) {
  const [registerFace, { isLoading: registering }] = useRegisterFaceMutation();
  const [deleteFace, { isLoading: deleting }] = useDeleteFaceMutation();

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Wire stream to video element after it renders (videoRef is null while state === 'idle')
  useEffect(() => {
    if (cameraState === 'capturing' && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraState]);

  const startCamera = async () => {
    setCameraError('');
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraState('capturing');
    } catch {
      setCameraError('Camera access blocked. Allow camera permission and try again.');
    }
  };

  const capture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) {
      toast.error('Camera not ready yet.');
      return;
    }
    const scale = Math.min(1, 640 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
    setCapturedImage(canvas.toDataURL('image/jpeg', 0.85));
    stopCamera();
    setCameraState('preview');
  };

  const retake = async () => {
    setCapturedImage(null);
    await startCamera();
  };

  const cancel = () => {
    stopCamera();
    setCapturedImage(null);
    setCameraState('idle');
    setCameraError('');
  };

  const handleRegister = async () => {
    if (!capturedImage) return;
    try {
      await registerFace({ id: employeeId, imageBase64: capturedImage }).unwrap();
      toast.success('Face registered successfully');
      setCapturedImage(null);
      setCameraState('idle');
    } catch (err: unknown) {
      const msg =
        typeof err === 'object' && err !== null && 'data' in err
          ? (err as { data?: { message?: string } }).data?.message
          : undefined;
      toast.error(msg ?? 'No face detected. Try again with better lighting.');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteFace({ id: employeeId }).unwrap();
      toast.success('Face removed');
      setConfirmDelete(false);
    } catch {
      toast.error('Failed to remove face');
    }
  };

  // ── Registered state ────────────────────────────────────────────────────────
  if (hasface) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-gray-800">Face Registration</h2>

        <div className="mt-4 flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
          <svg className="h-5 w-5 shrink-0 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          <div>
            <p className="text-sm font-medium text-green-800">Face registered</p>
            <p className="text-xs text-green-700">Kiosk attendance is enabled for this employee.</p>
          </div>
        </div>

        <div className="mt-4 border-t border-gray-100 pt-4">
          <p className="text-xs text-gray-500">
            To re-register with a new face, delete the current registration first.
          </p>
          {!confirmDelete ? (
            <Button size="sm" variant="danger" className="mt-3" onClick={() => setConfirmDelete(true)}>
              Delete Face
            </Button>
          ) : (
            <div className="mt-3 flex items-center gap-2">
              <span className="text-xs text-red-600 font-medium">Are you sure?</span>
              <Button size="sm" variant="danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Deleting...' : 'Yes, Delete'}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Idle — no face registered ────────────────────────────────────────────────
  if (cameraState === 'idle') {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-gray-800">Face Registration</h2>
        <p className="mt-1 text-xs text-gray-500">
          Required for kiosk attendance. Captures a live face encoding from the camera.
        </p>

        {cameraError && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{cameraError}</p>
        )}

        <div className="mt-4 flex items-center gap-3 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-5">
          <svg className="h-8 w-8 shrink-0 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
          </svg>
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-700">No face registered</p>
            <p className="text-xs text-gray-500">Ask the employee to face the camera and click Open Camera.</p>
          </div>
          <Button size="sm" onClick={startCamera}>Open Camera</Button>
        </div>
      </div>
    );
  }

  // ── Capturing — live camera feed ─────────────────────────────────────────────
  if (cameraState === 'capturing') {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-gray-800">Face Registration</h2>
        <p className="mt-1 text-xs text-gray-500">Ask the employee to look directly at the camera.</p>

        <div className="relative mt-4 overflow-hidden rounded-xl bg-black">
          <video ref={videoRef} autoPlay muted playsInline className="aspect-[4/3] w-full object-cover" style={{ transform: 'scaleX(-1)' }} />
          {/* oval guide */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <defs>
                <mask id="reg-cutout">
                  <rect width="100" height="100" fill="white" />
                  <ellipse cx="50" cy="47" rx="28" ry="34" fill="black" />
                </mask>
              </defs>
              <rect width="100" height="100" fill="rgba(0,0,0,0.45)" mask="url(#reg-cutout)" />
            </svg>
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <ellipse cx="50" cy="47" rx="28" ry="34" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.8" strokeDasharray="4 2">
                <animate attributeName="stroke-opacity" values="0.5;1;0.5" dur="2s" repeatCount="indefinite" />
              </ellipse>
            </svg>
            <span className="absolute bottom-3 left-0 right-0 text-center text-xs font-medium text-white/80 tracking-wide">
              Align face inside the oval
            </span>
          </div>
        </div>
        <canvas ref={canvasRef} className="hidden" />

        <div className="mt-4 flex gap-3">
          <Button onClick={capture}>Capture Photo</Button>
          <Button variant="secondary" onClick={cancel}>Cancel</Button>
        </div>
      </div>
    );
  }

  // ── Preview — photo taken, awaiting confirmation ──────────────────────────────
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6">
      <h2 className="text-sm font-semibold text-gray-800">Face Registration</h2>
      <p className="mt-1 text-xs text-gray-500">Review the photo before registering.</p>

      <canvas ref={canvasRef} className="hidden" />

      <div className="mt-4 flex items-start gap-4">
        {capturedImage && (
          <img
            src={capturedImage}
            alt="Captured face"
            className="h-32 w-32 rounded-xl border border-gray-200 object-cover shadow-sm"
            style={{ transform: 'scaleX(-1)' }}
          />
        )}
        <div className="flex-1 space-y-1">
          <p className="text-sm font-medium text-gray-800">Photo captured</p>
          <p className="text-xs text-gray-500">
            If the face is clear and well-lit, click <strong>Register Face</strong>.
            Otherwise click <strong>Retake</strong> to try again.
          </p>
        </div>
      </div>

      <div className="mt-4 flex gap-3">
        <Button onClick={handleRegister} disabled={registering}>
          {registering ? 'Registering...' : 'Register Face'}
        </Button>
        <Button variant="secondary" onClick={retake} disabled={registering}>
          Retake
        </Button>
        <Button variant="secondary" onClick={cancel} disabled={registering}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, role, canManageRoles, canManageEmployees } = useAuth();
  const employeeId = id ?? user?.employeeId ?? '';
  const { data: employee, isLoading } = useGetEmployeeQuery(employeeId, { skip: !employeeId });
  const { data: departments } = useGetDepartmentsQuery();
  const { data: allEmployees } = useGetEmployeesQuery({});
  const [setEmployeeRole, { isLoading: savingRole }] = useSetEmployeeRoleMutation();
  const [updateEmployee, { isLoading: saving }] = useUpdateEmployeeMutation();
  const [updateEmployeeStatus, { isLoading: savingStatus }] = useUpdateEmployeeStatusMutation();
  const [roleDraft, setRoleDraft] = useState<User['role'] | null>(null);
  const [statusDraft, setStatusDraft] = useState<(typeof STATUS_OPTIONS)[number]>('ACTIVE');
  const [editOpen, setEditOpen] = useState(false);

  const { register, handleSubmit, reset, watch, formState: { errors: editErrors } } = useForm();

  const allowedRoleOptions = role === 'SUPER_ADMIN'
    ? ROLE_OPTIONS
    : ['HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'];

  const canRegisterFace = role === 'SUPER_ADMIN' || role === 'HR_ADMIN';
  const currentRole = employee?.user?.role ?? 'EMPLOYEE';
  const selectedRole = roleDraft ?? currentRole;
  const attendanceModeDraft = watch('attendanceMode');
  const isOffboarded =
    employee?.status === 'RESIGNED' || employee?.status === 'TERMINATED';

  useEffect(() => {
    if (!employee) return;
    setStatusDraft(employee.status === 'ON_LEAVE' ? 'ON_LEAVE' : 'ACTIVE');
  }, [employee]);

  const openEdit = () => {
    if (!employee) return;
    reset({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email ?? '',
      phone: employee.phone ?? '',
      departmentId: employee.departmentId ?? '',
      joiningDate: employee.joiningDate ? employee.joiningDate.slice(0, 10) : '',
      dateOfBirth: employee.dateOfBirth ? employee.dateOfBirth.slice(0, 10) : '',
      attendanceMode: employee.attendanceMode ?? 'IP_WHITELIST',
      employmentType: employee.employmentType ?? 'FULL_TIME',
      panNumber: employee.panNumber ?? '',
      aadharNumber: employee.aadharNumber ?? '',
      pfNumber: employee.pfNumber ?? '',
      esiNumber: employee.esiNumber ?? '',
      bankName: employee.bankName ?? '',
      bankAccountNo: employee.bankAccountNo ?? '',
      bankIfsc: employee.bankIfsc ?? '',
      managerId: (employee as any).managerId ?? '',
    });
    setEditOpen(true);
  };

  const onEditSubmit = async (data: any) => {
    if (data.attendanceMode === 'KIOSK' && !employee?.faceEncoding) {
      toast.error('Register the employee face first, then switch attendance mode to kiosk.');
      return;
    }
    const payload = Object.fromEntries(
      Object.entries(data).filter(([, v]) => v !== '' && v !== undefined),
    );
    try {
      await updateEmployee({ id: employeeId, data: payload }).unwrap();
      toast.success('Employee updated');
      setEditOpen(false);
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to update employee'));
    }
  };

  const handleSaveRole = async () => {
    if (!employee || !employee.user) {
      toast.error('This employee does not have a linked user account');
      return;
    }
    try {
      await setEmployeeRole({ id: employee.id, role: selectedRole }).unwrap();
      toast.success('Role updated');
      setRoleDraft(null);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { message?: string | string[] } }).data?.message
          : undefined;
      toast.error(Array.isArray(message) ? message[0] : (message ?? 'Failed to update role'));
    }
  };

  const handleSaveStatus = async () => {
    if (!employee) return;
    try {
      await updateEmployeeStatus({ id: employee.id, status: statusDraft }).unwrap();
      toast.success('Employee status updated');
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error
          ? (error as { data?: { message?: string | string[] } }).data?.message
          : undefined;
      toast.error(Array.isArray(message) ? message[0] : (message ?? 'Failed to update employee status'));
    }
  };

  if (isLoading) return <Spinner />;
  if (!employee) return <div className="p-4 text-gray-500">Employee not found</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            {employee.firstName} {employee.lastName}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {employee.employeeCode} | {employee.department?.name ?? 'No department'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge label={employee.status} variant={statusVariant[employee.status]} />
          {employee.user?.role && <Badge label={employee.user.role} variant="blue" />}
          {canManageEmployees && (
            <Button size="sm" variant="secondary" onClick={openEdit}>Edit</Button>
          )}
          {canManageEmployees && (
            <Link to={`/employees/${employee.id}/offboarding`}>
              <Button size="sm">
                {employee.status === 'RESIGNED' || employee.status === 'TERMINATED'
                  ? 'Review Offboarding'
                  : 'Manage Offboarding'}
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.9fr]">
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-gray-800">Employee Details</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
            <div><span className="text-gray-500">Code:</span> <span className="font-medium text-gray-800">{employee.employeeCode}</span></div>
            <div><span className="text-gray-500">Status:</span> <span className="font-medium text-gray-800">{employee.status}</span></div>
            <div><span className="text-gray-500">Email:</span> <span className="text-gray-800">{employee.email ?? '-'}</span></div>
            <div><span className="text-gray-500">Phone:</span> <span className="text-gray-800">{employee.phone ?? '-'}</span></div>
            <div><span className="text-gray-500">Department:</span> <span className="text-gray-800">{employee.department?.name ?? '-'}</span></div>
            <div><span className="text-gray-500">Joining Date:</span> <span className="text-gray-800">{new Date(employee.joiningDate).toLocaleDateString('en-IN')}</span></div>
            <div><span className="text-gray-500">Date of Birth:</span> <span className="text-gray-800">{employee.dateOfBirth ? new Date(employee.dateOfBirth).toLocaleDateString('en-IN', { timeZone: 'UTC' }) : '-'}</span></div>
            <div><span className="text-gray-500">Employment Type:</span> <span className="text-gray-800">{employee.employmentType ?? '-'}</span></div>
            <div><span className="text-gray-500">Attendance Mode:</span> <span className="text-gray-800">{employee.attendanceMode}</span></div>
            <div><span className="text-gray-500">Face Registered:</span> <span className="text-gray-800">{employee.faceEncoding ? 'Yes' : 'No'}</span></div>
            <div>
              <span className="text-gray-500">Reports To:</span>{' '}
              <span className="text-gray-800">
                {(employee as any).managerId
                  ? (allEmployees ?? []).find((e: any) => e.id === (employee as any).managerId)
                    ? `${(allEmployees ?? []).find((e: any) => e.id === (employee as any).managerId)!.firstName} ${(allEmployees ?? []).find((e: any) => e.id === (employee as any).managerId)!.lastName}`
                    : 'Unknown'
                  : '-'}
              </span>
            </div>
            <div><span className="text-gray-500">PAN:</span> <span className="text-gray-800 font-mono">{maskPan(employee.panNumber)}</span></div>
            <div><span className="text-gray-500">Aadhaar:</span> <span className="text-gray-800 font-mono">{maskAadhaar(employee.aadharNumber)}</span></div>
            <div><span className="text-gray-500">PF Number:</span> <span className="text-gray-800">{employee.pfNumber ?? '-'}</span></div>
            <div><span className="text-gray-500">ESI Number:</span> <span className="text-gray-800">{employee.esiNumber ?? '-'}</span></div>
            <div><span className="text-gray-500">Bank:</span> <span className="text-gray-800">{employee.bankName ?? '-'}</span></div>
            <div><span className="text-gray-500">Account No:</span> <span className="text-gray-800 font-mono">{maskAccount(employee.bankAccountNo)}</span></div>
            <div><span className="text-gray-500">IFSC Code:</span> <span className="text-gray-800 font-mono">{employee.bankIfsc ?? '-'}</span></div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="rounded-lg border border-gray-200 bg-white p-6">
            <h2 className="text-sm font-semibold text-gray-800">Linked Account</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Login Email</span>
                <span className="font-medium text-gray-800">{employee.user?.email ?? 'Not linked'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Current Role</span>
                <span className="font-medium text-gray-800">{employee.user?.role ?? '-'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Account Status</span>
                <Badge label={employee.user?.isActive ? 'ACTIVE' : 'INACTIVE'} variant={employee.user?.isActive ? 'green' : 'gray'} />
              </div>
            </div>

            {canManageRoles && employee.user && (
              <div className="mt-5 space-y-3 border-t border-gray-100 pt-4">
                <Select
                  label="Assign Role"
                  value={selectedRole}
                  onChange={(event) => setRoleDraft(event.target.value as User['role'])}
                >
                  {allowedRoleOptions.map((option) => (
                    <option key={option} value={option}>
                      {option.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  onClick={handleSaveRole}
                  disabled={savingRole || selectedRole === currentRole}
                >
                  {savingRole ? 'Saving...' : 'Update Role'}
                </Button>
              </div>
            )}
          </div>

          {canManageEmployees && (
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-gray-800">Employment Status</h2>
              <p className="mt-1 text-xs text-gray-500">
                Use this panel for operational status only. Resignation and termination are handled in the dedicated offboarding flow.
              </p>

              <div className="mt-4 space-y-3">
                <Select
                  label="Status"
                  value={statusDraft}
                  onChange={(event) => setStatusDraft(event.target.value as (typeof STATUS_OPTIONS)[number])}
                  disabled={isOffboarded}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option.replace(/_/g, ' ')}
                    </option>
                  ))}
                </Select>

                <Button
                  size="sm"
                  onClick={handleSaveStatus}
                  disabled={savingStatus || statusDraft === employee.status || isOffboarded}
                >
                  {savingStatus ? 'Saving...' : 'Update Status'}
                </Button>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <div className="font-medium">Offboarding Flow</div>
                <p className="mt-1 text-xs text-amber-800">
                  Use the dedicated offboarding screen to mark an employee as resigned or terminated, capture settlement details, revoke access, and reassign direct reports.
                </p>
                {isOffboarded && (
                  <p className="mt-2 text-xs text-amber-800">
                    This employee is already offboarded. Operational status changes are locked from this panel.
                  </p>
                )}
                <div className="mt-3">
                  <Link to={`/employees/${employee.id}/offboarding`}>
                    <Button size="sm">Open Offboarding</Button>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {canRegisterFace && (
            <FaceRegistrationPanel
              employeeId={employeeId}
              hasface={!!employee.faceEncoding}
            />
          )}
        </section>
      </div>

      {/* Edit Employee Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Employee"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSubmit(onEditSubmit)}
              disabled={saving || ((attendanceModeDraft ?? employee?.attendanceMode) === 'KIOSK' && !employee?.faceEncoding)}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <form className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="First Name" {...register('firstName', { pattern: { value: /^[a-zA-Z\s'\-.]+$/, message: 'First name must contain only letters' } })} error={editErrors.firstName?.message as string | undefined} />
            <Input label="Last Name" {...register('lastName', { pattern: { value: /^[a-zA-Z\s'\-.]+$/, message: 'Last name must contain only letters' } })} error={editErrors.lastName?.message as string | undefined} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email" type="email" {...register('email')} />
            <Input label="Phone" {...register('phone', { pattern: { value: /^[6-9]\d{9}$/, message: 'Must be a valid 10-digit Indian mobile number (starts with 6–9)' } })} error={editErrors.phone?.message as string | undefined} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
              <select {...register('departmentId')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="">Select department</option>
                {(departments ?? []).map((d: any) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <Input label="Joining Date" type="date" {...register('joiningDate')} />
            <Input label="Date of Birth" type="date" {...register('dateOfBirth')} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reports To (Manager)</label>
            <select {...register('managerId')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
              <option value="">No manager</option>
              {(allEmployees ?? [])
                .filter((e: any) => e.id !== employeeId)
                .map((e: any) => (
                  <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.employeeCode})</option>
                ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type</label>
              <select {...register('employmentType')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERN">Intern</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Attendance Mode</label>
              <select {...register('attendanceMode')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="IP_WHITELIST">IP Whitelist</option>
                <option value="GEO_FENCE">Geo Fence</option>
                <option value="KIOSK">Kiosk</option>
              </select>
              <p className={`mt-1 text-xs ${((attendanceModeDraft ?? employee?.attendanceMode) === 'KIOSK' && !employee?.faceEncoding) ? 'text-amber-600' : 'text-gray-400'}`}>
                Kiosk attendance can be assigned only after face registration.
              </p>
            </div>
          </div>
          <div className="border-t border-gray-100 pt-3">
            <p className="text-xs font-medium text-gray-500 mb-3">Compliance & Banking</p>
            <div className="grid grid-cols-2 gap-3">
              <Input label="PAN Number" placeholder="ABCDE1234F" {...register('panNumber', { pattern: { value: /^[A-Z]{5}[0-9]{4}[A-Z]$/, message: 'PAN must be in format ABCDE1234F' } })} error={editErrors.panNumber?.message as string | undefined} />
              <Input label="Aadhaar Number" placeholder="12 digits" {...register('aadharNumber', { pattern: { value: /^\d{12}$/, message: 'Aadhaar must be exactly 12 digits' } })} error={editErrors.aadharNumber?.message as string | undefined} />
              <Input label="PF Number" placeholder="e.g. MH/BAN/12345" {...register('pfNumber', { pattern: { value: /^[A-Z0-9/]{6,25}$/, message: 'PF number must be 6–25 alphanumeric characters' } })} error={editErrors.pfNumber?.message as string | undefined} />
              <Input label="ESI Number" placeholder="17 digits" {...register('esiNumber', { pattern: { value: /^\d{17}$/, message: 'ESI number must be exactly 17 digits' } })} error={editErrors.esiNumber?.message as string | undefined} />
              <Input label="Bank Name" {...register('bankName')} />
              <Input label="Account No" placeholder="9–18 digits" {...register('bankAccountNo', { pattern: { value: /^\d{9,18}$/, message: 'Bank account number must be 9–18 digits' } })} error={editErrors.bankAccountNo?.message as string | undefined} />
              <Input label="IFSC Code" placeholder="SBIN0001234" {...register('bankIfsc', { pattern: { value: /^[A-Z]{4}0[A-Z0-9]{6}$/, message: 'IFSC must be in format SBIN0001234' } })} error={editErrors.bankIfsc?.message as string | undefined} />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

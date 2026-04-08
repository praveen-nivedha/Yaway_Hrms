import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { api } from '@/app/api';
import { useAuth } from '@/hooks/useAuth';
import {
  useGetEmployeeQuery,
  useSetEmployeeRoleMutation,
  useUpdateEmployeeMutation,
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
  }),
  overrideExisting: false,
});

const { useRegisterFaceMutation } = faceApi;

const maskPan = (pan?: string | null) => pan ? `${pan.slice(0, 2)}XXXXXXX${pan.slice(-1)}` : '-';
const maskAadhaar = (n?: string | null) => n ? `XXXX XXXX ${n.slice(-4)}` : '-';
const maskAccount = (n?: string | null) => n ? `XXXX${n.slice(-4)}` : '-';

const ROLE_OPTIONS: User['role'][] = ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'];

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, role, canManageRoles, canManageEmployees } = useAuth();
  const employeeId = id ?? user?.employeeId ?? '';
  const { data: employee, isLoading } = useGetEmployeeQuery(employeeId, { skip: !employeeId });
  const { data: departments } = useGetDepartmentsQuery();
  const [setEmployeeRole, { isLoading: savingRole }] = useSetEmployeeRoleMutation();
  const [updateEmployee, { isLoading: saving }] = useUpdateEmployeeMutation();
  const [registerFace, { isLoading: registering }] = useRegisterFaceMutation();
  const [roleDraft, setRoleDraft] = useState<User['role'] | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, reset } = useForm();

  const allowedRoleOptions = role === 'SUPER_ADMIN'
    ? ROLE_OPTIONS
    : ['HR_MANAGER', 'DEPT_HEAD', 'EMPLOYEE'];

  const canRegisterFace = role === 'SUPER_ADMIN' || role === 'HR_ADMIN';
  const currentRole = employee?.user?.role ?? 'EMPLOYEE';
  const selectedRole = roleDraft ?? currentRole;

  const openEdit = () => {
    if (!employee) return;
    reset({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email ?? '',
      phone: employee.phone ?? '',
      departmentId: employee.departmentId ?? '',
      joiningDate: employee.joiningDate ? employee.joiningDate.slice(0, 10) : '',
      attendanceMode: employee.attendanceMode ?? 'IP_WHITELIST',
      employmentType: employee.employmentType ?? 'FULL_TIME',
      panNumber: employee.panNumber ?? '',
      aadharNumber: employee.aadharNumber ?? '',
      pfNumber: employee.pfNumber ?? '',
      esiNumber: employee.esiNumber ?? '',
      bankName: employee.bankName ?? '',
      bankAccountNo: employee.bankAccountNo ?? '',
      bankIfsc: employee.bankIfsc ?? '',
    });
    setEditOpen(true);
  };

  const onEditSubmit = async (data: any) => {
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

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleRegisterFace = async () => {
    if (!preview) { toast.error('Please select a photo first'); return; }
    try {
      await registerFace({ id: employeeId, imageBase64: preview }).unwrap();
      toast.success('Face registered successfully');
      setPreview(null);
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'data' in error &&
        typeof (error as { data?: { message?: string } }).data?.message === 'string'
          ? (error as { data: { message: string } }).data.message
          : 'Failed to register face';
      toast.error(message);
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
          <Badge label={employee.status} variant={employee.status === 'ACTIVE' ? 'green' : 'gray'} />
          {employee.user?.role && <Badge label={employee.user.role} variant="blue" />}
          {canManageEmployees && (
            <Button size="sm" variant="secondary" onClick={openEdit}>Edit</Button>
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
            <div><span className="text-gray-500">Employment Type:</span> <span className="text-gray-800">{employee.employmentType ?? '-'}</span></div>
            <div><span className="text-gray-500">Attendance Mode:</span> <span className="text-gray-800">{employee.attendanceMode}</span></div>
            <div><span className="text-gray-500">Face Registered:</span> <span className="text-gray-800">{employee.faceEncoding ? 'Yes' : 'No'}</span></div>
            <div><span className="text-gray-500">PAN:</span> <span className="text-gray-800 font-mono">{maskPan(employee.panNumber)}</span></div>
            <div><span className="text-gray-500">Aadhaar:</span> <span className="text-gray-800 font-mono">{maskAadhaar(employee.aadharNumber)}</span></div>
            <div><span className="text-gray-500">PF Number:</span> <span className="text-gray-800">{employee.pfNumber ?? '-'}</span></div>
            <div><span className="text-gray-500">ESI Number:</span> <span className="text-gray-800">{employee.esiNumber ?? '-'}</span></div>
            <div><span className="text-gray-500">Bank:</span> <span className="text-gray-800">{employee.bankName ?? '-'}</span></div>
            <div><span className="text-gray-500">Account No:</span> <span className="text-gray-800 font-mono">{maskAccount(employee.bankAccountNo)}</span></div>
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

          {canRegisterFace && (
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <h2 className="text-sm font-semibold text-gray-800">Face Registration</h2>
              <p className="mt-1 text-xs text-gray-500">
                Upload a clear front-facing photo for attendance verification.
              </p>

              <div className="mt-4 flex items-start gap-4">
                {preview ? (
                  <img src={preview} alt="Preview" className="h-24 w-24 rounded-lg border border-gray-200 object-cover" />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-center text-xs text-gray-400">
                    {employee.faceEncoding ? 'Registered' : 'No photo'}
                  </div>
                )}

                <div className="space-y-2">
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                  <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                    {preview ? 'Change Photo' : 'Select Photo'}
                  </Button>
                  {preview && (
                    <Button size="sm" onClick={handleRegisterFace} disabled={registering}>
                      {registering ? 'Registering...' : 'Register Face'}
                    </Button>
                  )}
                </div>
              </div>
            </div>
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
            <Button onClick={handleSubmit(onEditSubmit)} disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <form className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="First Name" {...register('firstName')} />
            <Input label="Last Name" {...register('lastName')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email" type="email" {...register('email')} />
            <Input label="Phone" {...register('phone')} />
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
            </div>
          </div>
          <div className="border-t border-gray-100 pt-3">
            <p className="text-xs font-medium text-gray-500 mb-3">Compliance & Banking</p>
            <div className="grid grid-cols-2 gap-3">
              <Input label="PAN Number" {...register('panNumber')} />
              <Input label="Aadhaar Number" {...register('aadharNumber')} />
              <Input label="PF Number" {...register('pfNumber')} />
              <Input label="ESI Number" {...register('esiNumber')} />
              <Input label="Bank Name" {...register('bankName')} />
              <Input label="Account No" {...register('bankAccountNo')} />
              <Input label="IFSC Code" {...register('bankIfsc')} />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

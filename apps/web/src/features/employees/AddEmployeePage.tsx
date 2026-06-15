import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { api } from '@/app/api';
import { useOnboardEmployeeMutation } from './employeesApi';
import { useGetDepartmentsQuery } from '@/features/departments/departmentsApi';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';

const attendanceSetupApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getNetworksForWizard: builder.query<any[], void>({
      query: () => '/attendance/networks',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
    getLocationsForWizard: builder.query<any[], void>({
      query: () => '/attendance/locations',
      transformResponse: (res: any) => res.data,
      providesTags: ['Attendance'],
    }),
  }),
  overrideExisting: false,
});

const { useGetNetworksForWizardQuery, useGetLocationsForWizardQuery } =
  attendanceSetupApi;

const schema = z.object({
  firstName: z.string().min(1, 'First name required').regex(/^[a-zA-Z\s'\-.]+$/, 'First name must contain only letters'),
  lastName: z.string().min(1, 'Last name required').regex(/^[a-zA-Z\s'\-.]+$/, 'Last name must contain only letters'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number (starts with 6–9)').optional().or(z.literal('')),
  employeeCode: z.string().min(1, 'Employee code required'),
  departmentId: z.string().min(1, 'Department required'),
  joiningDate: z.string().min(1, 'Joining date required'),
  dateOfBirth: z.string().optional().or(z.literal('')),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT']),
  attendanceMode: z.enum(['IP_WHITELIST', 'GEO_FENCE', 'KIOSK']),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  panNumber: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN must be in format ABCDE1234F (5 letters, 4 digits, 1 letter — uppercase)').optional().or(z.literal('')),
  aadharNumber: z.string().regex(/^\d{12}$/, 'Aadhaar must be exactly 12 digits').optional().or(z.literal('')),
  pfNumber: z.string().regex(/^[A-Z0-9/]{6,25}$/, 'PF number must be 6–25 alphanumeric characters (letters, digits, forward slashes)').optional().or(z.literal('')),
  esiNumber: z.string().regex(/^\d{17}$/, 'ESI number must be exactly 17 digits').optional().or(z.literal('')),
  bankAccountNo: z.string().regex(/^\d{9,18}$/, 'Bank account number must be 9–18 digits').optional().or(z.literal('')),
  bankIfsc: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC must be in format SBIN0001234 (4 letters, 0, 6 alphanumeric)').optional().or(z.literal('')),
  bankName: z.string().optional(),
});

type EmployeeForm = z.infer<typeof schema>;
type WizardStep = 0 | 1 | 2;

const STEP_LABELS = ['Employee Details', 'Attendance Setup', 'Review & Create'];

export default function AddEmployeePage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [step, setStep] = useState<WizardStep>(0);
  const [facePreview, setFacePreview] = useState<string | null>(null);
  const [cameraState, setCameraState] = useState<'idle' | 'capturing' | 'preview'>('idle');
  const [cameraError, setCameraError] = useState('');
  const [onboardEmployee, { isLoading }] = useOnboardEmployeeMutation();
  const { data: departments } = useGetDepartmentsQuery();
  const { data: networks } = useGetNetworksForWizardQuery();
  const { data: locations } = useGetLocationsForWizardQuery();

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<EmployeeForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      attendanceMode: 'IP_WHITELIST',
      employmentType: 'FULL_TIME',
    },
  });

  const attendanceMode = watch('attendanceMode');
  const reviewValues = watch();

  const selectedDepartmentName = useMemo(
    () => departments?.find((department) => department.id === reviewValues.departmentId)?.name ?? '-',
    [departments, reviewValues.departmentId],
  );

  const nextStep = async () => {
    if (step === 0) {
      const valid = await trigger([
        'firstName',
        'lastName',
        'email',
        'phone',
        'employeeCode',
        'departmentId',
        'joiningDate',
        'employmentType',
        'password',
        'panNumber',
        'aadharNumber',
        'pfNumber',
        'esiNumber',
        'bankAccountNo',
        'bankIfsc',
        'bankName',
      ]);
      if (!valid) return;
    }

    if (step === 1) {
      const valid = await trigger(['attendanceMode']);
      if (!valid) return;
      if (attendanceMode === 'KIOSK' && !facePreview) {
        toast.error('Face registration is required before an employee can be onboarded with kiosk attendance.');
        return;
      }
    }

    setStep((current) => Math.min(2, current + 1) as WizardStep);
  };

  const previousStep = () => {
    setStep((current) => Math.max(0, current - 1) as WizardStep);
  };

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
    setFacePreview(canvas.toDataURL('image/jpeg', 0.85));
    stopCamera();
    setCameraState('preview');
  };

  const retakeCamera = async () => {
    setFacePreview(null);
    await startCamera();
  };

  const cancelCamera = () => {
    stopCamera();
    setFacePreview(null);
    setCameraState('idle');
    setCameraError('');
  };

  const onSubmit = async (data: EmployeeForm) => {
    try {
      const payload = Object.fromEntries(
        Object.entries(data).filter(([, value]) => value !== '' && value !== undefined),
      ) as Record<string, unknown>;

      if (attendanceMode === 'KIOSK' && facePreview) {
        payload.faceImageBase64 = facePreview;
      }

      const employee = await onboardEmployee(payload).unwrap();
      toast.success(
        attendanceMode === 'KIOSK'
          ? 'Employee created and kiosk face registration completed'
          : 'Employee created successfully',
      );
      navigate(`/employees/${employee.id}`);
    } catch (err: any) {
      const message = err?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : message ?? 'Failed to onboard employee');
    }
  };

  const renderStepIndicator = () => (
    <div className="mb-8 grid gap-3 md:grid-cols-3">
      {STEP_LABELS.map((label, index) => {
        const stepIndex = index as WizardStep;
        const active = step === stepIndex;
        const complete = step > stepIndex;

        return (
          <div
            key={label}
            className={`rounded-xl border px-4 py-3 ${
              active
                ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                : complete
                  ? 'border-green-200 bg-green-50'
                  : 'border-gray-200 bg-gray-50'
            }`}
          >
            <div className="text-xs font-medium uppercase tracking-[0.16em] text-gray-500">
              Step {index + 1}
            </div>
            <div className="mt-1 text-sm font-semibold text-gray-900">{label}</div>
          </div>
        );
      })}
    </div>
  );

  const renderEmployeeDetailsStep = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Employee Details</h2>
        <p className="mt-1 text-sm text-gray-500">
          Capture identity, department, joining date, and statutory information first.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Input label="First Name" {...register('firstName')} error={errors.firstName?.message} />
        <Input label="Last Name" {...register('lastName')} error={errors.lastName?.message} />
        <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
        <Input label="Phone" {...register('phone')} />
        <Input label="Employee Code" {...register('employeeCode')} error={errors.employeeCode?.message} />
        <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
        <Select label="Department" {...register('departmentId')} error={errors.departmentId?.message}>
          <option value="">Select department...</option>
          {departments?.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </Select>
        <Input label="Joining Date" type="date" {...register('joiningDate')} error={errors.joiningDate?.message} />
        <Input label="Date of Birth" type="date" {...register('dateOfBirth')} />
        <Select label="Employment Type" {...register('employmentType')}>
          <option value="FULL_TIME">Full Time</option>
          <option value="PART_TIME">Part Time</option>
          <option value="CONTRACT">Contract</option>
        </Select>
      </div>

      <div className="border-t border-gray-100 pt-5">
        <h3 className="text-sm font-medium text-gray-700">Compliance & Banking</h3>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input label="PAN Number" placeholder="ABCDE1234F" {...register('panNumber')} error={errors.panNumber?.message} />
          <Input label="Aadhaar Number" placeholder="12 digits" {...register('aadharNumber')} error={errors.aadharNumber?.message} />
          <Input label="PF Number" placeholder="e.g. MH/BAN/12345" {...register('pfNumber')} error={errors.pfNumber?.message} />
          <Input label="ESI Number" placeholder="17 digits" {...register('esiNumber')} error={errors.esiNumber?.message} />
          <Input label="Bank Name" {...register('bankName')} />
          <Input label="Account Number" placeholder="9–18 digits" {...register('bankAccountNo')} error={errors.bankAccountNo?.message} />
          <Input label="IFSC Code" placeholder="SBIN0001234" {...register('bankIfsc')} error={errors.bankIfsc?.message} />
        </div>
      </div>
    </div>
  );

  const renderAttendanceStep = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Attendance Setup</h2>
        <p className="mt-1 text-sm text-gray-500">
          Choose how the employee should mark attendance and complete the mode-specific setup.
        </p>
      </div>

      <div className="max-w-sm">
        <Select label="Attendance Mode" {...register('attendanceMode')}>
          <option value="IP_WHITELIST">IP Whitelist</option>
          <option value="GEO_FENCE">Geo Fence</option>
          <option value="KIOSK">Kiosk</option>
        </Select>
      </div>

      {attendanceMode === 'IP_WHITELIST' && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-5">
          <h3 className="text-sm font-semibold text-blue-900">IP Whitelist Setup</h3>
          <p className="mt-2 text-sm text-blue-800">
            The employee will use personal self-service attendance from an approved office network.
          </p>
          <p className="mt-3 text-sm text-blue-800">
            Configured office networks: <strong>{networks?.length ?? 0}</strong>
          </p>
          <p className="mt-2 text-xs text-blue-700">
            No face registration is required for this mode during onboarding.
          </p>
        </div>
      )}

      {attendanceMode === 'GEO_FENCE' && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <h3 className="text-sm font-semibold text-emerald-900">Geo-Fence Setup</h3>
          <p className="mt-2 text-sm text-emerald-800">
            The employee will use personal self-service attendance from inside an approved office radius.
          </p>
          <p className="mt-3 text-sm text-emerald-800">
            Configured office locations: <strong>{locations?.length ?? 0}</strong>
          </p>
          <p className="mt-2 text-xs text-emerald-700">
            No face registration is required for this mode during onboarding.
          </p>
        </div>
      )}

      {attendanceMode === 'KIOSK' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="text-sm font-semibold text-amber-900">Kiosk Setup — Face Registration</h3>
          <p className="mt-2 text-sm text-amber-800">
            Kiosk attendance requires a registered face during onboarding. Ask the employee to face the camera and capture a live photo.
          </p>

          <div className="mt-4">
            {cameraState === 'idle' && (
              <div className="flex items-center gap-4">
                <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200 bg-white">
                  <span className="px-3 text-center text-xs text-amber-700">No face captured yet</span>
                </div>
                <div className="space-y-3">
                  {cameraError && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{cameraError}</p>
                  )}
                  <Button type="button" variant="secondary" onClick={() => void startCamera()}>
                    Open Camera
                  </Button>
                  <p className="text-xs text-amber-700">
                    Ask the employee to sit in front of the camera, then click Open Camera.
                  </p>
                </div>
              </div>
            )}

            {cameraState === 'capturing' && (
              <div className="space-y-3">
                <div className="relative overflow-hidden rounded-xl bg-black">
                  <video ref={videoRef} autoPlay muted playsInline className="aspect-[4/3] w-full object-cover" />
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <defs>
                        <mask id="add-cutout">
                          <rect width="100" height="100" fill="white" />
                          <ellipse cx="50" cy="47" rx="28" ry="34" fill="black" />
                        </mask>
                      </defs>
                      <rect width="100" height="100" fill="rgba(0,0,0,0.45)" mask="url(#add-cutout)" />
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
                <div className="flex gap-3">
                  <Button type="button" onClick={capture}>Capture Photo</Button>
                  <Button type="button" variant="secondary" onClick={cancelCamera}>Cancel</Button>
                </div>
              </div>
            )}

            {cameraState === 'preview' && facePreview && (
              <div className="space-y-3">
                <canvas ref={canvasRef} className="hidden" />
                <div className="flex items-start gap-4">
                  <img src={facePreview} alt="Captured face" className="h-32 w-32 rounded-xl border border-gray-200 object-cover shadow-sm" />
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium text-green-800">Photo captured</p>
                    <p className="text-xs text-amber-700">
                      Face looks clear? Click Continue to proceed. Otherwise retake.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button type="button" variant="secondary" onClick={() => void retakeCamera()}>Retake</Button>
                  <Button type="button" variant="ghost" onClick={cancelCamera}>Clear</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const renderReviewStep = () => {
    const values = getValues();

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Review & Create</h2>
          <p className="mt-1 text-sm text-gray-500">
            Confirm the onboarding setup before the employee record is created.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
            <h3 className="text-sm font-semibold text-gray-900">Employee Summary</h3>
            <dl className="mt-3 space-y-2 text-sm text-gray-700">
              <div className="flex justify-between gap-4"><dt>Name</dt><dd>{values.firstName} {values.lastName}</dd></div>
              <div className="flex justify-between gap-4"><dt>Employee Code</dt><dd>{values.employeeCode}</dd></div>
              <div className="flex justify-between gap-4"><dt>Email</dt><dd>{values.email || '-'}</dd></div>
              <div className="flex justify-between gap-4"><dt>Department</dt><dd>{selectedDepartmentName}</dd></div>
              <div className="flex justify-between gap-4"><dt>Joining Date</dt><dd>{values.joiningDate}</dd></div>
              <div className="flex justify-between gap-4"><dt>Date of Birth</dt><dd>{values.dateOfBirth || '-'}</dd></div>
              <div className="flex justify-between gap-4"><dt>Employment Type</dt><dd>{values.employmentType.replace(/_/g, ' ')}</dd></div>
            </dl>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-5">
            <h3 className="text-sm font-semibold text-gray-900">Attendance Summary</h3>
            <dl className="mt-3 space-y-2 text-sm text-gray-700">
              <div className="flex justify-between gap-4"><dt>Mode</dt><dd>{values.attendanceMode.replace(/_/g, ' ')}</dd></div>
              {values.attendanceMode === 'IP_WHITELIST' && (
                <div className="flex justify-between gap-4"><dt>Approved Networks</dt><dd>{networks?.length ?? 0}</dd></div>
              )}
              {values.attendanceMode === 'GEO_FENCE' && (
                <div className="flex justify-between gap-4"><dt>Approved Locations</dt><dd>{locations?.length ?? 0}</dd></div>
              )}
              {values.attendanceMode === 'KIOSK' && (
                <>
                  <div className="flex justify-between gap-4"><dt>Face Registration</dt><dd>{facePreview ? 'Ready' : 'Missing'}</dd></div>
                  <div className="flex justify-between gap-4"><dt>Shared Kiosk Rule</dt><dd>Mandatory face for every action</dd></div>
                </>
              )}
            </dl>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">
          The wizard will create the employee, provision the linked user account, and for kiosk attendance it will register the face and finish onboarding in <strong>KIOSK</strong> mode in one flow.
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Add Employee</h1>
          <p className="mt-1 text-sm text-gray-500">
            Enterprise onboarding wizard for identity, attendance setup, and final review.
          </p>
        </div>
      </div>

      {renderStepIndicator()}

      <form onSubmit={handleSubmit(onSubmit)} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        {step === 0 && renderEmployeeDetailsStep()}
        {step === 1 && renderAttendanceStep()}
        {step === 2 && renderReviewStep()}

        <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-gray-100 pt-5">
          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => navigate('/employees')}>
              Cancel
            </Button>
            {step > 0 && (
              <Button type="button" variant="secondary" onClick={previousStep}>
                Back
              </Button>
            )}
          </div>

          <div className="flex gap-3">
            {step < 2 ? (
              <Button type="button" onClick={() => void nextStep()}>
                Continue
              </Button>
            ) : (
              <Button type="submit" disabled={isLoading || (attendanceMode === 'KIOSK' && !facePreview)}>
                {isLoading ? 'Creating...' : 'Create Employee'}
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

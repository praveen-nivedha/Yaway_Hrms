import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';
import type { ApiResponse } from '@/types';

type KioskInfo = {
  id: string;
  label: string;
  registeredAt: string;
};

type KioskSessionInfo = KioskInfo & {
  sessionId: string;
  sessionSecret: string;
  clientDeviceId: string;
  expiresAt: string;
};

type StoredKioskSession = {
  sessionId: string;
  sessionSecret: string;
  clientDeviceId: string;
  expiresAt: string;
  kiosk: KioskInfo;
};

type KioskEmployee = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  departmentName: string | null;
  kioskReady: boolean;
  guidance: string;
  todayStatus: 'NOT_CHECKED_IN' | 'CHECKED_IN' | 'CHECKED_OUT';
};

type KioskAttendanceResult = {
  action: 'CHECK_IN' | 'CHECK_OUT';
  message: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
  };
  attendance: {
    id: string;
    status: string;
    checkIn?: string | null;
    checkOut?: string | null;
    workedMinutes: number;
  };
  kiosk: {
    id: string;
    label: string;
  };
};

const SESSION_STORAGE_KEY = 'yaway-kiosk-session';
const DEVICE_STORAGE_KEY = 'yaway-kiosk-client-device-id';

async function kioskRequest<T>(path: string, body: Record<string, unknown>) {
  const response = await fetch(`/api/attendance/kiosk/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiResponse<T>
    | { message?: string | string[] }
    | null;

  if (!response.ok) {
    const message =
      payload && 'message' in payload
        ? payload.message
        : 'Request failed';
    throw new Error(Array.isArray(message) ? message[0] : message);
  }

  if (!payload || !('data' in payload)) {
    throw new Error('Unexpected kiosk response');
  }

  return payload.data;
}

function getOrCreateClientDeviceId() {
  const existing = localStorage.getItem(DEVICE_STORAGE_KEY);
  if (existing) return existing;

  const generated =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `kiosk-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  localStorage.setItem(DEVICE_STORAGE_KEY, generated);
  return generated;
}

function buildClientLabel() {
  const platform = navigator.platform || 'Unknown Platform';
  const language = navigator.language || 'en';
  return `Android Kiosk Shell | ${platform} | ${language}`;
}

function formatWorkedMinutes(minutes: number) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function KioskAttendancePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const wakeLockRef = useRef<any>(null);

  const [activationCodeInput, setActivationCodeInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [session, setSession] = useState<StoredKioskSession | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [employee, setEmployee] = useState<KioskEmployee | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [submitting, setSubmitting] = useState<'CHECK_IN' | 'CHECK_OUT' | null>(
    null,
  );
  const [lastResult, setLastResult] = useState<KioskAttendanceResult | null>(
    null,
  );
  const [syncingSession, setSyncingSession] = useState(false);

  const clientDeviceId =
    typeof window === 'undefined' ? '' : getOrCreateClientDeviceId();

  const canCaptureFace = !!session && cameraReady && !cameraError;
  const cleanedEmployeeCode = employeeCode.trim().toUpperCase();

  const cameraHint = useMemo(() => {
    if (cameraError) return cameraError;
    if (!session) return 'Activate this kiosk to start the front camera.';
    if (!cameraReady) return 'Starting front camera...';
    return 'Front camera is live. Ask the employee to look directly at the screen.';
  }, [cameraError, cameraReady, session]);

  const clearResetTimer = () => {
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  };

  const persistSession = (nextSession: StoredKioskSession | null) => {
    if (!nextSession) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(nextSession));
  };

  const resetEmployeeFlow = useCallback(() => {
    clearResetTimer();
    setEmployeeCode('');
    setEmployee(null);
    setLastResult(null);
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('This browser does not support camera access.');
      return;
    }

    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraReady(true);
    } catch {
      setCameraError(
        'Camera access was blocked. Allow camera permission on this Android kiosk and retry.',
      );
    }
  }, [stopCamera]);

  const requestWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator) || !session) return;
    try {
      wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
    } catch {
      // Ignore wake lock failures; kiosk still functions.
    }
  }, [session]);

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLockRef.current?.release?.();
    } catch {
      // Ignore release failures.
    } finally {
      wakeLockRef.current = null;
    }
  }, []);

  const hydrateSession = useCallback((data: KioskSessionInfo) => {
    const nextSession: StoredKioskSession = {
      sessionId: data.sessionId,
      sessionSecret: data.sessionSecret,
      clientDeviceId: data.clientDeviceId,
      expiresAt: data.expiresAt,
      kiosk: {
        id: data.id,
        label: data.label,
        registeredAt: data.registeredAt,
      },
    };
    setSession(nextSession);
    persistSession(nextSession);
    setActivationCodeInput('');
    return nextSession;
  }, []);

  const activateKiosk = useCallback(
    async (activationCode: string) => {
      setActivating(true);
      try {
        const kioskInfo = await kioskRequest<KioskSessionInfo>('activate', {
          deviceToken: activationCode,
          clientDeviceId,
          clientLabel: buildClientLabel(),
        });
        hydrateSession(kioskInfo);
        toast.success(`Kiosk ${kioskInfo.label} is ready`);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to activate kiosk';
        setSession(null);
        persistSession(null);
        toast.error(message);
      } finally {
        setActivating(false);
      }
    },
    [clientDeviceId, hydrateSession],
  );

  const syncSession = useCallback(async () => {
    const rawSession = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!rawSession) return;

    let parsed: StoredKioskSession | null = null;
    try {
      parsed = JSON.parse(rawSession) as StoredKioskSession;
    } catch {
      persistSession(null);
      return;
    }

    setSyncingSession(true);
    try {
      const kioskInfo = await kioskRequest<KioskSessionInfo>('status', {
        sessionId: parsed.sessionId,
        sessionSecret: parsed.sessionSecret,
        clientDeviceId: parsed.clientDeviceId,
      });
      hydrateSession({
        ...kioskInfo,
        sessionSecret: parsed.sessionSecret,
      });
    } catch {
      setSession(null);
      persistSession(null);
    } finally {
      setSyncingSession(false);
    }
  }, [hydrateSession]);

  useEffect(() => {
    void syncSession();
  }, [syncSession]);

  useEffect(() => {
    if (session) {
      void startCamera();
      void requestWakeLock();
      return;
    }
    stopCamera();
    setCameraError('');
    void releaseWakeLock();
  }, [releaseWakeLock, requestWakeLock, session, startCamera, stopCamera]);

  useEffect(() => () => {
    clearResetTimer();
    stopCamera();
    void releaseWakeLock();
  }, [releaseWakeLock, stopCamera]);

  const captureFaceImage = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      throw new Error('Camera is not ready yet. Wait a moment and retry.');
    }

    const maxCaptureWidth = 640;
    const scale = Math.min(1, maxCaptureWidth / video.videoWidth);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Unable to access capture canvas.');
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.75);
  };

  const handleActivation = async (event: React.FormEvent) => {
    event.preventDefault();
    const activationCode = activationCodeInput.trim();
    if (!activationCode) {
      toast.error('Enter the kiosk activation code');
      return;
    }
    await activateKiosk(activationCode);
  };

  const handleLookup = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!session) {
      toast.error('Activate the kiosk first');
      return;
    }
    if (!cleanedEmployeeCode) {
      toast.error('Enter the employee code');
      return;
    }

    setLookingUp(true);
    setLastResult(null);
    try {
      const result = await kioskRequest<KioskEmployee>('employee', {
        sessionId: session.sessionId,
        sessionSecret: session.sessionSecret,
        clientDeviceId: session.clientDeviceId,
        employeeCode: cleanedEmployeeCode,
      });
      setEmployee(result);
      if (!result.kioskReady) {
        toast.error(result.guidance);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to find employee';
      setEmployee(null);
      toast.error(message);
    } finally {
      setLookingUp(false);
    }
  };

  const handleAttendance = async (action: 'CHECK_IN' | 'CHECK_OUT') => {
    if (!session || !employee) {
      toast.error('Find the employee first');
      return;
    }
    if (!employee.kioskReady) {
      toast.error(employee.guidance);
      return;
    }
    if (!canCaptureFace) {
      toast.error(cameraHint);
      return;
    }

    setSubmitting(action);
    try {
      const faceImage = captureFaceImage();
      const result = await kioskRequest<KioskAttendanceResult>('action', {
        sessionId: session.sessionId,
        sessionSecret: session.sessionSecret,
        clientDeviceId: session.clientDeviceId,
        employeeCode: employee.employeeCode,
        action,
        faceImage,
      });
      setLastResult(result);
      toast.success(result.message);
      clearResetTimer();
      resetTimerRef.current = window.setTimeout(() => {
        resetEmployeeFlow();
      }, 4000);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Attendance failed';
      toast.error(message);
    } finally {
      setSubmitting(null);
    }
  };

  const clearKiosk = async () => {
    clearResetTimer();
    const currentSession = session;
    setSession(null);
    setEmployee(null);
    setEmployeeCode('');
    setLastResult(null);
    setActivationCodeInput('');
    persistSession(null);

    if (!currentSession) return;

    try {
      await kioskRequest('deactivate', {
        sessionId: currentSession.sessionId,
        sessionSecret: currentSession.sessionSecret,
        clientDeviceId: currentSession.clientDeviceId,
      });
    } catch {
      // If the session is already invalid, local cleanup is enough.
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 px-4 py-6 sm:px-6">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-6xl flex-col gap-6">
        <div className="rounded-2xl bg-[#1E3A5F] px-6 py-5 text-white shadow-lg">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.2em] text-blue-100">
                Shared Attendance Kiosk
              </p>
              <h1 className="mt-2 text-3xl font-semibold">
                Device-Bound Face Kiosk
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-blue-100">
                Activate once with the kiosk code, then this Android kiosk runs on a
                bound session. Employee attendance uses employee code and live face
                verification for both check-in and check-out.
              </p>
            </div>
            {session && (
              <div className="rounded-xl bg-white/10 px-4 py-3 text-sm backdrop-blur-sm">
                <div className="font-medium">{session.kiosk.label}</div>
                <div className="text-blue-100">Bound Android kiosk session</div>
              </div>
            )}
          </div>
        </div>

        <div className="grid flex-1 gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Kiosk Device
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  This kiosk uses a device-bound session after activation. The
                  activation code is never needed during employee attendance.
                </p>
              </div>
              {session && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void clearKiosk()}
                >
                  Clear Kiosk
                </Button>
              )}
            </div>

            {!session ? (
              <form
                className="mt-5 flex flex-col gap-3 sm:flex-row"
                onSubmit={handleActivation}
              >
                <div className="flex-1">
                  <Input
                    label="Kiosk Activation Code"
                    value={activationCodeInput}
                    onChange={(event) => setActivationCodeInput(event.target.value)}
                    placeholder="registered-kiosk-code"
                    autoComplete="off"
                  />
                </div>
                <div className="sm:pt-7">
                  <Button type="submit" disabled={activating || syncingSession}>
                    {activating ? 'Activating...' : 'Activate Kiosk'}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">
                <div className="font-medium">This kiosk is bound to this device session.</div>
                <p className="mt-1 text-green-800">
                  Employees should only enter their employee code and complete the
                  live face scan. The activation code is hidden and is not used in
                  daily attendance.
                </p>
                <p className="mt-2 text-xs text-green-700">
                  Session expires on {new Date(session.expiresAt).toLocaleString('en-IN')}.
                </p>
              </div>
            )}

            <div className="mt-6 rounded-2xl bg-gray-950 p-4 text-white">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-medium text-gray-100">Front Camera</h3>
                  <p className="mt-1 text-xs text-gray-400">{cameraHint}</p>
                </div>
                {!cameraReady && session && !cameraError && <Spinner />}
              </div>

              <div className="relative mt-4 overflow-hidden rounded-2xl bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="aspect-[4/3] w-full object-cover"
                  style={{ transform: 'scaleX(-1)' }}
                />
                {cameraReady && (
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    {/* Dark vignette outside the oval */}
                    <svg
                      className="absolute inset-0 h-full w-full"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <mask id="face-cutout">
                          <rect width="100" height="100" fill="white" />
                          <ellipse cx="50" cy="47" rx="28" ry="34" fill="black" />
                        </mask>
                      </defs>
                      <rect
                        width="100"
                        height="100"
                        fill="rgba(0,0,0,0.45)"
                        mask="url(#face-cutout)"
                      />
                    </svg>
                    {/* Animated oval border */}
                    <svg
                      className="absolute inset-0 h-full w-full"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                    >
                      <ellipse
                        cx="50"
                        cy="47"
                        rx="28"
                        ry="34"
                        fill="none"
                        stroke="rgba(255,255,255,0.85)"
                        strokeWidth="0.8"
                        strokeDasharray="4 2"
                      >
                        <animate
                          attributeName="stroke-opacity"
                          values="0.5;1;0.5"
                          dur="2s"
                          repeatCount="indefinite"
                        />
                      </ellipse>
                    </svg>
                    {/* Corner tick marks at oval edge */}
                    <svg
                      className="absolute inset-0 h-full w-full"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                    >
                      {/* top */}
                      <line x1="50" y1="11" x2="50" y2="16" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
                      {/* bottom */}
                      <line x1="50" y1="78" x2="50" y2="83" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
                      {/* left */}
                      <line x1="21" y1="47" x2="26" y2="47" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
                      {/* right */}
                      <line x1="74" y1="47" x2="79" y2="47" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                    {/* Label */}
                    <span className="absolute bottom-3 left-0 right-0 text-center text-xs font-medium text-white/80 tracking-wide">
                      Align face inside the oval
                    </span>
                  </div>
                )}
              </div>
              <canvas ref={canvasRef} className="hidden" />
            </div>
          </section>

          <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-200">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Employee Attendance
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Enter the employee code, confirm the employee, then capture a live
                face scan for check-in or check-out.
              </p>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleLookup}>
              <Input
                label="Employee Code"
                value={employeeCode}
                onChange={(event) => setEmployeeCode(event.target.value.toUpperCase())}
                placeholder="EMP001"
                autoCapitalize="characters"
                autoComplete="off"
              />
              <div className="flex gap-3">
                <Button type="submit" disabled={lookingUp || !session}>
                  {lookingUp ? 'Finding...' : 'Find Employee'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={resetEmployeeFlow}
                >
                  Reset
                </Button>
              </div>
            </form>

            <div className="mt-6 space-y-4">
              {employee ? (
                <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold text-gray-900">
                        {employee.firstName} {employee.lastName}
                      </p>
                      <p className="text-sm text-gray-500">
                        {employee.employeeCode}
                        {employee.departmentName
                          ? ` | ${employee.departmentName}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                        employee.kioskReady ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {employee.kioskReady ? 'Kiosk Ready' : 'Needs HR'}
                      </span>
                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                        employee.todayStatus === 'CHECKED_OUT' ? 'bg-gray-100 text-gray-600' :
                        employee.todayStatus === 'CHECKED_IN' ? 'bg-blue-100 text-blue-700' :
                        'bg-gray-50 text-gray-400'
                      }`}>
                        {employee.todayStatus === 'CHECKED_OUT' ? 'Done for today' :
                         employee.todayStatus === 'CHECKED_IN' ? 'Checked in' :
                         'Not checked in'}
                      </span>
                    </div>
                  </div>
                  <p className="mt-3 text-sm text-gray-600">{employee.guidance}</p>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-5 text-sm text-gray-500">
                  No employee selected yet.
                </div>
              )}

              {lastResult && (
                <div className="rounded-2xl border border-green-200 bg-green-50 p-4">
                  <p className="text-sm font-medium text-green-800">
                    {lastResult.message}
                  </p>
                  <p className="mt-1 text-sm text-green-700">
                    {lastResult.employee.firstName} {lastResult.employee.lastName}{' '}
                    ({lastResult.employee.employeeCode})
                  </p>
                  {lastResult.action === 'CHECK_OUT' && (
                    <div className="mt-2 flex items-center gap-3">
                      <p className="text-xs text-green-700">
                        Worked: {formatWorkedMinutes(lastResult.attendance.workedMinutes)}
                      </p>
                      {lastResult.attendance.status && (
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          lastResult.attendance.status === 'PRESENT'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {lastResult.attendance.status === 'HALF_DAY' ? 'Half Day' : 'Full Day'}
                        </span>
                      )}
                    </div>
                  )}
                  {lastResult.action === 'CHECK_IN' && lastResult.attendance.checkIn && (
                    <p className="mt-1 text-xs text-green-700">
                      Checked in at {new Date(lastResult.attendance.checkIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Button
                size="lg"
                disabled={
                  submitting !== null ||
                  !employee?.kioskReady ||
                  !canCaptureFace ||
                  employee?.todayStatus === 'CHECKED_IN' ||
                  employee?.todayStatus === 'CHECKED_OUT'
                }
                onClick={() => void handleAttendance('CHECK_IN')}
              >
                {submitting === 'CHECK_IN' ? 'Checking in...' : 'Check In'}
              </Button>
              <Button
                size="lg"
                variant={employee?.todayStatus === 'CHECKED_IN' ? 'danger' : 'secondary'}
                disabled={
                  submitting !== null ||
                  !employee?.kioskReady ||
                  !canCaptureFace ||
                  employee?.todayStatus === 'NOT_CHECKED_IN' ||
                  employee?.todayStatus === 'CHECKED_OUT'
                }
                onClick={() => void handleAttendance('CHECK_OUT')}
              >
                {submitting === 'CHECK_OUT' ? 'Checking out...' : 'Check Out'}
              </Button>
            </div>
            {employee?.todayStatus === 'CHECKED_OUT' && (
              <p className="mt-3 text-center text-xs text-gray-500">
                Attendance already completed for today
              </p>
            )}

            <div className="mt-6 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
              Face scan is mandatory for every kiosk action. If the employee has
              no face registration or face verification fails, stop and contact HR.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

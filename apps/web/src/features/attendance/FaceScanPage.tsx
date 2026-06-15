import { useState } from 'react';
import { format } from 'date-fns';
import { toast } from 'react-toastify';
import { useAuth } from '@/hooks/useAuth';
import { useGetEmployeeQuery } from '@/features/employees/employeesApi';
import {
  useCheckInMutation,
  useCheckOutMutation,
  useGetMyAttendanceQuery,
  useGetTodayStatusQuery,
} from './attendanceApi';
import { useGetEmployeeShiftQuery } from '@/features/shifts/shiftsApi';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import Table from '@/components/ui/Table';
import CheckInTimer from './CheckInTimer';

type AttendancePayload = {
  lat?: number;
  lng?: number;
};

function getCurrentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not available in this browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      () => reject(new Error('Location permission is required for geo-fence attendance')),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
}

export default function FaceScanPage() {
  const { user } = useAuth();
  const employeeId = user?.employeeId ?? '';
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [acquiringGps, setAcquiringGps] = useState(false);
  const [checkIn, { isLoading: checkingIn }] = useCheckInMutation();
  const [checkOut, { isLoading: checkingOut }] = useCheckOutMutation();
  const { data: employee, isLoading: loadingEmployee } = useGetEmployeeQuery(employeeId, {
    skip: !employeeId,
  });
  const { data: todayStatus, isLoading: loadingStatus, refetch } = useGetTodayStatusQuery();
  const { data: attendance, isLoading: loadingHistory } = useGetMyAttendanceQuery({ month, employeeId: employeeId || undefined });
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data: shiftAssignment } = useGetEmployeeShiftQuery(
    { employeeId, date: today },
    { skip: !employeeId },
  );

  const attendanceMode = employee?.attendanceMode ?? 'IP_WHITELIST';
  const isCheckedIn = todayStatus?.checkIn && !todayStatus?.checkOut;
  const isCheckedOut = !!todayStatus?.checkOut;

  const statusColor: Record<string, 'green' | 'red' | 'yellow' | 'blue' | 'orange'> = {
    PRESENT: 'green',
    ABSENT: 'red',
    HALF_DAY: 'yellow',
    ON_LEAVE: 'blue',
    INCOMPLETE: 'orange',
  };

  const statusLabel: Record<string, string> = {
    PRESENT: 'Present',
    ABSENT: 'Absent',
    HALF_DAY: 'Half Day',
    ON_LEAVE: 'On Leave',
    INCOMPLETE: 'Incomplete',
  };

  const columns = [
    {
      key: 'date',
      header: 'Date',
      render: (row: any) => new Date(row.date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: any) => (
        <Badge label={statusLabel[row.status] ?? row.status} variant={statusColor[row.status] ?? 'gray'} />
      ),
    },
    {
      key: 'checkIn',
      header: 'Check In',
      render: (row: any) =>
        row.checkIn
          ? new Date(row.checkIn).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Asia/Kolkata',
            })
          : '-',
    },
    {
      key: 'checkOut',
      header: 'Check Out',
      render: (row: any) =>
        row.checkOut
          ? new Date(row.checkOut).toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'Asia/Kolkata',
            })
          : '-',
    },
    {
      key: 'workedMinutes',
      header: 'Hours',
      render: (row: any) => `${Math.floor(row.workedMinutes / 60)}h ${row.workedMinutes % 60}m`,
    },
  ];

  const resolveCheckInPayload = async (): Promise<AttendancePayload> => {
    if (attendanceMode === 'GEO_FENCE') {
      setAcquiringGps(true);
      try {
        return await getCurrentPosition();
      } finally {
        setAcquiringGps(false);
      }
    }

    return {};
  };

  const handleCheckIn = async () => {
    if (attendanceMode === 'KIOSK') {
      toast.error('Use an approved kiosk device for kiosk attendance');
      return;
    }
    try {
      const payload = await resolveCheckInPayload();
      await checkIn(payload).unwrap();
      toast.success('Checked in successfully');
      refetch();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Check-in failed';
      toast.error(message);
    }
  };

  const handleCheckOut = async () => {
    if (attendanceMode === 'KIOSK') {
      toast.error('Use an approved kiosk device for kiosk attendance');
      return;
    }
    try {
      await checkOut().unwrap();
      toast.success('Checked out successfully');
      refetch();
    } catch {
      toast.error('Check-out failed');
    }
  };

  if (loadingEmployee || loadingStatus) {
    return <Spinner />;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Attendance</h1>
        <p className="mt-1 text-sm text-gray-500">{user?.email}</p>
      </div>

      {shiftAssignment?.shiftType && (
        <div className="rounded-lg border border-gray-200 bg-white p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-gray-500 uppercase tracking-wide">Today's Shift</div>
            <div className="mt-0.5 text-sm font-semibold text-gray-900">{shiftAssignment.shiftType.name}</div>
          </div>
          <div className="text-sm text-gray-600">
            {shiftAssignment.shiftType.startTime} – {shiftAssignment.shiftType.endTime}
          </div>
        </div>
      )}

      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-gray-800">Attendance Mode</div>
            <p className="mt-1 text-sm text-gray-500">
              {attendanceMode === 'IP_WHITELIST' &&
                'Check-in is validated against your current network IP.'}
              {attendanceMode === 'GEO_FENCE' &&
                'Check-in uses your live browser location and must be inside a configured office radius.'}
              {attendanceMode === 'KIOSK' &&
                'Attendance is managed from an approved shared kiosk with live face verification.'}
            </p>
          </div>
          <Badge label={attendanceMode} variant="blue" />
        </div>

        <div className="mt-6 rounded-lg bg-gray-50 p-5 text-center">
          {isCheckedIn && todayStatus?.checkIn ? (
            <CheckInTimer checkInTime={todayStatus.checkIn} />
          ) : isCheckedOut ? (
            <div>
              {todayStatus?.status === 'INCOMPLETE' ? (
                <p className="text-sm font-medium text-orange-700">Check-out missed — attendance marked Incomplete</p>
              ) : (
                <p className="text-sm font-medium text-green-700">Attendance complete for today</p>
              )}
              <p className="text-xs text-gray-400 mt-1">
                {Math.floor((todayStatus as any).workedMinutes / 60)}h {(todayStatus as any).workedMinutes % 60}m worked
              </p>
            </div>
          ) : (
            <p className="text-sm text-gray-400">Not checked in yet</p>
          )}

          {attendanceMode === 'KIOSK' && !isCheckedIn && (
            <div className="mx-auto mt-5 max-w-xl rounded-lg border border-amber-200 bg-amber-50 p-4 text-left">
              <p className="text-sm font-medium text-amber-900">Kiosk Attendance Required</p>
              <p className="mt-2 text-sm text-amber-800">
                Personal self-service attendance is disabled for kiosk-mode employees.
                Use an approved shared kiosk device for both check-in and check-out.
                If your face is not registered or verification fails, contact HR.
              </p>
            </div>
          )}

          {acquiringGps && (
            <p className="mt-4 text-sm text-[#1E3A5F] animate-pulse">Acquiring GPS location...</p>
          )}

          <div className="mt-5 flex justify-center gap-4">
            {isCheckedOut ? null : !isCheckedIn ? (
              <Button
                onClick={handleCheckIn}
                disabled={checkingIn || acquiringGps || attendanceMode === 'KIOSK'}
              >
                {acquiringGps ? 'Getting location...' : checkingIn ? 'Checking in...' : 'Check In'}
              </Button>
            ) : (
              <Button
                variant="danger"
                onClick={handleCheckOut}
                disabled={checkingOut || attendanceMode === 'KIOSK'}
              >
                {checkingOut ? 'Checking out...' : 'Check Out'}
              </Button>
            )}
          </div>

          {todayStatus?.status && (
            <div className="mt-4">
              <Badge label={todayStatus.status} variant={statusColor[todayStatus.status] ?? 'gray'} />
            </div>
          )}
        </div>
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-gray-700">Attendance History</h2>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-1.5 text-sm"
          />
        </div>
        {loadingHistory ? <Spinner /> : <Table columns={columns} data={attendance ?? []} />}
      </section>
    </div>
  );
}

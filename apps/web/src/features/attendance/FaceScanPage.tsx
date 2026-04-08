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
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';
import Table from '@/components/ui/Table';
import CheckInTimer from './CheckInTimer';

type AttendancePayload = {
  lat?: number;
  lng?: number;
  deviceToken?: string;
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
  const [month] = useState(format(new Date(), 'yyyy-MM'));
  const [kioskToken, setKioskToken] = useState('');
  const [acquiringGps, setAcquiringGps] = useState(false);
  const [checkIn, { isLoading: checkingIn }] = useCheckInMutation();
  const [checkOut, { isLoading: checkingOut }] = useCheckOutMutation();
  const { data: employee, isLoading: loadingEmployee } = useGetEmployeeQuery(employeeId, {
    skip: !employeeId,
  });
  const { data: todayStatus, isLoading: loadingStatus, refetch } = useGetTodayStatusQuery();
  const { data: attendance, isLoading: loadingHistory } = useGetMyAttendanceQuery({ month });

  const attendanceMode = employee?.attendanceMode ?? 'IP_WHITELIST';
  const isCheckedIn = todayStatus?.checkIn && !todayStatus?.checkOut;

  const statusColor: Record<string, 'green' | 'red' | 'yellow' | 'blue'> = {
    PRESENT: 'green',
    ABSENT: 'red',
    HALF_DAY: 'yellow',
    ON_LEAVE: 'blue',
  };

  const columns = [
    {
      key: 'date',
      header: 'Date',
      render: (row: any) => new Date(row.date).toLocaleDateString('en-IN'),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: any) => (
        <Badge label={row.status} variant={statusColor[row.status] ?? 'gray'} />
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

    if (attendanceMode === 'KIOSK') {
      const trimmedToken = kioskToken.trim();
      if (!trimmedToken) {
        throw new Error('Enter the kiosk device token before checking in');
      }
      return { deviceToken: trimmedToken };
    }

    return {};
  };

  const handleCheckIn = async () => {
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
                'Check-in requires the device token from a registered kiosk.'}
            </p>
          </div>
          <Badge label={attendanceMode} variant="blue" />
        </div>

        <div className="mt-6 rounded-lg bg-gray-50 p-5 text-center">
          {isCheckedIn && todayStatus?.checkIn ? (
            <CheckInTimer checkInTime={todayStatus.checkIn} />
          ) : (
            <p className="text-sm text-gray-400">Not checked in yet</p>
          )}

          {attendanceMode === 'KIOSK' && !isCheckedIn && (
            <div className="mx-auto mt-5 max-w-sm">
              <Input
                label="Kiosk Device Token"
                type="password"
                value={kioskToken}
                onChange={(event) => setKioskToken(event.target.value)}
                placeholder="Enter the kiosk token"
                autoComplete="off"
              />
            </div>
          )}

          {acquiringGps && (
            <p className="mt-4 text-sm text-[#1E3A5F] animate-pulse">Acquiring GPS location...</p>
          )}

          <div className="mt-5 flex justify-center gap-4">
            {!isCheckedIn ? (
              <Button onClick={handleCheckIn} disabled={checkingIn || acquiringGps}>
                {acquiringGps ? 'Getting location...' : checkingIn ? 'Checking in...' : 'Check In'}
              </Button>
            ) : (
              <Button variant="danger" onClick={handleCheckOut} disabled={checkingOut}>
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
        <h2 className="mb-3 text-base font-semibold text-gray-700">This Month</h2>
        {loadingHistory ? <Spinner /> : <Table columns={columns} data={attendance ?? []} />}
      </section>
    </div>
  );
}

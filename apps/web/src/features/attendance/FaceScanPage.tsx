import { useState } from 'react';
import { toast } from 'react-toastify';
import { useCheckInMutation, useCheckOutMutation, useGetTodayStatusQuery, useGetMyAttendanceQuery } from './attendanceApi';
import { useAuth } from '@/hooks/useAuth';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Spinner from '@/components/ui/Spinner';
import CheckInTimer from './CheckInTimer';
import { format } from 'date-fns';
import Table from '@/components/ui/Table';

export default function FaceScanPage() {
  const { user } = useAuth();
  const [month] = useState(format(new Date(), 'yyyy-MM'));
  const { data: todayStatus, isLoading: loadingStatus, refetch } = useGetTodayStatusQuery();
  const { data: attendance, isLoading: loadingHistory } = useGetMyAttendanceQuery({ month });
  const [checkIn, { isLoading: checkingIn }] = useCheckInMutation();
  const [checkOut, { isLoading: checkingOut }] = useCheckOutMutation();

  const handleCheckIn = async () => {
    try {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            await checkIn({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }).unwrap();
            toast.success('Checked in successfully');
            refetch();
          },
          async () => {
            await checkIn({}).unwrap();
            toast.success('Checked in successfully');
            refetch();
          },
        );
      } else {
        await checkIn({}).unwrap();
        toast.success('Checked in successfully');
        refetch();
      }
    } catch {
      toast.error('Check-in failed');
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

  const statusColor: Record<string, 'green' | 'red' | 'yellow' | 'blue'> = {
    PRESENT: 'green', ABSENT: 'red', HALF_DAY: 'yellow', ON_LEAVE: 'blue',
  };

  const columns = [
    { key: 'date', header: 'Date', render: (r: any) => new Date(r.date).toLocaleDateString('en-IN') },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status} variant={statusColor[r.status] ?? 'gray'} /> },
    { key: 'checkIn', header: 'Check In', render: (r: any) => r.checkIn ? new Date(r.checkIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-' },
    { key: 'checkOut', header: 'Check Out', render: (r: any) => r.checkOut ? new Date(r.checkOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-' },
    { key: 'workedMinutes', header: 'Hours', render: (r: any) => `${Math.floor(r.workedMinutes / 60)}h ${r.workedMinutes % 60}m` },
  ];

  if (loadingStatus) return <Spinner />;

  const isCheckedIn = todayStatus?.checkIn && !todayStatus?.checkOut;

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Attendance — {user?.email}</h1>

      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6 text-center space-y-4">
        {isCheckedIn && todayStatus?.checkIn ? (
          <CheckInTimer checkInTime={todayStatus.checkIn} />
        ) : (
          <p className="text-gray-400 text-sm">Not checked in yet</p>
        )}

        <div className="flex justify-center gap-4 pt-2">
          {!isCheckedIn ? (
            <Button onClick={handleCheckIn} disabled={checkingIn}>
              {checkingIn ? 'Checking in...' : 'Check In'}
            </Button>
          ) : (
            <Button variant="danger" onClick={handleCheckOut} disabled={checkingOut}>
              {checkingOut ? 'Checking out...' : 'Check Out'}
            </Button>
          )}
        </div>

        {todayStatus?.status && (
          <div>
            <Badge label={todayStatus.status} variant={statusColor[todayStatus.status] ?? 'gray'} />
          </div>
        )}
      </div>

      <h2 className="text-base font-semibold text-gray-700 mb-3">This Month</h2>
      {loadingHistory ? <Spinner /> : <Table columns={columns} data={attendance ?? []} />}
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGetMyAttendanceQuery } from './attendanceApi';
import { useGetHolidaysQuery, useGetWorkweekQuery } from '@/features/leave/leaveApi';
import { useAuth } from '@/hooks/useAuth';
import Spinner from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  PRESENT:    { bg: 'bg-green-100',  text: 'text-green-700',  label: 'Present' },
  ABSENT:     { bg: 'bg-red-100',    text: 'text-red-700',    label: 'Absent' },
  HALF_DAY:   { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Half Day' },
  ON_LEAVE:   { bg: 'bg-blue-100',   text: 'text-blue-700',   label: 'On Leave' },
  INCOMPLETE: { bg: 'bg-orange-100', text: 'text-orange-700', label: 'Incomplete' },
};

function fmt(timeStr: string | null | undefined) {
  if (!timeStr) return '—';
  return new Date(timeStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
}

function fmtHours(minutes: number) {
  if (!minutes) return '—';
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default function EmployeeAttendanceCalendar() {
  const today = new Date();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const { data: records, isLoading: loadingAtt } = useGetMyAttendanceQuery(
    { month: monthStr, employeeId: user?.employeeId || undefined },
    { refetchOnMountOrArgChange: true, pollingInterval: 30000 },
  );
  const { data: holidays, isLoading: loadingHol } = useGetHolidaysQuery();
  const { data: workweek, isLoading: loadingWw } = useGetWorkweekQuery();

  const goBack = () => {
    setSelectedDate(null);
    if (month === 1) { setMonth(12); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  };
  const goForward = () => {
    setSelectedDate(null);
    if (month === 12) { setMonth(1); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  };

  // Full record map keyed by date string
  const attMap = new Map<string, any>();
  (records ?? []).forEach((r: any) => {
    attMap.set(new Date(r.date).toISOString().slice(0, 10), r);
  });

  const holidayMap = new Map<string, string>();
  (holidays ?? []).forEach((h: any) => {
    holidayMap.set(new Date(h.date).toISOString().slice(0, 10), h.name);
  });

  // Non-working days set: dayOfWeek numbers (0=Sun … 6=Sat). Default Sun+Sat if policy not set.
  const offDays = new Set<number>(
    workweek && workweek.length > 0
      ? workweek.filter((w: any) => !w.isWorkday).map((w: any) => w.dayOfWeek as number)
      : [0, 6],
  );

  // Calendar grid
  const firstDay = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayStr = today.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const selectedRecord = selectedDate ? attMap.get(selectedDate) : null;
  const selectedHoliday = selectedDate ? holidayMap.get(selectedDate) : null;

  // Summary counts
  const counts = { PRESENT: 0, ABSENT: 0, HALF_DAY: 0, ON_LEAVE: 0, INCOMPLETE: 0 };
  attMap.forEach((r) => { if (counts[r.status as keyof typeof counts] !== undefined) counts[r.status as keyof typeof counts]++; });
  const holCount = [...holidayMap.keys()].filter((d) => d.startsWith(monthStr)).length;

  // Count inferred absences: past working days (not today) with no attendance record, holiday, or off-day
  let inferredAbsentCount = 0;
  for (let d = 1; d <= new Date(year, month, 0).getDate(); d++) {
    const ds = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (ds >= todayStr || attMap.has(ds) || holidayMap.has(ds)) continue;
    const dow = new Date(ds + 'T12:00:00').getDay();
    if (!offDays.has(dow)) inferredAbsentCount++;
  }

  if (loadingAtt || loadingHol || loadingWw) return <Spinner />;

  return (
    <div className="max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">My Attendance</h1>
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded hover:bg-gray-100 text-gray-600 text-lg leading-none">‹</button>
          <span className="text-sm font-medium text-gray-800 w-36 text-center">{MONTHS[month - 1]} {year}</span>
          <button onClick={goForward} className="p-1.5 rounded hover:bg-gray-100 text-gray-600 text-lg leading-none">›</button>
        </div>
      </div>

      {/* Summary chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {([
          { label: 'Present',    count: counts.PRESENT,     color: 'bg-green-100 text-green-700' },
          { label: 'Absent',     count: counts.ABSENT + inferredAbsentCount,     color: 'bg-red-100 text-red-700' },
          { label: 'Half Day',   count: counts.HALF_DAY,   color: 'bg-yellow-100 text-yellow-700' },
          { label: 'On Leave',   count: counts.ON_LEAVE,   color: 'bg-blue-100 text-blue-700' },
          { label: 'Incomplete', count: counts.INCOMPLETE, color: 'bg-orange-100 text-orange-700' },
          { label: 'Holidays',   count: holCount,           color: 'bg-purple-100 text-purple-700' },
        ]).map(({ label, count, color }) => (
          <span key={label} className={`px-3 py-1 rounded-full text-xs font-medium ${color}`}>
            {label}: {count}
          </span>
        ))}
      </div>

      {/* Calendar */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-gray-100">
          {DAYS.map((d) => (
            <div key={d} className="py-2 text-center text-xs font-semibold text-gray-500 uppercase tracking-wide">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((day, idx) => {
            if (!day) return <div key={idx} className="h-20 border-b border-r border-gray-50 bg-gray-50/50" />;

            const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const record = attMap.get(dateStr);
            const status = record?.status;
            const holidayName = holidayMap.get(dateStr);
            const isToday = dateStr === todayStr;
            const isFuture = dateStr > todayStr;
            const isSelected = dateStr === selectedDate;
            const dow = (firstDay + (day - 1)) % 7;
            const isPastWorkday = !isFuture && !isToday && !status && !holidayName && !offDays.has(dow);
            const displayStatus = status ?? (isPastWorkday ? 'ABSENT' : undefined);
            const style = displayStatus ? STATUS_STYLE[displayStatus] : null;
            const isOffDay = offDays.has(dow) && !displayStatus && !holidayName;

            return (
              <button
                key={idx}
                onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                className={`h-20 border-b border-r border-gray-100 p-1.5 flex flex-col text-left w-full transition-all
                  ${isSelected ? 'ring-2 ring-inset ring-[#1E3A5F]' : ''}
                  ${holidayName ? 'bg-purple-50 hover:bg-purple-100' : style ? `${style.bg} hover:brightness-95` : isOffDay ? 'bg-slate-100 hover:bg-slate-200' : isFuture ? 'bg-white' : 'bg-gray-50 hover:bg-gray-100'}
                `}
              >
                <span className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full
                  ${isToday ? 'bg-[#1E3A5F] text-white' : style ? style.text : isOffDay ? 'text-slate-400' : 'text-gray-400'}
                `}>
                  {day}
                </span>

                <div className="flex flex-col gap-0.5 mt-1">
                  {holidayName && (
                    <span className="text-[9px] text-purple-600 font-medium leading-tight truncate" title={holidayName}>
                      {holidayName}
                    </span>
                  )}
                  {isOffDay && (
                    <span className="text-[9px] text-slate-400 font-medium leading-tight">Off</span>
                  )}
                  {displayStatus && (
                    <span className={`text-[9px] font-medium leading-tight ${style?.text}`}>
                      {style?.label}
                    </span>
                  )}
                  {record?.checkIn && (
                    <span className="text-[9px] text-gray-500 leading-tight">
                      {fmt(record.checkIn)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detail panel */}
      {selectedDate && (
        <div className="mt-3 bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-semibold text-gray-900">
                {new Date(selectedDate + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}
              </p>
              {selectedHoliday && (
                <p className="text-xs text-purple-600 font-medium mt-0.5">{selectedHoliday}</p>
              )}
            </div>
            {(() => {
              const panelStatus = selectedRecord?.status ?? (
                selectedDate && selectedDate < todayStr && !selectedHoliday && !offDays.has(new Date(selectedDate + 'T12:00:00').getDay())
                  ? 'ABSENT' : undefined
              );
              return panelStatus ? (
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_STYLE[panelStatus]?.bg} ${STATUS_STYLE[panelStatus]?.text}`}>
                  {STATUS_STYLE[panelStatus]?.label}
                </span>
              ) : null;
            })()}
          </div>

          {selectedRecord ? (
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="bg-gray-50 rounded-md p-2.5 text-center">
                <p className="text-[10px] text-gray-500 uppercase tracking-wide mb-1">Check In</p>
                <p className="text-sm font-semibold text-gray-800">{fmt(selectedRecord.checkIn)}</p>
              </div>
              <div className="bg-gray-50 rounded-md p-2.5 text-center">
                <p className="text-[10px] text-gray-500 uppercase tracking-wide mb-1">Check Out</p>
                <p className="text-sm font-semibold text-gray-800">{fmt(selectedRecord.checkOut)}</p>
              </div>
              <div className="bg-gray-50 rounded-md p-2.5 text-center">
                <p className="text-[10px] text-gray-500 uppercase tracking-wide mb-1">Hours</p>
                <p className="text-sm font-semibold text-gray-800">{fmtHours(selectedRecord.workedMinutes)}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-gray-400 mt-2">
              {selectedDate > todayStr
                ? 'Future date'
                : selectedHoliday
                ? 'Public holiday — no attendance required'
                : offDays.has(new Date((selectedDate ?? '') + 'T12:00:00').getDay())
                ? 'Non-working day'
                : 'Absent — no check-in recorded for this day'}
            </p>
          )}

          {selectedDate <= todayStr && !selectedHoliday && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate(`/my/attendance-correction?date=${selectedDate}`)}
              >
                Request Correction for this day
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-3">
        {Object.entries(STATUS_STYLE).map(([, { bg, text: _, label }]) => (
          <div key={label} className="flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded-sm ${bg}`} />
            <span className="text-xs text-gray-500">{label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-purple-50 border border-purple-200" />
          <span className="text-xs text-gray-500">Holiday</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-slate-100 border border-slate-200" />
          <span className="text-xs text-gray-500">Off</span>
        </div>
      </div>
    </div>
  );
}

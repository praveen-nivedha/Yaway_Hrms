import { useState, useEffect } from 'react';

interface CheckInTimerProps {
  checkInTime: string;
}

export default function CheckInTimer({ checkInTime }: CheckInTimerProps) {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    const update = () => {
      const start = new Date(checkInTime).getTime();
      const now = Date.now();
      const diff = Math.floor((now - start) / 1000);
      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      setElapsed(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [checkInTime]);

  return (
    <div className="text-center">
      <p className="text-sm text-gray-500 mb-1">Time worked today</p>
      <p className="text-3xl font-mono font-bold text-[#1E3A5F]">{elapsed}</p>
    </div>
  );
}

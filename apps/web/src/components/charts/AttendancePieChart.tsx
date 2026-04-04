import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from 'recharts';

interface AttendancePieChartProps {
  present: number;
  absent: number;
  onLeave: number;
}

export default function AttendancePieChart({ present, absent, onLeave }: AttendancePieChartProps) {
  const data = [
    { name: 'Present', value: present },
    { name: 'Absent', value: absent },
    { name: 'On Leave', value: onLeave },
  ].filter((d) => d.value > 0);

  const COLORS = ['#22c55e', '#ef4444', '#3b82f6'];

  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={(props) => `${props.name ?? ''} ${(((props.percent as number) ?? 0) * 100).toFixed(0)}%`}>
          {data.map((_entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, subMonths } from 'date-fns';

interface ExpenseBarChartProps {
  data?: { month: string; amount: number }[];
}

export default function ExpenseBarChart({ data }: ExpenseBarChartProps) {
  const defaultData = Array.from({ length: 6 }, (_, i) => ({
    month: format(subMonths(new Date(), 5 - i), 'MMM yy'),
    amount: Math.floor(Math.random() * 50000) + 10000,
  }));

  const chartData = data ?? defaultData;

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
        <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Expenses']} />
        <Bar dataKey="amount" fill="#1E3A5F" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

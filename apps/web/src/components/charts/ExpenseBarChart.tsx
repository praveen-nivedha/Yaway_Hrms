import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, subMonths } from 'date-fns';

interface ExpenseBarChartProps {
  data?: { month: string; amount: number }[];
}

export default function ExpenseBarChart({ data }: ExpenseBarChartProps) {
  const defaultAmounts = [18000, 24000, 21000, 32000, 28000, 36000];
  const defaultData = Array.from({ length: 6 }, (_, index) => ({
    month: format(subMonths(new Date(), 5 - index), 'MMM yy'),
    amount: defaultAmounts[index],
  }));

  const chartData = data ?? defaultData;

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 12 }} tickFormatter={(value) => `Rs ${(value / 1000).toFixed(0)}k`} />
        <Tooltip formatter={(value) => [`Rs ${Number(value).toLocaleString('en-IN')}`, 'Expenses']} />
        <Bar dataKey="amount" fill="#1E3A5F" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

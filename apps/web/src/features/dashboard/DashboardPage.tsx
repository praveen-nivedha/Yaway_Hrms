import { useGetDashboardStatsQuery } from './dashboardApi';
import { useGetEmployeesQuery } from '@/features/employees/employeesApi';
import { useGetLeaveRequestsQuery } from '@/features/leave/leaveApi';
import { useGetPayrollsQuery } from '@/features/payroll/payrollApi';
import AttendancePieChart from '@/components/charts/AttendancePieChart';
import ExpenseBarChart from '@/components/charts/ExpenseBarChart';
import Spinner from '@/components/ui/Spinner';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: string;
  color: string;
}

function StatCard({ title, value, icon, color }: StatCardProps) {
  return (
    <div className={`bg-white rounded-lg border border-gray-200 p-5`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-2xl">{icon}</span>
        <div className={`w-2 h-2 rounded-full ${color}`} />
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-sm text-gray-500 mt-1">{title}</p>
    </div>
  );
}

export default function DashboardPage() {
  const now = new Date();
  const { data: stats, isLoading: loadingStats } = useGetDashboardStatsQuery();
  const { data: employees, isLoading: loadingEmp } = useGetEmployeesQuery({});
  const { data: pendingLeave } = useGetLeaveRequestsQuery({ status: 'PENDING' });
  const { data: payrolls } = useGetPayrollsQuery({ month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` });

  if (loadingStats || loadingEmp) return <Spinner />;

  const present = stats?.present ?? 0;
  const absent = stats?.absent ?? 0;
  const onLeave = stats?.onLeave ?? 0;

  const approvedPayroll = (payrolls ?? []).filter((p: any) => p.status === 'APPROVED' || p.status === 'PAID');
  const totalPayroll = approvedPayroll.reduce((sum: number, p: any) => sum + (p.netSalary ?? 0), 0) / 100;

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard title="Total Employees" value={employees?.length ?? 0} icon="👥" color="bg-blue-500" />
        <StatCard title="Present Today" value={present} icon="✅" color="bg-green-500" />
        <StatCard title="Pending Leave Requests" value={pendingLeave?.length ?? 0} icon="📋" color="bg-yellow-500" />
        <StatCard
          title="Payroll This Month"
          value={`₹${totalPayroll.toLocaleString('en-IN')}`}
          icon="💰"
          color="bg-purple-500"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Today's Attendance Breakdown</h2>
          {present + absent + onLeave > 0 ? (
            <AttendancePieChart present={present} absent={absent} onLeave={onLeave} />
          ) : (
            <p className="text-gray-400 text-sm text-center py-8">No attendance data for today</p>
          )}
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Monthly Expenses (Last 6 Months)</h2>
          <ExpenseBarChart />
        </div>
      </div>
    </div>
  );
}

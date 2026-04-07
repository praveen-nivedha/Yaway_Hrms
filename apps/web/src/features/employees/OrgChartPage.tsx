import { useGetOrgTreeQuery } from './employeesApi';
import Spinner from '@/components/ui/Spinner';

interface OrgNode {
  id: string;
  firstName: string;
  lastName: string;
  employeeCode: string;
  department: { name: string } | null;
  user: { role: string } | null;
  reports: OrgNode[];
}

function OrgCard({ node }: { node: OrgNode }) {
  return (
    <div className="flex flex-col items-center">
      <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm text-center min-w-[160px]">
        <div className="text-sm font-semibold text-gray-900">
          {node.firstName} {node.lastName}
        </div>
        <div className="text-xs text-gray-500 mt-0.5">{node.employeeCode}</div>
        {node.department && (
          <div className="text-xs mt-1 font-medium" style={{ color: '#1E3A5F' }}>
            {node.department.name}
          </div>
        )}
        {node.user?.role && (
          <div className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600">
            {node.user.role.replace(/_/g, ' ')}
          </div>
        )}
      </div>

      {node.reports.length > 0 && (
        <div className="flex flex-col items-center">
          <div className="w-px h-6 bg-gray-300" />
          <div className="flex gap-8">
            {node.reports.map((child) => (
              <div key={child.id} className="flex flex-col items-center">
                <div className="w-px h-6 bg-gray-300" />
                <OrgCard node={child} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrgChartPage() {
  const { data: tree, isLoading } = useGetOrgTreeQuery();

  if (isLoading) return <Spinner />;

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Organisation Chart</h1>
      <div className="overflow-auto pb-8">
        <div className="flex gap-8 min-w-max px-4 pt-4">
          {(tree ?? []).map((root: OrgNode) => (
            <OrgCard key={root.id} node={root} />
          ))}
          {(!tree || tree.length === 0) && (
            <p className="text-sm text-gray-400">
              No hierarchy configured. Assign managers to employees to build the org chart.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

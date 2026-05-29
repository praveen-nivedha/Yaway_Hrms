import { Link } from 'react-router-dom';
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
  const hasChildren = node.reports.length > 0;
  const isOnly = node.reports.length === 1;

  return (
    <div className="flex flex-col items-center">
      {/* Card */}
      <Link to={`/employees/${node.id}`}>
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm text-center min-w-[160px] hover:border-[#1E3A5F] hover:shadow-md transition-all cursor-pointer">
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
      </Link>

      {hasChildren && (
        <div className="flex flex-col items-center w-full">
          {/* Stem down from parent to horizontal bar */}
          <div className="w-px h-5 bg-gray-300" />

          {/* Children row */}
          <div className="relative flex items-start">
            {/* Bridge: connects parent stem to the horizontal bar at the row center */}
            {node.reports.length > 1 && (
              <div className="absolute left-1/2 top-0 h-5 w-px -translate-x-1/2 bg-gray-300" />
            )}
            {node.reports.map((child, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === node.reports.length - 1;

              return (
                <div key={child.id} className="flex flex-col items-center">
                  {/* Horizontal connector + vertical drop */}
                  <div className="flex w-full items-end" style={{ height: '20px' }}>
                    {/* Left arm — invisible for first child */}
                    <div
                      className="flex-1 border-b border-gray-300"
                      style={{ visibility: isFirst && !isOnly ? 'hidden' : isOnly ? 'hidden' : undefined }}
                    />
                    {/* Vertical drop */}
                    <div className="w-px bg-gray-300 h-full" />
                    {/* Right arm — invisible for last child */}
                    <div
                      className="flex-1 border-b border-gray-300"
                      style={{ visibility: isLast && !isOnly ? 'hidden' : isOnly ? 'hidden' : undefined }}
                    />
                  </div>

                  {/* Child card with horizontal padding to create gap between siblings */}
                  <div className="px-4">
                    <OrgCard node={child} />
                  </div>
                </div>
              );
            })}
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
        <div className="flex gap-12 min-w-max px-4 pt-4">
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

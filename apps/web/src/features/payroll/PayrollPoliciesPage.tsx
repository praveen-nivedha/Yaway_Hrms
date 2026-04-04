import { useState } from 'react';
import { useGetPoliciesQuery } from './payrollApi';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';

export default function PayrollPoliciesPage() {
  const { data: policies, isLoading } = useGetPoliciesQuery();
  const [expanded, setExpanded] = useState<string | null>(null);

  if (isLoading) return <Spinner />;

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Payroll Policies</h1>
      <div className="space-y-3">
        {(policies ?? []).map((policy: any) => (
          <div key={policy.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <button
              onClick={() => setExpanded(expanded === policy.id ? null : policy.id)}
              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors text-left"
            >
              <div>
                <span className="font-medium text-gray-900">{policy.name}</span>
                <span className="ml-2">
                  <Badge label={policy.applicableTo ?? 'ALL'} variant="blue" />
                </span>
              </div>
              <span className="text-gray-400">{expanded === policy.id ? '▲' : '▼'}</span>
            </button>
            {expanded === policy.id && (
              <div className="border-t border-gray-100 p-4 bg-gray-50">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {policy.rules && Object.entries(policy.rules).map(([key, val]) => (
                    <div key={key}>
                      <span className="text-gray-500 capitalize">{key.replace(/_/g, ' ')}:</span>{' '}
                      <span className="font-medium">{String(val)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
        {(!policies || policies.length === 0) && (
          <p className="text-gray-400 text-sm text-center py-8">No policies configured</p>
        )}
      </div>
    </div>
  );
}

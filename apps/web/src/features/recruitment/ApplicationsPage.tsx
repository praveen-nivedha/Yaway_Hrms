import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useGetApplicationsQuery, useUpdateApplicationStatusMutation } from './recruitmentApi';
import Spinner from '@/components/ui/Spinner';

const STAGES = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFERED', 'REJECTED'];

export default function ApplicationsPage() {
  const { postingId } = useParams<{ postingId: string }>();
  const { data: applications, isLoading } = useGetApplicationsQuery(postingId ?? '', { skip: !postingId });
  const [updateStatus] = useUpdateApplicationStatusMutation();

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await updateStatus({ id, status }).unwrap();
      toast.success('Status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  if (isLoading) return <Spinner />;

  const grouped = STAGES.reduce<Record<string, any[]>>((acc, stage) => {
    acc[stage] = (applications ?? []).filter((a: any) => (a.status ?? 'APPLIED') === stage);
    return acc;
  }, {});

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Applications</h1>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGES.map((stage) => (
          <div key={stage} className="min-w-48 flex-shrink-0">
            <div className="bg-gray-100 rounded-t-lg px-3 py-2 text-xs font-semibold text-gray-600 uppercase tracking-wider">
              {stage} ({grouped[stage].length})
            </div>
            <div className="bg-gray-50 border border-t-0 border-gray-200 rounded-b-lg min-h-32 p-2 space-y-2">
              {grouped[stage].map((app: any) => (
                <div key={app.id} className="bg-white rounded border border-gray-200 p-3">
                  <p className="text-sm font-medium text-gray-900">{app.candidateName ?? app.applicantName ?? 'Candidate'}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{app.email ?? ''}</p>
                  <select
                    value={app.status ?? 'APPLIED'}
                    onChange={(e) => handleStatusChange(app.id, e.target.value)}
                    className="mt-2 w-full border border-gray-200 rounded px-1.5 py-1 text-xs"
                  >
                    {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

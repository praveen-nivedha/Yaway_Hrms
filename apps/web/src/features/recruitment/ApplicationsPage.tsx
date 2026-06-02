import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  useGetApplicationsQuery,
  useUpdateApplicationStatusMutation,
  useGetRoundsQuery,
  useAddRoundMutation,
} from './recruitmentApi';
import Spinner from '@/components/ui/Spinner';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';

const STAGES = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFERED', 'REJECTED'];

export default function ApplicationsPage() {
  const { postingId } = useParams<{ postingId: string }>();
  const { data: applications, isLoading } = useGetApplicationsQuery(postingId ?? '', { skip: !postingId });
  const [updateStatus] = useUpdateApplicationStatusMutation();

  const [roundsModal, setRoundsModal] = useState<{ open: boolean; applicationId: string | null }>({ open: false, applicationId: null });
  const [roundForm, setRoundForm] = useState({ roundNumber: 1, roundType: 'PHONE_SCREEN', scheduledAt: '', result: 'PENDING', notes: '' });
  const { data: rounds, isLoading: loadingRounds } = useGetRoundsQuery(roundsModal.applicationId ?? '', { skip: !roundsModal.applicationId });
  const [addRound, { isLoading: addingRound }] = useAddRoundMutation();

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await updateStatus({ id, status }).unwrap();
      toast.success('Status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleAddRound = async () => {
    if (!roundsModal.applicationId) return;
    try {
      await addRound({ id: roundsModal.applicationId, data: { ...roundForm, roundNumber: Number(roundForm.roundNumber) } }).unwrap();
      toast.success('Round added');
      setRoundForm(f => ({ ...f, roundNumber: f.roundNumber + 1 }));
    } catch { toast.error('Failed to add round'); }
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
                  <div className="mt-2">
                    <Button size="sm" variant="secondary" onClick={() => setRoundsModal({ open: true, applicationId: app.id })}>Rounds</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={roundsModal.open}
        onClose={() => setRoundsModal({ open: false, applicationId: null })}
        title="Interview Rounds"
        footer={<Button variant="secondary" onClick={() => setRoundsModal({ open: false, applicationId: null })}>Close</Button>}
      >
        <div className="space-y-4">
          {loadingRounds ? <Spinner /> : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(rounds ?? []).map((r: any) => (
                <div key={r.id} className="rounded border border-gray-200 p-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">R{r.roundNumber}</span>
                    <span className="text-gray-600 ml-2">{r.roundType}</span>
                    {r.scheduledAt && <span className="text-gray-400 ml-2 text-xs">{new Date(r.scheduledAt).toLocaleDateString('en-IN')}</span>}
                    <span className={`ml-auto text-xs font-medium px-2 py-0.5 rounded-full ${r.result === 'PASS' ? 'bg-green-100 text-green-700' : r.result === 'FAIL' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {r.result ?? 'PENDING'}
                    </span>
                  </div>
                  {r.notes && <p className="mt-1 text-xs text-gray-500">{r.notes}</p>}
                </div>
              ))}
              {(!rounds || rounds.length === 0) && <p className="text-xs text-gray-400">No rounds yet.</p>}
            </div>
          )}
          <div className="border-t pt-3">
            <p className="text-xs font-semibold text-gray-600 mb-2">Add Round</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-500">Round #</label>
                <input type="number" min={1} value={roundForm.roundNumber} onChange={e => setRoundForm(f => ({ ...f, roundNumber: Number(e.target.value) }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm w-full mt-0.5" />
              </div>
              <div>
                <label className="text-xs text-gray-500">Type</label>
                <select value={roundForm.roundType} onChange={e => setRoundForm(f => ({ ...f, roundType: e.target.value }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm w-full mt-0.5">
                  <option value="PHONE_SCREEN">Phone Screen</option>
                  <option value="TECHNICAL">Technical</option>
                  <option value="HR">HR</option>
                  <option value="FINAL">Final</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500">Scheduled At</label>
                <input type="datetime-local" value={roundForm.scheduledAt} onChange={e => setRoundForm(f => ({ ...f, scheduledAt: e.target.value }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm w-full mt-0.5" />
              </div>
              <div>
                <label className="text-xs text-gray-500">Result</label>
                <select value={roundForm.result} onChange={e => setRoundForm(f => ({ ...f, result: e.target.value }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm w-full mt-0.5">
                  <option value="PENDING">Pending</option>
                  <option value="PASS">Pass</option>
                  <option value="FAIL">Fail</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-xs text-gray-500">Notes</label>
                <textarea value={roundForm.notes} onChange={e => setRoundForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2} className="border border-gray-300 rounded px-2 py-1 text-sm w-full mt-0.5" />
              </div>
            </div>
            <Button size="sm" onClick={handleAddRound} disabled={addingRound} className="mt-2">
              {addingRound ? 'Adding...' : 'Add Round'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

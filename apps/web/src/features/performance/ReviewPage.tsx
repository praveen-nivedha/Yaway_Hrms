import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useGetReviewsQuery, useSubmitReviewMutation, useAcknowledgeReviewMutation } from './performanceApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';

const RATING_LABELS: Record<number, string> = { 1: 'Poor', 2: 'Below Average', 3: 'Average', 4: 'Good', 5: 'Excellent' };
const GOAL_STATUS_COLOR: Record<string, string> = {
  COMPLETED: 'text-green-600', IN_PROGRESS: 'text-blue-600', PENDING: 'text-yellow-600', MISSED: 'text-red-600',
};

export default function ReviewPage() {
  const { cycleId } = useParams<{ cycleId: string }>();
  const { user } = useAuth();
  const { data: reviews, isLoading } = useGetReviewsQuery(cycleId ?? '', { skip: !cycleId });
  const [submitReview] = useSubmitReviewMutation();
  const [acknowledgeReview] = useAcknowledgeReviewMutation();

  const [reviewModal, setReviewModal] = useState<{ open: boolean; review: any }>({ open: false, review: null });
  const [viewModal, setViewModal] = useState<{ open: boolean; review: any }>({ open: false, review: null });
  const [rating, setRating] = useState(3);
  const [managerComments, setManagerComments] = useState('');
  const [goals, setGoals] = useState<Array<{ goalName: string; status: string; weight: number }>>([]);

  const addGoal = () => setGoals((g) => [...g, { goalName: '', status: 'PENDING', weight: 100 }]);
  const updateGoal = (i: number, field: string, value: string | number) =>
    setGoals((g) => g.map((goal, idx) => idx === i ? { ...goal, [field]: value } : goal));
  const removeGoal = (i: number) => setGoals((g) => g.filter((_, idx) => idx !== i));

  const handleSubmit = async () => {
    try {
      await submitReview({ id: reviewModal.review.id, data: { overallRating: rating, goals, managerComments } }).unwrap();
      toast.success('Review submitted');
      setReviewModal({ open: false, review: null });
    } catch {
      toast.error('Failed to submit review');
    }
  };

  const handleAcknowledge = async (id: string) => {
    try {
      await acknowledgeReview(id).unwrap();
      toast.success('Review acknowledged');
    } catch {
      toast.error('Failed to acknowledge');
    }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'blue' | 'gray'> = {
    PENDING: 'yellow', SUBMITTED: 'blue', ACKNOWLEDGED: 'green', DRAFT: 'gray',
  };

  const isManager = ['SUPER_ADMIN', 'HR_ADMIN', 'HR_MANAGER', 'DEPT_HEAD'].includes(user?.role ?? '');

  const columns = [
    { key: 'employee', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : '-' },
    { key: 'reviewer', header: 'Reviewer', render: (r: any) => r.reviewer ? `${r.reviewer.firstName} ${r.reviewer.lastName}` : '-' },
    { key: 'reviewType', header: 'Type', render: (r: any) => <Badge label={r.reviewType ?? 'MANAGER'} variant="blue" /> },
    { key: 'rating', header: 'Rating', render: (r: any) => r.overallRating ? `${r.overallRating}/5` : '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status ?? 'DRAFT'} variant={statusColor[r.status ?? 'DRAFT']} /> },
    {
      key: 'actions', header: '', render: (r: any) => (
        <div className="flex gap-2">
          {isManager && r.status === 'DRAFT' && (
            <Button size="sm" onClick={() => { setReviewModal({ open: true, review: r }); setRating(3); setManagerComments(''); setGoals([]); }}>
              Review
            </Button>
          )}
          {r.status !== 'DRAFT' && (
            <Button size="sm" variant="secondary" onClick={() => setViewModal({ open: true, review: r })}>
              View
            </Button>
          )}
          {!isManager && r.status === 'SUBMITTED' && (
            <Button size="sm" variant="secondary" onClick={() => handleAcknowledge(r.id)}>Acknowledge</Button>
          )}
        </div>
      ),
    },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Reviews</h1>
      <Table columns={columns} data={reviews ?? []} />

      {/* View feedback modal */}
      <Modal
        open={viewModal.open}
        onClose={() => setViewModal({ open: false, review: null })}
        title={`Review — ${viewModal.review?.employee ? `${viewModal.review.employee.firstName} ${viewModal.review.employee.lastName}` : ''}`}
        footer={<Button variant="secondary" onClick={() => setViewModal({ open: false, review: null })}>Close</Button>}
      >
        {viewModal.review && (
          <div className="space-y-5">
            <div className="flex items-center gap-3 flex-wrap">
              <Badge label={viewModal.review.reviewType ?? 'MANAGER'} variant="blue" />
              <Badge label={viewModal.review.status} variant={statusColor[viewModal.review.status] ?? 'gray'} />
              {viewModal.review.reviewer && (
                <span className="text-sm text-gray-500">
                  Reviewer: <span className="font-medium text-gray-700">{viewModal.review.reviewer.firstName} {viewModal.review.reviewer.lastName}</span>
                </span>
              )}
            </div>

            {viewModal.review.overallRating ? (
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Overall Rating</p>
                <p className="text-2xl font-bold text-[#1E3A5F]">
                  {viewModal.review.overallRating}/5
                  <span className="text-base font-normal text-gray-500 ml-2">
                    — {RATING_LABELS[viewModal.review.overallRating]}
                  </span>
                </p>
                <div className="flex gap-1 mt-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className={`h-2 flex-1 rounded-full ${n <= viewModal.review.overallRating ? 'bg-[#1E3A5F]' : 'bg-gray-200'}`} />
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-400 italic">No rating submitted yet.</p>
            )}

            {viewModal.review.goals?.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Goals / KPIs</p>
                <div className="space-y-2">
                  {viewModal.review.goals.map((g: any, i: number) => (
                    <div key={i} className="flex items-center justify-between bg-gray-50 rounded px-3 py-2">
                      <span className="text-sm text-gray-800">{g.goalName}</span>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="text-gray-400">Weight: {g.weight}%</span>
                        <span className={`font-medium ${GOAL_STATUS_COLOR[g.status] ?? 'text-gray-500'}`}>{g.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {viewModal.review.managerComments ? (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-1">Feedback / Comments</p>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-4 whitespace-pre-wrap leading-relaxed">
                  {viewModal.review.managerComments}
                </p>
              </div>
            ) : (
              <p className="text-sm text-gray-400 italic">No comments provided.</p>
            )}
          </div>
        )}
      </Modal>

      <Modal open={reviewModal.open} onClose={() => { setReviewModal({ open: false, review: null }); setGoals([]); }}
        title={`Review: ${reviewModal.review?.employee ? `${reviewModal.review.employee.firstName} ${reviewModal.review.employee.lastName}` : ''}`}
        footer={<>
          <Button variant="secondary" onClick={() => { setReviewModal({ open: false, review: null }); setGoals([]); }}>Cancel</Button>
          <Button onClick={handleSubmit}>Submit Review</Button>
        </>}>
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Overall Rating — <span className="text-[#1E3A5F] font-semibold">{rating}/5 · {RATING_LABELS[rating]}</span>
            </label>
            <input type="range" min={1} max={5} step={1} value={rating}
              onChange={(e) => setRating(Number(e.target.value))} className="w-full accent-[#1E3A5F]" />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>Poor</span><span>Below Avg</span><span>Average</span><span>Good</span><span>Excellent</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">Goals / KPIs</label>
              <button type="button" onClick={addGoal}
                className="text-xs text-[#1E3A5F] hover:underline">+ Add Goal</button>
            </div>
            {goals.length === 0 && (
              <p className="text-xs text-gray-400 italic">No goals added. Click "+ Add Goal" to add KPIs.</p>
            )}
            {goals.map((g, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 mb-2 items-center">
                <input value={g.goalName} onChange={(e) => updateGoal(i, 'goalName', e.target.value)}
                  placeholder="Goal description" className="border border-gray-300 rounded px-2 py-1 text-sm" />
                <select value={g.status} onChange={(e) => updateGoal(i, 'status', e.target.value)}
                  className="border border-gray-300 rounded px-2 py-1 text-sm">
                  <option value="PENDING">Pending</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="MISSED">Missed</option>
                </select>
                <input type="number" min={1} max={100} value={g.weight}
                  onChange={(e) => updateGoal(i, 'weight', Number(e.target.value))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm w-16" title="Weight %" />
                <button type="button" onClick={() => removeGoal(i)}
                  className="text-red-400 hover:text-red-600 text-xs">✕</button>
              </div>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Manager Comments <span className="text-gray-400 font-normal">({managerComments.length}/500)</span>
            </label>
            <textarea value={managerComments}
              onChange={(e) => setManagerComments(e.target.value.slice(0, 500))}
              rows={4} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              placeholder="Provide specific feedback on performance, strengths, and areas for improvement..." />
          </div>
        </div>
      </Modal>
    </div>
  );
}

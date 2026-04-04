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

export default function ReviewPage() {
  const { cycleId } = useParams<{ cycleId: string }>();
  const { user } = useAuth();
  const { data: reviews, isLoading } = useGetReviewsQuery(cycleId ?? '', { skip: !cycleId });
  const [submitReview] = useSubmitReviewMutation();
  const [acknowledgeReview] = useAcknowledgeReviewMutation();

  const [reviewModal, setReviewModal] = useState<{ open: boolean; review: any }>({ open: false, review: null });
  const [rating, setRating] = useState(3);
  const [goals, setGoals] = useState('');

  const handleSubmit = async () => {
    try {
      await submitReview({ id: reviewModal.review.id, data: { rating, goals } }).unwrap();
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
    { key: 'employee', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'rating', header: 'Rating', render: (r: any) => r.rating ? `${r.rating}/5` : '-' },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status ?? 'PENDING'} variant={statusColor[r.status ?? 'PENDING']} /> },
    {
      key: 'actions', header: '', render: (r: any) => (
        <div className="flex gap-2">
          {isManager && r.status === 'PENDING' && (
            <Button size="sm" onClick={() => { setReviewModal({ open: true, review: r }); setRating(3); setGoals(''); }}>
              Review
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

      <Modal open={reviewModal.open} onClose={() => setReviewModal({ open: false, review: null })}
        title="Submit Review"
        footer={<>
          <Button variant="secondary" onClick={() => setReviewModal({ open: false, review: null })}>Cancel</Button>
          <Button onClick={handleSubmit}>Submit</Button>
        </>}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rating (1-5)</label>
            <input type="range" min={1} max={5} value={rating} onChange={(e) => setRating(Number(e.target.value))}
              className="w-full" />
            <div className="flex justify-between text-xs text-gray-400">
              <span>1</span><span className="font-semibold text-gray-700">{rating}</span><span>5</span>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Goals / Comments</label>
            <textarea value={goals} onChange={(e) => setGoals(e.target.value)} rows={4}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
        </div>
      </Modal>
    </div>
  );
}

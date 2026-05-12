import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetAnnouncementsQuery,
  useCreateAnnouncementMutation,
  useExpireAnnouncementMutation,
  useMarkAnnouncementReadMutation,
} from './announcementsApi';
import { useAuth } from '@/hooks/useAuth';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';

export default function AnnouncementsPage() {
  const { isAdmin, isHrAdmin } = useAuth();
  const [createModal, setCreateModal] = useState(false);
  const [viewAnn, setViewAnn] = useState<any>(null);
  const { data: announcements, isLoading } = useGetAnnouncementsQuery();
  const [createAnnouncement, { isLoading: creating }] = useCreateAnnouncementMutation();
  const [expireAnnouncement] = useExpireAnnouncementMutation();
  const [markAnnouncementRead] = useMarkAnnouncementReadMutation();

  useEffect(() => {
    if (!isAdmin && announcements) {
      announcements.forEach((ann: any) => {
        if (ann.isRead === false) {
          markAnnouncementRead(ann.id);
        }
      });
    }
  }, [announcements, isAdmin, markAnnouncementRead]);

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { title: '', body: '', priority: 'MEDIUM', expiresAt: '' },
  });

  const onSubmit = async (data: any) => {
    try {
      await createAnnouncement(data).unwrap();
      toast.success('Announcement created');
      setCreateModal(false);
      reset();
    } catch {
      toast.error('Failed to create announcement');
    }
  };

  const handleExpire = async (id: string) => {
    try {
      await expireAnnouncement(id).unwrap();
      toast.success('Announcement removed');
    } catch {
      toast.error('Failed to remove');
    }
  };

  const priorityColor: Record<string, 'red' | 'yellow' | 'gray'> = {
    HIGH: 'red', MEDIUM: 'yellow', LOW: 'gray',
  };

  if (isLoading) return <Spinner />;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Announcements</h1>
        {isAdmin && <Button size="sm" onClick={() => setCreateModal(true)}>+ New Announcement</Button>}
      </div>

      <div className="space-y-4">
        {(announcements ?? []).map((ann: any) => (
          <div key={ann.id} className="bg-white rounded-lg border border-gray-200 p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <h2 className="font-semibold text-gray-900">{ann.title}</h2>
                  <Badge label={ann.priority ?? 'MEDIUM'} variant={priorityColor[ann.priority ?? 'MEDIUM']} />
                  {isAdmin && <span className="text-xs text-gray-400">{ann.readCount ?? 0} read</span>}
                </div>
                <p className="text-sm text-gray-600 line-clamp-2">{ann.body}</p>
                {ann.expiresAt && (
                  <p className="text-xs text-gray-400 mt-2">
                    Expires: {new Date(ann.expiresAt).toLocaleDateString('en-IN')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="secondary" onClick={() => setViewAnn(ann)}>View</Button>
                {isHrAdmin && (
                  <Button size="sm" variant="ghost" onClick={() => handleExpire(ann.id)} className="text-red-500 hover:text-red-700">
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
        {(!announcements || announcements.length === 0) && (
          <p className="text-gray-400 text-sm text-center py-8">No active announcements</p>
        )}
      </div>

      {/* View Announcement Modal */}
      <Modal
        open={!!viewAnn}
        onClose={() => setViewAnn(null)}
        title="Announcement"
        footer={<Button variant="secondary" onClick={() => setViewAnn(null)}>Close</Button>}
      >
        {viewAnn && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-gray-900">{viewAnn.title}</h2>
              <Badge label={viewAnn.priority ?? 'MEDIUM'} variant={priorityColor[viewAnn.priority ?? 'MEDIUM']} />
            </div>
            <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{viewAnn.body}</p>
            <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-400">
              {viewAnn.expiresAt
                ? <span>Expires: {new Date(viewAnn.expiresAt).toLocaleDateString('en-IN')}</span>
                : <span>No expiry</span>}
              {isAdmin && <span>{viewAnn.readCount ?? 0} employee(s) have read this</span>}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Announcement"
        footer={<>
          <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={creating}>Publish</Button>
        </>}>
        <form className="space-y-3">
          <Input label="Title" {...register('title')} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Body</label>
            <textarea {...register('body')} rows={4}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>
          <Select label="Priority" {...register('priority')}>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>
          <Input label="Expires At (optional)" type="date" {...register('expiresAt')} />
        </form>
      </Modal>
    </div>
  );
}

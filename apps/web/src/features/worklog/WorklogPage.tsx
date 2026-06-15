import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetWorklogsQuery,
  useCreateWorklogMutation,
  useUpdateWorklogMutation,
  useStartWorklogMutation,
  useCompleteWorklogMutation,
  useDeleteWorklogMutation,
} from './worklogApi';
import { useAuth } from '@/hooks/useAuth';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';
import TaskTimer from './TaskTimer';
import { format } from 'date-fns';

export default function WorklogPage() {
  const { user } = useAuth();
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [showForm, setShowForm] = useState(false);
  const [editLog, setEditLog] = useState<any | null>(null);
  const { data: logs, isLoading, refetch } = useGetWorklogsQuery({
    date: date || undefined,
    employeeId: user?.employeeId || undefined,
  });
  const [createWorklog, { isLoading: creating }] = useCreateWorklogMutation();
  const [updateWorklog, { isLoading: updating }] = useUpdateWorklogMutation();
  const [startWorklog] = useStartWorklogMutation();
  const [completeWorklog] = useCompleteWorklogMutation();
  const [deleteWorklog] = useDeleteWorklogMutation();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { title: '', description: '', taskType: 'OTHER' as const, projectName: '', clientName: '', billable: false },
  });
  const editForm = useForm({
    defaultValues: { title: '', description: '', taskType: 'OTHER' as const, projectName: '', clientName: '', billable: false },
  });

  const onSubmit = async (data: any) => {
    try {
      const payload = Object.fromEntries(Object.entries({ ...data, date }).filter(([, v]) => v !== '' && v !== undefined));
      await createWorklog(payload).unwrap();
      toast.success('Task added');
      reset();
      setShowForm(false);
      refetch();
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to add task'));
    }
  };

  const handleStart = async (id: string) => {
    try { await startWorklog(id).unwrap(); toast.success('Task started'); refetch(); } catch { toast.error('Failed'); }
  };

  const handleComplete = async (id: string) => {
    try { await completeWorklog(id).unwrap(); toast.success('Task completed'); refetch(); } catch { toast.error('Failed'); }
  };

  const openEdit = (log: any) => {
    editForm.reset({
      title: log.title, description: log.description ?? '', taskType: log.taskType ?? 'OTHER',
      projectName: log.projectName ?? '', clientName: log.clientName ?? '', billable: log.billable ?? false,
    });
    setEditLog(log);
  };

  const handleUpdate = async (data: any) => {
    const payload = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== '' && v !== undefined));
    try { await updateWorklog({ id: editLog.id, data: payload }).unwrap(); toast.success('Task updated'); setEditLog(null); refetch(); } catch { toast.error('Failed to update'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this task?')) return;
    try { await deleteWorklog(id).unwrap(); toast.success('Task deleted'); refetch(); } catch { toast.error('Failed to delete'); }
  };

  const statusColor: Record<string, 'gray' | 'yellow' | 'green'> = {
    TODO: 'gray', IN_PROGRESS: 'yellow', DONE: 'green',
  };

  if (isLoading) return <Spinner />;

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Worklog</h1>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : '+ Add Task'}</Button>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm" />
        {date ? (
          <button onClick={() => setDate('')} className="text-sm text-gray-500 hover:text-gray-700 underline">
            Show all history
          </button>
        ) : (
          <button onClick={() => setDate(format(new Date(), 'yyyy-MM-dd'))} className="text-sm text-gray-500 hover:text-gray-700 underline">
            Today only
          </button>
        )}
      </div>

      {showForm && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <Input label="Task Title" {...register('title')} />
            <Input label="Description" {...register('description')} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Task Type</label>
              <select {...register('taskType')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="FEATURE">Feature</option>
                <option value="BUG_FIX">Bug Fix</option>
                <option value="MEETING">Meeting</option>
                <option value="TRAINING">Training</option>
                <option value="SUPPORT">Support</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <Input label="Project Name (optional)" {...register('projectName')} />
            <Input label="Client Name (optional)" {...register('clientName')} />
            <div className="flex items-center gap-2">
              <input type="checkbox" id="billable" {...register('billable')} className="rounded border-gray-300" />
              <label htmlFor="billable" className="text-sm text-gray-700">Billable</label>
            </div>
            <Button type="submit" disabled={creating}>{creating ? 'Adding...' : 'Add Task'}</Button>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {(logs ?? []).map((log: any) => (
          <div key={log.id} className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{log.title}</h3>
                {log.description && <p className="text-sm text-gray-500 mt-0.5">{log.description}</p>}
                <p className="text-xs text-gray-400 mt-1">{log.taskType}{!date && log.date ? ` · ${new Date(log.date).toLocaleDateString('en-IN')}` : ''}</p>
                {log.projectName && <p className="text-xs text-gray-400">{log.projectName}{log.clientName ? ` · ${log.clientName}` : ''}{log.billable ? ' · Billable' : ''}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Badge label={log.status ?? 'TODO'} variant={statusColor[log.status ?? 'TODO']} />
                {log.status === 'IN_PROGRESS' && log.startTime && (
                  <TaskTimer startTime={log.startTime} />
                )}
                {log.status === 'DONE' && (
                  <div className="text-right">
                    {log.durationMinutes != null && log.durationMinutes > 0 && (
                      <span className="font-mono text-sm font-semibold text-green-700 block">
                        {Math.floor(log.durationMinutes / 60)}h {log.durationMinutes % 60}m
                      </span>
                    )}
                    {log.startTime && (
                      <span className="text-xs text-gray-400 block">
                        {new Date(log.startTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}
                        {log.endTime ? ` – ${new Date(log.endTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}` : ''}
                      </span>
                    )}
                  </div>
                )}
                {log.status === 'TODO' && (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => handleStart(log.id)}>Start</Button>
                    <Button size="sm" variant="secondary" onClick={() => openEdit(log)}>Edit</Button>
                    <Button size="sm" variant="danger" onClick={() => handleDelete(log.id)}>Delete</Button>
                  </>
                )}
                {log.status === 'IN_PROGRESS' && (
                  <Button size="sm" onClick={() => handleComplete(log.id)}>Complete</Button>
                )}
              </div>
            </div>
          </div>
        ))}
        {(!logs || logs.length === 0) && (
          <p className="text-gray-400 text-sm text-center py-8">No tasks for this date</p>
        )}
      </div>

      <Modal open={!!editLog} onClose={() => setEditLog(null)} title="Edit Task">
        <form onSubmit={editForm.handleSubmit(handleUpdate)} className="space-y-3">
          <Input label="Task Title" {...editForm.register('title')} />
          <Input label="Description" {...editForm.register('description')} />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Task Type</label>
            <select {...editForm.register('taskType')} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
              <option value="FEATURE">Feature</option>
              <option value="BUG_FIX">Bug Fix</option>
              <option value="MEETING">Meeting</option>
              <option value="TRAINING">Training</option>
              <option value="SUPPORT">Support</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <Input label="Project Name (optional)" {...editForm.register('projectName')} />
          <Input label="Client Name (optional)" {...editForm.register('clientName')} />
          <div className="flex items-center gap-2">
            <input type="checkbox" id="edit-billable" {...editForm.register('billable')} className="rounded border-gray-300" />
            <label htmlFor="edit-billable" className="text-sm text-gray-700">Billable</label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditLog(null)}>Cancel</Button>
            <Button type="submit" disabled={updating}>{updating ? 'Saving...' : 'Save'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

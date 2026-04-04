import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetWorklogsQuery,
  useCreateWorklogMutation,
  useStartWorklogMutation,
  useCompleteWorklogMutation,
} from './worklogApi';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';
import { format } from 'date-fns';

export default function WorklogPage() {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [showForm, setShowForm] = useState(false);
  const { data: logs, isLoading, refetch } = useGetWorklogsQuery({ date });
  const [createWorklog, { isLoading: creating }] = useCreateWorklogMutation();
  const [startWorklog] = useStartWorklogMutation();
  const [completeWorklog] = useCompleteWorklogMutation();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { title: '', description: '', estimatedMins: 60 },
  });

  const onSubmit = async (data: any) => {
    try {
      await createWorklog({ ...data, date }).unwrap();
      toast.success('Task added');
      reset();
      setShowForm(false);
      refetch();
    } catch {
      toast.error('Failed to add task');
    }
  };

  const handleStart = async (id: string) => {
    try { await startWorklog(id).unwrap(); toast.success('Task started'); refetch(); } catch { toast.error('Failed'); }
  };

  const handleComplete = async (id: string) => {
    try { await completeWorklog(id).unwrap(); toast.success('Task completed'); refetch(); } catch { toast.error('Failed'); }
  };

  const statusColor: Record<string, 'gray' | 'yellow' | 'green'> = {
    PENDING: 'gray', IN_PROGRESS: 'yellow', COMPLETED: 'green',
  };

  if (isLoading) return <Spinner />;

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Worklog</h1>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : '+ Add Task'}</Button>
      </div>

      <div className="mb-4">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm" />
      </div>

      {showForm && (
        <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
            <Input label="Task Title" {...register('title')} />
            <Input label="Description" {...register('description')} />
            <Input label="Estimated Minutes" type="number" {...register('estimatedMins', { valueAsNumber: true })} />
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
                <p className="text-xs text-gray-400 mt-1">Est: {log.estimatedMins}m</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge label={log.status ?? 'PENDING'} variant={statusColor[log.status ?? 'PENDING']} />
                {log.status === 'PENDING' && (
                  <Button size="sm" variant="secondary" onClick={() => handleStart(log.id)}>Start</Button>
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
    </div>
  );
}

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  useGetPoliciesQuery,
  useCreatePolicyMutation,
  useUpdatePolicyMutation,
  useDeletePolicyMutation,
} from './payrollApi';
import { useAuth } from '@/hooks/useAuth';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';

export default function PayrollPoliciesPage() {
  const { isHrAdmin } = useAuth();
  const { data: policies, isLoading } = useGetPoliciesQuery();
  const [createPolicy, { isLoading: creating }] = useCreatePolicyMutation();
  const [updatePolicy, { isLoading: updating }] = useUpdatePolicyMutation();
  const [deletePolicy] = useDeletePolicyMutation();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [editPolicy, setEditPolicy] = useState<any>(null);

  const createForm = useForm({
    defaultValues: { name: '', rules: '' },
  });

  const editForm = useForm();

  const onCreate = async (data: any) => {
    try {
      await createPolicy({ name: data.name }).unwrap();
      toast.success('Policy created');
      setCreateModal(false);
      createForm.reset({ name: '', rules: '' });
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to create policy'));
    }
  };

  const openEdit = (policy: any) => {
    setEditPolicy(policy);
    editForm.reset({ name: policy.name });
  };

  const onEdit = async (data: any) => {
    if (!editPolicy) return;
    try {
      await updatePolicy({ id: editPolicy.id, data: { name: data.name } }).unwrap();
      toast.success('Policy updated');
      setEditPolicy(null);
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to update policy'));
    }
  };

  const handleDelete = async (policy: any) => {
    if (!confirm(`Delete policy "${policy.name}"?`)) return;
    try {
      await deletePolicy(policy.id).unwrap();
      toast.success('Policy deleted');
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to delete policy'));
    }
  };

  if (isLoading) return <Spinner />;

  const PolicyForm = ({ form }: { form: any }) => (
    <form className="space-y-3">
      <Input label="Policy Name" {...form.register('name')} />
    </form>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Payroll Policies</h1>
        {isHrAdmin && (
          <Button size="sm" onClick={() => setCreateModal(true)}>+ New Policy</Button>
        )}
      </div>

      <div className="space-y-3">
        {(policies ?? []).map((policy: any) => (
          <div key={policy.id} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between p-4">
              <button
                onClick={() => setExpanded(expanded === policy.id ? null : policy.id)}
                className="flex items-center gap-2 flex-1 text-left hover:opacity-80 transition-opacity"
              >
                <span className="font-medium text-gray-900">{policy.name}</span>
                <span className="text-gray-400 ml-auto">{expanded === policy.id ? '▲' : '▼'}</span>
              </button>
              {isHrAdmin && (
                <div className="flex gap-2 ml-4">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(policy)}>Edit</Button>
                  <Button size="sm" variant="danger" onClick={() => handleDelete(policy)}>Delete</Button>
                </div>
              )}
            </div>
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

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Payroll Policy"
        footer={<>
          <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
          <Button onClick={createForm.handleSubmit(onCreate)} disabled={creating}>Create</Button>
        </>}>
        <PolicyForm form={createForm} />
      </Modal>

      <Modal open={!!editPolicy} onClose={() => setEditPolicy(null)} title="Edit Payroll Policy"
        footer={<>
          <Button variant="secondary" onClick={() => setEditPolicy(null)}>Cancel</Button>
          <Button onClick={editForm.handleSubmit(onEdit)} disabled={updating}>Save Changes</Button>
        </>}>
        <PolicyForm form={editForm} />
      </Modal>
    </div>
  );
}

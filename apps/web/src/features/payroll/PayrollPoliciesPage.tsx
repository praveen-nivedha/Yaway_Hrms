import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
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
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import Spinner from '@/components/ui/Spinner';

type RuleForm = {
  name: string;
  ruleType: 'ALLOWANCE' | 'DEDUCTION';
  appliesTo: string;
  isPercentage: boolean;
  value: number;
};

type PolicyForm = {
  name: string;
  rules: RuleForm[];
};

function RulesTable({ rules }: { rules: any[] }) {
  if (!rules || rules.length === 0) {
    return <p className="text-gray-400 text-sm">No rules configured for this policy</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-gray-500 border-b border-gray-200">
          <th className="pb-2 pr-4 font-medium">Rule</th>
          <th className="pb-2 pr-4 font-medium">Type</th>
          <th className="pb-2 pr-4 font-medium">Applies To</th>
          <th className="pb-2 font-medium">Value</th>
        </tr>
      </thead>
      <tbody>
        {rules.map((rule: any) => (
          <tr key={rule.id} className="border-b border-gray-100 last:border-0">
            <td className="py-1.5 pr-4">{rule.name}</td>
            <td className="py-1.5 pr-4 text-gray-500">{rule.ruleType}</td>
            <td className="py-1.5 pr-4 text-gray-500">{rule.appliesTo}</td>
            <td className="py-1.5">
              {rule.isPercentage ? `${rule.value / 100}%` : `₹${(rule.value / 100).toLocaleString('en-IN')}`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RuleEditor({ form }: { form: ReturnType<typeof useForm<PolicyForm>> }) {
  const { register, control, watch } = form;
  const { fields, append, remove } = useFieldArray({ control, name: 'rules' });
  const rules = watch('rules');

  return (
    <div className="space-y-3">
      <Input label="Policy Name" {...register('name', { required: true })} />

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-700">Rules</label>
          <button
            type="button"
            onClick={() => append({ name: '', ruleType: 'ALLOWANCE', appliesTo: 'basic', isPercentage: false, value: 0 })}
            className="text-xs text-[#1E3A5F] hover:underline"
          >
            + Add Rule
          </button>
        </div>

        {fields.length === 0 && (
          <p className="text-gray-400 text-xs py-2">No rules added. Policy will use default calculations only.</p>
        )}

        <div className="space-y-2">
          {fields.map((field, i) => (
            <div key={field.id} className="border border-gray-200 rounded-md p-3 bg-gray-50">
              <div className="grid grid-cols-2 gap-2 mb-2">
                <Input
                  label="Rule Name"
                  placeholder="e.g. HRA, Special Allowance"
                  {...register(`rules.${i}.name`, { required: true })}
                />
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                  <Select {...register(`rules.${i}.ruleType`)}>
                    <option value="ALLOWANCE">Allowance</option>
                    <option value="DEDUCTION">Deduction</option>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Applies To</label>
                  <Select {...register(`rules.${i}.appliesTo`)}>
                    <option value="basic">Basic Salary</option>
                    <option value="gross">Gross Salary</option>
                    <option value="overtime">Overtime</option>
                    <option value="unpaid_leave">Unpaid Leave</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Value Type</label>
                  <Select {...register(`rules.${i}.isPercentage`, { setValueAs: (v) => v === 'true' })}>
                    <option value="false">Fixed Amount (₹)</option>
                    <option value="true">Percentage (%)</option>
                  </Select>
                </div>
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label={rules?.[i]?.isPercentage ? 'Percentage (e.g. 40 for 40%)' : 'Amount in ₹ (e.g. 5000)'}
                    type="number"
                    step={rules?.[i]?.isPercentage ? '0.01' : '1'}
                    min={0}
                    {...register(`rules.${i}.value`, { valueAsNumber: true, min: 0 })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="mb-1 text-xs text-red-500 hover:underline whitespace-nowrap"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function PayrollPoliciesPage() {
  const { isHrAdmin } = useAuth();
  const { data: policies, isLoading } = useGetPoliciesQuery();
  const [createPolicy, { isLoading: creating }] = useCreatePolicyMutation();
  const [updatePolicy, { isLoading: updating }] = useUpdatePolicyMutation();
  const [deletePolicy] = useDeletePolicyMutation();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [createModal, setCreateModal] = useState(false);
  const [editPolicy, setEditPolicy] = useState<any>(null);

  const createForm = useForm<PolicyForm>({ defaultValues: { name: '', rules: [] } });
  const editForm = useForm<PolicyForm>({ defaultValues: { name: '', rules: [] } });

  const buildRulesPayload = (rules: RuleForm[]) =>
    rules.map((r) => ({
      name: r.name,
      ruleType: r.ruleType,
      appliesTo: r.appliesTo,
      isPercentage: r.isPercentage,
      value: r.isPercentage ? Math.round(r.value * 100) : Math.round(r.value * 100),
    }));

  const onCreate = async (data: PolicyForm) => {
    try {
      await createPolicy({ name: data.name, rules: buildRulesPayload(data.rules) }).unwrap();
      toast.success('Policy created');
      setCreateModal(false);
      createForm.reset({ name: '', rules: [] });
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to create policy'));
    }
  };

  const openEdit = (policy: any) => {
    setEditPolicy(policy);
    editForm.reset({ name: policy.name, rules: [] });
  };

  const onEdit = async (data: PolicyForm) => {
    if (!editPolicy) return;
    try {
      await updatePolicy({ id: editPolicy.id, data: { name: data.name } }).unwrap();
      toast.success('Policy name updated');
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
                <span className="text-xs text-gray-400 ml-2">{policy.rules?.length ?? 0} rule(s)</span>
                <span className="text-gray-400 ml-auto">{expanded === policy.id ? '▲' : '▼'}</span>
              </button>
              {isHrAdmin && (
                <div className="flex gap-2 ml-4">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(policy)}>Rename</Button>
                  <Button size="sm" variant="danger" onClick={() => handleDelete(policy)}>Delete</Button>
                </div>
              )}
            </div>
            {expanded === policy.id && (
              <div className="border-t border-gray-100 p-4 bg-gray-50">
                <RulesTable rules={policy.rules} />
              </div>
            )}
          </div>
        ))}
        {(!policies || policies.length === 0) && (
          <p className="text-gray-400 text-sm text-center py-8">No policies configured. Policy is optional — payroll works with default PF/ESI/PT/TDS calculations.</p>
        )}
      </div>

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create Payroll Policy"
        footer={<>
          <Button variant="secondary" onClick={() => setCreateModal(false)}>Cancel</Button>
          <Button onClick={createForm.handleSubmit(onCreate)} disabled={creating}>Create</Button>
        </>}>
        <RuleEditor form={createForm} />
      </Modal>

      <Modal open={!!editPolicy} onClose={() => setEditPolicy(null)} title="Rename Policy"
        footer={<>
          <Button variant="secondary" onClick={() => setEditPolicy(null)}>Cancel</Button>
          <Button onClick={editForm.handleSubmit(onEdit)} disabled={updating}>Save</Button>
        </>}>
        <Input label="Policy Name" {...editForm.register('name', { required: true })} />
      </Modal>
    </div>
  );
}

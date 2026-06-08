import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useGetSalariesQuery, useSetSalaryMutation, useGetPoliciesQuery } from './payrollApi';
import { useGetEmployeesQuery } from '../employees/employeesApi';
import { useAuth } from '@/hooks/useAuth';
import Table from '@/components/ui/Table';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';

interface SalaryForm {
  employeeId: string;
  basicSalary: number;
  grossSalary: number;
  tdsRegime: 'NEW' | 'OLD';
  payrollPolicyId: string;
}

export default function SalariesPage() {
  const { isHrAdmin } = useAuth();
  const { data: salaries, isLoading } = useGetSalariesQuery();
  const { data: employees } = useGetEmployeesQuery({});
  const { data: policies } = useGetPoliciesQuery();
  const [setSalary, { isLoading: saving }] = useSetSalaryMutation();

  const [modal, setModal] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm<SalaryForm>({
    defaultValues: { tdsRegime: 'NEW', payrollPolicyId: '' },
  });

  const openModal = () => {
    setEditingEmployeeId(null);
    reset({ tdsRegime: 'NEW', payrollPolicyId: '' });
    setModal(true);
  };

  const openEdit = (row: any) => {
    setEditingEmployeeId(row.employeeId);
    reset({
      employeeId: row.employeeId,
      basicSalary: row.basicSalary / 100,
      grossSalary: row.grossSalary / 100,
      tdsRegime: row.tdsRegime ?? 'NEW',
      payrollPolicyId: row.payrollPolicyId ?? '',
    });
    setModal(true);
  };

  const onSubmit = async (form: SalaryForm) => {
    const basicPaise = Math.round(form.basicSalary * 100);
    const grossPaise = Math.round(form.grossSalary * 100);

    if (grossPaise < basicPaise) {
      toast.error('Gross salary must be ≥ basic salary');
      return;
    }

    try {
      await setSalary({
        employeeId: form.employeeId,
        data: {
          basicSalary: basicPaise,
          grossSalary: grossPaise,
          tdsRegime: form.tdsRegime,
          ...(form.payrollPolicyId ? { payrollPolicyId: form.payrollPolicyId } : {}),
        },
      }).unwrap();
      toast.success('Salary saved');
      setModal(false);
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to save salary');
    }
  };

  const columns = [
    { key: 'employee', header: 'Employee', render: (r: any) => r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : r.employeeId },
    { key: 'employeeCode', header: 'Code', render: (r: any) => r.employee?.employeeCode ?? '-' },
    { key: 'basicSalary', header: 'Basic', render: (r: any) => `₹${((r.basicSalary ?? 0) / 100).toLocaleString('en-IN')}` },
    { key: 'grossSalary', header: 'Gross', render: (r: any) => `₹${((r.grossSalary ?? 0) / 100).toLocaleString('en-IN')}` },
    { key: 'tdsRegime', header: 'TDS Regime', render: (r: any) => r.tdsRegime ?? '-' },
    { key: 'policy', header: 'Policy', render: (r: any) => r.policy?.name ?? 'Default' },
    {
      key: 'actions', header: '', render: (r: any) => isHrAdmin ? (
        <Button size="sm" variant="secondary" onClick={() => openEdit(r)}>Edit</Button>
      ) : null,
    },
  ];

  if (isLoading) return <Spinner />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Employee Salaries</h1>
        {isHrAdmin && <Button onClick={openModal}>Set Salary</Button>}
      </div>

      <Table columns={columns} data={salaries ?? []} />

      <Modal open={modal} onClose={() => { setModal(false); setEditingEmployeeId(null); }} title={editingEmployeeId ? 'Edit Salary' : 'Set Employee Salary'}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee</label>
            <Select {...register('employeeId', { required: 'Required' })} disabled={!!editingEmployeeId}>
              <option value="">Select employee</option>
              {(employees ?? []).map((e: any) => (
                <option key={e.id} value={e.id}>
                  {e.firstName} {e.lastName} ({e.employeeCode})
                </option>
              ))}
            </Select>
            {errors.employeeId && <p className="text-red-500 text-xs mt-1">{errors.employeeId.message}</p>}
          </div>

          <Input
            label="Basic Salary (₹)"
            type="number"
            min={0}
            step={0.01}
            placeholder="e.g. 25000"
            {...register('basicSalary', { required: 'Required', valueAsNumber: true, min: { value: 1, message: 'Must be > 0' } })}
            error={errors.basicSalary?.message}
          />

          <Input
            label="Gross Salary (₹)"
            type="number"
            min={0}
            step={0.01}
            placeholder="e.g. 50000"
            {...register('grossSalary', { required: 'Required', valueAsNumber: true, min: { value: 1, message: 'Must be > 0' } })}
            error={errors.grossSalary?.message}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">TDS Regime</label>
            <Select {...register('tdsRegime')}>
              <option value="NEW">New Regime (FY 2025-26)</option>
              <option value="OLD">Old Regime</option>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payroll Policy (optional)</label>
            <Select {...register('payrollPolicyId')}>
              <option value="">Default (no custom policy)</option>
              {(policies ?? []).map((p: any) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Salary'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

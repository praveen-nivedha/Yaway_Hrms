import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useGetReportsQuery, useRequestReportMutation } from './complianceApi';
import Table from '@/components/ui/Table';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

export default function CompliancePage() {
  const [requestModal, setRequestModal] = useState(false);
  const { data: reports, isLoading } = useGetReportsQuery();
  const [requestReport, { isLoading: requesting }] = useRequestReportMutation();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { type: 'PF_CHALLAN', month: '', year: new Date().getFullYear() },
  });

  const onSubmit = async (data: any) => {
    try {
      await requestReport(data).unwrap();
      toast.success('Report requested');
      setRequestModal(false);
      reset();
    } catch {
      toast.error('Failed to request report');
    }
  };

  const statusColor: Record<string, 'yellow' | 'green' | 'red'> = {
    PENDING: 'yellow', GENERATED: 'green', FAILED: 'red',
  };

  const columns = [
    { key: 'type', header: 'Report Type' },
    { key: 'period', header: 'Period', render: (r: any) => r.period ?? `${r.month ?? ''} ${r.year ?? ''}` },
    { key: 'status', header: 'Status', render: (r: any) => <Badge label={r.status ?? 'PENDING'} variant={statusColor[r.status ?? 'PENDING']} /> },
    { key: 'createdAt', header: 'Requested', render: (r: any) => r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-IN') : '-' },
    {
      key: 'actions', header: '', render: (r: any) => r.status === 'GENERATED' && r.downloadUrl ? (
        <a href={r.downloadUrl} target="_blank" rel="noopener noreferrer"
          className="text-[#1E3A5F] text-xs hover:underline">Download</a>
      ) : null,
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Compliance Reports</h1>
        <Button size="sm" onClick={() => setRequestModal(true)}>+ Request Report</Button>
      </div>

      {isLoading ? <Spinner /> : <Table columns={columns} data={reports ?? []} />}

      <Modal open={requestModal} onClose={() => setRequestModal(false)} title="Request Compliance Report"
        footer={<>
          <Button variant="secondary" onClick={() => setRequestModal(false)}>Cancel</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={requesting}>Request</Button>
        </>}>
        <form className="space-y-3">
          <Select label="Report Type" {...register('type')}>
            <option value="PF_CHALLAN">PF Challan</option>
            <option value="ESI_CHALLAN">ESI Challan</option>
            <option value="SALARY_REGISTER">Salary Register</option>
            <option value="FORM_16">Form 16</option>
          </Select>
          <Input label="Month (1-12)" type="number" {...register('month')} />
          <Input label="Year" type="number" {...register('year', { valueAsNumber: true })} />
        </form>
      </Modal>
    </div>
  );
}

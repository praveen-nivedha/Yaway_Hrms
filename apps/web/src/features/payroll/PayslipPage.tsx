import { useState, useEffect } from 'react';
import { useGetMyPayrollsQuery, useGetPayslipUrlQuery } from './payrollApi';
import Spinner from '@/components/ui/Spinner';
import Badge from '@/components/ui/Badge';

function DownloadButton({ payrollId }: { payrollId: string }) {
  const [skip, setSkip] = useState(true);
  const [attempted, setAttempted] = useState(false);
  const { data, isFetching, isError } = useGetPayslipUrlQuery(payrollId, { skip });

  useEffect(() => {
    if (data?.url && !skip) {
      window.open(data.url, '_blank', 'noopener,noreferrer');
      setSkip(true);
    }
  }, [data, skip]);

  const handleClick = () => {
    setAttempted(true);
    setSkip(false);
  };

  if (attempted && isError) {
    return (
      <p className="mt-4 text-sm text-amber-600">
        Payslip is still being generated — please try again in a moment.
      </p>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={isFetching}
      className="mt-4 inline-block text-sm text-[#1E3A5F] hover:underline disabled:opacity-50"
    >
      {isFetching ? 'Generating link...' : 'Download PDF'}
    </button>
  );
}

export default function PayslipPage() {
  const { data: payrolls, isLoading } = useGetMyPayrollsQuery();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = payrolls?.find((p: any) => p.id === selectedId) ?? payrolls?.[0];

  const months = ['', 'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  if (isLoading) return <Spinner />;

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">My Payslips</h1>

      {payrolls && payrolls.length > 0 ? (
        <>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">Select Month</label>
            <select
              value={selected?.id ?? ''}
              onChange={(e) => setSelectedId(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              {payrolls.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {months[p.periodMonth]} {p.periodYear}
                </option>
              ))}
            </select>
          </div>

          {selected && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h2 className="font-semibold text-gray-900">{months[selected.periodMonth]} {selected.periodYear}</h2>
                  <p className="text-sm text-gray-500">Payslip</p>
                </div>
                <Badge label={selected.status} variant={selected.status === 'PAID' ? 'green' : selected.status === 'APPROVED' ? 'blue' : 'yellow'} />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3 pb-1 border-b">Earnings</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-gray-500">Basic Salary</span><span>₹{((selected.basicSalary ?? 0) / 100).toLocaleString('en-IN')}</span></div>
                    <div className="flex justify-between font-semibold border-t pt-2"><span>Gross</span><span>₹{((selected.grossSalary ?? 0) / 100).toLocaleString('en-IN')}</span></div>
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3 pb-1 border-b">Deductions</h3>
                  <div className="space-y-2 text-sm">
                    {(selected.lopDays ?? 0) > 0 && (
                      <div className="flex justify-between text-red-600"><span>LOP ({selected.lopDays} day{selected.lopDays > 1 ? 's' : ''})</span><span>—</span></div>
                    )}
                    <div className="flex justify-between"><span className="text-gray-500">PF (Employee)</span><span>₹{((selected.pfEmployee ?? 0) / 100).toLocaleString('en-IN')}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">ESI (Employee)</span><span>₹{((selected.esiEmployee ?? 0) / 100).toLocaleString('en-IN')}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">Prof. Tax</span><span>₹{((selected.pt ?? 0) / 100).toLocaleString('en-IN')}</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">TDS</span><span>₹{((selected.tds ?? 0) / 100).toLocaleString('en-IN')}</span></div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t flex justify-between items-center">
                <span className="font-semibold text-gray-900">Net Salary</span>
                <span className="text-xl font-bold text-[#1E3A5F]">₹{((selected.netSalary ?? 0) / 100).toLocaleString('en-IN')}</span>
              </div>

              {(selected.status === 'APPROVED' || selected.status === 'PAID') && (
                <DownloadButton payrollId={selected.id} />
              )}
            </div>
          )}
        </>
      ) : (
        <p className="text-gray-400 text-sm">No payslips available</p>
      )}
    </div>
  );
}

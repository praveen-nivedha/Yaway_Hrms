import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useCreateEmployeeMutation } from './employeesApi';
import { useGetDepartmentsQuery } from '@/features/departments/departmentsApi';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';

const schema = z.object({
  firstName: z.string().min(1, 'First name required'),
  lastName: z.string().min(1, 'Last name required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  employeeCode: z.string().min(1, 'Employee code required'),
  departmentId: z.string().min(1, 'Department required'),
  joiningDate: z.string().min(1, 'Joining date required'),
  attendanceMode: z.enum(['IP_WHITELIST', 'GEO_FENCE', 'KIOSK']),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  panNumber: z.string().optional(),
  aadharNumber: z.string().optional(),
  pfNumber: z.string().optional(),
  esiNumber: z.string().optional(),
  bankAccountNo: z.string().optional(),
  bankIfsc: z.string().optional(),
  bankName: z.string().optional(),
});

type EmployeeForm = z.infer<typeof schema>;

export default function AddEmployeePage() {
  const navigate = useNavigate();
  const [createEmployee, { isLoading }] = useCreateEmployeeMutation();
  const { data: departments } = useGetDepartmentsQuery();

  const { register, handleSubmit, formState: { errors } } = useForm<EmployeeForm>({
    resolver: zodResolver(schema),
    defaultValues: { attendanceMode: 'IP_WHITELIST' },
  });

  const onSubmit = async (data: EmployeeForm) => {
    try {
      // Strip empty strings so optional fields don't fail API validation
      const payload = Object.fromEntries(
        Object.entries(data).filter(([, v]) => v !== '' && v !== undefined)
      );
      await createEmployee(payload).unwrap();
      toast.success('Employee created successfully');
      navigate('/employees');
    } catch (err: any) {
      const msg = err?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : (msg ?? 'Failed to create employee'));
    }
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Add Employee</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Input label="First Name" {...register('firstName')} error={errors.firstName?.message} />
          <Input label="Last Name" {...register('lastName')} error={errors.lastName?.message} />
          <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
          <Input label="Employee Code" {...register('employeeCode')} error={errors.employeeCode?.message} />
          <Input label="Phone" {...register('phone')} />
          <Input label="Password" type="password" {...register('password')} error={errors.password?.message} />
          <div>
            <Select label="Department" {...register('departmentId')} error={errors.departmentId?.message}>
              <option value="">Select department...</option>
              {departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>
          <Input label="Joining Date" type="date" {...register('joiningDate')} error={errors.joiningDate?.message} />
          <div>
            <Select label="Attendance Mode" {...register('attendanceMode')}>
              <option value="IP_WHITELIST">IP Whitelist</option>
              <option value="GEO_FENCE">Geo Fence</option>
              <option value="KIOSK">Kiosk</option>
            </Select>
          </div>
        </div>

        <div className="border-t border-gray-100 pt-4">
          <h3 className="text-sm font-medium text-gray-700 mb-3">Statutory Details</h3>
          <div className="grid grid-cols-2 gap-4">
            <Input label="PAN Number" {...register('panNumber')} />
            <Input label="Aadhar Number" {...register('aadharNumber')} />
            <Input label="PF Number" {...register('pfNumber')} />
            <Input label="ESI Number" {...register('esiNumber')} />
            <Input label="Bank Name" {...register('bankName')} />
            <Input label="Account Number" {...register('bankAccountNo')} />
            <Input label="IFSC Code" {...register('bankIfsc')} />
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={isLoading}>{isLoading ? 'Creating...' : 'Create Employee'}</Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/employees')}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}

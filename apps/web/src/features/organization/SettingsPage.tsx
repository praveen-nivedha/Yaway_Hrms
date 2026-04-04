import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useGetOrganizationQuery, useUpdateOrganizationMutation } from './organizationApi';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

export default function SettingsPage() {
  const { data: org, isLoading } = useGetOrganizationQuery();
  const [updateOrg, { isLoading: updating }] = useUpdateOrganizationMutation();

  const { register, handleSubmit, reset } = useForm({
    defaultValues: { name: '', logo: '', primaryColor: '', timezone: '' },
  });

  useEffect(() => {
    if (org) {
      reset({
        name: org.name,
        logo: org.logo ?? '',
        primaryColor: org.primaryColor,
        timezone: org.timezone,
      });
    }
  }, [org, reset]);

  const onSubmit = async (data: any) => {
    try {
      await updateOrg(data).unwrap();
      toast.success('Settings updated');
    } catch {
      toast.error('Failed to update settings');
    }
  };

  if (isLoading) return <Spinner />;

  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Organization Settings</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="bg-white rounded-lg border border-gray-200 p-6 space-y-4">
        <Input label="Organization Name" {...register('name')} />
        <Input label="Logo URL" {...register('logo')} placeholder="https://..." />
        <Input label="Primary Color" type="color" {...register('primaryColor')} />
        <Input label="Timezone" {...register('timezone')} placeholder="Asia/Kolkata" />
        <Button type="submit" disabled={updating}>{updating ? 'Saving...' : 'Save Settings'}</Button>
      </form>
    </div>
  );
}

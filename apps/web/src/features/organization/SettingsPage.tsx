import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useGetOrganizationQuery, useUpdateOrganizationMutation } from './organizationApi';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';

type SettingsForm = {
  name: string;
  logo: string;
  primaryColor: string;
  timezone: string;
  recruitment: boolean;
  performance: boolean;
  compliance: boolean;
  announcements: boolean;
};

export default function SettingsPage() {
  const { data: org, isLoading } = useGetOrganizationQuery();
  const [updateOrg, { isLoading: updating }] = useUpdateOrganizationMutation();

  const { register, handleSubmit, reset } = useForm<SettingsForm>({
    defaultValues: {
      name: '',
      logo: '',
      primaryColor: '#1E3A5F',
      timezone: 'Asia/Kolkata',
      recruitment: true,
      performance: true,
      compliance: true,
      announcements: true,
    },
  });

  useEffect(() => {
    if (!org) return;

    reset({
      name: org.name,
      logo: org.logo ?? '',
      primaryColor: org.primaryColor,
      timezone: org.timezone,
      recruitment: org.featureFlags?.recruitment !== false,
      performance: org.featureFlags?.performance !== false,
      compliance: org.featureFlags?.compliance !== false,
      announcements: org.featureFlags?.announcements !== false,
    });
  }, [org, reset]);

  const onSubmit = async (data: SettingsForm) => {
    try {
      await updateOrg({
        name: data.name,
        logo: data.logo || undefined,
        primaryColor: data.primaryColor,
        timezone: data.timezone,
        featureFlags: {
          recruitment: data.recruitment,
          performance: data.performance,
          compliance: data.compliance,
          announcements: data.announcements,
        },
      }).unwrap();
      toast.success('Settings updated');
    } catch (error: unknown) {
      const message =
        typeof error === 'object' &&
        error !== null &&
        'data' in error
          ? (error as { data?: { message?: string | string[] } }).data?.message
          : undefined;
      toast.error(Array.isArray(message) ? message[0] : (message ?? 'Failed to update settings'));
    }
  };

  if (isLoading) return <Spinner />;
  if (!org) {
    return <div className="text-sm text-gray-500">Organization settings are unavailable right now.</div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Organization Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage the workspace identity and switch product modules on or off.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-gray-800">Identity</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input label="Organization Name" {...register('name')} />
            <Input label="Timezone" {...register('timezone')} placeholder="Asia/Kolkata" />
            <Input label="Logo URL" {...register('logo')} placeholder="https://..." className="md:col-span-2" />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Primary Color</label>
              <div className="flex items-center gap-3 rounded-md border border-gray-300 px-3 py-2">
                <input type="color" {...register('primaryColor')} className="h-8 w-10 border-0 bg-transparent p-0" />
                <span className="text-sm text-gray-600">Used on the application shell and org accent.</span>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-gray-800">Feature Flags</h2>
          <p className="mt-1 text-sm text-gray-500">
            These flags control the sidebar and guarded modules for the organization.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {[
              ['recruitment', 'Recruitment'],
              ['performance', 'Performance'],
              ['compliance', 'Compliance'],
              ['announcements', 'Announcements'],
            ].map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-md border border-gray-200 px-4 py-3"
              >
                <div>
                  <div className="text-sm font-medium text-gray-800">{label}</div>
                  <div className="text-xs text-gray-500">Enable {label.toLowerCase()} workflows</div>
                </div>
                <input type="checkbox" {...register(key as keyof SettingsForm)} className="h-4 w-4 accent-[#1E3A5F]" />
              </label>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" disabled={updating}>
            {updating ? 'Saving...' : 'Save Settings'}
          </Button>
        </div>
      </form>
    </div>
  );
}

import { useGetOrganizationQuery } from '@/features/organization/organizationApi';

export function useFeatureFlag(feature: string): boolean {
  const { data: org } = useGetOrganizationQuery();
  if (!org) return true;
  return org.featureFlags[feature] !== false;
}

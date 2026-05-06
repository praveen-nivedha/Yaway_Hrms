import { createClient } from '@supabase/supabase-js';

export async function createPayslipSignedUrl(storagePath: string): Promise<string> {
  const bucket = process.env.SUPABASE_DOCUMENTS_BUCKET ?? 'documents';
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
  const { data } = await supabase.storage.from(bucket).createSignedUrl(storagePath, 60 * 60); // 1-hour URL
  if (!data?.signedUrl) throw new Error('Failed to generate payslip URL');
  return data.signedUrl;
}

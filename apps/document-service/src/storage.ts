import { createClient } from '@supabase/supabase-js';

function getSupabase() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

function getBucket() { return process.env.SUPABASE_DOCUMENTS_getBucket() ?? 'documents'; }

export async function uploadPdf(buffer: Buffer, filename: string): Promise<string> {
  const supabase = getSupabase();
  const { error } = await supabase.storage.from(getBucket()).upload(filename, buffer, {
    contentType: 'application/pdf',
    upsert: true,
  });
  if (error) throw new Error(`Supabase upload failed: ${error.message}`);
  return filename;
}

export async function createSignedUrl(path: string, expiresInSeconds: number): Promise<string> {
  const supabase = getSupabase();
  const { data } = await supabase.storage.from(getBucket()).createSignedUrl(path, expiresInSeconds);
  if (!data?.signedUrl) throw new Error('Failed to create signed URL');
  return data.signedUrl;
}

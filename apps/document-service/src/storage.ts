import { createClient } from '@supabase/supabase-js';

function getSupabase() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}

const BUCKET = process.env.SUPABASE_DOCUMENTS_BUCKET ?? 'documents';

export async function uploadPdf(buffer: Buffer, filename: string): Promise<string> {
  const supabase = getSupabase();
  const { error } = await supabase.storage.from(BUCKET).upload(filename, buffer, {
    contentType: 'application/pdf',
    upsert: true,
  });
  if (error) throw new Error(`Supabase upload failed: ${error.message}`);

  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(filename, 60 * 60 * 24 * 30);
  if (!data?.signedUrl) throw new Error('Failed to create signed URL');
  return data.signedUrl;
}

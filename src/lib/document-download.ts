import { supabase } from "@/integrations/supabase/client";

export async function getDownloadUrl(path: string) {
  const { data, error } = await supabase.storage
    .from("generated-docs")
    .createSignedUrl(path, 60);

  if (error) throw error;
  return data.signedUrl;
}

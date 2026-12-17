import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  // Next.js solo inyecta en el navegador las variables NEXT_PUBLIC_ leídas de forma literal.
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

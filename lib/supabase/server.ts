import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { supabaseEnv } from "./env";

export async function createClient() {
  // La sesión es distinta en cada petición. Sin esto, Next (Cache Components)
  // intenta prerenderizar y choca con el Date.now() que usa Supabase al
  // validar el token.
  await connection();
  const cookieStore = await cookies();
  const { url, anonKey } = supabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Desde un componente de servidor no se pueden escribir cookies;
          // proxy.ts se encarga de refrescar la sesión.
        }
      },
    },
  });
}

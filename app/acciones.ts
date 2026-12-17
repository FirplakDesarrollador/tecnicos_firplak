"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { COOKIE_USUARIO_LOCAL } from "@/lib/offline/politica-cache";

export async function cerrarSesion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const jar = await cookies();
  jar.set(COOKIE_USUARIO_LOCAL, "", { path: "/", maxAge: 0 });
  redirect("/login");
}

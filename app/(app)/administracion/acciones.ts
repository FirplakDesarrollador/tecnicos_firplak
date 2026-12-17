"use server";

/**
 * Acciones de Administración (solo desarrollador), como pages/management y
 * components/user_card de FlutterFlow.
 */
import { revalidatePath } from "next/cache";
import { createClient as clienteSinSesion } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { usuarioDelModulo } from "@/lib/datos/sesion";
import { urlFotoValida, validarNuevaCuenta, type NuevaCuenta } from "@/lib/administracion";
import { ROLES } from "@/lib/permisos";

export type Resultado = { ok: true; mensaje: string } | { ok: false; error: string; campos?: Record<string, string> };
const SIN_PERMISO: Resultado = { ok: false, error: "Solo el rol desarrollador puede administrar usuarios." };

export async function actualizarFoto(usuarioId: number, url: string): Promise<Resultado> {
  if (!(await usuarioDelModulo("administracion"))) return SIN_PERMISO;
  if (!urlFotoValida(url, process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) return { ok: false, error: "La foto no es válida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("Usuarios").update({ url_foto: url }).eq("id", usuarioId).select("id");
  if (error || !data?.length)
    return { ok: false, error: "La foto se subió, pero no se pudo actualizar el usuario. Intenta de nuevo." };
  revalidatePath("/administracion");
  return { ok: true, mensaje: "La foto de perfil se actualizó." };
}

/** Correo de restablecimiento de contraseña de Supabase Auth. */
export async function enviarRestablecimiento(usuarioId: number): Promise<Resultado> {
  if (!(await usuarioDelModulo("administracion"))) return SIN_PERMISO;
  const supabase = await createClient();
  const { data } = await supabase.from("Usuarios").select("correo").eq("id", usuarioId).maybeSingle();
  if (!data?.correo) return { ok: false, error: "El usuario no tiene correo." };
  const { error } = await supabase.auth.resetPasswordForEmail(data.correo);
  if (error) return { ok: false, error: "No se pudo enviar el correo. Intenta más tarde." };
  return { ok: true, mensaje: "Enviamos el correo para restablecer la contraseña." };
}

/**
 * Crea la cuenta en Supabase Auth como FlutterFlow (registro con correo y
 * contraseña). Se hace con un cliente sin sesión para no cambiar la sesión de
 * quien la crea. Nombres, apellidos y rol viajan como metadatos; FlutterFlow
 * no los guarda en `Usuarios` y aquí tampoco (ver el análisis).
 */
export async function crearCuenta(c: NuevaCuenta): Promise<Resultado> {
  if (!(await usuarioDelModulo("administracion"))) return SIN_PERMISO;
  const campos = validarNuevaCuenta(c);
  if (!(ROLES as readonly string[]).includes(c.rol)) campos.rol = "Elige un rol válido.";
  if (Object.keys(campos).length > 0) return { ok: false, error: "Revisa los campos marcados.", campos };
  const supabase = clienteSinSesion(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const nombres = c.nombres.trim();
  const apellidos = c.apellidos.trim();
  const { error } = await supabase.auth.signUp({
    email: c.correo.trim(),
    password: c.clave,
    options: { data: { full_name: `${nombres} ${apellidos}`, nombres, apellidos, rol: c.rol } },
  });
  if (error) {
    const yaExiste = /registered|already/i.test(error.message);
    return { ok: false, error: yaExiste ? "Ya existe una cuenta con ese correo." : "No se pudo crear la cuenta. Intenta de nuevo." };
  }
  return { ok: true, mensaje: "Cuenta creada. Falta registrar el usuario con su rol en la tabla de usuarios." };
}

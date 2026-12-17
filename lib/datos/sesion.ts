/**
 * Usuario de la sesión y su rol, leídos en el servidor como en FlutterFlow:
 * `Usuarios` donde `user_id` es el usuario autenticado; el rol es
 * `Usuarios.rol`. Los permisos por módulo están en `lib/permisos.ts`.
 */
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { esRolConocido, puedeVerModulo } from "@/lib/permisos";

export type Usuario = {
  id: number;
  nombre: string;
  rol: string | null;
  correo: string;
  nombres: string;
  apellidos: string;
};

export type Sesion =
  | { estado: "sin_sesion" }
  | { estado: "error"; mensaje: string }
  | { estado: "sin_perfil"; correo: string | null }
  | { estado: "sin_rol"; usuario: Usuario }
  | { estado: "ok"; usuario: Usuario };

export const obtenerSesion = cache(async (): Promise<Sesion> => {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { estado: "sin_sesion" };

  const { data, error } = await supabase
    .from("Usuarios")
    .select("id, display_name, nombres, apellidos, rol, correo")
    .eq("user_id", uid)
    .limit(1)
    .maybeSingle();

  if (error) return { estado: "error", mensaje: error.message };
  const correo = typeof claims.claims.email === "string" ? claims.claims.email : null;
  if (!data) return { estado: "sin_perfil", correo };

  const usuario: Usuario = {
    id: Number(data.id),
    nombre:
      data.display_name?.trim() ||
      [data.nombres, data.apellidos].filter(Boolean).join(" ").trim() ||
      data.correo,
    rol: data.rol ?? null,
    correo: data.correo,
    nombres: data.nombres ?? "",
    apellidos: data.apellidos ?? "",
  };
  return esRolConocido(usuario.rol) ? { estado: "ok", usuario } : { estado: "sin_rol", usuario };
});

export type SesionModulo =
  | { estado: "ok"; usuario: Usuario }
  | { estado: "error"; mensaje: string }
  | { estado: "sin_perfil"; correo: string | null };

/**
 * Para las páginas de un módulo: sin sesión va a /login; con un rol que no
 * ve el módulo (o sin rol reconocido) vuelve al inicio, como pide el menú.
 */
export async function exigirModulo(moduloId: string): Promise<SesionModulo> {
  const sesion = await obtenerSesion();
  if (sesion.estado === "sin_sesion") redirect("/login");
  if (sesion.estado === "error" || sesion.estado === "sin_perfil") return sesion;
  if (sesion.estado === "sin_rol" || !puedeVerModulo(sesion.usuario.rol, moduloId)) {
    redirect(`/?sin-permiso=${encodeURIComponent(moduloId)}`);
  }
  return sesion;
}

/** Para acciones de servidor: el usuario solo si su rol ve el módulo. */
export async function usuarioDelModulo(moduloId: string): Promise<Usuario | null> {
  const sesion = await obtenerSesion();
  if (sesion.estado !== "ok" || !puedeVerModulo(sesion.usuario.rol, moduloId)) return null;
  return sesion.usuario;
}

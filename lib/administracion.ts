/**
 * Reglas de "Administración" (pages/management y components/user_card de
 * FlutterFlow). Lógica pura.
 */
import { iniciaPor } from "./visitas";

export const BUCKET_PUBLICO = "publico";

export type UsuarioAdmin = {
  id: number;
  created_at: string | null;
  display_name: string | null;
  correo: string;
  rol: string | null;
  url_foto: string | null;
  tiene_acceso: boolean;
};

/** Búsqueda por nombre, correo o rol, como FlutterFlow. */
export function filtrarUsuarios(lista: UsuarioAdmin[], q: string): UsuarioAdmin[] {
  const t = q.trim();
  if (!t) return lista;
  return lista.filter(
    (u) => iniciaPor(t, u.display_name ?? "Null") || iniciaPor(t, u.correo) || iniciaPor(t, u.rol ?? "Null"),
  );
}

export type NuevaCuenta = { correo: string; nombres: string; apellidos: string; clave: string; confirmar: string; rol: string };

/** Validadores del formulario "Crear usuario". */
export function validarNuevaCuenta(c: NuevaCuenta): Partial<Record<keyof NuevaCuenta, string>> {
  const e: Partial<Record<keyof NuevaCuenta, string>> = {};
  const correo = c.correo.trim();
  if (!correo) e.correo = "Escribe el correo.";
  else if (correo.length < 10 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(correo)) e.correo = "Escribe un correo válido.";
  else if (correo.length > 50) e.correo = "El correo admite 50 caracteres como máximo.";
  for (const campo of ["nombres", "apellidos"] as const) {
    const v = c[campo].trim();
    if (!v) e[campo] = campo === "nombres" ? "Escribe los nombres." : "Escribe los apellidos.";
    else if (v.length > 30) e[campo] = "Admite 30 caracteres como máximo.";
    else if (!/[A-Za-z ]/.test(v)) e[campo] = campo === "nombres" ? "Escribe un nombre válido." : "Escribe un apellido válido.";
  }
  if (!c.clave) e.clave = "Escribe la contraseña.";
  else if (c.clave.length < 7) e.clave = "La contraseña debe tener al menos 7 caracteres.";
  else if (c.clave.length > 30) e.clave = "La contraseña admite 30 caracteres como máximo.";
  if (c.clave && c.confirmar !== c.clave) e.confirmar = "Las contraseñas no coinciden.";
  if (!c.rol) e.rol = "Elige un rol para el nuevo usuario.";
  return e;
}

/** ¿La URL es una foto del bucket público en la carpeta de fotos de usuario? */
export function urlFotoValida(url: string, baseSupabase: string): boolean {
  const prefijo = `${baseSupabase.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET_PUBLICO}/fotos/usuarios/`;
  return url.startsWith(prefijo) && /^[\w.-]+$/.test(url.slice(prefijo.length));
}

// ---- Ayuda (pages/ayuda) ----

export type Ayuda = { id: number; titulo: string; link: string; descripcion: string };

/** FlutterFlow separa por las tres últimas letras del enlace: videos "mp4" e imágenes "jpg". */
export function separarAyudas(lista: Ayuda[]): { videos: Ayuda[]; imagenes: Ayuda[] } {
  const fin = (a: Ayuda) => a.link.slice(-3);
  return { videos: lista.filter((a) => fin(a) === "mp4"), imagenes: lista.filter((a) => fin(a) === "jpg") };
}

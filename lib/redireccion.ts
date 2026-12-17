/**
 * Devuelve una ruta interna segura a partir del parámetro `next`.
 * Evita redirecciones abiertas a otros dominios (por ejemplo `//sitio.com`).
 */
export function rutaSegura(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return "/";
  }
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/login/")) {
    return "/";
  }
  return next;
}

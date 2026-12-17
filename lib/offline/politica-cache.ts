/**
 * Reglas de caché del service worker, puras para poder probarlas.
 * `public/sw.js` usa los mismos nombres y la misma decisión.
 */

export const VERSION_CACHE = "v3";
export const COOKIE_USUARIO_LOCAL = "fpk_usuario";

export function nombreCachePaginas(usuario: string): string {
  return `tecnicos-paginas-${VERSION_CACHE}-${usuario.replace(/[^\w-]/g, "")}`;
}

export function usuarioDeCookie(cookie: string | null | undefined): string | null {
  if (!cookie) return null;
  const coincidencia = /(?:^|; )fpk_usuario=([^;]+)/.exec(cookie);
  if (!coincidencia) return null;
  try {
    const valor = decodeURIComponent(coincidencia[1]);
    return /^[\w-]+$/.test(valor) ? valor : null;
  } catch {
    return null;
  }
}

/** Páginas de la app que se pueden guardar para la persona que tiene sesión. */
export function rutaCacheable(pathname: string): boolean {
  if (pathname === "/login" || pathname === "/sin-conexion") return false;
  if (pathname.startsWith("/_next") || pathname.startsWith("/icons") || pathname.startsWith("/brand")) {
    return false;
  }
  return pathname === "/" || pathname.startsWith("/mi-agenda") || pathname.startsWith("/historial");
}

export type DecisionOffline = "red" | "cache" | "sin-conexion";

/**
 * Sin red: la página cacheada de ESA persona, o /sin-conexion si no hay
 * sesión local. Nunca se entrega la caché de otro usuario.
 */
export function decisionOffline(opts: {
  usuario: string | null;
  hayCacheDeEseUsuario: boolean;
}): DecisionOffline {
  if (!opts.usuario || !opts.hayCacheDeEseUsuario) return "sin-conexion";
  return "cache";
}

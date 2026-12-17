/**
 * Pide por adelantado las páginas de la agenda para que el service worker
 * pueda abrirlas sin red. Con internet, la navegación sigue yendo a la red.
 */
import { COOKIE_USUARIO_LOCAL, nombreCachePaginas, usuarioDeCookie } from "./politica-cache";

export async function precalentarRutas(rutas: string[]): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window) || !navigator.onLine) return;
  const usuario = usuarioDeCookie(document.cookie);
  if (!usuario) return;
  const cache = await caches.open(nombreCachePaginas(usuario));
  await Promise.all(
    rutas.map(async (ruta) => {
      try {
        const respuesta = await fetch(ruta, {
          credentials: "same-origin",
          headers: { Accept: "text/html" },
        });
        if (!respuesta.ok) return;
        const final = new URL(respuesta.url, window.location.origin);
        if (final.pathname === "/login" || final.pathname === "/sin-conexion") return;
        await cache.put(final.pathname + final.search, respuesta);
      } catch {
        // Si se va la red a mitad del precalentado, lo que ya se guardó sirve.
      }
    }),
  );
}

export function leerUsuarioLocal(): string | null {
  if (typeof document === "undefined") return null;
  return usuarioDeCookie(document.cookie);
}

export { COOKIE_USUARIO_LOCAL };

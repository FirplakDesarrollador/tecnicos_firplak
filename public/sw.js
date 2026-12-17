/*
 * Service worker de Técnicos Firplak.
 * - Nunca guarda páginas ni respuestas autenticadas: las navegaciones van
 *   siempre a la red y, si no hay conexión, se muestra /sin-conexion.
 * - No toca peticiones a otros dominios (Supabase incluido).
 * - Solo guarda archivos estáticos con huella (/_next/static), los íconos y
 *   el logo. Si cambian los íconos o el logo, sube VERSION.
 */
const VERSION = "v2";
const CACHE_ESTATICOS = `tecnicos-estaticos-${VERSION}`;
const CACHE_SIN_CONEXION = `tecnicos-sin-conexion-${VERSION}`;
const PAGINA_SIN_CONEXION = "/sin-conexion";

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_SIN_CONEXION);
      await cache.addAll([
        new Request(PAGINA_SIN_CONEXION, { cache: "reload", credentials: "omit" }),
        "/icons/icono-192.png",
        "/brand/firplak-wordmark-negativo.png",
      ]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      const vigentes = [CACHE_ESTATICOS, CACHE_SIN_CONEXION];
      const nombres = await caches.keys();
      await Promise.all(
        nombres.filter((n) => !vigentes.includes(n)).map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Supabase y cualquier otro dominio: el navegador los maneja directo.
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    evento.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(CACHE_SIN_CONEXION);
          const respaldo = await cache.match(PAGINA_SIN_CONEXION);
          return respaldo ?? Response.error();
        }
      })(),
    );
    return;
  }

  const esEstatico =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/brand/");
  if (!esEstatico) return;

  evento.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_ESTATICOS);
      const guardada = await cache.match(request);
      if (guardada) return guardada;
      const respuesta = await fetch(request);
      if (respuesta.ok && respuesta.type === "basic") {
        cache.put(request, respuesta.clone());
      }
      return respuesta;
    })(),
  );
});

/*
 * Service worker de Técnicos Firplak.
 * - Con red, las páginas se piden al servidor.
 * - Sin red, se sirve la copia de la persona identificada por la cookie
 *   fpk_usuario (no es la sesión). Si no hay copia de esa persona, /sin-conexion.
 * - No guarda /login ni respuestas de otros orígenes (Supabase).
 * - Los estáticos con huella se guardan igual que antes. Si cambian los
 *   íconos o esta lógica, sube VERSION.
 */
const VERSION = "v3";
const CACHE_ESTATICOS = `tecnicos-estaticos-${VERSION}`;
const CACHE_SIN_CONEXION = `tecnicos-sin-conexion-${VERSION}`;
const PREFIJO_PAGINAS = `tecnicos-paginas-${VERSION}-`;
const PAGINA_SIN_CONEXION = "/sin-conexion";
const COOKIE_USUARIO = "fpk_usuario";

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
      const nombres = await caches.keys();
      await Promise.all(
        nombres
          .filter((nombre) => !cacheVigente(nombre))
          .map((nombre) => caches.delete(nombre)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (evento) => {
  if (evento.data?.tipo !== "limpiar-paginas") return;
  evento.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(
        nombres.filter((nombre) => nombre.startsWith("tecnicos-paginas-")).map((nombre) => caches.delete(nombre)),
      );
    })(),
  );
});

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (esDocumento(request)) {
    evento.respondWith(responderDocumento(request, url));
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

function cacheVigente(nombre) {
  return nombre === CACHE_ESTATICOS || nombre === CACHE_SIN_CONEXION || nombre.startsWith(PREFIJO_PAGINAS);
}

function esDocumento(request) {
  if (request.mode === "navigate") return true;
  const rsc = request.headers.get("RSC") === "1" || request.headers.get("rsc") === "1";
  const prefetch =
    request.headers.get("Next-Router-Prefetch") === "1" ||
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch";
  return rsc && !prefetch;
}

function usuarioDe(request) {
  const cookie = request.headers.get("cookie") || "";
  const coincidencia = new RegExp(`(?:^|; )${COOKIE_USUARIO}=([^;]+)`).exec(cookie);
  if (!coincidencia) return null;
  try {
    const valor = decodeURIComponent(coincidencia[1]);
    return /^[\w-]+$/.test(valor) ? valor : null;
  } catch {
    return null;
  }
}

function rutaCacheable(pathname) {
  if (pathname === "/login" || pathname === "/sin-conexion") return false;
  return pathname === "/" || pathname.startsWith("/mi-agenda") || pathname.startsWith("/historial");
}

function claveDe(url, esRsc) {
  return `${url.origin}${url.pathname}${url.search}${esRsc ? "@@rsc" : ""}`;
}

async function responderDocumento(request, url) {
  const usuario = usuarioDe(request);
  const esRsc = request.mode !== "navigate";
  try {
    const respuesta = await fetch(request);
    if (
      usuario &&
      rutaCacheable(url.pathname) &&
      respuesta.ok &&
      respuesta.type === "basic" &&
      !terminoEnLogin(respuesta)
    ) {
      const cache = await caches.open(PREFIJO_PAGINAS + usuario);
      await cache.put(claveDe(url, esRsc), respuesta.clone());
    }
    return respuesta;
  } catch {
    if (!usuario) return paginaSinConexion();
    const cache = await caches.open(PREFIJO_PAGINAS + usuario);
    const exacta = await cache.match(claveDe(url, esRsc));
    if (exacta) return exacta;
    if (!esRsc) {
      const claves = await cache.keys();
      const base = url.origin + url.pathname;
      const parecida = claves.find((clave) => {
        const encontrada = new URL(clave.url);
        return encontrada.origin + encontrada.pathname === base && !clave.url.includes("@@rsc");
      });
      if (parecida) {
        const alternativa = await cache.match(parecida);
        if (alternativa) return alternativa;
      }
    }
    return paginaSinConexion();
  }
}

function terminoEnLogin(respuesta) {
  try {
    return new URL(respuesta.url).pathname === "/login";
  } catch {
    return false;
  }
}

async function paginaSinConexion() {
  const cache = await caches.open(CACHE_SIN_CONEXION);
  const respaldo = await cache.match(PAGINA_SIN_CONEXION);
  return respaldo ?? Response.error();
}

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "./env";
import { rutaSegura } from "../redireccion";
import { COOKIE_USUARIO_LOCAL } from "../offline/politica-cache";

const RUTA_LOGIN = "/login";
// Rutas que se ven sin sesión. Con sesión, solo /login redirige al inicio.
const RUTAS_PUBLICAS = [RUTA_LOGIN, "/sin-conexion"];

export async function actualizarSesion(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, anonKey } = supabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([clave, valor]) =>
          response.headers.set(clave, valor),
        );
      },
    },
  });

  // No pongas código entre createServerClient y getClaims: getClaims valida
  // el token y, si hace falta, lo refresca y reescribe las cookies.
  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims);

  const { pathname, search } = request.nextUrl;
  const esPublica = RUTAS_PUBLICAS.some(
    (ruta) => pathname === ruta || pathname.startsWith(`${ruta}/`),
  );

  if (!conSesion && !esPublica) {
    const destino = request.nextUrl.clone();
    destino.pathname = RUTA_LOGIN;
    destino.search = "";
    destino.searchParams.set("next", `${pathname}${search}`);
    const redireccion = redirigirConCookies(destino, response);
    borrarUsuarioLocal(redireccion);
    return redireccion;
  }

  if (conSesion && pathname === RUTA_LOGIN) {
    const siguiente = rutaSegura(request.nextUrl.searchParams.get("next"));
    const destino = new URL(siguiente, request.url);
    const redireccion = redirigirConCookies(destino, response);
    fijarUsuarioLocal(redireccion, data?.claims?.sub, request);
    return redireccion;
  }

  if (conSesion) fijarUsuarioLocal(response, data?.claims?.sub, request);
  return response;
}

function redirigirConCookies(destino: URL, base: NextResponse) {
  const redireccion = NextResponse.redirect(destino);
  base.cookies.getAll().forEach((cookie) => redireccion.cookies.set(cookie));
  base.headers.forEach((valor, clave) => {
    if (["cache-control", "expires", "pragma"].includes(clave)) {
      redireccion.headers.set(clave, valor);
    }
  });
  return redireccion;
}

/** Identifica la copia local de esta persona. No es la sesión: esa sigue en las cookies de Supabase. */
function fijarUsuarioLocal(respuesta: NextResponse, sub: unknown, request: NextRequest) {
  if (typeof sub !== "string" || !/^[\w-]+$/.test(sub)) return;
  respuesta.cookies.set(COOKIE_USUARIO_LOCAL, sub, {
    path: "/",
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    httpOnly: false,
    maxAge: 60 * 60 * 24 * 30,
  });
}

function borrarUsuarioLocal(respuesta: NextResponse) {
  respuesta.cookies.set(COOKIE_USUARIO_LOCAL, "", { path: "/", maxAge: 0 });
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Search } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO } from "@/app/componentes/estilos";
import { filtrarUsuarios, type UsuarioAdmin } from "@/lib/administracion";
import { exigirModulo } from "@/lib/datos/sesion";
import { formatearFecha } from "@/lib/fechas";
import { diaBogota } from "@/lib/servicios";
import { createClient } from "@/lib/supabase/server";
import { Seccion } from "../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";
import { AccionesUsuario, CrearCuenta } from "./controles";

export const metadata: Metadata = { title: "Administración | Técnicos Firplak" };

export default function Administracion({ searchParams }: PageProps<"/administracion">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Administración</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/administracion">["searchParams"] }) {
  const sesion = await exigirModulo("administracion");
  if (sesion.estado !== "ok") {
    return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  }
  const sp = await searchParams;
  const vista = sp.vista === "crear" ? "crear" : "usuarios";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";

  const pestana = (id: string, texto: string, href: string) => (
    <Link
      href={href}
      aria-current={vista === id ? "page" : undefined}
      className={`-mb-px inline-flex h-11 items-center border-b-2 px-3 text-sm font-medium ${
        vista === id ? "border-navy-700 text-texto-fuerte" : "border-transparent text-texto-suave hover:text-texto"
      }`}
    >
      {texto}
    </Link>
  );

  return (
    <>
      <nav aria-label="Secciones" className="mt-6 flex gap-1 border-b border-borde">
        {pestana("usuarios", "Gestionar usuarios", "/administracion")}
        {pestana("crear", "Crear usuario", "/administracion?vista=crear")}
      </nav>
      {vista === "crear" ? (
        <div className="mt-6">
          <Seccion titulo="Nueva cuenta">
            <p className="text-sm text-texto-suave">
              Crea la cuenta de acceso con correo y contraseña. El registro en la tabla de usuarios, con su rol, se hace aparte.
            </p>
            <CrearCuenta />
          </Seccion>
        </div>
      ) : (
        <Usuarios q={q} />
      )}
    </>
  );
}

async function Usuarios({ q }: { q: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("Usuarios")
    .select("id, created_at, display_name, correo, rol, url_foto, user_id")
    .order("display_name", { ascending: true });
  if (error) return <div className="mt-6"><AvisoError titulo="No pudimos cargar los usuarios" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  const lista: UsuarioAdmin[] = (data ?? []).map((u) => ({
    id: Number(u.id),
    created_at: u.created_at,
    display_name: u.display_name,
    correo: u.correo,
    rol: u.rol,
    url_foto: u.url_foto,
    tiene_acceso: u.user_id !== null,
  }));
  const visibles = filtrarUsuarios(lista, q);
  return (
    <>
      <form method="get" role="search" className="mt-6 flex gap-3">
        <label htmlFor="u-q" className="sr-only">Buscar por nombre, correo o rol</label>
        <input id="u-q" name="q" type="search" defaultValue={q} placeholder="Nombre, correo o rol" className={CAMPO} enterKeyHint="search" />
        <button type="submit" className={`${BOTON_PRIMARIO} shrink-0`}>
          <Search size={18} strokeWidth={1.75} aria-hidden="true" />
          Buscar
        </button>
      </form>
      <p className="mt-4 text-sm font-medium text-texto" aria-live="polite">
        {visibles.length === 1 ? "1 usuario" : `${visibles.length} usuarios`}
      </p>
      <ul className="mt-3 flex flex-col gap-3">
        {visibles.map((u) => {
          const nombre = u.display_name?.trim() || u.correo;
          const dia = diaBogota(u.created_at);
          return (
            <li key={u.id} className="flex items-start gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm">
              <AccionesUsuario usuarioId={u.id} nombre={nombre} foto={u.url_foto} />
              <div className="min-w-0 flex-1">
                <p className="text-[0.9375rem] font-medium text-texto-fuerte">{nombre}</p>
                <p className="text-sm text-texto-suave">Rol: {u.rol?.replace(/_/g, " ") ?? "sin rol"}</p>
                <p className="truncate text-sm text-texto-suave">{u.correo}</p>
                <p className="text-xs text-texto-suave">
                  {dia ? `Creado el ${formatearFecha(Date.parse(`${dia}T00:00:00Z`))}` : ""}
                  {!u.tiene_acceso && " · Sin cuenta de acceso"}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

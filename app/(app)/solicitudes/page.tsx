import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Inbox, Search } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO } from "@/app/componentes/estilos";
import { exigirModulo } from "@/lib/datos/sesion";
import { paginar } from "@/lib/datos/paginar";
import { createClient } from "@/lib/supabase/server";
import { aMarca, formatearFechaHora } from "@/lib/fechas";
import { COLUMNAS_SOLICITUD_CLIENTE, filtrarSolicitudes, type SolicitudCliente } from "@/lib/solicitudes";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";

export const metadata: Metadata = { title: "Solicitudes de clientes | Técnicos Firplak" };

export default function Solicitudes({ searchParams }: PageProps<"/solicitudes">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Solicitudes de clientes</h1>
      <p className="mt-2 text-sm text-texto-suave">Ábrela para revisarla y convertirla en un servicio.</p>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/solicitudes">["searchParams"] }) {
  const sesion = await exigirModulo("solicitudes");
  if (sesion.estado !== "ok") return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const supabase = await createClient();
  const r = await paginar<SolicitudCliente>((d, h) =>
    supabase.from("solicitudes_clientes").select(COLUMNAS_SOLICITUD_CLIENTE).order("created_at", { ascending: false }).order("id").range(d, h),
  );
  if (r.error !== null) return <div className="mt-6"><AvisoError titulo="No pudimos cargar las solicitudes" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  const lista = filtrarSolicitudes(r.datos, q);
  return (
    <>
      <form method="get" role="search" className="mt-6 flex gap-3">
        <label htmlFor="so-q" className="sr-only">Buscar</label>
        <input id="so-q" name="q" type="search" defaultValue={q} placeholder="Consecutivo, cliente, cédula o dirección" className={CAMPO} enterKeyHint="search" />
        <button type="submit" className={`${BOTON_PRIMARIO} shrink-0`}>
          <Search size={18} strokeWidth={1.75} aria-hidden="true" />
          Buscar
        </button>
      </form>
      <p className="mt-6 text-sm font-medium text-texto" aria-live="polite">{lista.length === 1 ? "1 solicitud" : `${lista.length} solicitudes`}</p>
      {lista.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-borde px-5 py-8 text-center">
          <Inbox size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
          <p className="mt-3 text-sm text-texto-suave">{q ? "Ninguna solicitud coincide." : "No hay solicitudes pendientes."}</p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {lista.map((s) => {
            const t = aMarca(s.created_at);
            return (
              <li key={s.id}>
                <Link href={`/solicitudes/${s.id}`} className="flex items-center gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/40">
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium text-texto-fuerte">{s.nombre_razon_social ?? s.persona_contacto ?? "Sin nombre"}</p>
                    <p className="text-sm text-texto-suave">{[s.consecutivo, s.tipodeservicio].filter(Boolean).join(" · ")}</p>
                    <p className="mt-1 text-sm text-texto">{[s.direccion, s.ciudad].filter(Boolean).join(", ")}</p>
                    {t !== null && <p className="mt-1 text-xs text-texto-suave">Recibida el {formatearFechaHora(t)}</p>}
                  </div>
                  <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-500" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

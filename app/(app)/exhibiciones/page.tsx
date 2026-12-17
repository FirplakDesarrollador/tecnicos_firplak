import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, MapPin, Search, Store } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA } from "@/app/componentes/estilos";
import { listarAsesoresSala, listarSalas } from "@/lib/datos/exhibiciones";
import { exigirModulo } from "@/lib/datos/sesion";
import { aFechaISO, ahoraBogota, formatearFecha } from "@/lib/fechas";
import { OPCIONES_MANTENIMIENTO, filtrarSalas, puedeFiltrarAsesorSala, type FiltrosSalas } from "@/lib/exhibiciones";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";

export const metadata: Metadata = { title: "Exhibiciones | Técnicos Firplak" };

export default function Exhibiciones({ searchParams }: PageProps<"/exhibiciones">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Exhibiciones</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Contenido({ searchParams }: { searchParams: PageProps<"/exhibiciones">["searchParams"] }) {
  const sesion = await exigirModulo("exhibiciones");
  if (sesion.estado !== "ok") {
    return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  }
  const rol = sesion.usuario.rol;
  const sp = await searchParams;
  const activo = uno(sp.estado) !== "inactivo";
  const conAsesor = puedeFiltrarAsesorSala(rol);
  const filtros: FiltrosSalas = {
    q: uno(sp.q).slice(0, 60),
    asesor: conAsesor && /^\d+$/.test(uno(sp.asesor)) ? Number(uno(sp.asesor)) : null,
    mantenimiento: OPCIONES_MANTENIMIENTO.some((o) => o.id === uno(sp.mant)) ? uno(sp.mant) : "",
  };
  const [resultado, asesores] = await Promise.all([
    listarSalas(sesion.usuario, activo),
    conAsesor ? listarAsesoresSala() : Promise.resolve([]),
  ]);
  if (resultado.error !== null) {
    return <div className="mt-6"><AvisoError titulo="No pudimos cargar las salas" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  }
  const lista = filtrarSalas(resultado.datos, filtros, aFechaISO(ahoraBogota()));
  const visibles = lista.slice(0, 200);

  return (
    <>
      <form method="get" role="search" className="mt-6 grid gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:grid-cols-2 sm:p-5">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor="e-q" className={ETIQUETA}>Buscar</label>
          <input id="e-q" name="q" type="search" defaultValue={filtros.q} placeholder="Sala, cliente, NIT, dirección, ciudad o contacto" className={CAMPO} enterKeyHint="search" />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="e-estado" className={ETIQUETA}>Estado</label>
          <select id="e-estado" name="estado" defaultValue={activo ? "activo" : "inactivo"} className={CAMPO}>
            <option value="activo">Activas</option>
            <option value="inactivo">Inactivas</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="e-mant" className={ETIQUETA}>Último mantenimiento</label>
          <select id="e-mant" name="mant" defaultValue={filtros.mantenimiento} className={CAMPO}>
            <option value="">Cualquiera</option>
            {OPCIONES_MANTENIMIENTO.map((o) => (
              <option key={o.id} value={o.id}>{o.texto}</option>
            ))}
          </select>
        </div>
        {conAsesor && (
          <div className="flex flex-col gap-2 sm:col-span-2">
            <label htmlFor="e-asesor" className={ETIQUETA}>Asesor</label>
            <select id="e-asesor" name="asesor" defaultValue={filtros.asesor ?? ""} className={CAMPO}>
              <option value="">Todos los asesores</option>
              {asesores.map((a) => (
                <option key={a.id} value={a.id}>{a.nombre}</option>
              ))}
            </select>
          </div>
        )}
        <div className="sm:col-span-2">
          <button type="submit" className={`${BOTON_PRIMARIO} w-full sm:w-auto`}>
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            Buscar
          </button>
        </div>
      </form>

      <section aria-labelledby="e-total" className="mt-6">
        <h2 id="e-total" className="text-sm font-medium text-texto" aria-live="polite">
          {lista.length === 1 ? "1 sala" : `${lista.length} salas`}
          {lista.length > visibles.length && `; se muestran las primeras ${visibles.length}. Usa los filtros para acotar.`}
        </h2>
        {lista.length === 0 ? (
          <div className="mt-3 rounded-md border border-dashed border-borde px-5 py-8 text-center">
            <Store size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
            <p className="mt-3 text-sm text-texto-suave">Ninguna sala coincide con los filtros.</p>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {visibles.map((s) => {
              const ultimo = s.ultimo_mantenimiento_fecha_cierre?.slice(0, 10);
              return (
                <li key={s.id}>
                  <Link href={`/exhibiciones/${s.id}`} className="group flex items-center gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/40">
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-medium text-texto-fuerte">{s.nombre ?? "Sala sin nombre"}</p>
                      <p className="text-sm text-texto-suave">{[s.cliente_nombre, s.nit].filter(Boolean).join(" · ")}</p>
                      <p className="mt-2 flex items-start gap-2 text-sm text-texto">
                        <MapPin size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
                        <span className="min-w-0">{[s.direccion, s.ciudad].filter(Boolean).join(", ") || "Sin dirección"}</span>
                      </p>
                      <p className="mt-1 text-xs text-texto-suave">
                        {[s.asesor_comercial_nombre && `Asesor: ${s.asesor_comercial_nombre}`, ultimo ? `Último mantenimiento: ${formatearFecha(Date.parse(`${ultimo}T00:00:00Z`))}` : "Sin mantenimiento registrado"]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-500" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

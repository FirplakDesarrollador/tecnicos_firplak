import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCheck, Search } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA } from "@/app/componentes/estilos";
import { listarAprobaciones, listarAsesoresMac } from "@/lib/datos/servicios";
import { exigirModulo } from "@/lib/datos/sesion";
import {
  ESTADOS_PESTANA,
  TIPOS_APROBACION,
  filtrarAprobaciones,
  filtrosAvanzadosAprobacion,
  tipoAprobacionInicial,
  type EstadoPestana,
  type FiltrosAprobacion,
  type TipoAprobacion,
} from "@/lib/servicios";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";
import { TarjetaServicio } from "../componentes/tarjeta-servicio";

export const metadata: Metadata = { title: "Aprobaciones | Técnicos Firplak" };

const PESTANAS: Record<EstadoPestana, string> = { Pendiente: "Pendientes", Aprobado: "Aprobados", Rechazado: "Rechazados" };
const fecha = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export default function Aprobaciones({ searchParams }: PageProps<"/aprobaciones">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Aprobaciones</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/aprobaciones">["searchParams"] }) {
  const sesion = await exigirModulo("aprobaciones");
  if (sesion.estado !== "ok") {
    return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  }
  const rol = sesion.usuario.rol;
  const sp = await searchParams;
  const tipoPedido = TIPOS_APROBACION.find((t) => t.id === sp.tipo)?.id ?? null;
  const tipo: TipoAprobacion | null = tipoPedido ?? tipoAprobacionInicial(rol);
  const pestana: EstadoPestana = ESTADOS_PESTANA.find((e) => e === sp.estado) ?? "Pendiente";
  const avanzados = filtrosAvanzadosAprobacion(rol);
  const filtros: FiltrosAprobacion = {
    q: typeof sp.q === "string" ? sp.q.slice(0, 60) : "",
    estadoServicio: avanzados && (sp.servicio === "Abiertos" || sp.servicio === "Cerrados") ? sp.servicio : "",
    desde: avanzados ? fecha(sp.desde) : "",
    hasta: avanzados ? fecha(sp.hasta) : "",
    asesorMac: avanzados && typeof sp.mac === "string" && /^\d+$/.test(sp.mac) ? Number(sp.mac) : null,
  };

  const [resultado, asesores] = await Promise.all([
    tipo ? listarAprobaciones(sesion.usuario, tipo, pestana) : Promise.resolve(null),
    avanzados ? listarAsesoresMac() : Promise.resolve([]),
  ]);

  const enlace = (estado: EstadoPestana) => {
    const p = new URLSearchParams();
    if (tipo) p.set("tipo", tipo);
    p.set("estado", estado);
    if (filtros.q) p.set("q", filtros.q);
    return `/aprobaciones?${p}`;
  };

  return (
    <>
      <form method="get" role="search" className="mt-6 grid gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:grid-cols-2 sm:p-5">
        <input type="hidden" name="estado" value={pestana} />
        <div className="flex flex-col gap-2">
          <label htmlFor="a-tipo" className={ETIQUETA}>Aprobación</label>
          <select id="a-tipo" name="tipo" defaultValue={tipo ?? ""} className={CAMPO} required>
            <option value="" disabled>Elige el tipo</option>
            {TIPOS_APROBACION.map((t) => (
              <option key={t.id} value={t.id}>{t.texto}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="a-q" className={ETIQUETA}>Consecutivo</label>
          <input id="a-q" name="q" type="search" defaultValue={filtros.q} className={CAMPO} enterKeyHint="search" />
        </div>
        {avanzados && (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor="a-servicio" className={ETIQUETA}>Estado del servicio</label>
              <select id="a-servicio" name="servicio" defaultValue={filtros.estadoServicio} className={CAMPO}>
                <option value="">Todos</option>
                <option value="Abiertos">Abiertos</option>
                <option value="Cerrados">Cerrados</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="a-mac" className={ETIQUETA}>Asesor mac</label>
              <select id="a-mac" name="mac" defaultValue={filtros.asesorMac ?? ""} className={CAMPO}>
                <option value="">Todos</option>
                {asesores.map((a) => (
                  <option key={a.id} value={a.id}>{a.nombre}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="a-desde" className={ETIQUETA}>Creado desde</label>
              <input id="a-desde" name="desde" type="date" defaultValue={filtros.desde} className={CAMPO} />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="a-hasta" className={ETIQUETA}>Hasta</label>
              <input id="a-hasta" name="hasta" type="date" defaultValue={filtros.hasta} className={CAMPO} />
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className={`${BOTON_PRIMARIO} flex-1 sm:flex-none`}>
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            Buscar
          </button>
        </div>
      </form>

      {!tipo ? (
        <p className="mt-6 text-sm text-texto-suave">Elige el tipo de aprobación y pulsa Buscar.</p>
      ) : (
        <>
          <nav aria-label="Estado de la aprobación" className="mt-6 flex gap-1 border-b border-borde">
            {ESTADOS_PESTANA.map((e) => (
              <Link
                key={e}
                href={enlace(e)}
                aria-current={e === pestana ? "page" : undefined}
                className={`-mb-px inline-flex h-11 items-center border-b-2 px-3 text-sm font-medium ${
                  e === pestana ? "border-navy-700 text-texto-fuerte" : "border-transparent text-texto-suave hover:text-texto"
                }`}
              >
                {PESTANAS[e]}
              </Link>
            ))}
          </nav>
          {resultado && resultado.error !== null ? (
            <div className="mt-4"><AvisoError titulo="No pudimos cargar las aprobaciones" detalle="Revisa tu conexión e intenta de nuevo." /></div>
          ) : (
            <Lista servicios={filtrarAprobaciones(resultado?.datos ?? [], filtros)} pestana={pestana} />
          )}
        </>
      )}
    </>
  );
}

function Lista({ servicios, pestana }: { servicios: Parameters<typeof filtrarAprobaciones>[0]; pestana: EstadoPestana }) {
  const visibles = servicios.slice(0, 200);
  return (
    <section aria-label={PESTANAS[pestana]} className="mt-4">
      <p className="text-sm font-medium text-texto" aria-live="polite">
        {servicios.length === 1 ? "1 servicio" : `${servicios.length} servicios`}
        {servicios.length > visibles.length && `; se muestran los primeros ${visibles.length}.`}
      </p>
      {servicios.length === 0 ? (
        <div className="mt-3 rounded-md border border-dashed border-borde px-5 py-8 text-center">
          <CheckCheck size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
          <p className="mt-3 text-sm text-texto-suave">No hay servicios en esta pestaña.</p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {visibles.map((s) => (
            <li key={s.id}>
              <TarjetaServicio servicio={s} href={`/servicios/${s.id}`} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

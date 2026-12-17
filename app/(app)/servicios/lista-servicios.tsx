import Link from "next/link";
import { FolderOpen, Search } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA } from "@/app/componentes/estilos";
import { conEquipo, listarAsesoresMac, listarServicios } from "@/lib/datos/servicios";
import type { Usuario } from "@/lib/datos/sesion";
import {
  ESTADOS_VISITA,
  filtrarServicios,
  puedeFiltrarAsesorMac,
  puedeFiltrarTecnico,
  puedeVerSinAsignar,
  type FiltrosServicios,
} from "@/lib/servicios";
import { AvisoError } from "../componentes/estados";
import { TarjetaServicio } from "../componentes/tarjeta-servicio";

type Params = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export function leerFiltros(sp: Params): FiltrosServicios {
  const mac = uno(sp.mac);
  return {
    q: uno(sp.q).slice(0, 60),
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(uno(sp.fecha)) ? uno(sp.fecha) : "",
    tecnico: uno(sp.tecnico).slice(0, 120),
    estado: uno(sp.estado).slice(0, 30),
    asesorMac: /^\d+$/.test(mac) ? Number(mac) : null,
    sinAsignar: uno(sp.sin) === "1",
  };
}

/** Lista con filtros, compartida por servicios abiertos y cerrados. */
export async function ListaServicios({
  usuario,
  filtros,
  abiertos,
  ruta,
}: {
  usuario: Usuario;
  filtros: FiltrosServicios;
  abiertos: boolean;
  ruta: string;
}) {
  const equipo = await conEquipo(usuario);
  const [resultado, asesores] = await Promise.all([
    listarServicios(equipo, abiertos),
    abiertos && puedeFiltrarAsesorMac(usuario.rol) ? listarAsesoresMac() : Promise.resolve([]),
  ]);
  if (resultado.error !== null) {
    return (
      <div className="mt-6">
        <AvisoError titulo="No pudimos cargar los servicios" detalle="Revisa tu conexión e intenta de nuevo." />
      </div>
    );
  }
  const filtrosActivos = abiertos ? filtros : { ...filtros, tecnico: "", estado: "", asesorMac: null, sinAsignar: false };
  // Los cerrados más recientes primero; los abiertos en el orden de FlutterFlow.
  const base = abiertos ? resultado.datos : [...resultado.datos].reverse();
  const lista = filtrarServicios(base, filtrosActivos);
  const tecnicos = [...new Set(resultado.datos.map((s) => s.tecnico_nombre).filter((x): x is string => !!x))].sort();
  const hayFiltros =
    !!filtros.q || !!filtros.fecha || !!filtros.tecnico || !!filtros.estado || filtros.asesorMac !== null || filtros.sinAsignar;
  const visibles = lista.slice(0, 200);

  return (
    <>
      <form method="get" action={ruta} role="search" className="mt-6 grid gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:grid-cols-2 sm:p-5">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor="s-q" className={ETIQUETA}>
            Buscar
          </label>
          <input id="s-q" name="q" type="search" defaultValue={filtros.q} placeholder="Consecutivo, pedido, cliente, ciudad, cédula o técnico" enterKeyHint="search" className={CAMPO} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="s-fecha" className={ETIQUETA}>
            Fecha de solicitud
          </label>
          <input id="s-fecha" name="fecha" type="date" defaultValue={filtros.fecha} className={CAMPO} />
        </div>
        {abiertos && puedeFiltrarTecnico(usuario.rol) && (
          <>
            <div className="flex flex-col gap-2">
              <label htmlFor="s-estado" className={ETIQUETA}>
                Estado
              </label>
              <select id="s-estado" name="estado" defaultValue={filtros.estado} className={CAMPO}>
                <option value="">Todos los estados</option>
                {ESTADOS_VISITA.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="s-tecnico" className={ETIQUETA}>
                Técnico
              </label>
              <select id="s-tecnico" name="tecnico" defaultValue={filtros.tecnico} className={CAMPO}>
                <option value="">Todos los técnicos</option>
                {tecnicos.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        {abiertos && puedeFiltrarAsesorMac(usuario.rol) && (
          <div className="flex flex-col gap-2">
            <label htmlFor="s-mac" className={ETIQUETA}>
              Asesor mac
            </label>
            <select id="s-mac" name="mac" defaultValue={filtros.asesorMac ?? ""} className={CAMPO}>
              <option value="">Todos</option>
              {asesores.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </div>
        )}
        {abiertos && puedeVerSinAsignar(usuario.rol) && (
          <label className="flex min-h-11 items-center gap-3 text-sm text-texto sm:col-span-2">
            <input type="checkbox" name="sin" value="1" defaultChecked={filtros.sinAsignar} className="h-5 w-5 accent-navy-700" />
            Solo garantías sin asesor mac asignado
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className={`${BOTON_PRIMARIO} flex-1 sm:flex-none`}>
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            Buscar
          </button>
          {hayFiltros && (
            <Link href={ruta} className="inline-flex h-12 items-center rounded-sm px-4 text-sm font-medium text-texto hover:bg-navy-50">
              Limpiar filtros
            </Link>
          )}
        </div>
      </form>

      <section aria-labelledby="s-total" className="mt-6">
        <h2 id="s-total" className="text-sm font-medium text-texto" aria-live="polite">
          {lista.length === 1 ? "1 servicio" : `${lista.length} servicios`}
          {lista.length > visibles.length && `; se muestran los primeros ${visibles.length}. Usa los filtros para acotar.`}
        </h2>
        {lista.length === 0 ? (
          <div className="mt-3 rounded-md border border-dashed border-borde px-5 py-8 text-center">
            <FolderOpen size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
            <p className="mt-3 text-sm text-texto-suave">
              {hayFiltros ? "Ningún servicio coincide con los filtros." : abiertos ? "No hay servicios abiertos para ti." : "No hay servicios cerrados para ti."}
            </p>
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
    </>
  );
}

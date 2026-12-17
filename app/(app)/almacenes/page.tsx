import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Boxes, ChevronRight, MapPin, Search } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA } from "@/app/componentes/estilos";
import { listarAsesoresSala } from "@/lib/datos/exhibiciones";
import { exigirModulo } from "@/lib/datos/sesion";
import { puedeFiltrarAsesorAlmacen } from "@/lib/almacenes";
import { filtrarSalas } from "@/lib/exhibiciones";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";
import { listarAlmacenes } from "./datos";

export const metadata: Metadata = { title: "Inventario almacenes | Técnicos Firplak" };

export default function Almacenes({ searchParams }: PageProps<"/almacenes">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Inventario almacenes</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Contenido({ searchParams }: { searchParams: PageProps<"/almacenes">["searchParams"] }) {
  const sesion = await exigirModulo("almacenes");
  if (sesion.estado !== "ok") return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  const sp = await searchParams;
  const activo = uno(sp.estado) !== "inactivo";
  const conAsesor = puedeFiltrarAsesorAlmacen(sesion.usuario.rol);
  const q = uno(sp.q).slice(0, 60);
  const asesor = conAsesor && /^\d+$/.test(uno(sp.asesor)) ? Number(uno(sp.asesor)) : null;
  const [r, asesores] = await Promise.all([listarAlmacenes(sesion.usuario, activo), conAsesor ? listarAsesoresSala() : Promise.resolve([])]);
  if (r.error !== null) return <div className="mt-6"><AvisoError titulo="No pudimos cargar los almacenes" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  const lista = filtrarSalas(r.datos, { q, asesor, mantenimiento: "" }, "");
  const visibles = lista.slice(0, 200);
  return (
    <>
      <form method="get" role="search" className="mt-6 grid gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:grid-cols-2 sm:p-5">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor="al-q" className={ETIQUETA}>Buscar</label>
          <input id="al-q" name="q" type="search" defaultValue={q} placeholder="Almacén, cliente, NIT, dirección o ciudad" className={CAMPO} enterKeyHint="search" />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="al-estado" className={ETIQUETA}>Estado</label>
          <select id="al-estado" name="estado" defaultValue={activo ? "activo" : "inactivo"} className={CAMPO}>
            <option value="activo">Activos</option>
            <option value="inactivo">Inactivos</option>
          </select>
        </div>
        {conAsesor && (
          <div className="flex flex-col gap-2">
            <label htmlFor="al-asesor" className={ETIQUETA}>Asesor</label>
            <select id="al-asesor" name="asesor" defaultValue={asesor ?? ""} className={CAMPO}>
              <option value="">Todos los asesores</option>
              {asesores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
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
      <section aria-labelledby="al-total" className="mt-6">
        <h2 id="al-total" className="text-sm font-medium text-texto" aria-live="polite">
          {lista.length === 1 ? "1 almacén" : `${lista.length} almacenes`}
          {lista.length > visibles.length && `; se muestran los primeros ${visibles.length}.`}
        </h2>
        {lista.length === 0 ? (
          <div className="mt-3 rounded-md border border-dashed border-borde px-5 py-8 text-center">
            <Boxes size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
            <p className="mt-3 text-sm text-texto-suave">Ningún almacén coincide con los filtros.</p>
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {visibles.map((s) => (
              <li key={s.id}>
                <Link href={`/almacenes/${s.id}`} className="flex items-center gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/40">
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-medium text-texto-fuerte">{s.nombre ?? "Almacén"}</p>
                    <p className="text-sm text-texto-suave">{[s.cliente_nombre, s.nit].filter(Boolean).join(" · ")}</p>
                    <p className="mt-2 flex items-start gap-2 text-sm text-texto">
                      <MapPin size={16} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
                      <span className="min-w-0">{[s.direccion, s.ciudad].filter(Boolean).join(", ") || "Sin dirección"}</span>
                    </p>
                  </div>
                  <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-500" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

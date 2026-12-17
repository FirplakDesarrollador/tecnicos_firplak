import type { Metadata } from "next";
import { Suspense } from "react";
import { FolderClosed, Search } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA } from "@/app/componentes/estilos";
import { buscarCerrados } from "@/lib/datos/servicios";
import { exigirModulo } from "@/lib/datos/sesion";
import { validarBusquedaCerrado } from "@/lib/servicios";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";
import { TarjetaServicio } from "../componentes/tarjeta-servicio";

export const metadata: Metadata = { title: "Buscar servicio cerrado | Técnicos Firplak" };

export default function ServiciosCerrados({ searchParams }: PageProps<"/servicios-cerrados">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Buscar servicio cerrado</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/servicios-cerrados">["searchParams"] }) {
  const sesion = await exigirModulo("servicios-cerrados");
  if (sesion.estado !== "ok") {
    return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  }
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const error = q ? validarBusquedaCerrado(q) : null;
  const resultado = q && !error ? await buscarCerrados(sesion.usuario, q) : null;

  return (
    <>
      <form method="get" role="search" className="mt-6 flex flex-col gap-2 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:p-5">
        <label htmlFor="c-q" className={ETIQUETA}>
          Consecutivo, pedido, cliente, NIT, cédula o nombre del cliente final
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="c-q"
            name="q"
            type="search"
            defaultValue={q}
            minLength={6}
            required
            enterKeyHint="search"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "c-error" : "c-ayuda"}
            className={CAMPO}
          />
          <button type="submit" className={`${BOTON_PRIMARIO} shrink-0`}>
            <Search size={18} strokeWidth={1.75} aria-hidden="true" />
            Buscar
          </button>
        </div>
        {error ? (
          <p id="c-error" className="text-sm font-medium text-danger">{error}</p>
        ) : (
          <p id="c-ayuda" className="text-xs text-texto-suave">Escribe al menos 6 caracteres.</p>
        )}
      </form>

      {resultado && resultado.error !== null && (
        <div className="mt-6">
          <AvisoError titulo="No pudimos buscar" detalle="Revisa tu conexión e intenta de nuevo." />
        </div>
      )}
      {resultado && resultado.error === null && (
        <section aria-labelledby="c-total" className="mt-6">
          <h2 id="c-total" className="text-sm font-medium text-texto" aria-live="polite">
            Servicios encontrados: {resultado.datos.length}
          </h2>
          {resultado.datos.length === 0 ? (
            <div className="mt-3 rounded-md border border-dashed border-borde px-5 py-8 text-center">
              <FolderClosed size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
              <p className="mt-3 text-sm text-texto-suave">Ningún servicio cerrado coincide. Prueba con otro dato.</p>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {resultado.datos.map((s) => (
                <li key={s.id}>
                  <TarjetaServicio servicio={s} href={`/servicios/${s.id}`} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

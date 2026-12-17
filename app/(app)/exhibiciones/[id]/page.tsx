import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ClipboardPlus, ExternalLink } from "lucide-react";
import { BOTON_SECUNDARIO } from "@/app/componentes/estilos";
import { listarAsesoresSala, listarCiudadesSala, listarProductosSala, obtenerSala } from "@/lib/datos/exhibiciones";
import { exigirModulo } from "@/lib/datos/sesion";
import { formatearFecha } from "@/lib/fechas";
import { puedeCambiarAsesorSala, puedeVerSharepoint } from "@/lib/exhibiciones";
import { puedeVerModulo } from "@/lib/permisos";
import { Dato, Seccion } from "../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas } from "../../componentes/estados";
import { FormularioSala, FotosSala, ProductosSala } from "./controles";

export const metadata: Metadata = { title: "Sala | Técnicos Firplak" };

export default function DetalleSala({ params }: PageProps<"/exhibiciones/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/exhibiciones" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Exhibiciones
      </Link>
      <Suspense fallback={<CargandoTarjetas cantidad={3} />}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/exhibiciones/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirModulo("exhibiciones");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const r = await obtenerSala(Number(id), sesion.usuario);
  if (r.error !== null) return <AvisoError titulo="No pudimos cargar la sala" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const sala = r.datos;
  if (!sala) return <AvisoError titulo="No encontramos esta sala" detalle="No existe o no está a tu cargo." />;
  const rol = sesion.usuario.rol;
  const cambiaAsesor = puedeCambiarAsesorSala(rol);
  const [productos, ciudades, asesores] = await Promise.all([
    listarProductosSala(sala.id),
    listarCiudadesSala(),
    cambiaAsesor ? listarAsesoresSala() : Promise.resolve([]),
  ]);
  const listaProductos = productos.datos ?? [];
  const sinSku = listaProductos.some((p) => !p.producto_sku);
  const ultimo = sala.ultimo_mantenimiento_fecha_cierre?.slice(0, 10);

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="texto-h1 text-texto">{sala.nombre ?? "Sala"}</h1>
        <p className="mt-1 text-sm text-texto-suave">{sala.activo ? "Activa" : "Inactiva"} · {sala.cliente_tipo}</p>
        {puedeVerSharepoint(rol) && sala.sharepoint_id !== null && (
          <a
            href={`https://firplaksa.sharepoint.com/sites/FPKCOMERCIAL/Lists/Prueba%20base%20de%20datos%20exhibicion/DispForm.aspx?ID=${sala.sharepoint_id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex h-11 items-center gap-2 text-sm font-medium text-navy-700 underline-offset-2 hover:underline"
          >
            <ExternalLink size={16} aria-hidden="true" />
            Ver en SharePoint
          </a>
        )}
      </header>

      <Seccion titulo="Cliente">
        <Dato etiqueta="Cliente" valor={sala.cliente_nombre} />
        <Dato etiqueta="NIT del cliente" valor={sala.cliente_nit} />
        <Dato etiqueta="Departamento" valor={sala.departamento} />
        <Dato etiqueta="Zona" valor={sala.zona} />
        <Dato etiqueta="País" valor={sala.pais} />
        <Dato etiqueta="Coordinador" valor={sala.coordinador_nombre} />
        <Dato
          etiqueta="Último mantenimiento"
          valor={ultimo ? `${formatearFecha(Date.parse(`${ultimo}T00:00:00Z`))}${sala.ultimo_mantenimiento_consecutivo ? ` · ${sala.ultimo_mantenimiento_consecutivo}` : ""}` : null}
        />
      </Seccion>

      <Seccion titulo="Datos de la sala">
        <FormularioSala sala={sala} ciudades={ciudades} asesores={asesores} cambiaAsesor={cambiaAsesor} />
      </Seccion>

      <Seccion titulo={`Productos exhibidos (${listaProductos.length})`}>
        {productos.error !== null ? (
          <p className="text-sm text-danger">No pudimos cargar los productos.</p>
        ) : (
          <ProductosSala salaId={sala.id} productos={listaProductos} />
        )}
      </Seccion>

      <Seccion titulo={`Fotos o videos (${sala.fotos?.length ?? 0})`}>
        <FotosSala salaId={sala.id} fotos={sala.fotos ?? []} />
      </Seccion>

      {sala.activo && puedeVerModulo(rol, "solicitar-servicio") && rol !== "distribuidores" && (
        <Seccion titulo="Mantenimiento">
          {sinSku ? (
            <p className="text-sm text-danger">
              Algunos productos no tienen el SKU bien definido. Quítalos y agrégalos de nuevo antes de solicitar el mantenimiento.
            </p>
          ) : (
            <>
              <p className="text-sm text-texto-suave">Abre una solicitud de mantenimiento con esta sala y sus productos exhibidos.</p>
              <Link href={`/solicitar-servicio?mantenimiento=${sala.id}`} className={`${BOTON_SECUNDARIO} self-start`}>
                <ClipboardPlus size={18} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
                Solicitar mantenimiento
              </Link>
            </>
          )}
        </Seccion>
      )}
    </div>
  );
}

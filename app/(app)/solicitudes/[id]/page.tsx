import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, FileText } from "lucide-react";
import { exigirModulo } from "@/lib/datos/sesion";
import { createClient } from "@/lib/supabase/server";
import { aMarca, formatearFechaHora } from "@/lib/fechas";
import {
  COLUMNAS_SOLICITUD_CLIENTE,
  productosDeSolicitud,
  tipoDeSolicitud,
  urlDocumentoSolicitud,
  type SolicitudCliente,
} from "@/lib/solicitudes";
import { Dato, Seccion } from "../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas } from "../../componentes/estados";
import { FormularioSolicitud } from "../../solicitar-servicio/formulario-solicitud";

export const metadata: Metadata = { title: "Solicitud de cliente | Técnicos Firplak" };

export default function SolicitudCliente({ params }: PageProps<"/solicitudes/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/solicitudes" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Solicitudes
      </Link>
      <Suspense fallback={<CargandoTarjetas cantidad={3} />}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/solicitudes/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirModulo("solicitudes");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const n = Number(id);
  const supabase = await createClient();
  const [{ data, error }, cons] = await Promise.all([
    supabase.from("solicitudes_clientes").select(COLUMNAS_SOLICITUD_CLIENTE).eq("id", Number.isSafeInteger(n) ? n : -1).maybeSingle<SolicitudCliente>(),
    supabase.from("nuevo_consecutivo").select("nuevo_consecutivo").limit(1),
  ]);
  if (error) return <AvisoError titulo="No pudimos cargar la solicitud" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  if (!data) return <AvisoError titulo="No encontramos esta solicitud" detalle="Puede que ya se haya convertido en un servicio." />;
  const numero = Number(cons.data?.[0]?.nuevo_consecutivo);
  const t = aMarca(data.created_at);
  const docs = [
    { texto: "RUT", url: urlDocumentoSolicitud(data.rut_url) },
    { texto: "Factura", url: urlDocumentoSolicitud(data.factura_url) },
    { texto: "Soporte de pago", url: urlDocumentoSolicitud(data.soporte_pago_url) },
  ].filter((d) => d.url);
  const productos = productosDeSolicitud(data.productos);
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="texto-h1 text-texto">{data.nombre_razon_social ?? "Solicitud de cliente"}</h1>
        <p className="mt-1 text-sm text-texto-suave">
          {[data.consecutivo, data.tipodeservicio, t !== null ? `recibida el ${formatearFechaHora(t)}` : null].filter(Boolean).join(" · ")}
        </p>
      </header>
      <Seccion titulo="Cliente">
        <Dato etiqueta="Cédula o NIT" valor={data.numeroid?.toString() ?? null} />
        <Dato etiqueta="Tipo de persona" valor={data.tipo_persona} />
        <Dato etiqueta="Persona de contacto" valor={data.persona_contacto} />
        <Dato etiqueta="Teléfono" valor={data.telefono?.toString() ?? null} />
        <Dato etiqueta="Correo" valor={data.correo_electronico} />
        <Dato etiqueta="Ciudad" valor={data.ciudad} />
        <Dato etiqueta="Dirección" valor={data.direccion} />
        <Dato etiqueta="Punto de referencia" valor={data.punto_referencia} />
      </Seccion>
      <Seccion titulo="Servicio solicitado">
        <Dato etiqueta="Grupo de producto" valor={data.grupo_producto} />
        <Dato etiqueta="Medidas" valor={data.medidas} />
        <Dato etiqueta="¿Recibió el producto?" valor={data.recibio_producto === null ? null : data.recibio_producto ? "Sí" : "No"} />
        <Dato etiqueta="Orden de venta" valor={data.orden_venta} />
        <Dato etiqueta="Canal de venta" valor={data.canal_venta} />
        <Dato etiqueta="Valor a pagar" valor={data.valor_pagar === null ? null : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(data.valor_pagar)} />
        <Dato etiqueta="Observaciones" valor={data.observaciones} />
        {productos.length > 0 && (
          <ul className="flex flex-col gap-2">
            {productos.map((p, i) => (
              <li key={i} className="rounded-sm border border-borde px-3 py-2 text-sm">
                <p className="font-medium text-texto">{[p.grupo, p.medida].filter(Boolean).join(" · ") || "Producto"}</p>
                {p.detalle.length > 0 && <p className="text-xs text-texto-suave">{p.detalle.join(" · ")}</p>}
              </li>
            ))}
          </ul>
        )}
        {docs.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {docs.map((d) => (
              <li key={d.texto}>
                <a href={d.url!} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-1.5 rounded-sm border border-borde-control px-3 text-sm text-navy-700 hover:bg-navy-50">
                  <FileText size={16} aria-hidden="true" />
                  {d.texto}
                </a>
              </li>
            ))}
          </ul>
        )}
      </Seccion>
      <h2 className="mt-4 text-xl font-medium text-texto">Convertir en servicio</h2>
      <p className="-mt-2 max-w-prose text-sm text-texto-suave">
        Busca o crea el cliente final con estos datos, revisa los productos y crea el servicio. Al crearlo, la solicitud sale de esta lista.
      </p>
      {Number.isSafeInteger(numero) && numero > 0 ? (
        <FormularioSolicitud
          numero={numero}
          nombres={sesion.usuario.nombres}
          apellidos={sesion.usuario.apellidos}
          inicial={{
            tipo: tipoDeSolicitud(data.tipodeservicio),
            canal: "canal_propio_ecommerce",
            observaciones: data.observaciones ?? "",
            productos: [],
            solicitudId: data.id,
          }}
        />
      ) : (
        <AvisoError titulo="No pudimos preparar el consecutivo" detalle="Revisa tu conexión y vuelve a abrir la página." />
      )}
    </div>
  );
}

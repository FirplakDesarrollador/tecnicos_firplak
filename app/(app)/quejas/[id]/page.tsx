import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { exigirModulo } from "@/lib/datos/sesion";
import { createClient } from "@/lib/supabase/server";
import { aMarca, formatearFechaHora } from "@/lib/fechas";
import { COLUMNAS_QUEJA, productosDeQueja, type Queja } from "@/lib/quejas";
import { Dato, Seccion } from "../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas } from "../../componentes/estados";

export const metadata: Metadata = { title: "Queja | Técnicos Firplak" };

export default function VerQueja({ params }: PageProps<"/quejas/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/quejas" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Quejas
      </Link>
      <Suspense fallback={<CargandoTarjetas cantidad={3} />}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

function Productos({ valor }: { valor: unknown }) {
  const lista = productosDeQueja(valor);
  if (lista.length === 0) return <p className="text-sm text-texto-suave">Sin productos.</p>;
  return (
    <ul className="flex flex-col divide-y divide-borde rounded-sm border border-borde">
      {lista.map((p, i) => (
        <li key={i} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
          <span className="min-w-0">
            <span className="block text-texto">{p.nombre}</span>
            <span className="block text-xs text-texto-suave">{p.sku}</span>
          </span>
          <span className="shrink-0 tabular-nums text-texto">× {p.cantidad}</span>
        </li>
      ))}
    </ul>
  );
}

async function Contenido({ params }: { params: PageProps<"/quejas/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirModulo("quejas");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const n = Number(id);
  const supabase = await createClient();
  const { data: q, error } = await supabase.from("queja").select(COLUMNAS_QUEJA).eq("id", Number.isSafeInteger(n) ? n : -1).maybeSingle<Queja>();
  if (error) return <AvisoError titulo="No pudimos cargar la queja" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  if (!q) return <AvisoError titulo="No encontramos esta queja" detalle="Vuelve a la lista de quejas." />;
  const t = aMarca(q.created_at);
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="texto-h1 text-texto">{q.codigo_queja ? `Queja ${q.codigo_queja}` : `Queja ${q.id}`}</h1>
        <p className="mt-1 text-sm text-texto-suave">{[q.estado, t !== null ? `radicada el ${formatearFechaHora(t)}` : null].filter(Boolean).join(" · ")}</p>
      </header>
      <Seccion titulo="Información general">
        <Dato etiqueta="Orden de venta" valor={q.numero_pedido} />
        <Dato etiqueta="Canal de venta" valor={q.canal_venta} />
        <Dato etiqueta="Cliente distribuidor" valor={q.cliente_distribuidor} />
        <Dato etiqueta="Teléfono del almacén" valor={q.telefono_almacen} />
        <Dato etiqueta="Contacto del almacén" valor={q.contacto_almacen} />
      </Seccion>
      <Seccion titulo="Cliente final">
        <Dato etiqueta="Nombre" valor={q.nombre_cliente_final} />
        <Dato etiqueta="Ciudad" valor={q.ciudad_cliente_final} />
        <Dato etiqueta="Dirección" valor={q.direccion_cliente_final} />
        <Dato etiqueta="Teléfono" valor={q.telefono_cliente_final} />
      </Seccion>
      <Seccion titulo="Detalles de la queja">
        <Dato etiqueta="Detalle" valor={q.detalle} />
        <h3 className="text-sm font-medium text-texto">Productos de la compra</h3>
        <Productos valor={q.productos} />
        <h3 className="text-sm font-medium text-texto">Productos con novedad</h3>
        <Productos valor={q.productonovedad} />
      </Seccion>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Truck } from "lucide-react";
import { exigirModulo } from "@/lib/datos/sesion";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";

export const metadata: Metadata = { title: "Seguimiento pedidos | Técnicos Firplak" };

/** Las tres pestañas de `seguimientopedidos` en FlutterFlow, que aún no tienen contenido. */
const PESTANAS = [
  { id: "ov", texto: "OV pendientes" },
  { id: "entregas", texto: "Entregas" },
  { id: "facturacion", texto: "Facturación" },
] as const;

export default function SeguimientoPedidos({ searchParams }: PageProps<"/seguimiento-pedidos">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Seguimiento pedidos</h1>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas cantidad={1} /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/seguimiento-pedidos">["searchParams"] }) {
  const sesion = await exigirModulo("seguimiento-pedidos");
  if (sesion.estado !== "ok") return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  const { tab } = await searchParams;
  const actual = PESTANAS.find((p) => p.id === tab) ?? PESTANAS[0];
  return (
    <>
      <nav aria-label="Seguimiento" className="mt-6 flex gap-1 border-b border-borde">
        {PESTANAS.map((p) => (
          <Link
            key={p.id}
            href={`/seguimiento-pedidos?tab=${p.id}`}
            aria-current={p.id === actual.id ? "page" : undefined}
            className={`-mb-px inline-flex h-11 items-center border-b-2 px-3 text-sm font-medium ${p.id === actual.id ? "border-navy-700 text-texto-fuerte" : "border-transparent text-texto-suave hover:text-texto"}`}
          >
            {p.texto}
          </Link>
        ))}
      </nav>
      <div className="mt-6 rounded-md border border-dashed border-borde px-5 py-10 text-center">
        <Truck size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
        <p className="mt-3 text-base font-medium text-texto">{actual.texto} aún no tiene información</p>
        <p className="mx-auto mt-1 max-w-prose text-sm text-texto-suave">
          Este módulo está en construcción: falta definir de dónde salen las órdenes de venta, las entregas y la facturación.
        </p>
      </div>
    </>
  );
}

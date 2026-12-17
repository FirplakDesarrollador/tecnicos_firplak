import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { exigirModulo } from "@/lib/datos/sesion";
import { AvisoError, CargandoTarjetas } from "../../componentes/estados";
import { listarInventario, obtenerAlmacen } from "../datos";
import { Inventario } from "./inventario";

export const metadata: Metadata = { title: "Inventario del almacén | Técnicos Firplak" };

export default function InventarioAlmacen({ params }: PageProps<"/almacenes/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/almacenes" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Almacenes
      </Link>
      <Suspense fallback={<CargandoTarjetas cantidad={3} />}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/almacenes/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirModulo("almacenes");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const sala = await obtenerAlmacen(Number(id), sesion.usuario);
  if (sala === "error") return <AvisoError titulo="No pudimos cargar el almacén" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  if (!sala) return <AvisoError titulo="No encontramos este almacén" detalle="No existe o no está a tu cargo." />;
  const r = await listarInventario(sala.id);
  if (r.error !== null) return <AvisoError titulo="No pudimos cargar el inventario" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="texto-h1 text-texto">{sala.nombre ?? "Almacén"}</h1>
        <p className="mt-1 text-sm text-texto-suave">{[sala.cliente_nombre, sala.ciudad].filter(Boolean).join(" · ")}</p>
      </header>
      <Inventario salaId={sala.id} items={r.datos} />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, MessageSquareWarning, Plus } from "lucide-react";
import { BOTON_PRIMARIO } from "@/app/componentes/estilos";
import { exigirModulo } from "@/lib/datos/sesion";
import { paginar } from "@/lib/datos/paginar";
import { createClient } from "@/lib/supabase/server";
import { aMarca, formatearFechaHora } from "@/lib/fechas";
import { COLUMNAS_QUEJA, type Queja } from "@/lib/quejas";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";

export const metadata: Metadata = { title: "Quejas | Técnicos Firplak" };

export default function Quejas() {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="texto-h1 text-texto">Quejas</h1>
        <Link href="/quejas/nueva" className={BOTON_PRIMARIO}>
          <Plus size={18} aria-hidden="true" />
          Radicar queja
        </Link>
      </div>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Lista />
      </Suspense>
    </main>
  );
}

async function Lista() {
  const sesion = await exigirModulo("quejas");
  if (sesion.estado !== "ok") return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  const supabase = await createClient();
  const r = await paginar<Queja>((d, h) => supabase.from("queja").select(COLUMNAS_QUEJA).order("created_at", { ascending: false }).order("id").range(d, h));
  if (r.error !== null) return <div className="mt-6"><AvisoError titulo="No pudimos cargar las quejas" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  if (r.datos.length === 0)
    return (
      <div className="mt-6 rounded-md border border-dashed border-borde px-5 py-8 text-center">
        <MessageSquareWarning size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
        <p className="mt-3 text-sm text-texto-suave">No hay quejas radicadas.</p>
      </div>
    );
  return (
    <ul className="mt-6 flex flex-col gap-3">
      {r.datos.map((q) => {
        const t = aMarca(q.created_at);
        return (
          <li key={q.id}>
            <Link href={`/quejas/${q.id}`} className="flex items-center gap-3 rounded-md border border-borde bg-superficie p-4 shadow-sm transition-colors duration-[120ms] hover:border-sage-300 hover:bg-navy-50/40">
              <div className="min-w-0 flex-1">
                <p className="text-base font-medium text-texto-fuerte">{q.codigo_queja ? `Queja ${q.codigo_queja}` : `Queja ${q.id}`}</p>
                <p className="text-sm text-texto-suave">{[q.cliente_distribuidor, q.canal_venta, q.estado].filter(Boolean).join(" · ")}</p>
                {t !== null && <p className="mt-1 text-xs text-texto-suave">Radicada el {formatearFechaHora(t)}</p>}
              </div>
              <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-500" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

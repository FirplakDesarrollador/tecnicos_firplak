import type { Metadata } from "next";
import { Suspense } from "react";
import { Info } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { exigirModulo } from "@/lib/datos/sesion";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";
import { FormularioSolicitud } from "./formulario-solicitud";

export const metadata: Metadata = { title: "Solicitar servicio | Técnicos Firplak" };

export default function SolicitarServicio() {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Solicitar servicio</h1>
      <p className="mt-2 text-sm text-texto-suave">
        Registra el servicio con el cliente, los productos y lo que necesita el técnico.
      </p>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas cantidad={3} /></div>}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const sesion = await exigirModulo("solicitar-servicio");
  if (sesion.estado !== "ok") {
    return (
      <div className="mt-6">
        <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />
      </div>
    );
  }

  if (sesion.usuario.rol === "distribuidores") {
    // En FlutterFlow el formulario de distribuidores todavía no guarda (el botón no hace nada).
    return (
      <section className="mt-6 flex items-start gap-3 rounded-md border border-borde bg-superficie px-5 py-6 shadow-sm">
        <Info size={22} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
        <div>
          <h2 className="text-base font-medium text-texto">La solicitud para distribuidores aún no está disponible</h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-texto-suave">
            Mientras tanto, pide el servicio a tu asesor comercial de Firplak.
          </p>
        </div>
      </section>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("nuevo_consecutivo").select("nuevo_consecutivo").limit(1);
  const numero = Number(data?.[0]?.nuevo_consecutivo);
  if (error || !Number.isSafeInteger(numero) || numero <= 0) {
    return (
      <div className="mt-6">
        <AvisoError
          titulo="No pudimos preparar el consecutivo"
          detalle="Revisa tu conexión y vuelve a abrir la página."
        />
      </div>
    );
  }

  return (
    <FormularioSolicitud numero={numero} nombres={sesion.usuario.nombres} apellidos={sesion.usuario.apellidos} />
  );
}

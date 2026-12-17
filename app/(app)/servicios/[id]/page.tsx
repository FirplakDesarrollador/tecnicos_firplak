import type { Metadata } from "next";
import { Suspense } from "react";
import { obtenerSesion } from "@/lib/datos/sesion";
import { puedeVerModulo } from "@/lib/permisos";
import { MODULOS_DETALLE } from "@/lib/servicios";
import { redirect } from "next/navigation";
import { AvisoError, CargandoTarjetas } from "../../componentes/estados";
import { DetalleServicio, Volver } from "./detalle-servicio";

export const metadata: Metadata = { title: "Servicio | Técnicos Firplak" };

export default function Servicio({ params }: PageProps<"/servicios/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Suspense fallback={<CargandoTarjetas cantidad={3} />}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/servicios/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await obtenerSesion();
  if (sesion.estado === "sin_sesion") redirect("/login");
  if (sesion.estado === "sin_rol" || (sesion.estado === "ok" && !MODULOS_DETALLE.some((m) => puedeVerModulo(sesion.usuario.rol, m))))
    redirect("/?sin-permiso=servicios-abiertos");
  if (sesion.estado !== "ok") return <><Volver abierto /><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></>;
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n <= 0) return <><Volver abierto /><AvisoError titulo="No encontramos este servicio" detalle="Vuelve a la lista de servicios." /></>;
  return <DetalleServicio id={n} usuario={sesion.usuario} />;
}

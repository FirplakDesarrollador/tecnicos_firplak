import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { listarCiudadesSala } from "@/lib/datos/exhibiciones";
import { exigirModulo } from "@/lib/datos/sesion";
import { ROLES_ASESOR_NUEVA_SALA } from "@/lib/base-datos";
import { createClient } from "@/lib/supabase/server";
import { Seccion } from "../../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas } from "../../../componentes/estados";
import { FormNuevaSala } from "../../formularios";

export const metadata: Metadata = { title: "Crear sala u obra | Técnicos Firplak" };

export default function NuevaSala() {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/base-datos?tab=salas" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Base de datos
      </Link>
      <h1 className="texto-h1 mb-4 text-texto">Crear sala u obra</h1>
      <Suspense fallback={<CargandoTarjetas cantidad={2} />}>
        <Contenido />
      </Suspense>
    </main>
  );
}

async function Contenido() {
  const sesion = await exigirModulo("base-datos");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const supabase = await createClient();
  const [ciudades, asesores] = await Promise.all([
    listarCiudadesSala(),
    supabase.from("Usuarios").select("id, display_name, correo").in("rol", ROLES_ASESOR_NUEVA_SALA).order("display_name", { ascending: true }),
  ]);
  return (
    <Seccion titulo="Datos de la sala u obra">
      <FormNuevaSala
        ciudades={ciudades}
        asesores={(asesores.data ?? []).map((u) => ({ id: Number(u.id), nombre: u.display_name?.trim() || u.correo }))}
      />
    </Seccion>
  );
}

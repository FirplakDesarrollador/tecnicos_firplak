import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { listarCiudadesSala } from "@/lib/datos/exhibiciones";
import { exigirModulo } from "@/lib/datos/sesion";
import { puedeCambiarNombreConsumidor } from "@/lib/base-datos";
import { createClient } from "@/lib/supabase/server";
import { Dato, Seccion } from "../../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas } from "../../../componentes/estados";
import { FormConsumidorEdicion } from "../../formularios";

export const metadata: Metadata = { title: "Cliente final | Técnicos Firplak" };

export default function ClienteFinal({ params }: PageProps<"/base-datos/clientes-finales/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/base-datos?tab=finales" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Base de datos
      </Link>
      <Suspense fallback={<CargandoTarjetas cantidad={2} />}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/base-datos/clientes-finales/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirModulo("base-datos");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const n = Number(id);
  const supabase = await createClient();
  const [{ data, error }, ciudades] = await Promise.all([
    supabase
      .from("query_consumidores")
      .select("id, cedula, contacto, telefono, direccion, descripcion_direccion, ciudad_id, correo_electronico, ciudad, departamento, zona, coordinador_nombre")
      .eq("id", Number.isSafeInteger(n) ? n : -1)
      .maybeSingle(),
    listarCiudadesSala(),
  ]);
  if (error) return <AvisoError titulo="No pudimos cargar el cliente final" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  if (!data) return <AvisoError titulo="No encontramos este cliente final" detalle="Vuelve a la base de datos." />;
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="texto-h1 text-texto">{data.contacto ?? "Cliente final"}</h1>
        <p className="mt-1 text-sm text-texto-suave">Id {data.id}</p>
      </header>
      <Seccion titulo="Ubicación">
        <Dato etiqueta="Departamento" valor={data.departamento} />
        <Dato etiqueta="Zona" valor={data.zona} />
        <Dato etiqueta="Coordinador" valor={data.coordinador_nombre} />
      </Seccion>
      <Seccion titulo="Datos del cliente final">
        <FormConsumidorEdicion
          consumidorId={Number(data.id)}
          cedula={data.cedula ?? ""}
          ciudades={ciudades}
          cambiaNombre={puedeCambiarNombreConsumidor(sesion.usuario.rol)}
          inicial={{
            nombre: data.contacto ?? "",
            telefono: data.telefono ?? "",
            direccion: data.direccion ?? "",
            referencia: data.descripcion_direccion ?? "",
            correo: data.correo_electronico ?? "",
            ciudadId: data.ciudad_id === null ? null : Number(data.ciudad_id),
          }}
        />
      </Seccion>
    </div>
  );
}

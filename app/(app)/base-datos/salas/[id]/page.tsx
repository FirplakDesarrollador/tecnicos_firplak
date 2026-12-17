import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { listarAsesoresSala, listarCiudadesSala, obtenerSala } from "@/lib/datos/exhibiciones";
import { exigirModulo } from "@/lib/datos/sesion";
import { puedeCambiarAsesorSala } from "@/lib/exhibiciones";
import { Dato, Seccion } from "../../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas } from "../../../componentes/estados";
import { FormularioSala, FotosSala } from "../../../exhibiciones/[id]/controles";

export const metadata: Metadata = { title: "Sala u obra | Técnicos Firplak" };

export default function SalaBaseDatos({ params }: PageProps<"/base-datos/salas/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link href="/base-datos?tab=salas" className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50">
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Base de datos
      </Link>
      <Suspense fallback={<CargandoTarjetas cantidad={3} />}>
        <Contenido params={params} />
      </Suspense>
    </main>
  );
}

async function Contenido({ params }: { params: PageProps<"/base-datos/salas/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirModulo("base-datos");
  if (sesion.estado !== "ok") return <AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const r = await obtenerSala(Number(id), sesion.usuario, true);
  if (r.error !== null) return <AvisoError titulo="No pudimos cargar la sala" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  const sala = r.datos;
  if (!sala) return <AvisoError titulo="No encontramos esta sala u obra" detalle="Vuelve a la base de datos." />;
  const cambiaAsesor = puedeCambiarAsesorSala(sesion.usuario.rol);
  const [ciudades, asesores] = await Promise.all([listarCiudadesSala(), cambiaAsesor ? listarAsesoresSala() : Promise.resolve([])]);
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="texto-h1 text-texto">{sala.nombre ?? "Sala u obra"}</h1>
        <p className="mt-1 text-sm text-texto-suave">{sala.activo ? "Activa" : "Inactiva"} · {sala.cliente_tipo}</p>
      </header>
      <Seccion titulo="Cliente">
        <Dato etiqueta="Cliente" valor={sala.cliente_nombre} />
        <Dato etiqueta="NIT del cliente" valor={sala.cliente_nit} />
        <Dato etiqueta="Departamento" valor={sala.departamento} />
        <Dato etiqueta="Zona" valor={sala.zona} />
        <Dato etiqueta="Coordinador" valor={sala.coordinador_nombre} />
      </Seccion>
      <Seccion titulo="Datos de la sala u obra">
        <FormularioSala sala={sala} ciudades={ciudades} asesores={asesores} cambiaAsesor={cambiaAsesor} />
      </Seccion>
      <Seccion titulo={`Fotos o videos (${sala.fotos?.length ?? 0})`}>
        <FotosSala salaId={sala.id} fotos={sala.fotos ?? []} />
      </Seccion>
    </div>
  );
}

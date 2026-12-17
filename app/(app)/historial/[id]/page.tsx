import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, CalendarDays } from "lucide-react";
import {
  listarDefectos,
  listarDefectosVisita,
  obtenerFirma,
  exigirSesionTecnico,
  tecnicosVisibles,
  obtenerVisita,
} from "@/lib/datos/agenda";
import { ahoraBogota } from "@/lib/fechas";
import { esGarantia, pasoVisita } from "@/lib/visitas";
import { CabeceraVisita, InformacionVisita } from "../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas, SinAcceso } from "../../componentes/estados";

export const metadata: Metadata = { title: "Servicio | Técnicos Firplak" };

export default function ServicioHistorial({ params }: PageProps<"/historial/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Link
        href="/historial"
        className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50"
      >
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Historial
      </Link>
      <Suspense fallback={<CargandoTarjetas cantidad={3} />}>
        <Detalle params={params} />
      </Suspense>
    </main>
  );
}

async function Detalle({ params }: { params: PageProps<"/historial/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirSesionTecnico("historial");
  if (sesion.estado !== "ok") return <SinAcceso sesion={sesion} />;
  const visibles = await tecnicosVisibles(sesion.tecnico);
  const ids = (visibles.datos ?? []).map((x) => x.id);

  const visitaId = Number(id);
  const resultado =
    Number.isSafeInteger(visitaId) && visitaId > 0
      ? await obtenerVisita(visitaId, ids)
      : ({ datos: null, error: null } as const);
  if (resultado.error !== null) {
    return <AvisoError titulo="No pudimos cargar el servicio" detalle="Revisa tu conexión y vuelve a abrir la página." />;
  }
  const visita = resultado.datos;
  if (!visita || visita.personal) {
    return (
      <AvisoError
        titulo="No encontramos este servicio"
        detalle="No existe o no está asignado a ti. Vuelve al historial para ver tus servicios."
      />
    );
  }

  const garantia = esGarantia(visita.tipo_de_servicio) && visita.servicio_id !== null;
  const [catalogo, defectos, firma] = await Promise.all([
    garantia ? listarDefectos() : Promise.resolve(null),
    garantia ? listarDefectosVisita(visita.servicio_id!, visita.id) : Promise.resolve(null),
    obtenerFirma(visita.id, ids),
  ]);
  const nombresDefectos = (defectos?.datos ?? []).map((d) => {
    const def = catalogo?.datos?.find((x) => x.id === d);
    return { id: d, texto: def ? `${def.planta ?? "Sin planta"}: ${def.defecto ?? ""}` : `Defecto ${d}` };
  });
  // En el historial no hay acciones; "otra en curso" no cambia la etiqueta de cierre.
  const paso = pasoVisita(visita, { ahora: ahoraBogota(), otraEnCurso: false });

  return (
    <>
      <CabeceraVisita visita={visita} paso={paso} />
      {visita.estado && visita.tecnico_id === sesion.tecnico.id && (
        <Link
          href={`/mi-agenda/${visita.id}`}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-sm border border-borde-control px-4 text-sm font-medium text-texto hover:bg-navy-50"
        >
          <CalendarDays size={16} strokeWidth={1.75} aria-hidden="true" />
          Abrir en Mi agenda
        </Link>
      )}
      <div className="mt-6">
        <InformacionVisita visita={visita} firmaBase64={firma} defectos={nombresDefectos} />
      </div>
    </>
  );
}

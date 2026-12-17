import type { Metadata } from "next";
import { Suspense } from "react";
import {
  listarAgenda,
  listarDefectos,
  listarDefectosVisita,
  obtenerFirma,
  exigirSesionTecnico,
  obtenerVisita,
} from "@/lib/datos/agenda";
import { ahoraBogota } from "@/lib/fechas";
import { esGarantia } from "@/lib/visitas";
import { CargandoTarjetas, SinAcceso } from "../../componentes/estados";
import { DetalleEnVivo } from "./detalle-en-vivo";

export const metadata: Metadata = { title: "Visita | Técnicos Firplak" };

export default function PaginaVisita({ params }: PageProps<"/mi-agenda/[id]">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-3xl flex-1 pt-4 pb-8 sm:px-6 lg:pt-8">
      <Suspense
        fallback={
          <div className="mt-10">
            <div aria-hidden="true" className="mb-6 h-12 w-48 animate-pulse rounded-sm bg-superficie-suave" />
            <CargandoTarjetas cantidad={3} />
          </div>
        }
      >
        <DetalleAgenda params={params} />
      </Suspense>
    </main>
  );
}

async function DetalleAgenda({ params }: { params: PageProps<"/mi-agenda/[id]">["params"] }) {
  const { id } = await params;
  const sesion = await exigirSesionTecnico();
  if (sesion.estado !== "ok") {
    return <SinAcceso sesion={sesion} />;
  }
  const tecnico = sesion.tecnico;
  const visitaId = Number(id);
  const idValido = Number.isSafeInteger(visitaId) && visitaId > 0;

  const [unaVisita, agenda] = await Promise.all([
    idValido ? obtenerVisita(visitaId, tecnico.id) : Promise.resolve({ datos: null, error: null } as const),
    listarAgenda(tecnico.id),
  ]);

  const errorCarga = unaVisita.error !== null || agenda.error !== null;
  const visita = errorCarga ? null : unaVisita.datos;
  const garantia = !!visita && esGarantia(visita.tipo_de_servicio) && visita.servicio_id !== null && !visita.personal;
  const [catalogo, defectosVisita, firma] = await Promise.all([
    garantia ? listarDefectos() : Promise.resolve(null),
    garantia ? listarDefectosVisita(visita!.servicio_id!, visita!.id) : Promise.resolve(null),
    visita && !visita.personal && !visita.estado ? obtenerFirma(visita.id, tecnico.id) : Promise.resolve(null),
  ]);

  const ahora = ahoraBogota();

  return (
    <DetalleEnVivo
      tecnico={tecnico}
      visitaId={idValido ? visitaId : 0}
      visitaInicial={visita && !visita.personal ? visita : null}
      agendaInicial={agenda.datos ?? []}
      catalogoInicial={catalogo?.datos ?? null}
      defectosIniciales={defectosVisita?.datos ?? []}
      firmaInicial={firma}
      ahoraInicial={ahora}
      cargadoEn={errorCarga ? null : ahora}
      errorCarga={errorCarga}
    />
  );
}

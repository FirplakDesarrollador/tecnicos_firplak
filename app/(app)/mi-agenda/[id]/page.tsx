import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, Clock } from "lucide-react";
import {
  listarAgenda,
  listarDefectos,
  listarDefectosVisita,
  obtenerFirma,
  obtenerSesionTecnico,
  obtenerVisita,
} from "@/lib/datos/agenda";
import { aFechaISO, aMarca, ahoraBogota } from "@/lib/fechas";
import { puedeGestionarVisitas } from "@/lib/tecnico/roles";
import { esGarantia, otraVisitaEnCurso, pasoVisita } from "@/lib/visitas";
import {
  CabeceraVisita,
  InformacionVisita,
  textoNoDisponible,
} from "../../componentes/detalle-visita";
import { AvisoError, CargandoTarjetas, SinAcceso } from "../../componentes/estados";
import { FlujoCierre } from "./flujo-cierre";
import { FormularioComentario } from "./formulario-comentario";
import { IniciarVisita } from "./iniciar-visita";
import { SeccionCalidad } from "./seccion-calidad";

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
  const sesion = await obtenerSesionTecnico();
  if (sesion.estado !== "ok") {
    return (
      <>
        <Volver href="/mi-agenda" />
        <SinAcceso sesion={sesion} />
      </>
    );
  }
  const tecnico = sesion.tecnico;
  const visitaId = Number(id);

  const [unaVisita, agenda] = await Promise.all([
    Number.isSafeInteger(visitaId) && visitaId > 0
      ? obtenerVisita(visitaId, tecnico.id)
      : Promise.resolve({ datos: null, error: null } as const),
    listarAgenda(tecnico.id),
  ]);

  if (unaVisita.error !== null || agenda.error !== null) {
    return (
      <>
        <Volver href="/mi-agenda" />
        <AvisoError titulo="No pudimos cargar la visita" detalle="Revisa tu conexión y vuelve a abrir la página." />
      </>
    );
  }
  const visita = unaVisita.datos;
  if (!visita || visita.personal) {
    return (
      <>
        <Volver href="/mi-agenda" />
        <AvisoError
          titulo="No encontramos esta visita"
          detalle="No existe o no está asignada a ti. Vuelve a tu agenda para ver tus visitas."
        />
      </>
    );
  }

  const otraEnCurso = otraVisitaEnCurso(agenda.datos, visita.id);
  const paso = pasoVisita(visita, { ahora: ahoraBogota(), otraEnCurso });
  const gestiona = puedeGestionarVisitas(tecnico.rol);
  const garantia = esGarantia(visita.tipo_de_servicio) && visita.servicio_id !== null;

  const [catalogo, defectosVisita, firma] = await Promise.all([
    garantia ? listarDefectos() : Promise.resolve(null),
    garantia ? listarDefectosVisita(visita.servicio_id!, visita.id) : Promise.resolve(null),
    paso === "terminado" ? obtenerFirma(visita.id, tecnico.id) : Promise.resolve(null),
  ]);
  const seleccionados = defectosVisita?.datos ?? [];
  const nombresDefectos = seleccionados.map((d) => {
    const def = catalogo?.datos?.find((x) => x.id === d);
    return { id: d, texto: def ? `${def.planta ?? "Sin planta"}: ${def.defecto ?? ""}` : `Defecto ${d}` };
  });
  const editaCalidad =
    gestiona && garantia && visita.ocurriendo && (paso === "trabajo" || paso === "finalizar");

  const inicio = aMarca(visita.fecha_hora_inicio);
  const volver = inicio !== null ? `/mi-agenda?dia=${aFechaISO(inicio)}` : "/mi-agenda";

  return (
    <>
      <Volver href={volver} />
      <CabeceraVisita visita={visita} paso={paso} />

      {gestiona && (
        <div className="mt-6 flex flex-col gap-4">
          {paso === "iniciar" && (
            <PanelPaso titulo="Siguiente paso: iniciar">
              <IniciarVisita visitaId={visita.id} />
            </PanelPaso>
          )}
          {paso === "no_disponible" && (
            <PanelPaso titulo="Aún no puedes iniciar">
              <p className="flex items-start gap-2 text-sm leading-relaxed text-texto">
                <Clock size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-sage-700" />
                {textoNoDisponible(visita, otraEnCurso)}
              </p>
            </PanelPaso>
          )}
          {paso === "diagnostico" && (
            <PanelPaso titulo="Siguiente paso: diagnóstico">
              <FormularioComentario
                visitaId={visita.id}
                tipo="diagnostico_servicio"
                consecutivo={visita.consecutivo}
              />
            </PanelPaso>
          )}
          {editaCalidad && catalogo?.datos && defectosVisita?.datos && (
            <PanelPaso titulo="Conceptos de calidad">
              <SeccionCalidad visitaId={visita.id} catalogo={catalogo.datos} seleccionados={seleccionados} />
            </PanelPaso>
          )}
          {editaCalidad && (catalogo?.error || defectosVisita?.error) && (
            <AvisoError titulo="No pudimos cargar los defectos de calidad" detalle="Revisa tu conexión y vuelve a abrir la página." />
          )}
          {paso === "trabajo" && (
            <PanelPaso titulo="Siguiente paso: trabajo realizado">
              <FormularioComentario
                visitaId={visita.id}
                tipo="trabajo_realizado_servicio"
                consecutivo={visita.consecutivo}
              />
            </PanelPaso>
          )}
          {paso === "finalizar" && (
            <PanelPaso titulo="Siguiente paso: finalizar la visita">
              <FlujoCierre visitaId={visita.id} />
            </PanelPaso>
          )}
        </div>
      )}

      <div className="mt-6">
        <InformacionVisita
          visita={visita}
          firmaBase64={firma}
          defectos={editaCalidad ? undefined : nombresDefectos}
        />
      </div>
    </>
  );
}

function PanelPaso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-navy-700/25 bg-superficie p-4 shadow-sm sm:p-5">
      <h2 className="mb-4 text-base font-medium text-texto-fuerte">{titulo}</h2>
      {children}
    </section>
  );
}

function Volver({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50"
    >
      <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
      Mi agenda
    </Link>
  );
}


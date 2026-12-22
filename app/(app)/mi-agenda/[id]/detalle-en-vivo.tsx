"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Clock } from "lucide-react";
import { aFechaISO, aMarca, ahoraBogota } from "@/lib/fechas";
import { almacenLocal } from "@/lib/offline/acciones-locales";
import { integrarDetalle } from "@/lib/offline/motor";
import { notificarDatos, suscribirSync } from "@/lib/offline/estado";
import type { DefectoLocal, TecnicoLocal } from "@/lib/offline/tipos";
import { puedeGestionarVisitas } from "@/lib/tecnico/roles";
import { esGarantia, otraVisitaEnCurso, pasoVisita, puedeReprogramar, type Visita } from "@/lib/visitas";
import { CabeceraVisita, InformacionVisita, textoNoDisponible } from "../../componentes/detalle-visita";
import { AvisoError } from "../../componentes/estados";
import { FlujoCierre } from "./flujo-cierre";
import { FormularioComentario } from "./formulario-comentario";
import { IniciarVisita } from "./iniciar-visita";
import { ReprogramarVisita } from "./reprogramar-visita";
import { SeccionCalidad } from "./seccion-calidad";

export function DetalleEnVivo({
  tecnico,
  visitaId,
  visitaInicial,
  agendaInicial,
  catalogoInicial,
  defectosIniciales,
  firmaInicial,
  ahoraInicial,
  cargadoEn,
  errorCarga = false,
}: {
  tecnico: TecnicoLocal;
  visitaId: number;
  visitaInicial: Visita | null;
  agendaInicial: Visita[];
  catalogoInicial: DefectoLocal[] | null;
  defectosIniciales: number[];
  firmaInicial: string | null;
  ahoraInicial: number;
  cargadoEn: number | null;
  errorCarga?: boolean;
}) {
  const [visita, setVisita] = useState(visitaInicial);
  const [agenda, setAgenda] = useState(agendaInicial);
  const [catalogo, setCatalogo] = useState(catalogoInicial);
  const [defectos, setDefectos] = useState(defectosIniciales);
  const [firma, setFirma] = useState(firmaInicial);
  const [desdeLocal, setDesdeLocal] = useState(false);
  const [ahora, setAhora] = useState(ahoraInicial);

  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      if (cargadoEn !== null) {
        const hecho = await integrarDetalle(almacenLocal(), tecnico, cargadoEn, {
          visita: visitaInicial,
          defectos: catalogoInicial ? defectosIniciales : undefined,
          firma: firmaInicial,
          catalogo: catalogoInicial ?? undefined,
        });
        if (hecho) notificarDatos();
      }
      const snap = await almacenLocal().leerInstantanea(tecnico.id);
      let guardada = snap.visitas.find((v) => v.id === visitaId && v.tecnico_id === tecnico.id) ?? null;
      // Copia guardada antes de que existiera el trabajo a realizar: usa lo que trajo el servidor.
      if (
        guardada &&
        guardada.detalle_servicio === undefined &&
        visitaInicial?.id === guardada.id &&
        visitaInicial.detalle_servicio !== undefined
      ) {
        guardada = {
          ...guardada,
          detalle_servicio: visitaInicial.detalle_servicio,
          asesor_nombre: guardada.asesor_nombre ?? visitaInicial.asesor_nombre,
        };
      }
      const cat = await almacenLocal().leerCatalogo();
      if (!vivo) return;
      if (guardada) {
        setVisita(guardada);
        setAgenda(snap.visitas.filter((v) => v.tecnico_id === tecnico.id && v.estado && v.nombre !== "Preagendado"));
        setDefectos(snap.defectosPorVisita[visitaId] ?? []);
        setFirma(snap.firmas[visitaId] ?? null);
        if (cat.length > 0) setCatalogo(cat);
        setDesdeLocal(true);
      }
      setAhora(ahoraBogota());
    };
    void cargar();
    const dejar = suscribirSync(() => {
      void cargar();
    });
    return () => {
      vivo = false;
      dejar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargadoEn, tecnico.id, visitaId]);

  if (!visita || visita.personal) {
    return (
      <AvisoError
        titulo={errorCarga && !desdeLocal ? "No pudimos cargar la visita" : "No encontramos esta visita"}
        detalle={
          errorCarga && !desdeLocal
            ? "Revisa tu conexión. Si ya la habías abierto, espera un momento a que aparezca la copia de este dispositivo."
            : "No existe o no está asignada a ti. Vuelve a tu agenda para ver tus visitas."
        }
      />
    );
  }

  const otraEnCurso = otraVisitaEnCurso(agenda, visita.id);
  const paso = pasoVisita(visita, { ahora, otraEnCurso });
  const gestiona = puedeGestionarVisitas(tecnico.rol);
  const garantia = esGarantia(visita.tipo_de_servicio) && visita.servicio_id !== null;
  const seleccionados = defectos;
  const nombresDefectos = seleccionados.map((d) => {
    const def = catalogo?.find((x) => x.id === d);
    return { id: d, texto: def ? `${def.planta ?? "Sin planta"}: ${def.defecto ?? ""}` : `Defecto ${d}` };
  });
  const editaCalidad = gestiona && garantia && visita.ocurriendo && (paso === "trabajo" || paso === "finalizar");
  const inicio = aMarca(visita.fecha_hora_inicio);
  const volver = inicio !== null ? `/mi-agenda?dia=${aFechaISO(inicio)}` : "/mi-agenda";

  return (
    <>
      <a
        href={volver}
        className="-ml-2 mb-3 inline-flex h-11 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-texto hover:bg-navy-50"
      >
        <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
        Mi agenda
      </a>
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
          {(paso === "iniciar" || paso === "no_disponible") && puedeReprogramar(visita) && (
            <PanelPaso titulo="Reprogramar visita">
              <ReprogramarVisita key={visita.id} visita={visita} />
            </PanelPaso>
          )}
          {paso === "diagnostico" && (
            <PanelPaso titulo="Siguiente paso: diagnóstico">
              <FormularioComentario visitaId={visita.id} tipo="diagnostico_servicio" consecutivo={visita.consecutivo} />
            </PanelPaso>
          )}
          {editaCalidad && catalogo && (
            <PanelPaso titulo="Conceptos de calidad">
              <SeccionCalidad visitaId={visita.id} catalogo={catalogo} seleccionados={seleccionados} />
            </PanelPaso>
          )}
          {editaCalidad && !catalogo && (
            <AvisoError
              titulo="No pudimos cargar los defectos de calidad"
              detalle="Abre esta visita con internet una vez para guardar el catálogo en el dispositivo."
            />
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

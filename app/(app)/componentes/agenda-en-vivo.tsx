"use client";

import { useEffect, useRef, useState } from "react";
import { aFechaISO, ahoraBogota, leerFechaISO, sumarDias } from "@/lib/fechas";
import { almacenLocal } from "@/lib/offline/acciones-locales";
import { integrarAgenda } from "@/lib/offline/motor";
import { notificarDatos, suscribirSync } from "@/lib/offline/estado";
import { precalentarRutas } from "@/lib/offline/precalentar";
import type { TecnicoLocal } from "@/lib/offline/tipos";
import type { Visita } from "@/lib/visitas";
import { AvisoError } from "./estados";
import { DiaAgenda, SelectorSemana } from "./agenda";

const DIAS = 7;

export function AgendaEnVivo({
  tecnico,
  visitasIniciales,
  diaInicial,
  hoy,
  ahoraInicial,
  puedeEliminar,
  catalogoInicial = null,
  cargadoEn,
  errorCarga = false,
}: {
  tecnico: TecnicoLocal;
  visitasIniciales: Visita[];
  diaInicial: number;
  hoy: number;
  ahoraInicial: number;
  puedeEliminar: boolean;
  catalogoInicial?: { id: number; defecto: string | null; planta: string | null }[] | null;
  /** Null cuando la carga del servidor falló y no hay que pisar la copia local. */
  cargadoEn: number | null;
  errorCarga?: boolean;
}) {
  const [visitas, setVisitas] = useState(visitasIniciales);
  const [dia, setDia] = useState(diaInicial);
  const [ahora, setAhora] = useState(ahoraInicial);
  const [desdeLocal, setDesdeLocal] = useState(false);
  const precalentado = useRef(false);

  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      if (cargadoEn !== null) {
        const hecho = await integrarAgenda(almacenLocal(), tecnico, visitasIniciales, cargadoEn);
        if (hecho) notificarDatos();
      }
      if (catalogoInicial && catalogoInicial.length > 0) {
        await almacenLocal().guardarCatalogo(catalogoInicial);
      }
      const snap = await almacenLocal().leerInstantanea(tecnico.id);
      if (!vivo) return;
      const abiertas = snap.visitas.filter(
        (v) => v.tecnico_id === tecnico.id && v.estado && v.nombre !== "Preagendado",
      );
      const cola = await almacenLocal().listarCola();
      if (abiertas.length > 0 || cola.length > 0 || snap.visitas.some((v) => v.tecnico_id === tecnico.id)) {
        setVisitas(abiertas);
        setDesdeLocal(true);
      }
      const leido = leerFechaISO(new URLSearchParams(window.location.search).get("dia"));
      if (leido !== null) setDia(leido);
      setAhora(ahoraBogota());
      if (navigator.onLine && !precalentado.current) {
        precalentado.current = true;
        const rutas = ["/mi-agenda", "/mi-agenda/nuevo-evento", "/historial"];
        for (const visita of abiertas) {
          if (!visita.personal) rutas.push(`/mi-agenda/${visita.id}`);
        }
        void precalentarRutas(rutas);
      }
    };
    void cargar();
    const dejar = suscribirSync(() => {
      void cargar();
    });
    return () => {
      vivo = false;
      dejar();
    };
    // visitasIniciales viaja con cargadoEn: es la respuesta de esta carga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargadoEn, tecnico.id]);

  function elegir(siguiente: number) {
    setDia(siguiente);
    window.history.replaceState(null, "", `/mi-agenda?dia=${aFechaISO(siguiente)}`);
  }

  if (errorCarga && !desdeLocal && visitas.length === 0) {
    return (
      <div className="mt-6">
        <AvisoError
          titulo="No pudimos cargar tu agenda"
          detalle="Revisa tu conexión. Si ya habías abierto la agenda en este dispositivo, los datos guardados aparecen en un momento."
        />
      </div>
    );
  }

  const dias = Array.from({ length: DIAS }, (_, i) => sumarDias(dia, i));

  return (
    <>
      <SelectorSemana elegido={dia} hoy={hoy} visitas={visitas} alElegir={elegir} />
      <div className="mt-6 flex flex-col gap-8">
        {dias.map((d) => (
          <DiaAgenda key={d} dia={d} hoy={hoy} ahora={ahora} visitas={visitas} puedeEliminar={puedeEliminar} />
        ))}
      </div>
    </>
  );
}

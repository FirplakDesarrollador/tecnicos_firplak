"use client";

import { useEffect } from "react";
import { almacenLocal } from "@/lib/offline/acciones-locales";
import { integrarVisitas } from "@/lib/offline/motor";
import type { TecnicoLocal } from "@/lib/offline/tipos";
import type { Visita } from "@/lib/visitas";

/** Deja el historial reciente en el dispositivo para abrirlo sin red. */
export function GuardarHistorial({
  tecnico,
  visitas,
  cargadoEn,
}: {
  tecnico: TecnicoLocal;
  visitas: Visita[];
  cargadoEn: number;
}) {
  useEffect(() => {
    void integrarVisitas(almacenLocal(), tecnico, visitas, cargadoEn);
    // La marca de tiempo identifica la carga del servidor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargadoEn]);
  return null;
}

/**
 * Módulos que aparecen en la página de inicio. Para habilitar uno, agrégalo
 * aquí con su ruta y su ícono.
 */
export type Modulo = {
  titulo: string;
  descripcion: string;
  href: string;
  icono: "agenda" | "historial";
};

export const MODULOS: Modulo[] = [
  {
    titulo: "Mi agenda",
    descripcion:
      "Tus visitas de la semana: inicia el servicio, registra el diagnóstico y el trabajo, y cierra con la firma del cliente.",
    href: "/mi-agenda",
    icono: "agenda",
  },
  {
    titulo: "Historial de servicios",
    descripcion: "Consulta tus servicios pendientes y terminados por fecha, consecutivo o ciudad.",
    href: "/historial",
    icono: "historial",
  },
];

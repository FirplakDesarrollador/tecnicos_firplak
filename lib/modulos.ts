/**
 * Módulos que aparecen en la página de inicio. Para habilitar uno, agréguelo
 * aquí con su ruta; la cuadrícula del inicio lo muestra sin más cambios.
 */
export type Modulo = {
  titulo: string;
  descripcion: string;
  href: string;
};

export const MODULOS: Modulo[] = [];

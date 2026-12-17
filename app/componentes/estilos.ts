/** Clases compartidas de controles (manual de identidad, secciones 7.1 a 7.4). */

export const CAMPO =
  "h-12 w-full rounded-sm border border-borde-control bg-superficie px-4 text-base text-texto transition-colors duration-[120ms] placeholder:text-texto-suave/80 hover:border-sage-700 focus:border-navy-700 disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-danger";

export const AREA_TEXTO =
  "min-h-36 w-full rounded-sm border border-borde-control bg-superficie px-4 py-3 text-base leading-relaxed text-texto transition-colors duration-[120ms] placeholder:text-texto-suave/80 hover:border-sage-700 focus:border-navy-700 disabled:opacity-45 aria-invalid:border-danger";

export const ETIQUETA = "text-sm font-medium text-texto";

export const BOTON_PRIMARIO =
  "inline-flex h-12 items-center justify-center gap-2.5 rounded-sm bg-navy-700 px-5 text-[0.9375rem] font-medium text-white transition-colors duration-[120ms] hover:bg-navy-900 disabled:cursor-progress disabled:opacity-70";

export const BOTON_SECUNDARIO =
  "inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-borde-control bg-superficie px-5 text-[0.9375rem] font-medium text-texto transition-colors duration-[120ms] hover:bg-navy-50 disabled:cursor-not-allowed disabled:opacity-60";

export const BOTON_PELIGRO =
  "inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-danger/40 bg-superficie px-4 text-sm font-medium text-danger transition-colors duration-[120ms] hover:bg-danger/10 disabled:cursor-progress disabled:opacity-60";

export const MENSAJE_ERROR =
  "flex items-start gap-3 rounded-sm border border-danger/25 bg-danger/10 px-4 py-3 text-sm leading-relaxed font-medium text-danger";

export const MENSAJE_EXITO =
  "flex items-start gap-3 rounded-sm border border-success/25 bg-success/10 px-4 py-3 text-sm leading-relaxed font-medium text-success";

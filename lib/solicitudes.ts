/**
 * Solicitudes de clientes (solicitudes_list y solicituddetalle de FlutterFlow):
 * lo que llega del formulario público y se convierte en un servicio. Lógica pura.
 */
import { TIPOS_SERVICIO } from "./solicitud";
import { iniciaPor } from "./visitas";

export type SolicitudCliente = {
  id: number;
  created_at: string | null;
  consecutivo: string | null;
  nombre_razon_social: string | null;
  persona_contacto: string | null;
  numeroid: number | null;
  tipo_persona: string | null;
  ciudad: string | null;
  direccion: string | null;
  punto_referencia: string | null;
  telefono: number | null;
  correo_electronico: string | null;
  tipodeservicio: string | null;
  grupo_producto: string | null;
  medidas: string | null;
  recibio_producto: boolean | null;
  observaciones: string | null;
  valor_pagar: number | null;
  orden_venta: string | null;
  canal_venta: string | null;
  rut_url: string | null;
  factura_url: string | null;
  soporte_pago_url: string | null;
  productos: unknown;
};

export const COLUMNAS_SOLICITUD_CLIENTE =
  "id, created_at, consecutivo, nombre_razon_social, persona_contacto, numeroid, tipo_persona, ciudad, direccion, punto_referencia, telefono, correo_electronico, tipodeservicio, grupo_producto, medidas, recibio_producto, observaciones, valor_pagar, orden_venta, canal_venta, rut_url, factura_url, soporte_pago_url, productos";

const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** "Instalación" → "instalacion", si es un tipo de servicio conocido. */
export function tipoDeSolicitud(texto: string | null): string {
  if (!texto) return "";
  const t = sinTildes(texto).replace(/\s+/g, "_");
  return (TIPOS_SERVICIO as readonly string[]).includes(t) ? t : "";
}

export function filtrarSolicitudes(lista: SolicitudCliente[], q: string): SolicitudCliente[] {
  const t = q.trim();
  if (!t) return lista;
  return lista.filter((s) =>
    [s.consecutivo, s.nombre_razon_social, s.persona_contacto, s.direccion, s.ciudad, s.numeroid, s.telefono]
      .some((v) => v !== null && v !== undefined && iniciaPor(t, String(v))),
  );
}

/** Solo enlaces https para los documentos (RUT, factura, soporte de pago). */
export function urlDocumentoSolicitud(valor: string | null): string | null {
  if (!valor) return null;
  try {
    const u = new URL(valor);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export type ProductoSolicitud = { grupo: string; medida: string; detalle: string[] };

/** `productos` es un arreglo libre (grupo, medida, personas, calentador, observaciones). */
export function productosDeSolicitud(valor: unknown): ProductoSolicitud[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((p): p is Record<string, unknown> => typeof p === "object" && p !== null)
    .map((p) => {
      const texto = (k: string) => (p[k] === null || p[k] === undefined ? "" : String(p[k]));
      const detalle = [
        texto("cantidadPersonas") && `Personas: ${texto("cantidadPersonas")}`,
        p.tieneCalentadorGas === true ? "Tiene calentador a gas" : p.tieneCalentadorGas === false ? "Sin calentador a gas" : "",
        texto("observaciones"),
      ].filter(Boolean);
      return { grupo: texto("grupo"), medida: texto("medida"), detalle };
    });
}

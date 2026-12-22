import { createClient } from "@/lib/supabase/server";
import type { DetalleServicioVisita, LineaTrabajo, ObservacionServicio } from "@/lib/trabajo-servicio";
import type { Visita } from "@/lib/visitas";

type FilaComentario = ObservacionServicio & { servicio_id: number | null };
type FilaProducto = {
  id: number;
  servicio_id: number | null;
  nombre: string | null;
  sku: string | null;
  cantidad: number | null;
  grupo?: string | null;
  color_base?: string | null;
  color_mueble?: string | null;
};

const TAMANO_LOTE = 150;

function lotes<T>(lista: T[], tamano = TAMANO_LOTE): T[][] {
  const salida: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) salida.push(lista.slice(i, i + tamano));
  return salida;
}

const tiempo = (v: string | null) => (v ? Date.parse(v.replace(" ", "T")) || 0 : 0);

/**
 * Agrega a cada visita el trabajo a realizar y las observaciones de su servicio.
 * Si alguna lectura falla, devuelve las visitas como estaban: así la copia local
 * conserva lo que ya tenía guardado (ver `fusionarAgenda` y `fusionarVisitas`).
 */
export async function conDetalleServicio(visitas: Visita[]): Promise<Visita[]> {
  const ids = [...new Set(visitas.filter((v) => !v.personal && v.servicio_id !== null).map((v) => v.servicio_id as number))];
  if (ids.length === 0) return visitas;
  const supabase = await createClient();
  const comentarios: FilaComentario[] = [];
  const productos: FilaProducto[] = [];
  const repuestos: FilaProducto[] = [];
  try {
    for (const lote of lotes(ids)) {
      const [c, p, r] = await Promise.all([
        supabase
          .from("query_comentarios")
          .select("id, servicio_id, created_at, contenido, documentos, tipo, display_name")
          .in("servicio_id", lote)
          .order("created_at", { ascending: true })
          .limit(5000)
          .returns<FilaComentario[]>(),
        supabase
          .from("query_productos_servicio")
          .select("id, servicio_id, nombre, sku, cantidad, grupo, color_base, color_mueble")
          .in("servicio_id", lote)
          .limit(5000)
          .returns<FilaProducto[]>(),
        supabase
          .from("query_repuestos_servicio")
          .select("id, servicio_id, nombre, sku, cantidad")
          .in("servicio_id", lote)
          .limit(5000)
          .returns<FilaProducto[]>(),
      ]);
      if (c.error || p.error || r.error) return visitas;
      comentarios.push(...(c.data ?? []));
      productos.push(...(p.data ?? []));
      repuestos.push(...(r.data ?? []));
    }
  } catch {
    return visitas;
  }

  const porServicio = new Map<number, DetalleServicioVisita>();
  const detalle = (id: number) => {
    let d = porServicio.get(id);
    if (!d) {
      d = vacio();
      porServicio.set(id, d);
    }
    return d;
  };
  for (const c of comentarios) {
    if (c.servicio_id === null) continue;
    const obs: ObservacionServicio = {
      id: Number(c.id),
      created_at: c.created_at,
      contenido: c.contenido,
      documentos: c.documentos,
      tipo: c.tipo,
      display_name: c.display_name,
    };
    const d = detalle(Number(c.servicio_id));
    d.observaciones.push(obs);
    if (c.tipo === "solicitud_servicio") d.solicitudes.push(obs);
  }
  const linea = (x: FilaProducto, clase: LineaTrabajo["clase"]): LineaTrabajo => ({
    id: Number(x.id),
    clase,
    nombre: x.nombre,
    sku: x.sku,
    cantidad: x.cantidad,
    detalle: clase === "Producto" ? [x.grupo, x.color_base, x.color_mueble].filter(Boolean).join(" · ") : "",
  });
  for (const p of productos) if (p.servicio_id !== null) detalle(Number(p.servicio_id)).lineas.push(linea(p, "Producto"));
  for (const r of repuestos) if (r.servicio_id !== null) detalle(Number(r.servicio_id)).lineas.push(linea(r, "Repuesto"));
  for (const d of porServicio.values()) {
    d.solicitudes.sort((a, b) => tiempo(a.created_at) - tiempo(b.created_at) || a.id - b.id);
    d.observaciones.sort((a, b) => tiempo(b.created_at) - tiempo(a.created_at) || b.id - a.id);
  }

  return visitas.map((v) =>
    v.servicio_id === null || v.personal ? v : { ...v, detalle_servicio: porServicio.get(v.servicio_id) ?? vacio() },
  );
}

function vacio(): DetalleServicioVisita {
  return { solicitudes: [], lineas: [], observaciones: [] };
}

export async function conDetalleServicioUna(visita: Visita | null): Promise<Visita | null> {
  if (!visita) return null;
  const [v] = await conDetalleServicio([visita]);
  return v ?? visita;
}

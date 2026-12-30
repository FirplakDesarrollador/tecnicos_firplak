/**
 * Aplica una operación a la copia local, sin tocar la red.
 * El resultado es la agenda que el técnico ve al instante.
 */
import { planDesbloquearDia, type Visita } from "@/lib/visitas";
import {
  instantaneaVacia,
  urlLocalArchivo,
  visitaDeOperacion,
  type Instantanea,
  type ItemCola,
  type Operacion,
} from "./tipos";

export function aplicarOperacion(snap: Instantanea, op: Operacion): Instantanea {
  const siguiente = clonar(snap);
  const id = visitaDeOperacion(op);
  if (op.tipo === "crear_evento") {
    siguiente.visitas.push(visitaDeEvento(op, snap.tecnicoId));
    siguiente.clavesEvento[op.idLocal] = op.clave;
    return siguiente;
  }
  if (op.tipo === "eliminar_evento") {
    const evento = siguiente.visitas.find((v) => v.id === op.visitaId);
    const plan = op.fecha && evento ? planDesbloquearDia(evento, op.fecha) : { tipo: "borrar_todo" as const };
    if (plan.tipo === "ya_libre") return siguiente;
    if (plan.tipo === "acortar" && evento) {
      evento.fecha_hora_inicio = plan.tramo.inicio;
      evento.fecha_hora_fin = plan.tramo.fin;
      return siguiente;
    }
    if (plan.tipo === "partir" && evento) {
      const minimo = siguiente.visitas.map((v) => v.id).reduce((m, id) => Math.min(m, id), 0);
      const nuevoId = op.idLocalNuevo ?? (minimo < 0 ? minimo - 1 : -1);
      const posterior: Visita = {
        ...evento,
        id: nuevoId,
        dia_recurrente: evento.dia_recurrente ? [...evento.dia_recurrente] : null,
        fecha_hora_inicio: plan.despues.inicio,
        fecha_hora_fin: plan.despues.fin,
      };
      evento.fecha_hora_inicio = plan.antes.inicio;
      evento.fecha_hora_fin = plan.antes.fin;
      siguiente.visitas.push(posterior);
      const clave = siguiente.clavesEvento[op.visitaId];
      if (clave) siguiente.clavesEvento[posterior.id] = clave;
      return siguiente;
    }
    siguiente.visitas = siguiente.visitas.filter((v) => v.id !== op.visitaId);
    delete siguiente.clavesEvento[op.visitaId];
    return siguiente;
  }

  const visita = siguiente.visitas.find((v) => v.id === id);
  if (!visita) return siguiente;

  switch (op.tipo) {
    case "iniciar_visita":
      visita.fecha_hora_inicio_real = op.fechaHoraInicioReal;
      visita.ocurriendo = true;
      break;
    case "guardar_comentario": {
      const urls = op.archivos.map((a) => urlLocalArchivo(a.id, a.nombre));
      if (op.tipoComentario === "diagnostico_servicio") {
        visita.diagnostico_servicio = op.contenido;
        visita.documentos_diagnostico = urls;
      } else {
        visita.trabajo_realizado_servicio = op.contenido;
        visita.documentos_trabajo_realizado = urls;
      }
      break;
    }
    case "agregar_defecto": {
      const actuales = new Set(siguiente.defectosPorVisita[id] ?? []);
      actuales.add(op.defectoId);
      siguiente.defectosPorVisita[id] = [...actuales];
      break;
    }
    case "quitar_defecto":
      siguiente.defectosPorVisita[id] = (siguiente.defectosPorVisita[id] ?? []).filter(
        (d) => d !== op.defectoId,
      );
      break;
    case "finalizar_visita": {
      visita.estado = false;
      visita.reagendado = false;
      visita.ocurriendo = false;
      visita.entrega_parcial = op.entregaParcial;
      visita.fecha_hora_fin_real = op.fechaHoraFinReal;
      visita.nombre_persona_recibe = op.nombre;
      visita.cedula_persona_recibe = op.cedula;
      visita.correo_persona_recibe = op.correo;
      visita.telefono_persona_recibe = op.telefono;
      if (op.idLocalNueva && op.proximaInicio && op.proximaFin) {
        const observacion = {
          id: -Math.abs(op.idLocalNueva),
          created_at: op.fechaHoraFinReal,
          contenido: op.proximaContenido ?? "",
          documentos: [],
          tipo: "motivo_cancelacion_visita",
          display_name: null,
        };
        const detalle = visita.detalle_servicio
          ? {
              ...visita.detalle_servicio,
              observaciones: [
                observacion,
                ...visita.detalle_servicio.observaciones.filter((o) => o.id !== observacion.id),
              ],
            }
          : visita.detalle_servicio;
        const nueva: Visita = {
          ...visita,
          id: op.idLocalNueva,
          estado: true,
          reagendado: false,
          ocurriendo: false,
          nombre: "servicio",
          fecha_hora_inicio: op.proximaInicio,
          fecha_hora_fin: op.proximaFin,
          fecha_hora_inicio_real: null,
          fecha_hora_fin_real: null,
          entrega_parcial: false,
          created_at: op.fechaHoraFinReal,
          diagnostico_servicio: null,
          documentos_diagnostico: null,
          trabajo_realizado_servicio: null,
          documentos_trabajo_realizado: null,
          nombre_persona_recibe: null,
          telefono_persona_recibe: null,
          cedula_persona_recibe: null,
          correo_persona_recibe: null,
          detalle_servicio: detalle,
        };
        visita.detalle_servicio = detalle;
        siguiente.visitas = siguiente.visitas.filter((v) => v.id !== op.idLocalNueva);
        siguiente.visitas.push(nueva);
      }
      break;
    }
    case "reprogramar_visita": {
      const observacion = {
        id: -Math.abs(op.idLocal),
        created_at: op.fechaHoraCancelacion,
        contenido: op.contenido,
        documentos: [],
        tipo: "motivo_cancelacion_visita",
        display_name: null,
      };
      const detalle = visita.detalle_servicio
        ? {
            ...visita.detalle_servicio,
            observaciones: [observacion, ...visita.detalle_servicio.observaciones.filter((o) => o.id !== observacion.id)],
          }
        : visita.detalle_servicio;
      const nueva: Visita = {
        ...visita,
        id: op.idLocal,
        estado: true,
        reagendado: false,
        ocurriendo: false,
        nombre: "servicio",
        fecha_hora_inicio: op.inicio,
        fecha_hora_fin: op.fin,
        fecha_hora_inicio_real: null,
        fecha_hora_fin_real: null,
        entrega_parcial: false,
        created_at: op.fechaHoraCancelacion,
        diagnostico_servicio: null,
        documentos_diagnostico: null,
        trabajo_realizado_servicio: null,
        documentos_trabajo_realizado: null,
        nombre_persona_recibe: null,
        telefono_persona_recibe: null,
        cedula_persona_recibe: null,
        correo_persona_recibe: null,
        detalle_servicio: detalle,
      };
      visita.estado = false;
      visita.reagendado = true;
      visita.ocurriendo = false;
      visita.fecha_hora_inicio_real = op.fechaHoraCancelacion;
      visita.fecha_hora_fin_real = op.fechaHoraCancelacion;
      visita.detalle_servicio = detalle;
      siguiente.visitas = siguiente.visitas.filter((v) => v.id !== op.idLocal);
      siguiente.visitas.push(nueva);
      break;
    }
    default:
      break;
  }
  return siguiente;
}

function visitaDeEvento(op: Extract<Operacion, { tipo: "crear_evento" }>, tecnicoId: number): Visita {
  return {
    id: op.idLocal,
    tecnico_id: tecnicoId,
    servicio_id: null,
    estado: true,
    recurrente: op.recurrente,
    dia_recurrente: op.recurrente ? [...op.dias] : null,
    nombre: op.nombre,
    reagendado: false,
    personal: true,
    fecha_hora_inicio: op.inicio,
    fecha_hora_fin: op.fin,
    fecha_hora_inicio_real: null,
    fecha_hora_fin_real: null,
    ocurriendo: false,
    entrega_parcial: false,
    created_at: op.inicio,
    consecutivo: null,
    tipo_de_servicio: null,
    ubicacion_ciudad: null,
    ubicacion_direccion: null,
    ubicacion_contacto: null,
    ubicacion_telefono: null,
    ubicacion_nombre: null,
    consumidor_ciudad: null,
    consumidor_direccion: null,
    consumidor_descripcion_direccion: null,
    consumidor_contacto: null,
    consumidor_telefono: null,
    diagnostico_servicio: null,
    documentos_diagnostico: null,
    trabajo_realizado_servicio: null,
    documentos_trabajo_realizado: null,
    nombre_persona_recibe: null,
    telefono_persona_recibe: null,
    cedula_persona_recibe: null,
    correo_persona_recibe: null,
  };
}

function clonar(snap: Instantanea): Instantanea {
  const base = instantaneaVacia(snap.tecnicoId);
  base.visitas = snap.visitas.map((v) => ({
    ...v,
    dia_recurrente: v.dia_recurrente ? [...v.dia_recurrente] : null,
    documentos_diagnostico: v.documentos_diagnostico ? [...v.documentos_diagnostico] : null,
    documentos_trabajo_realizado: v.documentos_trabajo_realizado
      ? [...v.documentos_trabajo_realizado]
      : null,
  }));
  for (const [clave, ids] of Object.entries(snap.defectosPorVisita)) {
    base.defectosPorVisita[Number(clave)] = [...ids];
  }
  for (const [clave, firma] of Object.entries(snap.firmas)) base.firmas[Number(clave)] = firma;
  for (const [clave, valor] of Object.entries(snap.clavesEvento)) {
    base.clavesEvento[Number(clave)] = valor;
  }
  return base;
}

export function idsPendientes(ops: Operacion[]): { toca: Set<number>; elimina: Set<number> } {
  const toca = new Set<number>();
  const elimina = new Set<number>();
  for (const op of ops) {
    if (op.tipo === "eliminar_evento") {
      // Desbloquear un solo día modifica la serie (no la borra): se conserva la copia local.
      if (op.fecha) toca.add(op.visitaId);
      else elimina.add(op.visitaId);
      if (op.idLocalNuevo) toca.add(op.idLocalNuevo);
    }
    if (op.tipo === "reprogramar_visita") toca.add(op.idLocal);
    if (op.tipo === "finalizar_visita" && op.idLocalNueva) toca.add(op.idLocalNueva);
    toca.add(visitaDeOperacion(op));
  }
  return { toca, elimina };
}

export function operacionesDe(cola: ItemCola[]): Operacion[] {
  return cola.map((item) => item.operacion);
}

/**
 * Mezcla la agenda abierta que acaba de llegar del servidor con lo que sigue
 * pendiente en el dispositivo. Lo pendiente gana. Lo cerrado (historial) se
 * conserva. Una visita abierta que el servidor ya no envía y no está pendiente
 * sale de la copia local.
 */
/**
 * Si la visita que llega no trae el trabajo a realizar ni las observaciones
 * (no se pudieron leer), conserva los que ya estaban guardados en el dispositivo.
 */
function conservarDetalle(nueva: Visita, anterior: Visita | undefined): Visita {
  if (nueva.detalle_servicio !== undefined || anterior?.detalle_servicio === undefined) return nueva;
  return { ...nueva, detalle_servicio: anterior.detalle_servicio };
}

export function fusionarAgenda(
  local: Instantanea,
  abiertasServidor: Visita[],
  ops: Operacion[],
): Instantanea {
  const { toca, elimina } = idsPendientes(ops);
  const idsAbiertas = new Set(abiertasServidor.map((v) => v.id));
  const resultado = new Map<number, Visita>();

  for (const visita of abiertasServidor) {
    if (elimina.has(visita.id) || toca.has(visita.id)) continue;
    resultado.set(visita.id, conservarDetalle(visita, local.visitas.find((v) => v.id === visita.id)));
  }
  for (const visita of local.visitas) {
    if (elimina.has(visita.id)) continue;
    if (visita.id < 0 || toca.has(visita.id)) {
      resultado.set(visita.id, visita);
      continue;
    }
    if (!visita.estado && !idsAbiertas.has(visita.id)) resultado.set(visita.id, visita);
  }

  return { ...local, visitas: [...resultado.values()] };
}

/** Incorpora visitas de historial o el detalle de una, sin borrar el resto. */
export function fusionarVisitas(
  local: Instantanea,
  servidor: Visita[],
  ops: Operacion[],
): Instantanea {
  const { toca, elimina } = idsPendientes(ops);
  const resultado = new Map(local.visitas.map((v) => [v.id, v]));
  for (const visita of servidor) {
    if (elimina.has(visita.id)) {
      resultado.delete(visita.id);
      continue;
    }
    if (toca.has(visita.id) || visita.id < 0) continue;
    resultado.set(visita.id, conservarDetalle(visita, resultado.get(visita.id)));
  }
  return { ...local, visitas: [...resultado.values()] };
}

export function fusionarDefectos(
  local: Instantanea,
  visitaId: number,
  ids: number[],
  ops: Operacion[],
): Instantanea {
  const pendiente = ops.some(
    (op) =>
      (op.tipo === "agregar_defecto" || op.tipo === "quitar_defecto" || op.tipo === "finalizar_visita") &&
      op.visitaId === visitaId,
  );
  if (pendiente) return local;
  return { ...local, defectosPorVisita: { ...local.defectosPorVisita, [visitaId]: [...ids] } };
}

export function fusionarFirma(
  local: Instantanea,
  visitaId: number,
  firma: string | null,
  ops: Operacion[],
): Instantanea {
  const pendiente = ops.some((op) => op.tipo === "finalizar_visita" && op.visitaId === visitaId);
  if (pendiente || firma === null) return local;
  return { ...local, firmas: { ...local.firmas, [visitaId]: firma } };
}

/** Una carga cacheada no debe pisar una integración más nueva. */
export function debeIntegrar(cargadoEn: number, ultima: number | null): boolean {
  return Number.isFinite(cargadoEn) && (ultima === null || cargadoEn > ultima);
}

/**
 * Quita un alta de evento que todavía no salió del dispositivo si el técnico
 * ya lo eliminó. Así no se crea en Supabase para borrarlo al segundo siguiente.
 */
export function compactarCola(items: ItemCola[]): { cola: ItemCola[]; quitar: string[] } {
  const altas = new Map<string, ItemCola>();
  for (const item of items) {
    if (item.operacion.tipo === "crear_evento" && !item.avance.eventoIdRemoto) {
      altas.set(item.operacion.clave, item);
    }
  }
  const quitar = new Set<string>();
  for (const item of items) {
    // Desbloquear un solo día no borra el alta: la serie todavía tiene que crearse.
    if (item.operacion.tipo !== "eliminar_evento" || !item.operacion.claveCreacion || item.operacion.fecha) continue;
    const alta = altas.get(item.operacion.claveCreacion);
    if (alta) {
      quitar.add(alta.id);
      quitar.add(item.id);
    }
  }
  return { cola: items.filter((item) => !quitar.has(item.id)), quitar: [...quitar] };
}

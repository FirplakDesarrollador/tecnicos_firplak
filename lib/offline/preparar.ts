/**
 * Comprueba una acción con las mismas reglas que el servidor y arma la
 * operación que se encola. Si no es válida, no se guarda nada.
 */
import { aTextoBase, ahoraBogota } from "@/lib/fechas";
import { puedeEliminarEventos, puedeGestionarVisitas } from "@/lib/tecnico/roles";
import {
  validarCedula,
  validarComentario,
  validarCorreo,
  validarFirma,
  validarNombreRecibe,
  validarTelefono,
} from "@/lib/validaciones";
import {
  conflictosEvento,
  describirCruce,
  esGarantia,
  interpretarEvento,
  interpretarProximaVisita,
  interpretarReprogramacion,
  otraVisitaEnCurso,
  puedeReprogramar,
  type EntradaReprogramacion,
  pasoVisita,
  planDesbloquearDia,
  type EntradaEvento,
  type Visita,
} from "@/lib/visitas";
import type { ItemCola, Operacion, ReferenciaArchivo, TecnicoLocal } from "./tipos";

export type EntradaLocal =
  | { tipo: "iniciar_visita"; visitaId: number }
  | {
      tipo: "guardar_comentario";
      visitaId: number;
      tipoComentario: "diagnostico_servicio" | "trabajo_realizado_servicio";
      contenido: string;
      archivos: ReferenciaArchivo[];
    }
  | { tipo: "agregar_defecto"; visitaId: number; defectoId: number }
  | { tipo: "quitar_defecto"; visitaId: number; defectoId: number }
  | {
      tipo: "finalizar_visita";
      visitaId: number;
      entregaParcial: boolean | null;
      nombre: string;
      cedula: string;
      correo: string;
      telefono: string;
      firmaBase64: string;
      proximaFecha?: string | null;
      proximaHoraInicio?: number;
      proximaMinutoInicio?: number;
      proximaHoraFin?: number;
      proximaMinutoFin?: number;
    }
  | { tipo: "crear_evento"; evento: EntradaEvento }
  | { tipo: "eliminar_evento"; visitaId: number; fecha?: string | null; soloEsteDia?: boolean }
  | ({ tipo: "reprogramar_visita"; visitaId: number } & EntradaReprogramacion);

export type Preparado =
  | {
      ok: true;
      operacion: Operacion;
      mensaje: string;
      calidad?: boolean;
      yaEncolada?: boolean;
      firmaBase64?: string;
    }
  | { ok: false; error: string; cruces?: string[] };

const SIN_PERMISO = "Tu rol no permite registrar avances de visitas.";

export function preparar(
  entrada: EntradaLocal,
  visitas: Visita[],
  tecnico: TecnicoLocal,
  cola: ItemCola[],
  opciones: { ahora?: number; catalogoIds?: number[]; nuevoId?: () => string } = {},
): Preparado {
  const ahora = opciones.ahora ?? ahoraBogota();
  const nuevoId = opciones.nuevoId ?? (() => crypto.randomUUID());

  if (entrada.tipo === "crear_evento" || entrada.tipo === "eliminar_evento") {
    return entrada.tipo === "crear_evento"
      ? prepararEvento(entrada.evento, visitas, tecnico, nuevoId)
      : prepararEliminar(entrada.visitaId, visitas, tecnico, cola, entrada.fecha ?? null, entrada.soloEsteDia === true);
  }

  if (!puedeGestionarVisitas(tecnico.rol)) return { ok: false, error: SIN_PERMISO };
  const visita = visitas.find((v) => v.id === entrada.visitaId && v.tecnico_id === tecnico.id && !v.personal);
  if (!visita) return { ok: false, error: "La visita no existe o no está asignada a ti." };
  const paso = pasoVisita(visita, {
    ahora,
    otraEnCurso: otraVisitaEnCurso(visitas, visita.id),
  });

  switch (entrada.tipo) {
    case "iniciar_visita": {
      if (yaEsta(cola, (op) => op.tipo === "iniciar_visita" && op.visitaId === visita.id)) {
        return { ok: true, yaEncolada: true, mensaje: "Iniciaste el servicio.", operacion: cola.find((i) => i.operacion.tipo === "iniciar_visita")!.operacion };
      }
      if (paso !== "iniciar") return { ok: false, error: "Esta visita no se puede iniciar ahora." };
      return {
        ok: true,
        mensaje: "Iniciaste el servicio.",
        operacion: {
          tipo: "iniciar_visita",
          visitaId: visita.id,
          fechaHoraInicioReal: aTextoBase(ahora),
        },
      };
    }
    case "guardar_comentario": {
      if (
        entrada.tipoComentario !== "diagnostico_servicio" &&
        entrada.tipoComentario !== "trabajo_realizado_servicio"
      ) {
        return { ok: false, error: "Tipo de comentario no válido." };
      }
      const errorTexto = validarComentario(entrada.contenido ?? "");
      if (errorTexto) return { ok: false, error: errorTexto };
      const esperado = entrada.tipoComentario === "diagnostico_servicio" ? "diagnostico" : "trabajo";
      if (
        yaEsta(
          cola,
          (op) => op.tipo === "guardar_comentario" && op.visitaId === visita.id && op.tipoComentario === entrada.tipoComentario,
        )
      ) {
        return {
          ok: true,
          yaEncolada: true,
          mensaje:
            entrada.tipoComentario === "diagnostico_servicio"
              ? "Guardaste el diagnóstico."
              : "Guardaste el trabajo realizado.",
          operacion: cola.find(
            (i) =>
              i.operacion.tipo === "guardar_comentario" &&
              i.operacion.tipoComentario === entrada.tipoComentario,
          )!.operacion,
          calidad: entrada.tipoComentario === "diagnostico_servicio" && esGarantia(visita.tipo_de_servicio),
        };
      }
      if (paso !== esperado || visita.servicio_id === null) {
        return { ok: false, error: "Este paso ya se registró o todavía no corresponde." };
      }
      if (!visita.consecutivo && entrada.archivos.length > 0) {
        return { ok: false, error: "Este servicio no tiene consecutivo; no se pueden adjuntar archivos." };
      }
      if (entrada.archivos.length > 30) {
        return { ok: false, error: "Alguno de los archivos adjuntos no es válido." };
      }
      const calidad = entrada.tipoComentario === "diagnostico_servicio" && esGarantia(visita.tipo_de_servicio);
      return {
        ok: true,
        mensaje:
          entrada.tipoComentario === "diagnostico_servicio"
            ? "Guardaste el diagnóstico."
            : "Guardaste el trabajo realizado.",
        calidad,
        operacion: {
          tipo: "guardar_comentario",
          visitaId: visita.id,
          tipoComentario: entrada.tipoComentario,
          contenido: entrada.contenido.trim(),
          consecutivo: visita.consecutivo ?? "",
          archivos: entrada.archivos,
        },
      };
    }
    case "agregar_defecto": {
      if (!visita.ocurriendo || visita.servicio_id === null || !esGarantia(visita.tipo_de_servicio)) {
        return { ok: false, error: "Los conceptos de calidad solo se registran en garantías en curso." };
      }
      if (!Number.isSafeInteger(entrada.defectoId) || entrada.defectoId <= 0) {
        return { ok: false, error: "Elige un defecto." };
      }
      if (opciones.catalogoIds && !opciones.catalogoIds.includes(entrada.defectoId)) {
        return { ok: false, error: "El defecto no existe." };
      }
      return {
        ok: true,
        mensaje: "Agregaste el defecto.",
        operacion: { tipo: "agregar_defecto", visitaId: visita.id, defectoId: entrada.defectoId },
      };
    }
    case "quitar_defecto": {
      if (!visita.ocurriendo || visita.servicio_id === null || !esGarantia(visita.tipo_de_servicio)) {
        return { ok: false, error: "Los conceptos de calidad solo se registran en garantías en curso." };
      }
      return {
        ok: true,
        mensaje: "Quitaste el defecto.",
        operacion: { tipo: "quitar_defecto", visitaId: visita.id, defectoId: entrada.defectoId },
      };
    }
    case "finalizar_visita": {
      if (yaEsta(cola, (op) => op.tipo === "finalizar_visita" && op.visitaId === visita.id)) {
        return {
          ok: true,
          yaEncolada: true,
          mensaje: "Finalizaste la visita.",
          operacion: cola.find((i) => i.operacion.tipo === "finalizar_visita")!.operacion,
        };
      }
      if (typeof entrada.entregaParcial !== "boolean") {
        return {
          ok: false,
          error: "Indica si se terminó todo o si quedaron pendientes que requieran otra visita.",
        };
      }
      const errorDatos =
        validarNombreRecibe(entrada.nombre ?? "") ??
        validarCedula(entrada.cedula ?? "") ??
        validarCorreo(entrada.correo ?? "") ??
        validarTelefono(entrada.telefono ?? "") ??
        validarFirma(entrada.firmaBase64 ?? "");
      if (errorDatos) return { ok: false, error: errorDatos };
      if (paso !== "finalizar" || visita.servicio_id === null) {
        return { ok: false, error: "La visita todavía no se puede finalizar." };
      }
      const proxima =
        entrada.entregaParcial === true
          ? interpretarProximaVisita(
              {
                fecha: entrada.proximaFecha ?? "",
                horaInicio: entrada.proximaHoraInicio,
                minutoInicio: entrada.proximaMinutoInicio,
                horaFin: entrada.proximaHoraFin,
                minutoFin: entrada.proximaMinutoFin,
              },
              visita,
              ahora,
            )
          : { ok: true as const, agendada: false as const };
      if (!proxima.ok) return proxima;
      if (proxima.agendada) {
        const cruces = conflictosEvento(
          { recurrente: false, inicio: proxima.inicio, fin: proxima.fin, dias: [] },
          visitas.filter((v) => v.estado && v.tecnico_id === tecnico.id && v.id !== visita.id),
        );
        if (cruces.length > 0) {
          return {
            ok: false,
            error: "No se puede agendar la próxima visita en esa franja porque se cruza con estos eventos de tu agenda:",
            cruces: cruces.map(describirCruce),
          };
        }
      }
      const minimo = visitas.reduce((m, v) => Math.min(m, v.id), 0);
      return {
        ok: true,
        mensaje: proxima.agendada
          ? "Finalizaste la visita. La próxima quedó agendada."
          : "Finalizaste la visita.",
        firmaBase64: entrada.firmaBase64,
        operacion: {
          tipo: "finalizar_visita",
          visitaId: visita.id,
          entregaParcial: entrada.entregaParcial,
          nombre: entrada.nombre.trim(),
          cedula: entrada.cedula.trim(),
          correo: entrada.correo.trim(),
          telefono: entrada.telefono.trim(),
          firmaArchivoId: nuevoId(),
          fechaHoraFinReal: aTextoBase(ahora),
          ...(proxima.agendada
            ? {
                idLocalNueva: minimo < 0 ? minimo - 1 : -1,
                proximaFecha: (entrada.proximaFecha ?? "").trim(),
                proximaHoraInicio: entrada.proximaHoraInicio,
                proximaMinutoInicio: entrada.proximaMinutoInicio,
                proximaHoraFin: entrada.proximaHoraFin,
                proximaMinutoFin: entrada.proximaMinutoFin,
                proximaInicio: aTextoBase(proxima.inicio),
                proximaFin: aTextoBase(proxima.fin),
                proximaContenido: proxima.contenido,
              }
            : {}),
        },
      };
    }
    case "reprogramar_visita": {
      const enCola = cola.find(
        (i) => i.operacion.tipo === "reprogramar_visita" && i.operacion.visitaId === visita.id,
      );
      if (enCola) {
        return { ok: true, yaEncolada: true, mensaje: "Reprogramaste la visita.", operacion: enCola.operacion };
      }
      if (!puedeReprogramar(visita)) {
        return {
          ok: false,
          error:
            visita.id < 0
              ? "Esta visita todavía se está guardando. Espera a que se sincronice para volver a reprogramarla."
              : "Solo puedes reprogramar una visita que todavía no has iniciado.",
        };
      }
      const interpretado = interpretarReprogramacion(entrada, visita, ahora);
      if (!interpretado.ok) return interpretado;
      const cruces = conflictosEvento(
        { recurrente: false, inicio: interpretado.inicio, fin: interpretado.fin, dias: [] },
        visitas.filter((v) => v.estado && v.tecnico_id === tecnico.id && v.id !== visita.id),
      );
      if (cruces.length > 0) {
        return {
          ok: false,
          error: "No se puede reprogramar en esa franja porque se cruza con estos eventos de tu agenda:",
          cruces: cruces.map(describirCruce),
        };
      }
      const minimo = visitas.reduce((m, v) => Math.min(m, v.id), 0);
      return {
        ok: true,
        mensaje: "Reprogramaste la visita. Ya quedó con la nueva fecha en tu agenda.",
        operacion: {
          tipo: "reprogramar_visita",
          visitaId: visita.id,
          idLocal: minimo < 0 ? minimo - 1 : -1,
          motivo: entrada.motivo.trim(),
          observacion: entrada.observacion.trim(),
          contenido: interpretado.contenido,
          fecha: entrada.fecha,
          horaInicio: entrada.horaInicio,
          minutoInicio: entrada.minutoInicio,
          horaFin: entrada.horaFin,
          minutoFin: entrada.minutoFin,
          inicio: aTextoBase(interpretado.inicio),
          fin: aTextoBase(interpretado.fin),
          fechaHoraCancelacion: aTextoBase(ahora),
        },
      };
    }
    default:
      return { ok: false, error: "No se pudo guardar el cambio." };
  }
}

function prepararEvento(
  evento: EntradaEvento,
  visitas: Visita[],
  tecnico: TecnicoLocal,
  nuevoId: () => string,
): Preparado {
  const interpretado = interpretarEvento(evento);
  if (!interpretado.ok) return interpretado;
  const abiertas = visitas.filter((v) => v.estado && v.tecnico_id === tecnico.id);
  const cruces = conflictosEvento(
    {
      recurrente: interpretado.recurrente,
      inicio: interpretado.inicio,
      fin: interpretado.fin,
      dias: interpretado.dias,
    },
    abiertas,
  );
  if (cruces.length > 0) {
    return {
      ok: false,
      error: "No se puede crear el evento porque se cruza con estos eventos de tu agenda:",
      cruces: cruces.map(describirCruce),
    };
  }
  const ids = visitas.map((v) => v.id);
  const minimo = ids.reduce((m, id) => Math.min(m, id), 0);
  const idLocal = minimo < 0 ? minimo - 1 : -1;
  return {
    ok: true,
    mensaje: "Creaste el evento y se bloqueó ese espacio en tu agenda.",
    operacion: {
      tipo: "crear_evento",
      clave: nuevoId(),
      idLocal,
      nombre: interpretado.nombre,
      recurrente: interpretado.recurrente,
      dias: interpretado.dias,
      inicio: aTextoBase(interpretado.inicio),
      fin: aTextoBase(interpretado.fin),
    },
  };
}

function prepararEliminar(
  visitaId: number,
  visitas: Visita[],
  tecnico: TecnicoLocal,
  cola: ItemCola[],
  fecha: string | null,
  soloEsteDia: boolean,
): Preparado {
  if (!puedeEliminarEventos(tecnico.rol)) {
    return { ok: false, error: "Tu rol no permite eliminar eventos." };
  }
  const visita = visitas.find((v) => v.id === visitaId && v.tecnico_id === tecnico.id);
  if (!visita?.personal) return { ok: false, error: "Solo puedes eliminar tus eventos personales." };
  const alta = cola.find(
    (item) => item.operacion.tipo === "crear_evento" && item.operacion.idLocal === visitaId,
  );
  const claveCreacion = alta && alta.operacion.tipo === "crear_evento" ? alta.operacion.clave : null;
  if (soloEsteDia && fecha && visita.recurrente) {
    const plan = planDesbloquearDia(visita, fecha);
    if (plan.tipo === "ya_libre") {
      return { ok: false, error: "Ese día ya no está bloqueado por este evento." };
    }
    let idLocalNuevo: number | null = null;
    if (plan.tipo === "partir") {
      const minimo = visitas.map((v) => v.id).reduce((m, id) => Math.min(m, id), 0);
      idLocalNuevo = minimo < 0 ? minimo - 1 : -1;
    }
    return {
      ok: true,
      mensaje: "Desbloqueaste ese día. El resto de la serie sigue bloqueado.",
      operacion: { tipo: "eliminar_evento", visitaId, claveCreacion, fecha, idLocalNuevo },
    };
  }
  return {
    ok: true,
    mensaje: "Eliminaste el evento de tu agenda.",
    operacion: { tipo: "eliminar_evento", visitaId, claveCreacion },
  };
}

function yaEsta(cola: ItemCola[], coincide: (op: Operacion) => boolean): boolean {
  return cola.some((item) => coincide(item.operacion));
}

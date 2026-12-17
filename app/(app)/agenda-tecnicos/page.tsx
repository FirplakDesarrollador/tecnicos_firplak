import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Lock, UserRound } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA } from "@/app/componentes/estilos";
import { exigirModulo } from "@/lib/datos/sesion";
import { createClient } from "@/lib/supabase/server";
import { DIAS_AGENDA_TECNICOS, DIAS_ATRAS_MAXIMO, diaConsultable, franjasDelDia } from "@/lib/agenda-tecnicos";
import { aFechaISO, aTextoBase, ahoraBogota, formatearDia, formatearHora, inicioDelDia, leerFechaISO, sumarDias } from "@/lib/fechas";
import { ROLES_TECNICOS } from "@/lib/permisos";
import { COLUMNAS_VISITA, nombreTipoServicio, type Visita } from "@/lib/visitas";
import { SelectorSemana } from "../componentes/agenda";
import { AvisoError, CargandoTarjetas } from "../componentes/estados";

export const metadata: Metadata = { title: "Agenda técnicos | Técnicos Firplak" };

export default function AgendaTecnicos({ searchParams }: PageProps<"/agenda-tecnicos">) {
  return (
    <main className="px-seguro mx-auto w-full max-w-5xl flex-1 pt-6 pb-8 sm:px-6 lg:pt-10">
      <h1 className="texto-h1 text-texto">Agenda técnicos</h1>
      <p className="mt-2 text-sm text-texto-suave">Elige un técnico para ver sus visitas y sus espacios libres.</p>
      <Suspense fallback={<div className="mt-6"><CargandoTarjetas /></div>}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

async function Contenido({ searchParams }: { searchParams: PageProps<"/agenda-tecnicos">["searchParams"] }) {
  const sesion = await exigirModulo("agenda-tecnicos");
  if (sesion.estado !== "ok") return <div className="mt-6"><AvisoError titulo="No pudimos cargar tu perfil" detalle="Revisa tu conexión y vuelve a abrir la página." /></div>;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: tecnicos, error } = await supabase
    .from("Usuarios")
    .select("id, display_name, correo, rol")
    .in("rol", [...ROLES_TECNICOS])
    .order("display_name", { ascending: true });
  if (error) return <div className="mt-6"><AvisoError titulo="No pudimos cargar los técnicos" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  const opciones = (tecnicos ?? []).map((t) => ({ id: Number(t.id), nombre: t.display_name?.trim() || t.correo }));
  const tecnicoId = /^\d+$/.test(uno(sp.tecnico)) ? Number(uno(sp.tecnico)) : null;
  const tecnico = opciones.find((t) => t.id === tecnicoId) ?? null;
  const ahora = ahoraBogota();
  const hoy = inicioDelDia(ahora);
  const elegido = leerFechaISO(uno(sp.dia)) ?? hoy;

  return (
    <>
      <form method="get" className="mt-6 grid gap-4 rounded-md border border-borde bg-superficie p-4 shadow-sm sm:grid-cols-[1fr_auto_auto] sm:items-end sm:p-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="at-tecnico" className={ETIQUETA}>Técnico</label>
          <select id="at-tecnico" name="tecnico" defaultValue={tecnico?.id ?? ""} className={CAMPO} required>
            <option value="" disabled>Elige un técnico</option>
            {opciones.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="at-dia" className={ETIQUETA}>Desde</label>
          <input id="at-dia" name="dia" type="date" defaultValue={aFechaISO(elegido)} min={aFechaISO(sumarDias(hoy, -DIAS_ATRAS_MAXIMO))} className={CAMPO} />
        </div>
        <button type="submit" className={BOTON_PRIMARIO}>Ver agenda</button>
      </form>
      {!tecnico ? (
        <div className="mt-6 rounded-md border border-dashed border-borde px-5 py-8 text-center">
          <UserRound size={24} strokeWidth={1.75} aria-hidden="true" className="mx-auto text-sage-500" />
          <p className="mt-3 text-sm text-texto-suave">Elige un técnico para ver su agenda.</p>
        </div>
      ) : !diaConsultable(elegido, hoy) ? (
        <div className="mt-6"><AvisoError titulo="Fecha fuera de rango" detalle={`Solo puedes consultar hasta ${DIAS_ATRAS_MAXIMO} días atrás.`} /></div>
      ) : (
        <Agenda tecnicoId={tecnico.id} nombre={tecnico.nombre} elegido={elegido} hoy={hoy} />
      )}
    </>
  );
}

async function Agenda({ tecnicoId, nombre, elegido, hoy }: { tecnicoId: number; nombre: string; elegido: number; hoy: number }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("query_visita_servicio")
    .select(COLUMNAS_VISITA)
    .eq("tecnico_id", tecnicoId)
    .eq("estado", true)
    .gte("fecha_hora_fin", aTextoBase(elegido))
    .order("fecha_hora_inicio", { ascending: true })
    .returns<Visita[]>();
  if (error) return <div className="mt-6"><AvisoError titulo="No pudimos cargar la agenda" detalle="Revisa tu conexión e intenta de nuevo." /></div>;
  const visitas = data ?? [];
  const dias = Array.from({ length: DIAS_AGENDA_TECNICOS }, (_, i) => sumarDias(elegido, i));
  return (
    <section aria-label={`Agenda de ${nombre}`}>
      <SelectorSemana elegido={elegido} hoy={hoy} visitas={visitas} ruta={`/agenda-tecnicos?tecnico=${tecnicoId}&`} />
      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {dias.map((d) => (
          <div key={d}>
            <h2 className="text-base font-medium text-texto-fuerte">{formatearDia(d)}</h2>
            <ol className="mt-3 flex flex-col gap-2">
              {franjasDelDia(visitas, d).map((f) => (
                <li key={f.inicio}>
                  {f.eventos.length === 0 ? (
                    <p className="rounded-sm border border-dashed border-borde px-3 py-2 text-xs text-texto-suave">
                      Disponible · {formatearHora(f.inicio)} a {formatearHora(f.fin)}
                    </p>
                  ) : (
                    f.eventos.map((v) => <Evento key={v.id} v={v} />)
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}

function Evento({ v }: { v: Visita }) {
  const horario = [v.fecha_hora_inicio, v.fecha_hora_fin].map((x) => (x ? x.slice(11, 16) : "")).join(" a ");
  const contenido = (
    <>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-texto-fuerte">
          {v.servicio_id ? `Servicio ${v.consecutivo ?? v.servicio_id}` : v.nombre || "Evento personal"}
        </p>
        <p className="text-xs text-texto-suave">
          {v.servicio_id ? nombreTipoServicio(v.tipo_de_servicio) : v.recurrente ? "Recurrente" : "Bloqueado"} · {horario}
        </p>
      </div>
      {v.servicio_id ? (
        <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-sage-500" />
      ) : (
        <Lock size={14} aria-hidden="true" className="shrink-0 text-texto-suave" />
      )}
    </>
  );
  const clase = "flex items-center gap-2 rounded-sm border border-borde bg-superficie px-3 py-2 shadow-sm";
  return v.servicio_id ? (
    <Link href={`/servicios/${v.servicio_id}`} className={`${clase} hover:border-sage-300 hover:bg-navy-50/40`}>{contenido}</Link>
  ) : (
    <div className={clase}>{contenido}</div>
  );
}

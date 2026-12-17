"use client";

import { useId, useRef, useState, useTransition } from "react";
import { ArrowLeft, CircleAlert, LoaderCircle, PenLine, ShieldCheck } from "lucide-react";
import {
  BOTON_PRIMARIO,
  BOTON_SECUNDARIO,
  CAMPO,
  ETIQUETA,
  MENSAJE_ERROR,
} from "@/app/componentes/estilos";
import {
  validarCedula,
  validarCorreo,
  validarFirma,
  validarNombreRecibe,
  validarTelefono,
} from "@/lib/validaciones";
import { finalizarVisitaLocal } from "@/lib/offline/acciones-locales";
import { LienzoFirma, type LienzoFirmaRef } from "./lienzo-firma";

type Datos = { nombre: string; cedula: string; correo: string; telefono: string };
type Errores = Partial<Record<keyof Datos | "pendientes", string>>;

const VALIDADORES: Record<keyof Datos, (v: string) => string | null> = {
  nombre: validarNombreRecibe,
  cedula: validarCedula,
  correo: validarCorreo,
  telefono: validarTelefono,
};

/** Cierre de la visita: Habeas Data → datos de quien recibe → firma. */
export function FlujoCierre({ visitaId }: { visitaId: number }) {
  const [paso, setPaso] = useState<"habeas" | "datos" | "firma">("habeas");
  const [pendientes, setPendientes] = useState<boolean | null>(null);
  const [datos, setDatos] = useState<Datos>({ nombre: "", cedula: "", correo: "", telefono: "" });
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [firmaVacia, setFirmaVacia] = useState(true);
  const [pendiente, iniciar] = useTransition();
  const firma = useRef<LienzoFirmaRef>(null);
  const id = useId();

  function validarDatos(): Errores {
    const nuevos: Errores = {};
    for (const campo of Object.keys(VALIDADORES) as (keyof Datos)[]) {
      const e = VALIDADORES[campo](datos[campo]);
      if (e) nuevos[campo] = e;
    }
    if (pendientes === null) {
      nuevos.pendientes = "Indica si se terminó todo o si quedaron pendientes que requieran otra visita.";
    }
    return nuevos;
  }

  if (paso === "habeas") {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 text-sm font-medium text-texto">
          <ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" className="text-sage-700" />
          Autorización para el tratamiento de datos personales
        </div>
        <div className="max-h-72 overflow-y-auto rounded-sm border border-borde bg-superficie-suave p-4 text-sm leading-relaxed text-texto">
          <p>
            En cumplimiento de la Ley Estatutaria 1581 de 2012 de Protección de Datos, como titular de los
            datos personales autorizo para que estos sean incorporados a una base de datos de
            responsabilidad de FIRPLAK S.A. para su tratamiento, el cual incluirá la recolección,
            almacenamiento, uso, circulación y destinación final, con la finalidad de realizar prestación
            del servicio técnico, gestión de cobros y pagos, verificación de datos, mantener contacto y
            envío de comunicaciones a través de los medios registrados, prospección de servicio,
            fidelización de clientes y publicidad propia.
          </p>
          <p className="mt-3">
            Es de carácter facultativo suministrar información que verse sobre datos sensibles, entendidos
            como aquellos que afectan la intimidad o generen algún tipo de discriminación, o sobre menores
            de edad.
          </p>
          <p className="mt-3">
            El titular de los datos puede ejercitar los derechos a conocer, corregir, actualizar, suprimir
            datos y/o revocar la autorización o queja por infracción, mediante escrito dirigido a FIRPLAK
            S.A. al correo electrónico protecciondatos@firplak.com indicando en el asunto el derecho que
            desea ejercitar, o mediante correo ordinario remitido a la Calle 29 # 41-15, Itagüí, Antioquia.
          </p>
        </div>
        <p className="text-sm text-texto-suave">Muéstrale este texto a quien recibe antes de pedir sus datos.</p>
        <button type="button" className={`${BOTON_PRIMARIO} w-full sm:w-auto sm:self-start`} onClick={() => setPaso("datos")}>
          Aceptar y continuar
        </button>
      </div>
    );
  }

  if (paso === "datos") {
    return (
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          const nuevos = validarDatos();
          setErrores(nuevos);
          if (Object.keys(nuevos).length === 0) setPaso("firma");
        }}
      >
        <fieldset className="flex flex-col gap-2" aria-describedby={errores.pendientes ? `${id}-pend` : undefined}>
          <legend className={`${ETIQUETA} mb-2`}>¿Quedan pendientes o se terminó todo?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { valor: false, texto: "Se terminó todo" },
              { valor: true, texto: "Quedaron pendientes" },
            ].map((o) => (
              <label
                key={o.texto}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-4 text-[0.9375rem] transition-colors duration-[120ms] ${
                  pendientes === o.valor ? "border-navy-700 bg-navy-50 font-medium text-texto-fuerte" : "border-borde-control text-texto hover:bg-navy-50/60"
                }`}
              >
                <input
                  type="radio"
                  name="pendientes"
                  checked={pendientes === o.valor}
                  onChange={() => {
                    setPendientes(o.valor);
                    setErrores((e) => ({ ...e, pendientes: undefined }));
                  }}
                  className="h-5 w-5 accent-navy-700"
                />
                {o.texto}
              </label>
            ))}
          </div>
          {errores.pendientes && (
            <p id={`${id}-pend`} className="text-sm font-medium text-danger">
              {errores.pendientes}
            </p>
          )}
        </fieldset>

        <Campo id={`${id}-nombre`} etiqueta="Nombre completo de quien recibe" error={errores.nombre}>
          {(props) => (
            <input
              {...props}
              autoComplete="name"
              value={datos.nombre}
              onChange={(e) => setDatos({ ...datos, nombre: e.target.value })}
            />
          )}
        </Campo>
        <Campo id={`${id}-cedula`} etiqueta="Cédula" error={errores.cedula}>
          {(props) => (
            <input
              {...props}
              inputMode="numeric"
              value={datos.cedula}
              onChange={(e) => setDatos({ ...datos, cedula: e.target.value })}
            />
          )}
        </Campo>
        <Campo id={`${id}-correo`} etiqueta="Correo electrónico" error={errores.correo}>
          {(props) => (
            <input
              {...props}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={datos.correo}
              onChange={(e) => setDatos({ ...datos, correo: e.target.value })}
            />
          )}
        </Campo>
        <Campo id={`${id}-telefono`} etiqueta="Teléfono de contacto" error={errores.telefono}>
          {(props) => (
            <input
              {...props}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={datos.telefono}
              onChange={(e) => setDatos({ ...datos, telefono: e.target.value })}
            />
          )}
        </Campo>

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button type="button" className={BOTON_SECUNDARIO} onClick={() => setPaso("habeas")}>
            <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            Volver
          </button>
          <button type="submit" className={BOTON_PRIMARIO}>
            <PenLine size={18} strokeWidth={1.75} aria-hidden="true" />
            Continuar a la firma
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-texto">
        Pide a <strong className="font-medium">{datos.nombre.trim()}</strong> que firme en el recuadro.
      </p>
      <LienzoFirma ref={firma} etiqueta={`Firma de ${datos.nombre.trim()}`} alCambiar={setFirmaVacia} />
      {error && (
        <p role="alert" className={MENSAJE_ERROR}>
          <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row">
        <button type="button" className={BOTON_SECUNDARIO} onClick={() => setPaso("datos")} disabled={pendiente}>
          <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          Volver a los datos
        </button>
        <button
          type="button"
          className={BOTON_PRIMARIO}
          disabled={pendiente || firmaVacia}
          onClick={() => {
            const base64 = firma.current?.exportar() ?? "";
            const problema = validarFirma(base64);
            if (problema) {
              setError(problema);
              return;
            }
            iniciar(async () => {
              setError(null);
              const r = await finalizarVisitaLocal({
                visitaId,
                entregaParcial: pendientes,
                ...datos,
                firmaBase64: base64,
              });
              if (!r.ok) setError(r.error);
            });
          }}
        >
          {pendiente && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {pendiente ? "Finalizando…" : "Guardar firma y finalizar"}
        </button>
      </div>
    </div>
  );
}

function Campo({
  id,
  etiqueta,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  children: (props: {
    id: string;
    className: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ETIQUETA}>
        {etiqueta}
      </label>
      {children({
        id,
        className: CAMPO,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

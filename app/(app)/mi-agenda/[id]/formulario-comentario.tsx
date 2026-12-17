"use client";

import { useId, useRef, useState, useTransition } from "react";
import {
  CircleAlert,
  FileText,
  Film,
  ImageIcon,
  LoaderCircle,
  Paperclip,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  AREA_TEXTO,
  BOTON_PRIMARIO,
  BOTON_SECUNDARIO,
  ETIQUETA,
  MENSAJE_ERROR,
} from "@/app/componentes/estilos";
import { MINIMO_COMENTARIO, validarComentario } from "@/lib/validaciones";
import {
  BUCKET_SERVICIOS,
  TAMANO_MAXIMO_ARCHIVO,
  rutaDocumento,
  tipoDocumento,
} from "@/lib/visitas";
import { guardarComentario, type TipoComentario } from "../acciones";

const TEXTOS: Record<TipoComentario, { titulo: string; ayuda: string; boton: string }> = {
  diagnostico_servicio: {
    titulo: "Diagnóstico",
    ayuda: "Describe el diagnóstico del servicio: qué encontraste y la causa.",
    boton: "Guardar diagnóstico",
  },
  trabajo_realizado_servicio: {
    titulo: "Trabajo realizado",
    ayuda: "Describe el trabajo que hiciste en esta visita.",
    boton: "Guardar trabajo realizado",
  },
};

/** Fotos reducidas a 1280 × 720 como máximo, igual que FlutterFlow. */
const ANCHO_MAXIMO = 1280;
const ALTO_MAXIMO = 720;

type Adjunto = { url: string; nombre: string };

function marcaMicros() {
  return Math.round((performance.timeOrigin + performance.now()) * 1000);
}

async function reducirImagen(archivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(1, ANCHO_MAXIMO / bitmap.width, ALTO_MAXIMO / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolver, rechazar) =>
    canvas.toBlob((b) => (b ? resolver(b) : rechazar(new Error("imagen"))), "image/jpeg", 0.85),
  );
}

export function FormularioComentario({
  visitaId,
  tipo,
  consecutivo,
  alGuardar,
}: {
  visitaId: number;
  tipo: TipoComentario;
  consecutivo: string | null;
  alGuardar?: (resultado: { calidad?: boolean }) => void;
}) {
  const textos = TEXTOS[tipo];
  const idCampo = useId();
  const [contenido, setContenido] = useState("");
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const fotos = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLInputElement>(null);
  const pdf = useRef<HTMLInputElement>(null);

  async function subir(archivos: FileList | null, clase: "imagen" | "video" | "pdf") {
    if (!archivos?.length || !consecutivo) return;
    setError(null);
    setSubiendo(true);
    const supabase = createClient();
    const nuevos: Adjunto[] = [];
    try {
      const lista = Array.from(archivos);
      for (const [i, archivo] of lista.entries()) {
        const cuerpo = clase === "imagen" ? await reducirImagen(archivo) : archivo;
        if (cuerpo.size > TAMANO_MAXIMO_ARCHIVO) {
          throw new Error(`"${archivo.name}" pesa más de 50 MB. Graba un video más corto (unos 30 segundos).`);
        }
        const nombre = clase === "imagen" ? archivo.name.replace(/\.[^.]+$/, "") + ".jpg" : archivo.name;
        const ruta = rutaDocumento(consecutivo, nombre, {
          esVideo: clase === "video",
          indice: lista.length > 1 ? i : undefined,
          marcaMicros: marcaMicros(),
        });
        const { error: errorSubida } = await supabase.storage
          .from(BUCKET_SERVICIOS)
          .upload(ruta, cuerpo, {
            contentType: clase === "imagen" ? "image/jpeg" : archivo.type || undefined,
            upsert: false,
          });
        if (errorSubida) throw new Error(`No se pudo subir "${archivo.name}". Revisa tu conexión.`);
        const { data } = supabase.storage.from(BUCKET_SERVICIOS).getPublicUrl(ruta);
        nuevos.push({ url: data.publicUrl, nombre: archivo.name });
      }
    } catch (e) {
      setError(e instanceof Error && e.message !== "imagen" ? e.message : "No se pudo leer el archivo.");
    } finally {
      // Los que alcanzaron a subir quedan en la lista.
      if (nuevos.length) setAdjuntos((previos) => [...previos, ...nuevos]);
      setSubiendo(false);
    }
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const problema = validarComentario(contenido);
    setErrorCampo(problema);
    if (problema) return;
    iniciar(async () => {
      setError(null);
      const r = await guardarComentario({
        visitaId,
        tipo,
        contenido,
        documentos: adjuntos.map((a) => a.url),
      });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      alGuardar?.({ calidad: r.calidad });
    });
  }

  const ocupado = subiendo || pendiente;
  const caracteres = contenido.trim().length;

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor={idCampo} className={ETIQUETA}>
          {textos.titulo}
        </label>
        <p id={`${idCampo}-ayuda`} className="text-sm text-texto-suave">
          {textos.ayuda}
        </p>
        <textarea
          id={idCampo}
          value={contenido}
          onChange={(e) => {
            setContenido(e.target.value);
            if (errorCampo) setErrorCampo(validarComentario(e.target.value));
          }}
          rows={6}
          aria-invalid={errorCampo ? true : undefined}
          aria-describedby={`${idCampo}-ayuda ${idCampo}-conteo${errorCampo ? ` ${idCampo}-error` : ""}`}
          className={AREA_TEXTO}
          disabled={pendiente}
        />
        <p
          id={`${idCampo}-conteo`}
          className={`text-xs tabular-nums ${caracteres >= MINIMO_COMENTARIO ? "text-success" : "text-texto-suave"}`}
        >
          {caracteres} de {MINIMO_COMENTARIO} caracteres mínimos
        </p>
        {errorCampo && (
          <p id={`${idCampo}-error`} className="text-sm font-medium text-danger">
            {errorCampo}
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={ETIQUETA}>Archivos (opcional)</legend>
        {!consecutivo ? (
          <p className="text-sm text-texto-suave">Este servicio no tiene consecutivo; no se pueden adjuntar archivos.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <BotonArchivo Icono={ImageIcon} texto="Fotos" onClick={() => fotos.current?.click()} deshabilitado={ocupado} />
            <BotonArchivo Icono={Film} texto="Video" onClick={() => video.current?.click()} deshabilitado={ocupado} />
            <BotonArchivo Icono={FileText} texto="PDF" onClick={() => pdf.current?.click()} deshabilitado={ocupado} />
          </div>
        )}
        <input ref={fotos} type="file" accept="image/*" multiple hidden onChange={(e) => { void subir(e.target.files, "imagen"); e.target.value = ""; }} />
        <input ref={video} type="file" accept="video/*" hidden onChange={(e) => { void subir(e.target.files, "video"); e.target.value = ""; }} />
        <input ref={pdf} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { void subir(e.target.files, "pdf"); e.target.value = ""; }} />
        <p className="text-xs text-texto-suave">Los videos pueden pesar hasta 50 MB. Prefiere videos cortos, de unos 30 segundos.</p>

        {subiendo && (
          <p aria-live="polite" className="flex items-center gap-2 text-sm text-texto">
            <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
            Subiendo archivos…
          </p>
        )}
        {adjuntos.length > 0 && (
          <ul className="flex flex-col gap-2">
            {adjuntos.map((a) => {
              const t = tipoDocumento(a.url);
              const Icono = t === "imagen" ? ImageIcon : t === "video" ? Film : t === "pdf" ? FileText : Paperclip;
              return (
                <li key={a.url} className="flex items-center gap-2 rounded-sm border border-borde bg-superficie-suave pl-3">
                  <Icono size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-700" />
                  <span className="min-w-0 flex-1 truncate text-sm text-texto">{a.nombre}</span>
                  <button
                    type="button"
                    onClick={() => setAdjuntos((l) => l.filter((x) => x.url !== a.url))}
                    className="flex h-11 w-11 items-center justify-center rounded-sm text-texto-suave hover:text-danger"
                    aria-label={`Quitar ${a.nombre}`}
                    disabled={pendiente}
                  >
                    <X size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      {error && (
        <p role="alert" className={MENSAJE_ERROR}>
          <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <button type="submit" className={`${BOTON_PRIMARIO} w-full sm:w-auto sm:self-start`} disabled={ocupado}>
        {pendiente && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        {pendiente ? "Guardando…" : textos.boton}
      </button>
    </form>
  );
}

function BotonArchivo({
  Icono,
  texto,
  onClick,
  deshabilitado,
}: {
  Icono: typeof ImageIcon;
  texto: string;
  onClick: () => void;
  deshabilitado: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={deshabilitado} className={`${BOTON_SECUNDARIO} px-2`}>
      <Icono size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-sage-700" />
      {texto}
    </button>
  );
}

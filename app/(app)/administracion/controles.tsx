"use client";

import { describirFalloSubida } from "@/lib/errores-subida";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Camera, KeyRound, LoaderCircle } from "lucide-react";
import { BOTON_PRIMARIO, CAMPO, ETIQUETA, MENSAJE_ERROR, MENSAJE_EXITO } from "@/app/componentes/estilos";
import { BUCKET_PUBLICO, type NuevaCuenta } from "@/lib/administracion";
import { ROLES } from "@/lib/permisos";
import { createClient } from "@/lib/supabase/client";
import { marcaMicros, reducirImagen } from "../componentes/subida";
import { actualizarFoto, crearCuenta, enviarRestablecimiento, type Resultado } from "./acciones";

function Aviso({ r }: { r: Resultado | null }) {
  if (!r) return null;
  return r.ok ? <p role="status" className={MENSAJE_EXITO}>{r.mensaje}</p> : <p role="alert" className={MENSAJE_ERROR}>{r.error}</p>;
}

export function AccionesUsuario({ usuarioId, nombre, foto }: { usuarioId: number; nombre: string; foto: string | null }) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          disabled={pendiente}
          className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-navy-50 text-navy-700"
          aria-label={`Cambiar la foto de ${nombre}`}
        >
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} alt="" className="h-full w-full object-cover" />
          ) : (
            <Camera size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
          {pendiente && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/70">
              <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
            </span>
          )}
        </button>
        <button
          type="button"
          disabled={pendiente}
          onClick={() => {
            if (window.confirm(`¿Enviar a ${nombre} el correo para restablecer su contraseña?`))
              iniciar(async () => setResultado(await enviarRestablecimiento(usuarioId)));
          }}
          className="flex h-11 w-11 items-center justify-center rounded-sm text-navy-700 hover:bg-navy-50"
          aria-label={`Enviar a ${nombre} el correo para restablecer la contraseña`}
        >
          <KeyRound size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = "";
          if (!archivo) return;
          iniciar(async () => {
            try {
              const supabase = createClient();
              const ruta = `fotos/usuarios/${usuarioId}-${marcaMicros()}.jpg`;
              const { error } = await supabase.storage
                .from(BUCKET_PUBLICO)
                .upload(ruta, await reducirImagen(archivo), { contentType: "image/jpeg", upsert: false });
              if (error) {
                setResultado({ ok: false, error: describirFalloSubida(archivo.name, error).error });
                return;
              }
              const r = await actualizarFoto(usuarioId, supabase.storage.from(BUCKET_PUBLICO).getPublicUrl(ruta).data.publicUrl);
              setResultado(r);
              if (r.ok) router.refresh();
            } catch {
              setResultado({ ok: false, error: "No se pudo leer la imagen." });
            }
          });
        }}
      />
      <Aviso r={resultado} />
    </div>
  );
}

const VACIA: NuevaCuenta = { correo: "", nombres: "", apellidos: "", clave: "", confirmar: "", rol: "" };
const CAMPOS: { id: keyof NuevaCuenta; texto: string; tipo: string; auto: string }[] = [
  { id: "correo", texto: "Correo", tipo: "email", auto: "off" },
  { id: "nombres", texto: "Nombres", tipo: "text", auto: "off" },
  { id: "apellidos", texto: "Apellidos", tipo: "text", auto: "off" },
  { id: "clave", texto: "Contraseña", tipo: "password", auto: "new-password" },
  { id: "confirmar", texto: "Confirmar contraseña", tipo: "password", auto: "new-password" },
];

export function CrearCuenta() {
  const [datos, setDatos] = useState<NuevaCuenta>(VACIA);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [pendiente, iniciar] = useTransition();
  const errores = resultado && !resultado.ok ? (resultado.campos ?? {}) : {};
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await crearCuenta(datos);
          setResultado(r);
          if (r.ok) setDatos(VACIA);
        });
      }}
    >
      {CAMPOS.map((c) => (
        <div key={c.id} className="flex flex-col gap-2">
          <label htmlFor={`n-${c.id}`} className={ETIQUETA}>{c.texto}</label>
          <input
            id={`n-${c.id}`}
            type={c.tipo}
            autoComplete={c.auto}
            value={datos[c.id]}
            onChange={(e) => setDatos({ ...datos, [c.id]: e.target.value })}
            aria-invalid={errores[c.id] ? true : undefined}
            className={CAMPO}
            disabled={pendiente}
          />
          {errores[c.id] && <p className="text-sm text-danger">{errores[c.id]}</p>}
        </div>
      ))}
      <div className="flex flex-col gap-2">
        <label htmlFor="n-rol" className={ETIQUETA}>Rol</label>
        <select id="n-rol" value={datos.rol} onChange={(e) => setDatos({ ...datos, rol: e.target.value })} className={CAMPO} disabled={pendiente}>
          <option value="">Elige el rol</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>{r.replace(/_/g, " ")}</option>
          ))}
        </select>
        {errores.rol && <p className="text-sm text-danger">{errores.rol}</p>}
      </div>
      <Aviso r={resultado} />
      <button type="submit" className={`${BOTON_PRIMARIO} self-start`} disabled={pendiente}>
        {pendiente && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        Crear cuenta
      </button>
    </form>
  );
}

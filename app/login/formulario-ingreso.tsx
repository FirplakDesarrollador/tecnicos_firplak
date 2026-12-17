"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { mensajeErrorIngreso } from "@/lib/errores-ingreso";

const CAMPO =
  "h-13 w-full rounded-xl border border-veta bg-superficie px-4 text-base text-tinta outline-none transition-[border-color,box-shadow] placeholder:text-tinta-suave/70 focus:border-agua focus:ring-3 focus:ring-agua/20 disabled:opacity-60";

export function FormularioIngreso({ siguiente }: { siguiente: string }) {
  const router = useRouter();
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verContrasena, setVerContrasena] = useState(false);

  async function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const correo = String(datos.get("correo") ?? "").trim();
    const contrasena = String(datos.get("contrasena") ?? "");

    if (!correo || !contrasena) {
      setError("Escriba su correo y su contraseña.");
      return;
    }

    setCargando(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: errorIngreso } = await supabase.auth.signInWithPassword({
        email: correo,
        password: contrasena,
      });

      if (errorIngreso) {
        setError(mensajeErrorIngreso(errorIngreso));
        setCargando(false);
        return;
      }

      router.replace(siguiente);
      router.refresh();
    } catch {
      setError(
        "No pudimos conectarnos. Revise su conexión a internet e intente de nuevo.",
      );
      setCargando(false);
    }
  }

  return (
    <form onSubmit={alEnviar} className="mt-7 flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="correo" className="text-sm font-semibold text-tinta">
          Correo
        </label>
        <input
          id="correo"
          name="correo"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="nombre@firplak.com"
          required
          disabled={cargando}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "error-ingreso" : undefined}
          className={CAMPO}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="contrasena" className="text-sm font-semibold text-tinta">
          Contraseña
        </label>
        <div className="relative">
          <input
            id="contrasena"
            name="contrasena"
            type={verContrasena ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            required
            disabled={cargando}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "error-ingreso" : undefined}
            className={`${CAMPO} pr-14`}
          />
          <button
            type="button"
            onClick={() => setVerContrasena((valor) => !valor)}
            aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={verContrasena}
            aria-controls="contrasena"
            className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-tinta-suave transition-colors hover:text-tinta focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-agua"
          >
            {verContrasena ? <IconoOjoTachado /> : <IconoOjo />}
          </button>
        </div>
      </div>

      {error ? (
        <p
          id="error-ingreso"
          role="alert"
          className="rounded-xl border border-error-borde bg-error-fondo px-4 py-3 text-sm leading-6 text-error-tinta"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={cargando}
        aria-busy={cargando}
        className="mt-1 flex h-13 items-center justify-center gap-3 rounded-xl bg-agua px-6 text-base font-semibold text-sobre-agua transition-colors hover:bg-agua-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-agua disabled:cursor-wait disabled:opacity-80"
      >
        {cargando ? (
          <>
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
            />
            Ingresando…
          </>
        ) : (
          "Iniciar sesión"
        )}
      </button>
    </form>
  );
}

function IconoOjo() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconoOjoTachado() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.6 3.5" />
      <path d="M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m3 3 18 18" />
    </svg>
  );
}

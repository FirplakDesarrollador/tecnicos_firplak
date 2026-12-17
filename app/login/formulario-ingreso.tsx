"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { mensajeErrorIngreso } from "@/lib/errores-ingreso";

// Campo del manual (7.4): fondo blanco, borde sage de 1 px (3:1), radio de 8 px.
const CAMPO =
  "h-12 w-full rounded-sm border border-borde-control bg-superficie px-4 text-base text-texto transition-colors duration-[120ms] placeholder:text-texto-suave/80 hover:border-sage-700 focus:border-navy-700 disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-danger";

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
      setError("Escribe tu correo y tu contraseña.");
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
        "No pudimos conectarnos. Revisa tu conexión a internet e intenta de nuevo.",
      );
      setCargando(false);
    }
  }

  const describe = error ? "error-ingreso" : undefined;

  return (
    <form onSubmit={alEnviar} className="mt-8 flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="correo" className="text-sm font-medium text-texto">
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
          aria-describedby={describe}
          className={CAMPO}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="contrasena" className="text-sm font-medium text-texto">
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
            aria-describedby={describe}
            className={`${CAMPO} pr-14`}
          />
          <button
            type="button"
            onClick={() => setVerContrasena((valor) => !valor)}
            aria-label={verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={verContrasena}
            aria-controls="contrasena"
            disabled={cargando}
            className="absolute top-1/2 right-0.5 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-sm text-sage-700 transition-colors duration-[120ms] hover:bg-navy-50 hover:text-texto disabled:cursor-not-allowed disabled:opacity-45"
          >
            {verContrasena ? (
              <EyeOff size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={20} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {error ? (
        <p
          id="error-ingreso"
          role="alert"
          className="flex items-start gap-3 rounded-sm border border-danger/25 bg-danger/10 px-4 py-3 text-sm leading-relaxed font-medium text-danger"
        >
          <CircleAlert
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{error}</span>
        </p>
      ) : null}

      <button
        type="submit"
        disabled={cargando}
        aria-busy={cargando}
        className="flex h-12 w-full items-center justify-center gap-2.5 rounded-sm bg-navy-700 px-4 text-[0.9375rem] font-medium text-white transition-colors duration-[120ms] hover:bg-navy-900 disabled:cursor-progress disabled:opacity-80"
      >
        {cargando ? (
          <>
            <LoaderCircle
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="animate-spin"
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

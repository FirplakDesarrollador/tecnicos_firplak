"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Eraser } from "lucide-react";

export type LienzoFirmaRef = {
  /** PNG en base64 sin el prefijo `data:` (como lo guarda FlutterFlow), o null si está vacío. */
  exportar: () => string | null;
  borrar: () => void;
};

/** Lienzo para firmar con el dedo, el lápiz o el mouse. */
export const LienzoFirma = forwardRef<LienzoFirmaRef, { etiqueta: string; alCambiar?: (vacio: boolean) => void }>(
  function LienzoFirma({ etiqueta, alCambiar }, ref) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const dibujando = useRef(false);
    const [vacio, setVacio] = useState(true);

    function contexto() {
      return canvas.current?.getContext("2d") ?? null;
    }

    function ajustarTamano() {
      const c = canvas.current;
      if (!c) return;
      const escala = Math.min(window.devicePixelRatio || 1, 2);
      const { width, height } = c.getBoundingClientRect();
      c.width = Math.round(width * escala);
      c.height = Math.round(height * escala);
      const ctx = c.getContext("2d")!;
      ctx.scale(escala, escala);
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1f2b37";
      setVacio(true);
      alCambiar?.(true);
    }

    useEffect(() => {
      ajustarTamano();
      // Al girar el teléfono el lienzo cambia de tamaño y se limpia.
      window.addEventListener("resize", ajustarTamano);
      return () => window.removeEventListener("resize", ajustarTamano);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function punto(e: React.PointerEvent<HTMLCanvasElement>) {
      const r = e.currentTarget.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    useImperativeHandle(ref, () => ({
      exportar: () => (vacio || !canvas.current ? null : canvas.current.toDataURL("image/png").split(",")[1]),
      borrar: () => ajustarTamano(),
    }));

    return (
      <div className="flex flex-col gap-2">
        <div className="relative">
          <canvas
            ref={canvas}
            role="img"
            aria-label={etiqueta}
            className="block h-56 w-full touch-none rounded-sm border border-borde-control bg-white sm:h-64"
            onPointerDown={(e) => {
              const ctx = contexto();
              if (!ctx) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              dibujando.current = true;
              const { x, y } = punto(e);
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x + 0.1, y + 0.1);
              ctx.stroke();
              if (vacio) {
                setVacio(false);
                alCambiar?.(false);
              }
            }}
            onPointerMove={(e) => {
              if (!dibujando.current) return;
              const ctx = contexto();
              if (!ctx) return;
              const { x, y } = punto(e);
              ctx.lineTo(x, y);
              ctx.stroke();
            }}
            onPointerUp={() => (dibujando.current = false)}
            onPointerCancel={() => (dibujando.current = false)}
          />
          {vacio && (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-6 mx-6 border-t border-sage-300 pt-2 text-center text-sm text-texto-suave"
            >
              Firma aquí
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={ajustarTamano}
          className="inline-flex h-11 items-center gap-2 self-start rounded-sm px-3 text-sm font-medium text-texto hover:bg-navy-50"
        >
          <Eraser size={18} strokeWidth={1.75} aria-hidden="true" />
          Borrar firma
        </button>
      </div>
    );
  },
);

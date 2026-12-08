"use client";
import { useEffect, useState } from "react";

type Estado = {
  prendida: boolean;
  hace: number | null;
  fila: number;
  aMano: number;
  automaticos: number;
  cortando: { nombre: string; pct: number; paso: string } | null;
};

// Panel chiquito arriba: ¿la cortadora está prendida? ¿cuántos clips hay en la fila?
export function EstadoCortadora() {
  const [e, setE] = useState<Estado | null>(null);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    let vivo = true;
    let t: number | undefined;
    const cargar = async () => {
      if (!document.hidden) {
        try {
          const r = await fetch("/api/estado", { cache: "no-store" });
          if (r.ok && vivo) setE(await r.json());
        } catch {
          /* se reintenta en la próxima vuelta */
        }
      }
      if (vivo) t = window.setTimeout(cargar, 15000);
    };
    cargar();
    const alVolver = () => {
      if (!document.hidden) {
        window.clearTimeout(t);
        cargar();
      }
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  if (!e) return null;
  const punto = e.prendida ? "#22c55e" : "#ef4444";
  return (
    <button
      type="button"
      onClick={() => setAbierto((x) => !x)}
      className="mb-3 w-full rounded-xl px-3 py-2 text-left text-sm"
      style={{ background: "var(--card2)", border: "1px solid var(--line)", color: "var(--text)" }}
    >
      <div className="flex items-center gap-2">
        <span style={{ width: 10, height: 10, borderRadius: 99, background: punto, display: "inline-block", flexShrink: 0 }} />
        <span className="font-semibold">{e.prendida ? "Cortadora prendida" : "Cortadora apagada"}</span>
        <span className="ml-auto muted">
          {e.cortando ? `Cortando ${e.cortando.pct}%` : "Libre"} · En la fila: {e.fila}
        </span>
      </div>
      {abierto && (
        <div className="mt-2 space-y-1 muted">
          {!e.prendida && <div>Se vuelve a prender sola en unos minutos. Tus pedidos se quedan guardados en la fila.</div>}
          {e.cortando && (
            <div>
              Ahora: {e.cortando.nombre} — {e.cortando.paso}
            </div>
          )}
          <div>
            Pedidos a mano: {e.aMano} (van primero) · Automáticos: {e.automaticos}
          </div>
          {e.hace !== null && <div>Última señal: hace {e.hace < 60 ? `${e.hace} s` : `${Math.round(e.hace / 60)} min`}</div>}
        </div>
      )}
    </button>
  );
}

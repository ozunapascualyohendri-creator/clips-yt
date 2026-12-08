"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Control = { accion: "prender" | "refrescar"; estado: string; msg: string; hace: number } | null;
type Estado = {
  prendida: boolean;
  hace: number | null;
  fila: number;
  aMano: number;
  automaticos: number;
  cortando: { nombre: string; pct: number; paso: string } | null;
  pegado?: boolean;
  control?: Control;
};

const btn = (fuerte = false): React.CSSProperties => ({
  background: fuerte ? "#22c55e" : "var(--card)",
  color: fuerte ? "#04130a" : "var(--text)",
  border: `1px solid ${fuerte ? "#22c55e" : "var(--line)"}`,
});

const trabajando = (x: Estado | null) => !!x?.control && (x.control.estado === "esperando" || x.control.estado === "haciendo");

// Panel arriba: ¿la cortadora está prendida? ¿cuántos clips hay en la fila? + botones Prender / Refrescar
export function EstadoCortadora() {
  const [e, setE] = useState<Estado | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState<"" | "prender" | "refrescar">("");
  const [aviso, setAviso] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const cargarRef = useRef<() => void>(() => {});

  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      window.clearTimeout(timer.current);
      let sig: Estado | null = null;
      if (!document.hidden) {
        try {
          const r = await fetch("/api/estado", { cache: "no-store" });
          if (r.ok && vivo) {
            sig = await r.json();
            setE(sig);
          }
        } catch {
          /* se reintenta en la próxima vuelta */
        }
      }
      // Mientras se prende o se refresca, se mira cada 4 s; si no, cada 15 s
      if (vivo) timer.current = window.setTimeout(cargar, trabajando(sig) ? 4000 : 15000);
    };
    cargarRef.current = cargar;
    cargar();
    const alVolver = () => {
      if (!document.hidden) cargar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      window.clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, []);

  const pedir = useCallback(async (accion: "prender" | "refrescar") => {
    setEnviando(accion);
    setAviso("");
    setConfirmar(false);
    try {
      const r = await fetch("/api/cortadora", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accion }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo mandar el pedido");
    } catch (err) {
      setAviso((err as Error).message + ". Revisa tu internet y prueba otra vez.");
    } finally {
      setEnviando("");
      cargarRef.current();
    }
  }, []);

  if (!e) return null;
  const ctl = e.control || null;
  const ocupado = !!enviando || trabajando(e);
  const accionActual = enviando || ctl?.accion;
  const reciente = !!ctl && ctl.hace < 180 && (ctl.estado === "hecho" || ctl.estado === "fallo");
  const punto = ocupado ? "#f59e0b" : e.prendida ? "#22c55e" : "#ef4444";
  const titulo = ocupado
    ? accionActual === "refrescar"
      ? "Refrescando la cortadora…"
      : "Prendiendo la cortadora…"
    : e.prendida
      ? "Cortadora prendida"
      : "Cortadora apagada";
  const esperaMucho = ocupado && ctl?.estado === "esperando" && ctl.hace > 45;

  return (
    <div
      className="mb-3 w-full rounded-xl px-3 py-2 text-left text-sm"
      style={{ background: "var(--card2)", border: "1px solid var(--line)", color: "var(--text)" }}
    >
      <button type="button" onClick={() => setAbierto((x) => !x)} className="flex w-full items-center gap-2 text-left">
        <span style={{ width: 10, height: 10, borderRadius: 99, background: punto, display: "inline-block", flexShrink: 0 }} />
        <span className="font-semibold">{titulo}</span>
        <span className="ml-auto muted">
          {e.cortando ? `Cortando ${e.cortando.pct}%` : "Libre"} · En la fila: {e.fila}
        </span>
      </button>

      {!e.prendida && !ocupado && (
        <button type="button" onClick={() => pedir("prender")} className="mt-2 w-full rounded-lg px-3 py-2 text-sm font-bold" style={btn(true)}>
          ⚡ Prender la cortadora
        </button>
      )}

      {ocupado && (
        <div className="mt-2 muted">
          {ctl?.estado === "haciendo" ? "La computadora ya recibió el pedido, dale unos segundos…" : "Pedido enviado, esperando a la computadora…"}
          {esperaMucho && (
            <div className="mt-1">
              La computadora de Muse no ha contestado todavía (puede estar reiniciándose). El pedido queda guardado y se hace solo apenas
              vuelva; además se prende sola cada pocos minutos.
            </div>
          )}
        </div>
      )}

      {reciente && !ocupado && (
        <div className="mt-2" style={{ color: ctl!.estado === "hecho" ? "#22c55e" : "#ef4444" }}>
          {ctl!.estado === "hecho" ? "✅ " : "⚠️ "}
          {ctl!.msg || (ctl!.estado === "hecho" ? "Listo" : "No se pudo")}
        </div>
      )}
      {aviso && (
        <div className="mt-2" style={{ color: "#ef4444" }}>
          {aviso}
        </div>
      )}

      {abierto && (
        <div className="mt-2 space-y-1 muted">
          {!e.prendida && !ocupado && <div>Tus pedidos se quedan guardados en la fila. Si no la prendes, se prende sola en unos minutos.</div>}
          {e.cortando && (
            <div>
              Ahora: {e.cortando.nombre} — {e.cortando.paso}
            </div>
          )}
          {e.pegado && <div>Un clip se quedó trabado: vuelve a la fila solo en unos minutos (o toca Refrescar).</div>}
          <div>
            Pedidos a mano: {e.aMano} (van primero) · Automáticos: {e.automaticos}
          </div>
          {e.hace !== null && <div>Última señal: hace {e.hace < 60 ? `${e.hace} s` : `${Math.round(e.hace / 60)} min`}</div>}

          {!ocupado &&
            (confirmar ? (
              <div className="mt-2 rounded-lg p-2" style={{ background: "var(--card)", border: "1px solid var(--line)", color: "var(--text)" }}>
                <div className="mb-2">¿Refrescar la cortadora? Se reinicia y limpia archivos viejos. Si estaba cortando un clip, sigue donde iba.</div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setConfirmar(false)} className="flex-1 rounded-lg px-3 py-2 font-semibold" style={btn()}>
                    No
                  </button>
                  <button type="button" onClick={() => pedir("refrescar")} className="flex-1 rounded-lg px-3 py-2 font-bold" style={btn(true)}>
                    Sí, refrescar
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmar(true)} className="mt-2 w-full rounded-lg px-3 py-2 text-sm font-semibold" style={btn()}>
                🔄 Refrescar cortadora (si está lenta o trabada)
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

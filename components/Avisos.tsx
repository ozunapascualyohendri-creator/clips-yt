"use client";
import { useEffect, useState } from "react";

// 🔔 v36: aviso al teléfono cuando el MP4 está listo (Web Push gratis, con llaves propias; sin servicios de pago).
// La llave pública VAPID va aquí; la privada vive solo en la computadora de Muse (la cortadora manda el aviso).
const VAPID_PUBLICA = "BF8SVtJObdWPgcyiWFLcCWyvHiAK9-urpZR7638Vi80Hv8mN823g7AQA1AjBXn1VbMvhdvIeWVDLakxCogaFqKg";

function llave(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

type Estado = "cargando" | "no-soporta" | "iphone-safari" | "apagados" | "activos" | "bloqueados";

export function Avisos() {
  const [st, setSt] = useState<Estado>("cargando");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const instalada =
        window.matchMedia?.("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      const soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!soporta) return setSt(ios && !instalada ? "iphone-safari" : "no-soporta");
      if (Notification.permission === "denied") return setSt("bloqueados");
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        setSt(sub ? "activos" : "apagados");
      } catch {
        setSt("apagados");
      }
    })();
  }, []);

  const activar = async () => {
    setBusy(true);
    setMsg("");
    try {
      const p = await Notification.requestPermission();
      if (p !== "granted") {
        setSt(p === "denied" ? "bloqueados" : "apagados");
        setMsg("No diste permiso. Puedes intentarlo otra vez.");
        return;
      }
      await navigator.serviceWorker.register("/sw.js");
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: llave(VAPID_PUBLICA) }));
      const r = await fetch("/api/push", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sub: sub.toJSON() }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "No se pudo guardar");
      setSt("activos");
      setMsg("✔ Listo. Te llega un aviso cada vez que un MP4 sale.");
    } catch (e) {
      setMsg("No se pudo activar: " + (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const apagar = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sub: sub.toJSON(), borrar: true }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setSt("apagados");
      setMsg("Avisos apagados en este teléfono.");
    } finally {
      setBusy(false);
    }
  };

  if (st === "cargando") return null;
  return (
    <div className="mb-3 rounded-xl p-2 text-xs" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">🔔 Aviso al teléfono cuando el MP4 esté listo</span>
        {st === "apagados" && (
          <button className="btn-brand shrink-0 px-2 py-1.5 text-[11px]" onClick={activar} disabled={busy}>
            {busy ? "Activando…" : "🔔 Activar avisos"}
          </button>
        )}
        {st === "activos" && (
          <button className="btn shrink-0 px-2 py-1.5 text-[11px]" onClick={apagar} disabled={busy}>
            ✔ Activos · Apagar
          </button>
        )}
      </div>
      <p className="muted mt-1 text-[10px]">
        {st === "iphone-safari"
          ? "En iPhone los avisos solo funcionan desde la app instalada: en Safari toca Compartir → «Agregar a pantalla de inicio», ábrela desde ese ícono y toca aquí otra vez (iOS 16.4 o más nuevo)."
          : st === "no-soporta"
            ? "Este navegador no acepta avisos. Igual, con la página abierta suena y vibra cuando el MP4 sale."
            : st === "bloqueados"
              ? "Los avisos están bloqueados. En iPhone: Ajustes → Notificaciones → Clips YT → Permitir. Después vuelve a abrir la app."
              : "Gratis. En iPhone solo funciona desde la app instalada en la pantalla de inicio. Con la página abierta también suena y vibra."}
      </p>
      {msg && <p className="mt-1 text-[11px] text-green-500">{msg}</p>}
    </div>
  );
}

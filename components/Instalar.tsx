"use client";
import { useEffect, useState } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function Instalar() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [instalada, setInstalada] = useState(false);
  const [open, setOpen] = useState(false);
  const [so, setSo] = useState<"ios" | "android" | "otro">("otro");
  const [iosNoSafari, setIosNoSafari] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setSo(ios ? "ios" : /Android/i.test(ua) ? "android" : "otro");
    setIosNoSafari(ios && /CriOS|FxiOS|EdgiOS|FBAN|FBAV|Instagram|Line\//i.test(ua));
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalada(standalone);
    const onBIP = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIPEvent);
    };
    const onInstalled = () => {
      setInstalada(true);
      setEvt(null);
    };
    window.addEventListener("beforeinstallprompt", onBIP);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBIP);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (instalada) return null;

  const tocar = async () => {
    if (evt) {
      await evt.prompt();
      const r = await evt.userChoice.catch(() => null);
      if (r?.outcome === "accepted") setInstalada(true);
      setEvt(null);
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <button className="btn text-xs" onClick={tocar}>
        📲 Instalar
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 text-base font-extrabold">📲 Instala Clips YT gratis</p>
            <p className="muted mb-3 text-xs">Queda en tu pantalla de inicio como una app, a pantalla completa. No ocupa casi espacio y se actualiza sola.</p>
            {so === "ios" && (
              <>
                {iosNoSafari && (
                  <p className="mb-2 rounded-lg bg-yellow-500/15 p-2 text-xs text-yellow-300">
                    Primero abre esta página en <b>Safari</b> (copia el link y pégalo en Safari).
                  </p>
                )}
                <ol className="grid list-decimal gap-1.5 pl-5 text-sm">
                  <li>Toca el botón <b>Compartir</b> (el cuadrito con la flecha ↑) abajo en Safari.</li>
                  <li>Baja y toca <b>“Agregar a pantalla de inicio”</b>.</li>
                  <li>Toca <b>Agregar</b>. ¡Listo! Te sale el ícono de Clips YT.</li>
                </ol>
              </>
            )}
            {so === "android" && (
              <ol className="grid list-decimal gap-1.5 pl-5 text-sm">
                <li>Abre esta página en <b>Chrome</b>.</li>
                <li>Toca los <b>tres puntitos ⋮</b> arriba a la derecha.</li>
                <li>Toca <b>“Instalar app”</b> o <b>“Agregar a pantalla principal”</b> y confirma.</li>
              </ol>
            )}
            {so === "otro" && (
              <p className="text-sm">
                En computadora usa Chrome o Edge: toca el ícono de instalar en la barra de direcciones. En el teléfono abre esta página y toca otra vez <b>📲 Instalar</b>.
              </p>
            )}
            <button className="muted mt-3 w-full text-xs underline" onClick={() => setOpen(false)}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </>
  );
}

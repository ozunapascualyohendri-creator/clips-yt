"use client";
import { useState } from "react";

const URL_WEB = "https://clips-yt.vercel.app/";
const TEXTO =
  "🔥 Mira esta web gratis para cortar clips de YouTube: clips automáticos, subtítulos virales que siguen la voz, formato 9:16 y descarga en MP4. Pruébala 👇";

export function Invitar() {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const link = `${URL_WEB}?ref=invitacion`;

  const compartir = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Clips YT", text: TEXTO, url: link });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    setOpen(true);
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`${TEXTO}\n${link}`);
      setMsg("✔ Invitación copiada. Pégala donde quieras.");
    } catch {
      window.prompt("Copia la invitación:", `${TEXTO}\n${link}`);
    }
  };
  const enc = encodeURIComponent(`${TEXTO}\n${link}`);

  return (
    <>
      <button className="btn text-xs" onClick={compartir}>
        👥 Invitar
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 text-base font-extrabold">👥 Invita a tus amigos</p>
            <p className="muted mb-3 text-xs">La web es gratis. Pueden usarla sin cuenta, o entrar con su correo para guardar sus clips.</p>
            <div className="grid gap-2">
              <a className="btn-brand py-2 text-center text-sm" href={`https://wa.me/?text=${enc}`} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
              <a className="btn py-2 text-center text-sm" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer">
                Facebook
              </a>
              <a className="btn py-2 text-center text-sm" href={`sms:&body=${enc}`}>
                Mensaje de texto
              </a>
              <button className="btn py-2 text-sm" onClick={copiar}>
                📋 Copiar invitación
              </button>
            </div>
            {msg && <p className="mt-2 text-xs text-green-500">{msg}</p>}
            <button className="muted mt-3 w-full text-xs underline" onClick={() => setOpen(false)}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </>
  );
}

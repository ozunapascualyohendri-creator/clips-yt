"use client";
import { useEffect, useRef, useState } from "react";

// 🖼️ Generador de miniaturas llamativas, todo en el teléfono (gratis, sin servidor).
// Toma un cuadro del MP4 ya cortado, le pone texto grande estilo viral y lo guarda como imagen.

type Estilo = "fuego" | "rojo" | "neon" | "clasico";
const ESTILOS: [Estilo, string][] = [
  ["fuego", "🔥 Fuego"],
  ["rojo", "🟥 Caja roja"],
  ["neon", "💜 Neón"],
  ["clasico", "⚡ Clásico"],
];

let fuenteLista: Promise<void> | null = null;
function cargarFuente() {
  if (!fuenteLista) {
    fuenteLista = (async () => {
      try {
        const f = new FontFace("AntonMini", "url(/fonts/Anton-Regular.ttf)");
        await f.load();
        document.fonts.add(f);
      } catch {
        /* usa la letra del sistema */
      }
    })();
  }
  return fuenteLista;
}

function limpiar(t: string) {
  return t
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/["“”«»]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function partir(ctx: CanvasRenderingContext2D, txt: string, ancho: number) {
  const palabras = txt.split(" ");
  const lineas: string[] = [];
  let l = "";
  for (const p of palabras) {
    const prueba = l ? l + " " + p : p;
    if (ctx.measureText(prueba).width > ancho && l) {
      lineas.push(l);
      l = p;
    } else l = prueba;
  }
  if (l) lineas.push(l);
  return lineas;
}

export function Miniatura({ blob, titulo, nombre }: { blob: Blob | null; titulo?: string; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState(limpiar(titulo || "").slice(0, 60) || "MIRA ESTO");
  const [estilo, setEstilo] = useState<Estilo>("fuego");
  const [vertical, setVertical] = useState(true);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [img, setImg] = useState<string>("");
  const [msg, setMsg] = useState("");
  const vid = useRef<HTMLVideoElement | null>(null);
  const urlRef = useRef<string>("");

  useEffect(() => {
    setTexto(limpiar(titulo || "").slice(0, 60) || "MIRA ESTO");
  }, [titulo]);

  // Prepara el video oculto del que se sacan los cuadros
  useEffect(() => {
    if (!abierto || !blob) return;
    const u = URL.createObjectURL(blob);
    urlRef.current = u;
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = u;
    v.setAttribute("playsinline", "");
    v.style.cssText = "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
    document.body.appendChild(v);
    vid.current = v;
    let listo = false;
    const avisoT = window.setTimeout(() => {
      if (!listo) setMsg("No pude leer el video para la miniatura. Cierra y vuelve a tocar el botón.");
    }, 12000);
    v.onloadedmetadata = async () => {
      listo = true;
      window.clearTimeout(avisoT);
      setDur(v.duration || 0);
      // Busca solo el cuadro más nítido/colorido entre varios
      const d = v.duration || 1;
      let mejor = d * 0.3;
      let puntos = -1;
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const cx = c.getContext("2d", { willReadFrequently: true })!;
      for (const f of [0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88]) {
        try {
          await ir(v, d * f);
          cx.drawImage(v, 0, 0, 64, 64);
          const px = cx.getImageData(0, 0, 64, 64).data;
          let s = 0, s2 = 0, sat = 0;
          for (let i = 0; i < px.length; i += 4) {
            const y = 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2];
            s += y;
            s2 += y * y;
            sat += Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]);
          }
          const n = px.length / 4;
          const varz = s2 / n - (s / n) ** 2;
          const brillo = s / n;
          const p = varz + sat / n * 8 - Math.abs(brillo - 120) * 4;
          if (p > puntos) {
            puntos = p;
            mejor = d * f;
          }
        } catch {
          /* sigue */
        }
      }
      setT(mejor);
    };
    try { v.load(); } catch { /* nada */ }
    return () => {
      window.clearTimeout(avisoT);
      v.remove();
      URL.revokeObjectURL(u);
      vid.current = null;
    };
  }, [abierto, blob]);

  // Redibuja cuando cambia algo
  useEffect(() => {
    if (!abierto || !vid.current || !dur) return;
    let vivo = true;
    (async () => {
      await cargarFuente();
      const v = vid.current!;
      await ir(v, Math.min(Math.max(0, t), Math.max(0, dur - 0.05)));
      if (!vivo) return;
      setImg(dibujar(v, texto, estilo, vertical));
    })();
    return () => {
      vivo = false;
    };
  }, [abierto, dur, t, texto, estilo, vertical]);

  const guardar = async () => {
    if (!img) return;
    const b = await (await fetch(img)).blob();
    const f = new File([b], `${nombre}-miniatura.jpg`, { type: "image/jpeg" });
    try {
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    const a = document.createElement("a");
    a.href = img;
    a.download = f.name;
    a.click();
    setMsg("✔ Miniatura descargada");
    window.setTimeout(() => setMsg(""), 2500);
  };

  if (!abierto)
    return (
      <button type="button" className="btn-brand mb-2 w-full py-2 text-xs" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setMsg(""); setAbierto(true); }} disabled={!blob}>
        {blob ? "🖼️ Crear miniatura llamativa" : "🖼️ Miniatura (espera que baje el video…)"}
      </button>
    );

  return (
    <div className="mb-2 rounded-lg p-2 text-xs" style={{ background: "var(--card2)", border: "1px solid var(--line)" }}>
      <div className="mb-1 flex items-center justify-between">
        <p className="font-bold">🖼️ Tu miniatura</p>
        <button className="muted text-[11px] underline" onClick={() => setAbierto(false)}>
          Cerrar
        </button>
      </div>
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="Miniatura" className="mx-auto mb-2 rounded-lg" style={{ maxHeight: "50vh", maxWidth: "100%" }} />
      ) : (
        <p className="muted mb-2 py-6 text-center">Buscando el mejor momento del clip…</p>
      )}
      <p className="muted text-[10px]">Texto grande</p>
      <input className="input mb-2 py-1 text-xs" value={texto} maxLength={70} onChange={(e) => setTexto(e.target.value.toUpperCase())} />
      <div className="mb-2 grid grid-cols-4 gap-1">
        {ESTILOS.map(([k, n]) => (
          <button key={k} className={"rounded-lg px-1 py-1.5 text-[10px] font-bold " + (estilo === k ? "btn-brand" : "btn")} onClick={() => setEstilo(k)}>
            {n}
          </button>
        ))}
      </div>
      <p className="muted text-[10px]">Momento del video (mueve para elegir otra cara/escena)</p>
      <input type="range" className="mb-2 w-full" min={0} max={Math.max(0.1, dur - 0.1)} step={0.1} value={t} onChange={(e) => setT(Number(e.target.value))} />
      <div className="mb-2 grid grid-cols-2 gap-1">
        <button className={"rounded-lg py-1.5 text-[11px] " + (vertical ? "btn-brand" : "btn")} onClick={() => setVertical(true)}>
          📱 Vertical (TikTok/Reels)
        </button>
        <button className={"rounded-lg py-1.5 text-[11px] " + (!vertical ? "btn-brand" : "btn")} onClick={() => setVertical(false)}>
          🖥️ Horizontal (YouTube/FB)
        </button>
      </div>
      <button className="btn-brand w-full py-2 text-xs" onClick={guardar} disabled={!img}>
        💾 Guardar miniatura (Compartir → Guardar imagen)
      </button>
      {msg && <p className="mt-1 text-[11px] text-green-500">{msg}</p>}
    </div>
  );
}

function ir(v: HTMLVideoElement, s: number) {
  return new Promise<void>((res) => {
    let hecho = false;
    const fin = () => {
      if (hecho) return;
      hecho = true;
      v.removeEventListener("seeked", fin);
      res();
    };
    v.addEventListener("seeked", fin);
    window.setTimeout(fin, 2500);
    try {
      v.currentTime = s;
    } catch {
      fin();
    }
  });
}

function dibujar(v: HTMLVideoElement, texto: string, estilo: Estilo, vertical: boolean) {
  const W = vertical ? 1080 : 1280;
  const H = vertical ? 1920 : 720;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const x = c.getContext("2d")!;
  // Cuadro del video, recortado para llenar (con un poquito de zoom)
  const vw = v.videoWidth || W, vh = v.videoHeight || H;
  const esc = Math.max(W / vw, H / vh) * 1.06;
  const dw = vw * esc, dh = vh * esc;
  x.filter = "saturate(1.35) contrast(1.15) brightness(1.05)";
  x.drawImage(v, (W - dw) / 2, (H - dh) / 2 - (vertical ? H * 0.04 : 0), dw, dh);
  x.filter = "none";
  // Viñeta
  const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.55)");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);

  const t = (texto || "").trim() || "MIRA ESTO";
  const fam = "AntonMini, Impact, 'Arial Black', sans-serif";
  const maxW = W * 0.9;
  let fs = vertical ? 150 : 110;
  let lineas: string[] = [];
  for (; fs > 40; fs -= 6) {
    x.font = `${fs}px ${fam}`;
    lineas = partir(x, t, maxW);
    if (lineas.length <= 3) break;
  }
  const lh = fs * 1.08;
  const bloque = lineas.length * lh;
  // Posición: abajo en vertical (encima de la zona de botones), abajo-centro en horizontal
  const y0 = vertical ? H * 0.68 - bloque / 2 : H - bloque - H * 0.07;

  // Franja oscura detrás del texto para que siempre se lea
  const fr = x.createLinearGradient(0, y0 - fs, 0, y0 + bloque + fs * 0.6);
  fr.addColorStop(0, "rgba(0,0,0,0)");
  fr.addColorStop(0.3, "rgba(0,0,0,0.55)");
  fr.addColorStop(1, "rgba(0,0,0,0.75)");
  x.fillStyle = fr;
  x.fillRect(0, y0 - fs, W, bloque + fs * 1.8);

  x.textAlign = "center";
  x.textBaseline = "top";
  x.lineJoin = "round";
  lineas.forEach((l, i) => {
    const y = y0 + i * lh;
    x.font = `${fs}px ${fam}`;
    const tw = x.measureText(l).width;
    if (estilo === "rojo") {
      x.save();
      x.translate(W / 2, y + fs / 2);
      x.rotate(-0.025);
      x.fillStyle = i % 2 ? "#ffffff" : "#e11d2e";
      x.fillRect(-tw / 2 - 24, -fs / 2 - 8, tw + 48, fs + 16);
      x.restore();
      x.fillStyle = i % 2 ? "#e11d2e" : "#ffffff";
      x.fillText(l, W / 2, y);
    } else if (estilo === "neon") {
      x.shadowColor = i % 2 ? "#22d3ee" : "#ff2dd4";
      x.shadowBlur = 40;
      x.lineWidth = fs * 0.06;
      x.strokeStyle = i % 2 ? "#22d3ee" : "#ff2dd4";
      x.strokeText(l, W / 2, y);
      x.shadowBlur = 18;
      x.fillStyle = "#ffffff";
      x.fillText(l, W / 2, y);
      x.shadowBlur = 0;
    } else {
      const amarillo = estilo === "fuego" ? i === lineas.length - 1 || lineas.length === 1 : i % 2 === 1;
      x.lineWidth = fs * 0.16;
      x.strokeStyle = "#000000";
      x.shadowColor = "rgba(0,0,0,0.6)";
      x.shadowBlur = 20;
      x.strokeText(l, W / 2, y);
      x.shadowBlur = 0;
      if (estilo === "fuego") {
        const gr = x.createLinearGradient(0, y, 0, y + fs);
        if (amarillo) {
          gr.addColorStop(0, "#fff36b");
          gr.addColorStop(1, "#ff8a00");
        } else {
          gr.addColorStop(0, "#ffffff");
          gr.addColorStop(1, "#ffe6c4");
        }
        x.fillStyle = gr;
      } else x.fillStyle = amarillo ? "#FFE500" : "#ffffff";
      x.fillText(l, W / 2, y);
    }
  });

  // Insignia
  if (estilo === "fuego" || estilo === "clasico") {
    const bs = vertical ? 70 : 50;
    x.font = `${bs}px ${fam}`;
    const lab = estilo === "fuego" ? "🔥 VIRAL" : "⚡ NUEVO";
    const bw = x.measureText(lab).width + bs;
    const bx = vertical ? W * 0.06 : W * 0.04, by = vertical ? H * 0.06 : H * 0.07;
    x.save();
    x.translate(bx, by);
    x.rotate(-0.06);
    x.fillStyle = estilo === "fuego" ? "#ff2d2d" : "#FFE500";
    x.beginPath();
    x.roundRect(0, 0, bw, bs * 1.35, 16);
    x.fill();
    x.fillStyle = estilo === "fuego" ? "#ffffff" : "#000000";
    x.textAlign = "left";
    x.fillText(lab, bs / 2, bs * 0.15);
    x.restore();
  }
  return c.toDataURL("image/jpeg", 0.9);
}

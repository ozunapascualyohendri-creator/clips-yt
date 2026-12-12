"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
const Miniatura = dynamic(() => import("./Miniatura").then((m) => m.Miniatura), { ssr: false });

export type Ajustes = {
  subs: string; vertical: boolean; q: number; sil: boolean; audio: boolean; cara: boolean;
  gTexto: boolean; voz: boolean; gancho: string; marca: string;
};

/** 🔔 Aviso dentro de la página cuando el MP4 sale (sonido + vibración + título), gratis y sin permisos. */
export function avisoListo(txt = "✅ MP4 listo") {
  try {
    navigator.vibrate?.([120, 60, 120]);
  } catch {}
  try {
    const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      const ac = new AC();
      [880, 1320].forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ac.currentTime + i * 0.16);
        g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + i * 0.16 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + i * 0.16 + 0.15);
        o.connect(g).connect(ac.destination);
        o.start(ac.currentTime + i * 0.16);
        o.stop(ac.currentTime + i * 0.16 + 0.16);
      });
    }
  } catch {}
  try {
    if (document.hidden) {
      const viejo = document.title.replace(/^✅ [^—]*— /, "");
      document.title = `${txt} — ${viejo}`;
      const volver = () => {
        if (!document.hidden) {
          document.title = viejo;
          document.removeEventListener("visibilitychange", volver);
        }
      };
      document.addEventListener("visibilitychange", volver);
    }
  } catch {}
}

const MARCAS: [string, string][] = [["", "Sin marca"], ["f", "Farándula RD 🔥"], ["c", "Chisme RD 🎤"]];

type Job = { id: string; status: "pending" | "processing" | "done" | "error"; file_url: string | null; error: string | null };

const SHORTCUT = "Guardar Clip";

export function shortcutLink(fileUrl: string) {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT)}&input=text&text=${encodeURIComponent(fileUrl)}`;
}

function nice(label: string | null | undefined) {
  return (
    (label || "clip")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60) || "clip"
  );
}

/** Gancho automático (gratis, por reglas) a partir del nombre del clip. */
export function ganchoAuto(label: string | null | undefined, n = 0) {
  const t = (label || "")
    .replace(/§[^§]*§/g, "")
    .replace(/[\[(][^\])]*[\])]/g, " ")
    .replace(/#\S+/g, " ")
    .replace(/\b\d{1,2}:\d{2}\b|\b\d+m\d+s\b/g, " ")
    .replace(/[|•–—_]+/g, " ")
    .replace(/[^\p{L}\p{N}\s.,¿?¡!'"-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const corto = t.split(" ").slice(0, 8).join(" ");
  const ideas = corto
    ? [`¡Lo que dijo ${corto}!`, `${corto}: nadie esperaba esto`, `Escucha esto hasta el final: ${corto}`, `¿Tú sabías esto? ${corto}`]
    : ["¡Nadie esperaba esto!", "Escucha esto hasta el final", "¿Tú sabías esto?", "Esto se puso caliente"];
  return ideas[n % ideas.length].slice(0, 120);
}

/** Botón "Descargar MP4": crea el trabajo, espera al worker y da Descargar / Guardar en Fotos. */
export function Mp4Download({
  videoId,
  start,
  end,
  label,
  onHelp,
  go = 0,
  delay = 0,
  auto = false,
  parte,
  ajustes,
}: {
  videoId: string;
  start: number;
  end: number;
  label?: string | null;
  onHelp: () => void;
  go?: number;
  delay?: number;
  auto?: boolean;
  parte?: 1 | 2;
  ajustes?: Ajustes;
}) {
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [secs, setSecs] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [dlPct, setDlPct] = useState(0);
  const [msg, setMsg] = useState("");
  const [subs, setSubs] = useState(ajustes?.subs ?? "amarillo");
  const [vertical, setVertical] = useState(ajustes?.vertical ?? true);
  const [q, setQ] = useState(ajustes?.q ?? 720);
  const [sil, setSil] = useState(ajustes?.sil ?? true);
  // 🤖 Editor IA (todo gratis en la computadora de Muse)
  const [audio, setAudio] = useState(ajustes?.audio ?? true);
  const [cara, setCara] = useState(ajustes?.cara ?? true);
  const [gTexto, setGTexto] = useState(ajustes?.gTexto ?? false);
  const [voz, setVoz] = useState(ajustes?.voz ?? false);
  const [gIdea, setGIdea] = useState(0);
  const [gancho, setGancho] = useState(() => ajustes?.gancho ?? ganchoAuto(label, 0));
  // v36: 🏷️ plantilla de marca (se recuerda en este teléfono) y ✂️ Parte 1 / Parte 2
  const [marca, setMarcaSt] = useState(ajustes?.marca ?? "");
  const [partes, setPartes] = useState(false);
  const [partesGo, setPartesGo] = useState<Ajustes | null>(null);
  useEffect(() => {
    if (ajustes) return;
    try {
      const m = localStorage.getItem("cyt_marca");
      if (m === "f" || m === "c") setMarcaSt(m);
    } catch {}
  }, [ajustes]);
  const setMarca = (m: string) => {
    setMarcaSt(m);
    try {
      localStorage.setItem("cyt_marca", m);
    } catch {}
  };
  const timer = useRef<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => {
    stopRef.current?.();
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  // Si cambian los tiempos del clip, se resetea
  useEffect(() => {
    setJob(null);
    setErr("");
    setPartesGo(null);
  }, [videoId, start, end, subs, vertical, q, sil, audio, cara, gTexto, voz, gancho, marca]);

  // Revisa el estado sin gastar: más seguido cuando se está cortando, más lento en la fila,
  // y en pausa cuando la app está en segundo plano (ahorra batería y llamadas gratis de Vercel).
  const poll = (id: string) => {
    stopRef.current?.();
    if (timer.current) window.clearTimeout(timer.current);
    const t0 = Date.now();
    let ultimo: string = "pending";
    let fin = false;
    const tick = window.setInterval(() => {
      if (fin) return window.clearInterval(tick);
      setSecs(Math.round((Date.now() - t0) / 1000));
    }, 1000);
    stopRef.current = () => {
      fin = true;
      window.clearInterval(tick);
    };
    const parar = () => {
      fin = true;
      window.clearInterval(tick);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = null;
      setBusy(false);
    };
    const vuelta = async () => {
      if (fin) return;
      if (typeof document !== "undefined" && document.hidden) {
        timer.current = window.setTimeout(vuelta, 1000);
        return;
      }
      try {
        const r = await fetch(`/api/jobs/${id}`, { cache: "no-store" });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Error");
        setJob(j);
        ultimo = j.status;
        if (j.status === "done" || j.status === "error") {
          parar();
          if (j.status === "error") setErr(j.error || "No se pudo preparar el clip.");
          else avisoListo(parte ? `✅ Parte ${parte} lista` : "✅ MP4 listo");
          return;
        }
      } catch {
        /* reintenta en la próxima vuelta */
      }
      if (Date.now() - t0 > 120 * 60e3) {
        parar();
        setErr("Se tardó demasiado. Toca otra vez para reintentar.");
        return;
      }
      timer.current = window.setTimeout(vuelta, ultimo === "processing" ? 2000 : 5000);
    };
    timer.current = window.setTimeout(vuelta, 1200);
  };

  const pedir = async () => {
    setErr("");
    setBusy(true);
    setSecs(0);
    try {
      const r = await fetch("/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ video_id: videoId, start_sec: start, end_sec: end, label, subs, vertical, q, sil, prio: !auto || !!parte, audio, cara, gancho, gTexto, voz, marca: vertical ? marca : "", parte }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Error");
      setJob(j);
      if (j.status === "done") setBusy(false);
      else poll(j.id);
    } catch (e) {
      setBusy(false);
      setErr((e as Error).message);
    }
  };

  // ✂️ Parte 1 / Parte 2: cada parte es su propio Mp4Download que se pide solo al aparecer
  useEffect(() => {
    if (ajustes) pedir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Cortar todos": cuando el padre sube el contador, pide este MP4 solo
  const goIni = useRef(go);
  useEffect(() => {
    if (go === goIni.current) return;
    goIni.current = go;
    const t = window.setTimeout(() => {
      if (!busy && job?.status !== "done") pedir();
    }, delay);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);

  // Cuando el MP4 está listo, se baja en segundo plano para poder compartir el archivo directo
  useEffect(() => {
    setBlob(null);
    if (job?.status !== "done" || !job.file_url) return;
    let vivo = true;
    setDlPct(0);
    (async () => {
      try {
        const r = await fetch(job.file_url!);
        if (!r.ok) return;
        const total = Number(r.headers.get("content-length")) || 0;
        if (!r.body || !total) {
          const b = await r.blob();
          if (vivo) {
            setDlPct(100);
            setBlob(b);
          }
          return;
        }
        const reader = r.body.getReader();
        const parts: Uint8Array[] = [];
        let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          got += value.length;
          if (vivo) setDlPct(Math.min(100, Math.round((got / total) * 100)));
        }
        if (vivo) {
          setDlPct(100);
          setBlob(new Blob(parts as BlobPart[], { type: "video/mp4" }));
        }
      } catch {
        /* se puede compartir el link igual */
      }
    })();
    return () => {
      vivo = false;
    };
  }, [job?.status, job?.file_url]);

  const aviso = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(""), 2500);
  };
  let cap: { title: string; desc: string; post?: string; tags?: string } | null = null;
  if (job?.status === "done" && (job?.error || "").startsWith("CAP|")) {
    try {
      cap = JSON.parse((job!.error as string).slice(4));
    } catch {
      cap = null;
    }
  }
  const fileBase = nice(
    (cap?.title ? cap.title.replace(/^[^\wÀ-ÿ"]+/, "").replace(/"/g, "") : label || "clip") +
      ` ${Math.floor(start / 60)}m${String(Math.floor(start % 60)).padStart(2, "0")}s`,
  );
  const copiarTxt = async (t: string, que: string) => {
    try {
      await navigator.clipboard.writeText(t);
      aviso(`✔ ${que} copiado`);
    } catch {
      window.prompt(`Copia el ${que.toLowerCase()}:`, t);
    }
  };


  const compartirVideo = async () => {
    if (!job?.file_url) return;
    const nombre = `${fileBase}.mp4`;
    try {
      if (blob && typeof File !== "undefined") {
        const f = new File([blob], nombre, { type: "video/mp4" });
        if (navigator.canShare?.({ files: [f] })) {
          await navigator.share({ files: [f], title: label || "Clip" });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({ url: job.file_url, title: label || "Clip" });
        return;
      }
      window.open(job.file_url, "_blank");
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.open(job.file_url, "_blank");
    }
  };

  // Guardar en Archivos: en iPhone lo más seguro es la hoja de compartir con el archivo ("Guardar en Archivos").
  const guardarArchivos = async () => {
    if (!job?.file_url) return;
    const nombre = `${fileBase}.mp4`;
    const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    try {
      if (blob && typeof File !== "undefined") {
        const f = new File([blob], nombre, { type: "video/mp4" });
        if (esIOS && navigator.canShare?.({ files: [f] })) {
          aviso("Toca «Guardar en Archivos» en el menú que sale 👇");
          await navigator.share({ files: [f] });
          return;
        }
        const u = URL.createObjectURL(f);
        const a = document.createElement("a");
        a.href = u;
        a.download = nombre;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(u), 60e3);
        aviso("✔ Bajando… búscalo en Archivos → Descargas.");
        return;
      }
      if (!blob) aviso("Espera que la barra verde llegue a 100% y toca otra vez.");
      if (!blob && esIOS) return;
      window.open(`${job.file_url}?download=${encodeURIComponent(nombre)}`, "_blank");
    } catch (e) {
      if ((e as Error).name !== "AbortError") window.open(`${job.file_url}?download=${encodeURIComponent(nombre)}`, "_blank");
    }
  };

  const compartirLink = async () => {
    if (!job?.file_url) return;
    try {
      if (navigator.share) {
        await navigator.share({ url: job.file_url, title: label || "Clip" });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    copiar();
  };

  const copiar = async () => {
    if (!job?.file_url) return;
    try {
      await navigator.clipboard.writeText(job.file_url);
      aviso("✔ Link copiado. Ahora corre el atajo Guardar Clip.");
    } catch {
      window.prompt("Copia este link:", job.file_url);
    }
  };

  if (job?.status === "done" && job.file_url) {
    const dl = `${job.file_url}?download=${encodeURIComponent(fileBase + ".mp4")}`;
    return (
      <div className="mt-2 rounded-xl p-2" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
        <p className="mb-2 text-xs font-semibold text-green-500">
          {parte ? `✔ Parte ${parte} de 2 lista, mírala aquí 👇` : "✔ Tu MP4 está listo, míralo aquí 👇"}
        </p>
        <video
          src={job.file_url}
          controls
          playsInline
          preload="metadata"
          className="mb-2 w-full rounded-lg bg-black"
          style={{ maxHeight: "60vh" }}
        />
        <div className="mb-2">
          <div className="mb-0.5 flex justify-between text-[10px]">
            <span className="muted">{dlPct < 100 ? "Bajando el video a tu teléfono…" : "✔ Video bajado, listo para guardar"}</span>
            <span className="font-bold">{dlPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: "var(--line)" }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${dlPct}%`, background: "#22c55e" }} />
          </div>
        </div>
        {cap && (
          <div className="mb-2 rounded-lg p-2 text-xs" style={{ background: "var(--card2)", border: "1px solid var(--line)" }}>
            <p className="mb-1 font-bold">✍️ Caption listo pa' Facebook / TikTok</p>
            {cap.post && (
              <button className="btn-brand mb-2 w-full py-2 text-[12px]" onClick={() => copiarTxt(cap!.post!, "Caption completo")}>
                📋 Copiar todo listo pa' publicar
              </button>
            )}
            <p className="muted text-[10px]">Título</p>
            <p className="mb-1 font-semibold">{cap.title}</p>
            <button className="btn mb-2 w-full py-1.5 text-[11px]" onClick={() => copiarTxt(cap!.title, "Título")}>
              📋 Copiar título
            </button>
            <p className="muted text-[10px]">Descripción</p>
            <p className="mb-1 whitespace-pre-line">{cap.desc}</p>
            <button className="btn w-full py-1.5 text-[11px]" onClick={() => copiarTxt(cap!.desc, "Descripción")}>
              📋 Copiar descripción
            </button>
            <button
              className="btn mt-1 w-full py-1.5 text-[11px]"
              onClick={() => copiarTxt(`${cap!.title}\n\n${cap!.desc}`, "Título y descripción")}
            >
              📋 Copiar los dos juntos
            </button>
            {cap.tags && (
              <button className="btn mt-1 w-full py-1.5 text-[11px]" onClick={() => copiarTxt(cap!.tags!, "Hashtags")}>
                #️⃣ Copiar solo los hashtags
              </button>
            )}
          </div>
        )}
        <Miniatura blob={blob} titulo={cap?.title || label || ""} nombre={fileBase} />
        <div className="grid grid-cols-2 gap-1.5">
          <a className="btn-brand px-2 py-2 text-xs" href={shortcutLink(job.file_url)}>
            📲 Guardar en Fotos
          </a>
          <button className="btn px-2 py-2 text-xs" onClick={compartirVideo}>
            {blob ? "📤 Compartir video" : "📤 Compartir"}
          </button>
          <button className="btn px-2 py-2 text-xs" onClick={compartirLink}>
            🔗 Enviar link al atajo
          </button>
          <button className="btn px-2 py-2 text-xs" onClick={copiar}>
            📋 Copiar link
          </button>
        </div>
        {msg && <p className="mt-1 text-[11px] text-green-500">{msg}</p>}
        <button className="btn-brand mt-1.5 w-full px-2 py-2.5 text-xs" onClick={guardarArchivos} disabled={!blob}>
          {blob ? "📁 Guardar en Archivos" : `📁 Preparando el video… ${dlPct}%`}
        </button>
        <a className="muted mt-1 block text-center text-[10px] underline" href={dl} target="_blank" rel="noreferrer">
          ¿No funcionó? Abrir el MP4 en otra pestaña y guardarlo desde ahí
        </a>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <a className="muted text-[11px] underline" href={job.file_url} target="_blank" rel="noreferrer">
            Abrir video (Compartir → Guardar video)
          </a>
          <button className="muted text-[11px] underline" onClick={onHelp}>
            ¿Cómo crear el atajo?
          </button>
        </div>
      </div>
    );
  }

  const durClip = Math.max(1, end - start);
  const pm = job?.status === "processing" ? /^(\d{1,3})\|(.*)$/.exec(job?.error || "") : null;
  const pct = job?.status === "done" ? 100 : pm ? Math.min(99, Number(pm[1])) : job?.status === "processing" ? 1 : 0;
  const pasoTxt =
    job?.status === "processing"
      ? pm ? pm[2] : "Empezando…"
      : secs > 90
        ? "Sigue en la fila… Si tarda mucho, mira el panel de arriba: si la cortadora está apagada, tócale “Prender”."
        : "En la fila, ya casi te toca…";
  const estimado = Math.round(
    30 + durClip * 0.7 + (subs ? durClip * 1.5 : 0) + (vertical ? durClip * 0.4 : 0) + (q === 480 ? -durClip * 0.2 : 0) +
      (vertical && cara ? durClip * 1.4 : 0) + (audio ? 2 : 0) + (gTexto || voz ? 8 : 0) + (auto ? 6 : 0) +
      (vertical && marca ? durClip * 1.2 + 12 : 0) + (parte ? 40 : 0),
  );
  const ESTILOS: [string, string, string][] = [
    ["", "Sin subtítulos", "var(--line)"],
    ["amarillo", "Amarillo", "#FFE500"],
    ["verde", "Verde", "#3CFF33"],
    ["rojo", "Rojo", "#FF3030"],
    ["caja", "Caja", "#FFFFFF"],
  ];
  const largo = end - start;
  if (partesGo) {
    return (
      <div className="mt-2 rounded-xl p-2" style={{ border: "1px dashed var(--line)" }}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold">✂️ Parte 1 y Parte 2 (se cortan una detrás de la otra)</p>
          <button className="muted text-[11px] underline" onClick={() => setPartesGo(null)}>
            Volver
          </button>
        </div>
        {([1, 2] as const).map((n) => (
          <div key={n} className="mb-1">
            <p className="text-[11px] font-bold">Parte {n} de 2</p>
            <Mp4Download videoId={videoId} start={start} end={end} label={label} onHelp={onHelp} parte={n} ajustes={partesGo} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="mt-2">
      {!busy && !ajustes && (
        <div className="mb-2 rounded-xl p-2" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
          <p className="mb-1 text-[11px] font-semibold">🔥 Subtítulos virales (siguen la voz solos)</p>
          <div className="flex flex-wrap gap-1">
            {ESTILOS.map(([k, n, c]) => (
              <button
                key={k || "no"}
                onClick={() => setSubs(k)}
                className="rounded-lg px-2 py-1 text-[11px] font-bold"
                style={{
                  background: subs === k ? "#111" : "transparent",
                  color: subs === k ? (k ? c : "#fff") : "inherit",
                  border: `1.5px solid ${subs === k ? c : "var(--line)"}`,
                }}
              >
                {k ? "AA " : ""}
                {n}
              </button>
            ))}
          </div>
          <div className="mb-2 mt-2 rounded-lg p-2" style={{ border: "1px dashed var(--line)" }}>
            <p className="mb-1 text-[11px] font-semibold">🏷️ Plantilla de marca (un toque)</p>
            <div className="grid grid-cols-3 gap-1">
              {MARCAS.map(([k, n]) => (
                <button
                  key={k || "no"}
                  type="button"
                  disabled={!vertical && k !== ""}
                  onClick={() => setMarca(k)}
                  className={"rounded-lg px-1 py-1.5 text-[10px] font-bold " + (marca === k && (vertical || k === "") ? "btn-brand" : "btn")}
                  style={{ opacity: !vertical && k !== "" ? 0.5 : 1 }}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="muted mt-0.5 text-[10px]">
              {!vertical
                ? "Prende el formato vertical 9:16 para usar la plantilla."
                : marca
                  ? "Cara grande en el cuadro de la marca, logo arriba, la fuente, y al final 2.5 s de «Sígueme pa' la parte 2» (o «pa' más»)."
                  : "Sale como siempre, sin logo ni tarjeta final."}
            </p>
            <label className="mt-1.5 flex items-center gap-2 text-xs" style={{ opacity: largo >= 20 ? 1 : 0.5 }}>
              <input type="checkbox" checked={partes && largo >= 20} disabled={largo < 20} onChange={(e) => setPartes(e.target.checked)} />
              ✂️ Partir en Parte 1 y Parte 2 automático
            </label>
            <p className="muted text-[10px]">
              {largo < 20
                ? "Para partirlo el pedazo tiene que durar 20 s o más."
                : "Escucha el medio del pedazo y lo parte justo antes de la frase fuerte, pa' que la Parte 1 deje con las ganas. Salen 2 MP4."}
            </p>
          </div>
          <div className="mb-2">
            <p className="mb-1 text-xs font-semibold">🎞️ Calidad del video</p>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                [720, "HD", "720p · la mejor"],
                [480, "Ligera", "480p · pesa poco"],
              ] as const).map(([v, t, d]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setQ(v)}
                  className={"rounded-lg px-1 py-1.5 text-[11px] " + (q === v ? "btn-brand" : "btn")}
                >
                  <b>{t}</b>
                  <br />
                  <span className="text-[9px] opacity-80">{d}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="mb-1 flex items-center gap-2 text-xs">
            <input type="checkbox" checked={sil} onChange={(e) => setSil(e.target.checked)} />
            🔇 Quitar los silencios (más dinámico)
          </label>
          <label className="mt-1.5 flex items-center gap-1.5 text-[11px]">
            <input type="checkbox" checked={vertical} onChange={(e) => setVertical(e.target.checked)} />
            Formato vertical 9:16 (TikTok / Reels)
          </label>
          <div className="mt-2 rounded-lg p-2" style={{ border: "1px dashed var(--line)" }}>
            <p className="mb-1 text-[11px] font-semibold">🤖 Editor IA (gratis)</p>
            <label className="mb-1 flex items-center gap-2 text-xs" style={{ opacity: vertical ? 1 : 0.5 }}>
              <input type="checkbox" checked={vertical && cara} disabled={!vertical} onChange={(e) => setCara(e.target.checked)} />
              🎯 Cámara sigue la cara {vertical ? "" : "(prende el vertical)"}
            </label>
            <label className="mb-1 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={audio} onChange={(e) => setAudio(e.target.checked)} />
              🎧 Audio limpio (quita el ruido)
            </label>
            <label className="mb-1 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={gTexto} onChange={(e) => setGTexto(e.target.checked)} />
              ⚡ Gancho IA: texto grande los primeros 3 segundos
            </label>
            <label className="mb-1 flex items-center gap-2 text-xs">
              <input type="checkbox" checked={voz} onChange={(e) => setVoz(e.target.checked)} />
              🗣️ Voz IA que dice el gancho al empezar
            </label>
            {(gTexto || voz) && (
              <div className="mt-1">
                <div className="flex gap-1">
                  <input
                    className="input w-full py-2"
                    maxLength={120}
                    value={gancho}
                    onChange={(e) => setGancho(e.target.value)}
                    placeholder="Escribe tu gancho"
                  />
                  <button
                    type="button"
                    className="btn shrink-0 px-2 text-[11px]"
                    onClick={() => {
                      const n = gIdea + 1;
                      setGIdea(n);
                      setGancho(ganchoAuto(label, n));
                    }}
                  >
                    🔄 Otra idea
                  </button>
                </div>
                <p className="muted mt-0.5 text-[10px]">{gancho.length}/120 · la voz IA es gratis y se puede usar en videos que monetizas</p>
              </div>
            )}
          </div>
        </div>
      )}
      {busy ? (
        <div className="rounded-xl p-2" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold">⏳ {pasoTxt}</span>
            <span className="text-sm font-black" style={{ color: "#ff2d55" }}>{pct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full" style={{ background: "var(--line)" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${pct}%`, background: "linear-gradient(90deg,#ff2d55,#ff7a45)" }}
            />
          </div>
          <p className="muted mt-1 text-[10px]">
            Lleva {tiempo(secs)} · suele tardar unos {tiempo(estimado)}. Puedes seguir marcando clips mientras tanto.
          </p>
        </div>
      ) : (
        !ajustes && (
          <button
            className="btn-brand w-full py-2 text-xs"
            onClick={() =>
              partes && largo >= 20
                ? setPartesGo({ subs, vertical, q, sil, audio, cara, gTexto, voz, gancho, marca: vertical ? marca : "" })
                : pedir()
            }
          >
            {partes && largo >= 20 ? "✂️ Pedir Parte 1 y Parte 2" : `⬇️ Descargar MP4${subs ? " con subtítulos" : ""}`}
          </button>
        )
      )}
      {err && <p className="mt-1 text-[11px] text-red-500">{err}</p>}
      {err && ajustes && !busy && (
        <button className="btn mt-1 w-full py-1.5 text-[11px]" onClick={pedir}>
          🔄 Reintentar esta parte
        </button>
      )}
    </div>
  );
}

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-3 sm:place-items-center" onClick={onClose}>
      <div className="card max-h-[85vh] w-full max-w-md overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <p className="text-base font-bold">📲 Guardar clips en Fotos (iPhone)</p>
        <p className="muted mb-3 text-sm">Se hace una sola vez. Después, con un toque el clip cae en tu galería.</p>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>
            Abre la app <b>Atajos</b> (Shortcuts) y toca <b>+</b> para un atajo nuevo.
          </li>
          <li>
            Ponle de nombre exactamente: <b>Guardar Clip</b> (con G y C mayúsculas).
          </li>
          <li>
            Agrega <b>Obtener URLs de</b>. Toca la palabra azul y elige <b>Entrada del atajo</b>.
          </li>
          <li>
            Agrega <b>Obtener contenido de URL</b>. En la URL toca la palabra azul y elige la burbuja <b>URLs</b> (no
            escribas ninguna dirección).
          </li>
          <li>
            Agrega <b>Guardar en álbum de fotos</b> (álbum: Recientes).
          </li>
          <li>
            En la ⓘ activa <b>Mostrar en hoja de compartir</b>. Arriba, en <b>Si no hay entrada</b>, elige{" "}
            <b>Obtener portapapeles</b>.
          </li>
          <li>
            Listo. Ahora tienes 3 formas: <b>📲 Guardar en Fotos</b> (lo corre directo), <b>🔗 Enviar link al atajo</b>{" "}
            (en la hoja de compartir eliges <b>Guardar Clip</b>) o <b>📋 Copiar link</b> y luego corres el atajo. La
            primera vez dale <b>Permitir siempre</b>.
          </li>
        </ol>
        <p className="muted mt-2 text-xs">
          Si le das ▶️ dentro de Atajos te sale error porque ahí no recibe ningún link. Eso es normal: pruébalo desde esta
          página.
        </p>
        <div className="mt-4 rounded-xl p-3 text-sm" style={{ background: "var(--card2)", border: "1px solid var(--line)" }}>
          <p className="font-semibold">Sin atajo también se puede:</p>
          <p className="muted">
            Toca <b>📤 Compartir video</b> y en la hoja de compartir elige <b>Guardar video</b>: cae directo en Fotos. O usa{" "}
            <b>📁 Guardar en Archivos</b> y en el menú elige <b>Guardar en Archivos</b>.
          </p>
        </div>
        <button className="btn-brand mt-4 w-full" onClick={onClose}>
          Entendido
        </button>
      </div>
    </div>
  );
}

function tiempo(t: number): string {
  const s = Math.max(0, Math.round(t));
  if (s < 60) return `${s} seg`;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  if (h) return `${h} h ${m} min`;
  return r ? `${m} min ${r} seg` : `${m} min`;
}

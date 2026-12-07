"use client";
import { useEffect, useRef, useState } from "react";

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
      .slice(0, 50) || "clip"
  );
}

/** Botón "Descargar MP4": crea el trabajo, espera al worker y da Descargar / Guardar en Fotos. */
export function Mp4Download({
  videoId,
  start,
  end,
  label,
  onHelp,
}: {
  videoId: string;
  start: number;
  end: number;
  label?: string | null;
  onHelp: () => void;
}) {
  const [job, setJob] = useState<Job | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [secs, setSecs] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [msg, setMsg] = useState("");
  const [subs, setSubs] = useState("amarillo");
  const [vertical, setVertical] = useState(true);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

  // Si cambian los tiempos del clip, se resetea
  useEffect(() => {
    setJob(null);
    setErr("");
  }, [videoId, start, end, subs, vertical]);

  const poll = (id: string) => {
    if (timer.current) window.clearInterval(timer.current);
    const t0 = Date.now();
    timer.current = window.setInterval(async () => {
      setSecs(Math.round((Date.now() - t0) / 1000));
      try {
        const r = await fetch(`/api/jobs/${id}`, { cache: "no-store" });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Error");
        setJob(j);
        if (j.status === "done" || j.status === "error") {
          window.clearInterval(timer.current!);
          timer.current = null;
          setBusy(false);
          if (j.status === "error") setErr(j.error || "No se pudo preparar el clip.");
        }
      } catch {
        /* reintenta en el próximo ciclo */
      }
      if (Date.now() - t0 > 15 * 60e3) {
        window.clearInterval(timer.current!);
        timer.current = null;
        setBusy(false);
        setErr("Se tardó demasiado. Toca otra vez para reintentar.");
      }
    }, 3000);
  };

  const pedir = async () => {
    setErr("");
    setBusy(true);
    setSecs(0);
    try {
      const r = await fetch("/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ video_id: videoId, start_sec: start, end_sec: end, label, subs, vertical }),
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

  // Cuando el MP4 está listo, se baja en segundo plano para poder compartir el archivo directo
  useEffect(() => {
    setBlob(null);
    if (job?.status !== "done" || !job.file_url) return;
    let vivo = true;
    fetch(job.file_url)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => vivo && b && setBlob(b))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [job?.status, job?.file_url]);

  const aviso = (t: string) => {
    setMsg(t);
    window.setTimeout(() => setMsg(""), 2500);
  };

  const compartirVideo = async () => {
    if (!job?.file_url) return;
    const nombre = `${nice(label)}.mp4`;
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
    const dl = `${job.file_url}?download=${nice(label)}.mp4`;
    return (
      <div className="mt-2 rounded-xl p-2" style={{ background: "var(--card)", border: "1px solid var(--line)" }}>
        <p className="mb-2 text-xs font-semibold text-green-500">✔ Tu MP4 está listo</p>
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
        <a className="btn mt-1.5 block w-full px-2 py-2 text-center text-xs" href={dl} download={`${nice(label)}.mp4`}>
          ⬇️ Descargar a Archivos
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

  const ESTILOS: [string, string, string][] = [
    ["", "Sin subtítulos", "var(--line)"],
    ["amarillo", "Amarillo", "#FFE500"],
    ["verde", "Verde", "#3CFF33"],
    ["rojo", "Rojo", "#FF3030"],
    ["caja", "Caja", "#FFFFFF"],
  ];
  return (
    <div className="mt-2">
      {!busy && (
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
          <label className="mt-1.5 flex items-center gap-1.5 text-[11px]">
            <input type="checkbox" checked={vertical} onChange={(e) => setVertical(e.target.checked)} />
            Formato vertical 9:16 (TikTok / Reels)
          </label>
        </div>
      )}
      <button className="btn w-full py-2 text-xs" onClick={pedir} disabled={busy}>
        {busy
          ? job?.status === "processing"
            ? subs
              ? `⏳ Cortando y poniendo subtítulos… ${secs}s`
              : `⏳ Cortando tu clip… ${secs}s`
            : `⏳ Preparando tu clip… ${secs}s`
          : "⬇️ Descargar MP4"}
      </button>
      {err && <p className="mt-1 text-[11px] text-red-500">{err}</p>}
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
            <b>⬇️ Descargar a Archivos</b> y búscalo en Archivos → Descargas.
          </p>
        </div>
        <button className="btn-brand mt-4 w-full" onClick={onClose}>
          Entendido
        </button>
      </div>
    </div>
  );
}

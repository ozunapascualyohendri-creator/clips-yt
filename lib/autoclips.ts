/** Detección de clips automáticos a partir de la página de YouTube (servidor). */

export type AutoClip = {
  start_sec: number;
  end_sec: number;
  score: number; // 0-100
  reason: string; // "Lo más repetido" | "Capítulo" | "Reparto parejo"
  label: string;
  peak?: number; // segundo del pico (para ajustar el corte)
};

type Marker = { start: number; dur: number; v: number };
type Chapter = { title: string; start: number };

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export async function fetchWatchPage(id: string): Promise<string> {
  const r = await fetch(`https://www.youtube.com/watch?v=${id}&hl=es&bpctr=9999999999&has_verified=1`, {
    headers: {
      "User-Agent": UA,
      "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      Accept: "text/html,application/xhtml+xml",
      Cookie: "CONSENT=YES+1; SOCS=CAI",
    },
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`YouTube respondió ${r.status}`);
  return r.text();
}

/** Recorta el array JSON que empieza en `from` (debe apuntar a "["). */
function sliceArray(s: string, from: number): string | null {
  let depth = 0;
  let inStr = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "[") depth++;
    else if (c === "]") {
      depth--;
      if (depth === 0) return s.slice(from, i + 1);
    }
  }
  return null;
}

export function parseHeatmap(html: string): Marker[] {
  // Formato nuevo: macroMarkersListEntity → markerType MARKER_TYPE_HEATMAP
  const k = html.indexOf('"markerType":"MARKER_TYPE_HEATMAP","markers":[');
  if (k >= 0) {
    const arr = sliceArray(html, html.indexOf("[", k + 30));
    if (arr) {
      try {
        const list = JSON.parse(arr) as { startMillis: string; durationMillis: string; intensityScoreNormalized: number }[];
        return list.map((m) => ({ start: +m.startMillis / 1000, dur: +m.durationMillis / 1000, v: +m.intensityScoreNormalized || 0 }));
      } catch {
        /* sigue */
      }
    }
  }
  // Formato viejo: heatMarkers
  const k2 = html.indexOf('"heatMarkers":[');
  if (k2 >= 0) {
    const arr = sliceArray(html, html.indexOf("[", k2));
    if (arr) {
      try {
        const list = JSON.parse(arr) as {
          heatMarkerRenderer: { timeRangeStartMillis: number; markerDurationMillis: number; heatMarkerIntensityScoreNormalized: number };
        }[];
        return list.map(({ heatMarkerRenderer: h }) => ({
          start: h.timeRangeStartMillis / 1000,
          dur: h.markerDurationMillis / 1000,
          v: h.heatMarkerIntensityScoreNormalized || 0,
        }));
      } catch {
        /* nada */
      }
    }
  }
  return [];
}

export function parseChapters(html: string): Chapter[] {
  const out: Chapter[] = [];
  const re = /"chapterRenderer":\{"title":\{"simpleText":"((?:[^"\\]|\\.)*)"\},"timeRangeStartMillis":(\d+)/g;
  let m: RegExpExecArray | null;
  const seen = new Set<number>();
  while ((m = re.exec(html))) {
    const start = +m[2] / 1000;
    if (seen.has(start)) continue;
    seen.add(start);
    let title = m[1];
    try {
      title = JSON.parse(`"${m[1]}"`);
    } catch {
      /* deja crudo */
    }
    out.push({ title, start });
  }
  return out.sort((a, b) => a.start - b.start);
}

export function parseMeta(html: string): { duration: number; title: string } {
  const d = html.match(/"lengthSeconds":"(\d+)"/);
  const t = html.match(/"videoDetails":\{"videoId":"[\w-]{11}","title":"((?:[^"\\]|\\.)*)"/);
  let title = "";
  if (t) {
    try {
      title = JSON.parse(`"${t[1]}"`);
    } catch {
      title = t[1];
    }
  }
  return { duration: d ? +d[1] : 0, title };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const overlaps = (a: { start_sec: number; end_sec: number }, s: number, e: number) => s < a.end_sec && e > a.start_sec;

export function buildAutoClips(opts: {
  duration: number;
  len: number;
  n: number;
  heat: Marker[];
  chapters: Chapter[];
  introEnd?: number;
  skips?: [number, number][];
}): AutoClip[] {
  const { len, n, chapters } = opts;
  const heat = opts.heat.slice();
  const duration = opts.duration || (heat.length ? heat[heat.length - 1].start + heat[heat.length - 1].dur : 0);
  if (!duration || duration < 3) return [];
  const L = Math.min(len, duration);
  const picked: AutoClip[] = [];
  const introEnd = Math.max(0, opts.introEnd || 0);
  const skips = opts.skips || [];
  const free = (s: number, e: number) =>
    s >= introEnd &&
    !skips.some(([a, b]) => s < b && e > a) &&
    !picked.some((p) => overlaps(p, s - 1, e + 1));

  // 1) Lo más repetido (heatmap) — v35: picos reales, no 3 clips del mismo momento
  if (heat.length > 5) {
    const N = heat.length;
    // El arranque y el final (pantallas finales) casi siempre salen altos: se les baja peso.
    const v = heat.map((m) => {
      const c = m.start + m.dur / 2;
      return c < duration * 0.03 || c > duration * 0.97 ? m.v * 0.5 : m.v;
    });
    // Suavizado suave para medir la "montaña" sin perder el pico
    const sm = v.map((x, i) => 0.25 * (v[i - 1] ?? x) + 0.5 * x + 0.25 * (v[i + 1] ?? x));
    // Prominencia: cuánto sobresale el pico sobre el valle más alto que lo separa de un pico mayor
    const prom = (i: number) => {
      let izq = v[i];
      for (let j = i - 1; j >= 0 && v[j] <= v[i]; j--) izq = Math.min(izq, v[j]);
      let der = v[i];
      for (let j = i + 1; j < N && v[j] <= v[i]; j++) der = Math.min(der, v[j]);
      return v[i] - Math.max(izq, der);
    };
    type Cand = { s: number; e: number; peak: number; rank: number };
    const cands: Cand[] = [];
    const ventana = (t: number) => {
      // el pico cae en el primer tercio del clip: el gancho sale rápido
      let s = Math.max(0, t - L * 0.33);
      let e = s + L;
      if (e > duration) {
        e = duration;
        s = Math.max(0, e - L);
      }
      return [s, e];
    };
    for (let i = 0; i < N; i++) {
      const izqV = v[i - 1] ?? -1;
      const derV = v[i + 1] ?? -1;
      if (!(v[i] > izqV && v[i] >= derV)) continue; // solo máximos locales
      const p = prom(i);
      if (p < 0.03) continue;
      // Interpolación parabólica: ubica el pico DENTRO del pedazo (los videos largos tienen pedazos de 40-80 s)
      let d = 0;
      if (i > 0 && i < N - 1) {
        const den = v[i - 1] - 2 * v[i] + v[i + 1];
        if (den < 0) d = Math.max(-0.5, Math.min(0.5, (0.5 * (v[i - 1] - v[i + 1])) / den));
      }
      const m = heat[i];
      const t = m.start + m.dur * (0.5 + d);
      const [s, e] = ventana(t);
      cands.push({ s, e, peak: t, rank: v[i] * 0.6 + sm[i] * 0.2 + p * 0.6 });
    }
    cands.sort((a, b) => b.rank - a.rank);
    const top = cands[0]?.rank || 1;
    const lejos = (c: Cand) => !picked.some((p) => Math.abs((p.peak ?? p.start_sec) - c.peak) < Math.max(L, heat[0].dur));
    for (const c of cands) {
      if (picked.length >= n) break;
      if (!free(c.s, c.e) || !lejos(c)) continue;
      picked.push({
        start_sec: r1(c.s),
        end_sec: r1(c.e),
        peak: r1(c.peak),
        score: Math.max(1, Math.min(100, Math.round((c.rank / top) * 100))),
        reason: "Lo más repetido",
        label: "",
      });
    }
    // Si pidieron más clips que picos: siguen los pedazos más vistos que no se pisen con los ya elegidos
    if (picked.length < n) {
      const resto = heat
        .map((m, i) => ({ i, t: m.start + m.dur / 2, val: v[i] }))
        .filter((x) => x.val >= 0.1)
        .sort((a, b) => b.val - a.val);
      const topv = Math.max(...v);
      for (const x of resto) {
        if (picked.length >= n) break;
        const [s, e] = ventana(x.t);
        if (!free(s, e)) continue;
        picked.push({
          start_sec: r1(s),
          end_sec: r1(e),
          peak: r1(x.t),
          score: Math.max(1, Math.min(70, Math.round((x.val / Math.max(topv, 0.01)) * 70))),
          reason: "Lo más repetido",
          label: "",
        });
      }
    }
  }

  // 2) Capítulos
  if (picked.length < n && chapters.length) {
    const need = n - picked.length;
    const step = chapters.length > need ? chapters.length / need : 1;
    const order: number[] = [];
    for (let x = 0; x < chapters.length && order.length < chapters.length; x += step) order.push(Math.floor(x));
    for (let i = 0; i < chapters.length; i++) if (!order.includes(i)) order.push(i);
    order.forEach((i) => {
      const ch = chapters[i];
      if (picked.length >= n) return;
      const next = chapters[i + 1]?.start ?? duration;
      const s = ch.start;
      const e = Math.min(s + L, next, duration);
      if (e - s < Math.min(5, L) || !free(s, e)) return;
      picked.push({ start_sec: r1(s), end_sec: r1(e), score: 60, reason: "Capítulo", label: ch.title.slice(0, 80) });
    });
  }

  // 3) Reparto parejo
  if (picked.length < n) {
    for (const k of [n, n * 2, n * 4]) {
      for (let i = 0; i < k && picked.length < n; i++) {
        const c = ((i + 0.5) / k) * duration;
        let s = Math.max(0, c - L / 2);
        const e = Math.min(duration, s + L);
        s = Math.max(0, e - L);
        if (!free(s, e)) continue;
        picked.push({ start_sec: r1(s), end_sec: r1(e), score: 30, reason: "Reparto parejo", label: "" });
      }
      if (picked.length >= n) break;
    }
  }

  // 4) Llenar el resto del video, uno detrás de otro (para "Todo el video" o números grandes)
  if (picked.length < n) {
    let s = introEnd;
    while (s + Math.min(5, L) <= duration && picked.length < n) {
      const e = Math.min(duration, s + L);
      if (free(s, e)) {
        picked.push({ start_sec: r1(s), end_sec: r1(e), score: 20, reason: "Parte del video", label: "" });
        s = e + 1;
      } else s += 1;
    }
  }

  picked.sort((a, b) => b.score - a.score || a.start_sec - b.start_sec);
  return picked.map((p, i) => ({
    ...p,
    label: p.label || (p.reason === "Lo más repetido" ? `🔥 Momento top ${i + 1}` : `Auto ${i + 1}`),
  }));
}

// Intro y patrocinios: SponsorBlock (gratis, comunidad) → capítulo "Intro" → primeros segundos
export async function findIntro(
  id: string,
  chapters: Chapter[],
  duration: number,
): Promise<{ introEnd: number; skips: [number, number][]; how: string }> {
  const skips: [number, number][] = [];
  let introEnd = 0;
  let how = "";
  try {
    const cats = encodeURIComponent(JSON.stringify(["intro", "sponsor", "selfpromo", "interaction"]));
    const r = await fetch(`https://sponsor.ajay.app/api/skipSegments?videoID=${id}&categories=${cats}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (r.ok) {
      const list = (await r.json()) as { category: string; segment: [number, number] }[];
      for (const it of list) {
        const [a, b] = it.segment;
        if (it.category === "intro" && a <= 10) {
          introEnd = Math.max(introEnd, b);
          how = "intro marcada por la comunidad";
        } else skips.push([a, b]);
      }
    }
  } catch {
    /* sin datos */
  }
  if (!introEnd && chapters.length > 1 && /intro|bienvenid|presentaci|opening|apertura/i.test(chapters[0].title)) {
    introEnd = chapters[1].start;
    how = `capítulo “${chapters[0].title.slice(0, 30)}”`;
  }
  if (!introEnd && duration > 180) {
    introEnd = duration > 1200 ? 45 : 20;
    how = `primeros ${introEnd}s`;
  }
  if (introEnd > duration * 0.25) introEnd = Math.min(60, duration * 0.1);
  return { introEnd: Math.round(introEnd * 10) / 10, skips, how };
}

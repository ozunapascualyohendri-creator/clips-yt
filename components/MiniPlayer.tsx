"use client";

// Vista previa del clip ahí mismo en la lista (sin subir al reproductor de arriba)
export default function MiniPlayer({ videoId, start, end }: { videoId: string; start: number; end: number }) {
  const src = `https://www.youtube-nocookie.com/embed/${videoId}?start=${Math.floor(start)}&end=${Math.ceil(
    end,
  )}&autoplay=1&playsinline=1&rel=0&modestbranding=1`;
  return (
    <div className="mt-2 overflow-hidden rounded-lg" style={{ aspectRatio: "16 / 9", background: "#000" }}>
      <iframe
        src={src}
        className="h-full w-full"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        title="Vista previa del clip"
      />
    </div>
  );
}

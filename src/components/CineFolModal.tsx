import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Clock, ExternalLink, Play, Clapperboard } from "lucide-react";
import {
  ADULT_VIDEOS,
  MINOR_VIDEOS,
  youtubeEmbedUrl,
  youtubeWatchUrl,
  type CineVideo,
} from "../lib/cinema";
import { cn } from "../lib/utils";

/**
 * Ciné FOL : galerie vidéo.
 *
 * Mêmes vidéos que l'application existante (adultes et enfants). Lecture
 * intégrée ; un lien direct est proposé en secours si l'intégration YouTube est
 * refusée (WebView, restriction d'intégration).
 */
export function CineFolModal({
  minor,
  onClose,
}: {
  minor: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const videos = minor ? MINOR_VIDEOS : ADULT_VIDEOS;
  const [category, setCategory] = useState<string | null>(null);
  const [playing, setPlaying] = useState<CineVideo | null>(null);

  const categories = useMemo(
    () => Array.from(new Set(videos.map((video) => video.category))),
    [videos],
  );

  const visible = category
    ? videos.filter((video) => video.category === category)
    : videos;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] overflow-y-auto bg-[#07040f]"
    >
      <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/5 p-2 text-slate-300 transition-colors hover:bg-white/10"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <span className="inline-flex items-center gap-2 rounded-full bg-orange-500/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-orange-300">
            <Clapperboard size={14} />
            {t("home.menu.cinema", "Ciné FOL")}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-display font-medium text-white sm:text-3xl">
          {t("cinema.title", "Ciné FOL")}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {t(
            "cinema.subtitle",
            "Des vidéos pour méditer, se détendre et grandir en famille.",
          )}
        </p>

        {/* Filtres par catégorie */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory(null)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              category === null
                ? "border-white bg-white text-slate-900"
                : "border-white/20 text-slate-300 hover:bg-white/5",
            )}
          >
            {t("cinema.all", "Tout")}
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                category === item
                  ? "border-white bg-white text-slate-900"
                  : "border-white/20 text-slate-300 hover:bg-white/5",
              )}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Lecteur */}
        {playing ? (
          <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-black">
            <div className="relative aspect-video w-full">
              <iframe
                key={playing.id}
                src={youtubeEmbedUrl(playing.youtubeId)}
                title={playing.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
              />
            </div>
            <div className="flex items-start justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{playing.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {playing.category} · {playing.duration}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <a
                  href={youtubeWatchUrl(playing.youtubeId)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/5"
                >
                  <ExternalLink size={12} />
                  YouTube
                </a>
                <button
                  type="button"
                  onClick={() => setPlaying(null)}
                  className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100"
                >
                  {t("common.close", "Fermer")}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Liste */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visible.map((video) => (
            <button
              key={video.id}
              type="button"
              onClick={() => setPlaying(video)}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] text-left transition-all hover:border-orange-400/50 active:scale-[0.99]"
            >
              <div className="relative aspect-video w-full bg-black">
                <img
                  src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
                  loading="lazy"
                />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-lg">
                    <Play size={18} fill="currentColor" />
                  </span>
                </span>
                <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  <Clock size={10} />
                  {video.duration}
                </span>
              </div>
              <div className="p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                  {video.category}
                </p>
                <p className="mt-1 text-sm font-semibold leading-snug text-white">
                  {video.title}
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                  {video.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

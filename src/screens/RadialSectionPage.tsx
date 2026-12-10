import { useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Award,
  Check,
  ChevronRight,
  Compass,
  Flame,
  Gem,
  Lightbulb,
  Sparkles,
  Star,
  Target,
  TrendingUp,
} from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { isMinorProfile, pathwayOf, type UserProfile } from "../lib/types";
import {
  RADIAL_SECTIONS,
  REFLECTION_PROMPTS,
  coachingTips,
  dimensionRows,
  earnedBadges,
  minorStats,
  pathwayStats,
  type RadialSectionId,
} from "../lib/sections";
import { GamificationWidget } from "../components/GamificationWidget";
import { cn } from "../lib/utils";

/**
 * Sections du menu radial.
 *
 * Sept sections qui n'existaient pas comme écrans dans l'application d'origine
 * (entrées de menu sans destination). Elles sont construites ici à partir des
 * seules données déjà présentes : progression Alpha/Oméga/enfant.
 */
export function RadialSectionPage({ section }: { section: RadialSectionId }) {
  const { t } = useTranslation();
  const { back, depth, navigate } = useRouter();
  const { profile } = useSession();

  const minor = isMinorProfile(profile);
  const mode = pathwayOf(profile);
  const contentPathway: "alpha" | "omega" =
    mode === "zoe" ? "omega" : "alpha";
  const stats = pathwayStats(profile, contentPathway);
  const minorState = minorStats(profile);
  const config = RADIAL_SECTIONS[section];

  const openDimension = (dimensionId: string) =>
    navigate("dimensionDetail", {
      pathway: contentPathway,
      dimension: dimensionId,
    });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="mx-auto w-full max-w-lg px-5 py-6 sm:px-8 sm:py-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={back}
            disabled={depth <= 1}
            className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:text-slate-900 disabled:opacity-40"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={20} />
          </button>
          <span className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 shadow-sm">
            {t(config.titleKey, config.titleFallback)}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900">
          {t(config.titleKey, config.titleFallback)}
        </h1>
        <p className="mt-2 text-slate-600">
          {t(config.subtitleKey, config.subtitleFallback)}
        </p>

        {section === "tresor" && (
          <TresorSection
            profile={profile}
            pathway={contentPathway}
            minor={minor}
            minorPercent={minorState.percent}
          />
        )}
        {section === "coaching" && (
          <CoachingSection profile={profile} pathway={contentPathway} />
        )}
        {section === "miroir" && <MiroirSection />}
        {section === "croissance" && (
          <CroissanceSection profile={profile} pathway={contentPathway} />
        )}
        {section === "tabernacle" && (
          <TabernacleSection
            profile={profile}
            pathway={contentPathway}
            onOpen={openDimension}
          />
        )}
        {section === "biozoe" && <BioZoeSection profile={profile} />}
        {section === "entrainement" && (
          <EntrainementSection
            profile={profile}
            pathway={contentPathway}
            onOpen={openDimension}
          />
        )}

        {section !== "tabernacle" && (
          <div className="mt-5 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <Flame size={12} className="text-gold-500" />
              {t("sections.weekly", "Cette semaine")} :{" "}
              {stats.weeklyDone} {t("sections.rounds", "tour(s)")}
            </div>
            <div className="mt-3">
              <GamificationWidget profile={profile} pathway={contentPathway} />
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

/* ───────────────────────────── Trésor ───────────────────────────────────── */

function TresorSection({
  profile,
  pathway,
  minor,
  minorPercent,
}: {
  profile: UserProfile | null;
  pathway: "alpha" | "omega";
  minor: boolean;
  minorPercent: number;
}) {
  const { t } = useTranslation();
  const stats = pathwayStats(profile, pathway);
  const badges = earnedBadges(profile, pathway);

  return (
    <div className="mt-5 space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label={t("sections.points", "Points")} value={String(stats.points)} icon={<Star size={16} />} />
        <Stat
          label={t("sections.roundsDone", "Tours faits")}
          value={`${stats.roundsDone}`}
          icon={<Target size={16} />}
        />
        <Stat
          label={t("sections.dimensionsDone", "Dimensions")}
          value={`${stats.dimensions}`}
          icon={<Gem size={16} />}
        />
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {t("sections.badges", "Récompenses")}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {badges.map((badge) => (
            <span
              key={badge.id}
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                badge.earned
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-400",
              )}
            >
              <Award size={12} />
              {badge.label}
            </span>
          ))}
        </div>
      </div>

      {minor && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {t("sections.minorProgress", "Activités enfant : {{percent}} %", {
            percent: minorPercent,
          })}
        </p>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-3 text-center shadow-sm">
      <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-gold-50 text-gold-600">
        {icon}
      </span>
      <p className="mt-1.5 text-lg font-bold text-slate-900">{value}</p>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
    </div>
  );
}

/* ───────────────────────────── Coaching ─────────────────────────────────── */

function CoachingSection({
  profile,
  pathway,
}: {
  profile: UserProfile | null;
  pathway: "alpha" | "omega";
}) {
  const { t } = useTranslation();
  const tips = coachingTips(profile, pathway);

  return (
    <div className="mt-5 space-y-3">
      {tips.map((tip, index) => (
        <motion.div
          key={tip.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
          className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Lightbulb size={16} className="text-gold-500" />
            {tip.title}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{tip.body}</p>
        </motion.div>
      ))}
      <p className="text-center text-[11px] text-slate-400">
        {t(
          "sections.coachingNote",
          "Ces repères s'adaptent à votre avancement : ils changeront au fil des tours.",
        )}
      </p>
    </div>
  );
}

/* ───────────────────────────── Miroir ───────────────────────────────────── */

function MiroirSection() {
  const { t } = useTranslation();
  const [current, setCurrent] = useState(0);

  return (
    <div className="mt-5 space-y-3">
      <div className="rounded-2xl border border-slate-100 bg-white p-5 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-slate-200 to-slate-300 text-slate-600">
          <Compass size={22} />
        </span>
        <p className="mt-3 text-base font-semibold leading-snug text-slate-900">
          {REFLECTION_PROMPTS[current % REFLECTION_PROMPTS.length]}
        </p>
        <p className="mt-2 text-[11px] text-slate-400">
          {t(
            "sections.miroirNote",
            "Prenez un instant pour y répondre en silence. Rien n'est enregistré.",
          )}
        </p>
        <button
          type="button"
          onClick={() => setCurrent((value) => value + 1)}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <Sparkles size={14} />
          {t("sections.anotherQuestion", "Autre question")}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── Croissance ─────────────────────────────────── */

function CroissanceSection({
  profile,
  pathway,
}: {
  profile: UserProfile | null;
  pathway: "alpha" | "omega";
}) {
  const { t } = useTranslation();
  const stats = pathwayStats(profile, pathway);

  return (
    <div className="mt-5 space-y-3">
      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {t("sections.global", "Progression globale")}
          </p>
          <span className="font-mono text-sm font-bold text-slate-800">
            {stats.percent}%
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${stats.percent}%` }}
            transition={{ duration: 0.8 }}
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
          />
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
          <TrendingUp size={14} className="text-emerald-500" />
          {t("sections.detail", "{{done}} tours terminés sur {{total}}", {
            done: stats.roundsDone,
            total: stats.roundsTotal,
          })}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          {t("sections.byDimension", "Par dimension")}
        </p>
        <div className="mt-2 space-y-2">
          {dimensionRows(profile, pathway).map((row) => (
            <div key={row.id} className="flex items-center gap-2">
              <span className="w-28 shrink-0 truncate text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                {row.label}
              </span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <span
                  className="block h-full rounded-full bg-emerald-400"
                  style={{ width: `${row.percent}%` }}
                />
              </span>
              <span className="w-9 shrink-0 text-right font-mono text-[10px] text-slate-400">
                {row.percent}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Tabernacle ─────────────────────────────────── */

function TabernacleSection({
  profile,
  pathway,
  onOpen,
}: {
  profile: UserProfile | null;
  pathway: "alpha" | "omega";
  onOpen: (dimensionId: string) => void;
}) {
  const { t } = useTranslation();
  const rows = dimensionRows(profile, pathway);

  return (
    <div className="mt-5 space-y-2">
      {rows.map((row) => (
        <button
          key={row.id}
          type="button"
          onClick={() => onOpen(row.id)}
          className="flex w-full items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 text-left shadow-sm transition-all hover:border-gold-400 active:scale-[0.99]"
        >
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
              row.percent === 100
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-100 text-slate-600",
            )}
          >
            {row.percent === 100 ? <Check size={16} /> : row.done}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold uppercase tracking-wide text-slate-800">
              {row.label}
            </span>
            <span className="block text-[11px] text-slate-400">
              {row.done}/4 ·{" "}
              {row.availableRound
                ? t("sections.nextRound", "Tour {{round}} disponible", {
                    round: row.availableRound,
                  })
                : t("sections.allDone", "Terminé")}
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-slate-300" />
        </button>
      ))}
    </div>
  );
}

/* ───────────────────────────── α-Ω ──────────────────────────────────────── */

function BioZoeSection({ profile }: { profile: UserProfile | null }) {
  const { t } = useTranslation();
  const { navigate } = useRouter();
  const alpha = pathwayStats(profile, "alpha");
  const omega = pathwayStats(profile, "omega");

  return (
    <div className="mt-5 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <PathwayCard
          title="αlpha"
          subtitle={t("sections.bio", "Bio — bien-être")}
          stats={alpha}
          onOpen={() => navigate("alphaMenu")}
        />
        <PathwayCard
          title="Ωmega"
          subtitle={t("sections.zoe", "Zoé — spirituel")}
          stats={omega}
          onOpen={() => navigate("omegaMenu")}
        />
      </div>
      <p className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-500">
        {t(
          "sections.biozoeNote",
          "Les deux parcours partagent la même grille de dimensions, avec des contenus différents. Vous pouvez changer de parcours à tout moment depuis l'accueil : les deux progressions sont conservées séparément.",
        )}
      </p>
    </div>
  );
}

function PathwayCard({
  title,
  subtitle,
  stats,
  onOpen,
}: {
  title: string;
  subtitle: string;
  stats: ReturnType<typeof pathwayStats>;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition-all hover:border-gold-400 active:scale-[0.99]"
    >
      <p className="text-lg font-display font-medium text-slate-900">{title}</p>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {subtitle}
      </p>
      <p className="mt-2 font-mono text-2xl font-bold text-slate-800">
        {stats.percent}%
      </p>
      <p className="text-[10px] text-slate-400">
        {stats.roundsDone}/{stats.roundsTotal}
      </p>
    </button>
  );
}

/* ────────────────────────── Entraînement ────────────────────────────────── */

function EntrainementSection({
  profile,
  pathway,
  onOpen,
}: {
  profile: UserProfile | null;
  pathway: "alpha" | "omega";
  onOpen: (dimensionId: string) => void;
}) {
  const { t } = useTranslation();
  const available = dimensionRows(profile, pathway).filter(
    (row) => row.availableRound !== null,
  );

  return (
    <div className="mt-5 space-y-2">
      {available.length === 0 ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {t(
            "sections.allDoneThisWeek",
            "Tous les tours disponibles ont été faits. Rendez-vous lundi pour la prochaine série.",
          )}
        </p>
      ) : (
        available.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => onOpen(row.id)}
            className="flex w-full items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 text-left shadow-sm transition-all hover:border-gold-400 active:scale-[0.99]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-50 text-purple-600">
              <Target size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold uppercase tracking-wide text-slate-800">
                {row.label}
              </span>
              <span className="block text-[11px] text-slate-400">
                {t("sections.nextRound", "Tour {{round}} disponible", {
                  round: row.availableRound,
                })}
              </span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-slate-300" />
          </button>
        ))
      )}
    </div>
  );
}

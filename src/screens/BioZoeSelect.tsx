import { useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Check, Loader2, Sparkles } from "lucide-react";
import { Button } from "../components/ui/Button";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { savePathway } from "../lib/auth";
import { cn } from "../lib/utils";

type Step = "intro" | "q1" | "q2" | "q3" | "result";
type Foundation =
  | "ancestors"
  | "allah"
  | "jesus"
  | "goddess"
  | "other"
  | "nothing";
type Acts238 = "repentance" | "baptism" | "spirit";

const FOUNDATIONS: Foundation[] = [
  "ancestors",
  "allah",
  "jesus",
  "goddess",
  "other",
  "nothing",
];
const ACTS238: Acts238[] = ["repentance", "baptism", "spirit"];

/**
 * Orientation à l'inscription : Bio (bien-être) ou Zoé (accompagnement
 * spirituel).
 *
 * Au départ, UNE SEULE étape : « En qui crois-tu ? » (q1). Les deux autres
 * étapes — Jésus comme chemin, vérité et vie (q2), puis Actes 2:38 (q3) — ne
 * sont posées qu'à ceux qui ont choisi Jésus-Christ. Objectif : ne pas imposer
 * un vocabulaire chrétien à tous (éviter les préjugés sur l'application) et
 * bien orienter ceux qui sont véritablement Zoé vers leur plate-forme.
 *
 * Règles (celles de l'application d'origine) :
 *   · q1 ≠ Jésus-Christ → Bio directement (q2 et q3 ne s'affichent pas) ;
 *   · q2 = Non → Bio ;
 *   · q3 : Repentance cochée → Zoé, sinon Bio.
 */
export function BioZoeSelect() {
  const { t } = useTranslation();
  const { replace } = useRouter();
  const { uid } = useSession();

  const [step, setStep] = useState<Step>("intro");
  const [foundation, setFoundation] = useState<Foundation | null>(null);
  const [jesusIsWay, setJesusIsWay] = useState<boolean | null>(null);
  const [acts238, setActs238] = useState<Acts238[]>([]);
  const [suggestedPathway, setSuggestedPathway] = useState<"bio" | "zoe">("bio");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleActs238 = (item: Acts238) => {
    setActs238((current) =>
      current.includes(item)
        ? current.filter((value) => value !== item)
        : [...current, item],
    );
  };

  const finish = async () => {
    if (isSaving) return;
    if (!uid) {
      // Session fermée entre-temps (réseau, compte supprimé…) : sans ce
      // message, le bouton semblait simplement « bloqué ».
      setError(
        t(
          "bioZoe.sessionExpired",
          "Votre session a expiré. Reconnectez-vous puis réessayez : votre parcours sera enregistré à la connexion.",
        ),
      );
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      await savePathway(uid, suggestedPathway);
      replace("home");
    } catch (saveError) {
      console.error("Enregistrement du parcours impossible:", saveError);
      setError(
        t(
          "bioZoe.saveFailed",
          "Enregistrement impossible. Vérifiez votre connexion puis réessayez.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  // La barre à 3 étapes n'apparaît qu'une fois Jésus-Christ choisi : au départ
  // il n'y a qu'une seule étape (q1), donc pas de barre.
  const progressIndex = step === "q1" ? 0 : step === "q2" ? 2 : step === "q3" ? 3 : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="w-full max-w-lg mx-auto px-6 py-8 sm:px-10 sm:py-12">
        {step === "intro" ? (
          <button
            type="button"
            onClick={() => replace("authSelect")}
            className="text-slate-400 hover:text-slate-900 transition-colors"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={26} />
          </button>
        ) : step !== "result" ? (
          <button
            type="button"
            onClick={() => setStep(step === "q3" ? "q2" : step === "q2" ? "q1" : "intro")}
            className="text-slate-400 hover:text-slate-900 transition-colors"
            aria-label={t("common.back", "Retour")}
          >
            <ArrowLeft size={26} />
          </button>
        ) : null}

        {step !== "result" && (
          <div className="mt-6 mb-2">
            <h2 className="text-3xl sm:text-4xl font-display font-medium text-slate-900 mb-2">
              {t("bioZoe.title", "Évaluation d'Orientation")}
            </h2>
            {progressIndex > 0 && (
              <div className="flex gap-2 mt-4">
                {[1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={cn(
                      "h-1.5 flex-1 rounded-full transition-colors",
                      index <= progressIndex ? "bg-gold-400" : "bg-slate-200",
                    )}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {step === "intro" && (
          <div className="space-y-5">
            <p className="text-slate-600 leading-relaxed">
              {t("bioZoe.subtitle", "")}
            </p>
            <p className="text-sm text-slate-500 leading-relaxed italic">
              {t("bioZoe.confidential", "")}
            </p>
            <Button
              size="lg"
              className="w-full h-14 text-lg"
              onClick={() => setStep("q1")}
            >
              {t("bioZoe.start", "Commencer le quiz")}
            </Button>
          </div>
        )}

        {step === "q1" && (
          <div className="space-y-3">
            <Question
              title={t("bioZoe.q1.title", "En qui crois-tu ?")}
              subtitle={t("bioZoe.q1.subtitle", "")}
            />
            {FOUNDATIONS.map((item) => (
              <Choice
                key={item}
                label={t(`bioZoe.q1.options.${item}`, item)}
                selected={foundation === item}
                onClick={() => {
                  setFoundation(item);
                  if (item === "jesus") {
                    // Jésus-Christ choisi : les deux autres étapes apparaissent.
                    setStep("q2");
                  } else {
                    // Une seule étape suffit : orientation directe vers Bio.
                    setSuggestedPathway("bio");
                    setStep("result");
                  }
                }}
              />
            ))}
          </div>
        )}

        {step === "q2" && (
          <div className="space-y-3">
            <Question
              title={t("bioZoe.q2.title", "")}
              subtitle={t("bioZoe.q2.subtitle", "")}
            />
            <Choice
              label={t("bioZoe.q2.yes", "Oui")}
              selected={jesusIsWay === true}
              onClick={() => {
                setJesusIsWay(true);
                setStep("q3");
              }}
            />
            <Choice
              label={t("bioZoe.q2.no", "Non")}
              selected={jesusIsWay === false}
              onClick={() => {
                setJesusIsWay(false);
                setSuggestedPathway("bio");
                setStep("result");
              }}
            />
          </div>
        )}

        {step === "q3" && (
          <div className="space-y-3">
            <Question
              title={t("bioZoe.q3.title", "")}
              subtitle={t("bioZoe.q3.subtitle", "")}
            />
            {ACTS238.map((item) => (
              <Choice
                key={item}
                label={t(`bioZoe.q3.${item}`, item)}
                selected={acts238.includes(item)}
                onClick={() => toggleActs238(item)}
              />
            ))}
            <Button
              size="lg"
              className="w-full h-14 text-lg mt-4"
              onClick={() => {
                // Même règle que l'application d'origine : la repentance
                // (Actes 2:38) est le signe du parcours Zoé ; sinon Bio.
                setSuggestedPathway(acts238.includes("repentance") ? "zoe" : "bio");
                setStep("result");
              }}
            >
              {t("common.next", "Suivant")}
            </Button>
          </div>
        )}

        {step === "result" && (
          <div className="space-y-5 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-tr from-gold-400 to-gold-500 flex items-center justify-center shadow-[0_0_20px_rgba(250,204,21,0.4)]">
              <Sparkles className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-medium text-slate-900">
              {t("bioZoe.result.title", "Profil d'Orientation Établi")}
            </h2>
            <p className="text-slate-600 leading-relaxed">
              {t("bioZoe.result.subtitle", "")}
            </p>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-sm p-5 text-left">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {t("bioZoe.result.pathway", "Parcours proposé")}
              </p>
              <p className="text-xl font-semibold text-slate-900">
                {suggestedPathway === "zoe"
                  ? t("home.pathwayZoe", "Zoé — accompagnement spirituel")
                  : t("home.pathwayBio", "Bio — accompagnement bien-être")}
              </p>
            </div>

            {error && (
              <p className="text-sm font-medium text-rose-600">{error}</p>
            )}

            <Button
              size="lg"
              className="w-full h-14 text-lg"
              onClick={() => void finish()}
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <Loader2 size={20} className="animate-spin mr-2" />
                  {t("common.loading", "Chargement...")}
                </>
              ) : (
                t("bioZoe.result.button", "Entrer dans le jeu")
              )}
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function Question({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-4">
      <h3 className="text-lg font-semibold text-slate-900 leading-snug">
        {title}
      </h3>
      {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
    </div>
  );
}

function Choice({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border text-left text-base transition-all active:scale-[0.99]",
        selected
          ? "bg-gold-50 border-gold-400 text-slate-900 font-semibold"
          : "bg-white border-slate-200 text-slate-700 hover:border-gold-300",
      )}
    >
      <span>{label}</span>
      {selected && <Check className="w-5 h-5 text-gold-500 shrink-0" />}
    </button>
  );
}

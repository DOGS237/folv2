import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Baby, User, ShieldAlert } from "lucide-react";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { rememberChildRegistrationIntent } from "../lib/pendingIntent";

/**
 * Choix « pour moi / pour mon enfant » avant l'inscription.
 *
 * Un compte enfant ne se crée que par un parent connecté : si la personne ne
 * l'est pas, on retient l'intention et on l'envoie se connecter.
 */
export function RegisterSelect() {
  const { t } = useTranslation();
  const { navigate, replace } = useRouter();
  const { status } = useSession();

  const handleAdult = () => navigate("adultRegister");

  /**
   * « Pour mon enfant » : un compte enfant ne se crée que par un parent
   * connecté. Déjà connecté → directement le formulaire enfant ; sinon on
   * retient l'intention et on passe par la connexion.
   */
  const handleChild = () => {
    if (status === "signedIn") {
      navigate("familyRegister");
      return;
    }
    rememberChildRegistrationIntent();
    navigate("login");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="w-full max-w-lg mx-auto px-6 py-8 sm:px-10 sm:py-12">
        <button
          type="button"
          onClick={() => replace("authSelect")}
          className="text-slate-400 hover:text-slate-900 transition-colors"
          aria-label={t("common.back", "Retour")}
        >
          <ArrowLeft size={26} />
        </button>

        <div className="mt-6 mb-8">
          <h2 className="text-3xl sm:text-4xl font-display font-medium text-slate-900 mb-2">
            {t("register.select.title", "Créer un compte")}
          </h2>
          <p className="text-slate-600">
            {t(
              "register.select.subtitle",
              "Choisissez pour qui vous créez ce compte.",
            )}
          </p>
        </div>

        <div className="space-y-4">
          <button
            type="button"
            onClick={handleAdult}
            className="w-full text-left p-5 rounded-2xl bg-white border border-slate-100 shadow-sm hover:border-gold-400 transition-all active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 mb-2">
              <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <User size={20} />
              </span>
              <span className="text-lg font-bold text-slate-800">
                {t("register.select.adult", "Pour moi")}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              {t(
                "register.select.adultDesc",
                "Compte adulte, avec accès complet à l'application.",
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={handleChild}
            className="w-full text-left p-5 rounded-2xl bg-white border border-slate-100 shadow-sm hover:border-gold-400 transition-all active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 mb-2">
              <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Baby size={20} />
              </span>
              <span className="text-lg font-bold text-slate-800">
                {t("register.select.child", "Pour mon enfant")}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              {t(
                "register.select.childDesc",
                "Compte enfant rattaché à votre compte et supervisé par vous.",
              )}
            </p>
          </button>
        </div>

        <div className="mt-6 flex items-start gap-2.5 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800">
          <ShieldAlert size={18} className="shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed">
            {t(
              "register.select.parentRequired",
              "Un compte enfant ne peut être créé que par un parent connecté : vous serez invité à vous connecter d'abord.",
            )}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

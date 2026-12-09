import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { Button } from "../components/ui/Button";
import { LanguageSwitcher } from "../components/ui/LanguageSwitcher";
import { useRouter } from "../lib/router";

const LOGO = "https://i.ibb.co/7NXK5W4F/Logo-Icone.png";

/**
 * Sélection d'entrée : créer un compte ou se connecter.
 * Aucune logique d'identité ici — c'est un simple aiguillage.
 */
export function AuthSelect() {
  const { t } = useTranslation();
  const { navigate } = useRouter();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 overflow-y-auto bg-white"
    >
      <div className="fixed inset-0 bg-[url('https://images.unsplash.com/photo-1499540633125-484965b60031?q=80&w=1200&auto=format&fit=crop')] bg-cover bg-center pointer-events-none" />
      <div className="fixed inset-0 bg-white/60 backdrop-blur-sm bg-gradient-to-t from-white via-white/80 to-transparent pointer-events-none" />

      <div className="relative z-10 w-full max-w-lg mx-auto flex flex-col items-center text-center justify-end sm:justify-center min-h-[100dvh] px-6 py-8 pb-12">
        <div className="absolute top-5 right-5">
          <LanguageSwitcher variant="light" />
        </div>

        <div className="w-full mb-10 sm:mb-16 mt-auto sm:mt-0 pt-16">
          <div className="mb-6 mx-auto h-28 w-28 sm:h-32 sm:w-32 flex items-center justify-center drop-shadow-[0_0_20px_rgba(250,204,21,0.2)]">
            <img
              src={LOGO}
              alt="Fontaine de Vie"
              className="w-full h-full object-contain"
            />
          </div>
          <h1 className="text-4xl sm:text-5xl font-display font-medium text-slate-900 mb-4 leading-tight">
            {t("auth.welcome", "Bienvenue dans la")} <br />
            <span className="text-gold-500 text-glow-gold">
              {t("auth.appName", "Fontaine De Vie")}
            </span>
          </h1>
          <p className="text-slate-600 font-sans text-lg sm:text-xl max-w-sm sm:max-w-md mx-auto">
            {t(
              "auth.subtitle",
              "une plateforme d'épanouissement de l'individu et de la communauté",
            )}
          </p>
        </div>

        <div className="space-y-4 w-full mt-auto sm:mt-0 shrink-0">
          <Button
            size="lg"
            className="w-full text-lg"
            onClick={() => navigate("registerSelect")}
          >
            {t("auth.createAccount", "Créer un compte")}
          </Button>
          <Button
            size="lg"
            variant="glass"
            className="w-full text-lg"
            onClick={() => navigate("login")}
          >
            {t("auth.alreadyHaveAccount", "J'ai déjà un compte")}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

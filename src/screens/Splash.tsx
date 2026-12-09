import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";

const LOGO = "https://i.ibb.co/7NXK5W4F/Logo-Icone.png";
const MIN_DISPLAY_MS = 900;

/**
 * Écran d'ouverture : affiche la marque, puis oriente vers le bon écran selon
 * la session — accueil si connecté, sélection d'entrée sinon.
 */
export function Splash() {
  const { t } = useTranslation();
  const { status, profile, profileReady } = useSession();
  const { replace } = useRouter();
  const [minDelayDone, setMinDelayDone] = useState(false);
  const navigated = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinDelayDone(true), MIN_DISPLAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (navigated.current || !minDelayDone) return;

    if (status === "loading") return;
    if (status === "signedIn" && !profileReady) return;

    navigated.current = true;
    if (status === "signedOut") {
      replace("authSelect");
    } else {
      // L'accueil choisit ses entrées selon le parcours : un compte enfant y
      // arrive aussi, avec son propre menu.
      replace("home");
    }
  }, [minDelayDone, status, profileReady, profile, replace]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b071e] text-white px-8"
    >
      <motion.img
        src={LOGO}
        alt="Fontaine de Vie"
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="w-28 h-28 object-contain drop-shadow-[0_0_30px_rgba(250,204,21,0.35)]"
      />
      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.6 }}
        className="mt-8 text-center font-display text-3xl tracking-[0.35em] text-gold-400 uppercase"
      >
        {t("splash.title", "Fontaine")}
      </motion.h1>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: 0.6 }}
        className="mt-1 text-center font-display text-xl tracking-[0.45em] text-slate-300 uppercase"
      >
        {t("splash.subtitle", "de Vie")}
      </motion.p>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="mt-12 h-1 w-32 overflow-hidden rounded-full bg-white/10"
      >
        <motion.div
          initial={{ x: "-100%" }}
          animate={{ x: "0%" }}
          transition={{ duration: 1.1, ease: "easeInOut" }}
          className="h-full w-full rounded-full bg-gradient-to-r from-gold-400 to-gold-500"
        />
      </motion.div>
    </motion.div>
  );
}

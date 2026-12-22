import { useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Lock, Mail, Loader2 } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import {
  authErrorKey,
  ensureUserProfile,
  sendPasswordReset,
  signInWithEmail,
} from "../lib/auth";
import { auth } from "../lib/firebase";
import { signInWithGoogleUniversal, describeGoogleAuthError } from "../lib/googleAuth";
import { FirebaseDomainErrorModal } from "../components/FirebaseDomainErrorModal";
import {
  clearChildRegistrationIntent,
  consumeChildRegistrationIntent,
} from "../lib/pendingIntent";

/**
 * Connexion : e-mail / mot de passe ou Google.
 *
 * Après succès, on lit le profil pour décider de l'espace à ouvrir : un compte
 * enfant va sur son menu, un adulte sur son accueil. Aucun état n'est recopié
 * en stockage local.
 */
export function Login() {
  const { t } = useTranslation();
  const { navigate, replace } = useRouter();
  const { uid } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showDomainModal, setShowDomainModal] = useState(false);

  const goAfterLogin = async () => {
    // Intention « créer un compte pour mon enfant » : on ouvre directement le
    // formulaire enfant après la connexion (et on consomme l'intention).
    const wantsChildRegistration = consumeChildRegistrationIntent();

    // L'accueil choisit ses entrées selon le parcours du profil (y compris
    // pour un compte enfant). Aucun état n'est recopié en stockage local.
    replace(wantsChildRegistration ? "familyRegister" : "home");
  };

  const handleEmailSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await signInWithEmail(email, password);
      // Un compte sans fiche (ancien compte Google, base partiellement vidée)
      // obtient sa fiche ici, sinon la session serait fermée comme « fantôme ».
      if (auth.currentUser) await ensureUserProfile(auth.currentUser);
      await goAfterLogin();
    } catch (signInError) {
      setError(t(authErrorKey(signInError)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const credential = await signInWithGoogleUniversal();
      await ensureUserProfile(credential.user);
      await goAfterLogin();
    } catch (googleError) {
      const described = describeGoogleAuthError(googleError, t);
      setError(described.message);
      if (described.isDomainError) setShowDomainModal(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError(t("login.errors.email", "Adresse e-mail invalide."));
      return;
    }
    try {
      await sendPasswordReset(email);
      setSuccess(
        t(
          "login.resetSent",
          "E-mail de réinitialisation envoyé. Vérifiez votre boîte de réception.",
        ),
      );
      setError(null);
    } catch {
      setError(t("login.errors.generic", "Une erreur est survenue."));
    }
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
            {t("login.title", "Bonjour")}
          </h2>
          <p className="text-slate-600">
            {t("login.subtitle", "Entrez vos identifiants pour continuer.")}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            {error}
          </div>
        )}
        {success && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
            {success}
          </div>
        )}

        <Button
          variant="outline"
          size="lg"
          className="w-full h-14 font-semibold text-slate-700 border-gold-400"
          disabled={isLoading}
          onClick={handleGoogleSignIn}
        >
          {t("login.google", "Google")}
        </Button>

        <div className="relative flex items-center my-7">
          <div className="flex-grow border-t border-slate-300" />
          <span className="flex-shrink-0 mx-4 text-slate-500 text-sm font-medium">
            {t("login.orLoginWith", "OU SE CONNECTER AVEC UN E-MAIL")}
          </span>
          <div className="flex-grow border-t border-slate-300" />
        </div>

        <form onSubmit={handleEmailSignIn} className="space-y-4">
          <Input
            placeholder={t("login.emailPlaceholder", "Adresse e-mail")}
            type="email"
            icon={<Mail size={22} />}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
            disabled={isLoading}
          />
          <Input
            placeholder={t("login.passwordPlaceholder", "Mot de passe")}
            type="password"
            icon={<Lock size={22} />}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            disabled={isLoading}
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-sm text-gold-500 hover:text-gold-600 transition-colors"
            >
              {t("login.forgotPassword", "Mot de passe oublié ?")}
            </button>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full h-14 text-lg"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 size={20} className="animate-spin mr-2" />
                {t("login.loading", "Connexion...")}
              </>
            ) : (
              t("login.signIn", "Se connecter")
            )}
          </Button>
        </form>

        <p className="mt-8 text-center text-slate-500 text-sm">
          {t("login.noAccountYet", "Vous n'avez pas encore de compte ?")}{" "}
          <button
            type="button"
            onClick={() => {
              clearChildRegistrationIntent();
              navigate("registerSelect");
            }}
            className="text-gold-500 hover:text-gold-600 font-semibold transition-colors"
          >
            {t("login.createAccount", "Créer un compte")}
          </button>
        </p>

        {uid && (
          <p className="mt-4 text-center text-[11px] font-mono text-slate-400 break-all">
            {uid}
          </p>
        )}
      </div>

      {showDomainModal && (
        <FirebaseDomainErrorModal onClose={() => setShowDomainModal(false)} />
      )}
    </motion.div>
  );
}

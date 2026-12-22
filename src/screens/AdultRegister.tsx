import { useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Loader2, Lock, Mail, Phone, User } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useRouter } from "../lib/router";
import { authErrorKey, ensureUserProfile, signUpAdult } from "../lib/auth";
import { signInWithGoogleUniversal, describeGoogleAuthError } from "../lib/googleAuth";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Inscription adulte : crée le compte Firebase puis sa fiche profil, en une
 * étape. Le parcours (Bio / Zoé) se choisit ensuite.
 */
export function AdultRegister() {
  const { t } = useTranslation();
  const { navigate, replace } = useRouter();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = (): string | null => {
    if (!firstName.trim() || !lastName.trim()) {
      return t("register.adult.errors.name", "Indiquez votre prénom et nom.");
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      return t("login.errors.email", "Adresse e-mail invalide.");
    }
    if (password.length < 6) {
      return t(
        "register.adult.errors.weakPassword",
        "Le mot de passe doit contenir au moins 6 caractères.",
      );
    }
    if (password !== confirm) {
      return t(
        "register.adult.errors.passwordMismatch",
        "Les deux mots de passe ne correspondent pas.",
      );
    }
    if (!acceptedTerms) {
      return t(
        "register.adult.errors.terms",
        "Vous devez accepter les conditions d'utilisation.",
      );
    }
    return null;
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isLoading) return;

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await signUpAdult({ firstName, lastName, email, phone, password });
      // Le compte et sa fiche existent : on choisit maintenant le parcours.
      replace("bioZoeSelect");
    } catch (registerError) {
      setError(t(authErrorKey(registerError)));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    try {
      const credential = await signInWithGoogleUniversal();
      // Un compte Google tout neuf n'a pas encore de fiche `users/{uid}` :
      // on la crée avant d'ouvrir le parcours, sinon la session est considérée
      // comme « fantôme » et fermée aussitôt.
      await ensureUserProfile(credential.user);
      replace("bioZoeSelect");
    } catch (googleError) {
      setError(describeGoogleAuthError(googleError, t).message);
    } finally {
      setIsLoading(false);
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
          onClick={() => replace("registerSelect")}
          className="text-slate-400 hover:text-slate-900 transition-colors"
          aria-label={t("common.back", "Retour")}
        >
          <ArrowLeft size={26} />
        </button>

        <div className="mt-6 mb-6">
          <h2 className="text-3xl sm:text-4xl font-display font-medium text-slate-900 mb-2">
            {t("register.adult.title", "Rejoignez la Famille")}
          </h2>
          <p className="text-slate-600">
            {t("register.adult.subtitle", "Créez votre compte Adulte")}
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            {error}
          </div>
        )}

        <Button
          variant="outline"
          size="lg"
          className="w-full h-14 font-semibold text-slate-700 border-gold-400"
          disabled={isLoading}
          onClick={handleGoogleRegister}
        >
          {t("register.adult.google", "Google")}
        </Button>

        <div className="relative flex items-center my-6">
          <div className="flex-grow border-t border-slate-300" />
          <span className="flex-shrink-0 mx-4 text-slate-500 text-xs font-medium">
            {t("register.adult.or", "OU S'INSCRIRE AVEC UN E-MAIL")}
          </span>
          <div className="flex-grow border-t border-slate-300" />
        </div>

        <form onSubmit={handleRegister} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Input
              placeholder={t("register.adult.firstName", "Prénom")}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              icon={<User size={20} />}
              autoComplete="given-name"
              disabled={isLoading}
              required
            />
            <Input
              placeholder={t("register.adult.lastName", "Nom")}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              autoComplete="family-name"
              disabled={isLoading}
              required
            />
          </div>
          <Input
            placeholder={t("register.adult.email", "Adresse e-mail")}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            icon={<Mail size={20} />}
            autoComplete="email"
            disabled={isLoading}
            required
          />
          <Input
            placeholder={t("register.adult.phone", "Numéro de téléphone")}
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            icon={<Phone size={20} />}
            autoComplete="tel"
            disabled={isLoading}
          />
          <Input
            placeholder={t("register.adult.password", "Mot de passe")}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            icon={<Lock size={20} />}
            autoComplete="new-password"
            disabled={isLoading}
            required
          />
          <Input
            placeholder={t(
              "register.adult.confirmPassword",
              "Confirmer le mot de passe",
            )}
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            icon={<Lock size={20} />}
            autoComplete="new-password"
            disabled={isLoading}
            required
          />

          <label className="flex items-start gap-3 pt-1 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => setAcceptedTerms(event.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-slate-300 accent-gold-500"
              disabled={isLoading}
            />
            <span>
              {t("register.adult.terms", "J'accepte les")}{" "}
              <span className="underline text-gold-600">
                {t("register.adult.termsLink", "Conditions d'utilisation")}
              </span>
            </span>
          </label>

          <Button
            type="submit"
            size="lg"
            className="w-full h-14 text-lg mt-2"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 size={20} className="animate-spin mr-2" />
                {t("register.adult.loading", "Création en cours...")}
              </>
            ) : (
              t("register.adult.create", "Créer le compte")
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          {t("auth.alreadyHaveAccount", "J'ai déjà un compte")} —{" "}
          <button
            type="button"
            onClick={() => navigate("login")}
            className="text-gold-500 hover:text-gold-600 font-semibold"
          >
            {t("login.signIn", "Se connecter")}
          </button>
        </p>
      </div>
    </motion.div>
  );
}

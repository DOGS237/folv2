import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Calendar,
  Check,
  Loader2,
  Lock,
  Mail,
  Search,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { createChildAccount, isAgeRangeAllowed } from "../lib/family";
import { ensureFamilyRoom } from "../lib/familyChat";
import { searchDirectory, type DirectoryUser } from "../lib/directory";
import { cn } from "../lib/utils";

// Âge minimum pour inscrire un compte enfant : 12 ans.
const AGE_RANGES = ["12-14 ans", "15-17 ans"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Inscription d'un enfant par un parent connecté.
 *
 * Le compte est créé dans une instance Firebase secondaire : la session du
 * parent n'est jamais remplacée. Un second parent peut être désigné, et
 * l'enfant sera alors rattaché aux deux.
 */
export function FamilyRegister() {
  const { t } = useTranslation();
  const { replace, back, depth } = useRouter();
  const { uid, profile } = useSession();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [ageRange, setAgeRange] = useState(AGE_RANGES[0]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [coParent, setCoParent] = useState<DirectoryUser | null>(null);
  const [coParentTerm, setCoParentTerm] = useState("");
  const [coParentResults, setCoParentResults] = useState<DirectoryUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; email: string } | null>(
    null,
  );

  // Recherche du second parent dans l'annuaire (adultes uniquement).
  useEffect(() => {
    const term = coParentTerm.trim();
    if (term.length < 2 || coParent) {
      setCoParentResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        setCoParentResults(await searchDirectory(term, uid ?? ""));
      } catch (searchError) {
        console.warn("Recherche du second parent impossible:", searchError);
        setCoParentResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [coParentTerm, coParent, uid]);

  const validate = (): string | null => {
    if (!firstName.trim() || !lastName.trim()) {
      return t("family.register.errors.name", "Indiquez le prénom et le nom.");
    }
    if (!isAgeRangeAllowed(ageRange)) {
      return t(
        "family.register.errors.ageTooYoung",
        "L'inscription d'un enfant est réservée aux 12 ans et plus.",
      );
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      return t("login.errors.email", "Adresse e-mail invalide.");
    }
    if (password.length < 6) {
      return t(
        "family.register.errors.weakPassword",
        "Le mot de passe doit contenir au moins 6 caractères.",
      );
    }
    return null;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!uid || isLoading) return;

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const result = await createChildAccount({
        parentUid: uid,
        parentEmail: profile?.email ?? null,
        firstName,
        lastName,
        ageRange,
        email,
        password,
        coParentUid: coParent?.uid ?? null,
      });
      setCreated({ name: result.childName, email: email.trim() });
      // Le salon familial est préparé tout de suite : l'enfant peut ainsi
      // écrire à tous les membres du groupe dès sa première connexion, sans
      // attendre que le parent ouvre le chat familial.
      try {
        await ensureFamilyRoom({
          ownerUid: uid,
          ownerName: profile?.user_name || "",
        });
      } catch (roomError) {
        console.warn("Préparation du salon familial impossible:", roomError);
      }
    } catch (createError: any) {
      const code = createError?.code ?? "";
      if (code === "auth/email-already-in-use") {
        setError(
          t(
            "family.register.errors.emailInUse",
            "Cette adresse e-mail est déjà utilisée par un autre compte.",
          ),
        );
      } else if (code === "auth/weak-password") {
        setError(
          t(
            "family.register.errors.weakPassword",
            "Le mot de passe doit contenir au moins 6 caractères.",
          ),
        );
      } else if (code === "family/age-too-young") {
        setError(
          t(
            "family.register.errors.ageTooYoung",
            "L'inscription d'un enfant est réservée aux 12 ans et plus.",
          ),
        );
      } else {
        console.error("Création du compte enfant impossible:", createError);
        setError(
          t(
            "family.register.errors.create",
            "Création impossible. Vérifiez la connexion et les règles Firestore.",
          ),
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!uid) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-brand-50 p-6">
        <p className="max-w-sm text-center text-slate-600">
          {t(
            "family.register.parentRequired",
            "Un compte enfant ne peut être créé que par un parent connecté.",
          )}
        </p>
      </div>
    );
  }

  if (created) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="absolute inset-0 overflow-y-auto bg-brand-50"
      >
        <div className="mx-auto w-full max-w-lg px-6 py-12 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <Check size={32} strokeWidth={2.4} />
          </div>
          <h1 className="mt-5 text-2xl font-display font-medium text-slate-900">
            {t("family.register.successTitle", "Compte créé")}
          </h1>
          <p className="mt-2 text-slate-600">
            {t(
              "family.register.successBody",
              "{{name}} peut maintenant se connecter avec cet e-mail et le mot de passe que vous avez choisi.",
              { name: created.name },
            )}
          </p>
          <p className="mt-2 font-mono text-xs text-slate-400">
            {created.email}
          </p>

          <div className="mt-8 space-y-3">
            <Button
              size="lg"
              className="w-full"
              onClick={() => replace("familyPage")}
            >
              {t("family.register.backToFamily", "Retour à l'espace Famille")}
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full"
              onClick={() => {
                setCreated(null);
                setFirstName("");
                setLastName("");
                setEmail("");
                setPassword("");
                setCoParent(null);
                setCoParentTerm("");
              }}
            >
              {t("family.register.registerAnother", "Inscrire un autre enfant")}
            </Button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 overflow-y-auto bg-brand-50"
    >
      <div className="mx-auto w-full max-w-lg px-6 py-6 sm:py-10">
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
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <UserPlus size={14} />
            {t("family.activities.register.title", "Inscrire un enfant")}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900">
          {t("family.register.title", "Nouveau compte enfant")}
        </h1>
        <p className="mt-2 text-slate-600">
          {t(
            "family.register.subtitle",
            "Vous restez connecté sur votre compte : l'enfant aura le sien.",
          )}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Input
              placeholder={t("family.register.firstName", "Prénom")}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              icon={<User size={20} />}
              disabled={isLoading}
              required
            />
            <Input
              placeholder={t("family.register.lastName", "Nom")}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              disabled={isLoading}
              required
            />
          </div>

          <div className="relative">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              <Calendar size={20} />
            </div>
            <select
              value={ageRange}
              onChange={(event) => setAgeRange(event.target.value)}
              disabled={isLoading}
              className="h-14 w-full appearance-none rounded-2xl border border-slate-200 bg-white pl-12 pr-4 text-base text-slate-900 shadow-sm focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-500/30"
            >
              {AGE_RANGES.map((range) => (
                <option key={range} value={range}>
                  {range}
                </option>
              ))}
            </select>
          </div>
          <p className="px-1 text-[11px] text-slate-500">
            {t(
              "family.register.ageHint",
              "Âge minimum pour un compte enfant : 12 ans.",
            )}
          </p>

          <Input
            placeholder={t("family.register.email", "Email de l'enfant")}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            icon={<Mail size={20} />}
            autoComplete="off"
            disabled={isLoading}
            required
          />
          <Input
            placeholder={t("family.register.password", "Mot de passe")}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            icon={<Lock size={20} />}
            autoComplete="new-password"
            disabled={isLoading}
            required
          />
          <p className="text-xs text-slate-400 font-mono">
            {t("family.register.passwordHint", "6 caractères minimum")}
          </p>

          {/* Second parent, facultatif */}
          <div className="space-y-2 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800">
                {t("family.register.coParentTitle", "Second parent")}
              </h2>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                {t("family.register.optional", "facultatif")}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
              {t(
                "family.register.coParentHint",
                "Désignez l'autre parent : l'enfant sera rattaché à vous deux.",
              )}
            </p>

            {coParent ? (
              <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
                <span className="flex-1 truncate text-sm font-semibold text-indigo-900">
                  {coParent.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCoParent(null);
                    setCoParentTerm("");
                  }}
                  className="shrink-0 rounded-full p-1.5 text-indigo-500 transition-colors hover:bg-indigo-100"
                  aria-label={t("family.register.coParentRemove", "Retirer")}
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 focus-within:border-gold-500">
                  <Search size={18} className="shrink-0 text-slate-400" />
                  <input
                    value={coParentTerm}
                    onChange={(event) => setCoParentTerm(event.target.value)}
                    placeholder={t(
                      "family.register.coParentSearch",
                      "Rechercher par nom…",
                    )}
                    disabled={isLoading}
                    className="w-full bg-transparent py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  {isSearching && (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" />
                  )}
                </div>
                {coParentResults.length > 0 && (
                  <div className="max-h-44 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                    {coParentResults.map((person) => (
                      <button
                        key={person.uid}
                        type="button"
                        onClick={() => {
                          setCoParent(person);
                          setCoParentResults([]);
                          setCoParentTerm("");
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-slate-50",
                        )}
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold uppercase text-indigo-600">
                          {person.name.trim().charAt(0) || "?"}
                        </span>
                        <span className="truncate text-sm font-medium text-slate-800">
                          {person.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="mt-2 h-14 w-full text-lg"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader2 size={20} className="mr-2 animate-spin" />
                {t("family.register.creating", "Création du compte...")}
              </>
            ) : (
              t("family.register.submit", "Créer le compte")
            )}
          </Button>
        </form>
      </div>
    </motion.div>
  );
}

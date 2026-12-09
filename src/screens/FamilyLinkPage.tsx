import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  Link2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "../components/ui/Button";
import { useRouter } from "../lib/router";
import { useSession } from "../lib/session";
import { listChildren } from "../lib/family";
import {
  attachChildWithCode,
  createFamilyLink,
  getFamilyLink,
  revokeFamilyLink,
} from "../lib/familyLinks";
import type { FamilyChildLink } from "../lib/types";
import { cn } from "../lib/utils";

/**
 * Rattachement d'un second parent à un enfant déjà inscrit.
 *
 * Deux usages sur le même écran, car ils concernent deux personnes du même
 * parcours :
 *  · le parent d'origine génère un code pour un de ses enfants ;
 *  · le second parent saisit ce code : l'enfant lui est rattaché.
 */
export function FamilyLinkPage() {
  const { t } = useTranslation();
  const { back, depth } = useRouter();
  const { uid } = useSession();

  const [children, setChildren] = useState<FamilyChildLink[]>([]);
  const [isLoadingChildren, setIsLoadingChildren] = useState(true);
  const [selectedChild, setSelectedChild] = useState<FamilyChildLink | null>(
    null,
  );
  const [token, setToken] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  const [code, setCode] = useState("");
  const [isAttaching, setIsAttaching] = useState(false);
  const [attachedName, setAttachedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      try {
        setChildren(await listChildren(uid));
      } catch (loadError) {
        console.error("Lecture des enfants impossible:", loadError);
      } finally {
        setIsLoadingChildren(false);
      }
    })();
  }, [uid]);

  const handleCreate = async () => {
    if (!selectedChild || !uid || isCreating) return;
    setIsCreating(true);
    setError(null);
    setCopied(false);
    try {
      setToken(
        await createFamilyLink({
          childUid: selectedChild.memberUid || selectedChild.childUid,
          childName: selectedChild.childName,
          fromParentUid: uid,
        }),
      );
    } catch (createError) {
      console.error("Création du code impossible:", createError);
      setError(
        t(
          "familyLink.createFailed",
          "Création du code impossible. Vérifiez que les règles Firestore sont publiées.",
        ),
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopy = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(
        t("familyLink.copyFailed", "Copie impossible : notez le code à la main."),
      );
    }
  };

  const handleRevoke = async () => {
    if (!token) return;
    try {
      await revokeFamilyLink(token);
    } catch (revokeError) {
      console.warn("Révocation impossible:", revokeError);
    }
    setToken(null);
  };

  const handleAttach = async () => {
    if (!uid || !code.trim() || isAttaching) return;
    setIsAttaching(true);
    setError(null);
    setAttachedName(null);
    try {
      const link = await getFamilyLink(code);
      if (!link) throw Object.assign(new Error("not found"), { code: "familyLink/not-found" });
      const result = await attachChildWithCode({ token: code, parentUid: uid });
      setCode("");
      setAttachedName(result.childName);
    } catch (attachError: any) {
      setError(
        attachError?.code === "familyLink/not-found"
          ? t("familyLink.codeInvalid", "Code inconnu ou expiré.")
          : t(
              "familyLink.attachFailed",
              "Rattachement impossible : cet enfant est peut-être déjà rattaché à votre compte.",
            ),
      );
    } finally {
      setIsAttaching(false);
    }
  };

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
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700">
            <Link2 size={14} />
            {t("familyLink.title", "Rattacher un parent")}
          </span>
        </div>

        <h1 className="mt-5 text-3xl font-display font-medium text-slate-900">
          {t("familyLink.title", "Rattacher un parent")}
        </h1>
        <p className="mt-2 text-slate-600">
          {t(
            "familyLink.subtitle",
            "Reliez un enfant déjà inscrit à un second parent, avec un code.",
          )}
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-medium text-rose-700">
            {error}
          </div>
        )}
        {attachedName && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
            <Check size={16} className="mt-0.5 shrink-0" />
            <span>
              {t(
                "familyLink.attached",
                "{{name}} est maintenant rattaché à votre compte : vous le retrouvez dans « Ma famille ».",
                { name: attachedName },
              )}
            </span>
          </div>
        )}

        {/* 1. Parent d'origine : émettre un code */}
        <div className="mt-5 space-y-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <Users className="h-5 w-5 text-indigo-500" />
            {t("familyLink.giveTitle", "Mon enfant est chez moi")}
          </h2>
          <p className="text-xs leading-relaxed text-slate-500">
            {t(
              "familyLink.giveHint",
              "Choisissez l'enfant, générez un code, et transmettez-le à l'autre parent. Le code est valable 7 jours.",
            )}
          </p>

          {isLoadingChildren ? (
            <div className="flex justify-center py-3">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            </div>
          ) : children.length === 0 ? (
            <p className="text-sm text-slate-500">
              {t(
                "familyLink.noChildren",
                "Aucun enfant rattaché à votre compte. Inscrivez d'abord un enfant.",
              )}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {children.map((child) => (
                <button
                  key={child.childUid}
                  type="button"
                  onClick={() => {
                    setSelectedChild(child);
                    setToken(null);
                    setCopied(false);
                    setError(null);
                  }}
                  className={cn(
                    "rounded-xl border px-3.5 py-2 text-sm font-semibold transition-all",
                    selectedChild?.childUid === child.childUid
                      ? "border-indigo-400 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 bg-white text-slate-700 hover:border-gold-400",
                  )}
                >
                  {child.childName}
                </button>
              ))}
            </div>
          )}

          {selectedChild && !token && (
            <Button
              size="lg"
              className="h-12 w-full"
              onClick={() => void handleCreate()}
              disabled={isCreating}
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("familyLink.creating", "Création…")}
                </>
              ) : (
                t("familyLink.create", "Générer un code pour {{name}}", {
                  name: selectedChild.childName,
                })
              )}
            </Button>
          )}

          {token && (
            <div className="space-y-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {t("familyLink.code", "Code de rattachement")}
                </p>
                <p className="font-mono text-2xl tracking-[0.25em] text-slate-800">
                  {token}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="h-11 flex-1"
                  onClick={() => void handleCopy()}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  {copied
                    ? t("familyLink.copied", "Copié !")
                    : t("familyLink.copy", "Copier le code")}
                </Button>
                <button
                  type="button"
                  onClick={() => void handleRevoke()}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                >
                  {t("familyLink.revoke", "Révoquer")}
                </button>
              </div>
              <p className="text-[10px] text-slate-400">
                {t(
                  "familyLink.validity",
                  "Valable 7 jours, réutilisable, révocable à tout moment.",
                )}
              </p>
            </div>
          )}
        </div>

        {/* 2. Second parent : saisir le code */}
        <div className="mt-5 space-y-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            {t("familyLink.receiveTitle", "Je suis l'autre parent")}
          </h2>
          <p className="text-xs leading-relaxed text-slate-500">
            {t(
              "familyLink.receiveHint",
              "Saisissez le code reçu : l'enfant sera rattaché à votre compte.",
            )}
          </p>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder={t("familyLink.placeholder", "Ex : K7MPQR4T")}
              autoCapitalize="characters"
              autoCorrect="off"
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 font-mono text-sm tracking-widest text-slate-800 placeholder:tracking-normal placeholder:text-slate-400 focus:border-gold-500 focus:outline-none"
            />
            <Button
              size="lg"
              className="h-11 px-5"
              onClick={() => void handleAttach()}
              disabled={!code.trim() || isAttaching}
            >
              {isAttaching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                t("familyLink.attach", "Rattacher")
              )}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

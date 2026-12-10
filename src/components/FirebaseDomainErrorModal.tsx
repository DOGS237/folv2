import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, X } from "lucide-react";
import { Button } from "./ui/Button";

/**
 * Aide au déploiement : domaine non autorisé dans Firebase.
 *
 * Erreur fréquente après un déploiement : Google Sign-In et certains flux
 * d'authentification refusent un domaine absent de la liste. Ce panneau donne la
 * marche à suivre et le domaine exact à ajouter.
 */
export function FirebaseDomainErrorModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const domain =
    typeof window !== "undefined" ? window.location.hostname : "exemple.com";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(domain);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // sans conséquence
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-900/60 p-3 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            {t("firebaseError.domainTitle", "Domaine non autorisé")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700"
            aria-label={t("common.close", "Fermer")}
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-600">
          {t(
            "firebaseError.domainBody",
            "Ce domaine doit être ajouté aux domaines autorisés du projet Firebase, sinon la connexion Google est refusée.",
          )}
        </p>

        <ol className="mt-4 space-y-2 text-sm text-slate-700">
          <li>
            1. {t("firebaseError.step1", "Ouvrir la console Firebase → Authentication →")}{" "}
            <strong>Settings</strong>
          </li>
          <li>
            2. {t("firebaseError.step2", "Onglet « Authorized domains » → Ajouter un domaine")}
          </li>
          <li>3. {t("firebaseError.step3", "Coller le domaine ci-dessous, puis enregistrer")}</li>
        </ol>

        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <code className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-800">
            {domain}
          </code>
          <button
            type="button"
            onClick={() => void copy()}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            <Copy size={12} />
            {copied ? t("familyChat.copied", "Copié !") : t("common.copy", "Copier")}
          </button>
        </div>

        <Button size="lg" className="mt-5 h-12 w-full" onClick={onClose}>
          {t("common.close", "Fermer")}
        </Button>
      </div>
    </div>
  );
}

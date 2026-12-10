import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Loader2, X } from "lucide-react";
import { db } from "../lib/firebase";
import { useSession } from "../lib/session";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";

/**
 * Édition du profil : nom, téléphone, photo.
 *
 * Écriture EXPLICITE des seuls champs modifiés sur `users/{uid}` — jamais de
 * recopie d'un état local. La photo est une URL : le téléversement de fichiers
 * nécessiterait le forfait Blaze.
 */
export function ProfileEditModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { uid, profile } = useSession();

  const [userName, setUserName] = useState("");
  const [phone, setPhone] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setUserName(
      profile?.user_name ||
        [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
        "",
    );
    setPhone(profile?.user_phone || "");
    setPhotoUrl(profile?.user_photo_url || "");
  }, [profile]);

  const save = async () => {
    if (!uid || isSaving) return;
    if (!userName.trim()) {
      setError(t("profileEdit.nameRequired", "Indiquez votre nom."));
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const parts = userName.trim().split(/\s+/);
      await setDoc(
        doc(db, "users", uid),
        {
          user_name: userName.trim(),
          first_name: parts[0] ?? "",
          last_name: parts.slice(1).join(" ") || "",
          user_phone: phone.trim() || null,
          user_photo_url: photoUrl.trim() || null,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      setSaved(true);
      window.setTimeout(onClose, 700);
    } catch (saveError) {
      console.error("Enregistrement du profil impossible:", saveError);
      setError(
        t(
          "profileEdit.saveFailed",
          "Enregistrement impossible. Vérifiez votre connexion.",
        ),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-end justify-center bg-slate-900/60 p-3 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            {t("home.editProfile", "Modifier mon profil")}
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

        {error && (
          <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs font-medium text-rose-700">
            {error}
          </p>
        )}
        {saved && (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-medium text-emerald-800">
            {t("common.success", "Enregistré.")}
          </p>
        )}

        <div className="mt-4 space-y-3">
          <Input
            placeholder={t("register.adult.fullName", "Nom complet")}
            value={userName}
            onChange={(event) => setUserName(event.target.value)}
            disabled={isSaving}
          />
          <Input
            placeholder={t("register.adult.phone", "Numéro de téléphone")}
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            disabled={isSaving}
          />
          <Input
            placeholder={t(
              "profileEdit.photoUrl",
              "Adresse d'une image (URL)",
            )}
            value={photoUrl}
            onChange={(event) => setPhotoUrl(event.target.value)}
            disabled={isSaving}
          />
          {photoUrl.trim() && (
            <div className="flex items-center gap-3">
              <img
                src={photoUrl.trim()}
                alt=""
                className="h-12 w-12 rounded-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
              <span className="text-[11px] text-slate-400">
                {t("profileEdit.preview", "Aperçu de la photo")}
              </span>
            </div>
          )}
        </div>

        <Button
          size="lg"
          className="mt-5 h-12 w-full"
          onClick={() => void save()}
          disabled={isSaving}
        >
          {isSaving ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            t("common.save", "Enregistrer")
          )}
        </Button>
      </div>
    </div>
  );
}

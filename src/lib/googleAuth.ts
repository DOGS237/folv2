/**
 * Connexion Google universelle : web et natif.
 *
 * Pourquoi deux chemins ?
 *  - Web (npm run dev, Netlify) : on utilise le SDK JS Firebase → signInWithPopup.
 *    C'est la voie la mieux supportée dans un navigateur.
 *  - Android / iOS (WebView Capacitor) : les popups ne fonctionnent pas dans une
 *    WebView, il faut le plugin natif @capacitor-firebase/authentication, puis
 *    échanger l'idToken Google contre une session Firebase.
 */
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  type UserCredential,
} from "firebase/auth";
import { auth } from "./firebase";
import type { TFunction } from "i18next";

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Lance le flux Google approprié à la plateforme et renvoie le résultat Firebase.
 * En cas d'échec, l'erreur porte un `code` Firebase standard (ex. auth/popup-blocked).
 */
export async function signInWithGoogleUniversal(): Promise<UserCredential> {
  // ── Natif : plugin Capacitor (popup impossible en WebView) ──────────────
  if (isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) {
      throw Object.assign(new Error("Google n'a renvoyé aucun jeton (idToken)."), {
        code: "auth/missing-id-token",
      });
    }
    return signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  }

  // ── Web : SDK JS Firebase (popup) ───────────────────────────────────────
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}

/**
 * Traduit une erreur d'authentification Google en message clair.
 * Retourne aussi le code brut pour permettre un traitement spécifique
 * (par ex. auth/unauthorized-domain ouvre la modale de configuration).
 */
export function describeGoogleAuthError(
  err: unknown,
  t: TFunction,
): { message: string; code: string; isDomainError: boolean } {
  const code = (err as { code?: string })?.code || "";
  const raw = `${code} ${(err as { message?: string })?.message || ""}`;

  // ── Signature de l'application refusée par Google ────────────────────────
  // Erreur 10 (« DEVELOPER_ERROR »). Cause de loin la plus fréquente : une
  // application installée depuis le Play Store est RE-SIGNÉE par Google. Son
  // empreinte SHA-1 n'est donc plus celle du keystore utilisé pour construire
  // l'APK, et si cette empreinte n'est pas déclarée dans Firebase, Google
  // refuse la connexion. Le symptôme typique : ça marche avec l'APK installé
  // à la main, et pas avec la version du Play Store.
  if (
    code === "10" ||
    raw.includes("DEVELOPER_ERROR") ||
    raw.includes("ApiException: 10")
  ) {
    return {
      code: code || "10",
      isDomainError: false,
      message: t(
        "login.errors.googleSignature",
        "Google refuse la signature de cette application. Une version installée depuis le Play Store est re-signée par Google : son empreinte SHA-1 doit être ajoutée dans Firebase (Paramètres du projet → votre application Android → Ajouter une empreinte), puis google-services.json doit être téléchargé à nouveau et l'application reconstruite.",
      ),
    };
  }

  // Code 12501 : l'utilisateur a fermé la fenêtre Google.
  if (code === "12501" || raw.includes("SIGN_IN_CANCELLED")) {
    return {
      code: code || "12501",
      isDomainError: false,
      message: t("login.errors.googleCancelled", "Connexion Google annulée."),
    };
  }

  // Code 12500 : échec générique côté service Google.
  if (code === "12500" || raw.includes("SIGN_IN_FAILED")) {
    return {
      code: code || "12500",
      isDomainError: false,
      message: t(
        "login.errors.googleFailed",
        "Google a refusé la connexion. Vérifiez la configuration de l'application Android dans Firebase.",
      ),
    };
  }

  switch (code) {
    case "auth/unauthorized-domain":
      return {
        code,
        isDomainError: true,
        message: t(
          "login.errors.domainNotConfigured",
          "Domaine non configuré dans Firebase. Cliquez pour configurer.",
        ),
      };
    case "auth/operation-not-allowed":
      return {
        code,
        isDomainError: false,
        message: t(
          "login.errors.googleNotEnabled",
          "La connexion Google n'est pas activée dans la console Firebase (Authentication → Sign-in method → Google).",
        ),
      };
    case "auth/popup-blocked":
      return {
        code,
        isDomainError: false,
        message: t(
          "login.errors.popupBlocked",
          "La fenêtre Google a été bloquée par le navigateur. Autorisez les pop-ups puis réessayez.",
        ),
      };
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return {
        code,
        isDomainError: false,
        message: t("login.errors.popupClosed", "Connexion annulée. Réessayez."),
      };
    case "auth/network-request-failed":
      return {
        code,
        isDomainError: false,
        message: t(
          "login.errors.network",
          "Problème de connexion réseau. Vérifiez votre connexion internet.",
        ),
      };
    case "auth/missing-id-token":
      return {
        code,
        isDomainError: false,
        message: t(
          "login.errors.googleToken",
          "Google n'a pas renvoyé de jeton d'authentification. Réessayez.",
        ),
      };
    default:
      return {
        code,
        isDomainError: false,
        // On affiche le code brut : sans lui, un échec non répertorié est
        // impossible à diagnostiquer depuis le téléphone.
        message: code
          ? t(
              "login.errors.genericWithCode",
              "Échec de la connexion Google ({{code}}). Réessayez.",
              { code },
            )
          : t("login.errors.generic"),
      };
  }
}

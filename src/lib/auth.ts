/**
 * Authentification et écriture du profil.
 *
 * ⚠️ Principe de FOLV2 : le profil (`users/{uid}`) est écrit EXPLICITEMENT, ici,
 *    avec les champs que l'on veut poser. Aucune autre couche ne recopie
 *    automatiquement un état local dans la base — c'est ce qui corrompait les
 *    comptes de la version précédente.
 */
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { UserMode, UserProfile } from "./types";

/** Erreur Firebase → clé de traduction (`login.errors.*`). */
export function authErrorKey(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/invalid-email":
      return "login.errors.email";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "login.errors.invalid";
    case "auth/email-already-in-use":
      return "register.adult.errors.emailInUse";
    case "auth/weak-password":
      return "register.adult.errors.weakPassword";
    case "auth/network-request-failed":
      return "login.errors.network";
    case "auth/popup-blocked":
      return "login.errors.popupBlocked";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "login.errors.popupClosed";
    default:
      return "login.errors.generic";
  }
}

/** Lecture du profil. Renvoie `null` si le document n'existe pas. */
export async function loadProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? (snapshot.data() as UserProfile) : null;
}

/**
 * Garantit qu'un compte connecté possède sa fiche `users/{uid}`.
 *
 * Les comptes créés via Google (et d'anciens comptes) n'ont pas de fiche : sans
 * elle, l'application les prend pour des « comptes fantômes » et ferme la
 * session au lieu de les laisser entrer. On la crée ici à partir des
 * informations du compte Firebase. Renvoie `true` si la fiche a été créée.
 */
export async function ensureUserProfile(user: User): Promise<boolean> {
  const reference = doc(db, "users", user.uid);
  const snapshot = await getDoc(reference);
  if (snapshot.exists()) return false;

  const fullName = (user.displayName || "").trim();
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = parts.shift() ?? "";
  const lastName = parts.join(" ");

  await setDoc(
    reference,
    {
      first_name: firstName,
      last_name: lastName,
      user_name: fullName || user.email || "",
      email: user.email || "",
      user_phone: null,
      isMinor: false,
      created_at: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  return true;
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<string> {
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );
  return credential.user.uid;
}

/** Crée le compte ET sa fiche profil, en une fois. */
export async function signUpAdult(params: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<string> {
  const firstName = params.firstName.trim();
  const lastName = params.lastName.trim();
  const fullName = `${firstName} ${lastName}`.trim();

  const credential = await createUserWithEmailAndPassword(
    auth,
    params.email.trim(),
    params.password,
  );
  const { uid } = credential.user;

  if (fullName) {
    await updateProfile(credential.user, { displayName: fullName }).catch(
      (error) => console.warn("Nom d'affichage non enregistré:", error),
    );
  }

  // Fiche profil : champs d'identité uniquement. `isMinor: false` est posé
  // explicitement — et jamais `role`, qui n'appartient qu'aux comptes enfants.
  await setDoc(
    doc(db, "users", uid),
    {
      first_name: firstName,
      last_name: lastName,
      user_name: fullName,
      email: params.email.trim(),
      user_phone: params.phone.trim() || null,
      isMinor: false,
      created_at: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  return uid;
}

/** Enregistre le parcours choisi sur la fiche du compte connecté. */
export async function savePathway(uid: string, mode: UserMode): Promise<void> {
  await setDoc(
    doc(db, "users", uid),
    {
      user_mode: mode,
      selected_pathway: mode,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

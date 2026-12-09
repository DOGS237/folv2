/**
 * Initialisation Firebase de FOLV2.
 *
 * ⚠️ Règle d'architecture de cette version : AUCUNE synchronisation automatique
 *    entre le stockage local et Firestore. C'est cette synchronisation
 *    silencieuse qui, dans la version précédente, recopiait sur un compte le
 *    statut et le nom du compte précédent de l'appareil (adultes transformés en
 *    comptes enfants, noms d'enfants affichés pour des adultes…).
 *
 *    Ici, le document `users/{uid}` est LA source de vérité du profil. Le
 *    stockage local ne garde que des préférences d'interface, jamais l'identité.
 */
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import appletConfig from "../../firebase-applet-config.json";

const env =
  (import.meta as unknown as {
    env?: Record<string, string | undefined>;
  }).env || {};

/** Même projet que l'application précédente : les données sont partagées. */
export const firebaseConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId,
  appId: env.VITE_FIREBASE_APP_ID || appletConfig.appId,
  apiKey: env.VITE_FIREBASE_API_KEY || appletConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain,
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket,
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId,
};

const databaseId =
  env.VITE_FIREBASE_DATABASE_ID ||
  (appletConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  "(default)";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const isDefaultDatabase =
  !databaseId || databaseId === "default" || databaseId === "(default)";

export const db = isDefaultDatabase
  ? getFirestore(app)
  : getFirestore(app, databaseId);

/**
 * Espace Famille — données.
 *
 * Deux responsabilités :
 *  1. lire les enfants rattachés à un parent (`families/{parentUid}/children`) ;
 *  2. créer un compte enfant SANS toucher à la session du parent.
 *
 * ⚠️ Création d'un enfant : on utilise une instance Firebase SECONDAIRE.
 *    `createUserWithEmailAndPassword` sur l'instance principale remplacerait la
 *    session du parent par celle de l'enfant — c'est ce qui, dans la version
 *    précédente, faisait basculer le parent dans le compte de son enfant.
 *    Avec une instance à part, le parent reste connecté, et l'écriture du lien
 *    familial se fait « en tant que l'enfant », comme l'exigent les règles.
 */
import { deleteApp, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  signOut as firebaseSignOut,
} from "firebase/auth";
import {
  collection,
  doc,
  getDocs,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db, firebaseConfig } from "./firebase";
import type { FamilyChildLink } from "./types";

export const FAMILIES_COLLECTION = "families";

/** Âge minimum pour inscrire un compte enfant. */
export const MINOR_MIN_AGE = 12;

/**
 * La tranche d'âge (« 12-14 ans ») correspond-elle à un enfant de 12 ans ou
 * plus ? Le nombre de départ de la tranche fait foi.
 */
export function isAgeRangeAllowed(ageRange: string): boolean {
  const match = /^\s*(\d+)/.exec(ageRange ?? "");
  if (!match) return false;
  return Number(match[1]) >= MINOR_MIN_AGE;
}

/** Enfants rattachés à ce parent. */
export async function listChildren(
  parentUid: string,
): Promise<FamilyChildLink[]> {
  const snapshot = await getDocs(
    collection(db, FAMILIES_COLLECTION, parentUid, "children"),
  );
  return snapshot.docs.map((entry) => entry.data() as FamilyChildLink);
}

/** Écoute les enfants rattachés à ce parent. */
export function subscribeToChildren(
  parentUid: string,
  callback: (children: FamilyChildLink[]) => void,
  onError?: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, FAMILIES_COLLECTION, parentUid, "children"),
    (snapshot) => {
      callback(snapshot.docs.map((entry) => entry.data() as FamilyChildLink));
    },
    (error) => onError?.(error),
  );
}

/**
 * Crée le compte enfant, sa fiche profil, puis son rattachement au parent.
 *
 * Le second parent éventuel est rattaché dans la même opération : l'enfant
 * apparaît alors chez les deux parents.
 */
export async function createChildAccount(params: {
  parentUid: string;
  parentEmail?: string | null;
  firstName: string;
  lastName: string;
  ageRange: string;
  email: string;
  password: string;
  coParentUid?: string | null;
}): Promise<{ childUid: string; childName: string }> {
  // Âge minimum : 12 ans. Contrôle ici aussi, pour qu'un appel direct à cette
  // fonction ne puisse pas créer un compte enfant plus jeune.
  if (!isAgeRangeAllowed(params.ageRange)) {
    throw Object.assign(
      new Error("L'inscription d'un enfant est réservée aux 12 ans et plus."),
      { code: "family/age-too-young" },
    );
  }

  const firstName = params.firstName.trim();
  const lastName = params.lastName.trim();
  const childName = `${firstName} ${lastName}`.trim();
  const email = params.email.trim();

  const secondaryApp = initializeApp(
    firebaseConfig,
    `family-register-${Date.now()}`,
  );
  const secondaryAuth = getAuth(secondaryApp);
  const secondaryDb = getFirestore(secondaryApp);

  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      params.password,
    );
    const childUid = credential.user.uid;

    // Fiche de l'enfant : `role: "child"` ET `family_of` sont les deux marques
    // qui font d'un compte un compte enfant (voir src/lib/types.ts).
    await setDoc(doc(secondaryDb, "users", childUid), {
      first_name: firstName,
      last_name: lastName,
      user_name: childName,
      email,
      isMinor: true,
      role: "child",
      user_mode: "minor",
      selected_pathway: "minor",
      minor_age_range: params.ageRange,
      family_of: params.parentUid,
      parent_email: params.parentEmail || null,
      co_parent_uid: params.coParentUid || null,
      created_at: new Date().toISOString(),
    });

    // Liens familiaux, écrits « en tant que l'enfant » (règle : me() == childUid).
    const parentUids = [params.parentUid];
    if (params.coParentUid && params.coParentUid !== params.parentUid) {
      parentUids.push(params.coParentUid);
    }

    for (const parentUid of parentUids) {
      await setDoc(
        doc(secondaryDb, "families", parentUid, "children", childUid),
        {
          parentUid,
          memberUid: childUid,
          childUid,
          childName,
          childPhotoUrl: null,
          memberIsMinor: true,
          memberRole: "child",
          createdAt: serverTimestamp(),
        },
        { merge: true },
      );
    }

    return { childUid, childName };
  } finally {
    // Nettoyage : la session secondaire ne doit jamais persister.
    try {
      await firebaseSignOut(secondaryAuth);
    } catch {
      // sans conséquence
    }
    try {
      await deleteApp(secondaryApp);
    } catch {
      // sans conséquence
    }
  }
}


/**
 * Espace Famille â€” donnÃ©es.
 *
 * Deux responsabilitÃ©s :
 *  1. lire les enfants rattachÃ©s Ã  un parent (`families/{parentUid}/children`) ;
 *  2. crÃ©er un compte enfant SANS toucher Ã  la session du parent.
 *
 * âš ï¸ CrÃ©ation d'un enfant : on utilise une instance Firebase SECONDAIRE.
 *    `createUserWithEmailAndPassword` sur l'instance principale remplacerait la
 *    session du parent par celle de l'enfant â€” c'est ce qui, dans la version
 *    prÃ©cÃ©dente, faisait basculer le parent dans le compte de son enfant.
 *    Avec une instance Ã  part, le parent reste connectÃ©, et l'Ã©criture du lien
 *    familial se fait Â« en tant que l'enfant Â», comme l'exigent les rÃ¨gles.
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

/** Enfants rattachÃ©s Ã  ce parent. */
export async function listChildren(
  parentUid: string,
): Promise<FamilyChildLink[]> {
  const snapshot = await getDocs(
    collection(db, FAMILIES_COLLECTION, parentUid, "children"),
  );
  return snapshot.docs.map((entry) => entry.data() as FamilyChildLink);
}

/** Ã‰coute les enfants rattachÃ©s Ã  ce parent. */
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
 * CrÃ©e le compte enfant, sa fiche profil, puis son rattachement au parent.
 *
 * Le second parent Ã©ventuel est rattachÃ© dans la mÃªme opÃ©ration : l'enfant
 * apparaÃ®t alors chez les deux parents.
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

    // Liens familiaux, Ã©crits Â« en tant que l'enfant Â» (rÃ¨gle : me() == childUid).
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
      // sans consÃ©quence
    }
    try {
      await deleteApp(secondaryApp);
    } catch {
      // sans consÃ©quence
    }
  }
}


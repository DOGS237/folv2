/**
 * Audit des « comptes fantomes ».
 *
 * Un fantome = un document Firestore (users, directory, presence) dont l'UID
 * n'existe plus dans Firebase Authentication — typiquement apres un vidage de
 * base pendant qu'un navigateur restait ouvert.
 *
 * Usage :
 *   node scripts/ghost-audit.js <cle-service.json>            # rapport
 *   node scripts/ghost-audit.js <cle-service.json> --delete   # supprime les orphelins
 *
 * Le compte Auth sans document users/ (cas inverse) est signale aussi.
 */
const fs = require("fs");
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const keyPath = process.argv[2];
const doDelete = process.argv.includes("--delete");

if (!keyPath) {
  console.error("Usage : node scripts/ghost-audit.js <cle-service.json> [--delete]");
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(keyPath, "utf8"));
initializeApp({ credential: cert(serviceAccount), projectId: serviceAccount.project_id });
const db = getFirestore();
const auth = getAuth();

async function main() {
  // 1. Tous les UID existants dans Authentication.
  const authUids = new Set();
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    page.users.forEach((user) => authUids.add(user.uid));
    pageToken = page.pageToken;
  } while (pageToken);
  console.log(`Comptes Authentication : ${authUids.size}`);

  // 2. Documents Firestore sans compte Auth (les fantomes) + listing.
  const orphans = [];
  for (const collectionName of ["users", "directory", "presence"]) {
    const snapshot = await db.collection(collectionName).get();
    const found = snapshot.docs.filter((document) => !authUids.has(document.id));
    console.log(`\n${collectionName} : ${snapshot.size} document(s), ${found.length} orphelin(s)`);
    for (const document of found) {
      const data = document.data();
      const label = data.name || data.user_name || data.email || "(sans nom)";
      console.log(`  orphelin ${document.id} — ${label}`);
      orphans.push({ collectionName, id: document.id, ref: document.ref });
    }
  }

  // 3. Cas inverse : compte Auth sans document users/ (profil perdu).
  const usersSnapshot = await db.collection("users").get();
  const usersUids = new Set(usersSnapshot.docs.map((document) => document.id));
  const withoutProfile = [...authUids].filter((uid) => !usersUids.has(uid));
  console.log(`\nComptes Auth sans document users/ : ${withoutProfile.length}`);
  for (const uid of withoutProfile) console.log(`  ${uid}`);

  // 4. Suppression si demandee.
  if (doDelete && orphans.length > 0) {
    console.log("\nSuppression des orphelins...");
    for (const orphan of orphans) {
      await orphan.ref.delete();
      console.log(`  supprime : ${orphan.collectionName}/${orphan.id}`);
    }
    console.log(`${orphans.length} document(s) orphelin(s) supprime(s).`);
  } else if (orphans.length > 0) {
    console.log("\nAucune suppression (ajoute --delete pour nettoyer les orphelins).");
  }
}

main().catch((error) => {
  console.error("ERREUR :", error.message);
  process.exit(1);
});

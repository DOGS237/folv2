/** Publie des regles Firestore via l'API Firebase Rules (sans CLI). */
const fs = require("fs");
const { GoogleAuth } = require("google-auth-library");

const keyPath = process.argv[2];
const rulesPath = process.argv[3];
const serviceAccount = JSON.parse(fs.readFileSync(keyPath, "utf8"));
const project = serviceAccount.project_id;
const content = fs.readFileSync(rulesPath, "utf8");

async function accessToken() {
  const auth = new GoogleAuth({
    credentials: {
      client_email: serviceAccount.client_email,
      private_key: serviceAccount.private_key,
    },
    scopes: ["https://www.googleapis.com/auth/cloud-platform"],
  });
  const client = await auth.getClient();
  return (await client.getAccessToken()).token;
}

async function main() {
  const token = await accessToken();
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  const base = `https://firebaserules.googleapis.com/v1/projects/${project}`;

  // 1. Creer un nouveau ruleset (c'est cette etape qui valide la syntaxe).
  const createResponse = await fetch(`${base}/rulesets`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      source: { files: [{ name: "firestore.rules", content }] },
    }),
  });
  const createBody = await createResponse.json();
  if (!createResponse.ok) {
    console.log("ECHEC creation du ruleset :", JSON.stringify(createBody, null, 2));
    process.exit(1);
  }
  console.log("Ruleset cree :", createBody.name);
  if (createBody.issues && createBody.issues.length) {
    console.log("Avertissements de compilation :", JSON.stringify(createBody.issues));
  }

  // 2. Pointer la release cloud.firestore sur ce ruleset.
  const releaseName = `projects/${project}/releases/cloud.firestore`;
  const patchResponse = await fetch(`${base}/releases/cloud.firestore`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      release: { name: releaseName, rulesetName: createBody.name },
      updateMask: "rulesetName",
    }),
  });
  const patchBody = await patchResponse.json();
  if (!patchResponse.ok) {
    console.log("ECHEC mise a jour de la release :", JSON.stringify(patchBody, null, 2));
    process.exit(1);
  }
  console.log("Release mise a jour :", patchBody.name);
  console.log("  ruleset actif :", patchBody.rulesetName);
  console.log("  mise a jour le :", patchBody.updateTime);
}

main().catch((error) => {
  console.error("ERREUR :", error.message);
  process.exit(1);
});

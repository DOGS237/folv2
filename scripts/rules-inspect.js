/** Lit les regles Firestore PUBLIEES et les compare au fichier local. */
const fs = require("fs");
const { GoogleAuth } = require("google-auth-library");

const keyPath = process.argv[2];
const localPath = process.argv[3];
const dumpPath = process.argv[4] || "deployed-rules.rules";
const serviceAccount = JSON.parse(fs.readFileSync(keyPath, "utf8"));
const project = serviceAccount.project_id;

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
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/json" };
  const base = `https://firebaserules.googleapis.com/v1/projects/${project}`;

  const releaseResponse = await fetch(`${base}/releases/cloud.firestore`, { headers });
  const release = await releaseResponse.json();
  if (!releaseResponse.ok) {
    console.log("RELEASE INTROUVABLE :", JSON.stringify(release));
    return;
  }
  console.log("release :", release.name);
  console.log("ruleset :", release.rulesetName);

  const rulesetId = release.rulesetName.split("/").pop();
  const rulesetResponse = await fetch(`${base}/rulesets/${rulesetId}`, { headers });
  const ruleset = await rulesetResponse.json();
  const files = (ruleset.source && ruleset.source.files) || [];
  console.log("fichiers publies :", files.map((file) => file.name).join(", "));
  console.log("cree le :", ruleset.createTime);

  const deployed = files.map((file) => file.content).join("\n");
  const local = fs.readFileSync(localPath, "utf8");
  const norm = (value) => value.replace(/\r\n/g, "\n").trim();

  console.log("longueur publiee :", deployed.length, "| longueur locale :", local.length);
  console.log("IDENTIQUE au fichier local :", norm(deployed) === norm(local));

  const markers = [
    "get('role', '')",
    "get('family_of', null)",
    "iAmMinor",
    "family_of",
    "chatId ==",
    "participants == ",
    "size() <= 4000",
    "array-contains",
  ];
  console.log("\nMarqueurs presents dans les regles publiees :");
  for (const marker of markers) {
    console.log(`  ${deployed.includes(marker) ? "OUI" : "NON"}  ${marker}`);
  }

  fs.writeFileSync(dumpPath, deployed, "utf8");
  console.log("\nRegles publiees ecrites dans :", dumpPath);
}

main().catch((error) => {
  console.error("ERREUR :", error.message);
  process.exit(1);
});

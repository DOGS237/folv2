/**
 * Test d'interface : parcours d'un compte ENFANT.
 * Un parent et un enfant (12-14 ans) sont créés, puis l'enfant se connecte :
 *  - sa messagerie propose « Ouvrir le chat familial » ;
 *  - il écrit dans le salon familial (groupe) ;
 *  - depuis les membres du salon, il ouvre une conversation privée avec le parent
 *    et lui écrit.
 */
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const URL = process.env.FOL_URL || "http://127.0.0.1:4173/";
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const SHOTS = process.env.FOL_SHOTS || "C:\\Users\\UsEr\\Documents\\Harness\\FOLV2-ui-shots";
const config = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "firebase-applet-config.json"),
    "utf8",
  ),
);
const FS = `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents`;
const apiKey = config.apiKey;
const stamp = Date.now();
const PASSWORD = "Test!FOLV2-2026-xyz";
const P = { first: "Test", last: "Parent", email: `folv2.parent.${stamp}@gmail.com` };
const C = { first: "Test", last: "Enfant", email: `folv2.enfant.${stamp}@gmail.com` };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let failures = 0;
const step = (name, ok, extra = "") => {
  if (!ok) failures += 1;
  results.push({ name, ok: !!ok, extra });
  console.log(`  ${ok ? "OK   " : "ECHEC"}  ${name}${extra ? " — " + extra : ""}`);
};

const s = (v) => ({ stringValue: v });
const b = (v) => ({ booleanValue: v });
const arr = (values) => ({ arrayValue: { values } });
const map = (fields) => ({ mapValue: { fields } });
const nul = () => ({ nullValue: null });

async function signUp(user) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: user.email, password: PASSWORD, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("signUp " + JSON.stringify(j));
  user.uid = j.localId;
  user.token = j.idToken;
}
async function patch(docPath, fields, token) {
  const r = await fetch(`${FS}/${docPath}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  return r.status;
}
async function create(collectionPath, docId, fields, token) {
  const r = await fetch(`${FS}/${collectionPath}?documentId=${encodeURIComponent(docId)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  return r.status;
}
async function erase(docPath, token) {
  const r = await fetch(`${FS}/${docPath}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  return r.status;
}
async function read(docPath, token) {
  const r = await fetch(`${FS}/${docPath}`, { headers: { Authorization: `Bearer ${token}` } });
  return r.status;
}
async function deleteAuth(token) {
  await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: token }),
  });
}

function helpers(page) {
  const text = () => page.evaluate(() => document.body.innerText || "");
  const waitText = async (needle, timeout = 20000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if ((await text()).toLowerCase().includes(needle.toLowerCase())) return true;
      await sleep(250);
    }
    return false;
  };
  const clickText = async (needle) => {
    const ok = await page.evaluate((needle) => {
      const nodes = Array.from(document.querySelectorAll("button, a, [role=button]")).filter(
        (e) => e.offsetParent !== null,
      );
      const wanted = needle.toLowerCase();
      const el = nodes.find((n) => (n.innerText || "").trim().toLowerCase().includes(wanted));
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      el.click();
      return true;
    }, needle);
    if (!ok) throw new Error(`clickText introuvable : ${needle}`);
    await sleep(700);
  };
  const clickAria = async (label) => {
    const ok = await page.evaluate((label) => {
      const nodes = Array.from(document.querySelectorAll("button[aria-label]")).filter(
        (e) => e.offsetParent !== null,
      );
      const wanted = label.toLowerCase();
      const el = nodes.find((n) =>
        (n.getAttribute("aria-label") || "").toLowerCase().includes(wanted),
      );
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      el.click();
      return true;
    }, label);
    if (!ok) throw new Error(`clickAria introuvable : ${label}`);
    await sleep(700);
  };
  const typeInto = async (placeholder, value) => {
    const ok = await page.evaluate(
      (placeholder, value) => {
        const input = Array.from(document.querySelectorAll("input")).find(
          (i) => i.placeholder === placeholder && i.offsetParent !== null,
        );
        if (!input) return false;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      },
      placeholder,
      value,
    );
    if (!ok) throw new Error(`typeInto introuvable : ${placeholder}`);
  };
  const waitInput = async (placeholder, timeout = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const found = await page.evaluate(
        (placeholder) =>
          !!Array.from(document.querySelectorAll("input")).find(
            (i) => i.placeholder === placeholder && i.offsetParent !== null,
          ),
        placeholder,
      );
      if (found) return true;
      await sleep(200);
    }
    return false;
  };
  return { text, waitText, clickText, clickAria, typeInto, waitInput };
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--window-size=430,900"],
    defaultViewport: { width: 430, height: 900 },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 140));
  });
  const h = helpers(page);
  let chatId = "";

  try {
    // ── Mise en place : parent + enfant (12-14 ans) + salon familial ─────
    await signUp(P);
    await signUp(C);
    chatId = [C.uid, P.uid].sort().join("__");
    await patch(
      `users/${P.uid}`,
      {
        first_name: s(P.first),
        last_name: s(P.last),
        user_name: s("Test Parent"),
        email: s(P.email),
        isMinor: b(false),
        user_mode: s("bio"),
        created_at: s(new Date().toISOString()),
      },
      P.token,
    );
    await patch(
      `users/${C.uid}`,
      {
        first_name: s("Test"),
        last_name: s("Enfant"),
        user_name: s("Test Enfant"),
        email: s(C.email),
        isMinor: b(true),
        role: s("child"),
        family_of: s(P.uid),
        user_mode: s("minor"),
        selected_pathway: s("minor"),
        minor_age_range: s("12-14 ans"),
        created_at: s(new Date().toISOString()),
      },
      C.token,
    );
    const link = await create(
      `families/${P.uid}/children`,
      C.uid,
      {
        parentUid: s(P.uid),
        memberUid: s(C.uid),
        childUid: s(C.uid),
        childName: s("Test Enfant"),
        memberIsMinor: b(true),
        memberRole: s("child"),
      },
      C.token,
    );
    const room = await create(
      "familyChats",
      P.uid,
      {
        ownerUid: s(P.uid),
        ownerName: s("Test Parent"),
        members: arr([s(P.uid), s(C.uid)]),
        memberNames: map({ [P.uid]: s("Test Parent"), [C.uid]: s("Test Enfant") }),
      },
      P.token,
    );
    console.log(`  Parent=${P.uid} | Enfant=${C.uid} | lien=${link} | salon=${room}`);
    // Diagnostic : le salon est-il lisible et retrouvé par la requete de l'enfant ?
    console.log("  lecture salon par parent :", await read(`familyChats/${P.uid}`, P.token));
    console.log("  lecture salon par enfant :", await read(`familyChats/${P.uid}`, C.token));
    try {
      const q = await fetch(`${FS}:runQuery`, {
        method: "POST",
        headers: { Authorization: `Bearer ${C.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: "familyChats" }],
            where: {
              fieldFilter: {
                field: { fieldPath: "members" },
                op: "ARRAY_CONTAINS",
                value: { stringValue: C.uid },
              },
            },
            limit: 10,
          },
        }),
      });
      const body = await q.text();
      console.log("  requete salons enfant :", q.status, body.slice(0, 260).replace(/\s+/g, " "));
    } catch (error) {
      console.log("  requete salons enfant : erreur", error.message);
    }

    // ── Connexion de l'enfant dans l'interface ────────────────────────────
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await h.waitText("J'ai déjà un compte", 20000);
    await h.clickText("J'ai déjà un compte");
    await h.waitInput("Adresse e-mail", 15000);
    await h.typeInto("Adresse e-mail", C.email);
    await h.typeInto("Mot de passe", PASSWORD);
    await h.clickText("Se connecter");
    let connected = false;
    for (let i = 0; i < 80; i += 1) {
      connected = await page.evaluate(
        () => !!document.querySelector('button[aria-label="Déconnexion"]'),
      );
      if (connected) break;
      await sleep(250);
    }
    step("L'enfant se connecte et atteint son accueil", connected);
    step("Le menu enfant est affiché (DÉBUT présent)", await h.waitText("DÉBUT", 8000));
    await page.screenshot({ path: path.join(SHOTS, "enfant-01-accueil.png") });

    // ── Messagerie enfant : bouton vers le chat familial ──────────────────
    await h.clickText("Chat");
    step("Sa messagerie s'ouvre", await h.waitText("Ouvrir le chat familial", 10000));
    await page.screenshot({ path: path.join(SHOTS, "enfant-02-messagerie.png") });

    await h.clickText("Ouvrir le chat familial");
    const familyChatReady = await h.waitInput("Écrivez à votre famille…", 15000);
    step("Le chat familial (groupe) s'ouvre (champ de saisie prêt)", familyChatReady);
    await page.screenshot({ path: path.join(SHOTS, "enfant-03-chat-familial.png") });

    // ── L'enfant écrit dans le groupe ─────────────────────────────────────
    await h.typeInto("Écrivez à votre famille…", "Bonjour la famille !");
    await h.clickAria("Envoyer");
    step("L'enfant écrit dans le groupe", await h.waitText("Bonjour la famille !", 10000));

    // ── Membres du groupe → message privé avec le parent ──────────────────
    await h.clickText("membres");
    step("La liste des membres s'ouvre", await h.waitText("Touchez un membre", 8000));
    await page.screenshot({ path: path.join(SHOTS, "enfant-04-membres.png") });
    await h.clickText("Test Parent");
    step("La conversation privée avec le parent s'ouvre", await h.waitInput("Écrivez un message…", 12000));
    await h.typeInto("Écrivez un message…", "Coucou Papa");
    await h.clickAria("Envoyer");
    step("L'enfant écrit en privé au parent", await h.waitText("Coucou Papa", 10000));
    await sleep(800);
    const chatExists = await read(`chats/${chatId}`, C.token);
    step("Conversation privée enregistrée (lisible par l'enfant)", chatExists === 200, `HTTP ${chatExists}`);
    await page.screenshot({ path: path.join(SHOTS, "enfant-05-prive.png") });
  } catch (error) {
    step("Parcours interrompu", false, error.message);
    try {
      await page.screenshot({ path: path.join(SHOTS, "enfant-99-erreur.png") });
    } catch {}
  }

  // ── Nettoyage (le salon et la conversation ne sont pas supprimables) ────
  console.log("\n  NETTOYAGE :");
  for (const user of [P, C]) {
    try {
      for (const docPath of [`users/${user.uid}`, `directory/${user.uid}`, `presence/${user.uid}`]) {
        const status = await erase(docPath, user.token);
        console.log(`    ${user.first} ${docPath} : HTTP ${status}`);
      }
    } catch (error) {
      console.log(`    nettoyage ${user.first} : ${error.message}`);
    }
  }
  try {
    const removedLink = await erase(`families/${P.uid}/children/${C.uid}`, P.token);
    console.log(`    lien familial : HTTP ${removedLink}`);
  } catch (error) {
    console.log("    lien familial :", error.message);
  }
  try {
    await deleteAuth(P.token);
    await deleteAuth(C.token);
    console.log("    comptes Auth supprimes");
  } catch {}

  console.log("\n  ERREURS CONSOLE :", errors.length);
  errors.slice(0, 6).forEach((line) => console.log("   -", line));
  console.log(`\n  RESULTAT : ${results.length - failures}/${results.length} etapes OK`);
  console.log(`  (salon familyChats/${P.uid} et conversation ${chatId} laisses en place : suppression interdite par les regles)`);
  await browser.close();
  process.exitCode = failures > 0 ? 2 : 0;
})();

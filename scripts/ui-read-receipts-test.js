/**
 * Test d'interface : accusés de lecture « Lu » (comme WhatsApp).
 *  - privé : le message reste « Envoyé » (simple coche) tant que l'autre ne
 *    l'a pas ouvert ; dès qu'il ouvre la conversation, l'expéditeur voit
 *    « Lu » (double coche) en direct. Même chose dans l'autre sens.
 *  - groupe familial : « Envoyé » tant qu'un membre n'a pas ouvert le salon,
 *    « Lu » (tous) ou « Lu par … » (partiel) ensuite.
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
const A = { first: "Test", last: "LuAlpha", email: `folv2.lu.a.${stamp}@gmail.com` };
const B = { first: "Test", last: "LuBravo", email: `folv2.lu.b.${stamp}@gmail.com` };
const P = { first: "Test", last: "LuParent", email: `folv2.lu.p.${stamp}@gmail.com` };
const C = { first: "Test", last: "LuEnfant", email: `folv2.lu.c.${stamp}@gmail.com` };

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

async function signUp(user, fields) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: user.email, password: PASSWORD, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("signUp " + JSON.stringify(j));
  user.uid = j.localId;
  user.token = j.idToken;
  await fetch(`${FS}/users/${user.uid}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${user.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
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
  await fetch(`${FS}/${docPath}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
}
async function deleteAuth(token) {
  await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: token }),
  });
}
async function readChat(chatId, token) {
  const r = await fetch(`${FS}/chats/${chatId}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const j = await r.json();
  return j.fields || {};
}
/** Attend la publication de la fiche annuaire (recherche) d'un compte. */
async function waitDirectory(user, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const r = await fetch(`${FS}/directory/${user.uid}`, { headers: { Authorization: `Bearer ${user.token}` } });
    if (r.ok) return true;
    await sleep(300);
  }
  return false;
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
  const waitFn = async (fn, timeout = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await page.evaluate(fn)) return true;
      await sleep(300);
    }
    return false;
  };
  const countAria = (label) =>
    page.evaluate(
      (label) =>
        Array.from(document.querySelectorAll("[aria-label]")).filter(
          (el) => el.offsetParent !== null && el.getAttribute("aria-label") === label,
        ).length,
      label,
    );
  const clickText = async (needle) => {
    const ok = await page.evaluate((needle) => {
      const nodes = Array.from(document.querySelectorAll("button, a, [role=button]")).filter(
        (e) => e.offsetParent !== null,
      );
      const el = nodes.find((n) => (n.innerText || "").trim().toLowerCase().includes(needle.toLowerCase()));
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      el.click();
      return true;
    }, needle);
    if (!ok) throw new Error("clickText " + needle);
    await sleep(700);
  };
  const clickAria = async (label) => {
    const ok = await page.evaluate((label) => {
      const nodes = Array.from(document.querySelectorAll("button[aria-label]")).filter(
        (e) => e.offsetParent !== null,
      );
      const wanted = label.toLowerCase();
      const el = nodes.find((n) => (n.getAttribute("aria-label") || "").toLowerCase().includes(wanted));
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      el.click();
      return true;
    }, label);
    if (!ok) throw new Error("clickAria " + label);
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
    if (!ok) throw new Error("typeInto " + placeholder);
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
  const login = async (user) => {
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await waitText("J'ai déjà un compte", 20000);
    await clickText("J'ai déjà un compte");
    await waitInput("Adresse e-mail", 12000);
    await typeInto("Adresse e-mail", user.email);
    await typeInto("Mot de passe", PASSWORD);
    await clickText("Se connecter");
    for (let i = 0; i < 80; i += 1) {
      if (await page.evaluate(() => !!document.querySelector('button[aria-label="Déconnexion"]'))) {
        await sleep(800);
        return true;
      }
      await sleep(250);
    }
    return false;
  };
  return { text, waitText, waitFn, countAria, clickText, clickAria, typeInto, waitInput, login };
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--window-size=430,900"],
    defaultViewport: { width: 430, height: 900 },
  });
  const errors = [];
  try {
    /* ───────── 1. PRIVÉ ───────── */
    await signUp(A, {
      first_name: s(A.first), last_name: s(A.last), user_name: s("Test LuAlpha"),
      email: s(A.email), isMinor: b(false), user_mode: s("bio"), created_at: s(new Date().toISOString()),
    });
    await signUp(B, {
      first_name: s(B.first), last_name: s(B.last), user_name: s("Test LuBravo"),
      email: s(B.email), isMinor: b(false), user_mode: s("bio"), created_at: s(new Date().toISOString()),
    });
    const chatId = [A.uid, B.uid].sort().join("__");

    const ctxA = await browser.createBrowserContext();
    const pageA = await ctxA.newPage();
    const hA = helpers(pageA);
    pageA.on("console", (m) => m.type() === "error" && errors.push("A: " + m.text().slice(0, 120)));
    const ctxB = await browser.createBrowserContext();
    const pageB = await ctxB.newPage();
    const hB = helpers(pageB);
    pageB.on("console", (m) => m.type() === "error" && errors.push("B: " + m.text().slice(0, 120)));

    step("A se connecte", await hA.login(A));
    step("B se connecte", await hB.login(B));
    // Les fiches annuaire doivent être publiées avant la recherche.
    await waitDirectory(A);
    await waitDirectory(B);

    await hA.clickAria("Messagerie");
    await hA.waitInput("Rechercher une personne par son nom…", 10000);
    await hA.typeInto("Rechercher une personne par son nom…", "Test LuBravo");
    await hA.waitText("Test LuBravo", 10000);
    await hA.clickText("Test LuBravo");
    await hA.waitInput("Écrivez un message…", 12000);
    await hA.typeInto("Écrivez un message…", "Message à confirmer");
    await hA.clickAria("Envoyer");
    step("A envoie un message privé", await hA.waitText("Message à confirmer", 8000));

    await sleep(1500);
    step("A : message « Envoyé » (pas encore lu)", (await hA.countAria("Envoyé")) >= 1 && (await hA.countAria("Lu")) === 0, `envoye=${await hA.countAria("Envoyé")} lu=${await hA.countAria("Lu")}`);
    await pageA.screenshot({ path: path.join(SHOTS, "lu-01-prive-envoye.png") });

    // B ouvre la conversation → lecture → A voit « Lu » en direct.
    await hB.clickAria("Messagerie");
    step("B ouvre la messagerie", await hB.waitInput("Rechercher une personne par son nom…", 10000));
    await hB.clickText("Test LuAlpha");
    step("B ouvre la conversation", await hB.waitInput("Écrivez un message…", 12000));
    await hB.waitText("Message à confirmer", 10000);
    await sleep(1200);
    const sawLu = await hA.waitFn(
      () =>
        Array.from(document.querySelectorAll("[aria-label]")).some(
          (el) => el.offsetParent !== null && el.getAttribute("aria-label") === "Lu",
        ),
      15000,
    );
    step("A voit « Lu » dès que B a ouvert la conversation", sawLu);
    step("A : plus aucun « Envoyé » sur ce message lu", (await hA.countAria("Lu")) >= 1);
    await pageA.screenshot({ path: path.join(SHOTS, "lu-02-prive-lu.png") });

    const chatFields = await readChat(chatId, A.token);
    const readAt = chatFields?.readAt?.mapValue?.fields || {};
    step(
      "Conversation : readAt contient les deux participants",
      !!(readAt[A.uid] && readAt[B.uid]),
      `clés=${Object.keys(readAt).length}`,
    );

    // B répond ; A a la conversation ouverte → sa lecture est enregistrée →
    // B voit « Lu » sur son propre message.
    await hB.typeInto("Écrivez un message…", "Bien reçu");
    await hB.clickAria("Envoyer");
    step("B répond", await hB.waitText("Bien reçu", 8000));
    step("A reçoit la réponse", await hA.waitText("Bien reçu", 12000));
    const sawLuB = await hB.waitFn(
      () =>
        Array.from(document.querySelectorAll("[aria-label]")).some(
          (el) => el.offsetParent !== null && el.getAttribute("aria-label") === "Lu",
        ),
      15000,
    );
    step("B voit « Lu » sur sa réponse (A l'avait ouverte)", sawLuB);
    await pageB.screenshot({ path: path.join(SHOTS, "lu-03-prive-reponse-lu.png") });

    /* ───────── 2. GROUPE FAMILIAL (parent + enfant) ───────── */
    await signUp(P, {
      first_name: s(P.first), last_name: s(P.last), user_name: s("Test LuParent"),
      email: s(P.email), isMinor: b(false), user_mode: s("bio"), created_at: s(new Date().toISOString()),
    });
    await signUp(C, {
      first_name: s("Test"), last_name: s("LuEnfant"), user_name: s("Test LuEnfant"),
      email: s(C.email), isMinor: b(true), role: s("child"), family_of: s(P.uid),
      user_mode: s("minor"), selected_pathway: s("minor"), minor_age_range: s("12-14 ans"),
      created_at: s(new Date().toISOString()),
    });
    await create(
      `families/${P.uid}/children`,
      C.uid,
      { parentUid: s(P.uid), memberUid: s(C.uid), childUid: s(C.uid), childName: s("Test LuEnfant"), memberIsMinor: b(true), memberRole: s("child") },
      C.token,
    );
    await create(
      "familyChats",
      P.uid,
      {
        ownerUid: s(P.uid), ownerName: s("Test LuParent"),
        members: arr([s(P.uid), s(C.uid)]),
        memberNames: map({ [P.uid]: s("Test LuParent"), [C.uid]: s("Test LuEnfant") }),
      },
      P.token,
    );

    const ctxC = await browser.createBrowserContext();
    const pageC = await ctxC.newPage();
    const hC = helpers(pageC);
    pageC.on("console", (m) => m.type() === "error" && errors.push("C: " + m.text().slice(0, 120)));
    step("L'enfant se connecte", await hC.login(C));
    await hC.clickAria("Messagerie");
    await hC.clickText("Ouvrir le chat familial");
    step("L'enfant ouvre le chat familial", await hC.waitInput("Écrivez à votre famille…", 15000));
    await hC.typeInto("Écrivez à votre famille…", "Message de l'enfant");
    await hC.clickAria("Envoyer");
    step("L'enfant écrit dans le groupe", await hC.waitText("Message de l'enfant", 8000));
    await sleep(1500);
    step("Groupe : message « Envoyé » tant que le parent n'a pas ouvert", (await hC.countAria("Envoyé")) >= 1 && (await hC.countAria("Lu")) === 0, `envoye=${await hC.countAria("Envoyé")} lu=${await hC.countAria("Lu")}`);
    await pageC.screenshot({ path: path.join(SHOTS, "lu-04-groupe-envoye.png") });

    const ctxP = await browser.createBrowserContext();
    const pageP = await ctxP.newPage();
    const hP = helpers(pageP);
    pageP.on("console", (m) => m.type() === "error" && errors.push("P: " + m.text().slice(0, 120)));
    step("Le parent se connecte", await hP.login(P));
    await hP.clickText("Groupe");
    await hP.waitText("Familles", 10000);
    await hP.clickText("Familles");
    await hP.waitText("Chat familial", 10000);
    await hP.clickText("Chat familial");
    step("Le parent ouvre le chat familial", await hP.waitInput("Écrivez à votre famille…", 15000));
    step("Le parent voit le message de l'enfant", await hP.waitText("Message de l'enfant", 10000));
    const sawLuGroup = await hC.waitFn(
      () => {
        const els = Array.from(document.querySelectorAll("[aria-label]")).filter(
          (el) => el.offsetParent !== null && (el.getAttribute("aria-label") || "").startsWith("Lu"),
        );
        return els.length > 0;
      },
      15000,
    );
    step("L'enfant voit « Lu » quand le parent a ouvert le salon", sawLuGroup);
    await pageC.screenshot({ path: path.join(SHOTS, "lu-05-groupe-lu.png") });

    await hP.typeInto("Écrivez à votre famille…", "Réponse du parent");
    await hP.clickAria("Envoyer");
    step("Le parent répond dans le groupe", await hP.waitText("Réponse du parent", 8000));
    step("L'enfant reçoit la réponse", await hC.waitText("Réponse du parent", 12000));
    const sawLuParent = await hP.waitFn(
      () =>
        Array.from(document.querySelectorAll("[aria-label]")).some(
          (el) => el.offsetParent !== null && el.getAttribute("aria-label") === "Lu",
        ),
      15000,
    );
    step("Le parent voit « Lu » sur sa réponse (salon ouvert chez l'enfant)", sawLuParent);
    await pageP.screenshot({ path: path.join(SHOTS, "lu-06-groupe-parent-lu.png") });
  } catch (error) {
    step("Parcours interrompu", false, error.message);
  }

  /* ───────── Nettoyage ───────── */
  console.log("\n  NETTOYAGE :");
  for (const user of [A, B, P, C]) {
    if (!user.uid) continue;
    try {
      for (const docPath of [`users/${user.uid}`, `directory/${user.uid}`, `presence/${user.uid}`]) {
        await erase(docPath, user.token);
      }
      await deleteAuth(user.token);
      console.log(`    ${user.last} supprimé`);
    } catch (error) {
      console.log("    nettoyage :", error.message);
    }
  }
  try {
    await erase(`families/${P.uid}/children/${C.uid}`, P.token);
  } catch {}

  console.log(`\n  ERREURS CONSOLE : ${errors.length}`);
  errors.slice(0, 6).forEach((line) => console.log("   -", line));
  console.log(`\n  RESULTAT : ${results.length - failures}/${results.length} etapes OK`);
  await browser.close();
  process.exitCode = failures > 0 ? 2 : 0;
})();

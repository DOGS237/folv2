/**
 * Test d'interface du chat : deux comptes dans deux contextes navigateur isoles.
 * A ouvre la messagerie, cherche B, lui ecrit ; B recoit, repond ; A voit la reponse.
 * Cible : build local http://127.0.0.1:4173
 */
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const URL = process.env.FOL_URL || "http://127.0.0.1:4173/";
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const SHOTS = process.env.FOL_SHOTS || "C:\\Users\\UsEr\\Documents\\Harness\\FOLV2-ui-shots";
const config = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "Gombo", "Apps", "FOLV2", "firebase-applet-config.json"),
    "utf8",
  ),
);
const FS_ROOT = `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents`;
const apiKey = config.apiKey;

const stamp = Date.now();
const PASSWORD = "Test!FOLV2-2026-xyz";
const A = { key: "A", first: "Test", last: "Alpha", email: `folv2.chat.a.${stamp}@gmail.com` };
const B = { key: "B", first: "Test", last: "Bravo", email: `folv2.chat.b.${stamp}@gmail.com` };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
let failures = 0;
const step = (name, ok, extra = "") => {
  if (!ok) failures += 1;
  results.push({ name, ok: !!ok, extra });
  console.log(`  ${ok ? "OK   " : "ECHEC"}  ${name}${extra ? " — " + extra : ""}`);
};

/* ─────────────── creation des comptes via REST (rapide) ─────────────── */
async function createAccount(user) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: PASSWORD, returnSecureToken: true }),
    },
  );
  const body = await response.json();
  if (!response.ok) throw new Error("signUp " + JSON.stringify(body));
  user.uid = body.localId;
  user.token = body.idToken;

  const fields = {
    first_name: { stringValue: user.first },
    last_name: { stringValue: user.last },
    user_name: { stringValue: `${user.first} ${user.last}` },
    email: { stringValue: user.email },
    user_phone: { nullValue: null },
    isMinor: { booleanValue: false },
    user_mode: { stringValue: "bio" },
    selected_pathway: { stringValue: "bio" },
    created_at: { stringValue: new Date().toISOString() },
  };
  const write = await fetch(`${FS_ROOT}/users/${user.uid}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${user.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });
  if (!write.ok) throw new Error("users write " + write.status + " " + (await write.text()));
}

/* ─────────────────────────── helpers navigateur ────────────────────────── */
function pageHelpers(page) {
  const bodyText = () => page.evaluate(() => document.body.innerText || "");
  const waitText = async (needle, timeout = 20000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if ((await bodyText()).includes(needle)) return true;
      await sleep(250);
    }
    return false;
  };
  const waitInput = async (placeholder, timeout = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const found = await page.evaluate(
        (placeholder) =>
          !!Array.from(document.querySelectorAll("input")).find(
            (input) => input.placeholder === placeholder && input.offsetParent !== null,
          ),
        placeholder,
      );
      if (found) return true;
      await sleep(200);
    }
    return false;
  };
  const clickText = async (needle) => {
    const ok = await page.evaluate((needle) => {
      const nodes = Array.from(document.querySelectorAll("button, a, [role=button]")).filter(
        (element) => element.offsetParent !== null,
      );
      const wanted = needle.toLowerCase();
      const element = nodes.find((node) =>
        (node.innerText || "").trim().toLowerCase().includes(wanted),
      );
      if (!element) return false;
      element.scrollIntoView({ block: "center" });
      element.click();
      return true;
    }, needle);
    if (!ok) throw new Error(`clickText: introuvable « ${needle} »`);
    await sleep(700);
    return true;
  };
  const clickAria = async (label) => {
    const ok = await page.evaluate((label) => {
      const nodes = Array.from(document.querySelectorAll("button[aria-label]")).filter(
        (element) => element.offsetParent !== null,
      );
      const wanted = label.toLowerCase();
      const element = nodes.find((node) =>
        (node.getAttribute("aria-label") || "").toLowerCase().includes(wanted),
      );
      if (!element) return false;
      element.scrollIntoView({ block: "center" });
      element.click();
      return true;
    }, label);
    if (!ok) throw new Error(`clickAria: introuvable « ${label} »`);
    await sleep(700);
    return true;
  };
  const typeInto = async (placeholder, value) => {
    const ok = await page.evaluate(
      (placeholder, value) => {
        const input = Array.from(document.querySelectorAll("input")).find(
          (candidate) => candidate.placeholder === placeholder && candidate.offsetParent !== null,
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
    if (!ok) throw new Error(`typeInto: champ « ${placeholder} » introuvable`);
  };
  return { bodyText, waitText, waitInput, clickText, clickAria, typeInto };
}

async function login(page, helpers, user) {
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await helpers.waitText("J'ai déjà un compte", 20000);
  await helpers.clickText("J'ai déjà un compte");
  await helpers.waitInput("Adresse e-mail", 15000);
  await helpers.typeInto("Adresse e-mail", user.email);
  await helpers.typeInto("Mot de passe", PASSWORD);
  await helpers.clickText("Se connecter");
  const home = await helpers.waitText("Tableau de bord", 25000);
  const logout = await page.evaluate(() => !!document.querySelector('button[aria-label="Déconnexion"]'));
  await sleep(1200);
  return home || logout;
}

async function openMessagerie(page, helpers) {
  await helpers.clickText("Social");
  const social = await helpers.waitText("Messagerie privée", 10000);
  if (social) await helpers.clickText("Messagerie privée");
  await sleep(800);
  return social;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--window-size=430,900"],
    defaultViewport: { width: 430, height: 900 },
  });
  const errors = { A: [], B: [] };
  let pages = {};

  try {
    await createAccount(A);
    await createAccount(B);
    console.log(`  Comptes crees : A=${A.uid} | B=${B.uid}`);

    pages.A = await browser.newPage();
    const contextB = await browser.createBrowserContext();
    pages.B = await contextB.newPage();
    for (const key of ["A", "B"]) {
      pages[key].on("console", (message) => {
        if (message.type() === "error") errors[key].push(message.text().slice(0, 160));
      });
      pages[key].on("pageerror", (error) => errors[key].push("pageerror: " + error.message.slice(0, 160)));
    }
    const hA = pageHelpers(pages.A);
    const hB = pageHelpers(pages.B);

    step("Connexion de A (interface)", await login(pages.A, hA, A));
    step("Connexion de B (interface)", await login(pages.B, hB, B));

    step("A ouvre Social → Messagerie privée", await openMessagerie(pages.A, hA));
    step(
      "La messagerie affiche « Aucune conversation »",
      await hA.waitText("Aucune conversation", 8000),
    );
    await pages.A.screenshot({ path: path.join(SHOTS, "chat-01-messagerie-vide.png") });

    await hA.typeInto("Rechercher une personne par son nom…", "Test Bravo");
    const found = await hA.waitText("Test Bravo", 10000);
    step("La recherche trouve B", found);
    const subtitle = (await hA.bodyText()).match(/Bio[^\n]*|Zoé[^\n]*|jamais vu[^\n]*/g) || [];
    step(
      "Le resultat affiche parcours + derniere activite",
      subtitle.some((line) => /vu/.test(line)),
      subtitle.slice(0, 2).join(" / "),
    );
    await pages.A.screenshot({ path: path.join(SHOTS, "chat-02-recherche.png") });

    await hA.clickText("Test Bravo");
    step("Conversation ouverte", await hA.waitInput("Écrivez un message…", 12000));
    await hA.typeInto("Écrivez un message…", "Bonjour Bravo, ceci est un test");
    await hA.clickAria("Envoyer");
    step("Message de A envoye et affiche", await hA.waitText("Bonjour Bravo, ceci est un test", 10000));
    await pages.A.screenshot({ path: path.join(SHOTS, "chat-03-conversation-A.png") });

    const badgeOnB = await (async () => {
      for (let i = 0; i < 40; i += 1) {
        const has = await pages.B.evaluate(() => {
          const spans = Array.from(document.querySelectorAll("span")).filter(
            (span) => (span.className || "").includes("bg-emerald-500") && span.offsetParent !== null,
          );
          return spans.some((span) => (span.innerText || "").trim() === "1");
        });
        if (has) return true;
        await sleep(250);
      }
      return false;
    })();
    step("B voit le badge de non-lus sur l'accueil", badgeOnB);
    await pages.B.screenshot({ path: path.join(SHOTS, "chat-04-accueil-B-non-lu.png") });

    await openMessagerie(pages.B, hB);
    step("B voit la conversation dans sa liste", await hB.waitText("Test Alpha", 10000));
    await pages.B.screenshot({ path: path.join(SHOTS, "chat-05-liste-B.png") });
    await hB.clickText("Test Alpha");
    step("B ouvre la conversation et lit le message", await hB.waitText("Bonjour Bravo, ceci est un test", 10000));
    await pages.B.screenshot({ path: path.join(SHOTS, "chat-06-conversation-B.png") });

    await hB.typeInto("Écrivez un message…", "Bien recu Alpha");
    await hB.clickAria("Envoyer");
    step("Reponse de B envoyee", await hB.waitText("Bien recu Alpha", 8000));
    step("A recoit la reponse de B en direct", await hA.waitText("Bien recu Alpha", 15000));
    await pages.A.screenshot({ path: path.join(SHOTS, "chat-07-reponse-A.png") });

    await pages.A.evaluate(() => {
      const button = document.querySelector('button[aria-label="Retour"]');
      if (button) button.click();
    });
    await sleep(900);
    step("A revient a la liste et voit l'apercu", await hA.waitText("Bien recu Alpha", 8000));
    await pages.A.screenshot({ path: path.join(SHOTS, "chat-08-liste-A.png") });
  } catch (error) {
    step("Parcours interrompu", false, error.message);
    try {
      if (pages.A) await pages.A.screenshot({ path: path.join(SHOTS, "chat-99-erreur.png") });
    } catch {}
  }

  console.log("\n  NETTOYAGE :");
  try {
    for (const user of [A, B]) {
      const signIn = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: user.email, password: PASSWORD, returnSecureToken: true }),
        },
      ).then((r) => r.json());
      if (!signIn.idToken) {
        console.log(`    ${user.key} : connexion impossible`);
        continue;
      }
      for (const docPath of [`users/${signIn.localId}`, `directory/${signIn.localId}`, `presence/${signIn.localId}`]) {
        const response = await fetch(`${FS_ROOT}/${docPath}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${signIn.idToken}` },
        });
        console.log(`    ${user.key} ${docPath} : HTTP ${response.status}`);
      }
      const deleted = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken: signIn.idToken }),
        },
      );
      console.log(`    ${user.key} compte Auth : HTTP ${deleted.status}`);
    }
  } catch (cleanupError) {
    console.log("    erreur nettoyage :", cleanupError.message);
  }

  console.log("\n  ERREURS CONSOLE :", `A=${errors.A.length}`, `B=${errors.B.length}`);
  errors.A.slice(0, 5).forEach((line) => console.log("   A:", line));
  errors.B.slice(0, 5).forEach((line) => console.log("   B:", line));
  console.log(`\n  RESULTAT : ${results.length - failures}/${results.length} etapes OK`);
  console.log(`  comptes de test : ${A.email} | ${B.email}`);
  await browser.close();
  process.exitCode = failures > 0 ? 2 : 0;
})();

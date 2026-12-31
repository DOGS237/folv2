/**
 * Test d'interface : orientation à l'inscription (une seule question au départ,
 * les deux autres seulement si Jésus-Christ est choisi ; « En rien » crée
 * directement le compte Bio ; aucun texte n'annonce d'autres étapes) + renommage
 * Social (Art -> Événements, Sports -> Actualités).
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
const ACCOUNTS = [
  { key: "bio", first: "Test", last: "QuizBio", email: `folv2.quizbio.${stamp}@gmail.com` },
  { key: "zoe", first: "Test", last: "QuizZoe", email: `folv2.quizzoe.${stamp}@gmail.com` },
  { key: "bapt", first: "Test", last: "QuizBapt", email: `folv2.quizbapt.${stamp}@gmail.com` },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let failures = 0;
const step = (name, ok, extra = "") => {
  if (!ok) failures += 1;
  results.push({ name, ok: !!ok, extra });
  console.log(`  ${ok ? "OK   " : "ECHEC"}  ${name}${extra ? " — " + extra : ""}`);
};

function helpers(page) {
  const text = () => page.evaluate(() => document.body.innerText || "");
  const waitText = async (needle, timeout = 15000) => {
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
      const el = nodes.find((n) => (n.innerText || "").trim().toLowerCase().includes(needle.toLowerCase()));
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      el.click();
      return true;
    }, needle);
    if (!ok) throw new Error("clickText " + needle);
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
  const waitInput = async (placeholder, timeout = 12000) => {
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
  const barCount = () =>
    page.evaluate(
      () =>
        Array.from(document.querySelectorAll("span")).filter((s) =>
          (s.className || "").includes("h-1.5 flex-1 rounded-full"),
        ).length,
    );
  const signup = async (account) => {
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await waitText("Créer un compte", 20000);
    await clickText("Créer un compte");
    await waitInput("Prénom", 12000);
    account.signupDirect =
      !(await text()).includes("Pour mon enfant") &&
      !(await text()).includes("Choisissez pour qui");
    await typeInto("Prénom", account.first);
    await typeInto("Nom", account.last);
    await typeInto("Adresse e-mail", account.email);
    await typeInto("Mot de passe", PASSWORD);
    await typeInto("Confirmer le mot de passe", PASSWORD);
    await page.evaluate(() => {
      const cb = document.querySelector('input[type="checkbox"]');
      if (cb && !cb.checked) cb.click();
    });
    await clickText("Créer le compte");
    await waitText("En qui crois-tu", 20000);
  };
  const enterGame = async () => {
    await clickText("Entrer dans le jeu");
    for (let i = 0; i < 60; i += 1) {
      const home = await page.evaluate(() => !!document.querySelector('button[aria-label="Déconnexion"]'));
      if (home) return true;
      await sleep(250);
    }
    return false;
  };
  return { text, waitText, clickText, typeInto, waitInput, barCount, signup, enterGame };
}

/** Relit le parcours enregistré sur le profil (REST) pour vérifier le compte créé. */
async function profilePathway(account) {
  const r = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: account.email, password: PASSWORD, returnSecureToken: true }),
    },
  );
  if (!r.ok) return null;
  const j = await r.json();
  const d = await fetch(`${FS}/users/${j.localId}`, {
    headers: { Authorization: `Bearer ${j.idToken}` },
  });
  if (!d.ok) return null;
  const body = await d.json();
  return {
    user_mode: body?.fields?.user_mode?.stringValue ?? null,
    selected_pathway: body?.fields?.selected_pathway?.stringValue ?? null,
  };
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
    /* ── 1. Bio direct : une seule étape, pas de q2/q3 ─────────────────── */
    const ctx1 = await browser.createBrowserContext();
    const page1 = await ctx1.newPage();
    page1.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 140)));
    const h1 = helpers(page1);
    await h1.signup(ACCOUNTS[0]);
    step("Inscription : « Créer un compte » mène directement au formulaire adulte", ACCOUNTS[0].signupDirect === true);
    step("Q1 : « En Jésus-Christ » proposé", (await h1.text()).includes("En Jésus-Christ"));
    step("Q1 : une seule étape affichée (pas de barre 3 étapes)", (await h1.barCount()) === 0, `barres=${await h1.barCount()}`);
    step("Q1 : aucun texte n'annonce d'autres étapes", !/quiz|questionnaire|étape|etape|commencer le/i.test(await h1.text()));
    await page1.screenshot({ path: path.join(SHOTS, "quiz-01-q1.png") });
    await h1.clickText("En rien");
    const bioHome = await (async () => {
      for (let i = 0; i < 80; i += 1) {
        const home = await page1.evaluate(() => !!document.querySelector('button[aria-label="Déconnexion"]'));
        if (home) return true;
        await sleep(250);
      }
      return false;
    })();
    step("Choix « En rien » : accueil atteint directement (compte Bio créé)", bioHome);
    step("Choix « En rien » : pas d'écran de résultat intermédiaire", !(await h1.text()).includes("Entrer dans le jeu"));
    step("Choix « En rien » : Q2/Q3 jamais posées", !(await h1.text()).includes("Crois-tu que Jésus est le chemin"));
    const bioProfile = await profilePathway(ACCOUNTS[0]);
    step("Profil enregistré en Bio (user_mode + selected_pathway)", bioProfile?.user_mode === "bio" && bioProfile?.selected_pathway === "bio", JSON.stringify(bioProfile));
    await page1.screenshot({ path: path.join(SHOTS, "quiz-02-bio-direct.png") });

    /* ── 1b. Social : Art -> Événements, Sports -> Actualités ──────────── */
    await h1.clickText("Social");
    await h1.waitText("Communautés par pays", 10000);
    await h1.clickText("Cameroun");
    await h1.waitText("Les contenus de cette communauté", 10000);
    const countryText = await h1.text();
    step("Social > pays : « Événements » affiché", countryText.includes("Événements"));
    step("Social > pays : « Actualités » affiché", countryText.includes("Actualités"));
    step("Social > pays : plus de « Art » ni de « Sports »", !countryText.includes("Sports") && !/\bArt\b/.test(countryText), "");
    await page1.screenshot({ path: path.join(SHOTS, "quiz-03-social-pays.png") });

    /* ── 2. Jésus-Christ → les deux autres étapes → Zoé ────────────────── */
    const ctx2 = await browser.createBrowserContext();
    const page2 = await ctx2.newPage();
    page2.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 140)));
    const h2 = helpers(page2);
    await h2.signup(ACCOUNTS[1]);
    step("Jésus-Christ : Q1 sans barre avant le choix", (await h2.barCount()) === 0);
    await h2.clickText("En Jésus-Christ");
    step("Jésus-Christ : Q2 apparaît", await h2.waitText("Crois-tu que Jésus est le chemin", 10000));
    step("Jésus-Christ : aucune barre d'étapes (rien ne révèle la suite)", (await h2.barCount()) === 0, `barres=${await h2.barCount()}`);
    await page2.screenshot({ path: path.join(SHOTS, "quiz-04-q2.png") });
    await h2.clickText("Oui");
    step("« Oui » : Q3 (Actes 2:38) apparaît", await h2.waitText("La Repentance", 10000));
    await page2.screenshot({ path: path.join(SHOTS, "quiz-05-q3.png") });
    await h2.clickText("La Repentance");
    await h2.clickText("Suivant");
    step("Jésus + Oui + Repentance → Zoé", await h2.waitText("Zoé — accompagnement spirituel", 8000));
    await page2.screenshot({ path: path.join(SHOTS, "quiz-06-zoe.png") });
    step("Zoé : « Entrer dans le jeu » mène à l'accueil", await h2.enterGame());
    const zoeProfile = await profilePathway(ACCOUNTS[1]);
    step("Profil enregistré en Zoé (user_mode + selected_pathway)", zoeProfile?.user_mode === "zoe" && zoeProfile?.selected_pathway === "zoe", JSON.stringify(zoeProfile));

    /* ── 3. Jésus + Oui + Baptême seulement → Bio (règle d'origine) ────── */
    const ctx3 = await browser.createBrowserContext();
    const page3 = await ctx3.newPage();
    page3.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 140)));
    const h3 = helpers(page3);
    await h3.signup(ACCOUNTS[2]);
    await h3.clickText("En Jésus-Christ");
    await h3.waitText("Crois-tu que Jésus est le chemin", 10000);
    await h3.clickText("Oui");
    await h3.waitText("La Repentance", 10000);
    await h3.clickText("Le Baptême d'eau");
    await h3.clickText("Suivant");
    step("Jésus + Oui + Baptême sans Repentance → Bio", await h3.waitText("Bio — accompagnement bien-être", 8000));
    step("Bio : « Entrer dans le jeu » mène à l'accueil", await h3.enterGame());
    const baptProfile = await profilePathway(ACCOUNTS[2]);
    step("Profil enregistré en Bio (sans Repentance)", baptProfile?.user_mode === "bio" && baptProfile?.selected_pathway === "bio", JSON.stringify(baptProfile));
  } catch (error) {
    step("Parcours interrompu", false, error.message);
  }

  /* ── Nettoyage : comptes de test ──────────────────────────────────────── */
  console.log("\n  NETTOYAGE :");
  for (const account of ACCOUNTS) {
    try {
      const r = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: account.email, password: PASSWORD, returnSecureToken: true }),
        },
      );
      if (!r.ok) {
        console.log(`    ${account.last} : connexion REST impossible (${r.status})`);
        continue;
      }
      const j = await r.json();
      for (const docPath of [`users/${j.localId}`, `directory/${j.localId}`, `presence/${j.localId}`]) {
        await fetch(`${FS}/${docPath}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${j.idToken}` },
        });
      }
      await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: j.idToken }),
      });
      console.log(`    ${account.last} supprimé`);
    } catch (error) {
      console.log("    nettoyage :", error.message);
    }
  }

  console.log(`\n  ERREURS CONSOLE : ${errors.length}`);
  errors.slice(0, 5).forEach((line) => console.log("   -", line));
  console.log(`\n  RESULTAT : ${results.length - failures}/${results.length} etapes OK`);
  await browser.close();
  process.exitCode = failures > 0 ? 2 : 0;
})();

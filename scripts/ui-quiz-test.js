/**
 * Test d'interface : nouveau questionnaire BIO et ZOÉ.
 *  - 10 thèmes × 4 sous-dimensions × 5 questions à 4 réponses (Oui / Non /
 *    Parfois / Incertain / Pas vraiment) ;
 *  - score 0..15 enregistré par tour (Oui=3, Parfois=2, Pas vraiment=1, Non=0) ;
 *  - plus aucune trace des anciennes questions.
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
const BIO = { first: "Test", last: "QuizBio", email: `folv2.qz.bio.${stamp}@gmail.com`, mode: "bio" };
const ZOE = { first: "Test", last: "QuizZoe", email: `folv2.qz.zoe.${stamp}@gmail.com`, mode: "zoe" };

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

async function createAccount(user) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: user.email, password: PASSWORD, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error("signUp " + JSON.stringify(j));
  user.uid = j.localId;
  user.token = j.idToken;
  const p = await fetch(`${FS}/users/${user.uid}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${user.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: {
        first_name: s(user.first),
        last_name: s(user.last),
        user_name: s(`${user.first} ${user.last}`),
        email: s(user.email),
        isMinor: b(false),
        user_mode: s(user.mode),
        selected_pathway: s(user.mode),
        created_at: s(new Date().toISOString()),
      },
    }),
  });
  return p.status;
}
async function readProfileField(user, field) {
  const r = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: PASSWORD, returnSecureToken: true }),
    },
  );
  if (!r.ok) return null;
  const j = await r.json();
  const d = await fetch(`${FS}/users/${j.localId}`, {
    headers: { Authorization: `Bearer ${j.idToken}` },
  });
  if (!d.ok) return null;
  const body = await d.json();
  return body?.fields?.[field]?.integerValue ?? body?.fields?.[field]?.doubleValue ?? null;
}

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
    await sleep(600);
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
  /** Répond aux 5 questions du tour : optionIndex = 0 Oui, 1 Non, 2 Parfois, 3 Pas vraiment. */
  const answerAll = async (optionIndexes) => {
    const ok = await page.evaluate((optionIndexes) => {
      const labels = ["Oui", "Non", "Parfois / Incertain", "Pas vraiment"];
      const buttons = Array.from(document.querySelectorAll("button")).filter((btn) => {
        if (!btn.offsetParent) return false;
        const t = (btn.innerText || "").trim();
        return labels.includes(t);
      });
      if (buttons.length !== 20) return false;
      optionIndexes.forEach((optIdx, qIdx) => {
        buttons[qIdx * 4 + optIdx].click();
      });
      return true;
    }, optionIndexes);
    if (!ok) throw new Error("boutons de réponse introuvables (20 attendus)");
    await sleep(400);
  };
  const validateEnabled = () =>
    page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll("button")).find(
        (b) => (b.innerText || "").trim() === "Valider" && b.offsetParent !== null,
      );
      return !!btn && !btn.disabled;
    });
  return { text, waitText, clickText, typeInto, waitInput, login, answerAll, validateEnabled };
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
    await createAccount(BIO);
    await createAccount(ZOE);

    /* ───────────── BIO (αlpha) ───────────── */
    const ctxBio = await browser.createBrowserContext();
    const pageBio = await ctxBio.newPage();
    pageBio.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 140)));
    const hBio = helpers(pageBio);
    step("BIO : connexion", await hBio.login(BIO));
    await hBio.clickText("αlpha");
    step("BIO : menu αlpha ouvert", await hBio.waitText("PAROLE", 10000));
    await hBio.clickText("PAROLE");
    step("BIO : thème du document affiché (« Connaissance de soi, croyance »)", await hBio.waitText("Connaissance de soi, croyance", 10000));
    const bioDim = await hBio.text();
    step(
      "BIO : les 4 sous-dimensions sont les titres du document",
      bioDim.includes("Pensées et croyance") && bioDim.includes("Motivation et croyance") && bioDim.includes("Actions et croyance") && bioDim.includes("Émotions et croyance"),
    );
    step("BIO : anciennes questions absentes", !bioDim.includes("J'ai exploré la parole de Dieu") && !bioDim.includes("Sélectionnez 1 à 3 réponses"));
    await pageBio.screenshot({ path: path.join(SHOTS, "quiz-10-bio-dimension.png") });

    await hBio.clickText("Pensées et croyance");
    step("BIO : questionnaire ouvert sur la 1re sous-dimension", await hBio.waitText("1. As-tu pris le temps de réfléchir sur les valeurs de ta croyance ?", 10000));
    const bioModal = await pageBio.evaluate(() => {
      const labels = ["Oui", "Non", "Parfois / Incertain", "Pas vraiment"];
      const buttons = Array.from(document.querySelectorAll("button")).filter((btn) => {
        if (!btn.offsetParent) return false;
        return labels.includes((btn.innerText || "").trim());
      });
      const counts = {};
      labels.forEach((l) => {
        counts[l] = buttons.filter((b) => (b.innerText || "").trim() === l).length;
      });
      return counts;
    });
    step(
      "BIO : 5 questions × 4 réponses (Oui/Non/Parfois/Pas vraiment)",
      bioModal["Oui"] === 5 && bioModal["Non"] === 5 && bioModal["Parfois / Incertain"] === 5 && bioModal["Pas vraiment"] === 5,
      JSON.stringify(bioModal),
    );
    step("BIO : rappel de la période (« semaine écoulée »)", (await hBio.text()).includes("les questions portent sur la semaine écoulée"));
    step("BIO : valider est désactivé tant que tout n'est pas répondu", !(await hBio.validateEnabled()));
    await pageBio.screenshot({ path: path.join(SHOTS, "quiz-11-bio-questions.png") });

    await hBio.answerAll([0, 0, 0, 0, 0]); // 5 × Oui = 15
    step("BIO : valider devient actif après les 5 réponses", await hBio.validateEnabled());
    await hBio.clickText("Valider");
    step("BIO : tour enregistré — score 15 / 15 affiché", await hBio.waitText("Score : 15 / 15", 10000));
    step("BIO : tour verrouillé pour la semaine (« Fait cette semaine »)", await hBio.waitText("Fait cette semaine", 8000));
    const round2Open = await pageBio.evaluate(() => {
      const btn = Array.from(document.querySelectorAll("button")).find(
        (b) => (b.innerText || "").includes("Motivation et croyance") && b.offsetParent !== null,
      );
      return !!btn && !btn.disabled;
    });
    step("BIO : le tour suivant (« Motivation et croyance ») est débloqué", round2Open);
    const bioScore = await readProfileField(BIO, "alpha_parole_round_1_score");
    step("BIO : profil — alpha_parole_round_1_score = 15", String(bioScore) === "15", `valeur=${bioScore}`);
    await pageBio.screenshot({ path: path.join(SHOTS, "quiz-12-bio-score.png") });

    /* ───────────── ZOÉ (Ωmega) ───────────── */
    const ctxZoe = await browser.createBrowserContext();
    const pageZoe = await ctxZoe.newPage();
    pageZoe.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 140)));
    const hZoe = helpers(pageZoe);
    step("ZOÉ : connexion", await hZoe.login(ZOE));
    await hZoe.clickText("Ωmega");
    step("ZOÉ : menu Ωmega ouvert", await hZoe.waitText("COGNITIF", 10000));
    await hZoe.clickText("COGNITIF");
    step("ZOÉ : thème « Développement intellectuel et mental »", await hZoe.waitText("Développement intellectuel et mental", 10000));
    const zoeDim = await hZoe.text();
    step(
      "ZOÉ : les mêmes sous-dimensions du document",
      zoeDim.includes("Pensées et connaissances") && zoeDim.includes("Motivation et attitudes") && zoeDim.includes("Actions et comportements") && zoeDim.includes("Émotions et ressenti"),
    );
    step("ZOÉ : anciennes questions absentes", !zoeDim.includes("Mon apprentissage aujourd'hui était"));
    await pageZoe.screenshot({ path: path.join(SHOTS, "quiz-13-zoe-dimension.png") });

    await hZoe.clickText("Pensées et connaissances");
    step("ZOÉ : questionnaire ouvert (1re question du document)", await hZoe.waitText("1. As-tu approfondi tes connaissances sur un sujet", 10000));
    const zoe20 = await pageZoe.evaluate(() => {
      const labels = ["Oui", "Non", "Parfois / Incertain", "Pas vraiment"];
      return Array.from(document.querySelectorAll("button")).filter((b) => b.offsetParent && labels.includes((b.innerText || "").trim())).length;
    });
    step("ZOÉ : 20 boutons de réponse (5 × 4)", zoe20 === 20, `trouves=${zoe20}`);
    await pageZoe.screenshot({ path: path.join(SHOTS, "quiz-14-zoe-questions.png") });

    // Oui(3) + Non(0) + Parfois(2) + Pas vraiment(1) + Oui(3) = 9
    await hZoe.answerAll([0, 1, 2, 3, 0]);
    await hZoe.clickText("Valider");
    step("ZOÉ : tour enregistré — score 9 / 15 affiché", await hZoe.waitText("Score : 9 / 15", 10000));
    const zoeScore = await readProfileField(ZOE, "omega_cognitif_round_1_score");
    step("ZOÉ : profil — omega_cognitif_round_1_score = 9", String(zoeScore) === "9", `valeur=${zoeScore}`);
    await pageZoe.screenshot({ path: path.join(SHOTS, "quiz-15-zoe-score.png") });

    // Dimension Ωmega sans questionnaire : message inchangé
    await pageZoe.evaluate(() => {
      const btn = document.querySelector('button[aria-label="Retour"]');
      if (btn) btn.click();
    });
    await sleep(700);
    await hZoe.waitText("FRUITS", 8000);
    await hZoe.clickText("FRUITS");
    step("ZOÉ : dimension sans questionnaire → message d'absence de contenu", await hZoe.waitText("n'existe pas encore", 8000));
  } catch (error) {
    step("Parcours interrompu", false, error.message);
  }

  /* ───────────── Nettoyage ───────────── */
  console.log("\n  NETTOYAGE :");
  for (const user of [BIO, ZOE]) {
    if (!user.uid) continue;
    try {
      for (const docPath of [`users/${user.uid}`, `directory/${user.uid}`, `presence/${user.uid}`]) {
        await fetch(`${FS}/${docPath}`, { method: "DELETE", headers: { Authorization: `Bearer ${user.token}` } });
      }
      await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: user.token }),
      });
      console.log(`    ${user.last} supprimé`);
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

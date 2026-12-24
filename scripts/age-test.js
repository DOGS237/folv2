/** Verifie l'ecran « Inscrire un enfant » : tranches d'age limitees a 12 ans et plus. */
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
const P = { email: `folv2.ageparent.${stamp}@gmail.com` };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let failures = 0;
const step = (name, ok, extra = "") => {
  if (!ok) failures += 1;
  results.push({ name, ok: !!ok, extra });
  console.log(`  ${ok ? "OK   " : "ECHEC"}  ${name}${extra ? " — " + extra : ""}`);
};

(async () => {
  const up = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: P.email, password: PASSWORD, returnSecureToken: true }),
  }).then((r) => r.json());
  P.uid = up.localId;
  P.token = up.idToken;
  await fetch(`${FS}/users/${P.uid}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${P.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      fields: {
        first_name: { stringValue: "Test" },
        last_name: { stringValue: "Age" },
        user_name: { stringValue: "Test Age" },
        email: { stringValue: P.email },
        isMinor: { booleanValue: false },
        user_mode: { stringValue: "bio" },
      },
    }),
  });

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--window-size=430,900"],
    defaultViewport: { width: 430, height: 900 },
  });
  const page = await browser.newPage();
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
    await sleep(800);
  };
  const typeInto = async (placeholder, value) => {
    await page.evaluate(
      (placeholder, value) => {
        const input = Array.from(document.querySelectorAll("input")).find(
          (i) => i.placeholder === placeholder && i.offsetParent !== null,
        );
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      },
      placeholder,
      value,
    );
  };

  try {
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await waitText("J'ai déjà un compte", 20000);
    await clickText("J'ai déjà un compte");
    await sleep(600);
    await typeInto("Adresse e-mail", P.email);
    await typeInto("Mot de passe", PASSWORD);
    await clickText("Se connecter");
    await sleep(2500);
    step("Parent connecte (accueil)", await waitText("αlpha", 8000));

    await clickText("Groupe");
    step("Page Groupe ouverte", await waitText("Familles", 8000));
    await clickText("Familles");
    step("Espace Famille ouvert", await waitText("Inscrire un enfant", 8000));
    await clickText("Inscrire un enfant");
    step("Formulaire « Inscrire un enfant » ouvert", await waitText("Nouveau compte enfant", 8000));
    await sleep(500);

    const options = await page.evaluate(() =>
      Array.from(document.querySelectorAll("select option")).map((o) => o.textContent.trim()),
    );
    step("Tranches proposees : 12-14 ans et 15-17 ans uniquement", JSON.stringify(options) === JSON.stringify(["12-14 ans", "15-17 ans"]), JSON.stringify(options));
    step("Mention « Âge minimum ... 12 ans »", (await text()).toLowerCase().includes("âge minimum"), "");
    await page.screenshot({ path: path.join(SHOTS, "age-01-formulaire-enfant.png") });
  } catch (error) {
    step("Parcours interrompu", false, error.message);
  }

  console.log("  nettoyage...");
  try {
    await fetch(`${FS}/users/${P.uid}`, { method: "DELETE", headers: { Authorization: `Bearer ${P.token}` } });
    await fetch(`${FS}/directory/${P.uid}`, { method: "DELETE", headers: { Authorization: `Bearer ${P.token}` } });
    await fetch(`${FS}/presence/${P.uid}`, { method: "DELETE", headers: { Authorization: `Bearer ${P.token}` } });
    await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: P.token }),
    });
    console.log("  compte parent de test supprime");
  } catch (e) {
    console.log("  nettoyage :", e.message);
  }
  console.log(`\n  RESULTAT : ${results.length - failures}/${results.length} etapes OK`);
  await browser.close();
  process.exitCode = failures > 0 ? 2 : 0;
})();

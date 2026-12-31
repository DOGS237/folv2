/**
 * Test d'interface : parcours d'inscription complet dans un vrai Chrome.
 * Cible : le build local (http://127.0.0.1:4173).
 */
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const URL = process.env.FOL_URL || "http://127.0.0.1:4173/";
const CHROME = process.env.CHROME_PATH || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const SHOTS = process.env.FOL_SHOTS || path.join(__dirname, "..", ".ui-shots");
fs.mkdirSync(SHOTS, { recursive: true });

const stamp = Date.now();
const email = `folv2.ui.${stamp}@gmail.com`;
const password = "Test!FOLV2-2026-xyz";
const firstName = "Test";
const lastName = "Inscription";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
let failures = 0;
const step = (name, ok, extra = "") => {
  if (!ok) failures += 1;
  results.push({ name, ok: !!ok, extra });
  console.log(`  ${ok ? "OK   " : "ECHEC"}  ${name}${extra ? " — " + extra : ""}`);
};

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--window-size=430,900"],
    defaultViewport: { width: 430, height: 900 },
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 200));
  });
  page.on("pageerror", (error) => errors.push("pageerror: " + error.message.slice(0, 200)));

  const bodyText = () => page.evaluate(() => document.body.innerText || "");
  const waitText = async (needle, timeout = 20000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if ((await bodyText()).includes(needle)) return true;
      await sleep(200);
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
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, name + ".png") });

  const clickText = async (needle) => {
    const ok = await page.evaluate((needle) => {
      const nodes = Array.from(
        document.querySelectorAll("button, a, [role=button]"),
      ).filter((element) => element.offsetParent !== null);
      const element = nodes.find((node) =>
        (node.innerText || "").trim().toLowerCase().includes(needle.toLowerCase()),
      );
      if (!element) return false;
      element.scrollIntoView({ block: "center" });
      element.click();
      return true;
    }, needle);
    if (!ok) throw new Error(`clickText: introuvable « ${needle} »`);
    await sleep(600);
  };

  const typeInto = async (placeholder, value) => {
    const ok = await page.evaluate(
      (placeholder, value) => {
        const input = Array.from(document.querySelectorAll("input")).find(
          (candidate) =>
            candidate.placeholder === placeholder && candidate.offsetParent !== null,
        );
        if (!input) return false;
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        ).set;
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      },
      placeholder,
      value,
    );
    if (!ok) throw new Error(`typeInto: champ « ${placeholder} » introuvable`);
  };

  try {
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    step("Écran de bienvenue affiché", await waitText("Créer un compte"));
    await shot("01-bienvenue");

    // Plus de choix « Pour moi / Pour mon enfant » à l'entrée : un adulte crée
    // directement son compte ; l'enfant s'inscrit depuis le compte d'un parent.
    await clickText("Créer un compte");
    const adultForm = await waitInput("Prénom");
    const welcomeText = await bodyText();
    step(
      "« Créer un compte » → directement le formulaire adulte (pas de choix enfant)",
      adultForm &&
        !welcomeText.includes("Pour mon enfant") &&
        !welcomeText.includes("Choisissez pour qui"),
    );
    await shot("02-formulaire-adulte");

    await typeInto("Prénom", firstName);
    await typeInto("Nom", lastName);
    await typeInto("Adresse e-mail", email);
    await typeInto("Mot de passe", password);
    await typeInto("Confirmer le mot de passe", password);
    await page.evaluate(() => {
      const checkbox = document.querySelector('input[type="checkbox"]');
      if (checkbox) checkbox.click();
    });
    await clickText("Créer le compte");

    // Une seule question au départ, aucun écran d'introduction, aucun texte
    // n'annonçant d'autres étapes.
    const q1 = await waitText("En qui crois-tu", 30000);
    step(
      "Compte créé → directement la question unique",
      q1,
      q1 ? "" : (await bodyText()).slice(0, 160).replace(/\n/g, " | "),
    );
    const q1Text = await bodyText();
    step(
      "Aucun texte n'annonce d'autres étapes (quiz / questionnaire / étape)",
      !/quiz|questionnaire|tape|commencer le/i.test(q1Text),
      "",
    );
    await shot("03-question-unique");

    if (q1) {
      // Jésus-Christ → les deux autres étapes apparaissent ; Oui + Repentance → Zoé.
      await clickText("En Jésus-Christ");
      step("Jésus-Christ → question 2", await waitText("Crois-tu que Jésus est le chemin", 10000));
      await clickText("Oui");
      step("« Oui » → question 3", await waitText("La Repentance", 10000));
      await clickText("La Repentance");
      await clickText("Suivant");
      step("Résultat Zoé affiché", await waitText("Zoé — accompagnement spirituel", 10000));
      await shot("04-resultat-zoe");
      await clickText("Entrer dans le jeu");
    }

    await sleep(800);
    const onHome = await page.evaluate(
      () =>
        !!document.querySelector('button[aria-label="Déconnexion"]') ||
        (document.body.innerText || "").includes("Tableau de bord"),
    );
    step(
      "Accueil atteint après le parcours",
      onHome,
      onHome ? "" : (await bodyText()).slice(0, 140).replace(/\n/g, " | "),
    );
    await shot("05-accueil");

    if (onHome) {
      // Un parent connecté inscrit un enfant depuis son compte : Groupe → Familles.
      await clickText("Groupe");
      step("Page Groupe ouverte", await waitText("Familles", 10000));
      await clickText("Familles");
      step("Espace Famille ouvert", await waitText("Inscrire un enfant", 10000));
      await clickText("Inscrire un enfant");
      const familyForm = await waitText("Nouveau compte enfant", 12000);
      step("Un parent connecté peut inscrire un enfant depuis son compte", familyForm);
      await shot("06-inscrire-enfant");

      // Retour jusqu'à l'accueil puis déconnexion.
      for (let i = 0; i < 6; i += 1) {
        if (await waitText("Tableau de bord", 1200)) break;
        await page.evaluate(() => {
          const button = document.querySelector('button[aria-label="Retour"]');
          if (button) button.click();
        });
        await sleep(500);
      }
      await page.evaluate(() => {
        const button = document.querySelector('button[aria-label="Déconnexion"]');
        if (button) button.click();
      });
      step("Déconnexion → écran de bienvenue", await waitText("Bienvenue", 15000));
    }

    // Lien « Créer un compte » depuis la page de connexion → formulaire adulte.
    await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll("button"));
      const el = nodes.find((n) => (n.innerText || "").includes("J'ai déjà un compte"));
      if (el) el.click();
    });
    await waitText("Se connecter", 10000);
    await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll("button"));
      const el = nodes.find((n) => (n.innerText || "").includes("Créer un compte"));
      if (el) el.click();
    });
    step(
      "Depuis la connexion, « Créer un compte » → formulaire adulte directement",
      (await waitInput("Prénom", 10000)) && !(await bodyText()).includes("Pour mon enfant"),
    );
  } catch (error) {
    step("Parcours interrompu", false, error.message);
    await shot("99-erreur");
  }

  // Nettoyage : le compte de test supprime ses propres documents (les regles
  // l'autorisent) puis son compte Auth.
  try {
    const config = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, "..", "firebase-applet-config.json"),
        "utf8",
      ),
    );
    const firestore = `https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents`;
    const signInResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
    );
    const signIn = await signInResponse.json();
    if (signInResponse.ok) {
      const idToken = signIn.idToken;
      const uid = signIn.localId;
      for (const docPath of [`users/${uid}`, `directory/${uid}`, `presence/${uid}`]) {
        const response = await fetch(`${firestore}/${docPath}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${idToken}` },
        });
        console.log(`  nettoyage ${docPath} : HTTP ${response.status}`);
      }
      const deleted = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${config.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        },
      );
      console.log(`  nettoyage compte Auth : HTTP ${deleted.status}`);
    } else {
      console.log("  nettoyage : compte de test absent (pas cree)");
    }
  } catch (cleanupError) {
    console.log("  nettoyage : erreur", cleanupError.message);
  }

  console.log("\n  ERREURS CONSOLE :", errors.length);
  errors.slice(0, 8).forEach((line) => console.log("   -", line));
  console.log(`\n  RESULTAT : ${results.length - failures}/${results.length} etapes OK`);
  console.log(`  compte de test : ${email}`);
  await browser.close();
  process.exitCode = failures > 0 ? 2 : 0;
})();


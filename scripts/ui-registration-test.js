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
        (node.innerText || "").trim().includes(needle),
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

    await clickText("Créer un compte");
    step("Écran de choix d'inscription", await waitText("Choisissez pour qui"));
    await shot("02-choix-inscription");

    await clickText("Pour mon enfant");
    const loginForChild = await waitInput("Adresse e-mail");
    const stillChoice = (await bodyText()).includes("Choisissez pour qui");
    step(
      "« Pour mon enfant » (non connecté) → écran de connexion",
      loginForChild && !stillChoice,
    );
    await shot("03-connexion-intention-enfant");

    // Retour depuis la connexion → écran de bienvenue → choix → « Pour moi »
    await page.evaluate(() => {
      const button = document.querySelector('button[aria-label="Retour"]');
      if (button) button.click();
    });
    await sleep(700);
    step("Retour depuis la connexion → écran de bienvenue", await waitText("Bienvenue", 6000));
    await clickText("Créer un compte");
    await waitText("Choisissez pour qui", 6000);
    await clickText("Pour moi");
    step("« Pour moi » → formulaire adulte", await waitInput("Prénom"));

    await typeInto("Prénom", firstName);
    await typeInto("Nom", lastName);
    await typeInto("Adresse e-mail", email);
    await typeInto("Mot de passe", password);
    await typeInto("Confirmer le mot de passe", password);
    await page.evaluate(() => {
      const checkbox = document.querySelector('input[type="checkbox"]');
      if (checkbox) checkbox.click();
    });
    await shot("04-formulaire-adulte");

    const beforeSubmit = await bodyText();
    if (beforeSubmit.includes("J'accepte les")) {
      // déjà coché si le site coche par défaut
    }
    await clickText("Créer le compte");

    const quiz = await waitText("Commencer le quiz", 30000);
    step("Compte créé → écran de choix du parcours", quiz, quiz ? "" : (await bodyText()).slice(0, 160).replace(/\n/g, " | "));
    await shot("05-choix-parcours");

    if (quiz) {
      await clickText("Commencer le quiz");
      await sleep(500);
      const choiceText = await page.evaluate(() => {
        const buttons = Array.from(document.querySelectorAll("button")).filter(
          (button) =>
            button.offsetParent !== null &&
            !button.getAttribute("aria-label"),
        );
        const option = buttons.find((button) => {
          const label = (button.innerText || "").trim();
          return label.length > 0 && !label.startsWith("Commencer");
        });
        if (!option) return null;
        const label = option.innerText.trim();
        option.click();
        return label;
      });
      step("Question 1 répondue", !!choiceText, choiceText ? choiceText.split("\n")[0].slice(0, 30) : "");
      await sleep(700);
      await clickText("Oui");
      await sleep(700);
      await clickText("Suivant");
      const resultShown = await waitText("Entrer dans le jeu", 10000);
      step("Résultat du parcours affiché", resultShown);
      await shot("06-resultat-parcours");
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
    await shot("07-accueil");

    if (onHome) {
      await page.evaluate(() => {
        const button = document.querySelector('button[aria-label="Déconnexion"]');
        if (button) button.click();
      });
      step("Déconnexion → écran de bienvenue", await waitText("Bienvenue", 15000));
    }

    // Parcours enfant avec intention : inscription → connexion → formulaire enfant
    await clickText("Créer un compte");
    await waitText("Choisissez pour qui");
    await clickText("Pour mon enfant");
    const loginShown = await waitInput("Adresse e-mail");
    step("« Pour mon enfant » → connexion", loginShown);
    if (loginShown) {
      await typeInto("Adresse e-mail", email);
      await typeInto("Mot de passe", password);
      await clickText("Se connecter");
      const familyForm = await waitText("Nouveau compte enfant", 25000);
      step(
        "Après connexion → formulaire « Inscrire un enfant »",
        familyForm,
        familyForm ? "" : (await bodyText()).slice(0, 160).replace(/\n/g, " | "),
      );
      await shot("08-formulaire-enfant");

      if (familyForm) {
        // Déjà connecté : retour au choix puis « Pour mon enfant » → même formulaire
        await page.evaluate(() => {
          const button = document.querySelector('button[aria-label="Retour"]');
          if (button) button.click();
        });
        await sleep(700);
        if (await waitText("Choisissez pour qui", 5000)) {
          await clickText("Pour mon enfant");
          const backToFamily = await waitText("Nouveau compte enfant", 8000);
          step("Déjà connecté : « Pour mon enfant » → formulaire enfant", backToFamily);
        }
      }
    }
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


/**
 * Test d'interface : badge de non-lus sur l'icône de chat + réponse à un message
 * (en privé et dans le groupe familial).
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
const A = { first: "Test", last: "Alpha", email: `folv2.nA.${stamp}@gmail.com` };
const B = { first: "Test", last: "Bravo", email: `folv2.nB.${stamp}@gmail.com` };
const P = { first: "Test", last: "Parent", email: `folv2.nP.${stamp}@gmail.com` };
const C = { first: "Test", last: "Enfant", email: `folv2.nC.${stamp}@gmail.com` };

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
const ts = (iso) => ({ timestampValue: iso });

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
  const waitFn = async (fn, timeout = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await page.evaluate(fn)) return true;
      await sleep(300);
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
  /** Clic sur la bulle de message contenant `needle` (sélection pour répondre). */
  const tapBubble = async (needle) => {
    const ok = await page.evaluate((needle) => {
      const nodes = Array.from(document.querySelectorAll('[role="button"]')).filter(
        (e) => e.offsetParent !== null && (e.innerText || "").includes(needle),
      );
      const el = nodes[nodes.length - 1];
      if (!el) return false;
      el.scrollIntoView({ block: "center" });
      el.click();
      return true;
    }, needle);
    if (!ok) throw new Error(`tapBubble introuvable : ${needle}`);
    await sleep(500);
  };
  const hasQuote = (needle) =>
    page.evaluate((needle) => {
      return Array.from(document.querySelectorAll(".border-l-2")).some((el) =>
        (el.innerText || "").includes(needle),
      );
    }, needle);
  const badgeIn = (label) =>
    page.evaluate((label) => {
      const button = Array.from(document.querySelectorAll("button[aria-label]")).find((b) =>
        (b.getAttribute("aria-label") || "").toLowerCase().includes(label.toLowerCase()),
      );
      if (!button) return null;
      const spans = Array.from(button.querySelectorAll("span"));
      const badge = spans.find((sp) => /^\d+\+?$/.test((sp.innerText || "").trim()));
      return badge ? badge.innerText.trim() : "";
    }, label);
  return { text, waitText, waitFn, clickText, clickAria, typeInto, waitInput, tapBubble, hasQuote, badgeIn };
}

async function login(page, h, user) {
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await h.waitText("J'ai déjà un compte", 20000);
  await h.clickText("J'ai déjà un compte");
  await h.waitInput("Adresse e-mail", 15000);
  await h.typeInto("Adresse e-mail", user.email);
  await h.typeInto("Mot de passe", PASSWORD);
  await h.clickText("Se connecter");
  for (let i = 0; i < 100; i += 1) {
    const connected = await page.evaluate(
      () => !!document.querySelector('button[aria-label="Déconnexion"]'),
    );
    if (connected) {
      await sleep(900);
      return true;
    }
    await sleep(250);
  }
  return false;
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--window-size=430,900"],
    defaultViewport: { width: 430, height: 900 },
  });
  const errors = { A: [], B: [], C: [] };
  try {
    /* ───────── 1. Privé : badge + réponse ───────── */
    await signUp(A);
    await signUp(B);
    for (const user of [A, B]) {
      await patch(
        `users/${user.uid}`,
        {
          first_name: s(user.first),
          last_name: s(user.last),
          user_name: s(`${user.first} ${user.last}`),
          email: s(user.email),
          isMinor: b(false),
          user_mode: s("bio"),
          created_at: s(new Date().toISOString()),
        },
        user.token,
      );
    }
    const pageA = await browser.newPage();
    const ctxB = await browser.createBrowserContext();
    const pageB = await ctxB.newPage();
    const hA = helpers(pageA);
    const hB = helpers(pageB);
    for (const [key, page] of [["A", pageA], ["B", pageB]]) {
      page.on("console", (m) => {
        if (m.type() === "error") errors[key].push(m.text().slice(0, 140));
      });
    }
    step("A se connecte", await login(pageA, hA, A));
    step("B se connecte", await login(pageB, hB, B));

    await hA.clickAria("Messagerie");
    step("A ouvre la messagerie via l'icône de chat", await hA.waitInput("Rechercher une personne par son nom…", 10000));
    await hA.typeInto("Rechercher une personne par son nom…", "Test Bravo");
    step("A trouve B", await hA.waitText("Test Bravo", 10000));
    await hA.clickText("Test Bravo");
    await hA.waitInput("Écrivez un message…", 12000);
    await hA.typeInto("Écrivez un message…", "Bonjour Bravo");
    await hA.clickAria("Envoyer");
    step("A envoie un message privé", await hA.waitText("Bonjour Bravo", 8000));

    const badgeAfterPrivate = await (async () => {
      for (let i = 0; i < 50; i += 1) {
        const badge = await hB.badgeIn("Messagerie");
        if (badge) return badge;
        await sleep(300);
      }
      return "";
    })();
    step("B voit un badge sur l'icône de chat (privé)", badgeAfterPrivate === "1", `badge="${badgeAfterPrivate}"`);
    await pageB.screenshot({ path: path.join(SHOTS, "notif-01-badge-prive.png") });

    await hB.clickAria("Messagerie");
    await hB.waitText("Test Alpha", 10000);
    await hB.clickText("Test Alpha");
    step("B ouvre la conversation", await hB.waitInput("Écrivez un message…", 12000));
    await hB.waitText("Bonjour Bravo", 10000);
    await hB.tapBubble("Bonjour Bravo");
    await hB.typeInto("Écrivez un message…", "Ma réponse à toi");
    await hB.clickAria("Envoyer");
    step("B répond en sélectionnant le message", await hB.waitText("Ma réponse à toi", 8000));
    step("La réponse affiche le message cité (B)", await hB.hasQuote("Bonjour Bravo"));
    step("A reçoit la réponse en direct", await hA.waitText("Ma réponse à toi", 15000));
    step("La réponse affiche le message cité (A)", await hA.hasQuote("Bonjour Bravo"));
    await pageA.screenshot({ path: path.join(SHOTS, "notif-02-reponse-prive.png") });

    /* ───────── 2. Groupe : badge + réponse ───────── */
    await signUp(P);
    await signUp(C);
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
    await create(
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
    await create(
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

    const ctxC = await browser.createBrowserContext();
    const pageC = await ctxC.newPage();
    const hC = helpers(pageC);
    pageC.on("console", (m) => {
      if (m.type() === "error") errors.C.push(m.text().slice(0, 140));
    });
    step("L'enfant se connecte", await login(pageC, hC, C));
    // Laisse le temps au compteur de non-lus de s'initialiser (marque de lecture).
    await sleep(3000);
    try {
      const profileResponse = await fetch(`${FS}/users/${C.uid}`, {
        headers: { Authorization: `Bearer ${C.token}` },
      });
      const profileBody = await profileResponse.json();
      const marks = profileBody?.fields?.family_read_marks;
      console.log("  marque de lecture de l'enfant :", marks ? JSON.stringify(marks.mapValue?.fields ?? {}).slice(0, 160) : "(absente)");
    } catch (e) {
      console.log("  lecture profil :", e.message);
    }

    // Le parent écrit dans le groupe (via REST) pendant que l'enfant est sur l'accueil.
    const posted = await create(
      `familyChats/${P.uid}/messages`,
      `m${stamp}`,
      {
        senderId: s(P.uid),
        text: s("Message du groupe"),
        replyTo: { nullValue: null },
        createdAt: ts(new Date().toISOString()),
      },
      P.token,
    );
    step("Le parent écrit dans le groupe", posted === 200, `HTTP ${posted}`);
    const badgeGroup = await (async () => {
      for (let i = 0; i < 60; i += 1) {
        const badge = await hC.badgeIn("Messagerie");
        if (badge) return badge;
        await sleep(300);
      }
      return "";
    })();
    step("L'enfant voit un badge de non-lus (groupe)", badgeGroup === "1", `badge="${badgeGroup}"`);
    await pageC.screenshot({ path: path.join(SHOTS, "notif-03-badge-groupe.png") });

    await hC.clickAria("Messagerie");
    await hC.clickText("Ouvrir le chat familial");
    step("L'enfant ouvre le chat familial", await hC.waitInput("Écrivez à votre famille…", 15000));
    step("Il voit le message du groupe", await hC.waitText("Message du groupe", 10000));
    await hC.tapBubble("Message du groupe");
    await hC.typeInto("Écrivez à votre famille…", "Réponse de l'enfant");
    await hC.clickAria("Envoyer");
    step("L'enfant répond dans le groupe", await hC.waitText("Réponse de l'enfant", 8000));
    step("La réponse du groupe affiche le message cité", await hC.hasQuote("Message du groupe"));
    await pageC.screenshot({ path: path.join(SHOTS, "notif-04-reponse-groupe.png") });
  } catch (error) {
    step("Parcours interrompu", false, error.message);
  }

  /* ───────── Nettoyage ───────── */
  console.log("\n  NETTOYAGE :");
  try {
    for (const user of [A, B, P, C]) {
      if (!user.uid) continue;
      for (const p of [`users/${user.uid}`, `directory/${user.uid}`, `presence/${user.uid}`]) {
        await erase(p, user.token);
      }
    }
    if (A.uid && B.uid) {
      // conversation privée : non supprimable (règles) — rien à faire.
    }
    if (P.uid && C.uid) {
      await erase(`families/${P.uid}/children/${C.uid}`, P.token);
    }
    for (const user of [A, B, P, C]) {
      if (user.token) await deleteAuth(user.token);
    }
    console.log("  comptes et fiches de test supprimés");
  } catch (e) {
    console.log("  nettoyage :", e.message);
  }

  console.log("\n  ERREURS CONSOLE :", `A=${errors.A.length}`, `B=${errors.B.length}`, `C=${errors.C.length}`);
  for (const key of ["A", "B", "C"]) errors[key].slice(0, 4).forEach((l) => console.log(`   ${key}:`, l));
  console.log(`\n  RESULTAT : ${results.length - failures}/${results.length} etapes OK`);
  await browser.close();
  process.exitCode = failures > 0 ? 2 : 0;
})();

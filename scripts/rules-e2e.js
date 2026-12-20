/**
 * Test de bout en bout des regles Firestore, avec de vrais comptes jetables.
 *
 * Cree 2 adultes (A, B) et 1 enfant (C, rattache a A), exerce les flux reels
 * via l'API REST (identiques a ceux de l'application), verifie allowed/denied,
 * puis supprime tout (documents + comptes).
 */
const fs = require("fs");
const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");

const keyPath = process.argv[2];
const serviceAccount = JSON.parse(fs.readFileSync(keyPath, "utf8"));
const project = serviceAccount.project_id;
const appConfig = JSON.parse(
  fs.readFileSync(
    require("path").join(__dirname, "..", "firebase-applet-config.json"),
    "utf8",
  ),
);
const apiKey = appConfig.apiKey;
const FS = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`;

initializeApp({ credential: cert(serviceAccount), projectId: project });
const adminDb = getFirestore();
const adminAuth = getAuth();

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ valeurs de champs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const s = (v) => ({ stringValue: v });
const b = (v) => ({ booleanValue: v });
const i = (v) => ({ integerValue: String(v) });
const ts = (iso) => ({ timestampValue: iso });
const arr = (values) => ({ arrayValue: { values } });
const map = (fields) => ({ mapValue: { fields } });
const nul = () => ({ nullValue: null });

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ appels REST â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const headers = (token, json = true) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/json",
  ...(json ? { "Content-Type": "application/json" } : {}),
});

async function safeJson(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

async function signUp(email, password) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const body = await safeJson(response);
  if (!response.ok) throw new Error("signUp " + JSON.stringify(body));
  return { uid: body.localId, token: body.idToken, email };
}

const createDoc = async (collectionPath, docId, fields, token) => {
  const response = await fetch(
    `${FS}/${collectionPath}?documentId=${encodeURIComponent(docId)}`,
    { method: "POST", headers: headers(token), body: JSON.stringify({ fields }) },
  );
  return { status: response.status, body: await safeJson(response) };
};
const replaceDoc = async (docPath, fields, token) => {
  const response = await fetch(`${FS}/${docPath}`, {
    method: "PATCH",
    headers: headers(token),
    body: JSON.stringify({ fields }),
  });
  return { status: response.status, body: await safeJson(response) };
};
const getDoc = async (docPath, token) => {
  const response = await fetch(`${FS}/${docPath}`, {
    headers: headers(token, false),
  });
  return { status: response.status, body: await safeJson(response) };
};
const runQuery = async (structuredQuery, token, parentPath) => {
  const url = parentPath
    ? `${FS}/${parentPath}:runQuery`
    : `${FS}:runQuery`;
  const response = await fetch(url, {
    method: "POST",
    headers: headers(token),
    body: JSON.stringify({ structuredQuery }),
  });
  return { status: response.status, body: await safeJson(response) };
};

/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ tests â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const results = [];
let failures = 0;

function record(name, expected, status) {
  const ok = expected === "allow" ? status < 300 : status === 403 || status === 400 || status === 404;
  // Un refus de regle Firestore arrive en 403 ; on accepte aussi 400/404.
  const actual = status < 300 ? "allow" : "deny";
  const pass = actual === expected;
  if (!pass) failures += 1;
  results.push({ name, expected, status, actual, pass });
  console.log(`  ${pass ? "OK  " : "ECHEC"}  ${name.padEnd(58)} attendu=${expected} obtenu=${actual} (HTTP ${status})`);
}

async function main() {
  const stamp = Date.now();
  const emailA = `folv2.test.a.${stamp}@gmail.com`;
  const emailB = `folv2.test.b.${stamp}@gmail.com`;
  const emailC = `folv2.test.c.${stamp}@gmail.com`;
  const emailD = `folv2.test.d.${stamp}@gmail.com`;
  const password = "Test!FOLV2-2026-xyz";

  const created = { users: [], docs: [], chats: [], rooms: [], families: [] };

  let A, B, C, D;
  try {
    A = await signUp(emailA, password);
    B = await signUp(emailB, password);
    C = await signUp(emailC, password);
    D = await signUp(emailD, password);
    created.users.push(A.uid, B.uid, C.uid, D.uid);
    console.log(`Comptes crees : A=${A.uid} | B=${B.uid} | C=${C.uid} | D=${D.uid}\n`);

    /* â”€â”€ 1. Profils, annuaire, presence â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    console.log("== Profils / annuaire / presence ==");
    record(
      "A ecrit SON profil users/{A}",
      "allow",
      (
        await replaceDoc(`users/${A.uid}`, {
          user_name: s("Test Alpha A"),
          user_mode: s("bio"),
          created_at: s(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    created.docs.push(`users/${A.uid}`);
    record(
      "A ecrit le profil de B (users/{B})",
      "deny",
      (
        await replaceDoc(`users/${B.uid}`, { user_name: s("pirate") }, A.token)
      ).status,
    );
    record(
      "B ecrit SON profil users/{B}",
      "allow",
      (
        await replaceDoc(`users/${B.uid}`, {
          user_name: s("Test Alpha B"),
          user_mode: s("zoe"),
        }, B.token)
      ).status,
    );
    created.docs.push(`users/${B.uid}`);

    record(
      "A publie SON annuaire directory/{A}",
      "allow",
      (
        await replaceDoc(`directory/${A.uid}`, {
          uid: s(A.uid),
          name: s("Test Alpha A"),
          nameLower: s("test alpha a"),
          nameTokens: arr([s("test"), s("alpha"), s("a")]),
          photoUrl: nul(),
          mode: s("bio"),
          isMinor: b(false),
        }, A.token)
      ).status,
    );
    created.docs.push(`directory/${A.uid}`);
    record(
      "B publie SON annuaire directory/{B}",
      "allow",
      (
        await replaceDoc(`directory/${B.uid}`, {
          uid: s(B.uid),
          name: s("Test Alpha B"),
          nameLower: s("test alpha b"),
          nameTokens: arr([s("test"), s("alpha"), s("b")]),
          mode: s("zoe"),
          isMinor: b(false),
        }, B.token)
      ).status,
    );
    created.docs.push(`directory/${B.uid}`);
    record(
      "A modifie l'annuaire de B",
      "deny",
      (
        await replaceDoc(`directory/${B.uid}`, { name: s("pirate") }, A.token)
      ).status,
    );
    record(
      "A ecrit SA presence",
      "allow",
      (
        await replaceDoc(`presence/${A.uid}`, {
          online: b(true),
          lastSeen: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    created.docs.push(`presence/${A.uid}`);
    record(
      "A ecrit la presence de B",
      "deny",
      (
        await replaceDoc(`presence/${B.uid}`, { online: b(true) }, A.token)
      ).status,
    );
    record(
      "B lit la presence de A (recherche)",
      "allow",
      (await getDoc(`presence/${A.uid}`, B.token)).status,
    );
    record(
      "B lit le profil prive de A (users/{A})",
      "deny",
      (await getDoc(`users/${A.uid}`, B.token)).status,
    );

    /* â”€â”€ 2. Conversation privee A <-> B â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    console.log("\n== Conversation privee ==");
    const [low, high] = [A.uid, B.uid].sort();
    const chatId = `${low}__${high}`;
    created.chats.push(chatId);

    record(
      "A cree la conversation avec participants tries",
      "allow",
      (
        await createDoc(`chats`, chatId, {
          participants: arr([s(low), s(high)]),
          participantNames: map({ [low]: s("Test Alpha A"), [high]: s("Test Alpha B") }),
          participantPhotos: map({ [low]: nul(), [high]: nul() }),
          unread: map({ [A.uid]: i(0) }),
          updatedAt: ts(new Date().toISOString()),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "Cree une conversation avec un identifiant DETOURNE",
      "deny",
      (
        await createDoc(`chats`, "identifiant-detourne", {
          participants: arr([s(low), s(high)]),
          updatedAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "Cree une conversation avec participants non tries",
      "deny",
      (
        await createDoc(`chats`, `${high}__${low}`, {
          participants: arr([s(high), s(low)]),
          updatedAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );

    record(
      "A envoie un message (senderId = A)",
      "allow",
      (
        await createDoc(`chats/${chatId}/messages`, "m1", {
          senderId: s(A.uid),
          text: s("Bonjour B"),
          attachment: nul(),
          replyTo: nul(),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "A envoie un message au nom de B (senderId = B)",
      "deny",
      (
        await createDoc(`chats/${chatId}/messages`, "m2", {
          senderId: s(B.uid),
          text: s("usurpation"),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "A envoie un message VIDE",
      "deny",
      (
        await createDoc(`chats/${chatId}/messages`, "m3", {
          senderId: s(A.uid),
          text: s(""),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "A envoie un message de 4001 caracteres",
      "deny",
      (
        await createDoc(`chats/${chatId}/messages`, "m4", {
          senderId: s(A.uid),
          text: s("x".repeat(4001)),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );

    record(
      "A met a jour l'apercu + non-lus (participants inchanges)",
      "allow",
      (
        await replaceDoc(`chats/${chatId}`, {
          participants: arr([s(low), s(high)]),
          participantNames: map({ [low]: s("Test Alpha A"), [high]: s("Test Alpha B") }),
          participantPhotos: map({ [low]: nul(), [high]: nul() }),
          lastMessage: map({
            text: s("Bonjour B"),
            senderId: s(A.uid),
            at: ts(new Date().toISOString()),
            attachmentKind: nul(),
          }),
          unread: map({ [A.uid]: i(0), [B.uid]: i(1) }),
          updatedAt: ts(new Date().toISOString()),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "A REMPLACE l'autre participant par un tiers",
      "deny",
      (
        await replaceDoc(`chats/${chatId}`, {
          participants: arr([s(low), s(C.uid)]),
          unread: map({ [A.uid]: i(0) }),
          updatedAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );

    record(
      "B lit la conversation (membre)",
      "allow",
      (await getDoc(`chats/${chatId}`, B.token)).status,
    );
    record(
      "B liste ses conversations (array-contains)",
      "allow",
      (
        await runQuery(
          {
            from: [{ collectionId: "chats" }],
            where: {
              fieldFilter: {
                field: { fieldPath: "participants" },
                op: "ARRAY_CONTAINS",
                value: { stringValue: B.uid },
              },
            },
            limit: 20,
          },
          B.token,
        )
      ).status,
    );
    record(
      "B lit les messages de la conversation",
      "allow",
      (
        await runQuery(
          {
            from: [{ collectionId: "messages" }],
            orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
            limit: 50,
          },
          B.token,
          `chats/${chatId}`,
        )
      ).status,
    );
    record(
      "B marque la conversation comme lue",
      "allow",
      (
        await replaceDoc(`chats/${chatId}`, {
          participants: arr([s(low), s(high)]),
          participantNames: map({ [low]: s("Test Alpha A"), [high]: s("Test Alpha B") }),
          participantPhotos: map({ [low]: nul(), [high]: nul() }),
          lastMessage: map({
            text: s("Bonjour B"),
            senderId: s(A.uid),
            at: ts(new Date().toISOString()),
            attachmentKind: nul(),
          }),
          unread: map({ [A.uid]: i(0), [B.uid]: i(0) }),
          updatedAt: ts(new Date().toISOString()),
          createdAt: ts(new Date().toISOString()),
        }, B.token)
      ).status,
    );

    /* â”€â”€ 3. Famille : enfant, lien, salon, invitation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    console.log("\n== Famille / enfant ==");
    record(
      "C (enfant) ecrit SON profil avec role child + family_of",
      "allow",
      (
        await replaceDoc(`users/${C.uid}`, {
          first_name: s("Test"),
          last_name: s("Enfant"),
          user_name: s("Test Enfant"),
          isMinor: b(true),
          role: s("child"),
          family_of: s(A.uid),
          user_mode: s("minor"),
          selected_pathway: s("minor"),
          minor_age_range: s("6-8"),
        }, C.token)
      ).status,
    );
    created.docs.push(`users/${C.uid}`);
    record(
      "C (enfant) tente de publier un annuaire",
      "deny",
      (
        await replaceDoc(`directory/${C.uid}`, {
          uid: s(C.uid),
          name: s("Test Enfant"),
          isMinor: b(true),
        }, C.token)
      ).status,
    );
    record(
      "C se rattache a A (families/{A}/children/{C})",
      "allow",
      (
        await createDoc(`families/${A.uid}/children`, C.uid, {
          parentUid: s(A.uid),
          memberUid: s(C.uid),
          childUid: s(C.uid),
          childName: s("Test Enfant"),
          memberIsMinor: b(true),
          memberRole: s("child"),
        }, C.token)
      ).status,
    );
    created.families.push(A.uid);
    record(
      "C se rattache a B SANS code (tentative)",
      "deny",
      (
        await createDoc(`families/${B.uid}/children`, C.uid, {
          parentUid: s(B.uid),
          memberUid: s(C.uid),
          childUid: s(C.uid),
        }, C.token)
      ).status,
    );
    record(
      "C lit la conversation privee A-B (non-membre)",
      "deny",
      (await getDoc(`chats/${chatId}`, C.token)).status,
    );
    record(
      "C ecrit dans la conversation privee A-B",
      "deny",
      (
        await createDoc(`chats/${chatId}/messages`, "m5", {
          senderId: s(C.uid),
          text: s("coucou"),
          createdAt: ts(new Date().toISOString()),
        }, C.token)
      ).status,
    );

    const linkToken = `TESTLINK${stamp}`.slice(0, 20).toUpperCase();
    record(
      "A emet un code de rattachement pour C",
      "allow",
      (
        await createDoc(`familyLinks`, linkToken, {
          token: s(linkToken),
          childUid: s(C.uid),
          childName: s("Test Enfant"),
          fromParentUid: s(A.uid),
          createdAt: ts(new Date().toISOString()),
          expiresAt: ts(new Date(Date.now() + 7 * 86400000).toISOString()),
        }, A.token)
      ).status,
    );
    created.docs.push(`familyLinks/${linkToken}`);
    record(
      "B resout le code de rattachement",
      "allow",
      (await getDoc(`familyLinks/${linkToken}`, B.token)).status,
    );
    record(
      "B se rattache C avec le code valide",
      "allow",
      (
        await createDoc(`families/${B.uid}/children`, C.uid, {
          parentUid: s(B.uid),
          memberUid: s(C.uid),
          childUid: s(C.uid),
          childName: s("Test Enfant"),
          memberIsMinor: b(true),
          memberRole: s("child"),
          linkToken: s(linkToken),
        }, B.token)
      ).status,
    );
    created.families.push(B.uid);

    // Second enfant inscrit chez A, avec B declare comme second parent.
    record(
      "D (enfant, co_parent B) ecrit SON profil",
      "allow",
      (
        await replaceDoc(`users/${D.uid}`, {
          first_name: s("Test"),
          last_name: s("Deux"),
          user_name: s("Test Deux"),
          isMinor: b(true),
          role: s("child"),
          family_of: s(A.uid),
          co_parent_uid: s(B.uid),
          user_mode: s("minor"),
          selected_pathway: s("minor"),
          minor_age_range: s("6-8"),
        }, D.token)
      ).status,
    );
    created.docs.push(`users/${D.uid}`);
    record(
      "D se rattache a A (family_of)",
      "allow",
      (
        await createDoc(`families/${A.uid}/children`, D.uid, {
          parentUid: s(A.uid),
          memberUid: s(D.uid),
          childUid: s(D.uid),
          childName: s("Test Deux"),
          memberIsMinor: b(true),
          memberRole: s("child"),
        }, D.token)
      ).status,
    );
    record(
      "D se rattache a B (co_parent_uid declare dans son profil)",
      "allow",
      (
        await createDoc(`families/${B.uid}/children`, D.uid, {
          parentUid: s(B.uid),
          memberUid: s(D.uid),
          childUid: s(D.uid),
          childName: s("Test Deux"),
          memberIsMinor: b(true),
          memberRole: s("child"),
        }, D.token)
      ).status,
    );
    record(
      "D tente de se rattacher a un parent NON declare",
      "deny",
      (
        await createDoc(`families/ghostParentUid/children`, D.uid, {
          parentUid: s("ghostParentUid"),
          memberUid: s(D.uid),
          childUid: s(D.uid),
          childName: s("Test Deux"),
          memberIsMinor: b(true),
          memberRole: s("child"),
        }, D.token)
      ).status,
    );

    record(
      "A cree le salon familial de sa famille",
      "allow",
      (
        await createDoc(`familyChats`, A.uid, {
          ownerUid: s(A.uid),
          ownerName: s("Test Alpha A"),
          members: arr([s(A.uid), s(C.uid)]),
          memberNames: map({ [A.uid]: s("Test Alpha A"), [C.uid]: s("Test Enfant") }),
          updatedAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    created.rooms.push(A.uid);
    record(
      "C liste les salons dont il est membre",
      "allow",
      (
        await runQuery(
          {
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
          C.token,
        )
      ).status,
    );
    record(
      "A ecrit dans le salon familial",
      "allow",
      (
        await createDoc(`familyChats/${A.uid}/messages`, "fm1", {
          senderId: s(A.uid),
          text: s("Bienvenue"),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "C (enfant) ecrit dans le salon familial",
      "allow",
      (
        await createDoc(`familyChats/${A.uid}/messages`, "fm2", {
          senderId: s(C.uid),
          text: s("Merci"),
          createdAt: ts(new Date().toISOString()),
        }, C.token)
      ).status,
    );
    record(
      "B (non-membre) lit le salon familial",
      "deny",
      (await getDoc(`familyChats/${A.uid}`, B.token)).status,
    );

    const sponsorToken = `TESTSPONSOR${stamp}`.slice(0, 20).toUpperCase();
    record(
      "A cree un jeton d'invitation pour le salon",
      "allow",
      (
        await createDoc(`sponsors`, sponsorToken, {
          ownerUid: s(A.uid),
          roomId: s(A.uid),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    created.docs.push(`sponsors/${sponsorToken}`);
    record(
      "B rejoint le salon avec le jeton (membres +1)",
      "allow",
      (
        await replaceDoc(`familyChats/${A.uid}`, {
          ownerUid: s(A.uid),
          ownerName: s("Test Alpha A"),
          members: arr([s(A.uid), s(C.uid), s(B.uid)]),
          memberNames: map({ [A.uid]: s("Test Alpha A"), [C.uid]: s("Test Enfant"), [B.uid]: s("Test Alpha B") }),
          joinToken: s(sponsorToken),
          updatedAt: ts(new Date().toISOString()),
        }, B.token)
      ).status,
    );
    record(
      "B (membre) ecrit dans le salon familial",
      "allow",
      (
        await createDoc(`familyChats/${A.uid}/messages`, "fm3", {
          senderId: s(B.uid),
          text: s("Bonjour la famille"),
          createdAt: ts(new Date().toISOString()),
        }, B.token)
      ).status,
    );

    /* â”€â”€ 4. Blocage, signalements, annuaire â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    console.log("\n== Blocage / signalements / annuaire ==");
    record(
      "A bloque B",
      "allow",
      (
        await createDoc(`blocks`, `${A.uid}_${B.uid}`, {
          blocker: s(A.uid),
          blocked: s(B.uid),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    created.docs.push(`blocks/${A.uid}_${B.uid}`);
    record(
      "B (bloque par A) tente d'ecrire dans la conversation privee",
      "deny",
      (
        await createDoc(`chats/${chatId}/messages`, "m6", {
          senderId: s(B.uid),
          text: s("malgre le blocage"),
          createdAt: ts(new Date().toISOString()),
        }, B.token)
      ).status,
    );
    record(
      "A (bloqueur) ecrit encore dans la conversation privee",
      "allow",
      (
        await createDoc(`chats/${chatId}/messages`, "m7", {
          senderId: s(A.uid),
          text: s("message apres blocage"),
          createdAt: ts(new Date().toISOString()),
        }, A.token)
      ).status,
    );
    record(
      "B cree un signalement",
      "allow",
      (
        await createDoc(`reports`, `testreport${stamp}`, {
          reporterUid: s(B.uid),
          reportedUid: s(A.uid),
          reportedName: s("Test Alpha A"),
          status: s("pending"),
          createdAt: ts(new Date().toISOString()),
        }, B.token)
      ).status,
    );
    created.docs.push(`reports/testreport${stamp}`);
    record(
      "B (non admin) lit les signalements",
      "deny",
      (await getDoc(`reports/testreport${stamp}`, B.token)).status,
    );
    record(
      "B lit la liste de blocages de A",
      "deny",
      (
        await runQuery(
          {
            from: [{ collectionId: "blocks" }],
            where: {
              fieldFilter: {
                field: { fieldPath: "blocker" },
                op: "EQUAL",
                value: { stringValue: A.uid },
              },
            },
          },
          B.token,
        )
      ).status,
    );

    record(
      "B cherche Â« test alpha Â» dans l'annuaire",
      "allow",
      (
        await runQuery(
          {
            from: [{ collectionId: "directory" }],
            where: {
              compositeFilter: {
                op: "AND",
                filters: [
                  {
                    fieldFilter: {
                      field: { fieldPath: "nameLower" },
                      op: "GREATER_THAN_OR_EQUAL",
                      value: { stringValue: "test alpha" },
                    },
                  },
                  {
                    fieldFilter: {
                      field: { fieldPath: "nameLower" },
                      op: "LESS_THAN_OR_EQUAL",
                      value: { stringValue: "test alpha\uf8ff" },
                    },
                  },
                ],
              },
            },
            orderBy: [{ field: { fieldPath: "nameLower" }, direction: "ASCENDING" }],
            limit: 15,
          },
          B.token,
        )
      ).status,
    );
    record(
      "B cherche par mot dans l'annuaire (nameTokens)",
      "allow",
      (
        await runQuery(
          {
            from: [{ collectionId: "directory" }],
            where: {
              fieldFilter: {
                field: { fieldPath: "nameTokens" },
                op: "ARRAY_CONTAINS",
                value: { stringValue: "alpha" },
              },
            },
            limit: 15,
          },
          B.token,
        )
      ).status,
    );
  } finally {
    /* â”€â”€ 5. Nettoyage â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
    console.log("\n== Nettoyage ==");
    try {
      for (const chatId of created.chats) {
        await adminDb.recursiveDelete(adminDb.doc(`chats/${chatId}`));
      }
      for (const roomId of created.rooms) {
        await adminDb.recursiveDelete(adminDb.doc(`familyChats/${roomId}`));
      }
      for (const parentUid of created.families) {
        await adminDb.recursiveDelete(adminDb.doc(`families/${parentUid}`));
      }
      for (const path of created.docs) {
        await adminDb.doc(path).delete();
      }
      const docs = await adminDb.collection("familyLinks").listDocuments();
      for (const doc of docs) await doc.delete();
      const sponsors = await adminDb.collection("sponsors").listDocuments();
      for (const doc of sponsors) await doc.delete();
      if (created.users.length) await adminAuth.deleteUsers(created.users);
      console.log("  documents et comptes de test supprimes");
    } catch (cleanupError) {
      console.log("  ECHEC nettoyage :", cleanupError.message);
    }

    const remainingCollections = await adminDb.listCollections();
    let remainingDocs = 0;
    for (const collectionRef of remainingCollections) {
      const snapshot = await collectionRef.limit(5).get();
      remainingDocs += snapshot.size;
    }
    const remainingAuth = await adminAuth.listUsers(5);
    console.log(`  collections restantes : ${remainingCollections.map((c) => c.id).join(", ") || "aucune"} | documents echantillon : ${remainingDocs} | comptes restants : ${remainingAuth.users.length}`);
  }

  console.log("\n=== RESULTAT ===");
  console.log(`  tests : ${results.length} | reussis : ${results.length - failures} | echecs : ${failures}`);
  if (failures > 0) {
    console.log("  ECHECS :");
    results.filter((r) => !r.pass).forEach((r) => console.log(`    - ${r.name} (attendu ${r.expected}, obtenu ${r.actual})`));
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error("ERREUR :", error.message);
  process.exit(1);
});


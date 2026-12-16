// Netlify Function: validasi kode juri di server, lalu terbitkan Firebase Custom Token
// dengan klaim Super Admin. Kode TIDAK pernah dikirim ke browser.
// Token ditandatangani langsung dengan private key service account (RS256),
// memakai crypto bawaan Node — tanpa dependency, jadi bundel function sangat kecil.
const crypto = require("crypto");

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT belum diset di environment Netlify.");
  }
  const creds = JSON.parse(raw);
  if (!creds.client_email || !creds.private_key) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT tidak lengkap.");
  }
  creds.private_key = String(creds.private_key).replace(/\\n/g, "\n");
  return creds;
}

function createCustomToken(creds, uid, claims) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: creds.client_email,
    sub: creds.client_email,
    aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit",
    iat: now,
    exp: now + 3600,
    uid,
    claims
  };
  const unsigned = base64url(JSON.stringify(header)) + "." + base64url(JSON.stringify(payload));
  const signature = crypto.createSign("RSA-SHA256").update(unsigned).sign(creds.private_key);
  return unsigned + "." + signature.toString("base64url");
}

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Metode tidak diizinkan." }) };
  }

  let givenCode = "";
  try {
    givenCode = JSON.parse(event.body || "{}").code || "";
  } catch (e) {}

  const expectedCode = process.env.JURI_CODE || "";
  if (!expectedCode) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Kode juri belum diset di server." })
    };
  }

  if (!safeEqual(String(givenCode).trim(), expectedCode)) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ error: "Kode juri tidak valid." })
    };
  }

  try {
    const creds = loadServiceAccount();
    const juriUid =
      "juri_" + crypto.createHash("sha256").update("juri:" + expectedCode).digest("hex").slice(0, 20);
    const token = createCustomToken(creds, juriUid, {
      role: "admin",
      superAdmin: true,
      juri: true
    });
    return { statusCode: 200, headers, body: JSON.stringify({ token }) };
  } catch (err) {
    console.error("juri-login error:", err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: "Server juri belum siap. Hubungi panitia." })
    };
  }
};

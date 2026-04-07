const crypto = require("crypto");
const express = require("express");
const dotenv = require("dotenv");

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3000);
const easypayEnv = (process.env.EASYPAY_ENV || "staging").toLowerCase();
const storeId = process.env.EASYPAY_STORE_ID || "";
const accountId = process.env.EASYPAY_ACCOUNT_ID || "";
const hashKey = process.env.EASYPAY_HASH_KEY || "";
const appBaseUrl = (process.env.APP_BASE_URL || `http://localhost:${port}`).replace(/\/$/, "");
const customTransactionPostUrl = (process.env.EASYPAY_TRANSACTION_POST_URL || "").trim();
const customConfirmUrl = (process.env.EASYPAY_CONFIRM_URL || "").trim();
const customPostbackUrl = (process.env.EASYPAY_POSTBACK_URL || "").trim();
const defaultPaymentMethod = process.env.DEFAULT_PAYMENT_METHOD || "CC_PAYMENT_METHOD";
const defaultAmount = sanitizeAmount(process.env.DEFAULT_AMOUNT || "100.0") || "100.0";
const defaultTitle = process.env.DEFAULT_TITLE || "Pay with Easypaisa";
const paymentExpiryMinutes = Number(process.env.PAYMENT_EXPIRY_MINUTES || 60);
const easypayDebug = (process.env.EASYPAY_DEBUG || "false").toLowerCase() === "true";
const trustProxy = (process.env.TRUST_PROXY || "true").toLowerCase() === "true";

const isProduction = easypayEnv === "production" || easypayEnv === "live";
const transactionPostUrl =
  customTransactionPostUrl ||
  (isProduction
    ? "https://easypay.easypaisa.com.pk/tpg/"
    : "https://easypaystg.easypaisa.com.pk/easypay/faces/pg/site/");
const confirmUrl =
  customConfirmUrl ||
  (isProduction
    ? "https://easypay.easypaisa.com.pk/easypay/Confirm.jsf"
    : "https://easypaystg.easypaisa.com.pk/easypay/Confirm.jsf");
let lastRequest = null;

if (trustProxy) {
  app.set("trust proxy", true);
}

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    env: easypayEnv,
    hasStoreId: Boolean(storeId),
    hasHashKey: Boolean(hashKey)
  });
});

app.get("/", (req, res) => {
  const amount = sanitizeAmount(req.query.amount) || defaultAmount;
  const title = escapeHtml((req.query.title || defaultTitle).toString());
  const orderRef = escapeHtml((req.query.orderRef || "").toString());
  const emailAddr = escapeHtml((req.query.email || "").toString());
  const mobileNum = escapeHtml((req.query.mobile || "").toString());

  res.send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <style>
      :root {
        --bg: #f7efe7;
        --card: #fffaf5;
        --ink: #1d1b18;
        --muted: #6e655d;
        --accent: #0d8f61;
        --accent-dark: #086e4b;
        --line: #e8d9c9;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        font-family: Georgia, "Times New Roman", serif;
        color: var(--ink);
        background:
          radial-gradient(circle at top left, rgba(13, 143, 97, 0.12), transparent 28%),
          radial-gradient(circle at bottom right, rgba(196, 153, 108, 0.16), transparent 32%),
          var(--bg);
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 24px;
      }
      .card {
        width: min(100%, 540px);
        background: rgba(255, 250, 245, 0.92);
        border: 1px solid var(--line);
        border-radius: 24px;
        padding: 28px;
        box-shadow: 0 18px 50px rgba(29, 27, 24, 0.08);
        backdrop-filter: blur(12px);
      }
      h1 {
        margin: 0 0 10px;
        font-size: clamp(2rem, 5vw, 2.8rem);
        line-height: 1;
      }
      p {
        margin: 0 0 18px;
        color: var(--muted);
        line-height: 1.5;
      }
      .pill {
        display: inline-block;
        padding: 8px 12px;
        border-radius: 999px;
        background: #eef9f3;
        color: var(--accent-dark);
        margin-bottom: 16px;
        font-size: 0.92rem;
      }
      form {
        display: grid;
        gap: 14px;
      }
      label {
        display: grid;
        gap: 6px;
        font-size: 0.95rem;
      }
      input {
        width: 100%;
        border: 1px solid var(--line);
        border-radius: 14px;
        padding: 14px 16px;
        background: white;
        font: inherit;
      }
      button {
        margin-top: 6px;
        border: 0;
        border-radius: 16px;
        padding: 15px 18px;
        font: inherit;
        font-weight: 700;
        background: linear-gradient(135deg, var(--accent), #19b87d);
        color: white;
        cursor: pointer;
      }
      button:hover { background: linear-gradient(135deg, var(--accent-dark), var(--accent)); }
      .small {
        font-size: 0.9rem;
        color: var(--muted);
      }
      code {
        padding: 2px 6px;
        border-radius: 999px;
        background: #f1e4d7;
      }
    </style>
  </head>
  <body>
    <section class="card">
      <div class="pill">Hosted Easypaisa checkout</div>
      <h1>${title}</h1>
      <p>Share this page with your customer. When they press the button, we generate the signed Easypaisa request on the server and redirect them to checkout.</p>
      <form action="/pay" method="post">
        <label>
          Amount (PKR)
          <input type="text" name="amount" value="${amount}" inputmode="decimal" required />
        </label>
        <label>
          Order reference
          <input type="text" name="orderRefNum" value="${orderRef}" placeholder="Optional invoice number" />
        </label>
        <label>
          Customer email
          <input type="email" name="emailAddr" value="${emailAddr}" placeholder="Optional" />
        </label>
        <label>
          Customer mobile
          <input type="text" name="mobileNum" value="${mobileNum}" placeholder="Optional" />
        </label>
        <input type="hidden" name="title" value="${title}" />
        <button type="submit">Pay ${amount} with Easypaisa</button>
      </form>
      <p class="small">Store ID is kept server-side. Hash key is never exposed to the browser. Account ID is saved for future inquiry/API use: <code>${escapeHtml(accountId || "not set")}</code>.</p>
    </section>
  </body>
</html>`);
});

app.post("/pay", (req, res) => {
  if (!storeId || !hashKey) {
    return res.status(500).send(renderMessagePage("Missing configuration", "Set EASYPAY_STORE_ID and EASYPAY_HASH_KEY in your .env file before using the payment page."));
  }

  const amount = sanitizeAmount(req.body.amount);
  if (!amount) {
    return res.status(400).send(renderMessagePage("Invalid amount", "Enter a valid positive amount like 100.0."));
  }

  const orderRefNum = sanitizeOrderRef(req.body.orderRefNum) || createOrderRef();
  const title = (req.body.title || defaultTitle).toString();
  const emailAddr = sanitizeOptional(req.body.emailAddr);
  const mobileNum = sanitizeOptional(req.body.mobileNum);
  const publicBaseUrl = getPublicBaseUrl(req);
  const postBackURL = customPostbackUrl || `${publicBaseUrl}/easypaisa/return`;
  const expiryDate = formatExpiryDate(paymentExpiryMinutes);

  const fields = {
    amount,
    autoRedirect: "1",
    emailAddr,
    expiryDate,
    mobileNum,
    orderRefNum,
    paymentMethod: defaultPaymentMethod,
    postBackURL,
    storeId
  };

  let merchantHashedReq;
  try {
    merchantHashedReq = createMerchantHashedReq(fields, hashKey);
  } catch (error) {
    return res.status(500).send(renderMessagePage("Invalid hash key", escapeHtml(error.message)));
  }

  lastRequest = {
    createdAt: new Date().toISOString(),
    actionUrl: transactionPostUrl,
    fields: {
      ...fields,
      merchantHashedReq
    }
  };

  res.send(renderAutoSubmitPage({
    actionUrl: transactionPostUrl,
    title: `Redirecting to Easypaisa for ${title}`,
    fields: lastRequest.fields,
    debug: easypayDebug
  }));
});

app.get("/easypaisa/return", (req, res) => {
  const authToken = (req.query.auth_token || "").toString();
  if (!authToken) {
    return res.status(400).send(renderMessagePage("Missing auth token", "Easypaisa redirected back without an auth token, so the confirmation handshake could not continue."));
  }

  const publicBaseUrl = getPublicBaseUrl(req);
  const postBackURL = `${publicBaseUrl}/easypaisa/final`;

  res.send(renderAutoSubmitPage({
    actionUrl: confirmUrl,
    title: "Confirming payment with Easypaisa",
    fields: {
      auth_token: authToken,
      postBackURL
    },
    debug: easypayDebug
  }));
});

app.get("/easypaisa/final", (req, res) => {
  const status = escapeHtml((req.query.status || "Unknown").toString());
  const desc = escapeHtml((req.query.desc || "No description received").toString());
  const orderRefNum = escapeHtml((req.query.orderRefNum || req.query.orderRefNumber || "").toString());

  res.send(renderMessagePage(
    "Payment result",
    `Status: ${status}<br />Description: ${desc}<br />Order Reference: ${orderRefNum || "N/A"}`
  ));
});

app.listen(port, () => {
  console.log(`Easypaisa payment page running at ${appBaseUrl}`);
});

function sanitizeAmount(value) {
  const amount = Number.parseFloat((value || "").toString());
  if (!Number.isFinite(amount) || amount <= 0) {
    return "";
  }

  return amount.toFixed(1);
}

function sanitizeOrderRef(value) {
  return (value || "")
    .toString()
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 40);
}

function sanitizeOptional(value) {
  return (value || "").toString().trim().slice(0, 120);
}

function createOrderRef() {
  return `EP-${Date.now()}`;
}

function formatExpiryDate(minutesToAdd) {
  const date = new Date(Date.now() + minutesToAdd * 60 * 1000);
  const yyyy = date.getFullYear().toString();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${yyyy}${mm}${dd}${hh}${mi}${ss}`;
}

function createMerchantHashedReq(fields, secretKey) {
  const orderedFieldNames = [
    "amount",
    "autoRedirect",
    "emailAddr",
    "expiryDate",
    "mobileNum",
    "orderRefNum",
    "paymentMethod",
    "postBackURL",
    "storeId"
  ];
  const orderedPayload = orderedFieldNames
    .filter((fieldName) => Object.prototype.hasOwnProperty.call(fields, fieldName))
    .map((fieldName) => `${fieldName}=${fields[fieldName]}`)
    .join("&");
  const keyBuffer = Buffer.from(secretKey, "utf8");
  const algorithm = resolveAesEcbAlgorithm(keyBuffer.length);
  const cipher = crypto.createCipheriv(algorithm, keyBuffer, null);
  cipher.setAutoPadding(true);

  return Buffer.concat([
    cipher.update(orderedPayload, "utf8"),
    cipher.final()
  ]).toString("base64");
}

function resolveAesEcbAlgorithm(length) {
  if (length === 16) {
    return "aes-128-ecb";
  }

  if (length === 24) {
    return "aes-192-ecb";
  }

  if (length === 32) {
    return "aes-256-ecb";
  }

  throw new Error("EASYPAY_HASH_KEY must be 16, 24, or 32 characters long.");
}

app.get("/debug/last-request", (req, res) => {
  if (!lastRequest) {
    return res.status(404).json({ message: "No Easypaisa request has been generated yet." });
  }

  return res.json(lastRequest);
});

function renderAutoSubmitPage({ actionUrl, title, fields, debug = false }) {
  const hiddenInputs = Object.entries(fields)
    .filter(([, value]) => value !== "")
    .map(([name, value]) => `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}" />`)
    .join("\n");
  const debugBlock = debug
    ? `<details style="max-width:720px; margin-top:16px;">
      <summary>Debug request details</summary>
      <pre style="white-space:pre-wrap; overflow:auto;">${escapeHtml(JSON.stringify({ actionUrl, fields }, null, 2))}</pre>
    </details>`
    : "";

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="font-family: Arial, sans-serif; display:grid; place-items:center; min-height:100vh; margin:0; background:#faf7f1; color:#24211d;">
    <div style="padding:24px; text-align:center;">
    <form id="redirect-form" action="${escapeHtml(actionUrl)}" method="post">
      ${hiddenInputs}
      <p>${escapeHtml(title)}...</p>
      <button type="submit">Continue</button>
    </form>
    ${debugBlock}
    </div>
    <script>document.getElementById("redirect-form").submit();</script>
  </body>
</html>`;
}

function renderMessagePage(title, message) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="font-family: Arial, sans-serif; display:grid; place-items:center; min-height:100vh; margin:0; background:#faf7f1; color:#24211d; padding:24px;">
    <main style="max-width:640px; background:white; border:1px solid #eadfce; border-radius:18px; padding:24px; box-shadow:0 10px 30px rgba(0,0,0,0.05);">
      <h1 style="margin-top:0;">${escapeHtml(title)}</h1>
      <p>${message}</p>
    </main>
  </body>
</html>`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getPublicBaseUrl(req) {
  if (appBaseUrl) {
    return appBaseUrl;
  }

  return `${req.protocol}://${req.get("host")}`;
}

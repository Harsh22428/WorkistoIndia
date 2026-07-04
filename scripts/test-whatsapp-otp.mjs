// Standalone WhatsApp OTP smoke test — reads .env.local, talks straight to the
// Meta Cloud API (same calls apps/api/src/services/otp.ts makes). Run:
//   node scripts/test-whatsapp-otp.mjs            → validate creds + template
//   node scripts/test-whatsapp-otp.mjs +9198XXXX  → also send a live OTP
import fs from "fs";
import path from "path";

// --- tiny .env.local parser (no deps) ---
const envPath = path.join(process.cwd(), ".env.local");
const raw = fs.readFileSync(envPath, "utf8");
const env = {};
for (const line of raw.split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !line.trim().startsWith("#")) env[m[1]] = m[2];
}

const PHONE_ID = env.META_WA_PHONE_NUMBER_ID;
const TOKEN = env.META_WA_ACCESS_TOKEN;
const TEMPLATE = env.META_WA_TEMPLATE_NAME;
const LANG = env.META_WA_TEMPLATE_LANG;
const to = process.argv[2]; // optional recipient for a real send

const GV = "v20.0";
const line = (s = "") => console.log(s);

function mask(t) {
  return t ? `${t.slice(0, 8)}…${t.slice(-6)} (len ${t.length})` : "(missing)";
}

async function main() {
  line("── WhatsApp OTP env ──────────────────────────────");
  line(`WHATSAPP_PROVIDER      = ${env.WHATSAPP_PROVIDER}`);
  line(`META_WA_PHONE_NUMBER_ID= ${PHONE_ID || "(missing)"}`);
  line(`META_WA_ACCESS_TOKEN   = ${mask(TOKEN)}`);
  line(`META_WA_TEMPLATE_NAME  = ${TEMPLATE}`);
  line(`META_WA_TEMPLATE_LANG  = ${LANG}`);
  line("");

  // 1) Validate token + phone number id: fetch the phone number node.
  line("── 1. Validating token + phone number ID ─────────");
  const pnResp = await fetch(
    `https://graph.facebook.com/${GV}/${PHONE_ID}?fields=verified_name,display_phone_number,quality_rating,code_verification_status`,
    { headers: { Authorization: `Bearer ${TOKEN}` } }
  );
  const pn = await pnResp.json();
  if (!pnResp.ok) {
    line(`❌ FAILED (${pnResp.status}): ${JSON.stringify(pn.error, null, 2)}`);
    line("→ Token invalid/expired, wrong phone number ID, or missing permission.");
    return;
  }
  line(`✅ Number OK: ${pn.display_phone_number}  "${pn.verified_name}"`);
  line(`   quality=${pn.quality_rating}  verify=${pn.code_verification_status}`);
  // WABA id isn't exposed on the phone-number node; derive it from the token's owned WABAs.
  let wabaId = null;
  const wabaResp = await fetch(
    `https://graph.facebook.com/${GV}/${PHONE_ID}?fields=id`,
    { headers: { Authorization: `Bearer ${TOKEN}` } }
  );
  await wabaResp.json();
  // Look up WABA via the debug_token / owned accounts is overkill; instead read from env if present.
  wabaId = env.META_WA_BUSINESS_ACCOUNT_ID || null;
  line(`   WABA id = ${wabaId || "(not in env — template lookup will be skipped)"}`);
  line("");

  // 2) Look up the template on the WABA and inspect its components.
  line("── 2. Checking template exists + shape ───────────");
  const tResp = await fetch(
    `https://graph.facebook.com/${GV}/${wabaId}/message_templates?name=${TEMPLATE}`,
    { headers: { Authorization: `Bearer ${TOKEN}` } }
  );
  const tj = await tResp.json();
  if (!tResp.ok) {
    line(`⚠️  Could not list templates (${tResp.status}): ${JSON.stringify(tj.error)}`);
  } else {
    const match = (tj.data || []).filter((t) => t.name === TEMPLATE);
    if (!match.length) {
      line(`❌ No template named "${TEMPLATE}" on this WABA.`);
    } else {
      for (const t of match) {
        const hasButton = (t.components || []).some((c) => c.type === "BUTTONS");
        line(`✅ "${t.name}"  lang=${t.language}  status=${t.status}  category=${t.category}`);
        line(`   has BUTTONS component: ${hasButton ? "YES (code sends button param ✓)" : "NO → remove button component from payload!"}`);
        if (t.language !== LANG) {
          line(`   ⚠️  LANG MISMATCH: template is "${t.language}" but env has "${LANG}"`);
        }
      }
    }
  }
  line("");

  // 3) Optional live send — mirrors otp.ts sendViaMetaCloudApi exactly.
  if (!to) {
    line("ℹ️  No recipient passed — skipping live send.");
    line("   To send a real OTP:  node scripts/test-whatsapp-otp.mjs +9198XXXXXXXX");
    return;
  }
  line(`── 3. Sending live OTP template to ${to} ─────────`);
  const code = "123456";
  const payload = {
    messaging_product: "whatsapp",
    to: to.replace(/^\+/, ""),
    type: "template",
    template: {
      name: TEMPLATE,
      language: { code: LANG },
      components: [
        { type: "body", parameters: [{ type: "text", text: code }] },
        { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
      ],
    },
  };
  const sResp = await fetch(`https://graph.facebook.com/${GV}/${PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const sj = await sResp.json();
  if (!sResp.ok) {
    line(`❌ SEND FAILED (${sResp.status}):`);
    line(JSON.stringify(sj.error, null, 2));
    return;
  }
  line(`✅ SENT. message id: ${sj.messages?.[0]?.id}`);
  line("   Check WhatsApp on that number — you should get code 123456.");
}

main().catch((e) => line(`💥 ${e.stack || e}`));

// Supabase "Send SMS" auth hook → MSG91.
// Supabase calls this function whenever it needs to text someone a
// 6-digit code; we forward it to MSG91 (≈ ₹0.25 per SMS, vs ≈ ₹6.5 elsewhere).
//
// Turn on only after MSG91 DLT registration is approved. Secrets to set:
//   supabase secrets set SEND_SMS_HOOK_SECRET="v1,whsec_..." \
//     MSG91_AUTH_KEY="..." MSG91_TEMPLATE_ID="..."
// The MSG91 template must contain the variable ##otp##, e.g.
//   "##otp## is your Rhoomie code. It expires in 10 minutes. Don't share it."
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  const payload = await req.text();
  const secret = Deno.env.get("SEND_SMS_HOOK_SECRET")!.replace("v1,whsec_", "");

  let user: { phone: string };
  let sms: { otp: string };
  try {
    ({ user, sms } = new Webhook(secret).verify(payload, Object.fromEntries(req.headers)) as {
      user: { phone: string };
      sms: { otp: string };
    });
  } catch {
    return json({ error: { http_code: 401, message: "Invalid signature" } }, 401);
  }

  const res = await fetch("https://control.msg91.com/api/v5/flow", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      authkey: Deno.env.get("MSG91_AUTH_KEY")!,
    },
    body: JSON.stringify({
      template_id: Deno.env.get("MSG91_TEMPLATE_ID"),
      short_url: "0",
      recipients: [{ mobiles: user.phone.replace(/^\+/, ""), otp: sms.otp }],
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.type !== "success") {
    console.error("MSG91 send failed", res.status, out.message);
    return json({ error: { http_code: 502, message: "Couldn't send the SMS. Try again." } }, 502);
  }
  return json({});
});

const { app } = require("@azure/functions");
const { SESv2Client, SendEmailCommand } = require("@aws-sdk/client-sesv2");
const { parseContactMessage, buildEmail } = require("../lib/contact-message");

const SEND_FAILED = "Your message could not be sent. Please email me directly instead.";
const COOLDOWN_MS = 30_000;

// The AWS SDK reads its region and credentials from the AWS_* settings.
const REQUIRED_SETTINGS = [
  "AWS_REGION",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "CONTACT_SENDER",
  "CONTACT_RECIPIENT",
];

// Best effort: each running instance keeps its own timer, and a restart resets it.
let lastSentAt = 0;

async function contact(request, context) {
  let body;
  try {
    body = await request.json();
  } catch {
    return { status: 400, jsonBody: { error: "The request must be valid JSON." } };
  }

  const { fields, errors, isSpam } = parseContactMessage(body);

  // Report success so that bots don't learn which field gave them away.
  if (isSpam) return { status: 202, jsonBody: { ok: true } };
  if (errors.length > 0) return { status: 400, jsonBody: { error: errors.join(" ") } };

  const missing = REQUIRED_SETTINGS.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    context.error("Contact form: missing app settings:", missing.join(", "));
    return { status: 500, jsonBody: { error: SEND_FAILED } };
  }

  if (Date.now() - lastSentAt < COOLDOWN_MS) {
    return {
      status: 429,
      jsonBody: { error: "Please wait 30 seconds and try again, or email me directly." },
    };
  }
  // Start the cooldown before sending, so simultaneous requests can't all get through.
  lastSentAt = Date.now();

  try {
    const email = buildEmail(fields, {
      sender: process.env.CONTACT_SENDER,
      recipient: process.env.CONTACT_RECIPIENT,
    });
    await new SESv2Client().send(new SendEmailCommand(email));
    return { status: 202, jsonBody: { ok: true } };
  } catch (error) {
    // Nothing was sent, so let the visitor retry straight away.
    lastSentAt = 0;
    // Log the cause only. SES error messages can contain email addresses.
    context.error("Contact form: send failed.", error.name, error.$metadata?.httpStatusCode ?? "");
    return { status: 502, jsonBody: { error: SEND_FAILED } };
  }
}

app.http("contact", {
  route: "contact",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: contact,
});

module.exports = { contact };

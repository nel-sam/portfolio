const LIMITS = { name: 100, email: 254, service: 80, message: 5000 };
const EMAIL_PATTERN = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;

const asText = (value) => (typeof value === "string" ? value.trim() : "");

// Line breaks and control characters have no place in a subject or an address.
const asSingleLine = (value) => asText(value).replace(/[\u0000-\u001f\u007f]+/g, " ");

/**
 * Turns an untrusted request body into clean fields, plus a list of problems.
 */
function parseContactMessage(body) {
  const fields = {
    name: asSingleLine(body?.name),
    email: asSingleLine(body?.email),
    service: asSingleLine(body?.service) || "General inquiry",
    message: asText(body?.message),
  };

  const errors = [];
  if (!fields.name) errors.push("Please enter your name.");
  if (!EMAIL_PATTERN.test(fields.email)) errors.push("Please enter a valid email address.");
  if (!fields.message) errors.push("Please enter a message.");

  for (const [field, limit] of Object.entries(LIMITS)) {
    if (fields[field].length > limit) {
      errors.push(`The ${field} must be ${limit} characters or fewer.`);
    }
  }

  // Visitors never see the "website" field, so only bots fill it in.
  const isSpam = asText(body?.website) !== "";

  return { fields, errors, isSpam };
}

/**
 * Builds the email. The sender and recipient come from app settings, never from
 * the request, so the endpoint can't be used to email anyone else.
 */
function buildEmail(fields, { sender, recipient }) {
  return {
    FromEmailAddress: sender,
    Destination: { ToAddresses: [recipient] },
    ReplyToAddresses: [fields.email],
    Content: {
      Simple: {
        Subject: {
          Data: `Portfolio inquiry: ${fields.service} (${fields.name})`,
          Charset: "UTF-8",
        },
        Body: {
          // Plain text only, so nothing a visitor types is rendered as HTML.
          Text: {
            Data: [
              `Name: ${fields.name}`,
              `Email: ${fields.email}`,
              `Topic: ${fields.service}`,
              "",
              fields.message,
            ].join("\n"),
            Charset: "UTF-8",
          },
        },
      },
    },
  };
}

module.exports = { parseContactMessage, buildEmail };

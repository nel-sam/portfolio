const { test, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const { SESv2Client } = require("@aws-sdk/client-sesv2");
const { contact } = require("../src/functions/contact");

const valid = {
  name: "Ada",
  email: "ada@example.com",
  service: "Architecture Consulting",
  message: "Hello\nthere",
};
const context = { error() {} };
const post = (body) => contact({ json: async () => body }, context);

let clock = Date.UTC(2026, 0, 1);
const originalSend = SESv2Client.prototype.send;
let sent;

beforeEach(() => {
  // Start each test well past any cooldown left by the previous one.
  mock.timers.enable({ apis: ["Date"], now: (clock += 60_000) });
  sent = [];
  Object.assign(process.env, {
    AWS_REGION: "us-east-1",
    AWS_ACCESS_KEY_ID: "test",
    AWS_SECRET_ACCESS_KEY: "test",
    CONTACT_SENDER: "sender@example.com",
    CONTACT_RECIPIENT: "owner@example.com",
  });
  SESv2Client.prototype.send = async (command) => sent.push(command.input);
});

afterEach(() => {
  mock.timers.reset();
  SESv2Client.prototype.send = originalSend;
});

test("sends a valid message to the configured recipient only", async () => {
  const response = await post({ ...valid, recipient: "victim@example.com", to: "victim@example.com" });
  assert.equal(response.status, 202);
  assert.deepEqual(sent[0].Destination, { ToAddresses: ["owner@example.com"] });
  assert.equal(sent[0].FromEmailAddress, "sender@example.com");
  assert.deepEqual(sent[0].ReplyToAddresses, ["ada@example.com"]);
  assert.match(sent[0].Content.Simple.Body.Text.Data, /Hello\nthere/);
});

test("rejects missing, malformed and oversized fields", async () => {
  const bad = [
    null,
    {},
    { ...valid, name: " " },
    { ...valid, email: "not-an-email" },
    { ...valid, email: "a@example.com,b@example.com" },
    { ...valid, message: "x".repeat(5001) },
    { ...valid, message: { nested: true } },
  ];
  for (const body of bad) assert.equal((await post(body)).status, 400);
  assert.equal(sent.length, 0);
});

test("rejects a body that is not JSON", async () => {
  const request = { json: async () => { throw new SyntaxError("bad"); } };
  assert.equal((await contact(request, context)).status, 400);
});

test("drops honeypot submissions without sending", async () => {
  assert.equal((await post({ ...valid, website: "https://spam.example" })).status, 202);
  assert.equal(sent.length, 0);
});

test("removes line breaks from the subject", async () => {
  await post({ ...valid, name: "Ada\r\nBcc: victim@example.com" });
  assert.doesNotMatch(sent[0].Content.Simple.Subject.Data, /[\r\n]/);
});

test("reports missing settings and send failures without leaking details", async () => {
  SESv2Client.prototype.send = async () => { throw new Error("secret detail"); };
  const failed = await post(valid);
  assert.equal(failed.status, 502);
  assert.doesNotMatch(failed.jsonBody.error, /secret/);

  delete process.env.AWS_SECRET_ACCESS_KEY;
  assert.equal((await post(valid)).status, 500);
});

test("sends only one of several simultaneous messages, then recovers after 30 seconds", async () => {
  const responses = await Promise.all([post(valid), post(valid), post(valid)]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [202, 429, 429]);
  mock.timers.tick(29_999);
  assert.equal((await post(valid)).status, 429);
  mock.timers.tick(1);
  assert.equal((await post(valid)).status, 202);
  assert.equal(sent.length, 2);
});

test("invalid and failed messages don't start the cooldown", async () => {
  await post({});
  const workingSend = SESv2Client.prototype.send;
  SESv2Client.prototype.send = async () => { throw new Error("down"); };
  assert.equal((await post(valid)).status, 502);
  SESv2Client.prototype.send = workingSend;
  assert.equal((await post(valid)).status, 202);
});

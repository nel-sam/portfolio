# Nelson Samayoa: portfolio

Source for [nelsonsamayoa.com](https://www.nelsonsamayoa.com): a static site in plain HTML, CSS, and JavaScript, with one serverless function behind its contact form.

## How it fits together

```text
Browser ── POST /api/contact ──> Azure Function (Node.js) ──> Amazon SES ──> my inbox
   │
   └── static files ──> Azure Static Web Apps
```

| Path | What it is |
|---|---|
| `index.html`, `style.css` | The portfolio page |
| `web-components/` | Custom element for the recommendation cards |
| `scripts/contact-form.js` | Submits the form and shows the result |
| `scripts/` (others) | The phone menu, the project demo videos, and the career list |
| `api/` | The contact function and its tests |
| `e2e/` | Browser tests for the page |
| `staticwebapp.config.json` | Sets the function's Node.js version |
| `.github/workflows/` | Runs the tests, then deploys the site and the function, on every push to `master` |
| `casitek/`, `verbo-vibra/` | Separate pages hosted alongside the portfolio |

## Why the contact form needs a function

Sending email requires a secret key, and anything in browser JavaScript is public. The function runs on the server, so it can use the key without exposing it.

It lives in this repo because Static Web Apps deploys the `api/` folder with the site and serves it from the same domain. That means one deployment and no CORS setup.

### Security and spam

- **Secrets stay out of the repo.** The function reads them from environment variables.
- **The recipient is fixed.** The sender and recipient come from settings, never from the request, so the endpoint can't be used to email anyone else.
- **Input is validated on the server,** with length limits. Line breaks are stripped from the name, email address, and topic.
- **Emails are plain text,** so nothing a visitor types is rendered as HTML.
- **A hidden honeypot field** catches simple bots.
- **Logs never include** visitor details or message content.

- **A 30-second cooldown** after each message slows down floods.

**Known limit:** the cooldown is best effort. Each running instance of the function keeps its own timer in memory, and a restart resets it. A bot that keeps hammering the form could also hold the cooldown open and block real messages, so my email address stays visible beside the form. If spam becomes a problem, the next step is a CAPTCHA such as Cloudflare Turnstile.

### Why SES from an Azure function

Azure Communication Services was the obvious match, but Microsoft is [retiring its email service](https://learn.microsoft.com/azure/communication-services/acs-retirement-and-breaking-changes-guide) on September 30, 2028. Amazon SES does the same job.

The tradeoff is a long-lived AWS key, because the function runs outside AWS. Moving it to AWS Lambda would remove the key, but add a second deployment and CORS setup. Instead, the key can only send email from one address to one recipient.

## Settings

| Name | Value |
|---|---|
| `AWS_REGION` | The region where SES is set up, such as `us-east-1` |
| `AWS_ACCESS_KEY_ID` | Access key ID of the send-only IAM user |
| `AWS_SECRET_ACCESS_KEY` | Secret access key of that user (**secret**) |
| `CONTACT_SENDER` | An address on the domain verified in SES. It doesn't need an inbox. |
| `CONTACT_RECIPIENT` | The inbox that receives form messages |

### Set up email

1. In SES, create a **Domain** identity for the root domain, and add the three CNAME records it provides to the domain's DNS. Verifying `www` doesn't cover the root domain.
2. In the same region, create an **Email address** identity for the recipient and click the link SES sends. New SES accounts are in sandbox mode, which only sends to verified recipients. That is all this form needs.
3. In IAM, create a user without console access and give it only this policy:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": "ses:SendEmail",
         "Resource": [
           "arn:aws:ses:<region>:<account-id>:identity/*",
           "arn:aws:ses:<region>:<account-id>:configuration-set/*"
         ],
         "Condition": {
           "StringEquals": { "ses:FromAddress": "<sender address>" },
           "ForAllValues:StringEquals": { "ses:Recipients": ["<recipient address>"] }
         }
       }
     ]
   }
   ```

   The `configuration-set` line is needed when the SES identity has a default configuration set.

4. Create an access key for that user.
5. In the Static Web App, open **Environment variables** and add the five settings to the **Production** environment.

### Rotate the key

An IAM user can have two access keys, so the form keeps working during a rotation:

1. Create a second access key and update both key settings in the Static Web App.
2. Send a test message through the form.
3. Deactivate the old key, then delete it.

If a key is ever committed, deactivate it immediately and create a new one. Removing the commit isn't enough.

## Run it locally

You need Node.js 22, plus the [Static Web Apps CLI](https://azure.github.io/static-web-apps-cli/) and [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local).

```sh
cp api/local.settings.example.json api/local.settings.json   # then fill in the values
npm ci --prefix api
swa start . --api-location api
```

`api/local.settings.json` is ignored by Git. Never commit it.

## Tests

Every push and pull request runs both suites in GitHub Actions, and nothing deploys if a test fails. Neither suite sends real email.

```sh
# The contact function: validation, spam handling, cooldown, and failures
npm ci --prefix api
npm test --prefix api

# The page in Chromium, at desktop and phone sizes
cd e2e
npm ci
npx playwright install chromium
npm test
```

The browser tests need Python 3, which serves the static files. They cover navigation, the phone menu, the contact form, and sideways overflow.

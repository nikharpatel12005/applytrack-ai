# ApplyTrack AI

Serverless, AI-powered job application tracker.

**Phase 1, Step 1 status:** Project folder created, Python virtual environment set up, first local Lambda handler tested.

## What it will do
- Cognito login — each user sees only their own applications
- Add / edit / delete / search / filter by status: Applied / Interview / Offer / Rejected
- Upload resume PDF to private S3
- AI Match Score with Bedrock: paste a job description, get 0-100 + missing skills
- Follow-up email reminder 3 days after applying (EventBridge + Lambda + SES)
- Dashboard with counts and deadlines

## Tech
Frontend: simple HTML + JavaScript
Backend: Python Lambda only
API Gateway REST, DynamoDB, S3 private, Cognito, Bedrock, EventBridge, SES, IAM least-privilege, Secrets Manager, CloudWatch, $5 Budget alarm, Terraform for ALL AWS infra, GitHub Actions CI/CD.

## Live demo (Vercel, free)

**Demo URL:** _add after deploy — e.g. `https://applytrack-ai.vercel.app`_

A public demo of ApplyTrack AI, built because AWS account creation was blocked ("not eligible"), so there is no live AWS backend yet. It is free to host on Vercel and needs no card.

**What the demo does**
- Dashboard: total, Applied / Interview / Offer / Rejected counts, upcoming deadlines (soonest first)
- Add / edit / delete applications, search, and filter by status
- Demo match score: paste a job description, get a 0–100 score and missing skills against 5 sample skills (Python, JavaScript, SQL, AWS, React)
- Seed data on first load: Google Software Engineer Intern (Applied), Microsoft SDE Intern (Interview), Amazon SDE Intern (Offer) — the same data verified in Phase 1
- "Reset demo data" button restores the 3 sample applications

**What the demo does NOT do yet (be honest on the resume)**
- No login — anyone opening the link sees the same demo data
- No AWS, DynamoDB, Cognito, Bedrock or S3 — the full version is still in progress
- Data is stored in the browser only (localStorage), on that one device, and is not sent anywhere

**How to deploy (free, no card)**
1. Create a free account at [vercel.com](https://vercel.com) (sign up with GitHub, GitLab, Bitbucket or email — no card needed).
2. Push this project to a GitHub repo named `applytrack-ai` (or import the folder).
3. On Vercel, click **Add New → Project → Import** the `applytrack-ai` repo. Leave all settings as they are — no build command, no environment variables.
4. Click **Deploy**. Vercel gives you a public URL like `https://applytrack-ai.vercel.app`.
5. Paste that URL above in this README and on your resume.

Or with the Vercel CLI (from the project root): `npx vercel` — follow the prompts, accept the defaults.

**Run the demo locally**
```bash
cd applytrack-ai
python -m http.server 8000
# open http://127.0.0.1:8000
```

# SkillTwin

**An AI-powered career ecosystem for students, interns and working professionals.**

SkillTwin builds a continuously evolving **Career Twin**: a structured, evidence-based profile of your skills, education, projects, certificates and experience. It uses that profile to recommend internships and jobs, find skill gaps, and create personalized learning roadmaps.

> **Live demo:** `<add your deployed link here>`
> **Demo video:** `<add link here>`

---

## Screenshots

<!-- Add screenshots to a /docs folder and link them here -->
| Landing page | Student dashboard | Professional dashboard |
|---|---|---|
| `docs/landing.png` | `docs/student.png` | `docs/professional.png` |

---

## Try it as a judge (no signup, no OTP)

Use the **Demo Login** buttons on the login page.

| Experience | Username | Password |
|---|---|---|
| Student / Intern | `student_demo` | `SkillTwinStudent#2026` |
| Professional | `pro_demo` | `SkillTwinPro#2026` |

Demo accounts contain clearly labelled **sample data**. Please do not upload real personal documents to them.

---

## Two experiences, one ecosystem

### Student / Intern
- Education profile (B.Tech, B.E., B.Sc., BCA, MCA, Diploma and more) with a profile-completion indicator
- **Learn / Improve Skills**: AI learning roadmap with stages, practical tasks, progress tracking and evidence submission
- **AI Learning Monitor** that works from recorded progress only
- **Get Internship**: skill-match percentage, missing requirements and eligibility states (*Eligible now*, *Potentially eligible after learning*, *Not currently eligible*)
- **Fee and stipend filters**, handled as two independent properties:
  - No Application Fee / Application Fee Required
  - Stipend Provided / No Stipend
- Certificate review and GitHub repository analysis with honest verification statuses
- Application tracker: Saved → Ready to Apply → Applied → In Review → Interview → Selected / Rejected / Withdrawn

### Professional
- Resume upload (PDF / DOCX) with extraction and manual correction
- **Two separate scores**:
  - *Resume Completeness Score*: does the resume contain the important sections?
  - *Job Role Compatibility Score*: how well does it match a chosen target role?
- Skill gap analysis (mandatory, important, optional) with free learning resources
- **Discover Jobs**: real listings you can apply for now
- **Personalized Job Marketplace**: jobs matching current skills, plus *potential future opportunities* after upskilling
- Fractional experience supported (e.g. 1.5, 3.5 years)

### Shared
- **Career Twin** that records every change and separates *user-entered*, *AI-extracted* and *independently verified* information
- **SkillTwin AI Assistant**: a website-bound chatbot that knows the platform and the user's permitted profile data
- In-app notifications, settings, privacy controls and data deletion

---

## How scoring works

AI extracts structured skills and requirements. **A deterministic, visible formula calculates the percentages**, so every score can be explained and is not an arbitrary AI-generated number. Each score screen shows the criteria used.

---

## Honesty principles

- No fabricated jobs, companies, salaries, links or posting dates
- Sample data is always labelled **DEMO DATA** and never mixed with live listings
- No fake certificate or repository verification. Statuses used:
  - Verified by available source
  - AI-reviewed, not independently verified
  - Verification pending
  - Insufficient evidence
  - Needs user clarification
  - Unable to verify
- Opening a course link does not count as completing it
- Resume improvements never invent experience, skills or achievements, and the user confirms every change

---

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, React Router |
| Charts | Recharts |
| Auth and database | Firebase Authentication, Cloud Firestore (Spark plan) |
| AI | Google Gemini API (server-side calls) |
| Document parsing | pdf.js, mammoth (DOCX) |
| Job data | Remotive public API, Adzuna (optional) |
| Code analysis | GitHub REST API (public repositories) |

The project is designed to run at **₹0**, with no paid plans or credit card required.

---

## Setup

### 1. Clone and install
```bash
git clone https://github.com/jishnu08-eng/skilltwin.git
cd skilltwin
npm install
```

### 2. Environment variables
Create a `.env` file (never commit it) or add these as secrets in your hosting or AI Studio settings:

| Variable | Purpose | Required? | Free tier |
|---|---|---|---|
| `AQ.Ab8RN6LUu9ArRnyWLxbQ9vxr5yzmPVqk6yoFPtCn_L2H8j2wKQ` | AI features and chatbot | Yes | Free tier with rate limits |
| `88cf8570` | Job listings | Optional | Limited test calls; check current plans |
| `c3a733755007796717943fdd1dfd666e` | Job listings | Optional | Same as above |
| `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` | Higher GitHub API limit | Optional | Free (about 5,000 requests per hour vs about 60 without) |
| Firebase config | Auth and database | Yes | Spark plan |

Use a **fine-grained, read-only GitHub token** limited to public repositories.

Keys stay on the server and are never exposed in frontend code.

### 3. Run
```bash
npm run dev
```

### 4. Seed demo accounts
Follow the setup screen or the seed instructions to create the two demo accounts and their sample data.

---

## Free-tier limitations

- **Remotive**: rate-limited with attribution requirements, so results are cached
- **Adzuna**: strictly limited calls; refreshes happen only on an explicit "Refresh jobs" click, with fallback to Remotive
- **Gemini free tier**: rate limits apply; the app caches results and shows a clear message when the quota is reached
- **GitHub API**: only public repositories can be analyzed
- **Internship fee and stipend data**: most job APIs do not provide these fields, so unknown values are shown as *Unknown*
- If a live API is unavailable, the app shows a clear notice instead of inventing listings

---

## Security and privacy

- Passwords are handled by Firebase Authentication and never stored in plaintext
- Firestore security rules restrict every user to their own data
- Private routes are protected
- Consent is requested before sensitive documents are sent to an external AI service
- Users can delete their data from Settings
- No hardcoded administrator backdoor

---

## Project structure

```
src/
  components/     Reusable UI
  pages/          Landing, auth, student and professional pages
  services/       Firebase, Gemini, job providers, GitHub
  lib/            Scoring formulas and parsers
  context/        Auth and Career Twin state
server/           API proxy for AI and job providers
```

*(Adjust this to match your generated project.)*

---

## Roadmap

- Additional authorized job providers
- Role-specific resume export (PDF / DOCX)
- Email and SMS notifications through a free provider
- Assessments to strengthen skill verification

---

## Team

`<Sai Jishnu D K & Mohith Ranganath K R / SHREE>`
Built for `<H A C K F I N I T Y>`.

## License

MIT, or your preferred license.

---

*SkillTwin does not guarantee employment or internship selection. Always verify a company's legitimacy and terms, especially before paying any application fee.*

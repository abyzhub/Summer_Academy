# Dad's Summer Academy 🚀

An interactive, gamified, child-safe learning platform for primary school students (ages 7–11). Parents set up each child's skills, the app generates adaptive worksheets with AI, and progress moves forward automatically as skills are mastered.

Built with Next.js 15 (App Router), Prisma + SQLite, Tailwind CSS and the OpenAI API.

---

## 🌟 Key Features

### 🎮 Gamification for Kids
- **XP, levels and badges**: confetti on completion, level-up banners and badge unlocks.
- **Challenge Star & Super Challenge** sections with bonus points.
- **Streaks**: a streak goes up when every subject on a worksheet scores 75% or more.
- **Fair XP**: a retake only earns XP for beating the previous best score.

### 🧠 Skills, Subjects & Progression
- **Subjects** are the cards in the Learning Engine: Maths, Reading, Writing, Grammar, Spelling, Vocabulary, Geography.
- **Skills** live inside subjects, e.g. "2-digit Addition with Renaming" or "Simple Inference". Each child has their **own skill list**:
  - It starts from their grade's **baseline** (Irish Primary Curriculum: 2nd Class and 5th Class are included).
  - Parents can **add skills** from the library (any grade) or **describe one in free text**. AI turns the text into a structured skill that the parent reviews before saving.
  - **Focus** skills are taught first and more often, even if their prerequisites aren't mastered yet.
- **Mastery**: a skill is mastered when its most recent 4–8 answers reach the skill's target accuracy (usually 75–90%). The next skill in that subject then unlocks.
- **Subject levels**: Beginner → Intermediate → Advanced → Challenge, driven by recent accuracy and moving at most one step per worksheet. Parents can override the level. The level sets the difficulty of the next AI worksheet.

### 🤖 AI Worksheet Pipeline
1. **Lesson planner** (no AI): picks up to 6 sections. Focus skills come first, then the next skill per subject, with subjects rotating between worksheets.
2. **Section generators** (OpenAI): one call per section, each with subject-specific instructions.
3. **Validator**: rejects and regenerates sections whose questions can't be trusted:
   - maths answers that don't match their own `solutionExpression`
   - questions that refer to a sentence, word or passage that isn't shown
   - fill-in blanks without a hint ("past tense of 'swim'")
   - missing or invalid answer keys
4. **Parent approval**: every AI worksheet starts as `PENDING_APPROVAL` and is published only to the child it was made for.
5. **Grading**: objective answers are graded locally (exact matching, fractions, units, times). Paragraph and essay answers are graded by AI against a rubric when an API key is configured.

### 📝 Paper Mode (pen and paper)
At the start of each worksheet the child chooses **On screen**, **On paper: printed** or **On paper: no printer**.
- **Printed**: a print layout (`/student/<id>/worksheet/<worksheetId>/print`) with numbered questions, lettered options (A, B, C…), answer boxes and labelled blanks (`3a`, `3b`) and matching rows (`9.1`, `9.2`).
- **No printer**: the questions stay on screen with the same labels, and the child writes `label → answer` on any paper.
- **At the end**: the child photographs the answers (up to 4 pages). A vision model transcribes the handwriting into the labelled slots. It is never given the answer key, so it can't nudge a scribble towards the right answer.
- **Review**: the child checks and fixes only the answers the model wasn't sure about, or retakes the photos. The confirmed answers are graded exactly like on-screen ones (XP, skills, levels).
- **Privacy**: photos are resized and re-encoded in the browser (which strips location data), processed in memory and **never stored**. Attempts are tagged 📄 Paper.
- **Without an API key**: the review step becomes a manual-entry form, so the child types what they wrote.

Matching and ordering options are shuffled with a seed per child and worksheet, so letters mean the same thing on the printout, on screen and when the photo is read.

### 🛡️ Saving & Safety
- **Autosave**: answers are saved 1.5s after each change, to both the browser and the server (`WorksheetDraft`), so a worksheet can be resumed on another device. Unsaved work is flushed with `navigator.sendBeacon` when the tab closes.
- **Multi-tab protection** warns when the same worksheet is open twice.
- **Idempotent submissions**: a double-click or retry never records an attempt twice.
- **Answer keys never reach the browser** until the worksheet is submitted.
- **Parent area** is protected by a PIN, which issues a signed httpOnly session cookie (4 hours). Repeated wrong PINs trigger a lockout.

### 📊 Parent Command Center
Leaderboard, subject radar chart, 30-day activity heatmap, Learning Engine cards with level overrides, a per-child **Skills manager**, AI worksheet approval, a worksheet builder, printable reports and settings.

---

## ⚡ Quickstart

```bash
npm install          # install dependencies
npm run setup        # create prisma/dev.db and seed it (settings, badges, skill library, 2 kids, worksheets)
npm run dev          # start on http://localhost:3000 (also reachable on your local network)
```

Default parent PIN: **`1234`**. Change it in Parent → Settings.

The seed creates two children: *Dr. Dang* (2nd Class) and *Jiggly Poo* (5th Class).

---

## 🔑 Environment Variables

Copy `.env.example` to `.env`. Every variable is optional.

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY` | Enables live AI generation and grading. Without it, an offline generator produces basic practice content so every feature still works. |
| `VERBOSE_LOGS` | Set `true` to print full LLM prompts/responses and retry warnings to the server console. Off by default. |
| `OPENAI_MODEL` | Defaults to `gpt-4o-mini`. `gpt-5-mini` is recommended: good maths accuracy at low cost, roughly 2–3 cents per worksheet. Reasoning models (`gpt-5*`, `o*`) are supported; the app omits `temperature` for them. |
| `PARENT_SESSION_SECRET` | Signs the parent session cookie. If unset, a random secret is generated at startup and parents must re-enter the PIN after every restart. |

Restart the dev server after changing `.env`.

### Sharing with friends' families

`docker compose up -d --build` starts three isolated instances of the app: yours on `:3000`, and two for friends on `:3001` and `:3002`. Each has its own database volume, parent PIN (default `1234`, so tell them to change it) and session cookie secret, and starts with no kids (`SEED_DEFAULT_STUDENTS=false`). Each parent adds their own children in Parent → Settings. They share your `OPENAI_API_KEY`, so their usage is billed to you.

---

## 🗄️ Database Scripts

The local database is `prisma/dev.db` and is ignored by Git. **Back it up before schema changes.**

| Command | What it does |
|---|---|
| `npm run setup` | `prisma db push` + `prisma db seed`. Safe to re-run: the seed only adds what's missing and keeps the skill library in sync with `src/data/curriculum/`. |
| `npm run db:backup` | Consistent snapshot to `prisma/backups/` (uses `VACUUM INTO`, safe while the app runs). |
| `npm run db:restore` | Restores the latest backup. **Stop the dev server first.** |
| `npm run db:reset` | Fresh start: clears attempts, XP, streaks, badges, analytics, AI worksheets and skill progress. Keeps the kids, their skill lists and the built-in worksheets. |
| `npm run db:backfill-progress` | Rebuilds skill mastery by replaying every past attempt. Run it after changing mastery rules or importing data. |

Migrations live in `prisma/migrations/`. For a database created with `db push`, keep using `npx prisma db push` after pulling schema changes, then run `npx prisma db seed`.

---

## 🧭 Project Structure

```
prisma/
  schema.prisma              Data model (Student, Skill, StudentSkill, Worksheet, WorksheetAttempt, AIWorksheet, …)
  seed.ts                    Settings, badges, skill library, default kids, built-in worksheets
src/
  app/                       Pages (student, parent, worksheet) and API routes (app/api/**)
  components/                UI: WorksheetSession, ParentDashboard, question types, parent tools
  data/
    curriculum/ie-primary.ts Skill baseline for the Irish Primary Curriculum
    worksheets/*.json        Built-in worksheets
  lib/
    curriculum/frameworks.ts Subjects, frameworks, grade helpers
    learning-engine.ts       Subject classification and level rules
    worksheet-loader.ts      Grading
    worksheet-normalizer.ts  Cleans up AI/JSON question shapes
    worksheet-public.ts      Strips answers before sending worksheets to the browser
    parent-session.ts        PIN session cookie and lockout
    services/                Lesson planner, section generators, validator, skill normalizer, AI grader
  repositories/              Database access (worksheets, skills, analytics, drafts, students)
scripts/                     Backup, restore, reset, backfill
```

### Adding skills for a new grade (Irish curriculum)
Add entries to `src/data/curriculum/ie-primary.ts`:
- `id`, `subject`, `gradeLevel`, `sortOrder` and `name`
- `description`
- `prerequisites` (skill ids)
- `difficulty` (1–10)
- `masteryThreshold`

Then run `npx prisma db seed`. Children in that grade receive the new skills automatically.

---

## 🗺️ Roadmap

The goal is to open the app to other families: any age, any country's curriculum, a sensible grade-level starting point, and freedom for parents to add whatever skills they want. The work is split into three phases.

### ✅ Phase 1: Skills as data (done)
- Skill library in the database, replacing the hard-coded curriculum.
- A per-child skill list (`StudentSkill`) with rolling mastery, Focus, Pause and parent-added skills.
- Learning Engine cards are subjects; topics are skills inside them.
- "Add skill" from the library or from free text (AI draft, then parent review).
- The planner builds worksheets from each child's skills, and each question credits the exact skill it was written for.
- Irish 2nd Class and 5th Class baselines.

### 🔜 Phase 2: Frameworks, grade mapping and AI baselines

**Goal:** a parent anywhere picks a country and grade (or just an age) and gets a sensible starting skill list.

**1. Frameworks in the database.** Move `FRAMEWORKS` (`src/lib/curriculum/frameworks.ts`) into a `Framework` table:
- `id`, `label`, `country`
- an ordered list of `GradeLevel`s, each with an age band

Suggested starting set:

| Framework | Example grade | Age band |
|---|---|---|
| Ireland – Primary | 2nd Class | 7–8 |
| US – Common Core | Grade 2 | 7–8 |
| UK – National Curriculum | Year 3 | 7–8 |
| India – CBSE | Class 2 | 7–8 |
| Generic (by age) | Age 7 | 7 |

**2. Grade and age mapping.** Each `GradeLevel` stores an age range. That lets the app:
- suggest equivalent grades across countries (Ireland 2nd Class ≈ US Grade 2 ≈ UK Year 3)
- search the library by age band, not just by exact grade

**3. Student framework.** Replace the free-text `Student.country` / `Student.curriculum` with a `frameworkId` and grade picked from a list. `resolveFrameworkId()` already centralises this lookup.

**4. AI-generated baselines, generated once and reused.** When a framework and grade has no skills:
1. A generation job asks the AI for the core skills per subject: name, description, order, prerequisites, difficulty and mastery target, in the existing `SkillSeed` shape.
2. The result is saved as `Skill` rows with `source = "AI"` and a `verified = false` flag.
3. Every family on that framework and grade reuses them, so the cost is paid once.
4. An admin or reviewer can edit and mark them verified. Unverified baselines show a notice to parents.

**5. Hand-curated frameworks.** Hand-write seed files (like `ie-primary.ts`) for the most common frameworks and ages. AI generation fills the gaps.

**6. Library improvements:**
- show framework and grade badges
- "similar skills in other curricula" links
- de-duplication of parent-created skills with the same meaning

**7. Grade change flow.** On a new school year, offer to move the child to the next grade:
- adds the new baseline (already implemented in `syncBaselineSkills`)
- pauses unmastered skills from the old grade (`pauseOtherGradeBaselines`)
- lets the parent keep chosen ones active

**Open questions:**
- Which countries to hand-curate first.
- Whether parents can share custom skills with other families (this depends on Phase 3).

### 🔜 Phase 3: Multi-family accounts and hosting

**Goal:** many families on one hosted instance, safely.

**1. Accounts and families:**
- `Family` (household) and `ParentUser` tables (email sign-in or OAuth, optional second parent).
- A per-family PIN gate for kids' devices, replacing today's single `Settings` row and global PIN.
- Every child-related table is scoped by `familyId`, and every query and API route checks it. Today, many routes trust a `studentId` from the request.
- Remove the 2-child limit; replace it with a per-plan limit.
- Kids' devices get a family-scoped "kid session" instead of open student URLs.

**2. Database and hosting:**
- Postgres instead of SQLite. Prisma makes this mostly a datasource change, but review JSON-in-string columns and the `contains` searches (case-sensitivity).
- Proper `prisma migrate deploy` in CI. The migration history is already kept in sync.
- Move file-based backup and restore to managed database backups.
- Move in-memory state to shared storage (Redis/DB): the PIN lockout and the per-process session secret.

**3. Children's privacy and compliance:**
- **COPPA (US)** and **GDPR, including the UK Children's Code (UK/EU)**: verifiable parental consent, minimal data, no tracking or ads, clear retention.
- Data export and account deletion for parents.
- Do not send children's names or other personal data to AI providers. Prompts should use a pseudonymous profile.
- Review the AI providers' data-processing terms. `AILog` currently stores full prompts and responses, so add retention and redaction.

**4. Cost control and abuse prevention:**
- Per-family AI usage quotas and rate limits, with usage shown in the parent dashboard.
- Cache shared AI work: framework baselines (Phase 2) and possibly reusable worksheet sections.
- Queue AI generation as background jobs so requests don't time out.

**5. Operations:**
- error monitoring, structured logs, health checks
- admin tools: review AI baselines, manage frameworks, support lookups
- automated test suite (unit tests for grading, planner and mastery; end-to-end tests for the main flows)

**Also needed before launch:**
- The `localNetworkAccess` setting is stored but not enforced.
- The knowledge-nugget section generator exists but the planner never uses it.

---

## 🐳 Docker / Cloud Hosting

The image builds the app and keeps the SQLite database in a persistent volume at `/app/data`. On every start the container:
1. applies the schema (`prisma db push`), stopping with an error instead of running a change that would lose data
2. seeds anything missing (settings, badges, skill library, default kids)
3. starts Next.js on port 3000

```bash
# .env next to docker-compose.yml (never copied into the image; see .dockerignore)
OPENAI_API_KEY="sk-..."
OPENAI_MODEL="gpt-5-mini"
PARENT_SESSION_SECRET="$(openssl rand -hex 32)"   # required: paste the generated value

docker compose up -d --build
docker compose logs -f summer-academy             # watch schema push, seed and startup
```

**Move your existing local data into the container:**
```bash
npm run db:backup                                  # consistent snapshot of prisma/dev.db
docker compose cp prisma/backups/dev-backup-latest.db summer-academy:/app/data/dev.db
docker compose restart summer-academy
```

**Back up inside the container:** `docker compose exec summer-academy npm run db:backup`. The snapshot goes to `/app/data/backups`, inside the volume.

**On a cloud host** (Fly.io, Railway, Render, a VM, …):
- Attach a persistent disk at `/app/data`. Without one, data is lost on every redeploy.
- Set the three environment variables as secrets.
- Run a single instance: SQLite can't be shared between instances. Phase 3 moves to Postgres for that.
- Put it behind HTTPS. The parent session cookie and PIN should never travel over plain HTTP on the internet.
- The image includes dev tooling (Prisma CLI, `tsx`) so it can push the schema and seed on start. It's larger than a minimal Next.js image, but simpler to operate.

---

## 📜 License

MIT License. Designed for family learning.

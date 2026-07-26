# Dad's Summer Academy 🚀

An interactive, gamified, child-safe learning platform designed for primary school students (ages 7–11). Built with Next.js, Prisma SQLite, TailwindCSS, and OpenAI.

---

## 🌟 Key Features

### 🎮 Gamification & Child-Safe UX
- **Confetti Fireworks**: Confetti fireworks upon worksheet completion.
- **XP & Level Progress**: Live level advancement, progress bars, and badge unlock celebrations.
- **Challenge Star & Super Challenge**: Bonus XP rewards for advanced section completion.
- **Daily Streak Counters**: Flame streak indicators encouraging daily learning habits.

### 🛡️ 3-Layer Child-Safe Auto-Save System
1. **Layer 1 (Browser LocalStorage)**: Debounced (2s) progress caching with automatic newest-version restoration.
2. **Layer 2 (Background Server Save)**: Periodic (3-5s) differential patch saves to SQLite with `Saving...` -> `✓ Saved` indicators.
3. **Layer 3 (Unload Protection)**: `beforeunload` listener flushing unsaved work via `navigator.sendBeacon`.

### 🔄 Session Resumption & Multi-Tab Protection
- **Resume Previous Session**: "Continue Previous Worksheet" banner on student dashboard restoring answers, timer, and scroll position.
- **BroadcastChannel Multi-Tab Protection**: Prevents concurrent editing conflicts when a worksheet is opened across multiple browser tabs.

### 🧠 OpenAI & Learning Engine Integration
- **Deterministic Learning Engine**: Tracks accuracy, time, streaks, and recommendations across 11 core domains.
- **3 OpenAI Services**: Lesson Planner (JSON plans), Worksheet Generator (HTML, Answer Key, Rubric, Explanation), and Hybrid Answer Grader (Objective = Local, Subjective = OpenAI).
- **Parent Approval Workflow**: All AI-generated quests start in `PENDING_APPROVAL` until parent review.

### 📊 Comprehensive Parent Command Center
- Student Leaderboard, SVG Skill Radar Chart, 30-Day Activity Heatmaps, Searchable History, Theme Selector, and Printable Worksheet/Report Exports.

---

## ⚡ Quickstart & Initial Setup

### 1. Fresh Clone & Setup
When cloning the repository for the first time, run the automated setup command to initialize your local SQLite database and populate default student profiles (*Dr. Dang*, *Jiggly Poo*), badges, skills, and worksheets:

```bash
# Install dependencies
npm install

# Initialize & seed local SQLite database
npm run setup

# Start dev server (network-enabled for kids' tablets on local Wi-Fi)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) or your local network IP (e.g. `http://192.168.x.x:3000`) in the browser.

---

## 🛡️ Local Database Backups & Restore

Your local database (`prisma/dev.db`) contains runtime student progress, XP, streaks, and completed worksheets. To keep your data safe and untracked by Git:

```bash
# Create a timestamped local backup snapshot
npm run db:backup

# Restore the latest backup snapshot
npm run db:restore
```

- Backups are saved safely to `prisma/backups/` (ignored by Git).
- Git will **never** overwrite or touch your local database.

---

## 🔑 Environment Variables (Optional)

Create a `.env` file in the root directory if you wish to enable live OpenAI API calls:

```env
OPENAI_API_KEY="sk-proj-your-openai-api-key-here"
```

> **Note**: If `OPENAI_API_KEY` is omitted, the app automatically switches to an internal mock generator (`mock-runner`), allowing all features to run offline without throwing errors.

---

## 🐳 Docker Deployment

To run in production via Docker:

```bash
docker-compose up -d --build
```

Access at `http://localhost:3000`.

---

## 📜 License

MIT License. Designed for family learning & academy environments.

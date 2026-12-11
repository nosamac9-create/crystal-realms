# Crystal Realms

Senior Project 1, Group 13, University of Jeddah.

Crystal Realms is a 3D adventure game that runs in the browser and helps students study. Each major in the College of Computer Science and Engineering is a realm, each course is a city and each chapter is a district you can walk around. You complete missions to light up knowledge crystals, and the game picks the next mission from what you already know.

The project has two parts:

- the **game** (`src/`), a static site built with Vite,
- the **backend** (`backend/`), a FastAPI server for accounts, the curriculum and course material. It uses our PostgreSQL database (Supabase) and S3 file storage for the PDFs.

There is no real AI yet. The "agents" that choose missions are simulated in the browser.

## What you need

- Node.js 18 or newer
- Python 3.12 and [uv](https://docs.astral.sh/uv/)
- A PostgreSQL database and an S3 bucket (we use Supabase for both)

## Run the backend and the game together

### 1. The database (once)

Run `database/schema.sql` in the Supabase SQL editor. This file is the source of truth for the tables. The backend never creates or changes a table.

### 2. The backend

```bash
cd backend
uv sync
cp .env.example .env
```

Fill in `backend/.env` (the file explains each setting). `FRONTEND_URL` must be the address the game runs on, `http://localhost:5173`. Never commit this file.

Add the starting data, once. It creates the first Admin from `.env` and the sample courses, chapters and concepts:

```bash
uv run python seed.py
```

Start the server:

```bash
uv run uvicorn app.main:app --reload
```

It runs on http://localhost:8000. Open http://localhost:8000/docs to see every route.

### 3. The game

In a second terminal, from the project folder:

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

The game looks for the backend at `http://localhost:8000`. To change that, copy `.env.example` to `.env.local` and edit `VITE_API_URL`.

## Accounts

- **Players** create their own account on the title screen.
- **The first Admin** is created by `seed.py` from `FIRST_ADMIN_EMAIL` and `FIRST_ADMIN_PASSWORD` in `backend/.env`.
- **Other Admins and Instructors** are created by an Admin in the portal, under Staff accounts.
- **Forgot password** sends a link by email. With Gmail, `SMTP_PASSWORD` must be an app password (Google Account > Security > 2-Step Verification > App passwords), not the normal Gmail password. If `SMTP_HOST` is empty in `backend/.env`, the link is printed in the backend terminal instead.

## What is saved where

| Data | Where |
|---|---|
| Accounts, the player's character, language and major | The database |
| Majors, courses, chapters, concepts and prerequisites | The database |
| Course material (status, comment, notices) | The database, with the PDF itself in file storage |
| Game progress (mastery, XP, unlocked districts) | The browser, until a later sprint |

## Demo without the backend (mock mode)

As a backup for demos, the game can run on mock data kept in the browser. Create `.env.local` in the project folder with:

```
VITE_USE_MOCK=true
```

Restart `npm run dev`. The title screen then offers three demo accounts:

| Role | Email | Password |
|---|---|---|
| Student | sam@uj.edu.sa | crystal1 |
| Admin | admin@uj.edu.sa | admin123 |
| Instructor | instructor@uj.edu.sa | teach123 |

These accounts only exist in mock mode.

Add `?reset` to the address to clear everything the game saved in the browser.

## Tests and build

```bash
cd backend
uv run pytest
uv run pytest --cov=app   # with the coverage
```

The tests use a temporary SQLite file and a pretend file storage, so they never touch the real database or bucket.

The frontend has a few tests too, run by Vitest (no browser needed):

```bash
npm test
npm run coverage   # with the coverage
```

To make a production build of the game and view it:

```bash
npm run build
npm run preview
```

## Controls

WASD or arrow keys to move, Shift to run, Space to jump, drag to look around, E to interact.

## More information

- `docs/CODE_WALKTHROUGH.md` explains the code folder by folder.
- `docs/ASSET_AUDIT.md` lists every asset in the game and where it came from.
- `docs/THIRD_PARTY.md` lists the licences of everything we did not make ourselves.
- `design/` holds the Blender files and the reference boards. Nothing in it ships with the game.

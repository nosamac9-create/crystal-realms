# Crystal Realms

Senior Project 1, Group 13, University of Jeddah.

Crystal Realms is a 3D adventure game that runs in the browser and helps students study. Each major in the College of Computer Science and Engineering is a realm, each course is a city and each chapter is a district you can walk around. You complete missions to light up knowledge crystals, and the game picks the next mission from what you already know.

This is a frontend-only prototype. There is no server, database or real AI. The "agents" that choose missions are simulated in the browser with mock data.

## Install and run

You need Node.js 18 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

To make a production build and view it:

```bash
npm run build
npm run preview
```

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Student | sam@uj.edu.sa | crystal1 |
| Admin | admin@uj.edu.sa | admin123 |
| Instructor | instructor@uj.edu.sa | teach123 |

Add `?reset` to the address to clear saved progress.

## Controls

WASD or arrow keys to move, Shift to run, Space to jump, drag to look around, E to interact.

## More information

- `docs/CODE_WALKTHROUGH.md` explains the code folder by folder.
- `docs/ASSET_AUDIT.md` lists every asset in the game and where it came from.
- `docs/THIRD_PARTY.md` lists the licences of everything we did not make ourselves.
- `design/` holds the Blender files and the reference boards. Nothing in it ships with the game.

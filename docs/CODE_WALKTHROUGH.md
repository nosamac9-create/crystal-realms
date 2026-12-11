# Code walkthrough

This explains how Crystal Realms is put together, in simple words, so every teammate can explain it. It has two parts: what each folder is for, and what happens from logging in to finishing a mission.

Keep this file up to date when files are added, moved or renamed.

## The big idea

The project has five layers. The first is the server, the other four are the game in the browser.

1. **Backend** (`backend/`) is a FastAPI server. It keeps accounts, the curriculum and the course material in our PostgreSQL database (Supabase) and the PDF files in S3 file storage.
2. **Services** (`src/services/`) are the only game code that reads or saves data. Every service function is `async` and calls the backend through one small file, `api-client.js`. With `VITE_USE_MOCK=true` the same functions use mock data kept in the browser instead, as a backup for demos.
3. **State** (`src/state.js`) is the game's copy of the logged-in player while they play: character, mastery of each concept, XP and unlocked districts. It loads and saves through the services.
4. **Scenes** are the 3D places: the title glade, the College map, a realm map, a district, the course library, the house and the escape room. Only one scene is shown at a time.
5. **UI** is the HTML drawn on top of the 3D view (login form, HUD, panels, the mission window), plus the Admin and Instructor portal.

One file, `src/app.js`, sits in the middle. It decides which scene and which UI are on screen and switches between them.

## Folder by folder

### Top level

| File or folder | What it is for |
|---|---|
| `index.html` | The page. It has a canvas for 3D, a layer for labels and a layer for the UI. |
| `src/` | All the game code. |
| `backend/` | The FastAPI server and its tests. |
| `tests/` | Frontend tests run by Vitest with no browser (`npm test`, and `npm run coverage` for the coverage). `curriculum-tree.test.js` checks that the portal tree keeps every course under its own major. `form-checks.test.js` checks the email format, the password rules, the matching passwords on reset and the PDF check before upload. |
| `database/` | `schema.sql`, the database tables. The team writes it and runs it in Supabase. The backend never creates or changes a table. |
| `.env.example` | The two game settings (`VITE_API_URL`, `VITE_USE_MOCK`). `backend/.env.example` lists the server's settings. |
| `public/assets/` | Models and textures the game loads while it runs. |
| `tools/` | Python scripts that build the assets. They are not part of the game. |
| `design/` | Blender files and reference boards. Not part of the game. |
| `docs/` | This file, the asset audit and the licence list. |
| `package.json`, `vite.config.js` | Project setup. Vite runs the dev server and makes the build. |

### `src/` (start here)

| File | What it does |
|---|---|
| `main.js` | The first file that runs. It loads the fonts and styles, then calls `boot()`. It also handles the `?reset` and `?lineup` address options. |
| `app.js` | The game controller. It creates the 3D engine and has one function per mode: `title`, `setup`, `worldMap`, `realmMap`, `district`, `house`, `escapeRoom`, `portal`. `portal(role)` opens only for a logged-in account with that role; anyone else gets a short message. After a log-in, `routeAfterLogin()` loads the player and the curriculum and picks the first screen. It also starts missions and updates the world after one ends. |
| `state.js` | The logged-in player's game data and the simulated agents: mastery of each concept, which mission to recommend next, and how a finished mission changes mastery and XP. `loadPlayer()` fills it from the services after a log-in, `save()` sends the progress back, and `usePlayer()` takes in a player that a service has just answered with. |

### `src/services/` (the data)

Each file is one area of the class diagram. Screens import a service as a whole, for example `import * as authService from '../services/auth-service.js'`, and call `await authService.login(values)`.

| File | What it does |
|---|---|
| `api-client.js` | The one place that talks to the backend. It reads the server address from `VITE_API_URL`, keeps the login token in the browser and adds it to every request. `api.get`, `api.post`, `api.put`, `api.delete` and `api.upload` answer with the server's JSON. If the server cannot be reached it shows a message and answers `{ errors }`. It also exports `USE_MOCK`. |
| `auth-service.js` | User: `register`, `login`, `logout`, `currentUser`, the three password reset steps (`requestPasswordReset`, `checkResetLink`, `resetPassword`), `updateProfile` and `changePassword`. `takeResetToken()` reads the token from a reset link in the address. |
| `player-service.js` | PlayerLearner: `getPlayer`, `chooseCharacter` (the first-login setup), `switchLanguage`, `changeMajor`, the voice chat setting, and the last character (and look) shown on the title screen. |
| `progress-service.js` | The player's game progress (mastery, XP, level, districts, house, friends): `loadProgress` and `saveProgress`. Progress is not in the database this sprint, so it is kept in the browser. |
| `account-service.js` | Admin: `listStaffAccounts`, `createAccount` for Admin and Instructor accounts, and `setAccountActive` to switch one off or on. |
| `course-service.js` | Major, Course, Chapter and Concept: `getCurriculum` (everything at once), list, add, edit and delete for courses, chapters and concepts, `editMajor` (the six majors are the realms, so they are only renamed), `addPrerequisite` and `confirmConceptMap`. The game world and the portal both read this one curriculum. |
| `material-service.js` | CourseMaterial: `uploadMaterial` (waits for review), `addMaterial` (the Instructor's own, approved at once), `uploadCorrectedFile`, `listForReview`, `openMaterial` (two short-lived links to the PDF: one to show it, one to save it under its original name), `approveMaterial`, `rejectMaterial(comment)`, `deleteMaterial` and the Admin's notices. |
| `browser-store.js` | Small helpers for the few things that stay in the browser: game progress, the voice chat switch and the last character. `clearStored()` wipes them for `?reset`. |
| `report-service.js`, `monitoring-service.js` | Reports from players and the Admin's AI usage limit. Not Sprint 1 requirements, so they still use the mock data. |

The answers use the class diagram's names: `userId`, `displayName`, `characterType`, `language`, `majorId`, `courseId`, `chapterId`, `conceptId`, `materialId`, `fileUrl`, `status`, `comment`. The ids of majors, courses, chapters and concepts are their short codes (`se`, `ds201`, `c1`), the same ones the game world uses. A refused request answers `{ errors: { field: message } }`, and the screen writes each message under its field.

**The mock switch.** Every service function starts with `if (USE_MOCK) return mock.sameFunction(...)`. The mock versions are in `src/services/mock/` and answer with the same shapes, so no screen knows which one it is talking to.

### `src/services/mock/` (the backup for demos)

| File | What it does |
|---|---|
| `auth-service.js`, `player-service.js`, `progress-service.js`, `account-service.js`, `course-service.js`, `material-service.js` | The same functions as the real services, working on data kept in the browser. |
| `mock-database.js` | The pretend database: tables kept in `localStorage`, `saveTables()` and `resetDatabase()` for `?reset`. |
| `mock-seed.js`, `mock-seed-curriculum.js` | The sample data the pretend database starts with: the demo accounts, Sam's progress, the material files, the reports and the sample curriculum. |
| `validation.js`, `records.js` | The field checks and the User and PlayerLearner shapes for the mock services. The real checks are made by the backend. |
| `pdf-check.js` | The check on an uploaded file for the mock services: a PDF, not empty, 50 MB at most. The backend makes the same check in `app/pdf_check.py`. |

### `src/data/` (the content)

| File | What it holds |
|---|---|
| `curriculum.js` | The curriculum as the game uses it: majors, courses, chapters and concepts. `loadCurriculum()` fills it from `courseService` after each log-in, so a course the Admin adds shows up as a new city. Courses or chapters that have nothing to play yet are left out. |
| `content.js` | The mock learning content: question items, hints, badges and library material. `loadContent()` loads the curriculum and makes generic question items for every course that has none of its own. |
| `generic-items.js` | Extra question items used by courses that do not have their own yet. |
| `realms.js` | The six realms: name, animal, motto and colour palette. It also sets the realm colours on the page as CSS variables. |

### `src/engine/` (the 3D machinery)

These files know nothing about courses or missions. They only draw and move things.

| File | What it does |
|---|---|
| `renderer.js` | Sets up three.js, the render loop and the screen effects. Shows one scene at a time. |
| `input.js` | Keyboard, mouse and touch input, and the on-screen joystick. |
| `physics.js` | Walking, jumping and bumping into things, using the Rapier physics library. |
| `quality.js` | Picks a low or high graphics level for the device. |
| `gltfjson.js` | Loads our 3D models. They are stored as `.gltf.json` files and turned back into models in memory. |
| `kit.js` | Loads the village and nature kits, builds houses from kit pieces and scatters trees and props. |
| `nature.js` | Terrain, sky, water, grass, palms and rocks. |
| `noise.js` | Random numbers and smooth noise, used to shape land and place things. |
| `particles.js` | Small floating lights and sparks. |
| `atmosphere.js` | Light shafts. |

### `src/art/` (things you see in the world)

| File | What it makes |
|---|---|
| `human.js` | Characters. It joins a head, an outfit and hair, and plays the animations. It also lists the skin tones, hair styles and hair colours the profile editor offers. |
| `uniform.js` | The academy uniform: collar, tie, cape and realm badge. |
| `cloth.js` | Makes capes hang and swing. |
| `companion.js` | The six realm animals that follow the player. |
| `npc.js` | Villagers and the confusion monsters. |
| `guides.js` | The two guides: the Tutor Guide and the Hint Guide. Holds their names, picks their parts and makes them gesture while they talk. |
| `tutor-outfit.js` | The Tutor Guide's robe, sleeves, six-colour stole and crystal staff. |
| `prefect-outfit.js` | The Hint Guide's capelet, badge and lantern, in the realm's colours. |
| `outfit-parts.js` | Pieces both guide outfits share: the shoulder capelet and the helpers that keep a skirt, lantern or staff upright. |
| `portrait.js` | Renders a guide's head and shoulders from the 3D model onto a canvas for the name plate. |
| `shimmer.js` | The crystal shimmer a guide arrives and leaves in. |
| `crystal.js` | Knowledge crystals, the boss gate and quest markers. |
| `buildings.js` | Shared materials and a few buildings made in code. |
| `blender-props.js` | Loads the furniture we modelled in Blender (the library props and the house wardrobe) and gives each part its material, with cloth, glass and lamp shades in the realm's colours. |
| `props.js` | Small objects made in code, used by the biomes. |

### `src/scenes/` (the places)

Each scene file has one `create...` function that builds the place and returns it.

| File | The place |
|---|---|
| `studio.js` | The glade behind the title screen and the character setup screen. |
| `worldmap.js` | The College map: six floating islands, one per realm. |
| `realm-map.js` | One realm close up. Each course is an area you can click. |
| `topics.js` | The landmarks that stand for courses on a realm map. |
| `district.js` | A district you walk around: land, village, villagers, crystals and the boss gate. |
| `realm-world.js` | What makes each realm's districts look different, and loads the six landmark models. |
| `biomes.js` | The light, fog, ground and plants for each realm. |
| `library.js` | Inside the course library: the player walks around, the camera follows, and E opens a bookshelf, the study desk, the lectern or the door. |
| `library-room.js` | Builds the library room: walls, floor, windows and where every bookshelf, table and lamp stands. |
| `room-walk.js` | Walking inside a room without the physics engine: stay inside the walls, get pushed out of furniture, find the nearest thing to use. |
| `house.js` | The player's house: the room, trophies and furniture. The player walks around in it and presses E at the wardrobe to edit their profile. |
| `house-profile.js` | The profile corner of the house: the wardrobe with its mirror, where the player stands while editing, the close-up camera view and the realm crystal that floats beside them. |
| `escape.js` | The escape room for co-op and versus play. |
| `guide-visit.js` | Brings a guide to the player in a 3D scene: where they stand, the shimmer, and the camera view of the two. Used by the district, the library and the escape room. |

### `src/ui/` (what is drawn on top)

| File | What it does |
|---|---|
| `dom.js` | Small helpers: make an element, open a window, show a short message (laid out right to left when it is Arabic), draw icons. |
| `auth-screen.js` | The account panel on the title screen: a start view, log in, create an account (with the required consent box, NFR11), and the three steps of resetting a forgotten password. Each form has labels and shows its errors under the fields. Every view after the start has a Back button (and Esc) that returns to the view the player came from. |
| `setup-screen.js` | The first-login setup: male or female character, display name, hint language and realm. It saves through `playerService.chooseCharacter()`. |
| `settings-panel.js` | The Settings window: hint language, voice chat with non-friends, credits, Edit profile and Log out. It opens from the HUD and from both maps. |
| `screens.js` | Full screens: the College map, the realm map and the course introduction. Both maps have a Settings button. |
| `hud.js` | The bar you see while walking in a district: level, quests and buttons. |
| `panels.js` | The windows: mission hub, knowledge map, exam planner, friends, leaderboards, house and escape room. |
| `profile-editor.js` | The profile editor shown in the house: a panel on each side of the character (name, hint language, major and account info on the left, body, skin and hair on the right), the summary card under the crystal, and Save and Cancel. |
| `major-change.js` | A change of major from the profile editor: asks the player first, then saves it with `playerService.changeMajor()`. |
| `library-panels.js` | The two windows inside the library: a chapter bookshelf (that chapter's material, missions and concepts) and the study desk (the player's own notes, personal missions and the exam planner). |
| `missions.js` | The mission window: shows questions, calls the guides for hints and explanations, then shows the results. Also the placement test. |
| `realm-ui.js` | Draws realm emblems, badges and realm cards. |
| `guide-plate.js` | A guide's portrait in a rounded frame with their name and role under it, and the small round portrait used on notes inside panels. |
| `guide-dialogue.js` | The dialogue box the guides talk in: portrait, typewriter text, pages, choices and the keyboard keys. |
| `guide-pages.js` | Splits the written hints and explanations into pages for the dialogue box. |
| `guide-diagrams.js` | Three small SVG diagrams (stack, queue, growth curves) the Tutor Guide can show. |
| `ui.css`, `ui-real.css`, `realms.css` | The styles. `ui-real.css` is the main theme and `realms.css` adds each realm's colours. |
| `surfaces.css` | The shared shapes: one rounded panel, one card, one pill button, one field, one window header (icon, title, close button) and the spacing scale. Every screen uses these rules. |
| `guides.css` | The styles for the guides: name plates, dialogue box and notes. |
| `library.css` | The fade for walking through a door and the rows on a chapter bookshelf. |
| `profile-editor.css` | The layout of the profile editor: two side panels on a wide screen, one scrolling sheet under the character on a small one. |
| `auth-screen.css` | The layout of the title screen: the game's name beside the account panel, and one column on a phone. |

### `src/portal/`

The Admin and Instructor pages. They look like a normal website. Every page loads its data from the services each time it is drawn, so it always shows what is saved.

| File | What it does |
|---|---|
| `portal.js` | The frame: the side menu with its number badges, the page area, the "saved" message above a page and Sign out. Each page is an `async` function that gets `{ user, refresh }`, loads its data and draws itself. If the Admin switches page while one is still loading, only the newest one is shown. |
| `curriculum-tree.js` | Turns the four lists from `courseService.getCurriculum()` into one tree (major, course, chapter, concept) and finds nodes in it. The majors come in the game's realm order, chapters in their saved order, and each node's id starts with its kind (`major:se`, `course:ds201`) so a major and a course with the same code never mix. |
| `portal-ui.js` | Pieces every page uses: page header, status chip, a form field with its error line, the busy button and the confirm dialog. |
| `curriculum-page.js` | Admin: the curriculum tree on the left and the chosen entry on the right, where it can be renamed, deleted or given a new child. Majors can only be renamed. Picking an entry redraws the page from the data already loaded; each save calls the matching `courseService` function and loads the page again. A delete first says what goes with it. |
| `concept-map.js` | Admin: a chapter's concept map (boxes and prerequisite arrows), the form that links two concepts, and the item bank. |
| `material-upload.js` | The upload form (course, chapter, use, PDF file) that the two material pages share. The backend checks the file and the form shows its answer. |
| `material-page.js` | Admin: upload material for review, see every file's status, read the reason for a rejection and answer it with a corrected file. A file name opens the preview panel. Every file has a Delete button. |
| `review-page.js` | Instructor: the files waiting for review and the ones reviewed lately. Each one opens in the preview panel. |
| `add-material-page.js` | Instructor: add their own material, which is saved as approved. A file name opens the preview panel, and each file can be deleted. |
| `material-delete.js` | The Delete button for a file: who may use it (an Admin on any file, an Instructor on their own), the confirm dialog with the file name and status, and the call to `materialService.deleteMaterial`. The list pages and the preview panel use it. |
| `material-preview.js` | The preview panel that opens over the portal: the PDF in the browser's own viewer, its details (course, chapter, use, uploaded by and when, status) and a Download button that saves it under its original name. For a waiting file the Instructor approves or rejects it here (the comment box opens in the panel). For a rejected file the Admin sees the reason and uploads a corrected file. Whoever may delete the file sees a Delete button. Closes with ✕, Esc or a click outside. |
| `staff-page.js` | Admin: create Admin and Instructor accounts and switch an account off or on. |
| `staff-profile-page.js` | Admin and Instructor: change their own name and password. |
| `reports-page.js`, `monitoring-page.js` | Admin: reported items and players, and the system health numbers. |
| `portal.css` | The portal's styles. Every rule starts with `.portal`, so nothing leaks into the game. |

### `backend/` (the server)

A FastAPI server. Run it from the `backend/` folder with `uv run uvicorn app.main:app --reload`. Its settings come from `backend/.env`.

| File | What it does |
|---|---|
| `app/main.py` | Creates the app, allows requests from the game's address (CORS) and adds the routers. |
| `app/config.py` | Reads the settings from `backend/.env`. |
| `app/database.py` | The database connection and `get_db`, which gives each request its own session. |
| `app/models.py` | The SQLAlchemy models. They map exactly to the tables in `database/schema.sql`. |
| `app/schemas.py` | What each request body must look like. |
| `app/records.py` | How a User, PlayerLearner, Course, CourseMaterial and so on look in an answer. The password is never in it. |
| `app/validation.py` | The field checks: email, password, language and character type. |
| `app/errors.py` | `Refused`, the error every route raises. It becomes `{ errors: { field: message } }`. |
| `app/security.py` | Hashes and checks passwords with bcrypt, and makes and reads the login tokens (JWT). |
| `app/auth.py` | Finds the logged-in user from the token and checks the role: `current_player`, `current_admin`, `current_instructor`, `current_staff`. |
| `app/password_reset.py` | Makes a reset link that works once and for 30 minutes. Only a hash of the token is stored. |
| `app/mailer.py` | Sends the reset email by SMTP (Gmail: port 587 with STARTTLS). If SMTP is not set, it prints the link in the server log. A failed send is logged and answered with a friendly error, never a crash. |
| `app/reset_email.py` | Writes the reset email: a plain-text and a simple HTML version in the game's colours, with one "Reset password" button. English always, and Arabic too when the player plays in Arabic. |
| `app/storage.py` | The only file that talks to file storage (boto3, S3): save a PDF, make a short-lived link that shows or saves the file under its original name, delete a file. |
| `app/pdf_check.py` | Checks an upload is a real PDF under 50 MB. |
| `app/curriculum.py` | Helpers for the curriculum routes: find a major, course, chapter or concept by its code and make new codes. |
| `app/materials.py` | Helpers for the material routes: save an upload (stored as `course/material id/file name.pdf`, so a PDF viewer shows a readable title), list material, notify the Admins (names in a notice are wrapped in Unicode isolate marks so an Arabic name keeps its order), delete files, and `delete_material`, which removes one file from storage and the database. A corrected file takes the older rejected files it replaced with it, since they are hidden behind it. |
| `app/routers/accounts.py` | User: register (refused without consent, NFR11), log in, log out, forgot and reset password, get and update the profile (FR1.1 to FR1.5). |
| `app/routers/player.py` | PlayerLearner: the first-login setup, the language switch (FR2.1, FR2.2) and a change of major. |
| `app/routers/admin.py` | Admin: staff accounts (FR15.10), upload material and corrected files (FR15.2) and the notices from the Instructors. |
| `app/routers/admin_courses.py` | Admin: rename majors; add, edit and delete courses, chapters and concepts; prerequisites and the concept map (FR15.1). |
| `app/routers/instructor.py` | Instructor: list material waiting for review, approve, reject with a comment, and add their own material (FR15.4 to FR15.7). |
| `app/routers/course_content.py` | For every logged-in user: the whole curriculum in one answer. For both staff roles: the list of material, the short-lived links to one PDF (FR15.4) and deleting a file (an Admin any file, an Instructor only their own). |
| `seed.py`, `seed_curriculum.py` | Add the starting data: the first Admin from `.env` and the sample courses, chapters and concepts. Data only, safe to run twice. |
| `tests/` | The pytest tests (`uv run pytest --cov=app` adds the coverage). `test_boundaries.py` checks the password length limits and the 50 MB PDF limit. `conftest.py` gives them a temporary SQLite database and a pretend file storage, so they never touch the real ones. |

Every staff route checks the role first. The backend never creates, drops or alters a table: if it needs a new column, `database/schema.sql` is changed by the team and run in Supabase, then the model is updated to match.

### `src/dev/`

`lineup.js` and `clip-test.js` are developer pages for checking characters. They only open with `?lineup` in the address.

### `src/assets/realms/`

The realm emblems, small marks and pillar icons as SVG files.

## The main flow: from login to playing a mission

### 1. The page opens

1. `index.html` loads `src/main.js`.
2. `main.js` waits for the fonts, then calls `boot()` in `app.js`.
3. `boot()` creates the 3D engine and the input handler, then asks `authService.currentUser()` who is logged in. The service sends the saved login token to the backend, which answers with the user.
4. If nobody is logged in, it shows the last player's character (`St.loadTitleCharacter()`) and calls `title()`.

### 2. Login

1. `title()` builds the glade scene with `createStudio()`, with the last player's saved look, and shows the account panel with `openAuthScreen()` from `ui/auth-screen.js`. It opens on a start view with Log in and Create account.
2. The player types an email and password. The panel calls `authService.login()`, which posts them to `/accounts/login`. The backend checks the password hash and answers with the user and a login token, and `api-client.js` keeps the token for the next requests. A wrong password shows an error and offers the password reset. Creating an account calls `authService.register()` with the consent box; without it the backend refuses. A new account is logged in straight away.
3. A forgotten password: `authService.requestPasswordReset()` makes the backend email a link to the game with `?reset-token=...` in the address. When the page opens with that link, `boot()` takes the token with `authService.takeResetToken()` and the account panel opens on "Choose a new password".
4. `routeAfterLogin()` in `app.js` decides where to go:
   - an admin or instructor goes to the portal,
   - for a player it first runs `St.loadPlayer()` (the player and their progress, from `playerService` and `progressService`) and `loadContent()` (the curriculum, from `courseService`),
   - a new player then goes to `setup()`, with an "Account created" message,
   - a returning player goes straight back to their district.

### 3. Setup (first time only)

1. `setup()` shows the same glade with the setup form from `openSetupScreen()` in `ui/setup-screen.js`.
2. The player picks a character, a name, a language and a realm (their major).
3. The choices are saved with `playerService.chooseCharacter()`, and the game opens the College map.

### 4. The College map and the realm map

1. `worldMap()` builds the six islands with `createWorldMap()`.
2. Clicking an island calls `realmMap()`, which builds that realm's own map with `createRealmMap()`.
3. `realmMap()` asks the state about each course: is it locked, open or in progress, and how much is mastered.
4. Clicking a course calls `openCourse()`.

### 5. Opening a course

1. If the course is not in the player's major, it can only be viewed.
2. On the first visit, the Tutor Guide introduces the course with `Screens.courseIntro()`. The player chooses a short placement test (`Missions.placement()`) or starts from the first chapter.
3. Then `district()` opens the chapter.

### 6. The district

1. `district()` asks the state for the mastery of each concept in the chapter and for the recommended missions (`recommend()` in `state.js`).
2. `createDistrict()` builds the place: land, houses, villagers, one crystal per concept and the boss gate.
3. The `Hud` is drawn on top with the player's level and quests.
4. The player walks with WASD. When they are near something, the scene tells `app.js` through a hook:
   - near a crystal: show its information,
   - near a villager with a quest: show the quest,
   - near the boss gate: offer the boss challenge.

### 7. The course library

Every district has a library building with a stone porch and a door.

1. Walking into the door, pressing E in front of it or pressing the library button on the HUD calls `enterLibrary()` in `app.js`.
2. The screen dips to black for a moment (`throughDoor()`). Behind it, `createLibrary()` builds the room and the engine switches to it. The district is not thrown away: it is kept in `G.outside` and only paused.
3. Inside, the player walks with the same keys. `room-walk.js` keeps them inside the walls and out of the furniture.
4. Pressing E near something calls a hook in `app.js`:
   - a chapter bookshelf opens `chapterShelf()`: that chapter's course material, its waiting missions and its concepts,
   - the study desk opens `studyDesk()`: the player's uploaded notes, personal missions and the exam planner,
   - the lectern calls the Tutor Guide (`Panels.tutor()`): he offers to explain the player's weakest concepts, in the guide dialogue box. He does not stand outside any more; outside he only appears when a mission calls him,
   - the door calls `leaveLibrary()`. Walking into the door does the same.
5. `leaveLibrary()` fades again, puts the district back and stands the player just outside the door.
6. Missions are always played outside. Starting one from a bookshelf leaves the library first.

The library uses the same data and logic as the old library window (`COURSE_SHELF`, uploads, `recommend()`). Only the place changed.

### 8. Playing a mission

1. The player accepts a quest. `startMission()` in `app.js` stops movement, hides the HUD and calls `Missions.run()`.
2. `Missions.run()` picks the questions for that concept and shows them one at a time.
3. For each answer, `diagnose()` in `state.js` works out what kind of mistake it was, if any.
4. The player can ask for help. Both buttons call `openGuideDialogue()` in `guide-dialogue.js`:
   - **Hint** brings the Hint Guide. She gives one hint level at a time (three levels). The hints already given stay listed in the help column.
   - **Full explanation** brings the Tutor Guide. He explains step by step, one page per step, and shows the mission's code first if it has any.
   - In a 3D scene the dialogue also calls the scene's `summonGuide()`, so the guide appears next to the player (`guide-visit.js`) and leaves when the box is closed.
   - The words come from `content.js`; `guide-pages.js` only splits them into pages. Hint levels and their effect on the score are counted in `missions.js` exactly as before.
5. After the last question, `finishMission()` in `state.js` turns the answers into mastery changes and XP, and saves.
6. The results screen shows what changed.

### 9. Back in the world

1. `afterMission()` in `app.js` turns movement back on.
2. It updates the crystals so their light matches the new mastery.
3. If every concept in the chapter is at 70% or more, the boss gate opens.
4. It asks `recommend()` again, so the villagers offer the next best missions.
5. Passing the boss unlocks the next district.

### 10. Editing the profile in the house

1. The Profile button on the HUD and "Edit profile" in Settings both call `editProfile()` in `app.js`. It opens the house if the player is not there yet. Inside the house, pressing E at the wardrobe does the same thing.
2. `openProfileEditor()` in `profile-editor.js` asks the house to start editing. `house-profile.js` stands the player in front of the mirror, the camera moves to a close-up and the realm crystal appears beside them.
3. The editor keeps a draft copy of the profile. Every change to body type, skin or hair builds a new look with `profileDesign()` in `human.js` and the house swaps the character straight away. The card under the crystal shows the name, realm, level and mastery from the same draft.
4. **Save** sends the draft to `authService.updateProfile()`. The answer goes into the state with `St.usePlayer()`, so the new name and look are used in every scene (the house, the district, the library, the escape room and the title screen). **Cancel** or Esc puts the old look back.
5. Picking another major asks first (`major-change.js`) and is saved straight away with `playerService.changeMajor()`. The editor then applies the new realm's theme, and the house swaps the companion and the crystal's colours with `setRealm()`.
6. The email and level are shown but cannot be changed here.

## How the "agents" work

The report describes several AI agents. In this prototype they are simple rules in `state.js`:

| Agent in the report | Where it is | What it really does |
|---|---|---|
| Adaptation agent | `recommend()` | Picks one main mission and two side missions. It prefers concepts that are fading or weak. |
| Assessment agent | `diagnose()` and `finishMission()` | Labels each mistake and changes mastery and XP. |
| Tutor and hint guides | `src/ui/missions.js` and `src/ui/guide-dialogue.js`, with text from `content.js` | Two characters show hints and explanations written in advance. |
| Exam planner | `planFor()` | Makes a study plan from the exam date and weak concepts. |

## Good to know

- Realm colours are never written into a component. They come from the `--realm-*` CSS variables set by `src/data/realms.js`.
- 3D models are stored as `.gltf.json` so the game works on hosts with strict security rules.
- Accounts, the curriculum and course material are saved in the database by the backend. Game progress is still saved in the browser. Adding `?reset` to the address clears what the browser saved, and in mock mode puts the sample data back.
- If the backend is not running, the game shows a message that the server cannot be reached. Start it, or use mock mode (`VITE_USE_MOCK=true` in `.env.local`).
- Logging out from the HUD, either map or the portal goes through `logout()` in `app.js`, which calls `authService.logout()` and returns to the title screen.
- The guides' portraits are not image files. `portrait.js` renders them from the 3D characters when the game runs. `?lineup=guides` shows both guides, and `?lineup=guides-realms` shows the Hint Guide in all six realms.
- The guide dialogue follows the system's reduced-motion setting: no typewriter and no shimmer.
- In the browser console, `GX.title()`, `GX.setup()`, `GX.worldMap()` and `GX.district('ds201','c1')` jump straight to a mode. `GX.enterLibrary()` and `GX.leaveLibrary()` go through the library door from a district. `GX.house()` opens the house and `GX.editProfile()` opens it with the profile editor. This is handy for demos.

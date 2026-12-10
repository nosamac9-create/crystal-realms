# Code walkthrough

This explains how Crystal Realms is put together, in simple words, so every teammate can explain it. It has two parts: what each folder is for, and what happens from logging in to finishing a mission.

Keep this file up to date when files are added, moved or renamed.

## The big idea

The game has four layers.

1. **Services** (`src/services/`) are the only code that reads or saves data: accounts, the player's choices and progress, the curriculum and the course material. Every service function is `async` and answers with the same data the real server will send. Today they keep the data in the browser (`localStorage`). There is no server yet.
2. **State** (`src/state.js`) is the game's copy of the logged-in player while they play: character, mastery of each concept, XP and unlocked districts. It loads and saves through the services.
3. **Scenes** are the 3D places: the title glade, the College map, a realm map, a district, the course library, the house and the escape room. Only one scene is shown at a time.
4. **UI** is the HTML drawn on top of the 3D view (login form, HUD, panels, the mission window), plus the Admin and Instructor portal.

One file, `src/app.js`, sits in the middle. It decides which scene and which UI are on screen and switches between them.

## Folder by folder

### Top level

| File or folder | What it is for |
|---|---|
| `index.html` | The page. It has a canvas for 3D, a layer for labels and a layer for the UI. |
| `src/` | All the game code. |
| `public/assets/` | Models and textures the game loads while it runs. |
| `tools/` | Python scripts that build the assets. They are not part of the game. |
| `design/` | Blender files and reference boards. Not part of the game. |
| `docs/` | This file, the asset audit and the licence list. |
| `package.json`, `vite.config.js` | Project setup. Vite runs the dev server and makes the build. |

### `src/` (start here)

| File | What it does |
|---|---|
| `main.js` | The first file that runs. It loads the fonts and styles, then calls `boot()`. It also handles the `?reset` and `?lineup` address options. |
| `app.js` | The game controller. It creates the 3D engine and has one function per mode: `title`, `setup`, `worldMap`, `realmMap`, `district`, `house`, `escapeRoom`, `portal`. After a log-in, `routeAfterLogin()` loads the player and the curriculum and picks the first screen. It also starts missions and updates the world after one ends. |
| `state.js` | The logged-in player's game data and the simulated agents: mastery of each concept, which mission to recommend next, and how a finished mission changes mastery and XP. `loadPlayer()` fills it from the services after a log-in, `save()` sends the progress back, and `usePlayer()` takes in a player that a service has just answered with. |

### `src/services/` (the data, ready for the backend)

Each file is one area of the class diagram. Screens import a service as a whole, for example `import * as authService from '../services/auth-service.js'`, and call `await authService.login(values)`.

| File | What it does |
|---|---|
| `auth-service.js` | User: `register`, `login`, `logout`, `currentUser`, the three password reset steps (`requestPasswordReset`, `checkResetLink`, `resetPassword`), `updateProfile` and `changePassword`. |
| `player-service.js` | PlayerLearner: `getPlayer`, `chooseCharacter` (the first-login setup), `switchLanguage`, the voice chat setting, and the last character shown on the title screen. |
| `progress-service.js` | The player's game progress (mastery, XP, level, districts, house, friends): `loadProgress` and `saveProgress`. |
| `account-service.js` | Admin: `listStaffAccounts`, `createAccount` for Admin and Instructor accounts, `setAccountActive` to switch one off or on, and the account log. |
| `course-service.js` | Major, Course, Chapter and Concept: `getCurriculum` (everything at once), list, add, edit and delete for each level, `addPrerequisite` and `confirmConceptMap`. The game world and the portal both read this one curriculum. |
| `material-service.js` | CourseMaterial: `uploadMaterial` (waits for review), `addMaterial` (the Instructor's own, approved at once), `uploadCorrectedFile`, `listForReview`, `approveMaterial`, `rejectMaterial(comment)` and the Admin's notices. It also checks that a file is a readable PDF. |
| `report-service.js`, `monitoring-service.js` | Reports from players and the Admin's AI usage limit. Not Sprint 1 requirements, but here so no screen reads data itself. |
| `validation.js` | The field checks the server makes: email, password, and the helpers that build `{ errors }`. |
| `records.js` | How a User and a PlayerLearner look when a service hands them back. The password is never in it. |
| `mock-database.js` | The pretend database: tables kept in `localStorage`, `saveTables()` and `resetDatabase()` for `?reset`. Only the services use it. |
| `mock-seed.js`, `mock-seed-curriculum.js` | The sample data the pretend database starts with: the demo accounts, Sam's progress, the material files, the reports and the sample curriculum. |

The answers use the class diagram's names: `userId`, `displayName`, `characterType`, `language`, `majorId`, `courseId`, `chapterId`, `conceptId`, `materialId`, `fileUrl`, `status`, `comment`. A refused request answers `{ errors: { field: message } }`, and the screen writes each message under its field.

**How the backend plugs in.** Only the inside of each service function changes. For example, `login` will become a `fetch` to the server's log-in address that returns the same `{ user }` or `{ errors }`. No screen, page or game file changes, because none of them touch the data directly. When every service calls the server, `mock-database.js` and the two seed files are deleted.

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
| `dom.js` | Small helpers: make an element, open a window, show a short message, draw icons. |
| `auth-screen.js` | The account panel on the title screen: log in, create an account, and the three steps of resetting a forgotten password. Each form has labels and shows its errors under the fields. |
| `setup-screen.js` | The first-login setup: male or female character, display name, hint language and realm. It saves through `playerService.chooseCharacter()`. |
| `settings-panel.js` | The Settings window: hint language, voice chat with non-friends, credits, Edit profile and Log out. It opens from the HUD and from both maps. |
| `screens.js` | Full screens: the College map, the realm map and the course introduction. Both maps have a Settings button. |
| `hud.js` | The bar you see while walking in a district: level, quests and buttons. |
| `panels.js` | The windows: mission hub, knowledge map, exam planner, friends, leaderboards, house and escape room. |
| `profile-editor.js` | The profile editor shown in the house: a panel on each side of the character (name, hint language and account info on the left, body, skin and hair on the right), the summary card under the crystal, and Save and Cancel. |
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
| `portal.js` | The frame: the side menu with its number badges, the page area, the "saved" message above a page and Sign out. Each page is an `async` function that gets `{ user, refresh }`, loads its data and draws itself. |
| `curriculum-tree.js` | Turns the four lists from `courseService.getCurriculum()` into one tree (major, course, chapter, concept) and finds nodes in it. |
| `portal-ui.js` | Pieces every page uses: page header, status chip, a form field with its error line, the busy button and the confirm dialog. |
| `curriculum-page.js` | Admin: the curriculum tree on the left and the chosen entry on the right, where it can be renamed, deleted or given a new child. Each action calls the matching `courseService` function. |
| `concept-map.js` | Admin: a chapter's concept map (boxes and prerequisite arrows), the form that links two concepts, and the item bank. |
| `material-upload.js` | The upload form (course, chapter, use, PDF file) that the two material pages share. `materialService` checks the file and the form shows its answer. |
| `material-page.js` | Admin: upload material for review, see every file's status, read the reason for a rejection and answer it with a corrected file. |
| `review-page.js` | Instructor: the list of material waiting for review, a preview, and Approve or Reject with a required comment. |
| `add-material-page.js` | Instructor: add their own material, which is saved as approved. |
| `staff-page.js` | Admin: create Admin and Instructor accounts and switch an account off or on. |
| `staff-profile-page.js` | Admin and Instructor: change their own name and password. |
| `reports-page.js`, `monitoring-page.js` | Admin: reported items and players, and the system health numbers. |
| `portal.css` | The portal's styles. Every rule starts with `.portal`, so nothing leaks into the game. |

### `src/dev/`

`lineup.js` and `clip-test.js` are developer pages for checking characters. They only open with `?lineup` in the address.

### `src/assets/realms/`

The realm emblems, small marks and pillar icons as SVG files.

## The main flow: from login to playing a mission

### 1. The page opens

1. `index.html` loads `src/main.js`.
2. `main.js` waits for the fonts, then calls `boot()` in `app.js`.
3. `boot()` creates the 3D engine and the input handler, then asks `authService.currentUser()` who is logged in.
4. If nobody is logged in, it shows the last player's character (`St.loadTitleCharacter()`) and calls `title()`.

### 2. Login

1. `title()` builds the glade scene with `createStudio()` and shows the account panel with `openAuthScreen()` from `ui/auth-screen.js`.
2. The player types an email and password. The panel calls `authService.login()`. A wrong password shows an error and offers the password reset. Creating an account calls `authService.register()`, which logs the new player in straight away.
3. `routeAfterLogin()` in `app.js` decides where to go:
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
4. **Save** sends the draft to `authService.updateProfile()`. The answer goes into the state with `St.usePlayer()`, so the new name and look are used in every scene. **Cancel** or Esc puts the old look back.
5. The email, major and level are shown but cannot be changed here.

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
- Everything is saved in the browser by `src/services/mock-database.js`. Adding `?reset` to the address puts the sample data back.
- Logging out from the HUD, either map or the portal goes through `logout()` in `app.js`, which calls `authService.logout()` and returns to the title screen.
- The guides' portraits are not image files. `portrait.js` renders them from the 3D characters when the game runs. `?lineup=guides` shows both guides, and `?lineup=guides-realms` shows the Hint Guide in all six realms.
- The guide dialogue follows the system's reduced-motion setting: no typewriter and no shimmer.
- In the browser console, `GX.title()`, `GX.setup()`, `GX.worldMap()` and `GX.district('ds201','c1')` jump straight to a mode. `GX.enterLibrary()` and `GX.leaveLibrary()` go through the library door from a district. `GX.house()` opens the house and `GX.editProfile()` opens it with the profile editor. This is handy for demos.

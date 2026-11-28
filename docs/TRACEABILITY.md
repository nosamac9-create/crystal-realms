# Requirements traceability

Requirement IDs are those used by the G13 report and already annotated in the source (search the code for the ID to find the exact block). "Status" refers to this frontend prototype: **Implemented** (works in the browser), **Simulated** (works with mock data / rule-based stand-in, see `SIMULATED_VS_IMPLEMENTED.md`), **UI only** (screen exists, nothing persisted beyond local state).

| Requirement / use case | Where it lives | Status | How to see it |
|---|---|---|---|
| FR1, FR1.1–1.4, UC-01 Accounts: register, log in, reset password, roles | `ui/screens.js` (auth), `state.js` accounts | Simulated | Title screen → Log in / Create account / Forgot password |
| FR1.3, FR1.5, FR2.2 Profile, settings, hint language | `ui/panels.js` settings/profile | Implemented (local) | HUD → gear |
| FR2.1, FR3.2 Character, display name, major (home country) | `ui/screens.js` setup, `scenes/studio.js`, `art/human.js` | Implemented | First login → Create your explorer |
| FR3.1, 3.6, 3.7 World map: countries, cities, shared courses, view-only courses | `scenes/worldmap.js`, `ui/screens.js` mapUI | Implemented | HUD → map |
| UC-02, FR4.1–4.4 Course intro, placement with adaptive difficulty, starting mastery | `ui/screens.js` courseIntro, `ui/missions.js` placement | Simulated | Open a new course from the map |
| FR5.1–5.2, UC-03 Mission hub: one main + two side missions with reasons | `ui/panels.js` mission hub, `state.js` recommend | Simulated | District → quest tracker / villagers with "!" |
| FR5.8 Rule-based fallback for the agents | `state.js` | Implemented (it is the fallback) | — |
| FR6.8 Results screen | `ui/missions.js` results | Implemented | Finish any mission |
| FR6.10 Break reminder | `app.js`, `state.js` | Implemented | Play for the configured time |
| FR7.3–7.5 Assessment of answers, hint weighting | `state.js` finishMission / diagnose | Simulated | Results screen mastery deltas |
| FR8.1–8.3 Knowledge map (crystal constellation, prerequisites) | `ui/panels.js` knowledge | Implemented | HUD → crystal icon |
| FR9.3 Start level from learner model | `ui/missions.js` | Simulated | Mission difficulty follows mastery |
| FR10.2, 10.12 Instructor validation of items, flagged items | `portal/portal.js` | UI only | Log in as instructor/admin |
| FR10.9–10.10 NPC lines, quests as stories | `data/content.js`, `ui/panels.js` | Simulated | Talk to villagers |
| FR10.11 Report a wrong item | `ui/missions.js` | UI only | Mission → report |
| FR11.1–11.4, UC-10 Exam planner | `ui/panels.js`, `state.js` planFor | Simulated | HUD → calendar |
| FR11.5–11.9, UC-11 Course library and private shelf | `ui/panels.js` library, `portal/portal.js` | UI only | District library building / HUD → book |
| FR12.1–12.4 XP, levels, badges, house decoration | `state.js`, `scenes/house.js`, `ui/panels.js` | Implemented (local) | HUD → home |
| FR13.1–13.5, 13.8, 13.12–13.13 Friends, player cards, challenges | `ui/panels.js` | Simulated | HUD → people |
| FR13.6–13.13, UC-12/13 Escape room Co-op / Versus with chat, mute/report/block | `scenes/escape.js`, `ui/panels.js` escapeUI | Simulated (bot teammate) | Friends → challenge / escape room |
| FR14, UC-14 Opt-in mastery leaderboards | `ui/panels.js` | Simulated | HUD → trophy |
| FR15, 15.1–15.10, UC-15/16/17 Admin and Instructor portal | `portal/portal.js` | UI only | Log in as admin / instructor |
| NFR10 Consistent, simple UI | Whole UI; game-styled panels | Implemented | — |
| NFR14 AI usage and cost limits monitoring | `portal/portal.js` monitoring | UI only | Admin → Monitoring |
| NFR17 2–5 minute missions | `ui/missions.js` | Implemented | Any mission |
| Proposal contribution 1 — continuous stealth assessment | `state.js` event log + finishMission | Simulated | Every answer feeds the learner model |
| Proposal contribution 2 — dynamic learner model / knowledge tracing | `state.js` conceptState, dimming | Simulated | Crystals dim and brighten |
| Proposal contribution 3 — adaptive game experience | `state.js` recommend, missions difficulty | Simulated | Quests change with mastery |
| Proposal contribution 4 — multi-agent architecture | Agent roles mirrored as modules in `state.js` (Learner Analysis, Assessment, Adaptation) and narrative in the UI (Tutor Guide, Hint wisp, Game Management lines) | Simulated | — |
| Proposal contribution 5 — curriculum-grounded generation | Item bank and library are curriculum-shaped mock content | Not built (needs LLM + RAG backend) | — |

## Brief items for this edition

| Brief item | Where |
|---|---|
| Stylized-realism look across characters, worlds, crystals, VFX | `art/human.js`, `engine/kit.js`, `scenes/*` |
| Each major a distinct, explorable country | `engine/kit.js` THEMES + `scenes/biomes.js` REAL |
| Original playable male and female characters with animation set | `art/human.js` DESIGNS + HumanAnimator |
| Intentional NPC designs (Tutor, villagers per country, partners) | `art/human.js`, `art/npc.js` |
| Game-like UI (loading cards, framed panels, portrait character select) | `app.js` fade, `ui/ui-real.css` |
| Legal, documented assets | `docs/THIRD_PARTY.md`, Settings → Credits |
| Laptop + tablet | quality tiers, portrait layout, touch controls |

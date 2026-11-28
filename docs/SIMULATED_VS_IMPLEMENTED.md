# What is implemented vs. simulated

The brief for this edition is a **frontend-only** prototype. Everything below runs in the browser. Where the report describes a server, a database, an LLM or another player, this build substitutes a deterministic or rule-based stand-in that produces the same kind of output, so every screen and flow can be demonstrated end to end.

| Area | Implemented for real in the browser | Simulated (mock) | What a production build would replace it with |
|---|---|---|---|
| 3D game client | Rendering, physics, character control, animation, interaction, camera, worlds, VFX, UI | — | Same client |
| Accounts and roles (FR1) | Register, log in, reset flow, role routing (player / instructor / admin), per-account saves | Credentials live in `localStorage`; no hashing, no server session, no email | Auth service with hashed passwords, sessions/JWT, email verification |
| Learner model + knowledge tracing | Per-concept mastery 0–100, last-practised days, dimming after 6 days below 90%, updated after every mission from the event log | The update rule is a transparent heuristic (+6 per first-try correct, ×0.6 on retries, ×0.7/0.5/0.3 when 1/2/3 hints were used, −3 per wrong attempt), not BKT/DKT | Learner Analysis Agent running a trained knowledge-tracing model |
| Stealth assessment | Every answer is logged with correctness, attempt number, hints used and response time | Misconception diagnosis uses item-authored distractor tags plus a response-time rule (<2.5 s = slip) | Assessment Agent with calibrated item parameters |
| Adaptation Agent (mission recommendation) | One main + two side missions with a human-readable reason; dimming concepts are prioritised, skipped concepts return in another mission type | Rule-based ranking (dimming first, then weakest, penalising repeatedly skipped concepts) — this is the report's "rule-based fallback" (FR5.8) | Agent combining the learner model with curriculum graph and LLM planning |
| Mission generation | Missions are assembled from a typed item bank (duel, sequence, spot-the-bug, predict, match, dialogue) at a difficulty chosen from mastery | The item bank is hand-written mock content in `src/data/content.js`; no generation | Content Generation Agent (LLM + RAG over instructor material) with instructor review |
| Hints | Three-level hints from the Hint wisp; hint use lowers the mastery weight | Hint text is pre-written per item | Feedback Agent generating hints from the learner's error |
| Tutor Guide explanations | Course overview, concept explanations, "why this mission" | Pre-written text | LLM explanations grounded in course material |
| Placement (UC-02) | Adaptive placement: difficulty steps up after a correct answer and down after a wrong one; starting mastery set from results; later level correction after three missions | Fixed item pool | Same algorithm on a calibrated bank |
| NPC dialogue and quests | Villagers present recommended missions as story quests with short lines | Lines are templates | Game Management Agent generating narrative |
| Results, XP, levels, unlocks | Real calculation: XP per item, level curve, boss gate at 60% to unlock the next district, badges | — | Same rules server-side |
| Exam planner (FR11) | Day-by-day plan to an exam date from weakest concepts | Rule-based | Planner agent |
| Course library (FR11.5–11.9) | Course shelf and private shelf UI | Material list is mock data; uploads are not stored | Storage + instructor validation workflow |
| Friends, leaderboards (FR13–14) | Friend list, player cards, challenges, opt-in mastery leaderboards | Other players are mock profiles | Social service |
| Escape room multiplayer (FR13.6–13.13) | Co-op and Versus rooms, split clues, shared doors, chat with quick phrases, mute/report/block | The teammate is a scripted bot that answers on a timer and chats from phrases; nothing leaves the device | Real-time multiplayer (WebSocket/WebRTC) with moderation |
| Admin and Instructor portal (FR15) | Full UI: courses, concept map, item bank, material, staff, reports, monitoring, review queue | All tables are mock data; actions update local state only | Back-office API + database |
| Break reminder (FR6.10) | Real timer | — | Same |
| Language (FR2.2) | Hints/explanations language switch (English / Arabic), Arabic font support | Arabic strings exist for key UI only | Full localisation |

## Not built (outside this brief)
Backend, database, real AI/LLM calls, external APIs, real authentication, real multiplayer networking, analytics export, push notifications.

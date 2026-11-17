# Portfolio Polish Pass Implementation Plan

> **For Claude:** executed inline by the main session, one section at a time. A section is
> only closed when its screenshots at 1440x900, 1920x1080 and 390x844 pass the
> acceptance list below. If a check fails, stay on that section.

**Goal:** Take the `desk-rebuild` branch from "pretty good" to striking: full-bleed
monitors, photo screensavers, a Ctrl+` console, Real Madrid next to Manchester United,
and colour in the lower sections, while keeping the site honest and fast.

**Architecture:** Next.js 16 app router, one page. Content lives only in `lib/content.js`.
The desk is a three.js scene (`components/effects/RoomScene.jsx`) with a CSS3D layer whose
DOM screens are filled by `components/sections/DevStudio.jsx` through portals. Screens are
`components/desk/screens/*`. Page chrome is `components/effects/ClientWrapper.jsx`.

**Tech stack:** React 19, three.js + CSS3DRenderer, Lenis, CSS (no new dependencies).

**Verification tools:** Chrome DevTools MCP against the running dev server
(`http://localhost:3000`), `npx eslint <files>`, `node components/desk/choreography.check.mjs`.
No commits unless Jay asks (global rule).

---

## Feedback being addressed (Jay, 17 Nov 2026)

1. Bring back the console navbar that opens on Ctrl+`, with normal and fun commands.
2. Dead space on the right: content must use the whole screen it is given.
3. The desk can be more polished.
4. Add Real Madrid wherever it fits (alongside Manchester United).
5. Every screen gets macOS traffic lights top left.
6. In the overview, monitors show a moving reel of Jay's photos, not three live apps.
7. Lower sections have no colour: add life without going rainbow.
8. He is a full-stack web developer first, among other things.
9. Stunning, picture perfect.

---

### Task 1: Content (lib/content.js)

- `PERSON.role` leads with full-stack developer.
- Off-the-clock football item names both clubs and points at the two crests on the wall.

**Verify:** `grep -n "Real Madrid" lib/content.js`; page still 200.

### Task 2: Hero

**Files:** `components/sections/Hero.jsx` and its CSS.

- Name spans the full content width at every size, so there is no empty right half.
- Role line leads with full-stack developer; a console hint for keyboard devices.
- Background gets a second, warm glow so it is not one colour.

**Accept:** at 1440 and 1920 the name reaches within one gutter of the right edge; no overflow at 390.

### Task 3: Desk, monitors and screensavers

**Files:** `components/effects/RoomScene.jsx`, `components/sections/DevStudio.jsx`,
`components/desk/desk.css`, `components/desk/screens/shared.jsx`, `components/desk/screens/screens.css`;
new `components/desk/PhotoReel.jsx`, `components/desk/deskContext.js`.

1. Monitors become 16:9: `SCREEN_PX 1600x900`, `SCREEN_W 2.24`, `SCREEN_H 1.26`,
   bezel `2.58 x 1.50`; neck extended so the base stays on the desk.
2. Docked = full screen: small dock margins. While docked, the floating wordmark/Menu and the
   bottom switcher fade (`body.desk-docked`); the window title bar carries the switcher as tabs.
   Escape or the red light returns to the overview.
3. Shared `Frame` title bar with real traffic lights (red close and yellow minimise return to the
   overview, green zoom goes to the next monitor) via `DeskContext`; decorative without context.
4. `PhotoReel`: each idle monitor shows a slowly moving reel of Jay's photos (left: vertical
   columns, centre: crossfading Ken Burns stills with caption, right: horizontal film strip),
   crossfading to the app as the camera docks. Static under reduced motion.
5. Scene: Real Madrid crest drawn on canvas as a lit wall emblem beside the United crest; polish.
6. Screen layouts rebalanced for 1600x900 so no column has a large empty void.

**Accept:** overview shows three moving photo reels; docking shows the app edge to edge at
1440x900 and 1920x1080 with crisp text; traffic lights work; no console errors; the overflow
script reports 0 for every item.

### Task 4: Console (Ctrl + `)

**Files:** new `components/ui/Console.jsx`, `components/ui/console.css`, `lib/commands.js`;
modify `components/effects/ClientWrapper.jsx`.

- Panel drops from the top on Ctrl+` (plus a visible button for touch users), Escape closes,
  focus moves in and back, Lenis stops while open.
- Normal: help, ls, cd, open, projects, experience, skills, awards, whoami, about, contact,
  email, clear, history, exit.
- Fun: sudo, ggmu, hala madrid, scramble (real 20-move scramble), neofetch, git log (timeline
  as commits), chai/coffee, rm -rf /, vim, ping, date, echo, photo, 42, hello.
- Tab completion, history, "did you mean" for typos.

**Accept:** every command produces output; Ctrl+` toggles from anywhere; button works at 390.

### Task 5: Research colour
Three efforts with their own accent (prove purple, measure green, break orange), tinted panels,
gradient numerals, wider container.

### Task 6: Photography colour
Warm glow behind the sphere, coloured place chip, full-width container.

### Task 7: Off the clock colour
Small coloured SVG motif per item, warm backdrop, no hard-edged glow box.

### Task 8: Contact and footer colour
Gradient glow, accent focus states, console hint in the footer.

### Task 9: Final pass
Every section at 1440x900, 1920x1080, 390x844; reduced motion; console errors; lint; choreography check.

# Master redesign plan

Written 2026-11-19 after a full audit of the live site at 1440x900. Supersedes `2026-11-17-portfolio-polish.md`.

**Goal:** make the site look designed for Jay, not generated. That means one visual system, real assets instead of hand-drawn ones, and no layout defects.

## Decisions (Jay, 2026-11-19)

- **Dark theme:** B and C merged into a "lab notebook at night".
  - Graphite `#12100E`, paper ink `#EEE8DE`, signal orange `#FF6A2B`.
  - United red is used only on United things.
  - Mona Sans and Geist Mono. Geist replaces Monaspace, whose static files are about 200 KB each.
- **The devil stays exactly as it is.**
- **The desk:**
  - It is in three zones.
  - Every object on it can be clicked. A click gives one line about Jay, never a fact panel; only the devil and the cube poster keep fact panels.
  - The mug is black coffee, with a white Monster beside it.
- **Photos:** Jay's own photos are in `public/photos/me/`. The CubePalm screenshot was captured from the live site.

## How the work runs

One agent, top to bottom. There are no parallel agents. Each section goes through this loop:

1. Build the section.
2. Screenshot it at 1440x900 and 390x844, then run the defect check at the bottom of this file.
3. Critique it against the section's "Done when" list and the global checklist, and write down what is wrong.
4. Fix it, then repeat steps 2 and 3 until every box passes.
5. Commit, then move to the next section.

A section is never left while one of its checks fails.

## What is wrong across the whole site

1. **No colour system.**
   - Each section picks its own accent: green (Experience, the EEG study), violet (Projects, the mechanism study, Contact, footer), orange (About), red (United), gold (cubing).
   - On top of a near-black base with a violet glow, that is the stock "AI dark template".
2. **Everything is a rounded card with a gradient wash.**
   - Cards sit inside cards: community stats, toolkit chips, research figures.
   - The radius, border and glow are the same everywhere, whatever the content.
3. **The display face is used for sentences.**
   - Clash Display with tight negative tracking sets the United facts, the research pull quote and the About intro.
   - At sentence length it is cramped and slow to read.
4. **The hand-drawn illustrations look homemade next to the real photos.** These are the football, the paddles, the medals, the neon devil, the isometric CubePalm cube and the cube-net poster.
5. **Things repeat.**
   - "How do we know when a machine is right?" appears four times: the hero, the wall poster, the About card and the Research intro.
   - 39/39 appears three times in one card, and 504/504 twice on one screen.
   - The name is set at full width twice, in the hero and the footer.
6. **Layout defects seen today:**
   - The fixed header has no backdrop, so the logo, console button and Menu sit on top of section text while scrolling.
   - Toolkit chips spill out of their cards (Hugging Face, LLM APIs, Strapi, Redis), because the rows have a fixed height.
   - The United panel covers the quote poster ("right?" sticks out under it), and the devil stays centred behind the panel instead of moving left.
   - The desk headline "This is where the work lives." is drawn over the bat and cubes.
   - The Contact link cards truncate their own URLs ("github.com/Jay…") and sit below the fold.
   - "2nd Runner-Up" wraps badly in the trophy card.
   - The Experience stat cards have dead space above each number.
   - "SQL" uses the MySQL logo, which renders as an unreadable wordmark. Z3, cvc5, Lean, LLM APIs, BMP388, DS18B20 and GPS show two-letter badges.
   - The "Bow of the canoe" title runs into the next tile in Photography.
   - The right-hand paddle in the table tennis rally is nearly invisible.

## Direction (Jay picks one before Section 0)

All three drop violet glow on near-black. Each keeps one accent colour and lets real photos and objects carry the rest of the colour.

### A. Matchday
- **Idea:** the site reads like a match programme and a Mumbai station board. It suits a United fan who grew up with local train departure boards.
- **Palette:** pitch black `#0A0A0A`, programme paper `#EDEAE3`, United red `#DA291C` as the only accent.
- **Signature pieces:**
  - split-flap boards for the numbers (React Bits `SplitFlapText`);
  - torn ticket stubs for awards and wall facts (`TearTicket`);
  - halftone photos (`HalftoneReveal`).
- **Risk:** it can tip into a newspaper pastiche. It needs restraint.

### B. Lab notebook (recommended)
- **Idea:** the site's own question is "how do we know when a machine is right?". So the page is an instrument and a notebook: measurements, calibration ticks, readouts and contour lines from the glacial-lake work.
- **Light pages, dark desk:**
  - The page is light, which almost no generated portfolio is.
  - The desk section is the room at night, and the lights go down when you sit at it.
- **Palette:** graph paper `#E8EBE5`, ink `#16191B`, rule grey `#B9BFB8`, signal orange `#FF5A1F` (warning-buoy orange) as the only accent. The night room keeps its own dark tones.
- **Type:**
  - Mona Sans for headings and body. It is GitHub's variable typeface, with width and weight axes, and it is free.
  - Monaspace Neon only for real readouts.
  - This replaces Clash Display, which is itself a stock generated-site choice.
- **Signature pieces:**
  - numbers shown as instrument readouts with ticks, instead of stat cards;
  - contour lines (`Topography`) behind the hero and the buoy study;
  - a `Scanner` sweep that measures things as they enter.

### C. Darkroom
- **Idea:** photography-led. The colours are a warm safelight on brown-black, with film grain, contact sheets and frame numbers.
- **Palette:** `#120E0B`, `#F1E6D8`, safelight amber `#E8A33C`.
- **Signature pieces:** grain (`Noise`), contact-sheet strips, frame counters.
- **Risk:** it is still a dark site, and the closest of the three to what is there now.

**Why B is recommended:** it is the only one built from Jay's actual thesis, measuring and checking. The numbers he measured are his strongest content, and B shows them as measurements instead of marketing stats. The rest of this plan is written for B. A or C would change the tokens in Section 0, not the structure.

## Section 0: Foundation

Every later section depends on this one.

- **Tokens** in `app/globals.css`:
  - five colours, a type scale and a spacing scale;
  - three radii by role: 4px for controls, 10px for panels, 0 for readouts;
  - one shadow.
  - Delete the per-section accent variables (`--grp`, `--c`, the green/violet/orange washes).
- **Fonts:** self-host Mona Sans (variable) and Monaspace Neon through `next/font/local`. Remove Clash Display and JetBrains Mono.
- **Header:**
  - Give it a real backdrop: a solid paper bar that appears after 40px of scroll, with a hairline under it.
  - Make it the same height as the content gutter, so it never sits over text.
  - The console button and Menu keep working.
- **Kill the card kit:** sections use rules, columns and whitespace. A box is allowed only when the content really is an object (a window, a ticket, a photo print).
- **Global grain:** React Bits `Noise` at very low opacity on the light pages, so the paper doesn't look flat.
- **Fix the defect check in the dev overlay:** add the script at the end of this file to `lib/audit.js`, so I can run it on any section.
- **Done when:**
  - every colour on the page comes from a token;
  - only Mona Sans and Monaspace load;
  - the header never overlaps text at any scroll position;
  - the build passes.

## Section 1: Hero

- **Intent:** in under three seconds a visitor knows who Jay is, what he does, and the question that runs the site. The question appears here once, and nowhere else verbatim.
- **Wrong now:**
  - a purple glow and a faint dot field (generic);
  - the name and the question compete for attention;
  - the dot field barely reads.
- **Plan:**
  - The name is set in Mona Sans with React Bits `TextPressure`, so the width axis responds to the cursor. This only works because Mona Sans is variable.
  - Behind it, a slow `Topography` contour field in rule grey, with one orange contour that tracks the cursor, like a level line.
  - A small live readout line in Monaspace: "Mumbai 19.07°N 72.88°E · 01:20 IST · build passing". The build status is real, read from the Vercel deploy, or the line is dropped.
  - Two buttons, styled as controls rather than pills.
- **Done when:**
  - the question shows once;
  - no glow blobs remain;
  - the cursor response holds 60fps on the dev machine;
  - the hero is static under reduced motion;
  - nothing overflows at 390px.

## Section 2: Desk overview (the 3D room)

- **Intent:** the room should feel like Jay's actual desk at night. It is the one bold, spectacular thing on the site, so everything around it stays quiet.
- **Wrong now:**
  - the headline overlaps the objects;
  - the bat is a red disc;
  - the mirror cube and mouse are blobs;
  - the synthwave grid floor is a cliché;
  - the sticky notes float in the air;
  - the smoke particles read as dust;
  - the neon devil dominates the scene.
- **Plan:**
  - Replace the hand-built meshes with real CC0 or CC-BY glTF models from Poly Pizza or Sketchfab: a table tennis bat, a Rubik's cube, a mirror cube (or a textured one built from a real photo), a mouse, a Raspberry Pi, a mug and a plant. Load them with drei's `useGLTF` (already installed) and credit them in `README.md`.
  - Replace the grid floor with a dark wood or concrete floor and real light falloff.
  - Put the sticky notes on the monitor bezels.
  - Move the headline into a clear band above the desk, so it never crosses an object.
- **Done when:**
  - no text crosses a 3D object at 1440 or 390;
  - every desk object is recognisable without a label (checked by describing the screenshot cold);
  - the scene's JS stays within 300 KB of the current size.

## Section 3: The wall (devil, cube poster, quote) and its panel

- **Intent:** click an object to get closer, and click again to learn something. It should feel like flipping through cards, not reading a modal.
- **Wrong now:**
  - the panel covers the quote poster;
  - the camera doesn't make room for the panel;
  - the facts are set in the cramped display face;
  - the counter and dots say the same thing;
  - the devil is a hand-drawn neon outline;
  - the cube poster is a flat net.
- **Plan:**
  - **Crest:** use the real crest SVG (Wikimedia, fan use, credited), lit like a printed enamel badge, not neon.
  - **Camera:** when the panel opens, the target slides left by the panel width, so the object stays centred in the free space.
  - **United facts as match tickets:** React Bits `TearTicket`, or `CardSwap` for a stack you flick through. Each fact is printed on a ticket stub with a date (1878, 1902, 1968, 1999, 2008). The facts are set in Mona Sans body at 18px with a proper line height.
  - **Cube:** the poster becomes a real photo of Jay's collection, or a 3D cube. The panel shows facts as a `Stack` of cards, plus CubePalm with a real screenshot.
  - **Quote:** it stays a poster. Typeset properly, it is the only place the question appears inside the room.
  - **Placement:** the panel is 400px wide, vertically centred, with its edges aligned to the page grid. It never covers another wall object.
- **Done when:**
  - no wall object sits under the panel at 1440, 1280 or 390;
  - the facts are readable at arm's length;
  - Esc, the close button and scrolling all release the camera.

## Section 4: Experience monitor

- **Intent:** where Jay worked and what he measured there. Internships and leadership stay separate.
- **Wrong now:**
  - 504/504 appears twice;
  - every stat card has the same green gradient and dead space above the number;
  - the rail has big empty gaps;
  - there are kicker labels on everything.
- **Plan:**
  - The rail lists names and dates only, with no stats.
  - The detail pane shows the role, the story and the bullets.
  - The numbers become instrument readouts down the right edge: value, unit, tick marks and a one-line caption, with no card boxes.
  - The tabs are a segmented control.
- **Done when:**
  - each number appears once;
  - the content fits the monitor without inner scroll at 1440;
  - the 390 flow layout reads top to bottom.

## Section 5: Projects monitor

- **Intent:** six things Jay built, each shown as the real thing.
- **Wrong now:**
  - CubePalm is shown as a line-drawn isometric cube, with its tags floating under it;
  - the stats row is fine, but it is visually disconnected from the rest.
- **Plan:**
  - Use real screenshots or a short muted screen recording for each project, which only Jay can provide. Until then, I'll capture CubePalm from its live site myself.
  - Tags go inline under the title, as plain text separated by thin rules.
- **Done when:**
  - no project is represented by a drawing;
  - every link opens.

## Section 6: About monitor (Profile, Toolkit, Trophies)

- **Wrong now:**
  - the bento card grid;
  - the question repeated inside About;
  - dead space under the CGPA ring;
  - the toolkit overflow;
  - the wrong SQL logo and the two-letter badges;
  - six near-identical clip-art medals.
- **Profile:**
  - a portrait photo of Jay (to be provided);
  - two short paragraphs;
  - education as a single line with the CGPA as a readout;
  - "On the bench now" as a short list;
  - no question card.
- **Toolkit:**
  - a fixed table, with groups as rows and tools as wrapped inline items;
  - real logos only, from `react-icons/si` (`SiPostgresql` for SQL, the Lean logo, a Z3 wordmark from its repo);
  - tools without a real logo show the name only, with no fake badge;
  - checked by the defect script for zero overflow.
- **Trophies:**
  - Rank them: two wins first and large, the rest as a list.
  - Use React Bits `HoloCard` for the two wins only, with the event and year.
  - No medal drawings.
- **Done when:**
  - the defect script reports zero overflow in all three tabs at 1440 and 390;
  - no drawn medals or fake logos remain.

## Section 7: Research

- **Intent:** three studies, three ways of checking: measure it, prove it, break it outside.
- **Wrong now:**
  - the question repeated again;
  - the EEG trace looks like random noise;
  - 39/39 three times;
  - the heavy purple square grid;
  - the cramped pull quote;
  - 2,800px of stacked cards.
- **Plan:**
  - Use one layout for all three studies: text on the left, a real figure on the right, with no card boxes.
  - **EEG:** a figure shaped like the paper's, with real axes and labels, and F1 shown as a readout.
  - **Mechanism:** 39/39 shown once, as a tally against the 31.
  - **Buoy:** `Topography` contours of a lake, with the 63-byte packet as a byte strip.
  - The pull quote goes in body type.
  - Target height: about 1,800px.
- **Done when:**
  - each number appears once;
  - every figure has axes or labels;
  - the paper link opens.

## Section 8: Photography

- **Wrong now:** titles collide with neighbouring tiles, and the layout leans off-centre.
- **Plan:**
  - Keep `InfiniteMenu` if it still fits direction B. Otherwise use React Bits `CircularGallery` or a contact-sheet strip with frame numbers.
  - Fix the title so it never overlaps a tile.
  - Show EXIF in Monaspace.
- **Done when:** nothing overlaps at 1440, 1280 or 390, and the lightbox works with the keyboard.

## Section 9: Off the clock

- **Wrong now:**
  - the clip-art football (a disc with blobs);
  - the clip-art paddles, one of them invisible;
  - stat cards inside a card;
  - an empty gap in the prints card.
- **Plan:**
  - **Cubing:** React Bits `Cubes` (a grid of 3D cubes that tilt toward the cursor), plus the real collection photo and the scramble button.
  - **Football:** a real glTF football through `ModelViewer` or r3f, plus the real crest. No drawn ball.
  - **Table tennis:** a real photo of Jay playing, or a glTF bat. No animated clip art.
  - **Community:** the numbers as one readout row, with no nested cards. `PulseHeart` only if it earns its place.
  - **Prints:** real photo prints sized to fill their space.
- **Done when:** no drawn objects remain, nothing is nested, and nothing is empty.

## Section 10: Contact

- **Wrong now:**
  - the URLs truncate;
  - the link cards fall below the fold;
  - the purple glow is back.
- **Plan:**
  - The email is the hero of the section, with its copy button.
  - The form sits beside it, aligned to the same baseline.
  - The links are a plain row with their full text.
  - The local clock line moves here from the hero, if the hero doesn't use it.
- **Done when:** everything fits in one viewport at 1440, nothing truncates, and a real form send has been tested once, with Jay's go-ahead.

## Section 11: Footer

- **Wrong now:** a second full-width name with a cursor spotlight, the stock "giant footer name" move.
- **Plan:**
  - A short footer: navigation, social links, the console button, back to top, and the copyright line.
  - One playful detail: React Bits `FallingText` on the copyright line, or nothing.
- **Done when:** it is under 240px tall at 1440 and nothing repeats the hero.

## Section 12: Whole-site pass

- Test at 390x844, 768x1024 and 1280x800.
- Test reduced motion and keyboard-only use.
- Run Lighthouse on the production build.
- Delete the unused legacy files and the `/screens` test page, which needs Jay's go-ahead.
- Final full-page screenshots.

## Assets

**I can fetch these myself (free licences, credited in `README.md`):**
- glTF models: football, table tennis bat, Rubik's cube, mouse, Raspberry Pi, mug and plant, from Poly Pizza (CC0) or Sketchfab (CC-BY, downloads need a login).
- The Manchester United crest SVG, from Wikimedia (used as a fan, credited).
- Real tech logos, through `react-icons/si`, Simple Icons and project repos.
- Fonts: Mona Sans and Monaspace (OFL, from GitHub).

**Only Jay can give these:**
- a portrait photo;
- a photo of the cube collection;
- a table tennis or football photo;
- CubePalm screenshots or a 20-second screen recording;
- a WCA ID, if he competes;
- a CV PDF, if a download is wanted.

## Global checklist (every section, every iteration)

- **Alignment:** content edges sit on the page gutter, with no stray offsets.
- **Overflow:** the defect check reports zero.
- **Display type:** headings only, two lines at most. Sentences use the body face.
- **Colour:** every colour comes from tokens. One accent, used for one meaning.
- **Structure:** no card inside a card. No number appears twice on the page.
- **Contrast:** at least 4.5:1 for body text and 3:1 for large text.
- **Accessibility:** a visible keyboard focus on everything interactive, and touch targets of at least 44px.
- **Motion:** reduced motion gives a static but complete layout.
- **Small screens:** at 390px there is no horizontal scroll and no text under 14px.

## Defect check

Run it in the page with DevTools `evaluate_script`.

```js
() => {
  const out = [];
  for (const el of document.querySelectorAll('main *, footer *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
    const parent = el.parentElement;
    const p = parent?.getBoundingClientRect();
    if (p && getComputedStyle(parent).overflow === 'visible' && el.children.length === 0 &&
        (r.right > p.right + 1 || r.bottom > p.bottom + 1))
      out.push(['escapes parent', String(el.className || el.tagName), el.textContent.trim().slice(0, 30)]);
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === 'ellipsis')
      out.push(['truncated', String(el.className), el.textContent.trim().slice(0, 30)]);
    if (r.right > innerWidth + 1) out.push(['off screen', String(el.className || el.tagName)]);
  }
  return out.slice(0, 40);
}
```

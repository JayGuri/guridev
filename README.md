# guridev

The source of my portfolio: one page, built around a 3D desk. The three monitors
on it are real HTML screens (experience, projects, about), placed in the scene
with three.js's CSS3DRenderer, so their text stays sharp and selectable. Everything
else on the desk and the wall can be clicked. Each project also has a page of
its own at `/work/<id>`, with a share image drawn for it; `/work` lists them.

Ctrl + K (Cmd + K on a Mac) opens the console on any page. It runs commands
(`help` lists them) and searches the site: a line that is not a command is a
search. Desk links keep their place: `/?screen=about#desk`, `/?project=cubepalm#desk`.

## Stack

- Next.js 16 (App Router), React 19 with the React Compiler
- three.js for the desk and the hero; Lenis for scroll; GSAP only inside the
  glacial-lake story (`components/hero/buoy-kit.js`)
- react-hook-form and EmailJS for the contact form
- Mona Sans for type, Geist Mono for the console and the monitors' file tabs

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run check      # lint, then the console, clock and desk-scroll self-checks
npm run build      # then, against the built site:
npm run test:e2e   # every page in a browser: no console errors, axe in both themes, screenshots
npm run lighthouse # Lighthouse on /, /work and a write-up
npm run blur       # after changing a write-up photograph: its blurred stand-in
npm run posters    # after changing the 3D desk: its stills for phones and first paint
```

The site follows the device's light or dark setting until a visitor picks one
(the switch in the menu, or `theme light` in the console). The colours are
`light-dark()` pairs in `app/globals.css`; the desk, the console and the `?`
shortcut sheet stay dark in both.

The browser tests need Chromium once: `npx playwright install chromium`.

On Windows, PowerShell may refuse `npm` ("running scripts is disabled"). Either
run `npm.cmd run dev`, or allow local scripts once:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Deploying

A push to `main` goes live at https://guridev.vercel.app; a pull request gets
its own preview address. Node 24 is what CI and Vercel use (`engines` in
`package.json`); older ones only warn locally, but Lighthouse needs 22.19.

GitHub Actions (`.github/workflows/check.yml`) checks every push and pull request:

- `check`: lint, the self-checks, and known holes in the dependencies.
- `site`: the built site in a browser, with axe in both themes.
- `lighthouse`: accessibility, best practices and SEO must score 100, and the
  JavaScript each page loads has a budget (`lighthouserc.json`). Performance
  below 90 is only a warning: the 3D scenes cost it on phones.
- `looks`: a branch is compared with the screenshots of `main` in
  `tests/__screenshots__` (Linux ones, made in CI). On `main` they are renewed,
  and Vercel skips that commit (`vercel.json`). A branch meant to change the
  look fails this one; merge it anyway.

Vercel does not wait for these unless told to: in the project's settings, under
Deployment Checks, add `check` and `site`.

Dependabot opens updates once a month, and a monthly job opens an issue if a
link on the site has broken.

On Vercel, page views (Web Analytics) and Core Web Vitals (Speed Insights) are
on for production. Custom events, with no personal data: `console` (the command
word), `project` (picked on the desk), `section` (reached on the home page),
`scroll` (depth on other pages) and `contact` (sent, or why it failed).

The contact form sends through EmailJS. Without these keys a send fails and the
form offers a link that opens the message, already written, in your mail client:

```text
NEXT_PUBLIC_EMAILJS_PUBLIC_KEY
NEXT_PUBLIC_EMAILJS_SERVICE_ID
NEXT_PUBLIC_EMAILJS_TEMPLATE_ID
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME   # optional, for full-size photographs
```

## Where things are

- `lib/content.js`: every fact on the site. Nothing is written into components.
- `components/effects/RoomScene.jsx`: the desk, its objects and the camera.
- `components/hero/`: the hero's live Mumbai. `engine.js` runs it; `mumbai.js`
  is the Sea Link, the city, the boats and the satellite; `lake.js` is the
  glacial lake the mountain opens; `sky.js` and `sea.js` are shared by both.
  The weather and tide come from `app/api/mumbai/route.js`, fetched at most
  every 15 minutes. For screenshots: `?at=21:30&date=2026-06-01&weather=storm`
  (clear, cloudy, rain, storm, fog), `&tier=low`, and `&story=lake&beat=2`.
- `components/sections/`: the hero, the desk section, research, societies,
  photography and contact. The photo sphere and strip are in
  `DarkroomGallery.jsx`, loaded when needed.
- `components/desk/screens/`: the three monitor screens. On phones and with
  reduced motion they render as a normal page instead of in 3D.
- `app/work/[id]/`: the write-up pages and their share images (fonts for those
  in `assets/fonts/`). GitHub's last-push date comes from `lib/github.js`.
- `lib/commands.js`: every console command. `lib/commands.check.mjs` checks them.
  The console's panel (`components/ui/ConsolePanel.jsx`) loads on first use.
- `components/ui/dust.js`: the dots a photograph breaks into, as the globe turns
  (`InfiniteMenu.jsx`) and as one opens (`Lightbox.jsx`).
- `scripts/photos.mjs`: builds the photography manifest, and
  `scripts/photo-depth.py` the depth behind the dots. See `PHOTOS.md`.

## Credits

- 3D models on the desk from [Poly Haven](https://polyhaven.com) (CC0): Camera 01,
  Desk Lamp Arm 01, Potted Plant 04. Optimised with gltf-transform (WebP textures,
  meshopt) into `public/models/`.
- Photographs on the room's side walls, from Wikimedia Commons under
  [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cropped and
  re-encoded into `public/photos/wall/`:
  [Cristiano Ronaldo](https://commons.wikimedia.org/wiki/File:C_Ronaldo.jpg) by Gordon Flood;
  [Sergio Ramos with the Undécima](https://commons.wikimedia.org/wiki/File:Sergio_Ramos_desde_el_balc%C3%B3n_de_la_Presidencia_de_la_Comunidad_de_Madrid_con_la_%C3%9Andecima_Copa_de_Europa.jpg)
  by Cristina Cifuentes. Each poster's tag in the room carries the same credit.
- Weather and tide by [Open-Meteo.com](https://open-meteo.com/) (data under
  CC BY 4.0, credited in the footer). The sun and moon from
  [SunCalc](https://github.com/mourner/suncalc) (BSD 2-Clause).
- From [React Bits](https://reactbits.dev): StaggeredMenu, InfiniteMenu,
  SplitFlapText, and the hero name after TextPressure.
- The photographs' depth from [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf)
  (Apache 2.0), run once on my computer. The idea of photographs as dust from
  [Gather](https://gather.be-of-dao.com) by DAO; the code here is its own.
- Typefaces: Mona Sans (GitHub) and Geist Mono (Vercel), both under the SIL Open
  Font License.

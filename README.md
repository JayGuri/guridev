# guridev

The source of my portfolio: one page, built around a 3D desk. The three monitors
on it are real HTML screens (experience, projects, about), placed in the scene
with three.js's CSS3DRenderer, so their text stays sharp and selectable. Everything
else on the desk and the wall can be clicked. Each project also has a page of
its own at `/work/<id>`, with a share image drawn for it; `/work` lists them.

## Stack

- Next.js 16 (App Router), React 19 with the React Compiler
- three.js for the desk; Lenis and GSAP for scroll
- react-hook-form, zod and EmailJS for the contact form
- Mona Sans for type, Geist Mono for the console and the monitors' file tabs

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
npm run check      # lint, then the console, clock and desk-scroll self-checks
```

On Windows, PowerShell may refuse `npm` ("running scripts is disabled"). Either
run `npm.cmd run dev`, or allow local scripts once:
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

GitHub Actions runs `npm run check` on every push to main (`.github/workflows/check.yml`).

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
- `components/sections/`: the hero, the desk section, research, photography,
  off the clock and contact.
- `components/desk/screens/`: the three monitor screens. On phones and with
  reduced motion they render as a normal page instead of in 3D.
- `app/work/[id]/`: the write-up pages and their share images (fonts for those
  in `assets/fonts/`). GitHub's last-push date comes from `lib/github.js`.
- `lib/commands.js`: every console command. `lib/commands.check.mjs` checks them.
- `scripts/photos.mjs`: builds the photography manifest. See `PHOTOS.md`.

## Credits

- 3D models on the desk from [Poly Haven](https://polyhaven.com) (CC0): Camera 01,
  Desk Lamp Arm 01, Potted Plant 04. Optimised with gltf-transform (WebP textures,
  meshopt) into `public/models/`.
- From [React Bits](https://reactbits.dev): StaggeredMenu, InfiniteMenu,
  SplitFlapText, and the hero name after TextPressure.
- Typefaces: Mona Sans (GitHub) and Geist Mono (Vercel), both under the SIL Open
  Font License.

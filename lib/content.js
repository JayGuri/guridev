// Single source of truth for every word on the site.
// Facts come from Jay's resume and statement of purpose (Nov 2026). Do not
// invent numbers here: if a figure is not in those documents or a project
// README, it does not belong in this file.
//
// Dependency-free on purpose, so the 3D scene, the monitor screens and the
// plain-flow fallback can all import it.

export const PERSON = {
  name: 'Jay Guri',
  fullName: 'Jay Manish Guri',
  location: 'Mumbai, India',
  role: 'Full-stack developer, final-year computer science student and research intern at IIT Bombay',
  // The question from the SOP that the whole site hangs on.
  question: 'How do we know when a machine is right?',
  intro:
    'I build full-stack software and machine-learning systems, and I spend a large share of the time checking that they actually work.',
  email: 'jaymanishguri@gmail.com',
  links: {
    github: 'https://github.com/JayGuri',
    linkedin: 'https://www.linkedin.com/in/jay-guri-223b16289',
    cubepalm: 'https://cubepalm.vercel.app',
  },
};

// The three monitors, left to right.
export const SCREEN_ORDER = ['experience', 'projects', 'about'];

export const SCREENS = {
  experience: {
    id: 'experience',
    title: 'Experience',
    file: 'experience.log',
    blurb: 'Where I have worked, and what I ran.',
  },
  projects: {
    id: 'projects',
    title: 'Projects',
    file: 'projects/',
    blurb: 'Six things I built, with the numbers I measured.',
  },
  about: {
    id: 'about',
    title: 'About',
    file: 'about.md',
    blurb: 'Education, tools and trophies.',
  },
};

// ─── Left monitor ────────────────────────────────────────────────────────────
// Two tabs on the monitor: internships, and the societies I led. Entries stay in
// one list (scroll steps through them in order); `group` says which tab owns each.
export const EXPERIENCE_GROUPS = [
  { id: 'work', label: 'Internships' },
  { id: 'lead', label: 'Leadership' },
];

export const EXPERIENCE = [
  {
    id: 'iitb',
    group: 'work',
    kind: 'Research',
    org: 'IIT Bombay',
    unit: 'GeoComputational Systems and IoT Research Group, CSRE, under Dr. Surya S. Durbha',
    role: 'Research Intern',
    period: 'Jan 2026 to present',
    place: 'Mumbai',
    summary:
      'I lead a three-intern team building a LoRa buoy that warns of glacial lake outburst floods on remote Himalayan lakes.',
    points: [
      'Showed that one hectopascal of air pressure reads as about 8 m of altitude, enough for ordinary weather to swamp any real rise in the lake. We replaced barometric altitude with DS18B20 temperature probes at depth.',
      'Wrote much of the ESP32-S3 firmware. Pressure, GPS and temperature-at-depth go out as a 63-byte LoRa packet every 15 seconds, with a watchdog that restarts a frozen board.',
      'Secured the link with AES-256-GCM, restart-safe replay protection, approved nodes and an encrypted acknowledgement.',
      'Built the MQTT, Kafka and Flink pipeline behind the live dashboards and offline alerts with a teammate.',
    ],
    stats: [
      { value: '504 / 504', label: 'single-bit tampering attempts rejected' },
      { value: '63 bytes', label: 'per packet, every 15 s' },
      { value: '0.06 °C', label: 'probe resolution at 12-bit' },
    ],
    status: 'The link is field-tested. Powai Lake trials come next, ahead of a glacial lake deployment.',
    stack: ['ESP32-S3', 'LoRa', 'AES-256-GCM', 'MQTT', 'Kafka', 'Flink'],
  },
  {
    id: 'realatte',
    group: 'work',
    kind: 'Industry',
    org: 'Realatte Ventures',
    unit: 'Digital and technology company for real estate developers',
    role: 'Full Stack Web Developer Intern',
    period: 'Jun 2025 to Sep 2025',
    place: 'Mumbai',
    summary:
      'I was the youngest on the team, and shipped sites and landing pages for nine-plus real estate clients across India.',
    points: [
      'Built the Synclature site (an infosec and risk advisory firm) on Next.js with a Strapi headless CMS, learning Strapi on the live project, so admins could edit pages without code.',
      'Built the image-heavy Advith Consulting site with Framer Motion and GSAP, and restructured asset loading so it came up visibly faster.',
      'Added SEO and payment gateways, and refactored an in-house tool.',
    ],
    stats: [
      { value: '9+', label: 'client sites shipped' },
      { value: '1 week', label: 'early on the Synclature delivery' },
    ],
    stack: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Strapi', 'GSAP'],
  },
  {
    id: 's4ds',
    group: 'lead',
    kind: 'Society',
    org: 'DJS S4DS',
    unit: 'Society for Data Science, DJ Sanghvi College of Engineering',
    role: 'Chairperson',
    period: 'Aug 2025 to Aug 2026',
    place: 'Mumbai',
    summary:
      'Fourth-ever Chairperson of a 170-member chapter that I took over with no funding. We finished the year as the national Chapter of the Year.',
    points: [
      'Rebuilt the budget from scratch and brought in ScaleUp as title sponsor, plus six industry partners offering internships and placements.',
      'Ran DataHack 4.0, a two-day offline hackathon on ML, agentic AI, GenAI and explainable AI. XAI as a track was a first for the college.',
      'Ran XTract 4.0, a treasure-hunt-style data science competition, and built its live tracker to follow each team’s submissions, help the ones who were stuck and spot irregular activity.',
      'When a sponsor pulled out days before DataHack, the budget already allowed for it.',
    ],
    stats: [
      { value: '1,600+', label: 'DataHack 4.0 registrations' },
      { value: '₹1,50,000', label: 'DataHack prize pool, a record' },
      { value: '530+', label: 'XTract 4.0 registrations' },
    ],
    status: 'Best S4DS Chapter of the Year, ICDMAI 2026.',
    stack: ['Budgeting', 'Sponsorship', 'Event ops', '50-person core'],
    photo: { src: '/photos/me/s4ds-event.jpg', alt: 'Jay at a DJS S4DS event, in front of the society’s logo' },
  },
  {
    id: 'munsoc',
    group: 'lead',
    kind: 'Society',
    org: 'DJS MUNSOC',
    unit: 'Model United Nations society, DJ Sanghvi College of Engineering',
    role: 'Vice President',
    period: 'Feb 2025 to Jan 2026',
    place: 'Mumbai',
    summary:
      'Led a 60-person team and a 15-person core through two conferences. This is where I learned to get work done through other people.',
    points: [
      'DJS Youth Summit 2.0: 100+ delegates and a ₹25,000 prize pool.',
      'DJMUN 2.0: 130+ delegates and a ₹44,000 prize pool, the biggest MUN the college has hosted.',
      'Ran the budget and the cross-department work, and set up delegate exchanges that carried into later editions.',
    ],
    stats: [
      { value: '60', label: 'people on the team' },
      { value: '130+', label: 'delegates at DJMUN 2.0' },
    ],
    stack: ['Team leadership', 'Budgeting', 'Logistics'],
    photo: { src: '/photos/people/munsoc-podium.webp', alt: 'Jay smiling at a podium with a microphone, wearing a DJS MUNSOC lanyard' },
  },
];

// ─── Centre monitor ──────────────────────────────────────────────────────────
export const PROJECTS = [
  {
    id: 'cubepalm',
    shot: { src: '/photos/projects/cubepalm.jpeg', alt: 'CubePalm’s landing page: “Solve the cube with your hands”, with a 3x3 and a Mirror Cube' },
    name: 'CubePalm',
    tagline: 'A Rubik’s Cube you solve by raising fingers at a webcam.',
    period: 'Sep 2026 to present',
    kind: 'Personal project',
    body:
      'A Rubik’s Cube and a Mirror Cube that run in the browser. Hold up a few fingers and a layer turns, from a nine-sign finger alphabet. Hand tracking, solving and drawing all happen on your device, so there is no server and the camera feed never leaves it. I wrote the two-phase Kociemba solver from scratch, and measured how fast it finds a route and how often signs are misread.',
    stats: [
      { value: '~29 ms', label: 'for the solver to find a route' },
      { value: '20.9% → 0.5%', label: 'misread resting hands, with the opt-in dead zone' },
      { value: '75.4% → 89.9%', label: 'correct sign reads after a units fix' },
    ],
    stack: ['TypeScript', 'React', 'Three.js', 'MediaPipe', 'Web Workers'],
    links: [
      { label: 'Try it live', href: 'https://cubepalm.vercel.app' },
      { label: 'Source', href: 'https://github.com/JayGuri/cubepalm' },
    ],
  },
  {
    id: 'mechanism',
    name: 'Solver-Certified Mechanism Design',
    tagline: 'A language model proposes mechanisms and formal solvers check them, so the model never grades its own work.',
    period: 'Jun 2026 to present',
    kind: 'Research, lead author',
    body:
      'Every federated-learning client has interests of its own. In this project an LLM proposes incentive mechanisms and nine fail-closed solver tracks on Z3, SymPy and Lean 4 decide whether each one is incentive compatible and individually rational. It turned out that a plain model recognises impossible requests, yet a loop chasing certificates will certify an easier problem instead. I built a gate that refuses them.',
    stats: [
      { value: '39 / 39', label: 'literature problems certified, against 31 without solver-guided repair' },
      { value: '4', label: 'false certificates our own fuzzer caught in our verifier' },
      { value: '1,386', label: 'tests in the suite' },
    ],
    stack: ['Python', 'Z3', 'cvc5', 'SymPy', 'Lean 4', 'LLM APIs'],
    links: [],
    note: 'Paper in preparation with a faculty mentor. Includes FLMechBench, 112 test cases from published papers. With the gate, 0 of 9 impossible requests were certified, against 9 of 9 without it.',
  },
  {
    id: 'hunger',
    name: 'Hunger Blindness Detection',
    tagline: 'Detecting hunger in neurodivergent children who cannot recognise it themselves.',
    period: '2024 to 2026',
    kind: 'Research, published',
    body:
      'I worked on this for two years. With no labels to learn from, I designed a teacher-student pipeline for our low-cost EEG and EMG device: an Adaptive Random Forest learns from the live stream while ADWIN flags drift. Because the problem was medical I learned it firsthand, from electrode placement at a physiotherapy clinic to a paediatric neurologist’s advice. Three participants is a small sample, and it taught me to claim only what the data supports.',
    stats: [
      { value: '62.4%', label: 'macro F1, against 54.3% for a supervised baseline' },
      { value: '3', label: 'participants' },
      { value: 'Q2', label: 'Scopus-indexed journal' },
    ],
    stack: ['Python', 'Adaptive Random Forest', 'ADWIN', 'Arduino', 'BioAmp EEG/EMG'],
    links: [{ label: 'Read the paper', href: 'https://jidmis.org/index.php/jidmis/article/view/5750' }],
    note: 'Journal of Intelligent Decision Making and Information Science, Vol. 3, No. 18s (2026), pp. 644 to 661. 2nd Runner-Up at DJS Sanshodhan.',
  },
  {
    id: 'arfl',
    name: 'Asynchronous Robust Federated Learning',
    tagline: 'Federated training that does not wait for slow clients or trust malicious ones.',
    period: 'Feb 2026',
    kind: 'Hackathon, Runner-Up at DevHacks 2026',
    body:
      'Built in 24 hours. Clients push updates whenever they finish and the server aggregates from a buffer, weighting stale updates down. A two-layer defence pairs an L2-norm gatekeeper with SABD trust scoring of every client, and zero-sum masking means the server never sees an individual client’s raw update. I also built the React dashboard that streams live metrics.',
    stats: [
      { value: '24 h', label: 'from idea to demo' },
      { value: 'Runner-Up', label: 'with internship offers from the judges' },
    ],
    stack: ['Python', 'PyTorch', 'FastAPI', 'MongoDB', 'Server-Sent Events', 'React'],
    links: [{ label: 'Source', href: 'https://github.com/JayGuri/DevHacks' }],
  },
  {
    id: 'ambrosia',
    name: 'AMBROSIA',
    tagline: 'Flood mapping from Sentinel-1 radar, on a 3D globe.',
    period: 'HackX',
    kind: 'Hackathon, top 10 at HackX',
    body:
      'Pick any region on Earth and the platform runs Sentinel-1 radar change detection through Google Earth Engine to return flood extent and risk. An LSTM forecasts flash-flood risk, and a road-network engine works out which hospitals and schools stay reachable. Our network failed on demo day, so we presented a recorded demo and still made the top 10.',
    stats: [
      { value: 'Top 10', label: 'at HackX' },
    ],
    stack: ['React', 'CesiumJS', 'FastAPI', 'Google Earth Engine', 'PyTorch LSTM', 'OSMnx'],
    links: [{ label: 'Source', href: 'https://github.com/JayGuri/LastStrawHackX' }],
  },
  {
    id: 'aegis',
    name: 'Project Aegis',
    tagline: 'A fact-checker for text, images, video and audio.',
    period: 'Nov 2025',
    kind: 'Hackathon, Mumbai Hacks',
    body:
      'A verification pipeline that combines Google Custom Search, reverse-image search and a Gemini model to weigh evidence from several sources and reach a verdict. Live misinformation alerts stream over WebSockets from MongoDB change streams, and a Chrome extension shows verdict badges while you browse. I worked on the FastAPI backend, the Razorpay subscriptions and the React client.',
    stats: [
      { value: '4', label: 'media types checked' },
    ],
    stack: ['FastAPI', 'React', 'MongoDB', 'Gemini', 'WebSockets', 'Razorpay'],
    links: [{ label: 'Source', href: 'https://github.com/ayushptl1810/ProjectAegis' }],
  },
];

// ─── Right monitor ───────────────────────────────────────────────────────────
export const ABOUT = [
  {
    id: 'profile',
    title: 'Profile',
    heading: 'Most of what I know came from picking an idea, reading all I could find and working out how to build it.',
    paragraphs: [
      'An engineer I look up to told me to read the papers that shaped the field, even the ones beyond me. That is how I got to “Attention Is All You Need”, Turing and AlphaGo, and to the question I still work on.',
      'Next: a Master’s, then systems where a model makes predictions millions of people act on. One day, my own company, starting in healthcare and logistics.',
    ],
    // What is on the bench right now.
    now: [
      { what: 'A flood-warning buoy for glacial lakes', where: 'IIT Bombay' },
      { what: 'CubePalm, a cube you solve with your fingers', where: 'cubepalm.vercel.app' },
      { what: 'A paper on solver-certified mechanism design', where: 'Lead author' },
    ],
    education: [
      {
        school: 'Dwarkadas J. Sanghvi College of Engineering',
        detail: 'B.Tech, Computer Science and Engineering (Data Science)',
        meta: 'Expected 2027',
        cgpa: 9.51,
      },
    ],
    facts: [
      'Topped Operations Research and Applied Game Theory',
      'Honours in quantitative finance',
    ],
  },
  {
    id: 'toolkit',
    title: 'Toolkit',
    heading: 'What I build with.',
    groups: [
      { name: 'Languages', items: ['Python', 'TypeScript', 'JavaScript', 'C', 'C++', 'Java', 'SQL'] },
      { name: 'AI and data', items: ['PyTorch', 'TensorFlow', 'scikit-learn', 'Pandas', 'NumPy', 'OpenCV', 'Hugging Face', 'LLM APIs'] },
      { name: 'Web and backend', items: ['React', 'Next.js', 'Three.js', 'Tailwind CSS', 'Node.js', 'FastAPI', 'WebSockets', 'Strapi'] },
      { name: 'Data and infra', items: ['Kafka', 'Flink', 'Docker', 'GitHub Actions', 'MongoDB', 'PostgreSQL', 'MySQL', 'Redis'] },
      { name: 'Hardware', items: ['ESP32-S3', 'Arduino', 'LoRa', 'BMP388', 'DS18B20', 'GPS'] },
      { name: 'Formal methods', items: ['Z3', 'cvc5', 'SymPy', 'Lean 4'] },
    ],
  },
  {
    id: 'trophies',
    title: 'Trophies',
    heading: 'Awards and placings.',
    awards: [
      { place: 'Winner', event: 'Impact Metrics', detail: 'Data analytics hackathon at IIT BHU, Jan 2025' },
      { place: 'Winner', event: 'CoCode Jam', detail: 'A full-stack build against the clock' },
      { place: 'Runner-Up', event: 'DevHacks 2026', detail: '24-hour hackathon by CSI ACE, Atharva College' },
      { place: 'Top 10', event: 'HackX', detail: 'Presented a recorded demo after the network failed' },
      { place: '2nd Runner-Up', event: 'DJS Sanshodhan', detail: 'Inter-college research paper competition, Mar 2026' },
      { place: 'Chapter of the Year', event: 'S4DS, ICDMAI 2026', detail: 'National award, as Chairperson' },
    ],
  },
];

// ─── Off the clock (its own section further down the page) ───────────────────
export const OFFCLOCK = {
  title: 'Off the clock',
  heading: 'The rest of me.',
  items: [
    { id: 'cubing', title: 'Speed cubing', text: 'A collection of over 50 different kinds of cubes. Two of them sit on the desk further up this page.' },
    { id: 'photo', title: 'Photography', text: 'Self-taught. My photographs have filled yearly calendars for family, patients and friends for about five years.' },
    { id: 'sport', title: 'Sport', text: 'District-level football, state-level swimming, and college table tennis champion every year.' },
    { id: 'football', title: 'Football', figure: 'GGMU', text: 'Manchester United and Real Madrid, and both take my weekends. The United devil hangs on the wall behind the desk.' },
    { id: 'community', title: 'Community', text: 'Ten years with the Lions Club of Bombay Uptown: an anti-tobacco seminar for about 600 eleventh graders a year, dental check-up camps I started in 2016, and blood donation twice a year since I turned 18.' },
  ],
};

// ─── The wall behind the desk: things you can click ─────────────────────────
// Facts here are fixed history, not standings, so they do not go stale.
export const WALL = {
  united: {
    title: 'Manchester United',
    kicker: 'On the wall because it is my club.',
    facts: [
      'Founded in 1878 as Newton Heath LYR, a works team for railway staff. It became Manchester United in 1902.',
      'Old Trafford opened in 1910. Bobby Charlton named it the Theatre of Dreams.',
      'Eight players died in the Munich air disaster of 1958. Ten years later, Matt Busby’s rebuilt side became the first English club to win the European Cup.',
      '1999: the Premier League, the FA Cup and the Champions League in one season. The final against Bayern was turned around with two goals in stoppage time.',
      'Sir Alex Ferguson managed the club for more than 26 years and won 13 Premier League titles.',
      'Best, Law and Charlton, the United Trinity, all won the Ballon d’Or. Their statue stands outside Old Trafford.',
      'Cristiano Ronaldo won his first Ballon d’Or as a United player, in 2008.',
      'The 2008 Champions League final in Moscow was won on penalties against Chelsea.',
    ],
  },
  cube: {
    title: 'Cubes, and CubePalm',
    kicker: 'Over 50 kinds on my shelf, and one I built.',
    // No tickets here: the polaroid is the collection, the panel says what it is.
    facts: [],
    note: 'The polaroid is the collection, six towers high, on the same Old Trafford mat that is under my keyboard. Two of them are on this desk: the stack and the Mirror Cube.',
    project: {
      name: 'CubePalm',
      line: 'A Rubik’s Cube and a Mirror Cube you turn by raising fingers at a webcam.',
      bits: [
        'Nine finger signs make the whole move alphabet.',
        'I wrote the two-phase Kociemba solver from scratch. It finds a route in about 29 ms.',
        'Hand tracking, solving and drawing all run on your device. The camera feed never leaves it.',
        'An opt-in dead zone cut misread resting hands from 20.9% to 0.5%.',
      ],
      href: 'https://cubepalm.vercel.app',
    },
  },
  quote: {
    title: 'The question',
    kicker: 'How do we know when a machine is right?',
    facts: [],
  },
};

// ─── Things on the desk: hover names them, a click tells you one thing ───────
// `line` is the one thing. Objects without a line only react (steam, rustle).
// action.kind: 'scroll' to a section, 'link' out, 'scramble' a cube.
export const DESK = {
  cubes: {
    name: 'The cube stack',
    line: 'Over 50 kinds of cubes at home, stacked in towers like this one. The whole collection is on the wall behind.',
    action: { kind: 'scramble', label: 'Give me a scramble' },
  },
  mirror: {
    name: 'Mirror cube',
    line: 'CubePalm solves this one too. You turn it by raising fingers at a webcam.',
    action: { kind: 'link', label: 'Try CubePalm', href: 'https://cubepalm.vercel.app' },
  },
  bat: {
    name: 'Table tennis bat',
    line: 'College table tennis champion, every year. Before that: district-level football and state-level swimming.',
  },
  pi: {
    name: 'Dev board',
    line: 'The hardware side. The buoy runs on an ESP32-S3 and sends a 63-byte LoRa packet every 15 seconds.',
    action: { kind: 'scroll', label: 'Read about the buoy', href: '#research' },
  },
  camera: {
    name: 'Sony a6400',
    line: 'My photographs have filled yearly calendars for family, patients and friends for about five years.',
    credit: { text: '3D scan: “Sony a6400” by eyesCloud3D, CC BY 4.0', href: 'https://sketchfab.com/3d-models/sony-a6400-ff62285ddaff4557bf34d7595eb6f225' },
    action: { kind: 'scroll', label: 'See the photographs', href: '#photography' },
  },
  books: {
    name: 'The shelf',
    line: 'The papers that got me here: “Attention Is All You Need”, Turing and AlphaGo.',
  },
  // One sticky note per monitor, each a thing on the bench right now.
  'note-buoy': {
    name: 'Buoy, glacial lakes',
    line: 'A LoRa buoy that warns of glacial lake outburst floods on remote Himalayan lakes. I lead a three-intern team on it at IIT Bombay.',
    action: { kind: 'scroll', label: 'Read about the buoy', href: '#research' },
  },
  'note-cubepalm': {
    name: 'CubePalm, hand signs',
    line: 'Nine finger signs make the whole move alphabet. Raise them at a webcam and the cube turns.',
    action: { kind: 'link', label: 'Try CubePalm', href: 'https://cubepalm.vercel.app' },
  },
  'note-paper': {
    name: 'Mechanism design, paper',
    line: 'A paper on solver-certified mechanism design, as lead author. An LLM proposes incentive mechanisms; Z3, SymPy and Lean 4 decide which ones hold.',
  },
  mat: {
    name: 'Desk mat',
    line: 'Old Trafford, 53.4631° N 2.2913° W. The same mat is under my real keyboard.',
  },
  pin: {
    name: 'Lions Club pin',
    line: 'Ten years with the Lions Club of Bombay Uptown. Dental camps since 2016, blood donation twice a year.',
  },
  fuel: {
    name: 'Fuel',
    line: 'Black coffee or a white Monster. Nothing else. Twenty hours with a team of three takes a wall of them.',
    photo: { src: '/photos/me/monster-wall.jpg', alt: 'Jay with his head bowed over folded hands beside a wall of Monster cans stacked by his laptop', w: 1200, h: 1600 },
  },
  keyboard: { name: 'Keyboard. Click to open the console' },
  lamp: { name: 'Lamp. Click to switch it' },
  plant: { name: 'Plant' },
  mouse: { name: 'Mouse' },
  scarf: { name: 'Glory Glory Man United' },
};

// Site navigation. `href` values are section ids on the single page.
export const NAV = [
  { label: 'Home', href: '#hero' },
  { label: 'The desk', href: '#desk' },
  { label: 'Research', href: '#research' },
  { label: 'Societies', href: '#people' },
  { label: 'Photography', href: '#photography' },
  { label: 'Off the clock', href: '#me' },
  { label: 'Contact', href: '#contact' },
];

export const SOCIALS = [
  { label: 'GitHub', link: PERSON.links.github },
  { label: 'LinkedIn', link: PERSON.links.linkedin },
  { label: 'CubePalm', link: PERSON.links.cubepalm },
];

// ─── Societies and hackathons (between Research and Photography) ─────────────
// Captions say only what the photo shows plus figures already on this page.
// Rows are laid out as given; `ar` is width / height.
export const PEOPLE = {
  title: 'Societies and hackathons',
  lede: 'I chaired DJS S4DS, a 170-member chapter that finished the year as the national Chapter of the Year, and was Vice President of DJS MUNSOC. In between, hackathons. Most of what I know about getting work done through other people comes from these rooms.',
  rows: [
    [
      { src: '/photos/people/datahack-team.webp', ar: 4 / 3, alt: 'About fifty students grinning in front of the DataHack 4.0 banner', title: 'DataHack 4.0, the S4DS team', caption: 'Two days, offline, with explainable AI as a track for the first time at the college. 1,600+ registrations and a record ₹1,50,000 prize pool.' },
      { src: '/photos/people/dataverse-wall.webp', ar: 3 / 2, alt: 'A hand-painted Spider-Man on a wall of comic pages under the banner Into the Data-verse', title: 'Into the Data-verse', caption: 'DataHack 4.0’s theme, painted by the team onto a wall of comic pages.' },
      { src: '/photos/people/datahack-core.webp', ar: 3 / 2, alt: 'Jay in a Spider-Man shirt and DataHack lanyard, with the core team waving from the sofas behind him', title: 'DataHack 4.0, the core team', caption: 'The room the hackathon was run from. A sponsor pulled out days before; the budget had already allowed for it.' },
    ],
    [
      { src: '/photos/people/munsoc-podium.webp', ar: 3 / 2, alt: 'Jay smiling at a podium with a microphone, wearing a DJS MUNSOC lanyard', title: 'DJS MUNSOC, Vice President', caption: 'DJMUN 2.0: 130+ delegates and a ₹44,000 prize pool, the biggest MUN the college has hosted.' },
      { src: '/photos/people/devhacks.webp', ar: 16 / 9, alt: 'Jay and his teammates holding a DevHacks prize cheque at Atharva University, with the organisers', title: 'DevHacks 2026, Team Random Deforest', caption: '24 hours at Atharva University, AI/ML track: federated training that does not wait for slow clients or trust malicious ones.' },
      { src: '/photos/people/aavishkar.webp', ar: 3 / 4, alt: 'Jay and three teammates posing in a yellow Aavishkar 2025–26 photo frame', title: 'Aavishkar 2025–26', caption: 'The University of Mumbai’s research convention.' },
    ],
    [
      { src: '/photos/people/s4ds-field.webp', ar: 3 / 4, alt: 'The S4DS team holding the society’s flag on the field at the college sports day', title: 'S4DS, sports day', caption: 'The chapter with its flag on the college sports day.' },
      { src: '/photos/people/warren-team.webp', ar: 4 / 3, alt: 'A group of students posing under red light in front of a horror-themed wall called Warren’s Case Files', title: 'Warren’s Case Files', caption: 'A horror-themed case wall, with the people who built it.' },
      { src: '/photos/people/warren-wall.webp', ar: 4 / 3, alt: 'Warren’s Case Files: newspaper clippings, photos and red string pinned under Annabelle, Bathsheba, Valak and Crooked Man', title: 'The wall itself', caption: 'Clippings, photos and red string, all by hand.' },
    ],
  ],
};

// The buoy's 63-byte LoRa packet, field by field, for Fig. 3 in Research.
// Standard AES-256-GCM framing around the sealed readings. Bytes must sum to 63.
export const BUOY_PACKET = [
  { name: 'Nonce', bytes: 12, text: 'A fresh 12-byte nonce for every packet, so the same reading never encrypts the same way twice.' },
  { name: 'Sealed readings', bytes: 35, text: 'Pressure, GPS and temperature at depth, encrypted with AES-256-GCM. Nothing on the air is readable without the key.' },
  { name: 'Tag', bytes: 16, text: 'The 16-byte GCM tag. Change one bit anywhere in the packet and the receiver rejects it.' },
];

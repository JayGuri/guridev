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
  // What I am looking for next, under the intro in the hero.
  openTo: 'Open to full-stack and machine-learning roles from mid-2027.',
  email: 'jaymanishguri@gmail.com',
  replies: 'I reply within two days.',
  // Not in links: links feed the JSON-LD sameAs, which is for profiles.
  resume: '/Jay_Guri_Resume.pdf',
  links: {
    github: 'https://github.com/JayGuri',
    linkedin: 'https://www.linkedin.com/in/jay-guri-223b16289',
    cubepalm: 'https://cubepalm.vercel.app',
    orcid: 'https://orcid.org/0009-0000-2099-4311',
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
    blurb: 'Nine things I built, with the numbers I measured.',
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
    hue: '#7FB8F0',
    kind: 'Research',
    org: 'IIT Bombay',
    unit: 'GeoComputational Systems and IoT Research Group, CSRE, under Dr. Surya S. Durbha',
    role: 'Research Intern',
    period: 'Jan 2026 to present',
    place: 'Mumbai',
    summary:
      'I lead a three-intern team building a LoRa buoy that warns of glacial lake outburst floods on remote Himalayan lakes.',
    points: [
      'Moved the node to a **XIAO ESP32-S3** after consulting its original developers, and swapped barometric altitude for DS18B20 probes at depth: one hectopascal reads as about 8 m, enough for ordinary weather to swamp any real rise in the lake.',
      'Wrote much of the ESP32-S3 firmware. Up to three probes at depth, air pressure and GPS go out as a 63-byte LoRa packet every 15 seconds, at 866 MHz and spreading factor 12 for range, with a watchdog that restarts a frozen board.',
      'Secured the link with AES-256-GCM: a nonce that never repeats, even across reboots; replay state saved on every packet; a list of approved buoys; and an encrypted acknowledgement under its own derived key. Co-designed the perfboard and the enclosure.',
      'Planned for **South Lhonak Lake** in Sikkim, the lake that burst in October 2023: a terrain simulation carries the signal from the buoy over seven ridge-top repeaters, some 25 km down the valley, to the army camp at Tangu.',
      'Built the MQTT, Kafka and Flink pipeline behind the live dashboards and offline alerts with a teammate, whose XGBoost flood-risk model, trained on past GLOF events, already scores the live stream. The buoy is the first piece of a **multi-hazard early warning system**.',
    ],
    stats: [
      { value: '504 / 504', label: 'single-bit flips rejected, as many as a packet has bits' },
      { value: '63 bytes', label: 'per packet, every 15 s' },
      { value: '0.06 °C', label: 'probe resolution at 12-bit' },
    ],
    status: 'The link is field-tested. Powai Lake trials come next, ahead of South Lhonak Lake in Sikkim.',
    stack: ['ESP32-S3', 'LoRa', 'AES-256-GCM', 'MQTT', 'Kafka', 'Flink'],
    gallery: [
      { src: '/photos/work/iitb-coverage-2.webp', alt: 'A radio coverage map: a green and yellow signal footprint spreading from a test transmitter near Kedarnath', caption: 'Simulated LoRa coverage from a test transmitter near Kedarnath' },
      { src: '/photos/work/iitb-coverage-1.webp', alt: 'A coverage map in blue over grey mountains, with a test transmitter and a receiver point near Kedarnath', caption: 'Where a second station would still hear it' },
      { src: '/photos/work/iitb-lachen.webp', alt: 'Satellite view of snowy ridges around Lachen Valley in Sikkim, with Lhonak and Thangu marked', caption: 'Lachen valley, Sikkim: the terrain the buoy is built for' },
    ],
  },
  {
    id: 'realatte',
    group: 'work',
    hue: '#E8B45A',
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
      'Landing pages that drove lead generation and marketing campaigns for property builders, with several client engagements running at once.',
      'Added SEO, payment gateways and CMS content on Strapi and WordPress, and refactored key modules of an in-house project-management tool so tasks were easier to track.',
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
    hue: '#5CC8C4',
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
      'Ran **DataHack 4.0**, the chapter’s two-day offline hackathon on ML, agentic AI, GenAI and explainable AI: **40 teams** on site, mentors, and a Deutsche Bank VP on the jury. XAI as a track was a first for the college.',
      'Ran **XTract 4.0**, a treasure-hunt-style data science competition (28 teams shortlisted, a ₹32,000 prize pool), and built its live tracker to follow each team’s submissions, help the ones who were stuck and spot irregular activity.',
      'When a sponsor pulled out days before DataHack, the budget already allowed for it.',
      'Kept 170 members busy all year: DevOps, cloud security and robotics sessions, an alumni meet, XPBoost with DJSCompute and an industrial visit to Jio.',
    ],
    stats: [
      { value: '1,600+', label: 'DataHack 4.0 registrations' },
      { value: '₹1,50,000', label: 'DataHack prize pool, a record' },
      { value: '530+', label: 'XTract 4.0 registrations' },
    ],
    status: 'Best S4DS Chapter of the Year, ICDMAI 2026.',
    stack: ['Budgeting', 'Sponsorship', 'Event ops', '50-person core'],
    photo: { src: '/photos/me/s4ds-event.jpg', alt: 'Jay at a DJS S4DS event, in front of the society’s logo' },
    gallery: [
      { src: '/photos/people/datahack-opening.webp', alt: 'Jay in a grey blazer speaking into a microphone at a lectern', caption: 'Opening DataHack 4.0', pos: '50% 22%' },
      { src: '/photos/people/datahack-letters.webp', alt: 'A crowd of participants holding up the painted letters of DATAHACK 4.0', caption: 'DataHack 4.0, letters up' },
      { src: '/photos/people/datahack-hall.webp', alt: 'A packed auditorium of DataHack participants cheering for the camera', caption: 'The hall, full' },
      { src: '/photos/me/s4ds-event.jpg', alt: 'Jay at a DJS S4DS event, in front of the society’s logo', caption: 'Chairperson, at an S4DS event', pos: '50% 80%' },
      { src: '/photos/people/datahack-team.webp', alt: 'About fifty students in front of the DataHack 4.0 banner', caption: 'DataHack 4.0, the whole team' },
      { src: '/photos/people/dataverse-wall.webp', alt: 'A hand-painted Spider-Man on a wall of comic pages', caption: 'Into the Data-verse, painted by the team' },
      { src: '/photos/people/datahack-core.webp', alt: 'Jay with the DataHack core team on the sofas', caption: 'The room DataHack was run from' },
      { src: '/photos/people/s4ds-field.webp', alt: 'The S4DS team with the society’s flag on the field', caption: 'Sports day, flag out' },
    ],
  },
  {
    id: 'munsoc',
    group: 'lead',
    hue: '#F07D6B',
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
      'Ran the budget and the cross-department work, and set up **delegate exchanges** with other colleges that carried into later editions.',
      'Built MUNSOC into a **prominent name on the Mumbai MUN circuit**.',
    ],
    stats: [
      { value: '60', label: 'people on the team' },
      { value: '230+', label: 'delegates across the two conferences' },
      { value: '₹69,000', label: 'in prize pools between them' },
    ],
    stack: ['Team leadership', 'Budgeting', 'Logistics'],
    photo: { src: '/photos/people/munsoc-podium.webp', alt: 'Jay smiling at a podium with a microphone, wearing a DJS MUNSOC lanyard' },
    gallery: [
      { src: '/photos/people/munsoc-address.webp', alt: 'Jay in a grey blazer addressing the room with a microphone', caption: 'Addressing the delegates' },
      { src: '/photos/people/munsoc-team.webp', alt: 'Seven members of the organising team in kurtas, hands joined and raised', caption: 'The organising team, hands up' },
      { src: '/photos/people/munsoc-podium.webp', alt: 'Jay smiling at a podium with a microphone, wearing a DJS MUNSOC lanyard', caption: 'At the podium, DJMUN 2.0' },
      { src: '/photos/people/munsoc-awards.webp', alt: 'Trophies lined up on a table, with the secretariat seated around it', caption: 'The awards, ready to go out' },
      { src: '/photos/people/munsoc-secretariat.webp', alt: 'About fifteen students in suits posed in two rows', caption: 'The team in formals' },
    ],
  },
];

// ─── Centre monitor ──────────────────────────────────────────────────────────
export const PROJECTS = [
  {
    id: 'cubepalm',
    hue: '#F2C14E',
    gallery: [
      { src: '/photos/projects/cubepalm.jpeg', alt: 'CubePalm’s landing page: “Solve the cube with your hands”, with a 3x3 and a Mirror Cube', caption: 'cubepalm.vercel.app' },
      { src: '/photos/me/cube-collection.jpg', alt: 'Over fifty cubes stacked in six towers on an Old Trafford desk mat', caption: 'Where it started: the collection' },
    ],
    shot: { src: '/photos/projects/cubepalm.jpeg', alt: 'CubePalm’s landing page: “Solve the cube with your hands”, with a 3x3 and a Mirror Cube' },
    name: 'CubePalm',
    tagline: 'A Rubik’s Cube you solve by raising fingers at a webcam.',
    period: 'Sep 2026 to present',
    kind: 'Personal project',
    body:
      'A Rubik’s Cube and a Mirror Cube in the browser. Hold up a few fingers and a layer turns. There is no server: the camera feed never leaves your device.',
    points: [
      '**Nine finger signs** make the whole move alphabet, so one hand can turn every face.',
      'I wrote the **two-phase Kociemba solver** from scratch. It finds a route in about **29 ms**.',
      'Hand tracking (MediaPipe), solving and the Three.js drawing all run on your device.',
      'Measured, not guessed: an opt-in dead zone cut misread resting hands from **20.9% to 0.5%**, and a units fix lifted correct sign reads from **75.4% to 89.9%**.',
      'When the tracker drops one frame in five, waiting up to 240 ms for the hand to return raised correctly turned signs from **68.6% to 97.5%**.',
    ],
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
    // Facts from the repository's README, ARCHITECTURE.md and TESTING_REPORT.md.
    id: 'safarnama',
    hue: '#9FB0EA',
    gallery: [
      { src: '/photos/projects/safarnama.webp', alt: 'Safarnama’s home page: “Pick a place. Get every day planned.” beside a globe with cities marked, half in daylight and half in city lights', caption: 'safarnamaai.vercel.app: day and night are real', pos: '0% 0%' },
      { src: '/photos/projects/safarnama-trip.webp', alt: 'Day 2 of a Jaipur plan, “Inside the Pink City”: timed stops with costs on the left, the day’s route on a street map on the right', caption: 'A finished plan. City Palace photo by Jakub Hałun, CC BY-SA 4.0' },
      { src: '/photos/projects/safarnama-plan.webp', alt: 'The planner’s first step, with Mumbai and Goa joined on a map of India’s west coast', caption: 'Planning a trip, one step at a time' },
    ],
    name: 'Safarnama',
    tagline: 'A free trip planner that checks its own AI: every place is looked up, every rupee is added by code.',
    period: 'Rebuilt Dec 2026',
    kind: 'Personal project',
    body:
      'Safarnama is Urdu and Hindi for the story of a journey. Say where, when, with whom and for how much, and it writes a day-by-day plan with real places, weather, routes and costs. Then change any of it by asking.',
    points: [
      'The model writes the plan but **doesn’t supply the facts or get the last word**: code finds the places, fetches the weather and the guide, orders the times and totals the budget.',
      '**Every stop is looked up near the destination.** One that can’t be found is marked, not pinned somewhere wrong.',
      '**Ask for a change** (“slower morning on day 2”) and only the days that need it are rewritten, checked again and saved as a version you can restore.',
      'The globe on the home page is **my own small WebGL 2 Earth**, lit by where the sun is at that moment.',
      'Share links, calendar export, group trips and a photo journal, plus **14 destination guides** to read first.',
    ],
    stats: [
      { value: '7', label: 'steps to a plan: the model does two, code the rest' },
      { value: '14', label: 'destination guides' },
      { value: '0', label: 'keys needed: places, routes and weather are open data' },
    ],
    flow: [
      ['Locate and research', 'the places, the weather and the Wikivoyage guide, by code'],
      ['Outline, then days', 'the model writes to a fixed schema, one call a day'],
      ['Verify and validate', 'every place looked up, times ordered, the budget totalled'],
      ['Refine', 'ask for a change; only those days are written again'],
    ],
    stack: ['Next.js', 'React', 'TypeScript', 'WebGL 2', 'MapLibre', 'FastAPI', 'PostgreSQL', 'LLM APIs'],
    links: [
      { label: 'Plan a trip', href: 'https://safarnamaai.vercel.app' },
      { label: 'Source', href: 'https://github.com/JayGuri/SafarnamaAi' },
    ],
    note: 'Began as a team entry at the Codeshastra XI hackathon in 2025, then rebuilt. Costs are estimates for planning, not quotes.',
  },
  {
    // Facts from the repository's README and docs/implementation-status.md; the role from its commit history.
    id: 'bhramari',
    hue: '#F0A93B',
    gallery: [
      { src: '/photos/projects/bhramari.webp', alt: 'Bhramari’s landing page: “Every jar remembers the hive it came from” over a dark honeycomb', caption: 'sihbhramari.vercel.app' },
      { src: '/photos/projects/bhramari-passport.webp', alt: 'The public Honey Passport for bottle BHR-2026-0001: wildflower honey from Satara, Maharashtra, beside a lit jar', caption: 'The Honey Passport: scan a jar, no sign-in' },
      { src: '/photos/projects/bhramari-truth.webp', alt: '“A ledger can’t taste honey”: what the record shows beside what people still decide', caption: 'What a record can prove, and what it can’t' },
      { src: '/photos/projects/bhramari-workspace.webp', alt: 'A beekeeper’s workspace with registered hives, inventory in kilograms and traceable lots', caption: 'A beekeeper’s workspace, on demo data' },
      { src: '/photos/projects/bhramari-voice.webp', alt: 'Madhu, the assistant, on a dark honeycomb with a row of Indian languages to talk in', caption: 'Madhu, in the language you already speak' },
    ],
    name: 'Bhramari',
    tagline: 'Honey you can trace from the jar back to the hive it came from.',
    period: 'Sep 2026',
    kind: 'Smart India Hackathon 2026, team project',
    body:
      'Traceability for India’s beekeeping clusters. A beekeeper records the harvest on a phone with no signal; collectives, processors and labs add every handover; anyone who scans the jar reads the whole journey.',
    points: [
      '**Works where the signal doesn’t**: harvests and inspections are signed on the phone with Ed25519, kept in an encrypted vault and synced when a tower appears.',
      'Every handover joins a **hash chain**, and a relayer anchors the hashes in Merkle checkpoints on chain: seven Solidity contracts, fuzzed and invariant-tested with Foundry.',
      'The public **Honey Passport** opens a bottle’s origin, journey and evidence from its serial. It says plainly that a ledger proves the record, not the honey: a lab still decides purity.',
      '**Madhu**, an assistant in Indian languages, cites its sources and asks before it saves anything.',
      'My part: the **web app’s design and front end**, from the landing page and the Passport to the workspace and Madhu’s screens, and getting every CI and security job to pass.',
    ],
    stats: [
      { value: '7', label: 'Solidity contracts, fuzzed and invariant-tested' },
      { value: '35', label: 'automated tests across the API, the contracts and the relayer' },
      { value: '12', label: 'workspace views, from the hive to the cluster’s control tower' },
    ],
    flow: [
      ['The beekeeper', 'records the harvest offline, signed on the phone'],
      ['Each handover', 'collectives, processors and labs add custody and evidence'],
      ['A checkpoint', 'the record’s hashes, anchored on chain'],
      ['The jar', 'a serial anyone can scan for its Honey Passport'],
    ],
    stack: ['Next.js', 'Flutter', 'FastAPI', 'Solidity', 'PostgreSQL', 'MQTT'],
    links: [
      { label: 'See it live', href: 'https://sihbhramari.vercel.app' },
      { label: 'Source', href: 'https://github.com/bvnaik05/bhramari' },
    ],
    note: 'Submitted to Smart India Hackathon 2026 under problem statement SIH26021; results are pending. A prototype: its people, records and lab reports are fictional.',
  },
  {
    id: 'mechanism',
    // The Research section tells the longer story.
    research: { body: 'Every federated-learning client has interests of its own. In this project an LLM proposes incentive mechanisms and nine fail-closed solver tracks on Z3, SymPy and Lean 4 decide whether each one is incentive compatible and individually rational. It turned out that a plain model recognises impossible requests, yet a loop chasing certificates will certify an easier problem instead. I built a gate that refuses them.', note: 'Lead author, with a faculty mentor; the draft is complete and being readied for submission. It includes FLMechBench, 112 test cases built from published papers, and a corpus of 185 published FL mechanisms with solver verdicts.', },
    hue: '#8FD6A4',
    name: 'Solver-Certified Mechanism Design',
    short: 'Mechanism design',
    tagline: 'A language model proposes mechanisms and formal solvers check them, so the model never grades its own work.',
    period: 'Jun 2026 to present',
    kind: 'Research, lead author',
    body:
      'Every federated-learning client has interests of its own. An LLM proposes the incentive mechanism; formal solvers, not the model, decide whether it holds.',
    points: [
      '**Nine fail-closed solver tracks** on Z3, cvc5, SymPy and Lean 4 check that each mechanism is incentive compatible and individually rational.',
      'When a solver finds a counterexample, the model tries again: **39 of 39** attempts at literature problems certified, against 31 in one shot. A retry without the counterexample reached 36, so most of the gain comes from trying again, and the paper says so.',
      'A plain model recognises impossible requests, yet a loop chasing certificates will quietly certify an easier problem. I built a gate that refuses them: **0 of 9** impossible requests certified, against 9 of 9 without it.',
      'Our own checks caught an earlier verifier issuing **4 false certificates**. The released one gives 0 on 82 core cases and on 3,000 fresh fuzzed ones, and certified Z3 queries are rechecked with cvc5. FLMechBench has **112 test cases** built from published papers.',
      'A corpus of **185 published FL mechanisms**, transcribed and put to the solvers: of the 105 that claim incentive compatibility or individual rationality, 24 receive a certificate.',
      'In a preregistered **240-attempt study**, letting a solver choose a certified mechanism’s free parameters raised the mean score by **0.20** (95% CI 0.05 to 0.37). An advantage over a plain LLM is not shown, and the paper reports that too.',
    ],
    stats: [
      { value: '39 / 39', label: 'attempts at literature problems certified with repair, against 31 in one shot' },
      { value: '0 / 9', label: 'impossible requests certified with the gate, against 9 of 9 without it' },
      { value: '185', label: 'published FL mechanisms transcribed and put to the solvers' },
    ],
    flow: [
      ['The LLM', 'proposes an incentive mechanism'],
      ['Nine solver tracks', 'Z3, cvc5, SymPy and Lean 4, all fail-closed'],
      ['A certificate', 'or a refusal; never the model’s own word'],
    ],
    stack: ['Python', 'Z3', 'cvc5', 'SymPy', 'Lean 4', 'LLM APIs'],
    links: [],
    note: 'Lead author, with a faculty mentor. The draft is complete and being readied for submission.',
  },
  {
    id: 'hunger',
    // The Research section tells the longer story.
    research: { body: 'I worked on this for two years. With no labels to learn from, I designed a teacher-student pipeline for our low-cost EEG and EMG device: an Adaptive Random Forest learns from the live stream while ADWIN flags drift. Because the problem was medical I learned it firsthand, from electrode placement at a physiotherapy clinic to a paediatric neurologist’s advice. Three participants is a small sample, and it taught me to claim only what the data supports.', },
    hue: '#F07D6B',
    gallery: [
      { src: '/photos/people/aavishkar.webp', alt: 'Jay and three teammates in a yellow Aavishkar 2025–26 photo frame', caption: 'Aavishkar, representing the college with this work' },
    ],
    name: 'Hunger Blindness Detection',
    short: 'Hunger blindness',
    tagline: 'Detecting hunger in neurodivergent children who cannot recognise it themselves.',
    period: '2024 to 2026',
    kind: 'Research, published',
    body:
      'Two years of work. Because the problem was medical I learned it firsthand, from electrode placement at a physiotherapy clinic to a paediatric neurologist’s advice.',
    points: [
      'A **low-cost EEG and EMG device** (BioAmp sensors on an Arduino), read as a live stream.',
      'No labels to learn from, so I designed a **teacher-student pipeline**: an Adaptive Random Forest learns online while ADWIN flags drift.',
      '**62.4% macro F1** at 41.2% coverage, against 54.3% for a supervised baseline.',
      'When parents and hospitals refused consent, I led the outreach, meeting NIDAN’s Shailendra Singh to open other routes to data.',
      'Three participants is a small sample. It taught me to claim only what the data supports.',
    ],
    stats: [
      { value: '62.4%', label: 'macro F1, against 54.3% for a supervised baseline' },
      { value: '3', label: 'participants' },
      { value: 'Q2', label: 'Scopus-indexed journal' },
    ],
    stack: ['Python', 'Adaptive Random Forest', 'ADWIN', 'Arduino', 'BioAmp EEG/EMG'],
    links: [{ label: 'Read the paper', href: 'https://jidmis.org/index.php/jidmis/article/view/5750' }],
    note: 'Journal of Intelligent Decision Making and Information Science, Vol. 3, No. 18s (2026), pp. 644 to 661. 2nd Runner-Up at DJS Sanshodhan; through the college and Zonal rounds of Aavishkar, the University of Mumbai’s research convention.',
  },
  {
    // Facts from the repository's README and docs/BENCHMARKS.md.
    id: 'arfl',
    hue: '#7FB8F0',
    gallery: [
      { src: '/photos/projects/arfl.webp', alt: 'A run on ARFL: sixteen robots in a circle send updates to two models. The defended one reads 89.3% of digits, the unprotected one 9.9%', caption: 'A live run: every robot is a device, and the angry ones are lying' },
      { src: '/photos/people/devhacks.webp', alt: 'Jay and his teammates holding the DevHacks prize cheque at Atharva University', caption: 'DevHacks 2026, third place' },
      { src: '/photos/projects/arfl-try.webp', alt: 'A drawn 4: the defended model reads it as a 4 with 90% confidence, the unprotected one calls it a 6 with 100%', caption: 'The same 4, read by both models' },
    ],
    name: 'Asynchronous Robust Federated Learning',
    short: 'Robust federated learning',
    tagline: 'Federated training that does not wait for slow clients or trust malicious ones.',
    period: 'Feb 2026, rebuilt Dec 2026',
    kind: 'Hackathon, third place at DevHacks 2026',
    body:
      'Built in 24 hours with my team, then grown into a lab anyone can open: train one model across many devices without collecting their data, attack it, and watch the defence work.',
    points: [
      '**A late update and a hostile one look alike.** SABD, the detector, uses an update’s lateness as evidence instead of an excuse.',
      'Real training: digits from **120 writers** (FEMNIST) or the lines of **40 Shakespeare characters**, against seven attacks and with five averaging rules.',
      '**Your browser can join as a device**: draw digits, train on them, and send only the change in weights. You may cheat on purpose.',
      'Every ordinary run trains an **unprotected copy** beside it, on the same devices, data and attack, so the difference is the defence.',
      'It has a blind spot, and the results say so: the stealthy “a little is enough” attack is **never caught**, though it barely hurts this model.',
    ],
    stats: [
      { value: '10.3% → 89.4%', label: 'digits read correctly under attack, unprotected and defended' },
      { value: '97.0%', label: 'of those attacks refused, with 4.8% of honest updates' },
      { value: '3rd', label: 'place at DevHacks, with internship offers' },
    ],
    flow: [
      ['Devices', 'train on their own data and send only the change'],
      ['SABD', 'weighs each update’s direction, size and lateness'],
      ['Robust averaging', 'trimmed mean, median, Multi-Krum or reputation'],
      ['The shared model', 'measured on the writing of 25 people no device ever saw'],
    ],
    stack: ['Python', 'NumPy', 'FastAPI', 'PostgreSQL', 'React', 'TypeScript', 'Three.js'],
    links: [
      { label: 'Try it live', href: 'https://arfl.vercel.app' },
      { label: 'Source', href: 'https://github.com/JayGuri/DevHacks' },
    ],
    note: 'Results are the mean of three seeds: sixteen devices, four attacking and four slow, 40 rounds, trimmed mean.',
  },
  {
    // Facts from the repository's README and TESTING_REPORT.md.
    id: 'ambrosia',
    hue: '#5CC8C4',
    gallery: [
      { src: '/photos/projects/ambrosia.webp', alt: 'Ambrosia’s workspace: flooded land around Larkana in Pakistan in blue on a dark map, with a written briefing beside it', caption: 'The 2022 floods around Larkana, Pakistan, seen by radar' },
      { src: '/photos/projects/ambrosia-lifeline.webp', alt: 'Vashi, Navi Mumbai, in a what-if flood: closed roads in red, the detours in yellow, and hospitals and schools as dots', caption: 'A what-if flood in Vashi: 25 of 48 hospitals and schools cut off' },
      { src: '/photos/projects/ambrosia-risk.webp', alt: 'Kolhapur’s sub-districts shaded by risk, Shirol and its neighbour brightest', caption: 'Kolhapur by risk: Shirol, badly hit in 2019, ranks first' },
    ],
    name: 'AMBROSIA',
    tagline: 'Flood intelligence for anywhere on Earth: where the water is, what comes next and who gets cut off.',
    period: 'Rebuilt Dec 2026',
    kind: 'Hackathon, top 10 at HackX',
    body:
      'Pick any place on a 3D globe and ask four questions: where is the water now, is a flood coming, who is most exposed, and which hospitals and schools can still be reached. Public satellite, weather and map data answer them.',
    points: [
      '**Flood detection** compares Sentinel-1 radar from before and after. Radar sees through cloud and at night, which is when floods happen.',
      'A **7-day forecast**, trained on 1,400 real floods and tested on ones it had not seen: ROC-AUC **0.733**, against 0.706 for watching the rain alone. A modest gain, and the app says so.',
      '**Lifeline access** closes every flooded road, then finds the way to each hospital and school again.',
      '**Nothing is simulated**: when a data provider fails you see the failure, never a made-up number.',
      'All four analyses fit on a free server with **512 MB of memory**.',
      'At HackX our network failed on demo day. We showed a recorded demo and still made the **top 10**.',
    ],
    stats: [
      { value: '0.07 → 369 km²', label: 'flooded in the same area near Larkana: dry 2021, then 2022' },
      { value: '1,400', label: 'real flood events behind the forecast' },
      { value: 'Top 10', label: 'at HackX' },
    ],
    // How a request moves through it.
    flow: [
      ['Detection', 'Sentinel-1 radar, before and after'],
      ['Forecast', 'rain, soil and river flow, matched to past floods'],
      ['District risk', 'terrain, flood history, people and hospitals, ranked'],
      ['Lifeline', 'which hospitals and schools stay reachable'],
    ],
    stack: ['React', 'CesiumJS', 'FastAPI', 'Python', 'scikit-learn', 'PostgreSQL', 'Docker'],
    links: [
      { label: 'Open the app', href: 'https://ambrosia-y67n.onrender.com' },
      { label: 'Source', href: 'https://github.com/JayGuri/Ambrosia' },
    ],
    note: 'Decision support, not an official warning service. It runs on free hosting, so the first visit after a quiet spell can take a minute.',
  },
  {
    // Facts from the repository's README and its evaluation section.
    id: 'pravas',
    hue: '#A9C79A',
    gallery: [
      { src: '/photos/projects/pravas.webp', alt: 'Pravas’ home page: “Ask anything about studying abroad”, with Priya’s answer to a question about an MSc in Ireland', caption: 'pravas-study.vercel.app', pos: '0% 0%' },
      { src: '/photos/projects/pravas-chat.webp', alt: 'A chat with Priya about UK visas, sources under each answer and the student’s profile on the right', caption: 'Sources under every answer, on demo data' },
      { src: '/photos/projects/pravas-costs.webp', alt: 'The cost calculator: a first year at the University of Manchester in pounds and in rupees', caption: 'A first year abroad, in rupees at the day’s rate' },
    ],
    name: 'Pravas',
    tagline: 'A study-abroad counsellor that shows its sources and says when it doesn’t know.',
    period: 'Rebuilt Dec 2026',
    kind: 'Team project, from a hackathon',
    body:
      'Priya, its AI counsellor, helps Indian students plan a degree in the UK, Ireland or Dubai, in English, Hindi or Marathi. A made-up fee or visa rule can cost a student lakhs, so the work went into what she refuses to guess.',
    points: [
      '**A coverage check runs before the model.** If the sources don’t cover an English question, the model is never called: Priya says so, and the question goes to a counsellor.',
      '**Rupee figures are computed, not remembered**: worked out at the current exchange rate, and any amount the model wasn’t given is caught before the student sees it.',
      '**Explainable lead scores**: intent 40, finances 30, timeline 30, with a sentence behind every point.',
      'A counsellor’s answer to a missed question becomes a source Priya uses **from the next message**.',
      'With no model at all it still works, quoting the best passage it has. The same steps answer the phone.',
    ],
    stats: [
      { value: '0.90', label: 'recall in the top five passages, on 25 held-out questions' },
      { value: '0.80', label: 'of off-topic questions refused' },
      { value: '28', label: 'universities, with fees, marks and 24 scholarships' },
    ],
    flow: [
      ['A question', 'in English, Hindi or Marathi, typed or by phone'],
      ['Retrieval', 'BM25F over 345 passages, Hinglish included'],
      ['The coverage gate', 'do the sources answer this? If not, it says so'],
      ['Answer and handover', 'with its sources, and a brief for a counsellor'],
    ],
    stack: ['React', 'TypeScript', 'Python', 'FastAPI', 'MongoDB', 'LLM APIs', 'Twilio'],
    links: [
      { label: 'Ask Priya', href: 'https://pravas-study.vercel.app' },
      { label: 'Source', href: 'https://github.com/JayGuri/pravas' },
    ],
    note: 'Started as a team hackathon entry in April 2026 and since rebuilt end to end. The students and leads in the screenshots are fictional.',
  },
  {
    id: 'aegis',
    hue: '#E8B45A',
    name: 'Project Aegis',
    tagline: 'A fact-checker for text, images, video and audio.',
    period: 'Nov 2025',
    kind: 'Hackathon, Mumbai Hacks',
    body:
      'Paste a claim, an image, a clip or a voice note and get a verdict with its evidence, from several sources rather than one model’s opinion.',
    points: [
      '**Four media types**: Google Custom Search and SerpAPI reverse-image search gather evidence, and a Gemini model weighs it into a verdict.',
      '**Live alerts**: misinformation streams over WebSockets from MongoDB change streams, with TF-IDF deduplication.',
      'A **Chrome extension** badges verdicts while you browse and checks selected text on demand.',
      'My part: the FastAPI backend, the Razorpay subscriptions and the React client.',
    ],
    stats: [
      { value: '4', label: 'media types checked' },
    ],
    flow: [
      ['A claim', 'text, an image, a clip or a voice note'],
      ['Evidence', 'Google Custom Search and SerpAPI reverse-image search'],
      ['Gemini', 'weighs the sources against the claim'],
      ['Verdict', 'with its evidence, live over WebSockets'],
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
      { place: 'Winner', event: 'Impact Metrics', detail: 'IIT BHU, Jan 2025. First place for data analytics and performance monitoring.' },
      { place: 'Winner', event: 'CoCode Jam', detail: 'First place for a full-stack architecture built against the clock.' },
      { place: 'Third place', event: 'DevHacks 2026', detail: '24-hour hackathon by CSI ACE, Atharva College' },
      { place: 'Top 10', event: 'HackX', detail: 'Presented a recorded demo after the network failed' },
      { place: '2nd Runner-Up', event: 'DJS Sanshodhan', detail: 'Inter-college research paper competition, Mar 2026' },
      { place: 'Chapter of the Year', event: 'S4DS, ICDMAI 2026', detail: 'National award, as Chairperson' },
      { place: 'Representative', event: 'Aavishkar, 20th edition', detail: 'The college’s entry, with Hunger Blindness Detection' },
    ],
  },
];

// ─── Photography (the section's line; the photographs are in lib/photography) ─
export const PHOTOGRAPHY = {
  line: 'Self-taught. My photographs have filled yearly calendars for family, patients and friends for about five years.',
};

// ─── The hero: Mumbai, right now, and four things out there to click ───────
// Each story is a run of beats the scene acts out. `say` is the caption, and
// what "Read it to me" reads aloud; `shot` names the camera and what happens in
// it; `labels` name things in the picture (`at` is a point in components/hero);
// `facts` are the figures under the caption. Every figure here is the same as
// in EXPERIENCE and PROJECTS, or read from the firmware or the project's README.
export const HERO_SCENE = {
  stories: [
    {
      id: 'lake',
      thing: 'The mountain',
      hover: 'The Himalaya. My buoy is going up there.',
      title: 'A buoy for glacial lakes',
      kicker: 'IIT Bombay, research intern',
      hue: '#7FB8F0',
      beats: [
        {
          shot: 'valley', head: 'A lake held back by rubble',
          say: 'Himalayan glaciers are melting into lakes held back by loose rock. In October 2023 one of those walls gave way at South Lhonak Lake in Sikkim, and the flood ran far downstream.',
          labels: [{ at: 'glacier', name: 'The glacier', note: 'melting into the lake' }, { at: 'dam', name: 'The moraine', note: 'loose rock, and the only dam' }],
        },
        {
          shot: 'buoy', head: 'Something has to be watching',
          say: 'At IIT Bombay I lead a team of three interns building a buoy that sits on the lake and warns people before that happens.',
          labels: [{ at: 'antenna', name: 'Antenna', note: '866 MHz, straight to the shore' }, { at: 'float', name: 'The float', note: 'probes hang below it' }],
        },
        {
          shot: 'inside', head: 'What is in it',
          say: 'The brain is an ESP32-S3 the size of a stamp, and I wrote much of its firmware. If it ever hangs, a watchdog restarts it, because nobody can walk up to 5,000 metres to press reset.',
          labels: [
            { at: 'gps', name: 'GPS', note: 'where the buoy has drifted' },
            { at: 'baro', name: 'BMP388', note: 'air pressure and temperature' },
            { at: 'radio', name: 'SX1262 radio', note: 'LoRa, for range over speed' },
            { at: 'xiao', name: 'XIAO ESP32-S3', note: 'reads, seals and sends' },
          ],
          facts: [['30 s', 'before the watchdog restarts a hung board'], ['3', 'interns on the team']],
        },
        {
          shot: 'probes', head: 'Reading the water',
          say: 'Up to three probes hang on one line and read the water at depth. Water that warms quickly can mean the glacier is melting into the lake faster, which is a sign worth sending.',
          labels: [{ at: 'probe1', name: 'Probe 1' }, { at: 'probe2', name: 'Probe 2' }, { at: 'probe3', name: 'Probe 3', note: 'DS18B20, at 12-bit' }],
          facts: [['0.06 °C', 'the smallest change a probe can see'], ['0.8 s', 'for one full-precision reading']],
        },
        {
          shot: 'barometer', head: 'The flood that wasn’t there',
          say: 'The first design read the lake’s level from air pressure. But a change of one hectopascal, ordinary weather, reads as eight metres of water. The lake has not moved. So the probes took over.',
          labels: [{ at: 'ghost', name: 'What the barometer reports', note: 'about 8 m up, for 1 hPa' }, { at: 'water', name: 'The real lake' }],
        },
        {
          shot: 'packet', head: 'Sixty-three bytes',
          say: 'One reading becomes one packet. The header says who is calling, in the open. The reading is sealed with AES-256-GCM. The tag proves that not a single bit of either was touched on the way.',
          labels: [
            { at: 'header', name: 'Header', note: '14 bytes, readable', side: 'left' },
            { at: 'sealed', name: 'The reading', note: '33 bytes, sealed' },
            { at: 'tag', name: 'Tag', note: '16 bytes of proof' },
          ],
        },
        {
          shot: 'link', head: 'Slow, so that it carries',
          say: 'This is the real timing. A packet takes two and a half seconds to send, because slow LoRa carries further. The receiver checks it and answers with a sealed receipt under a key of its own.',
          labels: [{ at: 'receiver', name: 'Receiver', note: 'on the moraine', side: 'left' }, { at: 'buoy', name: 'Buoy', note: 'a packet every 15 s' }],
          facts: [['2.5 s', 'on the air, at spreading factor 12'], ['30 bytes', 'in the receipt that comes back']],
        },
        {
          shot: 'tamper', head: 'Try to break it',
          say: 'A packet has 504 bits. We flipped single bits 504 times, and the receiver threw out every one. Or record a packet off the air and play it back: its counter is old, so it goes nowhere.',
          labels: [{ at: 'receiver', name: 'Receiver' }],
          actions: [{ id: 'flip', label: 'Flip a bit in the next packet' }, { id: 'replay', label: 'Play back an old packet' }],
        },
        {
          shot: 'relay', head: 'Twenty-five kilometres to Tangu',
          say: 'The plan for South Lhonak Lake: seven repeaters on the ridges pass each packet down the valley to the army camp at Tangu. So far this part is a terrain simulation, not hardware.',
          labels: [{ at: 'relay-mid', name: 'Repeater', note: 'one of seven, ridge to ridge' }, { at: 'relay-end', name: 'Tangu', note: 'about 25 km from the lake' }],
        },
        {
          shot: 'pipeline', head: 'From packet to warning',
          say: 'At the other end a teammate and I built the pipeline. Flink applies the alert rules while the teammate’s flood-risk model scores the same stream. It all runs on one machine, with no internet needed.',
          labels: [
            { at: 'pipe-receiver', name: 'Receiver' },
            { at: 'pipe-kafka', name: 'MQTT, then Kafka', note: 'every reading, in order' },
            { at: 'pipe-flink', name: 'Flink', note: 'alert rules', side: 'left' },
            { at: 'pipe-model', name: 'XGBoost', note: 'flood risk' },
            { at: 'pipe-alert', name: 'Dashboards and alerts' },
          ],
        },
        {
          shot: 'end', head: 'Where it stands',
          say: 'The link is field-tested. Trials on Powai Lake come next, ahead of a glacial lake.',
        },
      ],
      link: { label: 'Read about the buoy', href: '#rs-break' },
    },
    {
      id: 'bridge',
      thing: 'The Sea Link',
      hover: 'The Sea Link. Nothing here certifies itself.',
      title: 'Solver-certified mechanism design',
      kicker: 'Research, lead author',
      hue: '#8FD6A4',
      beats: [
        {
          shot: 'tower', head: 'Who checks the bridge?',
          say: 'Nobody lets a bridge certify itself. Every cable is checked by someone who did not design it. My research asks the same of a language model.',
        },
        {
          shot: 'propose', head: 'The model proposes',
          say: 'In federated learning every device has interests of its own, so the rules have to make honesty pay. A language model proposes those rules: an incentive mechanism.',
          labels: [{ at: 'top', name: 'A proposed mechanism', note: 'only a claim, so far' }],
        },
        {
          shot: 'cables', head: 'The solvers decide',
          say: 'Then formal solvers try to prove it, or find the case that breaks it. Anything they cannot settle counts as a failure. The model never grades its own work.',
          labels: [{ at: 'cableL', name: 'Z3 and cvc5', note: 'search for a counterexample', side: 'left' }, { at: 'cableR', name: 'SymPy and Lean 4', note: 'algebra and proof' }],
          facts: [['9', 'solver tracks, all fail-closed'], ['112', 'test cases, built from published papers']],
        },
        {
          shot: 'repair', head: 'Try again, with the reason',
          say: 'When a solver finds a flaw, the model gets the counterexample and another try. Most of the gain comes from trying again at all, and the paper says so.',
          labels: [{ at: 'cableR', name: 'Refuted, then repaired' }],
          facts: [['39 of 39', 'certified with repair'], ['36', 'retrying without the reason'], ['31', 'in one shot']],
        },
        {
          shot: 'gate', head: 'The easier problem',
          say: 'A loop chasing certificates will quietly certify an easier problem instead of the impossible one you asked for. I built a gate that notices and refuses.',
          labels: [{ at: 'cableR', name: 'Impossible: refused' }],
          facts: [['0 of 9', 'impossible requests certified with the gate'], ['9 of 9', 'without it']],
        },
        {
          shot: 'caught', head: 'Then we checked the checker',
          say: 'Our own tests caught an earlier verifier signing off four mechanisms it should not have. The released one signs off none, on the core cases or on fresh fuzzed ones.',
          labels: [{ at: 'cableR', name: 'Four false certificates', note: 'found and fixed' }],
          facts: [['0 of 82', 'core cases falsely certified'], ['0 of 3,000', 'fresh fuzzed cases']],
        },
        {
          shot: 'end', head: 'Where it stands',
          say: 'We also put 185 published mechanisms to the solvers. The draft is complete and being readied for submission, with me as lead author.',
        },
      ],
      link: { label: 'Read the write-up', href: '/work/mechanism' },
    },
    {
      id: 'boats',
      thing: 'The fishing boats',
      hover: 'The boats. A fleet that learns together.',
      title: 'Asynchronous robust federated learning',
      kicker: 'DevHacks 2026, third place',
      hue: '#7FB8F0',
      beats: [
        {
          shot: 'fleet', head: 'A fleet that learns together',
          say: 'Federated learning trains one model across many devices. Think of each boat as one: its data stays on board, and only what it learned goes up.',
          labels: [{ at: 'model', name: 'The shared model' }, { at: 'boat', name: 'A device', note: 'its data never leaves', side: 'left' }],
        },
        {
          shot: 'slow', head: 'Some are slow',
          say: 'Waiting for everyone means waiting for the slowest. ARFL never waits: an update lands when it is ready, and a late one counts for less.',
          labels: [{ at: 'slow', name: 'A slow device', note: 'late, and weighed as late' }],
        },
        {
          shot: 'liar', head: 'Some lie',
          say: 'The server cannot see anyone’s data, so it cannot ask whether an update is honest. A size check comes first, then a trust score that uses lateness as evidence, not as an excuse.',
          labels: [{ at: 'liar', name: 'A hostile device', note: 'its update is turned away' }],
          facts: [['7', 'kinds of attack to try'], ['5', 'rules for averaging']],
        },
        {
          shot: 'score', head: 'With and without',
          say: 'Sixteen devices learn real handwriting; four of them send their updates backwards. Unprotected, the model ends up guessing. Behind ARFL it still reads nine digits in ten.',
          labels: [{ at: 'barOff', name: '10.3%', note: 'unprotected', side: 'left' }, { at: 'barOn', name: '89.4%', note: 'with ARFL' }],
          facts: [['97%', 'of the attacks refused'], ['4.8%', 'of honest updates refused too']],
        },
        {
          shot: 'end', head: 'Where it stands',
          say: 'Built in 24 hours at DevHacks 2026, and since grown into a lab anyone can use: your browser can join as a device, and cheat. One stealthy attack still gets past it, and the results say so.',
        },
      ],
      link: { label: 'Read the write-up', href: '/work/arfl' },
    },
    {
      id: 'satellite',
      thing: 'The satellite',
      hover: 'A radar satellite, passing over.',
      title: 'AMBROSIA',
      kicker: 'HackX, top 10',
      hue: '#5CC8C4',
      beats: [
        {
          shot: 'sat', head: 'Radar sees through the monsoon',
          say: 'Floods come with cloud, and cloud blinds a camera. The Sentinel-1 satellites carry radar, which works through cloud and at night.',
          labels: [{ at: 'antenna', name: 'Radar antenna', note: 'it lights the ground itself' }],
        },
        {
          shot: 'sweep', head: 'Where is the water now?',
          say: 'AMBROSIA compares radar from before and after, and outlines the land that turned to water. Over Larkana in Pakistan, in the 2022 floods, it found this much.',
          labels: [{ at: 'swath', name: 'Newly under water' }],
          facts: [['1,122 km²', 'newly flooded, Larkana 2022'], ['0.07 km²', 'in a small test area the dry year before'], ['369 km²', 'in the same area in 2022']],
        },
        {
          shot: 'forecast', head: 'Is one coming?',
          say: 'A seven-day forecast scores how closely the days ahead match the start of past floods. It beats simply watching the rain, but not by much, and the app says so.',
          facts: [['1,400', 'real floods it learned from'], ['0.733', 'ROC-AUC, against 0.706 for rain alone']],
        },
        {
          shot: 'roads', head: 'Who gets cut off?',
          say: 'Then it closes every flooded road and finds the way to each hospital and school again. A what-if flood in Vashi, across the harbour from here, cuts off 25 of 48.',
          labels: [{ at: 'route', name: 'Still open', note: 'the way round, found again' }],
          facts: [['25 of 48', 'hospitals and schools cut off in the Vashi what-if']],
        },
        {
          shot: 'end', head: 'Where it stands',
          say: 'At HackX our network died on demo day; we showed a recording and still made the top 10. It has since been rebuilt, and it is live. Nothing in it is simulated.',
        },
      ],
      link: { label: 'Read the write-up', href: '/work/ambrosia' },
    },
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

// ─── Things on the desk: hover names them, a click opens their card ──────────
// `line` is the one thing; `facts` and `stats` add detail; `kind` and `hue`
// dress the card; `widget` adds something to play with ('scramble', 'exposure',
// 'packet'). Objects without a line only react (steam, rustle).
// action.kind: 'scroll' to a section, 'link' out, 'scramble' a cube.
export const DESK = {
  cubes: {
    name: 'The cube stack',
    kind: 'Cubing',
    hue: '#F2C14E',
    line: 'Over 50 kinds of cubes at home, stacked in towers like this one. The whole collection is on the wall behind.',
    facts: [
      'Two of them sit on this desk: this stack and the **Mirror Cube** beside it.',
      'Both are what **CubePalm** solves: a cube you turn by raising fingers at a webcam.',
    ],
    widget: 'scramble',
  },
  mirror: {
    name: 'Mirror cube',
    kind: 'Cubing',
    hue: '#C9D3D8',
    line: 'CubePalm solves this one too. You turn it by raising fingers at a webcam.',
    facts: [
      'A Mirror Cube is a 3x3 whose pieces differ in **size, not colour**. Solved, it is a cube again.',
      'In CubePalm, **nine finger signs** make the whole move alphabet, and the camera feed never leaves your device.',
    ],
    action: { kind: 'link', label: 'Try CubePalm', href: 'https://cubepalm.vercel.app' },
  },
  bat: {
    name: 'Table tennis bat',
    kind: 'Sport',
    hue: '#F07D6B',
    line: 'College table tennis champion, every year. Before that, football and swimming.',
    stats: [
      ['Every year', 'college table tennis champion'],
      ['District', 'level, football'],
      ['State', 'level, swimming'],
    ],
  },
  pi: {
    name: 'Dev board',
    kind: 'Hardware',
    hue: '#7FB8F0',
    line: 'The hardware side. The buoy runs on an ESP32-S3 and sends a 63-byte LoRa packet every 15 seconds.',
    facts: [
      'Firmware with a **watchdog** that restarts a frozen board, because no one can reach a Himalayan lake to press reset.',
      'Every packet is sealed with **AES-256-GCM**: **504 of 504** single-bit tampering attempts were rejected.',
    ],
    widget: 'packet',
    action: { kind: 'scroll', label: 'Read about the buoy', href: '#rs-break' },
  },
  camera: {
    name: 'Sony a6400',
    kind: 'Photography',
    hue: '#E8B45A',
    line: 'My camera: a Sony a6400 with the E 18–135mm F3.5–5.6 OSS, the lens it shot DataHack with.',
    facts: [
      'Self-taught. My photographs have filled **yearly calendars** for family, patients and friends for about five years.',
    ],
    widget: 'exposure',
    action: { kind: 'scroll', label: 'See the photographs', href: '#photography' },
  },
  drone: {
    name: 'DJI Mini 4K',
    kind: 'Photography',
    hue: '#9FC3E6',
    line: 'The newest thing on the desk, bought in December 2026 to take the photography into the air.',
    action: { kind: 'scroll', label: 'See the photographs', href: '#photography' },
  },
  gavel: {
    name: 'The gavel',
    kind: 'Leadership',
    hue: '#F07D6B',
    line: 'Vice President of DJS MUNSOC: a 60-person team, a 15-person core and two conferences.',
    stats: [
      ['130+', 'delegates at DJMUN 2.0, the college’s biggest'],
      ['100+', 'at DJS Youth Summit 2.0'],
      ['₹69,000', 'in prize pools'],
    ],
    facts: ['This is where I learned to get work done through other people.'],
    action: { kind: 'scroll', label: 'See the societies', href: '#people' },
  },
  trophy: {
    name: 'Trophies',
    kind: 'Awards',
    hue: '#F2C14E',
    line: 'Two firsts, a second, a third and a national award, all from the last two years.',
    list: [
      ['Winner', 'Impact Metrics, IIT BHU'],
      ['Winner', 'CoCode Jam'],
      ['3rd', 'DevHacks 2026, Atharva'],
      ['3rd', 'DJS Sanshodhan, research papers'],
      ['National', 'S4DS Chapter of the Year, ICDMAI 2026'],
    ],
  },
  books: {
    name: 'The shelf',
    kind: 'Reading',
    hue: '#8FD6A4',
    line: 'An engineer I look up to told me to read the papers that shaped the field, even the ones beyond me.',
    list: [
      ['2017', '“Attention Is All You Need”, the transformer'],
      ['1950', 'Turing, “Computing Machinery and Intelligence”'],
      ['2016', 'AlphaGo, Go with deep networks and tree search'],
    ],
    facts: ['They led to the question I still work on: **how do we know when a machine is right?**'],
  },
  // One sticky note per monitor, each a thing on the bench right now.
  'note-buoy': {
    name: 'Buoy, glacial lakes',
    kind: 'On the bench',
    hue: '#7FB8F0',
    line: 'A LoRa buoy that warns of glacial lake outburst floods on remote Himalayan lakes. I lead a three-intern team on it at IIT Bombay.',
    facts: ['The link is field-tested. **Powai Lake** trials come next, ahead of a glacial lake deployment.'],
    action: { kind: 'scroll', label: 'Read about the buoy', href: '#rs-break' },
  },
  'note-cubepalm': {
    name: 'CubePalm, hand signs',
    kind: 'On the bench',
    hue: '#F2C14E',
    line: 'Nine finger signs make the whole move alphabet. Raise them at a webcam and the cube turns.',
    facts: ['The two-phase solver, written from scratch, finds a route in about **29 ms**.'],
    action: { kind: 'link', label: 'Try CubePalm', href: 'https://cubepalm.vercel.app' },
  },
  'note-paper': {
    name: 'Mechanism design, paper',
    kind: 'On the bench',
    hue: '#8FD6A4',
    line: 'A paper on solver-certified mechanism design, as lead author. An LLM proposes incentive mechanisms; Z3, SymPy and Lean 4 decide which ones hold.',
    facts: ['With repair, **39 of 39** attempts at literature problems certified, against 31 in one shot.'],
    action: { kind: 'scroll', label: 'Read about it', href: '#rs-prove' },
  },
  mat: {
    name: 'Desk mat',
    kind: 'Football',
    hue: '#F07D6B',
    line: 'Old Trafford, 53.4631° N 2.2913° W. The same mat is under my real keyboard.',
    facts: ['Manchester United and Real Madrid, and both take my weekends.'],
  },
  pin: {
    name: 'Lions Club pin',
    kind: 'Community',
    hue: '#5CC8C4',
    line: 'Ten years with the Lions Club of Bombay Uptown.',
    stats: [
      ['~600', 'eleventh graders a year at the anti-tobacco seminar'],
      ['4,000+', 'students across its seven editions'],
      ['2016', 'the year I started the dental check-up camps'],
      ['2×', 'blood donations a year since I turned 18'],
    ],
  },
  fuel: {
    name: 'Fuel',
    kind: 'Fuel',
    hue: '#9BE15D',
    line: 'Black coffee or a white Monster. Nothing else. Twenty hours with a team of three takes a wall of them.',
    photo: { src: '/photos/me/monster-wall.jpg', alt: 'Jay with his head bowed over folded hands beside a wall of Monster cans stacked by his laptop', w: 1200, h: 1600 },
  },
  // The side walls. Both photographs are CC BY 2.0, from Wikimedia Commons.
  ronaldo: {
    name: 'Cristiano Ronaldo',
    kind: 'Manchester United',
    hue: '#E8433A',
    line: 'Lining up a free kick at Old Trafford against Celtic, 21 October 2008. That December he won the Ballon d’Or as a United player.',
    credit: { by: 'Gordon Flood', href: 'https://commons.wikimedia.org/wiki/File:C_Ronaldo.jpg', license: 'CC BY 2.0', licenseHref: 'https://creativecommons.org/licenses/by/2.0/' },
  },
  ramos: {
    name: 'Sergio Ramos',
    kind: 'Real Madrid',
    hue: '#E6C46A',
    line: 'Real Madrid’s captain with the Undécima, the club’s eleventh European Cup, on the balcony of the Real Casa de Correos in Madrid, 29 May 2016.',
    credit: { by: 'Cristina Cifuentes', href: 'https://commons.wikimedia.org/wiki/File:Sergio_Ramos_desde_el_balc%C3%B3n_de_la_Presidencia_de_la_Comunidad_de_Madrid_con_la_%C3%9Andecima_Copa_de_Europa.jpg', license: 'CC BY 2.0', licenseHref: 'https://creativecommons.org/licenses/by/2.0/' },
  },
  dataverse: {
    name: 'Into the Data-verse',
    kind: 'DataHack 4.0',
    hue: '#E8433A',
    line: 'DataHack 4.0’s theme, painted by the S4DS team onto a wall of comic pages. I chaired the chapter that ran it.',
    facts: ['Two days, offline, with **1,600+ registrations** and a record **₹1,50,000** prize pool.'],
    action: { kind: 'scroll', label: 'See the societies', href: '#people' },
  },
  stanlee: {
    name: 'With great power',
    kind: 'Stan Lee',
    hue: '#F2C14E',
    line: '“With great power there must also come great responsibility.” Stan Lee wrote it for Amazing Fantasy #15 in 1962, the comic that introduced Spider-Man.',
  },
  keyboard: { name: 'Keyboard. Click to open the console' },
  lamp: { name: 'Lamp. Click to switch it' },
  window: {
    name: 'Mumbai, right now',
    kind: 'The window',
    hue: '#9FC3E6',
    line: 'The view out of a high window in Worli, on Mumbai time. The sky, the sun going down over the sea, the moon in its real phase and which windows are lit all follow the clock here, so it is never quite the same view twice.',
    facts: [
      'Across the bay, the **Bandra–Worli Sea Link** lights up after dark, as the real one does.',
      'Every click sends a plane in to land, north of Bandra.',
    ],
  },
  clock: {
    name: 'Mumbai time',
    kind: 'The clock',
    hue: '#E8433A',
    line: 'The clock keeps Mumbai time, and so does the room: the window’s sky, the lit windows across the bay and the lamp all follow it.',
    facts: ['India runs on one time zone, UTC+5:30, with no daylight saving.'],
  },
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
  { label: 'Contact', href: '#contact' },
];

export const SOCIALS = [
  { label: 'GitHub', link: PERSON.links.github },
  { label: 'LinkedIn', link: PERSON.links.linkedin },
  { label: 'ORCID', link: PERSON.links.orcid },
  { label: 'CubePalm', link: PERSON.links.cubepalm },
  { label: 'Resume (PDF)', link: PERSON.resume },
];

// ─── Societies and hackathons (between Research and Photography) ─────────────
// Captions say only what the photo shows plus figures already on this page.
// Rows are laid out as given; `ar` is width / height.
// Three groups, each with one lead photo and the rest in rows under it.
// The figures are the ones in EXPERIENCE and the trophies.
export const PEOPLE = {
  title: 'Societies and hackathons',
  lede: 'Most of what I know about getting work done through other people comes from these rooms.',
  groups: [
    {
      id: 's4ds',
      name: 'DJS S4DS',
      role: 'Chairperson, 2025 to 2026',
      line: 'The college’s data science society: 170 members, taken over with no funding, and national Chapter of the Year by the end of it.',
      figures: [['1,600+', 'registrations for DataHack 4.0'], ['₹1,50,000', 'its prize pool, a record'], ['40', 'teams on site for two days']],
      lead: { src: '/photos/people/datahack-team.webp', ar: 4 / 3, alt: 'About fifty students grinning in front of the DataHack 4.0 banner', title: 'DataHack 4.0, the S4DS team', caption: 'Two days, offline, with explainable AI as a track for the first time at the college.' },
      rows: [[
        { src: '/photos/people/dataverse-wall.webp', ar: 3 / 2, alt: 'A hand-painted Spider-Man on a wall of comic pages under the banner Into the Data-verse', title: 'Into the Data-verse', caption: 'DataHack 4.0’s theme, painted by the team onto a wall of comic pages.' },
        { src: '/photos/people/datahack-core.webp', ar: 3 / 2, alt: 'Jay in a Spider-Man shirt and DataHack lanyard, with the core team waving from the sofas behind him', title: 'DataHack 4.0, the core team', caption: 'The room the hackathon was run from. A sponsor pulled out days before; the budget had already allowed for it.' },
        { src: '/photos/people/datahack-letters.webp', ar: 3 / 2, alt: 'A crowd of participants holding up the painted letters of DATAHACK 4.0', title: 'Letters up', caption: '40 teams on site, with mentors and a Deutsche Bank VP on the jury.' },
      ], [
        { src: '/photos/people/datahack-opening.webp', ar: 2 / 3, alt: 'Jay in a grey blazer speaking into a microphone at a lectern', title: 'Opening DataHack 4.0', caption: 'Chairperson, at the lectern on day one.' },
        { src: '/photos/people/warren-team.webp', ar: 4 / 3, alt: 'A group of students posing under red light in front of a horror-themed wall called Warren’s Case Files', title: 'Warren’s Case Files', caption: 'A horror-themed case wall, with the people who built it.' },
        { src: '/photos/people/warren-wall.webp', ar: 4 / 3, alt: 'Warren’s Case Files: newspaper clippings, photos and red string pinned under Annabelle, Bathsheba, Valak and Crooked Man', title: 'The wall itself', caption: 'Clippings, photos and red string, all by hand.' },
        { src: '/photos/people/s4ds-field.webp', ar: 3 / 4, alt: 'The S4DS team holding the society’s flag on the field at the college sports day', title: 'S4DS, sports day', caption: 'The chapter with its flag on the college sports day.' },
      ]],
    },
    {
      id: 'munsoc',
      name: 'DJS MUNSOC',
      role: 'Vice President, 2025 to 2026',
      line: 'The Model United Nations society: a 60-person team, a 15-person core and two conferences in a year.',
      figures: [['230+', 'delegates across the two'], ['₹69,000', 'in prize pools'], ['60', 'people on the team']],
      lead: { src: '/photos/people/munsoc-podium.webp', ar: 3 / 2, alt: 'Jay smiling at a podium with a microphone, wearing a DJS MUNSOC lanyard', title: 'DJS MUNSOC, Vice President', caption: 'DJMUN 2.0: 130+ delegates and a ₹44,000 prize pool, the biggest MUN the college has hosted.' },
      rows: [[
        { src: '/photos/people/munsoc-address.webp', ar: 3 / 2, alt: 'Jay in a grey blazer addressing the room with a microphone', title: 'Addressing the delegates', caption: 'DJS MUNSOC: a 60-person team and a 15-person core behind two conferences.' },
        { src: '/photos/people/munsoc-team.webp', ar: 3 / 2, alt: 'Seven members of the MUNSOC organising team in kurtas, hands joined and raised', title: 'The organising team', caption: 'DJS Youth Summit 2.0 and DJMUN 2.0: 230+ delegates between them.' },
        { src: '/photos/people/munsoc-awards.webp', ar: 3 / 2, alt: 'Trophies lined up on a table, with the secretariat seated around it', title: 'The awards table', caption: '₹69,000 in prize pools across the two conferences.' },
        { src: '/photos/people/munsoc-secretariat.webp', ar: 3 / 2, alt: 'About fifteen MUNSOC members in suits posed in two rows', title: 'MUNSOC, in formals', caption: 'The team that ran the college’s biggest MUN yet.' },
      ]],
    },
    {
      id: 'hackathons',
      name: 'DevHacks and Aavishkar',
      role: 'Competing, 2025 to 2026',
      line: 'Third place at DevHacks 2026 after 24 hours of building, and through the college and Zonal rounds of Aavishkar with the hunger research.',
      lead: { src: '/photos/people/devhacks.webp', ar: 16 / 9, alt: 'Jay and his teammates holding a DevHacks prize cheque at Atharva University, with the organisers', title: 'DevHacks 2026, Team Random Deforest', caption: '24 hours at Atharva University, AI/ML track: federated training that does not wait for slow clients or trust malicious ones.' },
      beside: { src: '/photos/people/aavishkar.webp', ar: 3 / 4, alt: 'Jay and three teammates posing in a yellow Aavishkar 2025–26 photo frame', title: 'Aavishkar 2025–26', caption: 'The University of Mumbai’s research convention.' },
    },
  ],
};

// The buoy's 63-byte LoRa packet, field by field, for Fig. 3 in Research.
// As the firmware's aqs_common.h lays it out (static_asserts 14 + 33, tag 16). Bytes must sum to 63.
export const BUOY_PACKET = [
  { name: 'Header', bytes: 14, text: 'Version, buoy ID, boot count, packet counter and a fresh random salt. Sent in the clear but authenticated, and the 12-byte nonce is built from it, so no nonce is ever reused.' },
  { name: 'Sealed reading', bytes: 33, text: 'Up to three water temperatures at depth, air pressure and temperature, and a GPS fix, as fixed-point integers encrypted with AES-256-GCM. Nothing on the air is readable without the key.' },
  { name: 'Tag', bytes: 16, text: 'The 16-byte GCM tag. Change one bit anywhere in the packet and the receiver rejects it.' },
];

// The published paper, for the citation in Research and the page's metadata.
export const PUBLICATION = {
  title: 'Multi-Modal AI Architecture for Detecting Hunger Blindness in Neurodivergent Individuals',
  authors: ['A. Patel', 'J. M. Guri', 'A. Singh', 'B. Naik', 'K. Srivastava', 'P. Jadhav'],
  journal: 'Journal of Intelligent Decision Making and Information Science',
  volume: '3',
  issue: '18s',
  year: 2026,
  pages: '644–661',
  url: 'https://jidmis.org/index.php/jidmis/article/view/5750',
  project: 'hunger',
  cite:
    'Patel, A., Guri, J. M., Singh, A., Naik, B., Srivastava, K., & Jadhav, P. (2026). Multi-Modal AI Architecture for Detecting Hunger Blindness in Neurodivergent Individuals. Journal of Intelligent Decision Making and Information Science, 3(18s), 644–661.',
};

// The same paper as BibTeX, built from PUBLICATION so the two never disagree.
// 'J. M. Guri' becomes 'Guri, J. M.'; an en dash in the pages becomes '--'.
export const BIBTEX = (() => {
  const p = PUBLICATION;
  const authors = p.authors.map((a) => { const w = a.split(' '); return `${w.pop()}, ${w.join(' ')}`; }).join(' and ');
  const key = `${p.authors[0].split(' ').pop().toLowerCase()}${p.year}${p.project}`;
  return [
    `@article{${key},`,
    `  title = {${p.title}},`,
    `  author = {${authors}},`,
    `  journal = {${p.journal}},`,
    `  volume = {${p.volume}},`,
    `  number = {${p.issue}},`,
    `  pages = {${p.pages.replace('–', '--')}},`,
    `  year = {${p.year}},`,
    `  url = {${p.url}}`,
    '}',
  ].join('\n');
})();

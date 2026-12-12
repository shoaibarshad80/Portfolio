/* ─────────────────────────────────────────────────────────────────────────────
   GitHub repos → project cards (v37).

   The /projects page shows the admin-curated case studies FIRST, then every
   other public repo synced live from the GitHub API (useGithubRepos hook).
   This module holds:

     · GH_USER          — fallback username; the live username is derived from
                          personal.github (admin-editable via /admin → Content).
     · SEED_REPOS       — a baked snapshot of the user's public repos, fetched
                          live from the GitHub API on 2026-12-12 for account
                          shoaibarshad80 (the account formerly known as
                          shabii804, now renamed). Keeps the archive full when
                          the API is rate-limited / offline. The hook refreshes
                          it live and caches for 30 min (same recipe as
                          GitHubActivity).
     · mapGithubRepos  — pure mapper: raw GitHub API repos → ProjectCard-shape
                         objects (deduped against the curated list, profile
                         README repo and forks excluded).
   ──────────────────────────────────────────────────────────────────────────── */

export const GH_USER = "shoaibarshad80";

/* Derive the GitHub username from the admin-editable profile URL
   (personal.github). Falls back to GH_USER when the URL is unset/malformed. */
export function ghUsernameFromUrl(url, fallback = GH_USER) {
  const m = String(url || "").match(/github\.com\/([A-Za-z0-9-]+)/);
  return m ? m[1] : fallback;
}

/* GitHub's official language colors — accents for the synced cards. */
export const LANG_HEX = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Dart: "#00B4AB",
  Python: "#3572A5",
  PHP: "#4F5D95",
  Shell: "#89e051",
};

/* Repos that are NOT projects: profile-README repos (old + new account name)
   and any fork. */
const NON_PROJECT_REPOS = new Set(["shoaibarshad80", "shabii804"]);

/* Hand-polished display titles for repos whose names are abbreviations or
   have casing quirks. Everything else goes through prettifyRepoName(). */
const TITLE_OVERRIDES = {
  "Portfolio": "Portfolio (This Site)",
  "FlutterTasks": "Flutter Tasks",
  "pulse-tech": "Pulse Tech",
  "coparete": "Coparete",
  "School-Mangment-System-app": "School Management App (TS)",
  "Spend-Smart": "Spend Smart (Flutter)",
  "card": "Business Card Site",
  "keybord": "Keybord",
  "Calculor": "Calculor",
  "Prlor": "Prlor",
  "Fashion-Web": "Fashion Web — LuxeHer",
  "E-Shop-Website": "E-Shop Website",
  "Nexus-project": "Nexus Project",
  "Background-Color-change": "Background Color Changer",
  "Digital-clock": "Digital Clock",
  "Hospital-Management-System": "Hospital Management System (C++)",
  "Student-Managment-in-Java-GUI-using-OOP": "Student Management — Java GUI (OOP)",
  "School-Mangment-System-C-": "School Management System (C++)",
  "Ludo-browser": "Ludo Royale — Browser Game",
  "Converter-tool": "PrivyPDF — PDF Toolkit",
  "expense-tracker-web": "Expense Tracker (Full-Stack)",
  "Multithreaded-System-Health-Monitoring-": "System Health Monitor (Multithreaded)"
};

export function prettifyRepoName(name) {
  return (
    TITLE_OVERRIDES[name] ||
    name
      .replace(/[-_]+/g, " ")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/* ─── Baked snapshot (sort=pushed) ────────────────────────────────────────── */
export const SEED_REPOS = [
  {
    "name": "Portfolio",
    "description": "Personal portfolio of Shoaib Arshad - full-stack developer. React 19 + Vite with a 3D hero, AI chatbot, admin CMS and live GitHub activity.",
    "language": "JavaScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "https://portfolio-nu-two-x4gg3afb9u.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/Portfolio",
    "topics": [
      "portfolio",
      "react",
      "tailwindcss",
      "threejs",
      "vite"
    ],
    "pushed_at": "2026-12-12T11:01:20Z",
    "created_at": "2026-06-13T09:59:10Z",
    "fork": false
  },
  {
    "name": "shoaibarshad80",
    "description": "GitHub profile - Shoaib Arshad, BS Software Engineering student (Riphah International University, Islamabad). Full-stack web, Java desktop and Flutter mobile developer.",
    "language": "Python",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/shoaibarshad80",
    "topics": [
      "developer-profile",
      "github-profile",
      "github-stats",
      "portfolio",
      "profile-readme"
    ],
    "pushed_at": "2026-12-12T05:40:55Z",
    "created_at": "2026-10-15T16:40:22Z",
    "fork": false
  },
  {
    "name": "Spend-Smart",
    "description": "Expense tracker app built with Flutter and Dart — budgets, spending insights, clean navigation",
    "language": "Dart",
    "stargazers_count": 3,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/Spend-Smart",
    "topics": [
      "dart",
      "expense-tracker",
      "flutter",
      "mobile-app",
      "supabase"
    ],
    "pushed_at": "2026-12-11T16:31:54Z",
    "created_at": "2026-10-11T19:28:50Z",
    "fork": false
  },
  {
    "name": "FlutterTasks",
    "description": "Mobile Application Development university coursework - a collection of Flutter mini-apps (login form, multi-screen navigation, resume app, animated restaurant menu, widget practice).",
    "language": "JavaScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/FlutterTasks",
    "topics": [
      "coursework",
      "dart",
      "flutter",
      "mobile-app",
      "university"
    ],
    "pushed_at": "2026-12-10T21:07:32Z",
    "created_at": "2026-10-09T07:39:49Z",
    "fork": false
  },
  {
    "name": "Ludo-browser",
    "description": "Ludo Royale - premium browser Ludo game: play vs Computer, Pass & Play offline, or Online in rooms with bets and emotes. Next.js + TypeScript, installable PWA.",
    "language": "TypeScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/Ludo-browser",
    "topics": [
      "game",
      "ludo",
      "multiplayer",
      "nextjs",
      "pwa",
      "typescript",
      "websocket"
    ],
    "pushed_at": "2026-12-10T17:55:28Z",
    "created_at": "2026-11-15T17:36:01Z",
    "fork": false
  },
  {
    "name": "Converter-tool",
    "description": "PrivyPDF - 32 privacy-first PDF tools that run 100% in your browser. No uploads, no accounts, no tracking. Offline-capable PWA in 7 languages.",
    "language": "HTML",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "https://converter-tool-blond.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/Converter-tool",
    "topics": [
      "nextjs",
      "offline-tools",
      "pdf",
      "privacy",
      "pwa",
      "typescript"
    ],
    "pushed_at": "2026-12-09T16:25:09Z",
    "created_at": "2026-11-07T19:16:45Z",
    "fork": false
  },
  {
    "name": "School-Mangment-System-C-",
    "description": "🎓 A C++ Console-Based Student Management System using structures and basic PF concepts — Add, Update, Delete, and View Student Records.",
    "language": "C++",
    "stargazers_count": 5,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/School-Mangment-System-C-",
    "topics": [
      "console-application",
      "cpp",
      "structures",
      "student-management"
    ],
    "pushed_at": "2026-12-08T12:16:11Z",
    "created_at": "2025-10-25T19:47:35Z",
    "fork": false
  },
  {
    "name": "Student-Managment-in-Java-GUI-using-OOP",
    "description": "A Java GUI-based School Management System built using Object-Oriented Programming (OOP) concepts. It allows adding, updating, deleting, and viewing student records with a clean and interactive interface.",
    "language": "Java",
    "stargazers_count": 5,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/Student-Managment-in-Java-GUI-using-OOP",
    "topics": [
      "gui",
      "java",
      "oop",
      "student-management",
      "swing"
    ],
    "pushed_at": "2026-12-08T12:16:00Z",
    "created_at": "2025-10-25T21:25:22Z",
    "fork": false
  },
  {
    "name": "Digital-clock",
    "description": "Digital clock web app built with plain HTML, CSS and JavaScript - live time updates every second with a 12-hour / 24-hour format switch.",
    "language": "JavaScript",
    "stargazers_count": 4,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/Digital-clock",
    "topics": [
      "beginner-project",
      "clock",
      "css",
      "html",
      "javascript"
    ],
    "pushed_at": "2026-12-08T12:15:50Z",
    "created_at": "2026-01-05T14:16:02Z",
    "fork": false
  },
  {
    "name": "Background-Color-change",
    "description": "A beginner-friendly web project: click a colored box and the page background changes to that color - built with plain HTML, CSS and JavaScript (DOM + events practice).",
    "language": "CSS",
    "stargazers_count": 4,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/Background-Color-change",
    "topics": [
      "beginner-project",
      "css",
      "dom-manipulation",
      "html",
      "javascript"
    ],
    "pushed_at": "2026-12-08T12:15:40Z",
    "created_at": "2026-01-30T12:57:20Z",
    "fork": false
  },
  {
    "name": "expense-tracker-web",
    "description": "A full-stack expense tracking application with React frontend and Node.js/Express backend. Features include budget management, expense categorization, analytics dashboard, voice input, bill scanning, smart advice, and notifications. Uses MSSQL for data storage.",
    "language": "JavaScript",
    "stargazers_count": 1,
    "forks_count": 0,
    "homepage": "https://expense-tracker-web-liard.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/expense-tracker-web",
    "topics": [
      "expense-tracker",
      "express",
      "mssql",
      "nodejs",
      "react"
    ],
    "pushed_at": "2026-12-08T12:15:30Z",
    "created_at": "2026-04-29T05:05:27Z",
    "fork": false
  },
  {
    "name": "Calculor",
    "description": "Free online calculator hub built with Next.js - age, BMI, GPA/CGPA, EMI, percentage, discount, salary, compound interest and date-difference calculators in one fast, SEO-friendly web app.",
    "language": "TypeScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "https://calculor-xi.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/Calculor",
    "topics": [
      "calculator",
      "nextjs",
      "react",
      "tailwindcss",
      "typescript",
      "web-app"
    ],
    "pushed_at": "2026-12-08T12:15:20Z",
    "created_at": "2026-09-17T10:33:14Z",
    "fork": false
  },
  {
    "name": "coparete",
    "description": "Minhas Enterprises - corporate website with a full CMS admin panel for a tech company (ERP, AI, POS, school management, desktop apps). Next.js 16 + Prisma + Supabase-ready.",
    "language": "TypeScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/coparete",
    "topics": [
      "cms",
      "corporate-website",
      "nextjs",
      "prisma",
      "tailwindcss",
      "typescript"
    ],
    "pushed_at": "2026-12-08T12:15:09Z",
    "created_at": "2026-10-15T16:04:27Z",
    "fork": false
  },
  {
    "name": "pulse-tech",
    "description": "PulseTech - premium mobile accessories & smart wearables storefront: 53+ products, cart, wishlist, deals and order tracking. Pure HTML/CSS/JS, no build step.",
    "language": "HTML",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/pulse-tech",
    "topics": [
      "css",
      "ecommerce",
      "html",
      "javascript",
      "static-site",
      "storefront"
    ],
    "pushed_at": "2026-12-08T12:14:59Z",
    "created_at": "2026-10-15T17:40:37Z",
    "fork": false
  },
  {
    "name": "School-Mangment-System-app",
    "description": "School Management System web app with 28 modules - students, teachers, fees, attendance, exams, results, library, transport, hostel, inventory and offline AI insights. Next.js + Prisma.",
    "language": "TypeScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/School-Mangment-System-app",
    "topics": [
      "dashboard",
      "nextjs",
      "offline",
      "prisma",
      "school-management",
      "typescript"
    ],
    "pushed_at": "2026-12-08T12:14:39Z",
    "created_at": "2026-10-15T16:10:31Z",
    "fork": false
  },
  {
    "name": "Multithreaded-System-Health-Monitoring-",
    "description": "Operating Systems course project - multithreaded system health monitoring with Tkinter dashboard, SQLite history, threshold alerts and Gmail email notifications (Python, psutil, threading, mutex synchronization)",
    "language": "Python",
    "stargazers_count": 0,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/Multithreaded-System-Health-Monitoring-",
    "topics": [
      "monitoring",
      "multithreading",
      "psutil",
      "python",
      "sqlite",
      "tkinter"
    ],
    "pushed_at": "2026-12-08T12:14:29Z",
    "created_at": "2026-11-30T17:05:18Z",
    "fork": false
  },
  {
    "name": "keybord",
    "description": "TypeMaster - professional typing practice web app: 10 progressive levels, 6 practice modes, challenges, a 4-style sound engine, mistake analysis and printable certificates. Next.js + Tailwind + shadcn/ui.",
    "language": "TypeScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "https://keybord-teal.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/keybord",
    "topics": [
      "nextjs",
      "react",
      "shadcn-ui",
      "tailwindcss",
      "typescript",
      "typing"
    ],
    "pushed_at": "2026-12-08T12:14:20Z",
    "created_at": "2026-10-02T21:48:21Z",
    "fork": false
  },
  {
    "name": "card",
    "description": "Employee ID Card Maker - a single-page browser tool to design, export as PNG and print employee ID cards. No backend, deployable to Vercel.",
    "language": "HTML",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "https://mrprofessinals.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/card",
    "topics": [
      "css",
      "html",
      "id-card-generator",
      "javascript",
      "vercel"
    ],
    "pushed_at": "2026-12-08T12:14:10Z",
    "created_at": "2026-10-09T18:11:28Z",
    "fork": false
  },
  {
    "name": "E-Shop-Website",
    "description": "A desktop eCommerce frontend built with React and Bootstrap, implementing pixel-perfect UI from Figma design. Includes Home, Product Listing, and Product Details pages with basic interactivity.",
    "language": "JavaScript",
    "stargazers_count": 4,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/E-Shop-Website",
    "topics": [
      "bootstrap",
      "ecommerce",
      "figma",
      "react",
      "vite"
    ],
    "pushed_at": "2026-12-08T12:13:51Z",
    "created_at": "2026-04-11T13:15:52Z",
    "fork": false
  },
  {
    "name": "Fashion-Web",
    "description": "LuxeHer is a luxury fashion e-commerce website offering stylish clothing, handbags, and accessories for modern women. Featuring a beautiful feminine design, wishlist, shopping cart, product filtering, and responsive shopping experience, LuxeHer helps customers discover and purchase fashion effortlessly.",
    "language": "HTML",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "https://fashion-web-seven-peach.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/Fashion-Web",
    "topics": [
      "css",
      "ecommerce",
      "fashion",
      "html",
      "javascript",
      "storefront"
    ],
    "pushed_at": "2026-12-08T12:13:42Z",
    "created_at": "2026-06-14T17:34:55Z",
    "fork": false
  },
  {
    "name": "Hospital-Management-System",
    "description": "C++ Hospital Management System using Data Structures",
    "language": "C++",
    "stargazers_count": 5,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/Hospital-Management-System",
    "topics": [
      "console-application",
      "cpp",
      "data-structures",
      "hospital",
      "oop"
    ],
    "pushed_at": "2026-12-08T12:13:21Z",
    "created_at": "2025-12-15T19:40:25Z",
    "fork": false
  },
  {
    "name": "Nexus-project",
    "description": "Business Nexus - entrepreneurs & investors platform (internship project): role-based dashboards, deals, document chamber, chat, calendar, video calls and payments. React + Vite + TypeScript.",
    "language": "TypeScript",
    "stargazers_count": 4,
    "forks_count": 0,
    "homepage": "https://nexus-project-by-shoaib.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/Nexus-project",
    "topics": [
      "investors",
      "platform",
      "react",
      "tailwindcss",
      "typescript",
      "vite"
    ],
    "pushed_at": "2026-12-08T12:12:59Z",
    "created_at": "2026-04-11T12:39:02Z",
    "fork": false
  },
  {
    "name": "Prlor",
    "description": "Nisho's Salon AI - luxury beauty salon website with online booking, AI chatbot, bridal portfolio and a full admin CMS (Next.js + Prisma + Supabase).",
    "language": "TypeScript",
    "stargazers_count": 2,
    "forks_count": 0,
    "homepage": "https://ashajan.vercel.app",
    "html_url": "https://github.com/shoaibarshad80/Prlor",
    "topics": [
      "admin-dashboard",
      "booking",
      "chatbot",
      "nextjs",
      "prisma",
      "salon"
    ],
    "pushed_at": "2026-12-08T12:12:50Z",
    "created_at": "2026-07-13T05:59:17Z",
    "fork": false
  },
  {
    "name": "School-Mangment-System-Mini-FYP-",
    "description": "School Management System is a Java Swing-based desktop application like mini LMS developed as a Software Engineering 3rd Semester project. It provides role-based dashboards for Admins, Teachers, and Students to manage attendance, marks, fees, and profiles efficiently in a secure and user-friendly interface.",
    "language": "Java",
    "stargazers_count": 5,
    "forks_count": 0,
    "homepage": "",
    "html_url": "https://github.com/shoaibarshad80/School-Mangment-System-Mini-FYP-",
    "topics": [
      "csv",
      "desktop-application",
      "java",
      "oop",
      "school-management",
      "swing"
    ],
    "pushed_at": "2026-12-08T12:12:40Z",
    "created_at": "2025-12-16T08:57:23Z",
    "fork": false
  }
];

/* ─── v34 — settings-aware pipeline (pure, unit-tested) ─────────────────────
   applyRepoSettings: raw repos → visible, override-applied cards + pinned set.
   orderArchive:      pinned curated → rest curated → pinned repos → rest repos,
                      with display numbering following the final order. With no
                      pins this is byte-identical to the v32 ordering. */
const norm = (s) => String(s || "").toLowerCase();

export function applyRepoSettings(ghRaw, curatedUrls, settings) {
  const hidden = new Set(
    (Array.isArray(settings?.hiddenRepos) ? settings.hiddenRepos : []).map(norm)
  );
  const pinnedSet = new Set(
    (Array.isArray(settings?.pinnedRepos) ? settings.pinnedRepos : []).map(norm)
  );
  const ovRaw =
    settings?.repoOverrides && typeof settings.repoOverrides === "object"
      ? settings.repoOverrides
      : {};
  const overrides = {};
  for (const [k, v] of Object.entries(ovRaw)) {
    if (v && typeof v === "object") overrides[norm(k)] = v;
  }

  const visible = (Array.isArray(ghRaw) ? ghRaw : []).filter(
    (r) => r?.name && !hidden.has(norm(r.name))
  );
  const cards = mapGithubRepos(visible, curatedUrls).map((p) => {
    const o = overrides[norm(p.repoName)];
    if (!o) return p;
    return {
      ...p,
      title: o.title?.trim() || p.title,
      tagline: o.description?.trim() || p.tagline,
      description: o.description?.trim() || p.description,
    };
  });
  return { cards, pinnedSet };
}

export function orderArchive(projects, ghCards, pinnedSet) {
  const pinned = pinnedSet instanceof Set ? pinnedSet : new Set();
  const isPinnedRepo = (p) => pinned.has(norm(p.repoName));
  return [
    ...projects.filter((p) => p.pinned),
    ...projects.filter((p) => !p.pinned),
    ...ghCards.filter(isPinnedRepo),
    ...ghCards.filter((p) => !isPinnedRepo(p)),
  ].map((p, i) => ({
    ...p,
    pinned: p.source === "github" ? isPinnedRepo(p) : !!p.pinned,
    num: String(i + 1).padStart(2, "0"), // display numbering follows the final order
  }));
}

/* ─── Mapper: raw GitHub API repos → ProjectCard-shape objects ─────────────
   curatedUrls: Set of lowercase github URLs already presented as case
   studies — those repos are skipped so nothing appears twice. */

/* v40 — real pictures for the GitHub archive, extracted from the repos
   themselves (in-repo screenshots / README imagery) and from live-deployment
   captures, processed into public/screenshots/gh-*.webp. Cards for repos
   without any extractable imagery keep their designed art panel — honest
   fallback for console-only C++/Java projects. */
export const REPO_SHOTS = {
  "Ludo-browser": ["gh-ludo.webp"],           // LUDO STAR menu capture (final-menu.png in-repo)
  "coparete": ["gh-coparete.webp"],            // admin dashboard screenshot (download/ in-repo)
  "Converter-tool": ["gh-converter.webp"],     // live site capture
  "keybord": ["gh-keybord.webp"],              // live TypeMaster capture
  "card": ["gh-card.webp"],                    // live Employee ID Card Maker capture
  "Calculor": ["gh-calculor.webp"],            // live calculator capture
  "Nexus-project": ["gh-nexus.webp"],          // live Business Nexus capture
  "Prlor": ["gh-prlor.webp"],                  // live Nisho's Salon capture
  "expense-tracker-web": ["gh-expense.webp"],  // hero_mockup.png in-repo (site 404s)
  "pulse-tech": ["gh-pulse.webp"],             // Assets/hero-bg-custom.png in-repo
  "Fashion-Web": ["gh-fashion.webp"],          // hero image in-repo (site 404s)
  "Background-Color-change": ["gh-bgchange.webp"], // live capture — the app IS the swatches
  "Spend-Smart": ["gh-spendsmart-app.webp"],   // assets/images/auth_bg.png in-repo (Flutter app)
};

export function mapGithubRepos(rawRepos, curatedUrls) {
  const curated = curatedUrls instanceof Set ? curatedUrls : new Set(curatedUrls || []);
  const seen = new Set();
  const out = [];

  for (const r of Array.isArray(rawRepos) ? rawRepos : []) {
    if (!r?.name || r.fork || NON_PROJECT_REPOS.has(r.name)) continue;
    const url = (r.html_url || `https://github.com/${GH_USER}/${r.name}`).replace(/\/$/, "").toLowerCase();
    if (curated.has(url) || seen.has(url)) continue;
    seen.add(url);

    const title = prettifyRepoName(r.name);
    const language = r.language || "Code";
    const stack = [language, ...(r.topics || [])].filter(Boolean).slice(0, 5);
    const year = (r.created_at || "").slice(0, 4) || "";
    const desc = (r.description || "").trim();

    out.push({
      id: `gh-${r.name.toLowerCase().replace(/[^a-z0-9-]/g, "-")}`,
      num: null, // assigned by the consumer (continues after the curated ones)
      repoName: r.name, // v34 — stable key for admin pin/hide/override settings
      title,
      subtitle: `${language} · synced from GitHub`,
      tagline: desc || `${title} — ${language} build, straight from GitHub.`,
      description: desc || `${title} is a public repository on GitHub. Open the source to browse the code, commits and history.`,
      date: year,
      badge: (r.stargazers_count || 0) > 0 ? `★ ${r.stargazers_count} · GitHub` : "GitHub",
      live: r.homepage || null,
      github: r.html_url,
      accentHex: LANG_HEX[language] || "#818cf8",
      stack,
      features: [],
      details: [],
      impact: [],
      screenshots: REPO_SHOTS[r.name] || [],
      caseStudy: null,
      source: "github",
      ghMeta: {
        stars: r.stargazers_count || 0,
        forks: r.forks_count || 0,
        language,
        pushedAt: r.pushed_at || null,
        topics: r.topics || [],
        url: r.html_url,
      },
    });
  }
  return out;
}

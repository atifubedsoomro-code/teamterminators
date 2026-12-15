import type { PortfolioProject, ProjectCategory, PublicProfile } from '../types';

export const DEMO_STORY_COUNT = 5;
export const DEMO_PROJECTS_PER_DEVELOPER = 5;

interface DemoProjectSeed {
  title: string;
  tagline: string;
  category: ProjectCategory;
  liveUrl: string;
  techStack: string[];
  impactMetric: string;
}

interface DemoPersonSeed {
  fullName: string;
  codename: string;
  specialty: string;
  tagline: string;
  skills: string[];
  location: string;
  accent: string;
  photoURL: string;
  projects: DemoProjectSeed[];
}

const DEMO_PEOPLE: DemoPersonSeed[] = [
  {
    fullName: 'Atif Ubed',
    codename: 'Team Lead',
    specialty: 'Systems & 3D Architecture',
    tagline: 'Builds fast web platforms, interactive 3D worlds, and resilient tools.',
    skills: ['Three.js', 'TypeScript', 'React', 'Architecture', 'Node.js'],
    location: 'Sukkur, Pakistan',
    accent: '#00F0FF',
    photoURL: '/src/assets/images/avatar_atif_ubed_1797172737914.jpg',
    projects: [
      {
        title: 'Three.js Examples Lab',
        tagline: 'Live collection of interactive WebGL scenes, shaders, and 3D physics demos.',
        category: '3D & Spatial',
        liveUrl: 'https://threejs.org/examples/',
        techStack: ['Three.js', 'WebGL', 'GLSL'],
        impactMetric: '60 FPS browser 3D rendering',
      },
      {
        title: 'Three.js Scene Editor',
        tagline: 'Browser-based 3D scene composer for lighting, materials, and geometry.',
        category: '3D & Spatial',
        liveUrl: 'https://threejs.org/editor/',
        techStack: ['Three.js', 'TypeScript', 'WebGL2'],
        impactMetric: 'Real-time viewport editing',
      },
      {
        title: 'Excalidraw System Canvas',
        tagline: 'Fast collaborative whiteboard for sketching product flows and system diagrams.',
        category: 'Developer Tools',
        liveUrl: 'https://excalidraw.com',
        techStack: ['React', 'Canvas API', 'TypeScript'],
        impactMetric: 'Instant zero-setup sketching',
      },
      {
        title: 'Mermaid Live Diagrams',
        tagline: 'Turn plain text into clean flowcharts, architecture maps, and sequence charts.',
        category: 'Developer Tools',
        liveUrl: 'https://mermaid.live',
        techStack: ['TypeScript', 'SVG', 'Mermaid'],
        impactMetric: 'Live diagram preview',
      },
      {
        title: 'OpenStreetMap Atlas',
        tagline: 'Interactive global map explorer built on open geographic vector data.',
        category: 'Web Application',
        liveUrl: 'https://www.openstreetmap.org',
        techStack: ['Web Maps', 'Vector Tiles', 'Open Data'],
        impactMetric: 'Worldwide live map layers',
      },
    ],
  },
  {
    fullName: 'Ayesha Khan',
    codename: 'Pixel',
    specialty: '3D & Spatial Graphics',
    tagline: 'Designs smooth WebGL worlds, shaders, and interactive visual motion.',
    skills: ['WebGL', 'Three.js', 'GLSL', 'WebXR'],
    location: 'Karachi, Pakistan',
    accent: '#FF2A6D',
    photoURL: '',
    projects: [
      {
        title: 'Three.js Studio Portal',
        tagline: 'Showcase hub for modern browser 3D showcases, products, and worlds.',
        category: '3D & Spatial',
        liveUrl: 'https://threejs.org/',
        techStack: ['Three.js', 'JavaScript', 'WebGL'],
        impactMetric: 'Cross-device GPU pipeline',
      },
      {
        title: 'WebGL Samples Showcase',
        tagline: 'Interactive graphics experiments demonstrating fluid, reflections, and post-FX.',
        category: '3D & Spatial',
        liveUrl: 'https://webglsamples.org/',
        techStack: ['WebGL', 'GLSL', 'Shaders'],
        impactMetric: 'Native GPU shader demos',
      },
      {
        title: 'p5.js Creative Lab',
        tagline: 'Interactive generative art, physics motion, and creative coding examples.',
        category: '3D & Spatial',
        liveUrl: 'https://p5js.org/examples/',
        techStack: ['p5.js', 'Canvas', 'Creative Code'],
        impactMetric: 'Interactive canvas sketches',
      },
      {
        title: 'A-Frame WebXR Gallery',
        tagline: 'Lightweight virtual reality and 3D room experiences directly in the browser.',
        category: '3D & Spatial',
        liveUrl: 'https://aframe.io/examples/',
        techStack: ['A-Frame', 'WebXR', 'Three.js'],
        impactMetric: 'VR-ready web scenes',
      },
      {
        title: 'Interactive Web Experiments',
        tagline: 'Playful physics, spatial particles, and browser interaction studies.',
        category: 'Web Application',
        liveUrl: 'https://mrdoob.com/',
        techStack: ['HTML5', 'WebGL', 'Motion'],
        impactMetric: 'Zero-install web toys',
      },
    ],
  },
  {
    fullName: 'Bilal Ahmed',
    codename: 'Cipher',
    specialty: 'Cybersecurity & App Safety',
    tagline: 'Tests systems early, protects user data, and keeps logins tight.',
    skills: ['App Security', 'JWT', 'TLS', 'Linux', 'Auditing'],
    location: 'Lahore, Pakistan',
    accent: '#34D399',
    photoURL: '',
    projects: [
      {
        title: 'CyberChef Data Lab',
        tagline: 'Browser workbench for encoding, hashing, encryption, and packet inspection.',
        category: 'Cybersecurity',
        liveUrl: 'https://gchq.github.io/CyberChef/',
        techStack: ['Web Crypto', 'Security', 'Client-Side'],
        impactMetric: '300+ instant security ops',
      },
      {
        title: 'JWT Token Inspector',
        tagline: 'Decode, inspect, and verify JSON Web Tokens for secure authentication flows.',
        category: 'Cybersecurity',
        liveUrl: 'https://jwt.io',
        techStack: ['JWT', 'OAuth', 'Cryptography'],
        impactMetric: 'Instant signature checks',
      },
      {
        title: 'Regex101 Pattern Guard',
        tagline: 'Validate input sanitization patterns and catch risky matching bugs fast.',
        category: 'Developer Tools',
        liveUrl: 'https://regex101.com',
        techStack: ['Validation', 'PCRE', 'JavaScript'],
        impactMetric: 'Live match step-debugger',
      },
      {
        title: 'Certificate Transparency Log',
        tagline: 'Look up public SSL/TLS domain certificates and subdomain security history.',
        category: 'Cybersecurity',
        liveUrl: 'https://crt.sh',
        techStack: ['TLS', 'X.509', 'Security Audit'],
        impactMetric: 'Real-time cert lookup',
      },
      {
        title: 'OWASP Security Reference',
        tagline: 'Industry-standard web app security checklists and vulnerability defenses.',
        category: 'Cybersecurity',
        liveUrl: 'https://owasp.org',
        techStack: ['OWASP Top 10', 'RBAC', 'AppSec'],
        impactMetric: 'Verified safety standards',
      },
    ],
  },
  {
    fullName: 'Hira Memon',
    codename: 'Neural',
    specialty: 'AI & Smart Automation',
    tagline: 'Turns complex machine learning models into clear, helpful web tools.',
    skills: ['Python', 'TensorFlow', 'LLMs', 'Data Viz', 'Automation'],
    location: 'Hyderabad, Pakistan',
    accent: '#A855F7',
    photoURL: '',
    projects: [
      {
        title: 'TensorFlow Neural Playground',
        tagline: 'Watch a live neural network train and classify data right inside your browser.',
        category: 'AI & Automation',
        liveUrl: 'https://playground.tensorflow.org/',
        techStack: ['Neural Nets', 'TypeScript', 'D3.js'],
        impactMetric: 'Live visual model training',
      },
      {
        title: 'Distill AI Visual Essays',
        tagline: 'Interactive explanations of attention models, embeddings, and deep learning.',
        category: 'AI & Automation',
        liveUrl: 'https://distill.pub/',
        techStack: ['Machine Learning', 'Interactive UI', 'Web'],
        impactMetric: 'Visual ML clarity',
      },
      {
        title: 'D3 Live Chart Gallery',
        tagline: 'Responsive data-driven charts, network graphs, and live analytics dashboards.',
        category: 'Web Application',
        liveUrl: 'https://d3js.org/',
        techStack: ['D3.js', 'SVG', 'Data Viz'],
        impactMetric: 'Smooth 60fps chart updates',
      },
      {
        title: 'Plotly Interactive Analytics',
        tagline: 'Zoomable 2D and 3D charts for AI metrics, forecasting, and live datasets.',
        category: 'AI & Automation',
        liveUrl: 'https://plotly.com/javascript/',
        techStack: ['Plotly.js', 'WebGL', 'Analytics'],
        impactMetric: 'Interactive scientific plots',
      },
      {
        title: 'AI Knowledge Encyclopedia',
        tagline: 'Structured open reference covering machine learning history and architectures.',
        category: 'AI & Automation',
        liveUrl: 'https://en.wikipedia.org/wiki/Artificial_intelligence',
        techStack: ['Knowledge Graph', 'Search', 'Web'],
        impactMetric: 'Fast open reference access',
      },
    ],
  },
  {
    fullName: 'Usman Rind',
    codename: 'Forge',
    specialty: 'Full Stack Web Developer',
    tagline: 'Ships fast, clean websites and reliable backend APIs for real teams.',
    skills: ['React', 'Tailwind', 'Vite', 'TypeScript', 'Node.js'],
    location: 'Khairpur, Pakistan',
    accent: '#F59E0B',
    photoURL: '',
    projects: [
      {
        title: 'React Web Platform',
        tagline: 'Modern component architecture docs with live interactive sandboxes.',
        category: 'Web Application',
        liveUrl: 'https://react.dev',
        techStack: ['React', 'TypeScript', 'UI'],
        impactMetric: 'Interactive component guides',
      },
      {
        title: 'Tailwind CSS Design System',
        tagline: 'Utility-first responsive styling system for clean desktop and mobile layouts.',
        category: 'Web Application',
        liveUrl: 'https://tailwindcss.com',
        techStack: ['Tailwind CSS', 'Responsive UI', 'Design'],
        impactMetric: 'Rapid UI consistency',
      },
      {
        title: 'Vite Fast Build Engine',
        tagline: 'Lightning-fast frontend bundler powering instant edits and smooth builds.',
        category: 'Developer Tools',
        liveUrl: 'https://vite.dev',
        techStack: ['Vite', 'ESM', 'Rollup'],
        impactMetric: 'Sub-second dev rebuilds',
      },
      {
        title: 'TypeScript Live Sandbox',
        tagline: 'Write, type-check, and run modern TypeScript code directly in the browser.',
        category: 'Developer Tools',
        liveUrl: 'https://www.typescriptlang.org/play',
        techStack: ['TypeScript', 'Compiler API', 'Web'],
        impactMetric: 'Instant type feedback',
      },
      {
        title: 'JSON Crack Data Tree',
        tagline: 'Turn messy API JSON responses into clean, interactive visual node graphs.',
        category: 'Developer Tools',
        liveUrl: 'https://jsoncrack.com/editor',
        techStack: ['React', 'JSON Graph', 'TypeScript'],
        impactMetric: 'Visual API debugging',
      },
    ],
  },
  {
    fullName: 'Sana Soomro',
    codename: 'Flux',
    specialty: 'Mobile & Cross-Platform UI',
    tagline: 'Builds smooth mobile apps and responsive interfaces for every screen.',
    skills: ['Flutter', 'React Native', 'Dart', 'Mobile UI'],
    location: 'Sukkur, Pakistan',
    accent: '#38BDF8',
    photoURL: '',
    projects: [
      {
        title: 'Flutter Multi-Screen Lab',
        tagline: 'Cross-platform mobile UI framework delivering smooth 60fps phone layouts.',
        category: 'Web Application',
        liveUrl: 'https://flutter.dev',
        techStack: ['Flutter', 'Dart', 'Mobile UI'],
        impactMetric: 'Single codebase, all screens',
      },
      {
        title: 'MDN Responsive Guide',
        tagline: 'Complete reference for mobile-first web layouts, CSS grid, and web APIs.',
        category: 'Developer Tools',
        liveUrl: 'https://developer.mozilla.org',
        techStack: ['HTML5', 'CSS Grid', 'Web APIs'],
        impactMetric: 'Standards-compliant docs',
      },
      {
        title: 'Can I Use Compatibility Check',
        tagline: 'Live browser feature support checker for desktop and mobile devices.',
        category: 'Developer Tools',
        liveUrl: 'https://caniuse.com',
        techStack: ['Web Standards', 'Browsers', 'Audit'],
        impactMetric: 'Cross-browser certainty',
      },
      {
        title: 'Lucide Vector Icon System',
        tagline: 'Crisp open-source icon library tuned for clean modern web apps.',
        category: 'Developer Tools',
        liveUrl: 'https://lucide.dev',
        techStack: ['SVG', 'React', 'Design System'],
        impactMetric: '1,400+ crisp UI icons',
      },
      {
        title: 'Squoosh Image Optimizer',
        tagline: 'Compress web photos right in the browser for ultra-fast mobile page loads.',
        category: 'Web Application',
        liveUrl: 'https://squoosh.app',
        techStack: ['WebAssembly', 'PWA', 'Performance'],
        impactMetric: 'Up to 70% smaller images',
      },
    ],
  },
];

const DEMO_SHOTS = [
  '/src/assets/images/project_neural_grid_1797172738089.jpg',
  '/src/assets/images/hero_cyber_core_1797172739162.jpg',
  '/src/assets/images/project_hyperion_3d_1797172739534.jpg',
  '/src/assets/images/project_aegis_vault_1797172737798.jpg',
];

export function parseDemoCount(search: string): number {
  const raw = new URLSearchParams(search).get('demo');
  if (raw === null) return 0;
  const n = Number.parseInt(raw || '5', 10);
  if (!Number.isFinite(n)) return 0;
  return Math.max(1, Math.min(n, 12));
}

export function buildDemoTeam(
  count: number = DEMO_STORY_COUNT,
  projectsPerDeveloper: number = DEMO_PROJECTS_PER_DEVELOPER,
): { profiles: PublicProfile[]; projects: PortfolioProject[] } {
  const now = new Date().toISOString();
  const safeCount = Math.max(1, Math.min(count, 12));
  const safeProjCount = Math.max(1, Math.min(projectsPerDeveloper, 5));
  const profiles: PublicProfile[] = [];

  for (let i = 0; i < safeCount; i++) {
    const base = DEMO_PEOPLE[i % DEMO_PEOPLE.length];
    const suffix = i >= DEMO_PEOPLE.length ? ` ${Math.floor(i / DEMO_PEOPLE.length) + 1}` : '';
    profiles.push({
      id: i === 0 ? 'demo-admin' : `demo-${i}`,
      fullName: `${base.fullName}${suffix}`,
      codename: base.codename,
      specialty: base.specialty,
      role: i === 0 ? 'admin' : 'member',
      tagline: base.tagline,
      bio: `${base.fullName} leads Floor ${String(i + 1).padStart(2, '0')} at Team Terminators, specializing in ${base.specialty}. Explore all ${safeProjCount} live project demos on this floor.`,
      skills: base.skills,
      location: base.location,
      photoURL: base.photoURL,
      github: '',
      linkedin: '',
      website: '',
      accent: base.accent,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  const projects: PortfolioProject[] = profiles.flatMap((p, i) => {
    const base = DEMO_PEOPLE[i % DEMO_PEOPLE.length];
    return Array.from({ length: safeProjCount }, (_, k) => {
      const seed = base.projects[k % base.projects.length];
      return {
        id: `demo-project-${i}-${k}`,
        title: seed.title,
        tagline: seed.tagline,
        description: `${seed.tagline} Featured on Floor ${String(i + 1).padStart(2, '0')} in ${p.fullName}'s 3D studio. Open the live interactive preview or visit the live site directly.`,
        category: seed.category,
        liveUrl: seed.liveUrl,
        screenshots: [DEMO_SHOTS[(i + k) % DEMO_SHOTS.length]],
        bulletPoints: [
          `Floor ${String(i + 1).padStart(2, '0')} showcase project #0${k + 1} by ${p.fullName}`,
          `Live interactive site at ${seed.liveUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')}`,
          `Built around ${seed.techStack.join(', ')}`,
        ],
        techStack: seed.techStack,
        clientName: `Team Terminators Demo Floor 0${i + 1}`,
        impactMetric: seed.impactMetric,
        architectureSummary: `Configured for instant desktop, mobile, and 3D wall inspection as part of the ${p.specialty} floor.`,
        authorUid: p.id,
        authorName: p.fullName,
        authorRole: p.specialty,
        featured: k === 0,
        createdAt: now,
        updatedAt: now,
      };
    });
  });

  return { profiles, projects };
}

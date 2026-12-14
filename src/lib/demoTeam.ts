import type { PortfolioProject, PublicProfile } from '../types';

/**
 * Preview data for `/?demo=6`. Lets anyone (and automated tests) see the full building with several
 * developers without needing real Firebase accounts. Never written to Firestore.
 */
const DEMO_PEOPLE: Array<Pick<PublicProfile, 'fullName' | 'codename' | 'specialty' | 'tagline' | 'skills' | 'location' | 'accent'>> = [
  { fullName: 'Atif Ubed', codename: 'Team Lead', specialty: 'Systems & 3D Security Lead', tagline: 'Builds the whole thing, then breaks it on purpose.', skills: ['Flutter', 'Three.js', 'Chrome Extensions', 'Security'], location: 'Sukkur, Sindh', accent: '#00F0FF' },
  { fullName: 'Ayesha Khan', codename: 'Pixel', specialty: '3D & WebGL Engineer', tagline: 'Turns shaders into feelings.', skills: ['WebGL', 'Three.js', 'GLSL'], location: 'Karachi', accent: '#FF2A6D' },
  { fullName: 'Bilal Ahmed', codename: 'Cipher', specialty: 'Cybersecurity Analyst', tagline: 'If it has a port, I have questions.', skills: ['Pentesting', 'Linux', 'Python'], location: 'Lahore', accent: '#B8FF00' },
  { fullName: 'Hira Memon', codename: 'Neural', specialty: 'AI & Automation Engineer', tagline: 'Teaching machines to do the boring parts.', skills: ['Python', 'LLMs', 'Automation'], location: 'Hyderabad', accent: '#A855F7' },
  { fullName: 'Usman Rind', codename: 'Forge', specialty: 'Full Stack Developer', tagline: 'Ships on Fridays. Fearlessly.', skills: ['React', 'Node', 'Firebase'], location: 'Khairpur', accent: '#F59E0B' },
  { fullName: 'Sana Soomro', codename: 'Flux', specialty: 'Mobile Developer', tagline: 'One codebase, every pocket.', skills: ['Flutter', 'Dart', 'UI'], location: 'Sukkur', accent: '#38BDF8' },
  { fullName: 'Danish Shaikh', codename: 'Vector', specialty: 'Backend Engineer', tagline: 'Latency is a personal enemy.', skills: ['Node', 'Postgres', 'APIs'], location: 'Larkana', accent: '#34D399' },
  { fullName: 'Mehwish Bhatti', codename: 'Prism', specialty: 'UI / UX Designer', tagline: 'Pixels with opinions.', skills: ['Figma', 'Design Systems', 'Motion'], location: 'Multan', accent: '#F472B6' },
];

export function parseDemoCount(search: string): number {
  const raw = new URLSearchParams(search).get('demo');
  if (raw === null) return 0;
  const n = Number.parseInt(raw || '6', 10);
  if (!Number.isFinite(n)) return 0;
  return Math.max(1, Math.min(n, 12));
}

export function buildDemoTeam(count: number): { profiles: PublicProfile[]; projects: PortfolioProject[] } {
  const now = new Date().toISOString();
  const profiles: PublicProfile[] = [];
  for (let i = 0; i < count; i++) {
    const base = DEMO_PEOPLE[i % DEMO_PEOPLE.length];
    const suffix = i >= DEMO_PEOPLE.length ? ` ${Math.floor(i / DEMO_PEOPLE.length) + 1}` : '';
    profiles.push({
      id: i === 0 ? 'demo-admin' : `demo-${i}`,
      fullName: `${base.fullName}${suffix}`,
      codename: base.codename,
      specialty: base.specialty,
      role: i === 0 ? 'admin' : 'member',
      tagline: base.tagline,
      bio: `${base.fullName} is part of Team Terminators and works as ${base.specialty}. This is demo data shown by the ?demo preview.`,
      skills: base.skills,
      location: base.location,
      photoURL: '',
      github: '',
      linkedin: '',
      website: '',
      accent: base.accent,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  const shots = [
    '/src/assets/images/project_neural_grid_1797172738089.jpg',
    '/src/assets/images/hero_cyber_core_1797172739162.jpg',
  ];
  const projects: PortfolioProject[] = profiles.flatMap((p, i) =>
    Array.from({ length: i % 3 === 0 ? 2 : 1 }, (_, k) => ({
      id: `demo-project-${i}-${k}`,
      title: `${p.codename} Project ${k + 1}`,
      tagline: `A demo project by ${p.fullName}.`,
      description: `Demo project used to preview the Team Terminators building. It belongs to ${p.fullName}.`,
      category: 'Web Application' as const,
      liveUrl: 'https://example.com',
      screenshots: [shots[(i + k) % shots.length]],
      bulletPoints: ['Demo data', 'Not stored anywhere'],
      techStack: p.skills.slice(0, 3),
      authorUid: p.id,
      authorName: p.fullName,
      authorRole: p.specialty,
      featured: false,
      createdAt: now,
      updatedAt: now,
    })),
  );
  return { profiles, projects };
}

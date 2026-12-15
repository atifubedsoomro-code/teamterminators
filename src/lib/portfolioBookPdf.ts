import { displayAuthorName } from './displayAuthor';
import { findRoomForProject, getRoomPath, getRoomProjectPath } from './roomRoutes';
import type { DeveloperRoomProfile } from '../three/developerRooms';
import type { PortfolioProject, ProjectCategory } from '../types';

export interface PortfolioBookPayload {
  developers: DeveloperRoomProfile[];
  projects: PortfolioProject[];
  siteOrigin?: string;
}

interface PdfCursor {
  y: number;
}

const CATEGORY_DEFINITIONS: Record<ProjectCategory, string> = {
  'Web Application':
    'Full-stack websites, SaaS dashboards, and customer portals engineered with modern React, TypeScript, and fast cloud backends.',
  '3D & Spatial':
    'Hardware-accelerated WebGL and Three.js interactive environments, virtual showrooms, and spatial web experiences.',
  'AI & Automation':
    'Intelligent assistants, automated data pipelines, voice agents, and workflow optimizers that save manual effort.',
  Cybersecurity:
    'Security-hardened tools, access-control systems, encryption workflows, and defensive monitoring suites.',
  'Developer Tools':
    'Developer productivity utilities, live inspection consoles, command-line workflows, testing sandboxes, and build accelerators.',
};

const STUDIO_CAPABILITIES = [
  {
    title: '01. Websites & Web Apps',
    summary:
      'Fast, accessible websites and custom web applications built with React, TypeScript, Node.js, and cloud databases.',
    deliverables: 'Business Sites • Custom Dashboards • Client Portals • REST & Realtime APIs',
  },
  {
    title: '02. Interactive 3D Websites',
    summary:
      'Smooth 3D product showcases, virtual offices, and immersive spatial tours running directly in mobile and desktop browsers.',
    deliverables: '3D Showrooms • Virtual Walkthroughs • Interactive Cameras • Optimized Shaders',
  },
  {
    title: '03. AI Tools & Automation',
    summary:
      'Smart assistants, automated research & workflow engines, and intelligent interfaces tailored to real business needs.',
    deliverables: 'Smart Chat & Voice • Workflow Automation • Search & Summarization Tools',
  },
  {
    title: '04. Safety & Cloud Setup',
    summary:
      'Protected user authentication, role-based access rules, private credential handling, and production cloud deployment.',
    deliverables: 'Safe Logins • Firestore & API Rules • Security Audits • Cloud Hosting',
  },
];

const TEAM_STANDARDS = [
  'Working Live Link: Every showcase entry includes a real live deployment, visual previews, and clear documentation.',
  'Keep Secrets Safe: Zero private keys, passwords, or sensitive customer data ever appear in public builds.',
  'Honest Engineering Credit: Every project clearly attributes the developer who designed and built the system.',
  'Smooth on Every Screen: Engineered to run fluidly across phones, tablets, laptops, and low-memory hardware.',
  'Peer-Reviewed Craft: Code, design, and security are reviewed across the team before publication.',
];

/** Standard PDF Helvetica handles Windows-1252 well; normalize exotic glyphs cleanly. */
function cleanPdfText(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ')
    .replace(/\s+\n/g, '\n')
    .trim();
}

export async function downloadPortfolioBookPdf({
  developers,
  projects,
  siteOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://team-terminators.web.app',
}: PortfolioBookPayload): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const marginX = 16;
  const contentW = pageW - marginX * 2; // 178
  const topY = 22;
  const bottomLimit = pageH - 18;

  // Palette (clean editorial print look with dark architectural cover)
  const C = {
    navy: [9, 15, 29] as [number, number, number],
    slateDark: [15, 23, 42] as [number, number, number],
    body: [51, 65, 85] as [number, number, number],
    muted: [100, 116, 139] as [number, number, number],
    sky: [2, 132, 199] as [number, number, number],
    skyLight: [56, 189, 248] as [number, number, number],
    emerald: [5, 150, 105] as [number, number, number],
    border: [203, 213, 225] as [number, number, number],
    cardBg: [248, 250, 252] as [number, number, number],
    white: [255, 255, 255] as [number, number, number],
  };

  // Deduplicate projects while preserving rich developer order first
  const seenProjIds = new Set<string>();
  const orderedProjects: PortfolioProject[] = [];
  for (const dev of developers) {
    for (const p of dev.projects) {
      if (!seenProjIds.has(p.id)) {
        seenProjIds.add(p.id);
        orderedProjects.push(p);
      }
    }
  }
  for (const p of projects) {
    if (!seenProjIds.has(p.id)) {
      seenProjIds.add(p.id);
      orderedProjects.push(p);
    }
  }

  const cursor: PdfCursor = { y: topY };

  const startNewPage = () => {
    doc.addPage();
    cursor.y = topY;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursor.y + neededMm > bottomLimit) {
      startNewPage();
    }
  };

  const drawSectionHeading = (kicker: string, title: string) => {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...C.sky);
    doc.text(cleanPdfText(kicker).toUpperCase(), marginX, cursor.y);
    cursor.y += 5.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...C.slateDark);
    doc.text(cleanPdfText(title), marginX, cursor.y);
    cursor.y += 3.5;

    doc.setDrawColor(...C.sky);
    doc.setLineWidth(0.7);
    doc.line(marginX, cursor.y, marginX + 28, cursor.y);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.25);
    doc.line(marginX + 28, cursor.y, pageW - marginX, cursor.y);
    cursor.y += 8;
  };

  const writeWrappedParagraph = (
    text: string,
    opts?: {
      x?: number;
      maxWidth?: number;
      fontSize?: number;
      fontStyle?: 'normal' | 'bold' | 'italic';
      color?: [number, number, number];
      lineHeight?: number;
      gapAfter?: number;
    },
  ) => {
    const x = opts?.x ?? marginX;
    const maxWidth = opts?.maxWidth ?? pageW - marginX - x;
    const fontSize = opts?.fontSize ?? 10;
    const fontStyle = opts?.fontStyle ?? 'normal';
    const color = opts?.color ?? C.body;
    const lineHeight = opts?.lineHeight ?? fontSize * 0.46;
    const gapAfter = opts?.gapAfter ?? 3;

    const clean = cleanPdfText(text);
    if (!clean) return;

    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(clean, maxWidth) as string[];

    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(line, x, cursor.y);
      cursor.y += lineHeight;
    }
    cursor.y += gapAfter;
  };

  // ============================================================================
  // COVER PAGE (Page 1)
  // ============================================================================
  doc.setFillColor(...C.navy);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Architectural accent bar
  doc.setFillColor(...C.skyLight);
  doc.rect(0, 0, 5, pageH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...C.skyLight);
  doc.text('OFFICIAL PORTFOLIO & TECHNICAL DOCUMENTATION', marginX + 2, 36);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(...C.white);
  doc.text('Team Terminators', marginX + 2, 54);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(14);
  doc.setTextColor(203, 213, 225);
  doc.text('Complete Studio Book: Team Introduction, Definitions & Live Projects', marginX + 2, 65);

  doc.setDrawColor(...C.skyLight);
  doc.setLineWidth(0.9);
  doc.line(marginX + 2, 74, marginX + 54, 74);

  // Executive overview box
  doc.setFillColor(18, 28, 49);
  doc.setDrawColor(48, 68, 106);
  doc.setLineWidth(0.35);
  doc.roundedRect(marginX + 2, 88, contentW - 2, 52, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...C.skyLight);
  doc.text('About This Book', marginX + 8, 99);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(226, 232, 240);
  const coverIntro = doc.splitTextToSize(
    cleanPdfText(
      'Team Terminators is a full-stack web, interactive 3D, AI automation, and cybersecurity engineering studio led by Atif Ubed. This documentation book presents our studio overview, key technical definitions, team floor directory, and complete specifications for every live application in our portfolio for physical review and client showcase.',
    ),
    contentW - 14,
  ) as string[];
  doc.text(coverIntro, marginX + 8, 108);

  // Cover Metrics Strip (4 clean boxes)
  const uniqueCategories = new Set(orderedProjects.map((p) => p.category));
  const stats: Array<[string, string]> = [
    [String(developers.length), 'Studio Floors'],
    [String(orderedProjects.length), 'Documented Projects'],
    [String(Math.max(uniqueCategories.size, 1)), 'Practice Areas'],
    [new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }), 'Edition'],
  ];

  const boxGap = 4;
  const boxW = (contentW - 2 - boxGap * 3) / 4;
  stats.forEach(([val, label], i) => {
    const bx = marginX + 2 + i * (boxW + boxGap);
    const by = 152;
    doc.setFillColor(15, 24, 42);
    doc.setDrawColor(45, 65, 100);
    doc.roundedRect(bx, by, boxW, 28, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...C.white);
    doc.text(val, bx + 5, by + 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(label, bx + 5, by + 22);
  });

  // Table of sections on cover
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...C.skyLight);
  doc.text('INCLUDED IN THIS DOCUMENTATION', marginX + 2, 202);

  const coverContents = [
    'Chapter 1  |  Team Terminators Introduction, Practice Areas & Definitions',
    'Chapter 2  |  Builders & Studio Floors Directory',
    'Chapter 3  |  Master Project Index',
    `Chapter 4  |  Complete Project Specifications (${orderedProjects.length} Applications)`,
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(226, 232, 240);
  coverContents.forEach((line, idx) => {
    doc.text(line, marginX + 4, 212 + idx * 8);
  });

  // Cover Footer
  doc.setDrawColor(45, 65, 100);
  doc.line(marginX + 2, 266, pageW - marginX, 266);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(cleanPdfText(`Interactive 3D Studio: ${siteOrigin}`), marginX + 2, 275);
  doc.text(
    cleanPdfText(`Generated ${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })}`),
    pageW - marginX,
    275,
    { align: 'right' },
  );

  // ============================================================================
  // CHAPTER 1: TEAM TERMINATORS INTRO & DEFINITIONS
  // ============================================================================
  startNewPage();
  drawSectionHeading('Chapter 01 · Studio Overview', 'Team Terminators — Introduction & Definitions');

  writeWrappedParagraph(
    'Team Terminators is an independent software and interactive web studio focused on building fast, practical, and memorable digital products. Inside our 3D sea-studio web platform, each developer owns an architectural floor showcasing real live applications that visitors can test across desktop and mobile phone screens.',
    { fontSize: 10.5, gapAfter: 5 },
  );

  // Capabilities
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...C.slateDark);
  doc.text('Core Practice Areas (What We Build)', marginX, cursor.y);
  cursor.y += 6;

  for (const cap of STUDIO_CAPABILITIES) {
    ensureSpace(24);
    doc.setFillColor(...C.cardBg);
    doc.setDrawColor(...C.border);
    doc.roundedRect(marginX, cursor.y - 3, contentW, 20, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...C.slateDark);
    doc.text(cleanPdfText(cap.title), marginX + 4, cursor.y + 2.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...C.body);
    const descLines = doc.splitTextToSize(cleanPdfText(cap.summary), contentW - 8) as string[];
    doc.text(descLines.slice(0, 2), marginX + 4, cursor.y + 7.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...C.sky);
    doc.text(cleanPdfText(cap.deliverables), marginX + 4, cursor.y + 15.2);

    cursor.y += 23;
  }

  cursor.y += 3;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...C.slateDark);
  doc.text('Project Category Definitions', marginX, cursor.y);
  cursor.y += 6;

  for (const [category, definition] of Object.entries(CATEGORY_DEFINITIONS)) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...C.sky);
    doc.text(cleanPdfText(category), marginX, cursor.y);
    cursor.y += 4.3;
    writeWrappedParagraph(definition, { fontSize: 9.2, gapAfter: 2.5 });
  }

  cursor.y += 2;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...C.slateDark);
  doc.text('Studio Engineering & Quality Rules', marginX, cursor.y);
  cursor.y += 6;

  TEAM_STANDARDS.forEach((rule, idx) => {
    writeWrappedParagraph(`0${idx + 1}. ${rule}`, {
      x: marginX + 2,
      fontSize: 9.2,
      gapAfter: 2,
    });
  });

  // ============================================================================
  // CHAPTER 2: TEAM DIRECTORY & STUDIO FLOORS
  // ============================================================================
  startNewPage();
  drawSectionHeading('Chapter 02 · Builders', 'Team Directory & Studio Floors');

  developers.forEach((dev) => {
    const skillsLine = dev.skills?.length ? dev.skills.join(' | ') : dev.specialty;
    const bioText = dev.bio || dev.tagline || dev.specialty;
    const estHeight = 32 + Math.ceil(bioText.length / 80) * 5;
    ensureSpace(Math.min(estHeight, 70));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...C.sky);
    const metaHeader = `FLOOR ${String(dev.floorNumber).padStart(2, '0')} | ${dev.specialty}${
      dev.location ? ` | ${dev.location}` : ''
    }`;
    doc.text(cleanPdfText(metaHeader), marginX, cursor.y);
    cursor.y += 5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...C.slateDark);
    doc.text(cleanPdfText(dev.fullName), marginX, cursor.y);
    cursor.y += 5;

    if (dev.tagline) {
      writeWrappedParagraph(dev.tagline, {
        fontSize: 9.5,
        fontStyle: 'italic',
        color: C.slateDark,
        gapAfter: 2,
      });
    }

    if (dev.bio && dev.bio !== dev.tagline) {
      writeWrappedParagraph(dev.bio, { fontSize: 9.2, gapAfter: 2.5 });
    }

    writeWrappedParagraph(`Core Skills: ${skillsLine}`, {
      fontSize: 8.8,
      fontStyle: 'bold',
      color: C.sky,
      gapAfter: 1.5,
    });

    const floorUrl = `${siteOrigin}${getRoomPath(dev)}`;
    const projectTitles = dev.projects.length
      ? dev.projects.map((p) => p.title).join(', ')
      : 'No projects published on this floor yet';
    writeWrappedParagraph(
      `Projects (${dev.projects.length}): ${projectTitles}  |  3D Floor: ${floorUrl}`,
      { fontSize: 8.5, color: C.muted, gapAfter: 4 },
    );

    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.2);
    doc.line(marginX, cursor.y - 1, pageW - marginX, cursor.y - 1);
    cursor.y += 5;
  });

  // ============================================================================
  // CHAPTER 3: MASTER PROJECT INDEX (Page numbers backfilled after Chapter 4)
  // ============================================================================
  startNewPage();
  drawSectionHeading('Chapter 03 · Index', `Master Project Directory (${orderedProjects.length} Projects)`);

  interface TocRecord {
    project: PortfolioProject;
    tocPage: number;
    tocY: number;
    targetPage: number;
  }
  const tocRecords: TocRecord[] = [];

  orderedProjects.forEach((proj, idx) => {
    ensureSpace(12);
    const numStr = String(idx + 1).padStart(2, '0');
    const rowPage = doc.getNumberOfPages();
    const rowY = cursor.y;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...C.slateDark);
    doc.text(cleanPdfText(`${numStr}. ${proj.title}`), marginX, cursor.y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...C.muted);
    doc.text(
      cleanPdfText(`${proj.category}  |  By ${displayAuthorName(proj.authorName)}`),
      marginX + 8,
      cursor.y + 4,
    );

    tocRecords.push({
      project: proj,
      tocPage: rowPage,
      tocY: rowY,
      targetPage: rowPage,
    });

    cursor.y += 9.5;
  });

  // ============================================================================
  // CHAPTER 4: COMPLETE PROJECT DOCUMENTATION (Every Project, All Details)
  // ============================================================================
  orderedProjects.forEach((project, idx) => {
    // Give each project a crisp clean start when current page is past halfway
    if (idx === 0 || cursor.y > 140) {
      startNewPage();
    } else {
      cursor.y += 4;
    }

    const record = tocRecords[idx];
    if (record) {
      record.targetPage = doc.getNumberOfPages();
    }

    const numLabel = `PROJECT ${String(idx + 1).padStart(2, '0')} OF ${String(
      orderedProjects.length,
    ).padStart(2, '0')}`;
    const roomMatch = findRoomForProject(developers, project);
    const roomLink = roomMatch ? `${siteOrigin}${getRoomProjectPath(roomMatch.developer, project)}` : '';
    const detailLink = `${siteOrigin}/projects/${project.id}`;

    // Header Card Banner
    ensureSpace(34);
    doc.setFillColor(...C.cardBg);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.35);
    doc.roundedRect(marginX, cursor.y - 3, contentW, 25, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...C.sky);
    const kickerParts = [numLabel, project.category.toUpperCase()];
    if (project.featured) kickerParts.push('FEATURED WORK');
    doc.text(cleanPdfText(kickerParts.join('  |  ')), marginX + 4, cursor.y + 2.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(...C.slateDark);
    const titleLines = doc.splitTextToSize(cleanPdfText(project.title), contentW - 8) as string[];
    doc.text(titleLines[0] ?? cleanPdfText(project.title), marginX + 4, cursor.y + 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...C.body);
    const authorLine = `Built by ${displayAuthorName(project.authorName)} (${
      project.authorRole || 'Developer'
    })${project.clientName ? `  |  Client: ${project.clientName}` : ''}`;
    doc.text(cleanPdfText(authorLine), marginX + 4, cursor.y + 16.8);

    cursor.y += 28;

    // Summary / Tagline
    writeWrappedParagraph(project.tagline, {
      fontSize: 10.8,
      fontStyle: 'bold',
      color: C.slateDark,
      gapAfter: 3,
    });

    if (project.impactMetric) {
      writeWrappedParagraph(`Key Result / Impact: ${project.impactMetric}`, {
        fontSize: 9.5,
        fontStyle: 'bold',
        color: C.emerald,
        gapAfter: 3,
      });
    }

    // Links block
    writeWrappedParagraph(`Live Website: ${project.liveUrl}`, {
      fontSize: 8.8,
      color: C.sky,
      gapAfter: 1,
    });
    if (roomLink) {
      writeWrappedParagraph(`3D Studio Floor Link: ${roomLink}`, {
        fontSize: 8.5,
        color: C.muted,
        gapAfter: 1,
      });
    }
    writeWrappedParagraph(`Portfolio Details Link: ${detailLink}`, {
      fontSize: 8.5,
      color: C.muted,
      gapAfter: 4,
    });

    // About This Project
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...C.slateDark);
    doc.text('About This Project', marginX, cursor.y);
    cursor.y += 5;

    writeWrappedParagraph(project.description || project.tagline, {
      fontSize: 9.6,
      gapAfter: 4,
    });

    // How It Was Built / Architecture
    if (project.architectureSummary) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...C.slateDark);
      doc.text('How It Was Built (Architecture)', marginX, cursor.y);
      cursor.y += 5;

      writeWrappedParagraph(project.architectureSummary, {
        fontSize: 9.4,
        gapAfter: 4,
      });
    }

    // Main Features
    if (project.bulletPoints.length > 0) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...C.slateDark);
      doc.text('Main Features & Capabilities', marginX, cursor.y);
      cursor.y += 5;

      project.bulletPoints.forEach((bp, bpIdx) => {
        writeWrappedParagraph(`${bpIdx + 1}. ${bp}`, {
          x: marginX + 2,
          fontSize: 9.2,
          gapAfter: 1.8,
        });
      });
      cursor.y += 2;
    }

    // Technology Stack
    if (project.techStack.length > 0) {
      ensureSpace(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...C.slateDark);
      doc.text('Technology Stack', marginX, cursor.y);
      cursor.y += 4.5;

      writeWrappedParagraph(project.techStack.join('  |  '), {
        fontSize: 9,
        fontStyle: 'bold',
        color: C.sky,
        gapAfter: 4,
      });
    }

    // Client Testimonial (if available)
    if (project.testimonialQuote) {
      ensureSpace(18);
      writeWrappedParagraph(`"${project.testimonialQuote}"`, {
        x: marginX + 3,
        fontSize: 9.2,
        fontStyle: 'italic',
        color: C.slateDark,
        gapAfter: 1.5,
      });
      const attr = [project.testimonialAuthor, project.clientName].filter(Boolean).join(' - ');
      if (attr) {
        writeWrappedParagraph(`- ${attr}`, {
          x: marginX + 3,
          fontSize: 8.5,
          fontStyle: 'bold',
          color: C.muted,
          gapAfter: 4,
        });
      }
    }

    // Divider below project
    ensureSpace(8);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.3);
    doc.line(marginX, cursor.y, pageW - marginX, cursor.y);
    cursor.y += 6;
  });

  // Backfill actual page numbers into Chapter 3 TOC
  for (const rec of tocRecords) {
    doc.setPage(rec.tocPage);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...C.sky);
    doc.text(`p. ${rec.targetPage}`, pageW - marginX, rec.tocY, { align: 'right' });
  }

  // Stamp clean running Headers & Footers across every page after Cover (Page 2..N)
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.muted);
    doc.text('TEAM TERMINATORS  |  PORTFOLIO & TECHNICAL DOCUMENTATION BOOK', marginX, 12);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.2);
    doc.line(marginX, 14.5, pageW - marginX, 14.5);

    doc.line(marginX, pageH - 13, pageW - marginX, pageH - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...C.muted);
    doc.text(cleanPdfText(siteOrigin), marginX, pageH - 8.5);
    doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 8.5, { align: 'right' });
  }

  doc.save('Team-Terminators-Portfolio-Book.pdf');
}

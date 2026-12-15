import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Box,
  Cpu,
  Github,
  Globe,
  Layers,
  Linkedin,
  MapPin,
  Send,
  Shield,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import type { ContactModalDefaults } from '../components/ContactTeamModal';
import { TypewriterText } from '../components/TypewriterText';
import { getRoomPath } from '../lib/roomRoutes';
import { applyRouteSeo } from '../lib/seo';
import type { InquiryScope, PublicProfile } from '../types';

interface TeamPageProps {
  onInspectDeveloper?: (developerId: string) => void;
  onRequestProject?: (defaults?: ContactModalDefaults) => void;
}

const STUDIO_CAPABILITIES: Array<{
  scope: InquiryScope;
  title: string;
  summary: string;
  deliverables: string;
  icon: typeof Layers;
}> = [
  {
    scope: 'Web Application',
    title: 'Websites & Web Apps',
    summary: 'Fast, easy-to-use websites and custom web apps built with React, TypeScript, and Node.js.',
    deliverables: 'Business Sites · Custom Dashboards · APIs',
    icon: Layers,
  },
  {
    scope: '3D & Spatial',
    title: 'Interactive 3D Websites',
    summary: '3D product views and virtual spaces that run smoothly right inside your browser.',
    deliverables: '3D Showrooms · Virtual Tours · Smooth Graphics',
    icon: Box,
  },
  {
    scope: 'AI & Automation',
    title: 'AI Tools & Automation',
    summary: 'Smart assistants, voice helpers, and automated workflows that save your team hours.',
    deliverables: 'Smart Chat & Voice · Auto Workflows · Search Tools',
    icon: Cpu,
  },
  {
    scope: 'Cybersecurity',
    title: 'Safety & Cloud Setup',
    summary: 'Safe user logins, private data protection, and reliable cloud hosting checks.',
    deliverables: 'Safe Logins · Access Control · Security Checks',
    icon: Shield,
  },
];

const DEFAULT_LEAD: PublicProfile = {
  id: 'lead-atif-ubed',
  fullName: 'Atif Ubed',
  codename: 'Atif Ubed',
  specialty: 'Lead Systems & 3D Security Architect',
  role: 'admin',
  tagline: 'Architecting interactive web engineering, 3D spatial systems, and resilient applications.',
  bio: 'Lead full-stack engineer and security architect at Team Terminators, crafting high-precision web applications, WebGL spatial experiences, and developer tooling.',
  skills: ['TypeScript', 'React', 'Three.js', 'Node.js', 'Security', 'Firebase'],
  location: 'Pakistan',
  photoURL: '/src/assets/images/avatar_atif_ubed_1797172737914.jpg',
  github: '',
  linkedin: '',
  website: '',
  accent: '#00F0FF',
  status: 'active',
  createdAt: '',
  updatedAt: '',
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function TeamPage({ onInspectDeveloper, onRequestProject }: TeamPageProps) {
  const [lead, setLead] = useState<PublicProfile>(DEFAULT_LEAD);
  const [members, setMembers] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applyRouteSeo({
      title: 'Our Team — Team Terminators',
      description:
        'Meet Team Lead Atif Ubed and the developers at Team Terminators. See what we build or start a project with us.',
      path: '/team',
    });
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch('/api/team');
        if (active && res.ok) {
          const data = (await res.json()) as {
            lead?: PublicProfile;
            members?: PublicProfile[];
          };
          if (data.lead) {
            setLead(data.lead);
          }
          setMembers(data.members || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const guidelines = [
    'Working Live Link: Every project must have a working website link, photos, and a clear description.',
    'Keep Secrets Safe: Never put private keys, passwords, or private user info in public demos.',
    'Credit Honest Work: Only post projects you built or helped build with proper credit.',
    'Fast on Every Screen: Make sure 3D scenes, images, and pages work well on phones and computers.',
    'Respect the Team: Help each other in code reviews and keep quality high.',
  ];

  const leadAvatar = lead.photoURL || '/src/assets/images/avatar_atif_ubed_1797172737914.jpg';

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
      <div className="flex flex-col justify-between gap-5 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end sm:gap-6 sm:pb-8">
        <div>
          <p className="font-mono text-xs text-[#38BDF8] uppercase">Meet the Team</p>
          <h1 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl">
            <TypewriterText text="Team Terminators" speedMs={24} triggerOnView />
          </h1>
        </div>
        {onRequestProject && (
          <button
            type="button"
            onClick={() => onRequestProject({ serviceScope: 'Full Team Retainer' })}
            className="cyber-btn-primary inline-flex items-center gap-2 self-start whitespace-nowrap px-5 py-2.5 text-xs font-bold"
          >
            <Send className="h-3.5 w-3.5" />
            Start a Project
          </button>
        )}
      </div>

      {/* Lead Developer Card */}
      <div className="glass-studio-card mt-7 rounded-2xl p-5 sm:mt-10 sm:p-8 lg:p-10">
        <div className="grid items-center gap-6 sm:gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="mx-auto aspect-square max-w-[240px] overflow-hidden rounded-2xl border border-white/[0.14] bg-[#060B16]/70 sm:max-w-xs lg:mx-0">
              <img
                src={leadAvatar}
                alt={`${lead.fullName}, Lead Developer of Team Terminators`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#38BDF8]">
              <span>Floor 01 · {lead.specialty}</span>
              {lead.location && (
                <>
                  <span className="text-[#64748B]" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#94A3B8]">
                    <MapPin className="h-3 w-3 text-[#38BDF8]" />
                    {lead.location}
                  </span>
                </>
              )}
            </div>
            <h2 className="font-display mt-1 text-3xl font-bold text-white">
              <TypewriterText text={lead.fullName} speedMs={28} triggerOnView />
            </h2>
            {lead.tagline && (
              <p className="mt-2 text-sm font-medium text-[#E2E8F0]">{lead.tagline}</p>
            )}
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{lead.bio}</p>

            {lead.skills && lead.skills.length > 0 && (
              <p className="mt-3 font-mono text-xs text-[#7DD3FC]">
                {lead.skills.slice(0, 6).join(' · ')}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to={getRoomPath(lead)}
                className="cyber-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold"
              >
                Visit 3D Floor
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              {onInspectDeveloper && (
                <button
                  type="button"
                  onClick={() => onInspectDeveloper(lead.id)}
                  className="cyber-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold"
                >
                  <User className="h-3.5 w-3.5 text-[#00F0FF]" />
                  About
                </button>
              )}
              {onRequestProject && (
                <button
                  type="button"
                  onClick={() =>
                    onRequestProject({
                      preferredDeveloperId: lead.id,
                      preferredDeveloperName: lead.fullName,
                      contextLabel: `Project with ${lead.fullName}`,
                    })
                  }
                  className="cyber-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold"
                >
                  <Send className="h-3.5 w-3.5 text-[#38BDF8]" />
                  Work With {lead.codename}
                </button>
              )}
              {lead.github && (
                <a
                  href={lead.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub profile"
                  className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF]"
                >
                  <Github className="h-4 w-4" />
                </a>
              )}
              {lead.linkedin && (
                <a
                  href={lead.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn profile"
                  className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF]"
                >
                  <Linkedin className="h-4 w-4" />
                </a>
              )}
              {lead.website && (
                <a
                  href={lead.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Personal website"
                  className="cyber-icon-btn inline-flex h-9 w-9 items-center justify-center text-[#CBD5E1] hover:text-[#00F0FF]"
                >
                  <Globe className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Active Approved Team Members */}
      <section className="mt-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#38BDF8]" />
            <h2 className="font-display text-2xl font-bold text-white">
              Team Members ({members.length})
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="glass-studio-card mt-4 h-28 rounded-2xl" />
        ) : members.length === 0 ? (
          <div className="glass-studio-card mt-4 rounded-2xl p-8 text-sm text-[#CBD5E1]">
            Approved team members will appear here with their dedicated floor in the 3D building.
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {members.map((m, idx) => (
              <div
                key={m.id}
                className="glass-studio-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center gap-3.5">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/[0.14] bg-[#060B16]/70">
                      {m.photoURL ? (
                        <img
                          src={m.photoURL}
                          alt={m.fullName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-display text-sm font-bold text-[#38BDF8]">
                          {getInitials(m.fullName)}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#38BDF8]">
                        Floor {String(idx + 2).padStart(2, '0')} · {m.specialty}
                      </p>
                      <h3 className="font-display mt-0.5 truncate text-lg font-bold text-white">
                        {m.fullName}
                      </h3>
                      {m.location && (
                        <p className="mt-0.5 truncate text-xs text-[#94A3B8]">{m.location}</p>
                      )}
                    </div>
                  </div>

                  {m.tagline && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
                      {m.tagline}
                    </p>
                  )}

                  {m.skills && m.skills.length > 0 && (
                    <p className="mt-2.5 truncate font-mono text-[11px] text-[#94A3B8]">
                      {m.skills.slice(0, 4).join(' · ')}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-white/[0.08] pt-4">
                  <Link
                    to={getRoomPath(m)}
                    className="cyber-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold"
                  >
                    Visit Floor
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  {onInspectDeveloper && (
                    <button
                      type="button"
                      onClick={() => onInspectDeveloper(m.id)}
                      className="cyber-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                    >
                      <User className="h-3.5 w-3.5 text-[#38BDF8]" />
                      About
                    </button>
                  )}
                  {onRequestProject && (
                    <button
                      type="button"
                      onClick={() =>
                        onRequestProject({
                          preferredDeveloperId: m.id,
                          preferredDeveloperName: m.fullName,
                          contextLabel: `Project with ${m.fullName}`,
                        })
                      }
                      aria-label={`Hire or message ${m.fullName}`}
                      title={`Start a project with ${m.fullName}`}
                      className="cyber-icon-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#CBD5E1] hover:text-[#38BDF8]"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* What We Can Build */}
      <section className="mt-12">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs text-[#38BDF8] uppercase">How We Help</p>
            <h2 className="font-display mt-1 text-2xl font-bold text-white">
              What We Build
            </h2>
          </div>
          {onRequestProject && (
            <button
              type="button"
              onClick={() => onRequestProject({ serviceScope: 'Full Team Retainer' })}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7DD3FC] hover:text-white"
            >
              Ask for a Custom Project
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {STUDIO_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.scope}
                className="glass-studio-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <Icon className="h-5 w-5 text-[#38BDF8]" />
                  <h3 className="font-display mt-3 text-lg font-bold text-white">{cap.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">{cap.summary}</p>
                  <p className="mt-3 font-mono text-[11px] text-[#7DD3FC]">{cap.deliverables}</p>
                </div>

                {onRequestProject && (
                  <button
                    type="button"
                    onClick={() => onRequestProject({ serviceScope: cap.scope })}
                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-white"
                  >
                    Ask About This
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Team Rules */}
      <section className="glass-studio-card mt-10 rounded-2xl p-5 sm:mt-12 sm:p-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#34D399]" />
          <h2 className="font-display text-2xl font-bold text-white">Team Rules</h2>
        </div>
        <ol className="mt-5 space-y-3 text-sm leading-relaxed text-[#CBD5E1]">
          {guidelines.map((rule, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <span className="font-mono text-xs font-bold text-[#38BDF8]">0{idx + 1}.</span>
              <span>{rule}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

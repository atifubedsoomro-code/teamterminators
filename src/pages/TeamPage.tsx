import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Github,
  Globe,
  Linkedin,
  MapPin,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { TypewriterText } from '../components/TypewriterText';
import { getRoomPath } from '../lib/roomRoutes';
import type { PublicProfile } from '../types';

interface TeamPageProps {
  onInspectDeveloper?: (developerId: string) => void;
}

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

export function TeamPage({ onInspectDeveloper }: TeamPageProps) {
  const [lead, setLead] = useState<PublicProfile>(DEFAULT_LEAD);
  const [members, setMembers] = useState<PublicProfile[]>([]);
  const [loading, setLoading] = useState(true);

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
    'Live Preview Standard: Every published project must include a valid HTTPS live URL, screenshots, and a clear technical overview.',
    'Zero-Trust Security: Never expose API keys, private credentials, or sensitive user data in public demos or client bundles.',
    'Authentic Attribution: Only publish original engineering work or team collaborations with accurate contributor credits.',
    'Performance & Accessibility: Optimize 3D scenes, images, and interactive layouts for responsive desktop and mobile viewports.',
    'Collaborative Review: Respect peer code reviews and uphold Team Terminators engineering standards.',
  ];

  const leadAvatar = lead.photoURL || '/src/assets/images/avatar_atif_ubed_1797172737914.jpg';

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] px-6 py-14 lg:px-10">
      <div className="border-b border-white/[0.08] pb-8">
        <p className="font-mono text-xs text-[#38BDF8] uppercase">Engineering Directory</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          <TypewriterText text="Team Terminators" speedMs={24} triggerOnView />
        </h1>
      </div>

      {/* Lead Developer Card */}
      <div className="glass-studio-card mt-10 rounded-2xl p-8 lg:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="aspect-square max-w-xs overflow-hidden rounded-2xl border border-white/[0.14] bg-[#060B16]/70">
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
                  Developer Profile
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
          <Link to="/register" className="text-xs font-semibold text-[#38BDF8] hover:underline">
            Apply to Join
          </Link>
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
                      Profile
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Official Team Guidelines */}
      <section className="glass-studio-card mt-12 rounded-2xl p-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#34D399]" />
          <h2 className="font-display text-2xl font-bold text-white">Team Guidelines</h2>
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

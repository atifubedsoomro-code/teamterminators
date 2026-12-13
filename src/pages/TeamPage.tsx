import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { TypewriterText } from '../components/TypewriterText';
import { getRoomPath } from '../lib/roomRoutes';

interface TeamMemberSummary {
  id: string;
  fullName: string;
  codename: string;
  specialty: string;
  role: 'member' | 'admin';
}

export function TeamPage() {
  const [members, setMembers] = useState<TeamMemberSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch('/api/team');
        if (active && res.ok) {
          const data = (await res.json()) as { members: TeamMemberSummary[] };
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
    'Authentic Attribution: Only publish original engineering work or squad collaborations with accurate contributor credits.',
    'Performance & Accessibility: Optimize 3D scenes, images, and interactive layouts for responsive desktop and mobile viewports.',
    'Collaborative Review: Respect peer code reviews and uphold Team Terminator engineering standards.',
  ];

  return (
    <div className="relative z-10 mx-auto max-w-[1440px] px-6 py-14 lg:px-10">
      <div className="border-b border-[#263552] pb-8">
        <p className="font-mono text-xs text-[#00F0FF] uppercase">Squad Roster</p>
        <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
          <TypewriterText text="Team Terminator" speedMs={24} triggerOnView />
        </h1>
      </div>

      {/* Lead Developer Card */}
      <div className="mt-10 rounded-2xl border border-[#314468] bg-[#151E31] p-8 shadow-xl lg:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="aspect-square max-w-xs overflow-hidden rounded-2xl border border-[#2A3B5E] bg-[#0F172A]">
              <img
                src="/src/assets/images/avatar_atif_ubed_1797172737914.jpg"
                alt="Atif Ubed, Lead Developer of Team Terminator"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-8">
            <p className="font-mono text-xs text-[#00F0FF]">Main Developer &amp; Team Lead</p>
            <h2 className="font-display mt-1 text-3xl font-bold text-[#F8FAFC]">
              <TypewriterText text="Atif Ubed" speedMs={28} triggerOnView />
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
              <TypewriterText
                text="Founder and Lead Architect of Team Terminator. Oversees system architecture, approves new members, and leads full-stack and 3D WebGL projects."
                speedMs={12}
                delayMs={180}
                sound={false}
                showCursor={false}
                triggerOnView
              />
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/executive-suite"
                className="cyber-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold"
              >
                Enter 3D Room
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/register"
                className="cyber-btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold"
              >
                Register
              </Link>
              <Link
                to="/login"
                className="cyber-btn-secondary px-5 py-2.5 text-xs font-semibold"
              >
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Active Approved Squad Members */}
      <section className="mt-12">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-[#00F0FF]" />
          <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">
            <TypewriterText text="Team Members" speedMs={24} sound={false} triggerOnView />
          </h2>
        </div>

        {loading ? (
          <div className="mt-4 h-28 rounded-2xl border border-[#314468] bg-[#151E31]" />
        ) : members.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-[#314468] bg-[#151E31] p-8 text-sm text-[#CBD5E1]">
            Approved team members will appear here once cleared by Atif Ubed.
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex flex-col justify-between rounded-2xl border border-[#314468] bg-[#151E31] p-6 shadow-md"
              >
                <div>
                  <p className="font-mono text-xs text-[#00F0FF]">{m.codename}</p>
                  <h3 className="font-display mt-1 text-lg font-bold text-[#F8FAFC]">
                    {m.fullName}
                  </h3>
                  <p className="mt-1 text-xs text-[#94A3B8]">{m.specialty}</p>
                </div>
                <Link
                  to={getRoomPath(m)}
                  className="cyber-btn-secondary mt-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold"
                >
                  Enter 3D Room
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Official Team Guidelines */}
      <section className="mt-12 rounded-2xl border border-[#314468] bg-[#151E31] p-8 shadow-lg">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#B8FF00]" />
          <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">
            <TypewriterText text="Team Guidelines" speedMs={24} sound={false} triggerOnView />
          </h2>
        </div>
        <ol className="mt-5 space-y-3 text-sm leading-relaxed text-[#CBD5E1]">
          {guidelines.map((rule, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <span className="font-mono text-xs font-bold text-[#00F0FF]">0{idx + 1}.</span>
              <span>
                <TypewriterText
                  text={rule}
                  speedMs={8}
                  delayMs={idx * 90}
                  sound={false}
                  showCursor={false}
                  triggerOnView
                />
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

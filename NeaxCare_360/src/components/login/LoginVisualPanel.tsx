import { Mail, Eye } from 'lucide-react';

const AVATARS = [
  {
    src: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&q=80&w=160',
    className: 'top-[14%] left-[20%]',
  },
  {
    src: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&q=80&w=160',
    className: 'top-[10%] right-[18%]',
  },
  {
    src: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&q=80&w=160',
    className: 'bottom-[20%] left-[16%]',
  },
  {
    src: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=160',
    className: 'bottom-[16%] right-[20%]',
  },
];

function PlusPattern() {
  const positions = [
    { top: '8%', left: '12%', size: 48 },
    { top: '22%', left: '78%', size: 36 },
    { top: '55%', left: '8%', size: 40 },
    { top: '70%', left: '85%', size: 44 },
    { top: '40%', left: '5%', size: 32 },
    { top: '85%', left: '55%', size: 38 },
  ];
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
      {positions.map((p, i) => (
        <div
          key={i}
          className="absolute text-[#5B2D6E] dark:text-purple-400 opacity-[0.06] dark:opacity-[0.12] font-light select-none"
          style={{ top: p.top, left: p.left, fontSize: p.size }}
        >
          +
        </div>
      ))}
    </div>
  );
}

function PurpleGlow() {
  return (
    <div
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] rounded-full bg-[#5B2D6E]/15 dark:bg-purple-900/25 blur-3xl pointer-events-none"
      aria-hidden
    />
  );
}

function PhoneMockup() {
  return (
    <div className="relative z-20 w-[248px]">
      {/* iPhone-style frame */}
      <div className="rounded-[2.75rem] bg-neutral-900 dark:bg-slate-950 p-[10px] shadow-2xl shadow-purple-900/20 dark:shadow-black/60 border border-neutral-800 dark:border-white/10">
        <div className="rounded-[2.25rem] bg-white dark:bg-[#0b0f19] overflow-hidden min-h-[480px] flex flex-col border border-transparent dark:border-white/5 transition-colors">
          {/* Status bar area */}
          <div className="h-7 bg-white dark:bg-[#0b0f19] shrink-0" />

          <div className="flex-1 px-5 pb-6 pt-2 flex flex-col">
            {/* Branding — NexaCare AI 360 */}
            <div className="flex flex-col items-center text-center mb-6">
              <img
                src="/nexacare-app-logo.png"
                alt="NexaCare 360"
                className="h-20 w-20 rounded-full mb-3 object-contain"
              />
              <p className="text-[15px] font-bold tracking-[0.12em] text-neutral-900 dark:text-white uppercase leading-tight">
                NexaCare AI 360
              </p>
              <p className="text-[9px] font-medium tracking-[0.22em] text-neutral-500 dark:text-neutral-400 uppercase mt-1.5">
                Intelligent Healthcare Management
              </p>
            </div>

            {/* Mini login form (static preview) */}
            <div className="space-y-3 flex-1">
              <div>
                <p className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 mb-1">Email</p>
                <div className="relative h-9 rounded-md border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 flex items-center px-2">
                  <span className="text-[9px] text-neutral-400 dark:text-neutral-500 truncate flex-1">admin@nexacare.ai</span>
                  <Mail className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 shrink-0 ml-1" />
                </div>
              </div>
              <div>
                <p className="text-[10px] font-medium text-neutral-600 dark:text-neutral-400 mb-1">Password</p>
                <div className="relative h-9 rounded-md border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 flex items-center px-2">
                  <span className="text-[9px] text-neutral-600 dark:text-neutral-300 tracking-widest flex-1">••••••••</span>
                  <Eye className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 shrink-0 ml-1" />
                </div>
              </div>

              <div className="flex items-center justify-between text-[8px] text-neutral-500 dark:text-neutral-400 pt-0.5">
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                  Keep me signed in
                </span>
                <span className="text-[#5B2D6E] dark:text-purple-400 font-medium">Forgot Password?</span>
              </div>

              <div className="h-9 rounded-md bg-[#5B2D6E] dark:bg-purple-600 flex items-center justify-center mt-1 shadow-sm">
                <span className="text-[11px] font-bold text-white tracking-wide">Sign In</span>
              </div>
            </div>

            <p className="text-center text-[9px] text-neutral-500 dark:text-neutral-400 mt-4">
              Don&apos;t have an account? Contact Admin
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginVisualPanel() {
  return (
    <section className="hidden xl:flex xl:w-1/2 relative bg-neutral-100/80 dark:bg-[#070b14] items-center justify-center overflow-hidden min-h-screen border-r border-neutral-200 dark:border-white/10 transition-colors">
      <PlusPattern />
      <PurpleGlow />

      <div className="relative w-full max-w-2xl h-full min-h-[600px] flex items-center justify-center py-12">
        {/* Dashed orbit rings */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {[300, 380, 460].map((size) => (
            <div
              key={size}
              className="absolute rounded-full border-2 border-dashed border-neutral-300/90 dark:border-slate-800"
              style={{ width: size, height: size }}
            />
          ))}
        </div>

        {/* Medical scene avatars on orbit */}
        {AVATARS.map((avatar) => (
          <img
            key={avatar.src}
            src={avatar.src}
            alt=""
            className={`absolute h-[72px] w-[72px] rounded-full object-cover border-[4px] border-white dark:border-slate-800 shadow-lg z-10 ${avatar.className}`}
          />
        ))}

        <PhoneMockup />
      </div>
    </section>
  );
}

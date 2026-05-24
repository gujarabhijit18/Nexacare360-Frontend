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
          className="absolute text-[#5B2D6E] opacity-[0.06] font-light select-none"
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
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] rounded-full bg-[#5B2D6E]/15 blur-3xl pointer-events-none"
      aria-hidden
    />
  );
}

function PhoneMockup() {
  return (
    <div className="relative z-20 w-[248px]">
      {/* iPhone-style frame */}
      <div className="rounded-[2.75rem] bg-slate-900 p-[10px] shadow-2xl shadow-purple-900/20 border border-slate-800">
        <div className="rounded-[2.25rem] bg-white overflow-hidden min-h-[480px] flex flex-col">
          {/* Status bar area */}
          <div className="h-7 bg-white shrink-0" />

          <div className="flex-1 px-5 pb-6 pt-2 flex flex-col">
            {/* Branding — NexaCare AI 360 */}
            <div className="flex flex-col items-center text-center mb-6">
              <img
                src="/nexacare-app-logo.svg"
                alt="NexaCare"
                className="h-14 w-14 rounded-2xl mb-3"
              />
              <p className="text-[15px] font-bold tracking-[0.12em] text-slate-900 uppercase leading-tight">
                NexaCare AI 360
              </p>
              <p className="text-[9px] font-medium tracking-[0.22em] text-slate-500 uppercase mt-1.5">
                Intelligent Healthcare Management
              </p>
            </div>

            {/* Mini login form (static preview) */}
            <div className="space-y-3 flex-1">
              <div>
                <p className="text-[10px] font-medium text-slate-600 mb-1">Email</p>
                <div className="relative h-9 rounded-md border border-slate-200 bg-white flex items-center px-2">
                  <span className="text-[9px] text-slate-400 truncate flex-1">admin@nexacare.ai</span>
                  <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-1" />
                </div>
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-600 mb-1">Password</p>
                <div className="relative h-9 rounded-md border border-slate-200 bg-white flex items-center px-2">
                  <span className="text-[9px] text-slate-600 tracking-widest flex-1">••••••••</span>
                  <Eye className="h-3.5 w-3.5 text-slate-400 shrink-0 ml-1" />
                </div>
              </div>

              <div className="flex items-center justify-between text-[8px] text-slate-500 pt-0.5">
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded border border-slate-300" />
                  Keep me signed in
                </span>
                <span className="text-[#5B2D6E] font-medium">Forgot Password?</span>
              </div>

              <div className="h-9 rounded-md bg-[#5B2D6E] flex items-center justify-center mt-1">
                <span className="text-[11px] font-bold text-white tracking-wide">Sign In</span>
              </div>
            </div>

            <p className="text-center text-[9px] text-slate-500 mt-4">
              Don&apos;t have an account?{' '}
              <span className="text-[#5B2D6E] font-semibold">Sign Up</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginVisualPanel() {
  return (
    <section className="hidden lg:flex lg:w-1/2 relative bg-slate-100/80 items-center justify-center overflow-hidden min-h-screen border-r border-slate-200">
      <PlusPattern />
      <PurpleGlow />

      <div className="relative w-full max-w-2xl h-full min-h-[600px] flex items-center justify-center py-12">
        {/* Dashed orbit rings */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {[300, 380, 460].map((size) => (
            <div
              key={size}
              className="absolute rounded-full border-2 border-dashed border-slate-300/90"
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
            className={`absolute h-[72px] w-[72px] rounded-full object-cover border-[4px] border-white shadow-lg z-10 ${avatar.className}`}
          />
        ))}

        <PhoneMockup />
      </div>
    </section>
  );
}

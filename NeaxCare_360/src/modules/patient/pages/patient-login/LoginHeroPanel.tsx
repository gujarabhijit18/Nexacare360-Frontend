import {
  CalendarCheck,
  Headset,
  HeartPulse,
  ShieldCheck,
  Star,
  Stethoscope,
  Users,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Stethoscope,
    title: 'Expert Doctors',
    description: 'Consult with verified & experienced specialists.',
  },
  {
    icon: CalendarCheck,
    title: 'Easy Appointments',
    description: 'Book appointments in just a few simple steps.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure & Private',
    description: 'Your health data is 100% safe and confidential.',
  },
  {
    icon: Headset,
    title: '24/7 Support',
    description: "We're here for you anytime, anywhere.",
  },
] as const;

export function NexaCareBrandLogo() {
  return (
    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center min-[425px]:h-10 min-[425px]:w-10 lg:h-11 lg:w-11">
        <svg viewBox="0 0 40 40" className="h-full w-full" fill="none" aria-hidden>
          <path
            d="M15.5 5.5H24.5V15.5H34.5V24.5H24.5V34.5H15.5V24.5H5.5V15.5H15.5V5.5Z"
            stroke="#0866E8"
            strokeWidth="2.8"
            strokeLinejoin="round"
            fill="#EBF3FF"
          />
          <path
            d="M11.5 20.5H16L18.5 15.5L21.5 24.5L24 19.5H28.5"
            stroke="#0866E8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="text-[clamp(20px,5.2vw,26px)] lg:text-[26px] font-extrabold tracking-tight leading-none">
          <span className="text-[#102A56]">Nexa</span>
          <span className="text-[#0866E8]">Care</span>
        </div>
        <p className="mt-1 truncate text-[clamp(11px,2.7vw,12.5px)] lg:text-[12.5px] font-medium text-[#526580]">
          Your Health, Our Priority
        </p>
      </div>
    </div>
  );
}

function TrustStatsCard() {
  return (
    <div className="inline-flex items-center gap-3 rounded-2xl border border-white/95 bg-white/96 px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-[0_14px_34px_rgba(16,42,86,0.16)] backdrop-blur-sm">
      <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full bg-[#EBF3FF] text-[#0866E8]">
        <Users className="h-4 w-4 sm:h-5 sm:w-5" />
      </div>
      <div>
        <p className="text-[11.2px] font-medium leading-none text-[#5B6F8A]">Trusted by</p>
        <p className="mt-1 text-[13.5px] sm:text-[14.5px] font-extrabold leading-tight text-[#102A56]">
          50,000+ Patients
        </p>
        <div className="mt-1 flex items-center gap-0.5" aria-label="5 out of 5 stars">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className="h-3 w-3 sm:h-3.5 sm:w-3.5 fill-[#F59E0B] text-[#F59E0B]" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function LoginHeroPanel({ compactMobile = false }: { compactMobile?: boolean }) {
  if (compactMobile) {
    return (
      <div className="space-y-2.5 sm:space-y-3 lg:hidden">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE7F7] bg-white px-3 py-1 text-[11.5px] font-semibold text-[#1E3A6E] shadow-xs">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0866E8]" />
          <span>Trusted Healthcare Partner</span>
        </div>

        <h1 className="!text-[clamp(26px,6.8vw,36px)] !font-extrabold !leading-[1.14] !tracking-tight !text-[#102A56]">
          Better Care,{' '}
          <span className="inline-flex flex-wrap items-center gap-1.5 text-[#0866E8]">
            Better Life
            <HeartPulse className="h-6 w-6 sm:h-7 sm:w-7 shrink-0 text-[#0866E8]" strokeWidth={2.2} />
          </span>
        </h1>

        <p className="text-[clamp(13.2px,3.3vw,14.5px)] leading-relaxed text-[#526580]">
          NexaCare connects you with the best doctors, hospitals and healthcare services — all in one place.
        </p>
      </div>
    );
  }

  return (
    <section
      className="flex h-full w-full min-w-0 flex-col justify-between"
      aria-label="NexaCare Overview"
    >
      <div>
        {/* Desktop Brand Lockup */}
        <div className="hidden lg:block mb-5 xl:mb-6">
          <NexaCareBrandLogo />
        </div>

        {/* Trust Badge + Main Heading */}
        <div className="hidden lg:block">
          <div className="mb-3.5 xl:mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#DCE7F7] bg-white/95 px-3.5 py-1 text-[12.5px] font-semibold text-[#1E3A6E] shadow-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0866E8]" />
            <span>Trusted Healthcare Partner</span>
          </div>

          <h1 className="!text-[clamp(34px,3.1vw,48px)] !font-extrabold !leading-[1.1] !tracking-tight !text-[#102A56]">
            Better Care,
            <br />
            <span className="inline-flex items-center gap-2.5 text-[#0866E8]">
              Better Life
              <HeartPulse className="h-8 w-8 xl:h-9 xl:w-9 text-[#0866E8]" strokeWidth={2} />
            </span>
          </h1>

          <p className="mt-3 max-w-[485px] text-[clamp(13.5px,1.05vw,14.8px)] leading-relaxed text-[#526580]">
            NexaCare connects you with the best doctors, hospitals and healthcare services — all in one place.
          </p>
        </div>

        {/* Four Feature Highlights (2x2 mobile, 4x1 tablet portrait, 2x2 tablet landscape, 4x1 desktop) */}
        <div className="mt-1 lg:mt-5 xl:mt-6 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="min-w-0 rounded-2xl border border-white/85 bg-white/75 px-2.5 py-3 sm:py-3.5 text-center shadow-[0_4px_14px_rgba(16,42,86,0.04)] backdrop-blur-xs transition-colors hover:border-[#C5DCFA] hover:bg-white/95"
            >
              <div className="mx-auto mb-2 sm:mb-2.5 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-[#DCE9FC] bg-[#EBF3FF] text-[#0866E8]">
                <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={1.9} />
              </div>
              <p className="text-[12.2px] font-bold leading-tight text-[#102A56] break-words">
                {title}
              </p>
              <p className="mt-1 text-[10.8px] leading-[1.35] text-[#5B6F8A] break-words">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Desktop: Open framing over the full-bleed hospital photo + floating trust card */}
      <div className="hidden lg:flex min-h-[clamp(140px,20dvh,260px)] items-end pt-4 pb-2">
        <TrustStatsCard />
      </div>

      {/* Mobile & Tablet: Inline Rounded Hospital Image + Floating Trust Card */}
      <div className="relative mt-5 pb-6 sm:pb-5 lg:hidden">
        <div className="overflow-hidden rounded-[18px] sm:rounded-[22px] border border-white bg-white shadow-[0_20px_45px_-14px_rgba(16,42,86,0.18)]">
          <img
            src="/images/nexacare-hospital-building.jpg"
            alt="NexaCare Modern Hospital"
            className="h-[185px] min-[425px]:h-[215px] sm:h-[250px] w-full object-cover object-center"
            loading="eager"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.src.endsWith('/hospital_login_bg.png')) {
                target.src = '/hospital_login_bg.png';
              }
            }}
          />
        </div>

        <div className="absolute bottom-0 left-3 sm:left-4 z-10">
          <TrustStatsCard />
        </div>
      </div>
    </section>
  );
}

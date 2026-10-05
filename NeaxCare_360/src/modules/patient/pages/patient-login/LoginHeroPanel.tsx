import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export function LoginHeroPanel() {
  return (
    <div className="hidden lg:flex w-1/2 bg-[#70A4C8] text-white flex-col relative overflow-hidden">

      {/* Background Watermarks - Medical Cross */}
      <div className="absolute top-[5%] right-[10%] w-64 h-64 opacity-[0.07] pointer-events-none transform rotate-12">
        <svg viewBox="0 0 100 100" className="w-full h-full fill-current text-white">
          <rect x="20" y="20" width="60" height="60" rx="15" fill="none" stroke="currentColor" strokeWidth="8" />
          <path d="M50 35v30 M35 50h30" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
        </svg>
      </div>

      {/* Background Watermarks - Pill */}
      <div className="absolute top-[35%] right-[5%] w-40 h-40 opacity-[0.06] pointer-events-none transform -rotate-45">
        <svg viewBox="0 0 100 100" className="w-full h-full fill-current text-white">
          <rect x="30" y="20" width="40" height="60" rx="20" fill="none" stroke="currentColor" strokeWidth="6" />
          <line x1="30" y1="50" x2="70" y2="50" stroke="currentColor" strokeWidth="6" />
        </svg>
      </div>

      {/* Background Watermarks - Leaf Pattern */}
      <div className="absolute bottom-[20%] left-[-15%] w-96 h-96 opacity-[0.06] pointer-events-none transform -rotate-12">
        <svg viewBox="0 0 100 100" className="w-full h-full fill-current text-white">
          <path d="M10 90 Q10 10 90 10 Q90 90 10 90Z" />
        </svg>
      </div>

      {/* Content Area */}
      <div className="relative z-10 flex flex-col px-[64px] pt-[55px] flex-grow">

        {/* HealthMed Logo */}
        <div className="mb-12 flex items-center gap-3">
          <div className="relative flex h-10 w-10">
            {/* HealthMed H Logo implementation */}
            <svg viewBox="0 0 40 40" className="w-full h-full">
              {/* Left stem - Dark Blue */}
              <rect x="5" y="10" width="8" height="25" rx="4" fill="#1E3A8A" />
              {/* Crossbar - Dark Blue */}
              <rect x="5" y="20" width="22" height="8" rx="2" fill="#1E3A8A" />
              {/* Right stem - Light Blue */}
              <rect x="22" y="15" width="8" height="20" rx="4" fill="#3B82F6" />
              {/* Green Leaf */}
              <path d="M22 15 Q 30 5 35 15 Q 35 25 22 25 Z" fill="#22C55E" />
            </svg>
          </div>
          <span className="text-[26px] font-extrabold tracking-tight text-[#1E3A8A]">NEXACARE</span>
        </div>

        {/* Welcome Heading */}
        <h1 className="mb-8 text-[34px] font-bold leading-[1.3] tracking-normal text-white">
          Welcome to Your Patient Portal.<br />
          Access your health records,<br />
          appointments, and<br />
          communication securely.
        </h1>

        {/* Features List */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-4 text-[16px] font-medium text-white/95 mt-4">
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 rounded-full bg-white" />
            <span>View Test Results</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 rounded-full bg-white" />
            <span>Schedule Appointments</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 rounded-full bg-white" />
            <span>Message Your Doctor</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 rounded-full bg-white" />
            <span>Secure & Confidential</span>
          </div>
        </div>
      </div>

      {/* Doctors Illustration Area */}
      <div className="relative z-10 mt-auto flex h-[40%] min-h-[300px] w-full items-end justify-center">
        {/* Placeholder for the exact doctors image until provided */}
        <img
          src="/images/doctors-illustration.png"
          alt="HealthMed Doctors"
          className="relative z-20 h-full w-full max-h-[380px] object-contain object-bottom"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.nextElementSibling?.classList.remove('hidden');
          }}
        />
        {/* Fallback shapes if image is missing */}
        <div className="hidden absolute bottom-0 flex w-full justify-center gap-6 opacity-30">
          <div className="h-48 w-20 rounded-t-full bg-white/10" />
          <div className="h-64 w-24 rounded-t-full bg-white/10" />
          <div className="h-56 w-20 rounded-t-full bg-white/10" />
          <div className="h-40 w-16 rounded-t-full bg-white/10" />
        </div>
      </div>
    </div>
  );
}

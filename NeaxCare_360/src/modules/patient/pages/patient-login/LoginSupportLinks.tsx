import { PATIENT_LOGIN_SUPPORT } from './assets';

type Tone = 'light' | 'dark';

export function LoginSupportLinks({ tone }: { tone: Tone }) {
  const isLight = tone === 'light';
  const linkClass = isLight
    ? 'inline-flex items-center gap-1 text-[12.5px] font-medium text-white/90 underline-offset-4 hover:text-white hover:underline'
    : 'inline-flex items-center gap-1 text-[12.5px] font-medium text-[#526580] underline-offset-4 hover:text-[#0866E8]';

  return (
    <a href={PATIENT_LOGIN_SUPPORT.emailHref} className={linkClass}>
      <span>Help &amp; Support</span>
    </a>
  );
}

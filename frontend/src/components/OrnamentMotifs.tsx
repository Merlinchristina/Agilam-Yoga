export function LotusMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 6C27 16 25 25 32 36C39 25 37 16 32 6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M27 34C18 28 14 19 16 12C22 16 26 23 28 32"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M37 34C46 28 50 19 48 12C42 16 38 23 36 32"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 36C13 35 7 30 6 24C13 24 20 28 26 35"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M42 36C51 35 57 30 58 24C51 24 44 28 38 35"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M16 41C24 43 40 43 48 41"
        stroke="#FFD34E"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function KolamDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 my-4 ${className}`} aria-hidden="true">
      <span className="h-px w-12 sm:w-20 bg-[#00843D]/40" />
      <svg width="32" height="16" viewBox="0 0 32 16" fill="none" className="text-[#FFD34E]">
        <circle cx="16" cy="8" r="2.2" fill="currentColor" />
        <path
          d="M16 2C19.5 4.5 22.5 8 16 14C9.5 8 12.5 4.5 16 2Z"
          stroke="#075B32"
          strokeWidth="1.2"
        />
        <circle cx="6" cy="8" r="1.2" fill="#00843D" />
        <circle cx="26" cy="8" r="1.2" fill="#00843D" />
      </svg>
      <span className="h-px w-12 sm:w-20 bg-[#00843D]/40" />
    </div>
  );
}

export function BotanicalCorner({ className = 'w-32 h-32' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14 106C28 70 54 44 102 18"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M42 74C30 62 28 46 38 36C48 46 48 62 42 74Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M58 58C72 52 84 56 90 68C76 72 64 68 58 58Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M72 40C66 28 68 18 78 12C84 22 82 34 72 40Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function OrganicWaveSeparator({
  topColor = '#FFF8E5',
  bottomColor = '#FFD34E',
}: {
  topColor?: string;
  bottomColor?: string;
}) {
  return (
    <div
      className="w-full overflow-hidden leading-none select-none"
      style={{ backgroundColor: topColor }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 72"
        preserveAspectRatio="none"
        className="w-full h-8 sm:h-12 md:h-16 block"
      >
        <path
          d="M0,24 C280,68 540,4 820,38 C1080,68 1290,26 1440,18 L1440,72 L0,72 Z"
          fill={bottomColor}
        />
      </svg>
    </div>
  );
}

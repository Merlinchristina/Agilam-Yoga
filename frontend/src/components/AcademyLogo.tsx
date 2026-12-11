import { useEffect, useState } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { resolveMediaAssetUrl } from '../lib/api';
import { LotusMark } from './OrnamentMotifs';

interface AcademyLogoProps {
  variant?: 'header' | 'footer' | 'admin' | 'login';
  subtitle?: string;
}

/**
 * Renders the official Agilam Yoga Centre logo when supplied (via Admin upload
 * or drop-in `public/agilam-logo.png`), preserving original aspect ratio with
 * zero cropping or distortion. Falls back gracefully to the existing emblem
 * when no official image has been supplied yet.
 */
export function AcademyLogo({ variant = 'header', subtitle }: AcademyLogoProps) {
  const { data } = useSiteData();
  const uploadedLogo = data?.settings?.academy_logo;
  const [staticLogoAvailable, setStaticLogoAvailable] = useState(false);

  useEffect(() => {
    if (uploadedLogo?.url) {
      setStaticLogoAvailable(false);
      return;
    }
    let active = true;
    const probe = new Image();
    probe.onload = () => {
      if (active) setStaticLogoAvailable(true);
    };
    probe.onerror = () => {
      if (active) setStaticLogoAvailable(false);
    };
    probe.src = '/agilam-logo.png';
    return () => {
      active = false;
    };
  }, [uploadedLogo?.url]);

  const logoSrc = uploadedLogo?.url
    ? resolveMediaAssetUrl(uploadedLogo)
    : staticLogoAvailable
      ? '/agilam-logo.png'
      : null;

  // Keep browser favicon synced when an official logo image is supplied
  useEffect(() => {
    if (!logoSrc) return;
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.href = logoSrc;
    }
  }, [logoSrc]);

  if (logoSrc) {
    const sizeClass =
      variant === 'login'
        ? 'h-24 w-24'
        : variant === 'footer'
          ? 'h-16 w-16 sm:h-20 sm:w-20'
          : variant === 'admin'
            ? 'h-12 w-12'
            : 'h-16 w-16 sm:h-[72px] sm:w-[72px]';

    return (
      <div className="flex items-center gap-2.5">
        <div
          className={`${sizeClass} shrink-0 overflow-hidden rounded-full border-2 border-[#FFD34E]/75 bg-[#075B32]`}
        >
          <img
            src={logoSrc}
            alt="Agilam Yoga Centre"
            className="h-full w-full scale-[1.05] object-cover select-none"
          />
        </div>
        {subtitle && (
          <div className="leading-tight">
            <span className="font-serif-display block text-base font-semibold tracking-wider text-[#FFF8E5]">
              Agilam Admin
            </span>
            <span className="block text-[11px] text-[#FFD34E]">{subtitle}</span>
          </div>
        )}
      </div>
    );
  }

  if (variant === 'login') {
    return (
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#00843D] text-[#FFD34E]">
        <LotusMark className="h-7 w-7" />
      </div>
    );
  }

  if (variant === 'admin') {
    return (
      <div className="flex items-center gap-3">
        <LotusMark className="h-6 w-6 text-[#FFD34E]" />
        <div>
          <h1 className="font-serif-display text-lg font-semibold tracking-wide text-[#FFF8E5]">
            Agilam Admin
          </h1>
          {subtitle && <p className="text-[11px] text-[#FFD34E]">{subtitle}</p>}
        </div>
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#FFD34E]/50 bg-[#00843D] text-[#FFD34E]">
          <LotusMark className="h-6 w-6" />
        </div>
        <div>
          <h2 className="font-serif-display text-xl font-semibold tracking-wider text-[#FFF8E5]">
            AGILAM YOGA CENTRE
          </h2>
          <p className="font-tamil text-xs text-[#FFD34E]">அகிலம் யோகா மையம்</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#FFD34E]/50 bg-[#00843D] text-[#FFD34E] transition-transform duration-300 group-hover:scale-105">
        <LotusMark className="h-6 w-6" />
      </div>
      <div className="leading-tight">
        <span className="font-serif-display block text-base font-semibold tracking-wider text-[#FFF8E5] sm:text-lg">
          AGILAM YOGA CENTRE
        </span>
        <span className="font-tamil block text-[11px] tracking-wide text-[#FFD34E]">
          அகிலம் யோகா மையம் · Ariyalur
        </span>
      </div>
    </div>
  );
}

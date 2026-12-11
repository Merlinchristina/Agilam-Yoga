import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import { resolveMediaAssetUrl } from '../lib/api';
import type { HeroSlideItem, SiteSettings } from '../types';
import { BotanicalCorner, LotusMark } from './OrnamentMotifs';

const HERO_AUTOPLAY_MS = 7000;

/** Branded Golden Yellow & Bright Green fallback card when a slide has no uploaded photo. */
export function SlideFallbackVisual({
  introLabel,
  tamilName,
  heading,
}: {
  introLabel?: string | null;
  tamilName?: string | null;
  heading: string;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#075B32] via-[#00843D] to-[#075B32] p-8 text-center text-[#FFF8E5]">
      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#FFD34E]/60 bg-[#075B32]/60 text-[#FFD34E]">
        <LotusMark className="h-9 w-9" />
      </div>
      <p className="font-serif-display mt-4 text-2xl font-semibold text-[#FFFFFF] sm:text-3xl">
        {introLabel || heading}
      </p>
      {tamilName && (
        <p className="font-tamil mt-1.5 text-sm font-medium text-[#FFD34E] sm:text-base">
          {tamilName}
        </p>
      )}
      <span className="mt-4 inline-block rounded-full border border-[#FFD34E]/45 bg-[#075B32]/50 px-3.5 py-1 text-[11px] font-medium tracking-wider text-[#FFF8E5]/90">
        Agilam Yoga Centre · Ariyalur
      </span>
    </div>
  );
}

function SlideCta({
  text,
  url,
  variant,
}: {
  text: string;
  url: string;
  variant: 'primary' | 'secondary';
}) {
  if (!text.trim() || !url.trim()) return null;
  const isExternal = url.startsWith('http://') || url.startsWith('https://');
  const className =
    variant === 'primary'
      ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#00843D] px-6 py-3 text-sm font-semibold tracking-wide text-[#FFFFFF] shadow-sm transition-colors duration-200 hover:bg-[#075B32]'
      : 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#00843D] bg-[#FFFFFF] px-6 py-3 text-sm font-semibold tracking-wide text-[#075B32] transition-colors duration-200 hover:bg-[#FFD34E]/45';

  const icon =
    variant === 'primary' ? (
      <ArrowRight className="h-4 w-4 shrink-0" />
    ) : (
      <Calendar className="h-4 w-4 shrink-0 text-[#00843D]" />
    );

  if (isExternal) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className={className}>
        {variant === 'secondary' && icon}
        <span>{text}</span>
        {variant === 'primary' && icon}
      </a>
    );
  }

  return (
    <Link to={url} className={className}>
      {variant === 'secondary' && icon}
      <span>{text}</span>
      {variant === 'primary' && icon}
    </Link>
  );
}

export function HeroSlider({
  slides,
  fallbackSettings,
}: {
  slides: HeroSlideItem[];
  fallbackSettings?: SiteSettings;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualResetKey, setManualResetKey] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  // Fallback synthetic slide if admin disabled/drafted all slides
  const effectiveSlides: HeroSlideItem[] =
    slides.length > 0
      ? slides
      : [
          {
            id: 'fallback-hero',
            intro_label: 'Yoga Training',
            tamil_name: 'யோகப் பயிற்சி',
            heading:
              fallbackSettings?.hero_headline || 'Find Your Strength. Discover Your Balance.',
            description:
              fallbackSettings?.hero_subheadline ||
              'Where ancient wisdom meets modern discipline. Experience yoga, movement and traditional arts at Agilam Yoga Centre.',
            desktop_image_id: fallbackSettings?.hero_image_id || null,
            desktop_image:
              fallbackSettings?.hero_image && !fallbackSettings.hero_image.is_placeholder
                ? fallbackSettings.hero_image
                : null,
            mobile_image_id: null,
            mobile_image: null,
            image_position: 'center center',
            primary_cta_text: fallbackSettings?.hero_cta_primary || 'Explore Our Programs',
            primary_cta_url: '/programs',
            secondary_cta_text: fallbackSettings?.hero_cta_secondary || 'Book a Class',
            secondary_cta_url: '/book',
            display_order: 1,
            is_active: true,
            status: 'published',
            created_at: '',
            updated_at: '',
          },
        ];

  useEffect(() => {
    if (activeIndex >= effectiveSlides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, effectiveSlides.length]);

  // Single managed 7000ms interval that runs independently of hover/focus and loops continuously
  useEffect(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (effectiveSlides.length <= 1) {
      return;
    }

    intervalRef.current = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % effectiveSlides.length);
    }, HERO_AUTOPLAY_MS);

    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [effectiveSlides.length, manualResetKey]);

  const goManualNext = useCallback(() => {
    if (effectiveSlides.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % effectiveSlides.length);
    setManualResetKey((k) => k + 1);
  }, [effectiveSlides.length]);

  const goManualPrev = useCallback(() => {
    if (effectiveSlides.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + effectiveSlides.length) % effectiveSlides.length);
    setManualResetKey((k) => k + 1);
  }, [effectiveSlides.length]);

  const goManualIndex = useCallback(
    (idx: number) => {
      if (effectiveSlides.length <= 1) return;
      setActiveIndex(idx);
      setManualResetKey((k) => k + 1);
    },
    [effectiveSlides.length],
  );

  const currentSlide = effectiveSlides[activeIndex] || effectiveSlides[0];
  // Only render genuine admin-uploaded photographs; never display stock/seed placeholder assets
  const desktopImg =
    currentSlide.desktop_image && !currentSlide.desktop_image.is_placeholder
      ? currentSlide.desktop_image
      : null;
  const mobileImg =
    currentSlide.mobile_image && !currentSlide.mobile_image.is_placeholder
      ? currentSlide.mobile_image
      : null;
  const imgPosition = currentSlide.image_position || 'center center';

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (effectiveSlides.length <= 1) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goManualNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goManualPrev();
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null || effectiveSlides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goManualNext();
      else goManualPrev();
    }
  };

  return (
    <section
      className="relative overflow-x-clip bg-[#FFF8E5] sunlight-wash focus:outline-none"
      aria-roledescription="carousel"
      aria-label="Agilam Yoga Centre Highlights"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <BotanicalCorner className="pointer-events-none absolute -left-6 top-4 h-28 w-28 text-[#00843D]/15 sm:h-40 sm:w-40" />

      <div className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 sm:pb-12 sm:pt-8 lg:px-8 lg:pb-14 lg:pt-10">
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Stable Copy Column (prevents vertical jumps across transitions) */}
          <div className="order-2 lg:order-1 lg:col-span-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentSlide.id}
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: 'easeInOut' }}
                className="flex flex-col justify-center space-y-4 lg:min-h-[340px]"
              >
                {(currentSlide.intro_label || currentSlide.tamil_name) && (
                  <div className="inline-flex w-fit max-w-full flex-col gap-0.5 rounded-2xl border border-[#FFD34E] bg-[#FFFFFF] px-4 py-2 shadow-sm">
                    {currentSlide.intro_label && (
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#075B32] sm:text-sm">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#FFD34E] ring-1 ring-[#00843D]/40" />
                        <span>{currentSlide.intro_label}</span>
                      </div>
                    )}
                    {currentSlide.tamil_name && (
                      <p className="font-tamil text-sm font-medium leading-snug text-[#00843D] sm:text-base">
                        {currentSlide.tamil_name}
                      </p>
                    )}
                  </div>
                )}

                <h1 className="heading-hero break-words text-[#075B32]">
                  {currentSlide.heading}
                </h1>

                {currentSlide.description && (
                  <p className="text-fluid-body max-w-xl leading-relaxed text-[#1E3A2A]/90">
                    {currentSlide.description}
                  </p>
                )}

                {(currentSlide.primary_cta_text || currentSlide.secondary_cta_text) && (
                  <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                    <SlideCta
                      text={currentSlide.primary_cta_text}
                      url={currentSlide.primary_cta_url}
                      variant="primary"
                    />
                    <SlideCta
                      text={currentSlide.secondary_cta_text}
                      url={currentSlide.secondary_cta_url}
                      variant="secondary"
                    />
                  </div>
                )}

                {/* Official Registration & Affiliation strip shown across every slide */}
                <div className="inline-flex flex-col gap-1 rounded-2xl border border-[#FFD34E] bg-[#FFFFFF]/90 px-3.5 py-2 text-[11px] text-[#1E3A2A] shadow-sm">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#075B32]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#00843D]" />
                    <span>Registered by Agilam Charitable Trust</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pl-5">
                    <span>
                      Trust Reg:{' '}
                      <strong className="select-all font-mono text-[#075B32]">BK 4/16/2019</strong>
                    </span>
                    <span className="text-[#00843D]/40" aria-hidden="true">
                      |
                    </span>
                    <span>
                      VO/NGO ID:{' '}
                      <strong className="select-all font-mono text-[#075B32]">TN/2022/0314258</strong>
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Stable Image Frame */}
          <div className="order-1 lg:order-2 lg:col-span-6">
            <div className="relative mx-auto max-w-2xl">
              <div
                className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.75rem] border-2 border-[#FFD34E] bg-[#FFFFFF] shadow-xl lg:aspect-[5/4]"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={currentSlide.id}
                    initial={prefersReducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: 'easeInOut' }}
                    className="h-full w-full"
                  >
                    {desktopImg || mobileImg ? (
                      <>
                        {mobileImg && (
                          <img
                            src={resolveMediaAssetUrl(mobileImg)}
                            alt={mobileImg.alt_text || currentSlide.heading}
                            style={{ objectPosition: imgPosition }}
                            className="h-full w-full object-cover md:hidden"
                          />
                        )}
                        {desktopImg && (
                          <img
                            src={resolveMediaAssetUrl(desktopImg)}
                            alt={desktopImg.alt_text || currentSlide.heading}
                            style={{ objectPosition: imgPosition }}
                            className={`h-full w-full object-cover ${
                              mobileImg ? 'hidden md:block' : 'block'
                            }`}
                          />
                        )}
                        {!desktopImg && mobileImg && (
                          <img
                            src={resolveMediaAssetUrl(mobileImg)}
                            alt={mobileImg.alt_text || currentSlide.heading}
                            style={{ objectPosition: imgPosition }}
                            className="hidden h-full w-full object-cover md:block"
                          />
                        )}
                      </>
                    ) : (
                      <SlideFallbackVisual
                        introLabel={currentSlide.intro_label}
                        tamilName={currentSlide.tamil_name}
                        heading={currentSlide.heading}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Unobtrusive Slide Index Badge */}
                {effectiveSlides.length > 1 && (
                  <span className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-full border border-[#FFD34E]/50 bg-[#075B32]/80 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#FFF8E5] backdrop-blur-sm">
                    {String(activeIndex + 1).padStart(2, '0')} /{' '}
                    {String(effectiveSlides.length).padStart(2, '0')}
                  </span>
                )}

                {/* Previous / Next Controls */}
                {effectiveSlides.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={goManualPrev}
                      aria-label="Previous slide"
                      className="absolute left-2.5 top-1/2 z-10 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#075B32]/75 text-[#FFF8E5] backdrop-blur-sm transition-colors hover:bg-[#00843D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD34E] sm:left-3 sm:h-10 sm:w-10"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={goManualNext}
                      aria-label="Next slide"
                      className="absolute right-2.5 top-1/2 z-10 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#075B32]/75 text-[#FFF8E5] backdrop-blur-sm transition-colors hover:bg-[#00843D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD34E] sm:right-3 sm:h-10 sm:w-10"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Pagination Dots */}
        {effectiveSlides.length > 1 && (
          <div
            className="mt-6 flex items-center justify-center gap-2 sm:mt-7"
            role="tablist"
            aria-label="Slide selector"
          >
            {effectiveSlides.map((slide, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Go to slide ${idx + 1}: ${slide.heading}`}
                  onClick={() => goManualIndex(idx)}
                  className={`h-2.5 rounded-full transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00843D] ${
                    isSelected ? 'w-8 bg-[#00843D]' : 'w-2.5 bg-[#00843D]/30 hover:bg-[#00843D]/65'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

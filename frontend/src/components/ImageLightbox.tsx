import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { resolveMediaUrl } from '../lib/api';

export interface LightboxImageItem {
  id: string;
  title?: string;
  caption?: string;
  category?: string;
  url: string;
}

export function ImageLightbox({
  items,
  activeIndex,
  onClose,
  onNavigate,
}: {
  items: LightboxImageItem[];
  activeIndex: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}) {
  const active = activeIndex !== null ? items[activeIndex] : null;
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        onNavigate((activeIndex + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        onNavigate((activeIndex - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, items.length, onClose, onNavigate]);

  const hasMetadata = Boolean(active?.title || active?.caption || active?.category);

  return (
    <AnimatePresence>
      {active && activeIndex !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#075B32]/92 p-4 backdrop-blur-sm"
          onClick={onClose}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || items.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) > 45) {
              if (delta < 0) onNavigate((activeIndex + 1) % items.length);
              else onNavigate((activeIndex - 1 + items.length) % items.length);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-label={active.title || 'Photo preview'}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF8E5]/15 text-[#FFF8E5] transition-colors hover:bg-[#FFF8E5]/25"
            aria-label="Close preview"
          >
            <X className="h-5 w-5" />
          </button>

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate((activeIndex - 1 + items.length) % items.length);
                }}
                className="absolute left-3 top-1/2 z-10 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF8E5]/20 text-[#FFF8E5] transition-colors hover:bg-[#FFF8E5]/30 sm:left-6"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate((activeIndex + 1) % items.length);
                }}
                className="absolute right-3 top-1/2 z-10 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF8E5]/20 text-[#FFF8E5] transition-colors hover:bg-[#FFF8E5]/30 sm:right-6"
                aria-label="Next image"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-[#FFFFFF] shadow-2xl"
          >
            <div className="relative bg-[#075B32]/5">
              <img
                src={resolveMediaUrl(active.url)}
                alt={active.title || 'Agilam Yoga Centre activity photograph'}
                className={`mx-auto w-full object-contain ${
                  hasMetadata ? 'max-h-[70vh]' : 'max-h-[82vh]'
                }`}
              />
              {items.length > 1 && (
                <span className="absolute bottom-3 right-3 rounded-full border border-[#FFD34E]/50 bg-[#075B32]/85 px-3 py-1 font-mono text-xs font-medium text-[#FFF8E5]">
                  {activeIndex + 1} / {items.length}
                </span>
              )}
            </div>
            {hasMetadata && (
              <div className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  {active.title && (
                    <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
                      {active.title}
                    </h3>
                  )}
                  {active.caption && (
                    <p className="text-sm text-[#1E3A2A]/85">{active.caption}</p>
                  )}
                </div>
                {active.category && (
                  <span className="self-start rounded-full bg-[#FFD34E] px-3 py-1 text-xs font-semibold text-[#075B32] sm:self-center">
                    {active.category}
                  </span>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

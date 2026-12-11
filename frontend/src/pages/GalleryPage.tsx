import { useEffect, useMemo, useState } from 'react';
import { Expand, Image as ImageIcon } from 'lucide-react';
import { publicApi, resolveMediaUrl } from '../lib/api';
import type { MediaAsset } from '../types';
import { KolamDivider, LotusMark } from '../components/OrnamentMotifs';
import { ImageLightbox } from '../components/ImageLightbox';
import { SeoHead } from '../components/SeoHead';

const GALLERY_PAGE_SIZE = 18;

export function GalleryPage() {
  const [items, setItems] = useState<MediaAsset[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    publicApi
      .getGallery(undefined, 1, GALLERY_PAGE_SIZE)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setPage(res.page || 1);
        setHasMore(Boolean(res.hasMore));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load gallery.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await publicApi.getGallery(undefined, nextPage, GALLERY_PAGE_SIZE);
      setItems((prev) => [...prev, ...res.items]);
      setPage(res.page || nextPage);
      setHasMore(Boolean(res.hasMore));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load more photos.');
    } finally {
      setLoadingMore(false);
    }
  };

  const lightboxItems = useMemo(
    () => items.map((item) => ({ id: item.id, url: item.url })),
    [items],
  );

  return (
    <div className="bg-[#FFF8E5]">
      <SeoHead
        title="Photo Gallery | Agilam Yoga Centre, Ariyalur"
        description="Explore photographs of Yoga, Silambam, student activities, and achievements at Agilam Yoga Centre in Ariyalur, Tamil Nadu."
        canonicalPath="/gallery"
      />
      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <LotusMark className="mx-auto h-9 w-9 text-[#00843D]" />
          <span className="mt-3 inline-block rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#075B32]">
            Photo Gallery
          </span>
          <h1 className="heading-hero mt-3 text-[#075B32]">Our Activities &amp; Achievements</h1>
          <KolamDivider />
        </div>
      </section>

      <section className="py-12 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="aspect-[4/3] animate-pulse rounded-3xl bg-[#FFD34E]/30"
                />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-3xl border border-red-600/30 bg-[#FFFFFF] p-8 text-center text-sm text-red-900">
              {error}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-12 text-center">
              <ImageIcon className="mx-auto h-10 w-10 text-[#00843D]" />
              <p className="mt-3 text-sm text-[#1E3A2A]/85">
                Photos of our activities and achievements will appear here as soon as they are
                uploaded.
              </p>
            </div>
          ) : (
            <div className="columns-1 gap-6 space-y-6 sm:columns-2 lg:columns-3">
              {items.map((item, idx) => (
                <figure
                  key={item.id}
                  className="group break-inside-avoid overflow-hidden rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] shadow-sm transition-shadow duration-300 hover:shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`View activity photo ${idx + 1}`}
                    className="relative block w-full overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00843D]"
                  >
                    <img
                      src={resolveMediaUrl(item.url)}
                      alt="Agilam Yoga Centre activity"
                      loading="lazy"
                      decoding="async"
                      className="w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#075B32]/80 text-[#FFF8E5] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <Expand className="h-4 w-4" />
                    </span>
                  </button>
                </figure>
              ))}
            </div>
          )}

          {hasMore && (
            <div className="mt-10 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D] bg-[#FFFFFF] px-7 py-2.5 text-sm font-semibold text-[#00843D] transition-colors hover:bg-[#00843D] hover:text-[#FFFFFF] disabled:opacity-60"
              >
                <span>{loadingMore ? 'Loading...' : 'Load More Photos'}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <ImageLightbox
        items={lightboxItems}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(idx) => setLightboxIndex(idx)}
      />
    </div>
  );
}

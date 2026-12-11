import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Award, FileBadge, MapPin } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { KolamDivider, LotusMark } from '../components/OrnamentMotifs';
import { ImageLightbox, type LightboxImageItem } from '../components/ImageLightbox';
import { SeoHead } from '../components/SeoHead';

export function AchievementsPage() {
  const { data } = useSiteData();
  const achievements = data?.achievements || [];
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [certPreview, setCertPreview] = useState<LightboxImageItem | null>(null);

  const years = useMemo(() => {
    const uniq = Array.from(new Set(achievements.map((a) => String(a.year))));
    return ['All', ...uniq];
  }, [achievements]);

  const visible = useMemo(() => {
    if (selectedYear === 'All') return achievements;
    return achievements.filter((a) => String(a.year) === selectedYear);
  }, [achievements, selectedYear]);

  return (
    <div className="bg-[#FFF8E5]">
      <SeoHead
        title="Achievements & Recognitions (2020–2026) | Agilam Yoga Centre"
        description="View verified Yoga, Silambam, and multidisciplinary recognitions and awards earned by Agilam Yoga Centre and Founder Hariprasath in Ariyalur."
        canonicalPath="/achievements"
      />
      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <LotusMark className="mx-auto h-9 w-9 text-[#00843D]" />
          <span className="mt-3 inline-block rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#075B32]">
            2020 – 2026 Honours
          </span>
          <h1 className="heading-hero mt-3 text-[#075B32]">Achievements &amp; Records</h1>
          <p className="mt-4 text-fluid-body text-[#1E3A2A]/90">
            Verified milestones in Yoga, Silambam, and multidisciplinary dedication from 2020 to
            2026.
          </p>
          <KolamDivider />

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {years.map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => setSelectedYear(year)}
                className={`min-h-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                  selectedYear === year
                    ? 'bg-[#00843D] text-[#FFFFFF]'
                    : 'border border-[#FFD34E] bg-[#FFF8E5] text-[#075B32] hover:border-[#00843D]'
                }`}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {visible.map((ach, idx) => (
              <motion.article
                key={ach.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: Math.min(idx * 0.04, 0.25) }}
                className="flex flex-col justify-between rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-[#00843D] px-3.5 py-1 text-xs font-semibold text-[#FFFFFF]">
                      {ach.year}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#075B32]">
                      <Award className="h-4 w-4 text-[#00843D]" />
                      <span>{ach.category}</span>
                    </span>
                  </div>

                  <h2 className="font-serif-display mt-4 text-2xl font-semibold text-[#075B32]">
                    {ach.title}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#1E3A2A]/90">
                    {ach.description}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#FFD34E]/60 pt-4 text-xs text-[#00843D]">
                  <span className="inline-flex items-center gap-1">
                    {ach.location && (
                      <>
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{ach.location}</span>
                      </>
                    )}
                  </span>

                  {ach.certificate_image && (
                    <button
                      type="button"
                      onClick={() =>
                        setCertPreview({
                          id: ach.certificate_image!.id,
                          title: ach.title,
                          caption: ach.description,
                          category: `${ach.year}`,
                          url: ach.certificate_image!.url,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD34E] px-3 py-1 font-semibold text-[#075B32] hover:bg-[#FFD34E]/80"
                    >
                      <FileBadge className="h-3.5 w-3.5" />
                      <span>Certificate</span>
                    </button>
                  )}
                </div>
              </motion.article>
            ))}
          </div>

          <div className="mt-14 text-center">
            <Link
              to="/founder"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-7 py-3 text-sm font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
            >
              Read Full Founder Profile
            </Link>
          </div>
        </div>
      </section>

      <ImageLightbox
        items={certPreview ? [certPreview] : []}
        activeIndex={certPreview ? 0 : null}
        onClose={() => setCertPreview(null)}
        onNavigate={() => undefined}
      />
    </div>
  );
}

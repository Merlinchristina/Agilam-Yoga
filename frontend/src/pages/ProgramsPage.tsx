import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Clock, Users } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { resolveMediaUrl } from '../lib/api';
import { KolamDivider, LotusMark } from '../components/OrnamentMotifs';
import { SeoHead } from '../components/SeoHead';

export function ProgramsPage() {
  const { data, loading } = useSiteData();
  const programs = data?.programs || [];

  return (
    <div className="bg-[#FFF8E5]">
      <SeoHead
        title="Programs & Classes | Agilam Yoga Centre, Ariyalur"
        description="Explore Yoga Training, Silambam Training, Thirukkural Learning, Handwriting Development, and Western Keyboard Training at Agilam Yoga Centre in Ariyalur."
        canonicalPath="/programs"
      />
      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <LotusMark className="mx-auto h-9 w-9 text-[#00843D]" />
          <span className="mt-3 inline-block rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#075B32]">
            Holistic Curriculum
          </span>
          <h1 className="heading-hero mt-3 text-[#075B32]">Programs at Agilam</h1>
          <p className="mt-4 text-fluid-body text-[#1E3A2A]/90">
            Thoughtfully structured training in Yoga, traditional Silambam, Thirukkural Learning,
            Handwriting Development, and Western Keyboard music for children and adults.
          </p>
          <KolamDivider />
        </div>
      </section>

      <section className="py-12 sm:py-20">
        <div className="mx-auto max-w-7xl space-y-16 px-4 sm:px-6 lg:px-8">
          {loading && programs.length === 0 ? (
            <p className="text-center text-sm text-[#1E3A2A]">Loading programs...</p>
          ) : (
            programs.map((program, idx) => {
              const reversed = idx % 2 === 1;
              return (
                <motion.article
                  id={program.slug}
                  key={program.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-60px' }}
                  transition={{ duration: 0.5 }}
                  className="scroll-mt-24 overflow-hidden rounded-[2rem] border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm sm:p-8 lg:p-10"
                >
                  <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
                    <div className={`space-y-4 lg:col-span-5 ${reversed ? 'lg:order-2' : ''}`}>
                      <div className="overflow-hidden rounded-3xl border border-[#FFD34E] bg-[#FFF8E5]">
                        {program.main_image ? (
                          <img
                            src={resolveMediaUrl(program.main_image.url)}
                            alt={program.main_image.alt_text || program.name}
                            loading="lazy"
                            className="aspect-[4/3] w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-[4/3] items-center justify-center text-sm text-[#1E3A2A]/75">
                            Photograph configurable via Admin Dashboard
                          </div>
                        )}
                      </div>

                      {program.gallery_images.length > 1 && (
                        <div className="grid grid-cols-3 gap-2.5">
                          {program.gallery_images.slice(0, 3).map((extra) => (
                            <div
                              key={extra.id}
                              className="overflow-hidden rounded-xl border border-[#FFD34E]"
                            >
                              <img
                                src={resolveMediaUrl(extra.url)}
                                alt={extra.alt_text || extra.title}
                                loading="lazy"
                                className="aspect-[4/3] w-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className={`space-y-5 lg:col-span-7 ${reversed ? 'lg:order-1' : ''}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center rounded-full bg-[#FFD34E]/60 px-3.5 py-1 text-xs font-semibold text-[#075B32]">
                          Program 0{idx + 1}
                        </div>
                        {program.program_type === 'seasonal' && (
                          <div className="inline-flex items-center rounded-full bg-[#00843D] px-3.5 py-1 text-xs font-semibold text-[#FFFFFF]">
                            Seasonal Program
                          </div>
                        )}
                      </div>

                      <div>
                        <h2 className="heading-section text-[#075B32]">{program.name}</h2>
                        {program.tamil_name && (
                          <p className="font-tamil mt-1 text-base font-medium text-[#00843D]">
                            {program.tamil_name}
                          </p>
                        )}
                      </div>

                      <p className="text-fluid-body leading-relaxed text-[#1E3A2A]/90">
                        {program.full_description}
                      </p>

                      {(program.start_date || program.end_date) && (
                        <div className="inline-flex items-center gap-2 rounded-full border border-[#FFD34E] bg-[#FFF8E5] px-4 py-1.5 text-xs font-medium text-[#075B32]">
                          <Calendar className="h-3.5 w-3.5 text-[#00843D]" />
                          <span>
                            {program.start_date || 'TBA'} – {program.end_date || 'TBA'}
                          </span>
                        </div>
                      )}

                      {/* Suitable Audience and Schedule Timings */}
                      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4 sm:grid-cols-2">
                        <div className="flex items-start gap-2">
                          <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#00843D]" />
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#075B32]">
                              Suitable Audience
                            </p>
                            <p className="text-xs text-[#1E3A2A]">
                              {program.suitable_audience || 'Confirmed upon enquiry'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#00843D]" />
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#075B32]">
                              Schedule
                            </p>
                            <p className="text-xs text-[#1E3A2A]">
                              {program.schedule || 'Shared upon enquiry'}
                            </p>
                          </div>
                        </div>
                      </div>

                      {program.booking_enabled !== false && (
                        <div className="flex flex-wrap gap-3 pt-2">
                          <Link
                            to={`/book?program=${encodeURIComponent(program.id)}`}
                            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-6 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32]"
                          >
                            <Calendar className="h-4 w-4" />
                            <span>Book a Class</span>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

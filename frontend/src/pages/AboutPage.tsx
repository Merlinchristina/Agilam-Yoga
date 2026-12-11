import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, Eye, Heart, ShieldCheck, Sparkles } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { resolveMediaAssetUrl } from '../lib/api';
import { CENTRE_FACILITIES } from '../components/CentreFacilities';
import { KolamDivider, LotusMark } from '../components/OrnamentMotifs';
import { SeoHead } from '../components/SeoHead';

export function AboutPage() {
  const { data } = useSiteData();
  const settings = data?.settings;
  const aboutImages = settings?.about_images || [];

  return (
    <div className="bg-[#FFF8E5]">
      <SeoHead
        title="About Agilam Yoga Centre | Ariyalur Sanctuary & Facilities"
        description="Learn about Agilam Yoga Centre in Ariyalur, registered by Agilam Charitable Trust (BK 4/16/2019), our vision, mission, philosophy, and centre facilities."
        canonicalPath="/about"
      />
      {/* Page Hero */}
      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <LotusMark className="mx-auto h-9 w-9 text-[#00843D]" />
          <span className="mt-3 inline-block rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#075B32]">
            Our Sanctuary · Ariyalur
          </span>
          <h1 className="heading-hero mt-3 text-[#075B32]">About Agilam Yoga Centre</h1>
          <p className="mt-4 text-fluid-body text-[#1E3A2A]/90">
            {settings?.intro_description ||
              'Agilam Yoga Centre is a multidisciplinary centre focused on yoga, physical discipline, traditional arts and the holistic development of individuals.'}
          </p>
          <KolamDivider />
        </div>
      </section>

      {/* Our Story */}
      <section className="py-14 sm:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="space-y-4 lg:col-span-6"
          >
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00843D]">
              Our Story
            </span>
            <h2 className="heading-section text-[#075B32]">
              Rooted in Tradition, Open to Every Learner
            </h2>
            <p className="text-fluid-body leading-relaxed text-[#1E3A2A]/90">
              {settings?.about_story}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="overflow-hidden rounded-3xl border-2 border-[#FFD34E] bg-[#FFFFFF] shadow-lg">
              {aboutImages[0] || settings?.intro_image ? (
                <img
                  src={resolveMediaAssetUrl(aboutImages[0] || settings?.intro_image)}
                  alt={(aboutImages[0] || settings?.intro_image)?.alt_text || 'Agilam Yoga Centre'}
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-[#FFD34E]/20 p-8 text-sm text-[#1E3A2A]">
                  Academy photograph manageable in Admin Dashboard
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Registration & Affiliation */}
      <section className="pb-14 sm:pb-16" aria-labelledby="registration-affiliation-heading">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border-2 border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00843D] text-[#FFD34E]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <span className="inline-block rounded-full bg-[#FFD34E]/45 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#075B32]">
                    Official Record
                  </span>
                  <h2
                    id="registration-affiliation-heading"
                    className="heading-card mt-2 text-[#075B32]"
                  >
                    Registration &amp; Affiliation
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#1E3A2A]">
                    Agilam Yoga Centre is registered by Agilam Charitable Trust.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] px-4 py-3">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#00843D]">
                      Trust Registration Number
                    </span>
                    <span className="mt-1 block select-all font-mono text-sm font-semibold text-[#075B32]">
                      BK 4/16/2019
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] px-4 py-3">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#00843D]">
                      VO/NGO Unique ID
                    </span>
                    <span className="mt-1 block select-all font-mono text-sm font-semibold text-[#075B32]">
                      TN/2022/0314258
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vision, Mission, Philosophy */}
      <section className="bg-[#FFD34E]/20 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                title: 'Our Vision',
                icon: Eye,
                body: settings?.about_vision,
              },
              {
                title: 'Our Mission',
                icon: Compass,
                body: settings?.about_mission,
              },
              {
                title: 'Our Philosophy',
                icon: Heart,
                body: settings?.about_philosophy,
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-7 shadow-sm"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#00843D] text-[#FFD34E]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="heading-card mt-5 text-[#075B32]">{card.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#1E3A2A]/90">{card.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Centre Facilities */}
      <section className="bg-[#FFFFFF] py-14 sm:py-16" aria-labelledby="about-facilities-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
              Amenities &amp; Safety
            </span>
            <h2 id="about-facilities-heading" className="heading-section mt-2 text-[#075B32]">
              Centre Facilities
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#1E3A2A]/85 sm:text-base">
              Designed for comfort, uninterrupted practice, and student safety across all sessions.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {CENTRE_FACILITIES.map((facility) => {
              const Icon = facility.icon;
              return (
                <div
                  key={facility.label}
                  className="rounded-3xl border border-[#FFD34E] bg-[#FFF8E5] p-5 shadow-sm transition-colors hover:border-[#00843D]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#00843D] text-[#FFD34E]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-serif-display mt-3.5 text-lg font-semibold text-[#075B32]">
                    {facility.label}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1E3A2A]/85">
                    {facility.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Our Approach + Academy Photographs */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
              <Sparkles className="h-4 w-4 text-[#00843D]" />
              <span>Pedagogy &amp; Practice</span>
            </span>
            <h2 className="heading-section mt-3 text-[#075B32]">
              Our Approach to Yoga and Traditional Arts
            </h2>
            <p className="mt-4 text-fluid-body leading-relaxed text-[#1E3A2A]/90">
              {settings?.about_approach}
            </p>
          </div>

          {aboutImages.length > 0 && (
            <div
              className={`mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 ${
                aboutImages.length === 2 ? 'mx-auto max-w-4xl lg:grid-cols-2' : 'lg:grid-cols-3'
              }`}
            >
              {aboutImages.map((img) => (
                <div
                  key={img.id}
                  className="overflow-hidden rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] shadow-sm"
                >
                  <img
                    src={resolveMediaAssetUrl(img)}
                    alt={img.alt_text || img.title || 'Agilam Yoga Centre'}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="mt-14 rounded-3xl bg-[#075B32] px-6 py-10 text-center text-[#FFF8E5] sm:px-10">
            <h3 className="font-serif-display text-2xl font-semibold text-[#FFF8E5] sm:text-3xl">
              Explore Our Core Disciplines
            </h3>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-[#FFF8E5]/85">
              Discover Yoga Training, Silambam Training, Thirukkural Learning, Handwriting
              Development, and Western Keyboard Training tailored for steady growth.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/programs"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#FFD34E] px-7 py-3 text-sm font-semibold text-[#075B32] hover:bg-[#FFF8E5]"
              >
                <span>Explore Programs</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/book"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#FFD34E]/70 px-7 py-3 text-sm font-semibold text-[#FFF8E5] hover:bg-[#00843D]"
              >
                <span>Book a Class</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Calendar,
  Expand,
  Instagram,
  Mail,
  MessageCircle,
  Phone,
  UserCheck,
} from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { buildPublicWhatsAppLink, resolveMediaAssetUrl, resolveMediaUrl } from '../lib/api';
import { buildYouTubeEmbedUrl } from '../lib/youtube';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { CENTRE_FACILITIES } from '../components/CentreFacilities';
import { HeroSlider } from '../components/HeroSlider';
import { SeoHead } from '../components/SeoHead';
import {
  BotanicalCorner,
  KolamDivider,
  LotusMark,
  OrganicWaveSeparator,
} from '../components/OrnamentMotifs';
import { ImageLightbox } from '../components/ImageLightbox';

export function HomePage() {
  const { data, loading, error } = useSiteData();
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const settings = data?.settings;
  const programs = data?.programs || [];
  const founder = data?.founder;
  const achievements = data?.achievements || [];
  const gallery = data?.gallery || [];

  const recentGallery = useMemo(() => gallery.slice(0, 8), [gallery]);
  const youtubeVideos = useMemo(() => {
    const rawUrls = [
      settings?.homepage_youtube_url_1,
      settings?.homepage_youtube_url_2,
    ];
    return rawUrls
      .map((url, index) => {
        const embedUrl = buildYouTubeEmbedUrl(url);
        if (!embedUrl) return null;
        return {
          key: `youtube-slot-${index + 1}`,
          embedUrl,
          title: `Agilam Yoga Centre Activity Video ${index + 1}`,
        };
      })
      .filter((v): v is { key: string; embedUrl: string; title: string } => Boolean(v));
  }, [settings?.homepage_youtube_url_1, settings?.homepage_youtube_url_2]);
  const randomGalleryIntroPhoto = useMemo(() => {
    if (gallery.length === 0) return null;
    const randomIndex = Math.floor(Math.random() * gallery.length);
    return gallery[randomIndex] || gallery[0];
  }, [gallery]);
  const galleryLightboxItems = useMemo(
    () => recentGallery.map((item) => ({ id: item.id, url: item.url })),
    [recentGallery],
  );

  const featuredAchievements = useMemo(() => {
    // Pick key milestones across 2020 to 2026 for homepage timeline preview
    const byYear = new Map<number, (typeof achievements)[number]>();
    for (const ach of achievements) {
      if (!byYear.has(ach.year)) {
        byYear.set(ach.year, ach);
      }
    }
    return Array.from(byYear.values()).slice(0, 7);
  }, [achievements]);

  const whatsappNumber =
    settings?.contact_whatsapp || founder?.whatsapp_number || settings?.contact_phone || '';
  const whatsappUrl = buildPublicWhatsAppLink(
    whatsappNumber,
    'Hello Agilam Yoga Centre, I would like to learn more about your classes and book a session.',
  );

  const orgJsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'SportsActivityLocation',
      name: 'Agilam Yoga Centre',
      description:
        'Holistic training centre in Ariyalur, Tamil Nadu offering Yoga Training, traditional Silambam, Thirukkural Learning, Handwriting Development, and Western Keyboard Training.',
      url: typeof window !== 'undefined' ? window.location.origin : 'https://www.agilamyogacentre.in',
      ...(settings?.contact_phone && settings.contact_phone !== 'Phone number to be updated'
        ? { telephone: settings.contact_phone }
        : {}),
      address: {
        '@type': 'PostalAddress',
        streetAddress:
          'Government Arts and Science, Jeeva Nandan Complex, College Road, Rajaji Nagar-2, Kamarajar Nagar',
        addressLocality: 'Ariyalur',
        addressRegion: 'Tamil Nadu',
        postalCode: '621713',
        addressCountry: 'IN',
      },
      ...(founder?.full_name
        ? {
            founder: {
              '@type': 'Person',
              name: founder.full_name,
            },
          }
        : {}),
    }),
    [founder?.full_name, settings?.contact_phone],
  );

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center">
        <LotusMark className="mx-auto h-10 w-10 animate-pulse text-[#00843D]" />
        <p className="mt-4 text-sm text-[#1E3A2A]/80">Preparing your sanctuary...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="rounded-2xl border border-[#FFD34E] bg-[#FFFFFF] p-6 text-sm text-[#1E3A2A]">
          {error}
        </p>
      </div>
    );
  }

  const introImage =
    settings?.intro_image && !settings.intro_image.is_placeholder
      ? settings.intro_image
      : randomGalleryIntroPhoto || settings?.intro_image || null;
  const founderPhoto = founder?.photo;
  const founderEmail = founder?.email || settings?.contact_email || '';
  const founderInstagram = founder?.instagram_url || settings?.contact_instagram || '';
  const isFounderInstaUrl =
    founderInstagram.startsWith('http://') || founderInstagram.startsWith('https://');

  return (
    <div className="overflow-x-clip">
      <SeoHead
        title="Agilam Yoga Centre | Yoga, Silambam, Thirukkural, Handwriting & Keyboard in Ariyalur"
        description="Agilam Yoga Centre in Ariyalur, Tamil Nadu — holistic training in Yoga, traditional Silambam, Thirukkural Learning, Handwriting Development, and Western Keyboard guided by Founder Hariprasath."
        canonicalPath="/"
        jsonLd={orgJsonLd}
      />
      {/* SECTION B — DYNAMIC HERO SLIDER */}
      <HeroSlider slides={data?.slides || []} fallbackSettings={settings} />

      <OrganicWaveSeparator topColor="#FFF8E5" bottomColor="#FFFFFF" />

      {/* SECTION B2 — OUR ACTIVITIES & ACHIEVEMENTS */}
      <section className="bg-[#FFFFFF] py-14 sm:py-20" aria-labelledby="home-activities-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-block rounded-full bg-[#FFD34E]/45 px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
                Photo Gallery
              </span>
              <h2 id="home-activities-heading" className="heading-section mt-2 text-[#075B32]">
                Our Activities &amp; Achievements
              </h2>
            </div>

            <Link
              to="/gallery"
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold tracking-wide text-[#FFFFFF] shadow-sm transition-colors hover:bg-[#075B32]"
            >
              <span>View All</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {recentGallery.length === 0 ? (
            <div className="mt-8 rounded-3xl border border-[#FFD34E] bg-[#FFF8E5] p-10 text-center text-sm text-[#1E3A2A]/80">
              Photos uploaded in the Admin Gallery will appear here automatically.
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
              {recentGallery.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  aria-label={`View activity photo ${idx + 1}`}
                  className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00843D] sm:rounded-3xl"
                >
                  <img
                    src={resolveMediaUrl(item.url)}
                    alt="Agilam Yoga Centre activity"
                    loading="lazy"
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#075B32]/80 text-[#FFF8E5] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <Expand className="h-3.5 w-3.5" />
                  </span>
                </button>
              ))}
            </div>
          )}

          {gallery.length > recentGallery.length && (
            <div className="mt-8 text-center">
              <Link
                to="/gallery"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D] px-7 py-2.5 text-sm font-semibold text-[#00843D] transition-colors hover:bg-[#00843D] hover:text-[#FFFFFF]"
              >
                <span>View All Photos ({gallery.length})</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* SECTION C — INTRODUCTION */}
      <section className="bg-[#FFF8E5] py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-6"
          >
            <div className="overflow-hidden rounded-3xl border-2 border-[#FFD34E] bg-[#FFFFFF] shadow-md">
              {introImage ? (
                <img
                  src={resolveMediaAssetUrl(introImage)}
                  alt={introImage.alt_text || 'Agilam Yoga Centre sanctuary'}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover object-center transition-transform duration-500 hover:scale-[1.02]"
                />
              ) : (
                <div className="flex aspect-[4/3] items-center justify-center bg-[#FFD34E]/25 text-sm text-[#1E3A2A]">
                  Academy photograph configurable via Admin Dashboard
                </div>
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="space-y-6 lg:col-span-6"
          >
            <span className="inline-block rounded-full bg-[#FFD34E]/45 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
              Centre Facilities
            </span>
            <h2 className="heading-section text-[#075B32]">
              Safe, Comfortable &amp; Well-Equipped Centre.
            </h2>
            <p className="text-fluid-body leading-relaxed text-[#1E3A2A]/90">
              Agilam Yoga Centre is thoughtfully equipped with clean, comfortable, and secure
              facilities so students, children, and parents feel at ease during every session.
            </p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CENTRE_FACILITIES.map((facility) => {
                const Icon = facility.icon;
                return (
                  <div
                    key={facility.label}
                    className="flex flex-col items-center gap-2 rounded-2xl border border-[#FFD34E] bg-[#FFFFFF] p-4 text-center transition-colors hover:border-[#00843D]"
                  >
                    <Icon className="h-5 w-5 text-[#00843D]" />
                    <span className="text-xs font-semibold tracking-wide text-[#075B32]">
                      {facility.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <Link
                to="/about"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D] px-6 py-2.5 text-sm font-semibold text-[#00843D] transition-colors hover:bg-[#00843D] hover:text-[#FFFFFF]"
              >
                <span>{settings?.intro_cta_text || 'About Agilam'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION D — FOUNDER'S VERIFIED EXPERIENCE HIGHLIGHTS */}
      <section className="bg-[#FFD34E]/20 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00843D]">
              Founder’s Verified Experience
            </span>
            <h2 className="heading-section mt-2 text-[#075B32]">
              Guided by Multidisciplinary Mastery
            </h2>
            <p className="mt-3 text-sm text-[#1E3A2A]/85">
              Verified years of practice and instruction brought by Founder{' '}
              <strong className="font-semibold text-[#075B32]">
                {founder?.full_name} {founder?.credentials}
              </strong>
            </p>
            <KolamDivider />
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(founder?.experience_items || []).map((exp) => (
              <motion.div
                key={exp.discipline}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45 }}
                className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 text-center shadow-sm transition-transform duration-300 hover:-translate-y-1"
              >
                <div className="font-serif-display text-4xl font-semibold text-[#00843D] sm:text-5xl">
                  <AnimatedCounter target={exp.numeric_years} suffix={exp.suffix} />
                </div>
                <h3 className="mt-2 text-base font-semibold text-[#075B32]">{exp.discipline}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#1E3A2A]/80">{exp.detail}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION E — PROGRAMS */}
      <section className="bg-[#FFF8E5] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-[#FFD34E]/45 px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
                Disciplines &amp; Learning
              </span>
              <h2 className="heading-section mt-2 text-[#075B32]">Our Core Programs</h2>
              <p className="mt-2 text-sm text-[#1E3A2A]/85">
                Welcoming children and adults to learn with steady focus, authentic technique, and
                personal attention.
              </p>
            </div>
            <Link
              to="/programs"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#075B32] underline decoration-[#FFD34E] decoration-2 underline-offset-4 hover:text-[#00843D]"
            >
              <span>View all program details</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
            {programs.map((program, idx) => (
              <motion.article
                key={program.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
                className="group flex flex-col overflow-hidden rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#FFF8E5]">
                  {program.main_image ? (
                    <img
                      src={resolveMediaUrl(program.main_image.url)}
                      alt={program.main_image.alt_text || program.name}
                      loading="lazy"
                      className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-[#1E3A2A]/70">
                      Program photo
                    </div>
                  )}
                  {program.program_type === 'seasonal' && (
                    <span className="absolute left-3 top-3 rounded-full bg-[#FFD34E] px-3 py-1 text-[11px] font-semibold text-[#075B32] shadow-sm">
                      Seasonal Program
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="heading-card text-[#075B32]">{program.name}</h3>
                  {program.tamil_name && (
                    <p className="font-tamil mt-0.5 text-xs font-medium text-[#00843D]">
                      {program.tamil_name}
                    </p>
                  )}
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#1E3A2A]/85">
                    {program.short_description}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-2.5">
                    <Link
                      to={`/programs#${program.slug}`}
                      className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full border border-[#00843D] px-4 py-2 text-xs font-semibold text-[#00843D] transition-colors hover:bg-[#00843D] hover:text-[#FFFFFF]"
                    >
                      Learn More
                    </Link>
                    {program.booking_enabled !== false && (
                      <Link
                        to={`/book?program=${encodeURIComponent(program.id)}`}
                        className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full bg-[#00843D] px-4 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32]"
                      >
                        Book a Class
                      </Link>
                    )}
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION F — FOUNDER PREVIEW */}
      {founder && (
        <section className="bg-[#FFD34E]/25 py-16 sm:py-24">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-5"
            >
              <div className="relative mx-auto max-w-md overflow-hidden rounded-[2rem] border-2 border-[#FFD34E] bg-[#FFFFFF] shadow-xl">
                {founderPhoto ? (
                  <img
                    src={`${resolveMediaUrl(founderPhoto.url)}?v=${encodeURIComponent(founderPhoto.updated_at)}`}
                    alt={founderPhoto.alt_text || `${founder.full_name} ${founder.credentials}`}
                    loading="lazy"
                    className="aspect-[3/4] w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex aspect-[3/4] flex-col items-center justify-center bg-[#FFF8E5] p-6 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#00843D] text-[#FFD34E]">
                      <LotusMark className="h-9 w-9" />
                    </div>
                    <p className="font-serif-display mt-4 text-2xl font-semibold text-[#075B32]">
                      {founder.full_name}
                    </p>
                    {founder.credentials && (
                      <p className="mt-1 text-xs font-medium text-[#00843D]">{founder.credentials}</p>
                    )}
                  </div>
                )}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="space-y-6 lg:col-span-7"
            >
              <span className="inline-flex items-center gap-2 rounded-full bg-[#FFFFFF] px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32] shadow-sm">
                <UserCheck className="h-4 w-4 text-[#00843D]" />
                <span>Meet The Founder</span>
              </span>

              <div>
                <h2 className="heading-section text-[#075B32]">
                  {founder.full_name}{' '}
                  <span className="text-xl font-normal text-[#00843D] sm:text-2xl">
                    {founder.credentials}
                  </span>
                </h2>
                <p className="mt-3 text-fluid-body leading-relaxed text-[#1E3A2A]/90">
                  {founder.short_bio}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {founder.experience_items.map((item) => (
                  <div
                    key={item.discipline}
                    className="rounded-2xl border border-[#FFD34E] bg-[#FFFFFF] p-3.5"
                  >
                    <p className="font-serif-display text-2xl font-semibold text-[#00843D]">
                      {item.years_label}
                    </p>
                    <p className="text-xs font-medium text-[#1E3A2A]/85">{item.discipline}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFFFFF]/90 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#075B32]">
                  Selected Recognitions
                </p>
                <ul className="space-y-2 text-sm text-[#1E3A2A]">
                  {achievements.slice(0, 3).map((ach) => (
                    <li key={ach.id} className="flex items-start gap-2.5">
                      <Award className="mt-0.5 h-4 w-4 shrink-0 text-[#00843D]" />
                      <span>
                        <strong className="text-[#075B32]">{ach.year}:</strong> {ach.description}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/founder"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-6 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32]"
                >
                  <span>View Full Profile</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                {isFounderInstaUrl ? (
                  <a
                    href={founderInstagram}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D]/40 bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#075B32] hover:bg-[#FFD34E]/35"
                  >
                    <Instagram className="h-4 w-4 text-[#00843D]" />
                    <span>Instagram</span>
                  </a>
                ) : (
                  <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#FFD34E] bg-[#FFFFFF] px-4 py-2.5 text-xs text-[#1E3A2A]/75">
                    <Instagram className="h-4 w-4 text-[#00843D]" />
                    <span>{founderInstagram || 'Instagram link to be updated'}</span>
                  </span>
                )}

                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D]/40 bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#075B32] hover:bg-[#FFD34E]/35"
                  >
                    <MessageCircle className="h-4 w-4 text-[#00843D]" />
                    <span>WhatsApp</span>
                  </a>
                ) : (
                  <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#FFD34E] bg-[#FFFFFF] px-4 py-2.5 text-xs text-[#1E3A2A]/75">
                    <Phone className="h-4 w-4 text-[#00843D]" />
                    <span>{founder.phone || 'Phone number to be updated'}</span>
                  </span>
                )}

                {founderEmail && (
                  <a
                    href={`mailto:${founderEmail}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D]/40 bg-[#FFFFFF] px-4 py-2.5 text-xs font-semibold text-[#075B32] hover:bg-[#FFD34E]/35"
                  >
                    <Mail className="h-4 w-4 text-[#00843D]" />
                    <span>{founderEmail}</span>
                  </a>
                )}
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* SECTION G — ACHIEVEMENTS TIMELINE PREVIEW (2020 - 2026) */}
      <section className="bg-[#FFFFFF] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-block rounded-full bg-[#FFD34E]/45 px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
                2020 – 2026 Milestones
              </span>
              <h2 className="heading-section mt-2 text-[#075B32]">
                Recognitions &amp; Achievements
              </h2>
            </div>
            <Link
              to="/achievements"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#075B32] underline decoration-[#FFD34E] decoration-2 underline-offset-4 hover:text-[#00843D]"
            >
              <span>Explore full timeline</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Horizontal scrollable timeline on desktop, vertical timeline on mobile */}
          <div className="mt-10 hidden lg:block">
            <div className="relative flex gap-5 overflow-x-auto pb-4">
              {featuredAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className="relative min-w-[270px] flex-1 rounded-3xl border border-[#FFD34E] bg-[#FFF8E5] p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center rounded-full bg-[#00843D] px-3.5 py-1 text-xs font-semibold text-[#FFFFFF]">
                      {ach.year}
                    </span>
                    <Award className="h-4 w-4 text-[#075B32]" />
                  </div>
                  <h3 className="font-serif-display mt-4 text-lg font-semibold leading-snug text-[#075B32]">
                    {ach.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#1E3A2A]/85">
                    {ach.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Mobile/Tablet Vertical Timeline */}
          <div className="mt-8 space-y-5 border-l-2 border-[#00843D]/40 pl-5 lg:hidden">
            {featuredAchievements.map((ach) => (
              <div
                key={ach.id}
                className="relative rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5"
              >
                <span
                  className="absolute -left-[29px] top-6 h-3.5 w-3.5 rounded-full border-2 border-[#FFFFFF] bg-[#FFD34E] ring-1 ring-[#00843D]"
                  aria-hidden="true"
                />
                <span className="inline-block rounded-full bg-[#00843D] px-3 py-0.5 text-xs font-semibold text-[#FFFFFF]">
                  {ach.year}
                </span>
                <h3 className="font-serif-display mt-2.5 text-lg font-semibold text-[#075B32]">
                  {ach.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#1E3A2A]/85">{ach.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION H — WATCH OUR ACTIVITIES (YOUTUBE VIDEOS) */}
      {youtubeVideos.length > 0 && (
        <section
          className="border-t border-[#FFD34E]/60 bg-[#FFF8E5] py-14 sm:py-16"
          aria-labelledby="home-youtube-heading"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-block rounded-full bg-[#FFD34E]/55 px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
                Video Highlights
              </span>
              <h2 id="home-youtube-heading" className="heading-section mt-2 text-[#075B32]">
                Watch Our Activities
              </h2>
              <p className="mt-2 text-sm text-[#1E3A2A]/85 sm:text-base">
                Discover moments, activities and experiences from Agilam Yoga Centre.
              </p>
            </div>

            <div
              className={`mt-9 grid grid-cols-1 gap-6 ${
                youtubeVideos.length === 1 ? 'mx-auto max-w-2xl' : 'md:grid-cols-2'
              }`}
            >
              {youtubeVideos.map((video) => (
                <div
                  key={video.key}
                  className="overflow-hidden rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-2.5 shadow-sm"
                >
                  <div className="aspect-video w-full overflow-hidden rounded-2xl bg-[#075B32]/10">
                    <iframe
                      src={video.embedUrl}
                      title={video.title}
                      loading="lazy"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SECTION I — FINAL CTA */}
      <section className="relative overflow-hidden border-t border-[#FFD34E]/60 bg-[#FFFFFF] py-10 text-[#075B32] sm:py-12">
        <BotanicalCorner className="pointer-events-none absolute -left-6 top-2 h-28 w-28 text-[#00843D]/15 sm:h-36 sm:w-36" />
        <BotanicalCorner className="pointer-events-none absolute -right-6 bottom-0 h-28 w-28 rotate-180 text-[#00843D]/15 sm:h-36 sm:w-36" />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <LotusMark className="mx-auto h-7 w-7 text-[#00843D]" />
          <h2 className="font-serif-display mt-3 text-2xl font-semibold text-[#075B32] sm:text-4xl">
            {settings?.cta_heading || 'Begin Your Journey With Agilam.'}
          </h2>
          <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#1E3A2A]/85 sm:text-base">
            {settings?.cta_description ||
              'Discover the power of movement, discipline and traditional wisdom.'}
          </p>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/book"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#00843D] px-7 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32]"
            >
              <Calendar className="h-4 w-4 text-[#FFD34E]" />
              <span>{settings?.cta_primary_text || 'Book Your First Class'}</span>
            </Link>

            {whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#00843D] bg-[#FFD34E] px-7 py-3 text-sm font-semibold text-[#075B32] transition-colors hover:bg-[#FFF8E5]"
              >
                <MessageCircle className="h-4 w-4 text-[#075B32]" />
                <span>{settings?.cta_whatsapp_text || 'Chat on WhatsApp'}</span>
              </a>
            ) : (
              <Link
                to="/contact"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#00843D] bg-[#FFD34E] px-7 py-3 text-sm font-semibold text-[#075B32] transition-colors hover:bg-[#FFF8E5]"
              >
                <MessageCircle className="h-4 w-4 text-[#075B32]" />
                <span>{settings?.cta_whatsapp_text || 'Chat on WhatsApp'}</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      <ImageLightbox
        items={galleryLightboxItems}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onNavigate={(idx) => setLightboxIdx(idx)}
      />
    </div>
  );
}

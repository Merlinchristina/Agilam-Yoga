import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Award, Calendar, FileBadge, Instagram, Mail, MessageCircle, Phone } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { buildPublicWhatsAppLink, resolveMediaUrl } from '../lib/api';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { KolamDivider, LotusMark } from '../components/OrnamentMotifs';
import { ImageLightbox, type LightboxImageItem } from '../components/ImageLightbox';
import { SeoHead } from '../components/SeoHead';

export function FounderPage() {
  const { data } = useSiteData();
  const founder = data?.founder;
  const achievements = data?.achievements || [];
  const settings = data?.settings;
  const [certPreview, setCertPreview] = useState<LightboxImageItem | null>(null);

  if (!founder) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center text-sm text-[#1E3A2A]">
        Loading founder profile...
      </div>
    );
  }

  const instagram = founder.instagram_url || settings?.contact_instagram || '';
  const isInstaUrl = instagram.startsWith('http://') || instagram.startsWith('https://');
  const founderEmail = founder.email || settings?.contact_email || '';
  const whatsappNumber =
    founder.whatsapp_number || settings?.contact_whatsapp || settings?.contact_phone || '';
  const whatsappUrl = buildPublicWhatsAppLink(
    whatsappNumber,
    `Hello ${founder.full_name}, I would like to connect regarding classes at Agilam Yoga Centre.`,
  );

  return (
    <div className="bg-[#FFF8E5]">
      <SeoHead
        title={`${founder.full_name} — Founder | Agilam Yoga Centre, Ariyalur`}
        description={`Meet ${founder.full_name} (${founder.credentials}), Founder & Lead Educator at Agilam Yoga Centre in Ariyalur with experience in Yoga, Silambam, Fine Arts, and Western Keyboard.`}
        canonicalPath="/founder"
      />
      {/* Editorial Hero Profile */}
      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-5"
          >
            <div className="mx-auto max-w-md overflow-hidden rounded-[2rem] border-2 border-[#FFD34E] bg-[#FFF8E5] shadow-xl">
              {founder.photo ? (
                <img
                  src={`${resolveMediaUrl(founder.photo.url)}?v=${encodeURIComponent(founder.photo.updated_at)}`}
                  alt={founder.photo.alt_text || `${founder.full_name} ${founder.credentials}`}
                  className="aspect-[3/4] w-full object-cover object-top"
                />
              ) : (
                <div className="flex aspect-[3/4] flex-col items-center justify-center p-8 text-center">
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
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="space-y-6 lg:col-span-7"
          >
            <span className="inline-block rounded-full bg-[#FFD34E]/60 px-4 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
              Founder &amp; Lead Educator
            </span>

            <div>
              <h1 className="heading-hero text-[#075B32]">{founder.full_name}</h1>
              <p className="font-serif-display mt-1 text-2xl font-medium text-[#00843D]">
                {founder.credentials}
              </p>
            </div>

            <p className="text-fluid-body leading-relaxed text-[#1E3A2A]/95">{founder.full_bio}</p>

            {/* 4 Verified Disciplines */}
            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              {founder.experience_items.map((exp) => (
                <div
                  key={exp.discipline}
                  className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-serif-display text-xl font-semibold text-[#075B32]">
                      {exp.discipline}
                    </h2>
                    <span className="font-serif-display text-2xl font-semibold text-[#00843D]">
                      <AnimatedCounter target={exp.numeric_years} suffix={exp.suffix} />
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1E3A2A]/85">{exp.detail}</p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Complete 2020 - 2026 Achievements Timeline */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="inline-block rounded-full bg-[#FFD34E]/45 px-3 py-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#075B32]">
              Verified Timeline · 2020 – 2026
            </span>
            <h2 className="heading-section mt-2 text-[#075B32]">
              Achievements &amp; Recognitions
            </h2>
            <KolamDivider />
          </div>

          <div className="mt-12 space-y-6 border-l-2 border-[#00843D]/40 pl-6 sm:pl-8">
            {achievements.map((ach, idx) => (
              <motion.div
                key={ach.id}
                initial={{ opacity: 0, x: -12 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: Math.min(idx * 0.03, 0.25) }}
                className="relative rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm"
              >
                <span
                  className="absolute -left-[33px] top-7 h-4 w-4 rounded-full border-4 border-[#FFF8E5] bg-[#FFD34E] ring-1 ring-[#00843D] sm:-left-[41px]"
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full bg-[#00843D] px-3.5 py-1 text-xs font-semibold text-[#FFFFFF]">
                      {ach.year}
                    </span>
                    {ach.location && (
                      <span className="text-xs font-medium text-[#00843D]">{ach.location}</span>
                    )}
                  </div>
                  <Award className="h-4 w-4 text-[#075B32]" />
                </div>

                <h3 className="font-serif-display mt-3 text-xl font-semibold text-[#075B32] sm:text-2xl">
                  {ach.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#1E3A2A]/90">{ach.description}</p>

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
                    className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-1.5 text-xs font-semibold text-[#075B32] transition-colors hover:bg-[#FFD34E]/50"
                  >
                    <FileBadge className="h-3.5 w-3.5 text-[#00843D]" />
                    <span>View Certificate</span>
                  </button>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Founder Contact Section */}
      <section className="bg-[#FFD34E]/25 py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex flex-col items-center gap-8 rounded-[2rem] border border-[#FFD34E] bg-[#FFFFFF] p-8 shadow-sm md:flex-row">
            {founder.photo && (
              <img
                src={`${resolveMediaUrl(founder.photo.url)}?v=${encodeURIComponent(founder.photo.updated_at)}`}
                alt={founder.full_name}
                className="h-32 w-32 shrink-0 rounded-full border-4 border-[#FFD34E] object-cover object-top"
              />
            )}
            <div className="flex-1 space-y-3 text-center md:text-left">
              <h2 className="heading-card text-[#075B32]">
                Connect With {founder.full_name} {founder.credentials}
              </h2>
              <div className="flex flex-wrap justify-center gap-4 text-sm text-[#1E3A2A] md:justify-start">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-4 w-4 text-[#00843D]" />
                  <span>{founder.phone || 'Phone number to be updated'}</span>
                </span>
                {founderEmail && (
                  <a
                    href={`mailto:${founderEmail}`}
                    className="inline-flex items-center gap-1.5 underline decoration-[#00843D]/60 hover:text-[#00843D]"
                  >
                    <Mail className="h-4 w-4 text-[#00843D]" />
                    <span>{founderEmail}</span>
                  </a>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Instagram className="h-4 w-4 text-[#00843D]" />
                  {isInstaUrl ? (
                    <a
                      href={instagram}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-[#00843D]"
                    >
                      Instagram Profile
                    </a>
                  ) : (
                    <span>{instagram || 'Instagram profile to be updated'}</span>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2 md:justify-start">
                <Link
                  to="/book"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
                >
                  <Calendar className="h-4 w-4" />
                  <span>Book a Class</span>
                </Link>
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D] px-6 py-2.5 text-sm font-semibold text-[#00843D] hover:bg-[#FFD34E]/40"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp Contact</span>
                  </a>
                ) : (
                  <Link
                    to="/contact"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D] px-6 py-2.5 text-sm font-semibold text-[#00843D] hover:bg-[#FFD34E]/40"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Contact Centre</span>
                  </Link>
                )}
              </div>
            </div>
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

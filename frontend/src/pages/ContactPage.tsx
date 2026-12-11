import {
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
} from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { buildPublicWhatsAppLink, resolveMediaUrl } from '../lib/api';
import { KolamDivider, LotusMark } from '../components/OrnamentMotifs';
import { SeoHead } from '../components/SeoHead';

export function ContactPage() {
  const { data } = useSiteData();
  const settings = data?.settings;
  const founder = data?.founder;
  const gallery = data?.gallery || [];

  const address =
    settings?.contact_address ||
    'Agilam Yoga Centre, Government Arts and Science, Jeeva Nandan Complex, College Road, Rajaji Nagar-2, Kamarajar Nagar, Ariyalur, Tamil Nadu 621713, India.';
  const phone = settings?.contact_phone || 'Phone number to be updated';
  const telHref = phone.replace(/[^\d+]/g, '');
  const contactEmail = founder?.email || settings?.contact_email || '';
  const instagram = settings?.contact_instagram || 'Instagram profile to be updated';
  const whatsappNumber =
    settings?.contact_whatsapp ||
    founder?.whatsapp_number ||
    settings?.contact_phone ||
    '';
  const whatsappUrl = buildPublicWhatsAppLink(
    whatsappNumber,
    'Hello Agilam Yoga Centre, I have an enquiry about your programs.',
  );
  const mapsDirectionsUrl =
    settings?.google_maps_directions_url ||
    'https://www.google.com/maps/search/?api=1&query=Agilam+Yoga+Centre+Ariyalur+Tamil+Nadu';
  const mapsEmbedUrl =
    settings?.google_maps_embed_url ||
    'https://maps.google.com/maps?q=Agilam+Yoga+Centre,+Ariyalur,+Tamil+Nadu&t=&z=16&ie=UTF8&iwloc=&output=embed';

  const isInstagramUrl = instagram.startsWith('http://') || instagram.startsWith('https://');
  const academyPhotos = gallery.slice(0, 3);

  return (
    <div className="bg-[#FFF8E5]">
      <SeoHead
        title="Contact & Location | Agilam Yoga Centre, Ariyalur"
        description="Visit or contact Agilam Yoga Centre at College Road, Rajaji Nagar, Ariyalur, Tamil Nadu 621713 via phone or WhatsApp."
        canonicalPath="/contact"
      />
      <section className="bg-[#FFFFFF] py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <LotusMark className="mx-auto h-9 w-9 text-[#00843D]" />
          <span className="mt-3 inline-block rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#075B32]">
            Visit Ariyalur Sanctuary
          </span>
          <h1 className="heading-hero mt-3 text-[#075B32]">Contact Agilam Yoga Centre</h1>
          <p className="mt-4 text-fluid-body text-[#1E3A2A]/90">
            Reach out for class enquiries, child &amp; adult batch guidance, or a visit to our
            centre in Ariyalur.
          </p>
          <KolamDivider />
        </div>
      </section>

      <section className="py-12 sm:py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Address & Map */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm sm:p-8">
              <h2 className="heading-card text-[#075B32]">Centre Address</h2>
              <div className="mt-4 space-y-4 text-sm text-[#1E3A2A]">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#00843D]" />
                  <p className="leading-relaxed">{address}</p>
                </div>

                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 shrink-0 text-[#00843D]" />
                  <span>{phone}</span>
                </div>

                <div className="flex items-center gap-3">
                  <Instagram className="h-5 w-5 shrink-0 text-[#00843D]" />
                  {isInstagramUrl ? (
                    <a
                      href={instagram}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 underline decoration-[#00843D]"
                    >
                      <span>{instagram}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span>{instagram}</span>
                  )}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={mapsDirectionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-5 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
                >
                  <MapPin className="h-4 w-4" />
                  <span>Get Google Maps Directions</span>
                </a>

                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#00843D] px-5 py-2.5 text-xs font-semibold text-[#00843D] hover:bg-[#FFD34E]/40"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp Chat</span>
                  </a>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] shadow-sm">
              <iframe
                title="Agilam Yoga Centre Location Map"
                src={mapsEmbedUrl}
                className="h-72 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          {/* Direct Call & Contact Details Board */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border-2 border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm sm:p-10">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00843D] text-[#FFD34E]">
                  <PhoneCall className="h-6 w-6" />
                </div>
                <div>
                  <span className="inline-block rounded-full bg-[#FFD34E]/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#075B32]">
                    Direct Enquiry
                  </span>
                  <h2 className="heading-card mt-2 text-[#075B32]">
                    For Any Enquiries, Please Call Us
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#1E3A2A]/85">
                    If you have any questions about class timings, admissions, or programs, please
                    call or message us directly using the contact details below.
                  </p>
                </div>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00843D]">
                    <Phone className="h-4 w-4" />
                    <span>Phone</span>
                  </div>
                  {telHref ? (
                    <a
                      href={`tel:${telHref}`}
                      className="mt-2 block text-lg font-bold text-[#075B32] hover:underline"
                    >
                      {phone}
                    </a>
                  ) : (
                    <p className="mt-2 text-base font-semibold text-[#075B32]">{phone}</p>
                  )}
                </div>

                {whatsappNumber && (
                  <div className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00843D]">
                      <MessageCircle className="h-4 w-4" />
                      <span>WhatsApp</span>
                    </div>
                    {whatsappUrl ? (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 block text-lg font-bold text-[#075B32] hover:underline"
                      >
                        {whatsappNumber}
                      </a>
                    ) : (
                      <p className="mt-2 text-base font-semibold text-[#075B32]">{whatsappNumber}</p>
                    )}
                  </div>
                )}

                {contactEmail && (
                  <div className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5 sm:col-span-2">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00843D]">
                      <Mail className="h-4 w-4" />
                      <span>Email</span>
                    </div>
                    <a
                      href={`mailto:${contactEmail}`}
                      className="mt-2 block break-all text-base font-semibold text-[#075B32] hover:underline"
                    >
                      {contactEmail}
                    </a>
                  </div>
                )}

                <div className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5 sm:col-span-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00843D]">
                    <MapPin className="h-4 w-4" />
                    <span>Centre Address</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#1E3A2A]">{address}</p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                {telHref && (
                  <a
                    href={`tel:${telHref}`}
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#00843D] px-7 py-3 text-sm font-semibold text-[#FFFFFF] shadow-sm transition-colors hover:bg-[#075B32]"
                  >
                    <Phone className="h-4 w-4" />
                    <span>Call Now</span>
                  </a>
                )}
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#FFD34E] px-7 py-3 text-sm font-semibold text-[#075B32] shadow-sm transition-colors hover:bg-[#FFF8E5]"
                  >
                    <MessageCircle className="h-4 w-4 text-[#00843D]" />
                    <span>Chat on WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Academy Photographs */}
        {academyPhotos.length > 0 && (
          <div className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="heading-card text-[#075B32]">Inside Agilam Yoga Centre</h2>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
              {academyPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-3xl border border-[#FFD34E] bg-[#FFFFFF]"
                >
                  <img
                    src={resolveMediaUrl(photo.url)}
                    alt="Agilam Yoga Centre"
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

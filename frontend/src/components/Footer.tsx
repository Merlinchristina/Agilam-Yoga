import { Link } from 'react-router-dom';
import { MapPin, Phone, Instagram, MessageCircle, ExternalLink } from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import { buildPublicWhatsAppLink } from '../lib/api';
import { AcademyLogo } from './AcademyLogo';

export function Footer() {
  const { data } = useSiteData();
  const settings = data?.settings;
  const programs = data?.programs || [];

  const address =
    settings?.contact_address ||
    'Agilam Yoga Centre, Government Arts and Science, Jeeva Nandan Complex, College Road, Rajaji Nagar-2, Kamarajar Nagar, Ariyalur, Tamil Nadu 621713, India.';
  const phone = settings?.contact_phone || 'Phone number to be updated';
  const instagram = settings?.contact_instagram || 'Instagram profile to be updated';
  const whatsappNumber =
    settings?.contact_whatsapp ||
    data?.founder?.whatsapp_number ||
    settings?.contact_phone ||
    '';
  const whatsappUrl = buildPublicWhatsAppLink(
    whatsappNumber,
    'Hello Agilam Yoga Centre, I would like to enquire about joining a class.',
  );
  const mapsUrl =
    settings?.google_maps_directions_url ||
    'https://www.google.com/maps/search/?api=1&query=Agilam+Yoga+Centre+Government+Arts+and+Science+Jeeva+Nandan+Complex+College+Road+Ariyalur+Tamil+Nadu+621713';

  const isInstagramUrl = instagram.startsWith('http://') || instagram.startsWith('https://');

  return (
    <footer className="border-t-2 border-[#FFD34E]/40 bg-[#075B32] text-[#FFF8E5]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          {/* Brand & Concise Intro */}
          <div className="max-w-sm space-y-2.5">
            <AcademyLogo variant="footer" />
            <p className="text-xs leading-relaxed text-[#FFF8E5]/85">
              {settings?.footer_intro ||
                'A peaceful sanctuary in Ariyalur dedicated to Yoga, traditional Silambam, Thirukkural Learning, Handwriting Development, and Western Keyboard training.'}
            </p>
          </div>

          {/* Horizontal Navigation & Programs */}
          <div className="space-y-3 lg:max-w-md">
            <nav aria-label="Footer Navigation" className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-[#FFF8E5]/90">
              <Link to="/" className="hover:text-[#FFD34E] transition-colors">Home</Link>
              <Link to="/about" className="hover:text-[#FFD34E] transition-colors">About Agilam</Link>
              <Link to="/programs" className="hover:text-[#FFD34E] transition-colors">Programs</Link>
              <Link to="/founder" className="hover:text-[#FFD34E] transition-colors">Founder</Link>
              <Link to="/achievements" className="hover:text-[#FFD34E] transition-colors">Achievements</Link>
              <Link to="/gallery" className="hover:text-[#FFD34E] transition-colors">Gallery</Link>
              <Link to="/book" className="text-[#FFD34E] hover:underline">Book a Class</Link>
              <Link to="/contact" className="hover:text-[#FFD34E] transition-colors">Contact</Link>
            </nav>

            {programs.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#FFF8E5]/75">
                <span className="font-semibold uppercase tracking-wider text-[#FFD34E]">Programs:</span>
                {programs.map((program) => (
                  <Link
                    key={program.id}
                    to={`/programs#${program.slug}`}
                    className="hover:text-[#FFD34E] transition-colors"
                  >
                    {program.name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Contact & Social Actions */}
          <div className="max-w-sm space-y-2 text-xs text-[#FFF8E5]/85">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FFD34E]" />
              <p className="leading-snug">{address}</p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#FFD34E]" />
                <span>{phone}</span>
              </span>

              <span className="inline-flex items-center gap-1.5">
                <Instagram className="h-3.5 w-3.5 shrink-0 text-[#FFD34E]" />
                {isInstagramUrl ? (
                  <a
                    href={instagram}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline decoration-[#FFD34E]/60 hover:text-[#FFD34E]"
                  >
                    <span>Instagram</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-[#FFF8E5]/75">{instagram}</span>
                )}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD34E]/45 bg-[#00843D] px-3 py-1.5 text-[11px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#00843D]/80"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
              ) : (
                <Link
                  to="/book"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD34E]/45 bg-[#00843D] px-3 py-1.5 text-[11px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#00843D]/80"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Enquire / Book</span>
                </Link>
              )}

              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD34E]/50 px-3 py-1.5 text-[11px] font-medium text-[#FFD34E] transition-colors hover:bg-[#FFD34E] hover:text-[#075B32]"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>Directions</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-[#FFD34E]/20 pt-3 text-center text-[11px] text-[#FFF8E5]/75">
          <p>
            © {new Date().getFullYear()} Agilam Yoga Centre, Ariyalur, Tamil Nadu. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

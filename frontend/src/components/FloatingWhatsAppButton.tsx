import { Link } from 'react-router-dom';
import { useSiteData } from '../context/SiteDataContext';
import { buildPublicWhatsAppLink } from '../lib/api';

const PREFILLED_ENQUIRY_MESSAGE =
  'Hello Agilam Yoga Centre! I visited your website and would like to know more about your programs. Please share the details.';

function WhatsAppOfficialIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M16 3C8.82 3 3 8.82 3 16c0 2.45.68 4.83 1.97 6.9L3.5 28.5l5.76-1.44A12.94 12.94 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3Zm0 23.62c-2.16 0-4.27-.58-6.11-1.68l-.44-.26-3.42.85.88-3.33-.29-.46A10.56 10.56 0 0 1 5.38 16C5.38 10.14 10.14 5.38 16 5.38S26.62 10.14 26.62 16 21.86 26.62 16 26.62Zm5.82-7.92c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.71.16-.21.32-.82 1.03-1 1.24-.19.21-.37.24-.69.08-.32-.16-1.34-.49-2.55-1.58-.94-.84-1.58-1.88-1.76-2.2-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.71-1.72-.98-2.35-.26-.62-.52-.53-.71-.54h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.09 1.31 3.3c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.67.76.24 1.46.21 2.01.13.61-.09 1.88-.77 2.14-1.51.27-.74.27-1.38.19-1.51-.08-.13-.29-.21-.61-.37Z"
      />
    </svg>
  );
}

export function FloatingWhatsAppButton() {
  const { data } = useSiteData();
  const ownerNumber =
    data?.settings?.contact_whatsapp ||
    data?.founder?.whatsapp_number ||
    data?.settings?.contact_phone ||
    '';
  const whatsappUrl = buildPublicWhatsAppLink(ownerNumber, PREFILLED_ENQUIRY_MESSAGE);

  const sharedClasses =
    'group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] z-40 inline-flex items-center gap-2.5 rounded-full bg-[#25D366] p-1.5 pr-1.5 sm:pr-4 text-white shadow-lg shadow-black/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#20BD5A] hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B32] focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0';

  const content = (
    <>
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-white">
        <WhatsAppOfficialIcon className="h-6 w-6" />
      </span>
      <span className="hidden text-sm font-semibold tracking-wide text-white sm:inline">
        Enquire now
      </span>
    </>
  );

  if (whatsappUrl) {
    return (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Enquire now on WhatsApp"
        title="Enquire now on WhatsApp"
        className={sharedClasses}
      >
        {content}
      </a>
    );
  }

  return (
    <Link
      to="/contact"
      aria-label="Enquire now"
      title="Enquire now (configure WhatsApp number in Admin)"
      className={sharedClasses}
    >
      {content}
    </Link>
  );
}

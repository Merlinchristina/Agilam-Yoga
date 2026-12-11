import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MessageCircle,
  Sparkles,
} from 'lucide-react';
import { useSiteData } from '../context/SiteDataContext';
import {
  buildBookingWhatsAppMessage,
  buildPublicWhatsAppLink,
  publicApi,
} from '../lib/api';
import { KolamDivider, LotusMark } from '../components/OrnamentMotifs';
import { SeoHead } from '../components/SeoHead';

const TIME_WINDOWS = [
  'Morning (6:00 AM – 9:00 AM)',
  'Mid-Morning (9:00 AM – 12:00 PM)',
  'Afternoon (3:00 PM – 5:00 PM)',
  'Evening (5:00 PM – 8:00 PM)',
  'Flexible — Confirm with Academy',
];

export function BookClassPage() {
  const { data } = useSiteData();
  const [searchParams] = useSearchParams();
  const programs = (data?.programs || []).filter((p) => p.booking_enabled !== false);

  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [programId, setProgramId] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState(TIME_WINDOWS[0]);
  const [message, setMessage] = useState('');
  const [whatsappConsent, setWhatsappConsent] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<Awaited<ReturnType<typeof publicApi.createBooking>> | null>(
    null,
  );
  const [preparedWhatsappUrl, setPreparedWhatsappUrl] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);

  const founderWhatsapp =
    data?.settings?.contact_whatsapp ||
    data?.founder?.whatsapp_number ||
    data?.settings?.contact_phone ||
    '';

  useEffect(() => {
    const paramProgram = searchParams.get('program');
    if (paramProgram && programs.some((p) => p.id === paramProgram)) {
      setProgramId(paramProgram);
    } else if (!programId && programs.length > 0) {
      setProgramId(programs[0].id);
    }
  }, [searchParams, programs, programId]);

  const minDate = new Date().toISOString().split('T')[0];

  const showValidationError = (msg: string) => {
    setFormError(msg);
    requestAnimationFrame(() => {
      errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setFormError(null);

    if (fullName.trim().length < 2) {
      showValidationError('Please enter your full name.');
      return;
    }
    if (!/^[0-9+\-\s()]{8,20}$/.test(mobileNumber.trim())) {
      showValidationError('Please enter a valid mobile number.');
      return;
    }
    if (!programId) {
      showValidationError('Please choose a program.');
      return;
    }
    if (!preferredDate) {
      showValidationError('Please select a preferred date.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const response = await publicApi.createBooking({
        full_name: fullName.trim(),
        mobile_number: mobileNumber.trim(),
        email: email.trim(),
        program_id: programId,
        preferred_date: preferredDate,
        preferred_time: preferredTime,
        message: message.trim(),
        whatsapp_consent: whatsappConsent,
      });

      const selectedProgramName =
        response.booking.program_name ||
        programs.find((p) => p.id === programId)?.name ||
        '';
      const fallbackClientUrl = buildPublicWhatsAppLink(
        founderWhatsapp,
        buildBookingWhatsAppMessage({
          name: fullName.trim(),
          phone: mobileNumber.trim(),
          program: selectedProgramName,
          preferredDate,
          preferredTime,
        }),
      );
      const whatsappUrl = response.whatsapp.manual_whatsapp_fallback_url || fallbackClientUrl;

      let wasBlocked = false;
      if (whatsappUrl) {
        try {
          const opened = window.open(whatsappUrl, '_blank');
          if (!opened || opened.closed || typeof opened.closed === 'undefined') {
            wasBlocked = true;
          } else {
            opened.opener = null;
          }
        } catch {
          wasBlocked = true;
        }
      } else {
        wasBlocked = true;
      }

      setPreparedWhatsappUrl(whatsappUrl);
      setPopupBlocked(wasBlocked);
      setResult(response);
    } catch (err) {
      showValidationError(
        err instanceof Error ? err.message : 'Unable to submit booking request.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="overflow-x-hidden bg-[#FFF8E5]">
      <SeoHead
        title="Book a Class | Agilam Yoga Centre, Ariyalur"
        description="Request a Yoga, Silambam, Thirukkural, Handwriting, Speech, or Western Keyboard class at Agilam Yoga Centre in Ariyalur, Tamil Nadu."
        canonicalPath="/book"
      />
      <section className="bg-[#FFFFFF] py-14 sm:py-18">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
          <LotusMark className="mx-auto h-9 w-9 text-[#00843D]" />
          <span className="mt-3 inline-block rounded-full bg-[#FFD34E]/45 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#075B32]">
            Class Request
          </span>
          <h1 className="heading-hero mt-3 text-[#075B32]">Book a Class</h1>
          <p className="mt-4 text-fluid-body text-[#1E3A2A]/90">
            Submit your preferred program and date. All booking requests are reviewed personally by
            Agilam Yoga Centre before confirmation.
          </p>
          <KolamDivider />
        </div>
      </section>

      <section className="pt-10 pb-24 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          {result ? (
            <div className="space-y-6 rounded-[2rem] border border-[#00843D]/40 bg-[#FFFFFF] p-5 shadow-md sm:p-10">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#00843D] text-[#FFD34E]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD34E]/70 px-3 py-1 text-xs font-semibold text-[#075B32]">
                    <Clock className="h-3.5 w-3.5 text-[#00843D]" />
                    <span>Status: {result.booking.status} (Awaiting Confirmation)</span>
                  </span>
                  <h2 className="font-serif-display mt-3 text-3xl font-semibold text-[#075B32]">
                    Booking Request Received
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#1E3A2A]/90">
                    {result.acknowledgement_note}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-[#00843D]">Booking Reference</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#075B32]">
                    {result.booking.booking_ref}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[#00843D]">Program</p>
                  <p className="mt-0.5 font-semibold text-[#1E3A2A]">
                    {result.booking.program_name}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[#00843D]">Preferred Date</p>
                  <p className="mt-0.5 text-[#1E3A2A]">{result.booking.preferred_date}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-[#00843D]">Preferred Time</p>
                  <p className="mt-0.5 text-[#1E3A2A]">{result.booking.preferred_time}</p>
                </div>
              </div>

              {/* WhatsApp Status & Popup-Blocked Fallback Only */}
              <div className="rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5 text-sm">
                <div className="flex items-start gap-2.5">
                  <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#00843D]" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    {popupBlocked ? (
                      <>
                        <h3 className="font-semibold text-[#075B32]">
                          Open WhatsApp to Complete Your Message
                        </h3>
                        <p className="text-xs leading-relaxed text-[#1E3A2A]/90">
                          Your booking is saved, but your browser blocked WhatsApp from opening
                          automatically. Use the link below to open WhatsApp with your pre-filled
                          booking details and press Send.
                        </p>
                        {preparedWhatsappUrl && (
                          <a
                            href={preparedWhatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#20BD5A]"
                          >
                            <ExternalLink className="h-4 w-4" />
                            <span>Open Prepared WhatsApp Message</span>
                          </a>
                        )}
                      </>
                    ) : (
                      <>
                        <h3 className="font-semibold text-[#075B32]">
                          WhatsApp Opened with Your Booking Details
                        </h3>
                        <p className="text-xs leading-relaxed text-[#1E3A2A]/90">
                          Your booking has been saved and WhatsApp has been opened with the
                          founder&apos;s number and your pre-filled details. Simply press{' '}
                          <strong>Send</strong> in WhatsApp to deliver your message.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setPreparedWhatsappUrl(null);
                    setPopupBlocked(false);
                  }}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#00843D] px-6 py-2.5 text-sm font-semibold text-[#00843D] hover:bg-[#FFD34E]/40 sm:w-auto"
                >
                  Submit Another Request
                </button>
                <Link
                  to="/"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#00843D] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#075B32] sm:w-auto"
                >
                  Return Home
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="space-y-6 rounded-[2rem] border border-[#FFD34E] bg-[#FFFFFF] p-5 shadow-sm sm:p-10"
            >
              {formError && (
                <div
                  ref={errorRef}
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-red-600/35 bg-red-50 p-4 text-sm text-red-900"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="min-w-0 sm:col-span-2">
                  <label htmlFor="booking-name" className="block text-sm font-semibold text-[#075B32]">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="booking-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter student or parent full name"
                    className="mt-1.5 min-h-12 w-full max-w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-base text-[#1E3A2A] focus:border-[#00843D] focus:outline-none sm:min-h-11 sm:text-sm"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="booking-mobile" className="block text-sm font-semibold text-[#075B32]">
                    Mobile Number (WhatsApp) <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="booking-mobile"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 min-h-12 w-full max-w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-base text-[#1E3A2A] focus:border-[#00843D] focus:outline-none sm:min-h-11 sm:text-sm"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="booking-email" className="block text-sm font-semibold text-[#075B32]">
                    Email Address <span className="text-xs font-normal text-[#00843D]">(Optional)</span>
                  </label>
                  <input
                    id="booking-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 min-h-12 w-full max-w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-base text-[#1E3A2A] focus:border-[#00843D] focus:outline-none sm:min-h-11 sm:text-sm"
                  />
                </div>

                <div className="min-w-0 sm:col-span-2">
                  <label htmlFor="booking-program" className="block text-sm font-semibold text-[#075B32]">
                    Program Selection <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="booking-program"
                    required
                    value={programId}
                    onChange={(e) => setProgramId(e.target.value)}
                    className="mt-1.5 min-h-12 w-full max-w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-base text-[#1E3A2A] focus:border-[#00843D] focus:outline-none sm:min-h-11 sm:text-sm"
                  >
                    <option value="">Select a program</option>
                    {programs.map((prog) => (
                      <option key={prog.id} value={prog.id}>
                        {prog.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0">
                  <label htmlFor="booking-date" className="block text-sm font-semibold text-[#075B32]">
                    Preferred Date <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="booking-date"
                    type="date"
                    required
                    min={minDate}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="mt-1.5 min-h-12 w-full max-w-full min-w-0 appearance-none rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-base text-[#1E3A2A] focus:border-[#00843D] focus:outline-none sm:min-h-11 sm:text-sm"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="booking-time" className="block text-sm font-semibold text-[#075B32]">
                    Preferred Time <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="booking-time"
                    required
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="mt-1.5 min-h-12 w-full max-w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-base text-[#1E3A2A] focus:border-[#00843D] focus:outline-none sm:min-h-11 sm:text-sm"
                  >
                    {TIME_WINDOWS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0 sm:col-span-2">
                  <label htmlFor="booking-message" className="block text-sm font-semibold text-[#075B32]">
                    Additional Message <span className="text-xs font-normal text-[#00843D]">(Optional)</span>
                  </label>
                  <textarea
                    id="booking-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share learner age group, prior experience, or questions..."
                    className="mt-1.5 w-full max-w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-4 py-2.5 text-base text-[#1E3A2A] focus:border-[#00843D] focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
                <input
                  type="checkbox"
                  checked={whatsappConsent}
                  onChange={(e) => setWhatsappConsent(e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#00843D] text-[#00843D] focus:ring-[#00843D]"
                />
                <span className="text-xs leading-relaxed text-[#1E3A2A]/90">
                  I consent to receive booking acknowledgements and session confirmation updates from
                  Agilam Yoga Centre via WhatsApp.
                </span>
              </label>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="inline-flex items-center gap-1.5 text-xs text-[#00843D]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#075B32]" />
                  <span>Requests remain Pending until confirmed by our team.</span>
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#00843D] px-8 py-3 text-base font-semibold text-[#FFFFFF] shadow-sm transition-colors hover:bg-[#075B32] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:text-sm"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CalendarCheck className="h-4 w-4" />
                  )}
                  <span>{submitting ? 'Saving Booking...' : 'Submit Booking'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

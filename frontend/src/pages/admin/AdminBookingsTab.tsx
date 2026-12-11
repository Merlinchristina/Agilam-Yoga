import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { adminApi } from '../../lib/api';
import type { BookingRecord, BookingStatus, ProgramItem } from '../../types';

const STATUS_OPTIONS: Array<'All' | BookingStatus> = [
  'All',
  'Pending',
  'Confirmed',
  'Rescheduled',
  'Cancelled',
  'Completed',
];

const STATUS_STYLES: Record<BookingStatus, string> = {
  Pending: 'bg-[#FFD34E] text-[#075B32]',
  Confirmed: 'bg-[#00843D] text-[#FFFFFF]',
  Rescheduled: 'bg-[#075B32] text-[#FFD34E]',
  Cancelled: 'bg-red-50 text-red-800 border border-red-400',
  Completed: 'bg-[#00843D]/15 text-[#075B32]',
};

export function AdminBookingsTab({ programs }: { programs: ProgramItem[] }) {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [programFilter, setProgramFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [selected, setSelected] = useState<BookingRecord | null>(null);

  // Action modal / drawer fields
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [feedback, setFeedback] = useState<{
    message: string;
    fallbackUrl?: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getBookings({
        status: statusFilter,
        program_id: programFilter,
        date: dateFilter,
        search,
      });
      setBookings(res.items);
      if (selected) {
        const refreshed = res.items.find((b) => b.id === selected.id) || null;
        setSelected(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch bookings.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, programFilter, dateFilter, search, selected?.id]);

  useEffect(() => {
    void loadBookings();
  }, [statusFilter, programFilter, dateFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadBookings();
  };

  const handleSelectBooking = (booking: BookingRecord) => {
    setSelected(booking);
    setRescheduleDate(booking.rescheduled_date || booking.preferred_date);
    setRescheduleTime(booking.rescheduled_time || booking.preferred_time);
    setAdminNotes(booking.admin_notes || '');
    setFeedback(null);
    setError(null);
  };

  const handleStatusUpdate = async (status: BookingStatus) => {
    if (!selected) return;
    setError(null);
    setFeedback(null);
    try {
      const res = await adminApi.updateBooking(selected.id, {
        status,
        rescheduled_date: status === 'Rescheduled' ? rescheduleDate : undefined,
        rescheduled_time: status === 'Rescheduled' ? rescheduleTime : undefined,
        admin_notes: adminNotes,
        send_whatsapp: ['Confirmed', 'Rescheduled', 'Cancelled'].includes(status),
      });

      const wa = res.whatsappResult;
      let waNote = '';
      if (wa) {
        if (wa.deliveryStatus === 'sent') {
          waNote = ' Automated WhatsApp update sent.';
        } else if (wa.deliveryStatus === 'not_configured') {
          waNote = ' Click-to-WhatsApp message link is ready below.';
        } else if (wa.deliveryStatus === 'skipped_no_consent') {
          waNote = ' Automated update skipped (customer did not check WhatsApp consent); Click-to-WhatsApp link is ready below.';
        } else if (wa.deliveryStatus === 'failed') {
          waNote = ` Optional Cloud API send did not complete (${wa.errorMessage}). Click-to-WhatsApp link is ready below.`;
        }
      }

      setFeedback({
        message: `Booking ${selected.booking_ref} updated to ${status}.${waNote}`,
        fallbackUrl: wa?.fallbackUrl,
      });
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update booking.');
    }
  };

  const handleManualNotify = async (eventType: string) => {
    if (!selected) return;
    setError(null);
    try {
      const res = await adminApi.triggerBookingWhatsApp(selected.id, eventType);
      const wa = res.whatsappResult;
      setFeedback({
        message:
          wa.deliveryStatus === 'sent'
            ? `WhatsApp (${eventType}) sent successfully.`
            : wa.deliveryStatus === 'not_configured' || wa.deliveryStatus === 'skipped_no_consent'
              ? 'Prefilled Click-to-WhatsApp message is ready — open below to send directly.'
              : `WhatsApp send notice: ${wa.errorMessage || wa.deliveryStatus}. Click-to-WhatsApp link is ready below.`,
        fallbackUrl: wa.fallbackUrl,
      });
      await loadBookings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare WhatsApp message.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <form
        onSubmit={handleSearchSubmit}
        className="grid grid-cols-1 gap-3 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="relative min-w-0 sm:col-span-2 lg:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#00843D]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, mobile, booking ref..."
            className="min-h-10 w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] pl-9 pr-3 text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-10 w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm lg:col-span-2"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              Status: {s}
            </option>
          ))}
        </select>

        <select
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value)}
          className="min-h-10 w-full min-w-0 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm lg:col-span-3"
        >
          <option value="All">All Programs</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="flex min-w-0 gap-2 sm:col-span-2 lg:col-span-3">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="min-h-10 min-w-0 flex-1 rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-xs"
          />
          <button
            type="submit"
            className="min-h-10 shrink-0 rounded-xl bg-[#00843D] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
          >
            Filter
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Bookings List */}
        <div className="space-y-3 lg:col-span-7">
          {loading ? (
            <p className="text-sm text-[#1E3A2A]">Loading bookings...</p>
          ) : bookings.length === 0 ? (
            <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-8 text-center text-sm text-[#1E3A2A]/80">
              No booking requests match your filters.
            </div>
          ) : (
            bookings.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => handleSelectBooking(b)}
                className={`w-full rounded-2xl border p-4 text-left transition-all ${
                  selected?.id === b.id
                    ? 'border-[#00843D] bg-[#FFFFFF] shadow-md ring-1 ring-[#00843D]'
                    : 'border-[#FFD34E] bg-[#FFFFFF] hover:border-[#00843D]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#00843D]">
                      {b.booking_ref}
                    </span>
                    <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
                      {b.full_name}
                    </h3>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      STATUS_STYLES[b.status]
                    }`}
                  >
                    {b.status}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#1E3A2A]/85">
                  <span>{b.program_name}</span>
                  <span>•</span>
                  <span>
                    {b.rescheduled_date || b.preferred_date} ({b.rescheduled_time || b.preferred_time})
                  </span>
                  <span>•</span>
                  <span>{b.mobile_number}</span>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Selected Booking Detail & Actions */}
        <div className="lg:col-span-5">
          {!selected ? (
            <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-8 text-center text-sm text-[#1E3A2A]/75">
              Select a booking request to view customer details, confirm, reschedule, cancel, or
              trigger WhatsApp updates.
            </div>
          ) : (
            <div className="space-y-5 rounded-3xl border border-[#00843D]/45 bg-[#FFFFFF] p-6 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-[#00843D]">{selected.booking_ref}</span>
                  <h3 className="font-serif-display text-2xl font-semibold text-[#075B32]">
                    {selected.full_name}
                  </h3>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    STATUS_STYLES[selected.status]
                  }`}
                >
                  {selected.status}
                </span>
              </div>

              {feedback && (
                <div className="space-y-2 rounded-2xl border border-[#00843D] bg-[#00843D]/15 p-3.5 text-xs text-[#075B32]">
                  <p>{feedback.message}</p>
                  {feedback.fallbackUrl && (
                    <a
                      href={feedback.fallbackUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-1.5 font-semibold text-white hover:bg-[#20BD5A]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Open on WhatsApp</span>
                    </a>
                  )}
                </div>
              )}

              {error && (
                <div className="rounded-2xl border border-red-600/35 bg-red-50 p-3.5 text-xs text-red-900">
                  {error}
                </div>
              )}

              <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-[#FFF8E5] p-4 text-xs">
                <div>
                  <dt className="font-semibold text-[#00843D]">Mobile</dt>
                  <dd className="mt-0.5 text-[#1E3A2A]">{selected.mobile_number}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#00843D]">Email</dt>
                  <dd className="mt-0.5 text-[#1E3A2A]">{selected.email || '—'}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#00843D]">Program</dt>
                  <dd className="mt-0.5 text-[#1E3A2A]">{selected.program_name}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#00843D]">WhatsApp Consent</dt>
                  <dd className="mt-0.5 text-[#1E3A2A]">
                    {selected.whatsapp_consent ? 'Yes (Consented)' : 'No'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="font-semibold text-[#00843D]">Requested Slot</dt>
                  <dd className="mt-0.5 text-[#1E3A2A]">
                    {selected.preferred_date} · {selected.preferred_time}
                  </dd>
                </div>
                {selected.message && (
                  <div className="col-span-2">
                    <dt className="font-semibold text-[#00843D]">Message</dt>
                    <dd className="mt-0.5 text-[#1E3A2A]">{selected.message}</dd>
                  </div>
                )}
              </dl>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#075B32]">
                      Reschedule Date
                    </label>
                    <input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="mt-1 min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFF8E5] px-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#075B32]">
                      Reschedule Time
                    </label>
                    <input
                      type="text"
                      value={rescheduleTime}
                      onChange={(e) => setRescheduleTime(e.target.value)}
                      className="mt-1 min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFF8E5] px-2.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#075B32]">
                    Internal Admin Notes
                  </label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate('Confirmed')}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate('Cancelled')}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-red-600/50 px-4 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Decline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate('Rescheduled')}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#FFD34E] px-4 py-1.5 text-xs font-semibold text-[#075B32]"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>Reschedule</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate('Completed')}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#00843D]"
                  >
                    <span>Mark Completed</span>
                  </button>
                </div>
              </div>

              {/* WhatsApp Notification Audit */}
              <div className="space-y-2 border-t border-[#FFD34E] pt-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#075B32]">
                    WhatsApp Log
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      handleManualNotify(
                        selected.status === 'Confirmed'
                          ? 'booking_confirmed'
                          : selected.status === 'Rescheduled'
                            ? 'booking_rescheduled'
                            : 'booking_received',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-[#FFD34E] px-3 py-1 text-[11px] font-semibold text-[#075B32]"
                  >
                    <Send className="h-3 w-3" />
                    <span>Click-to-WhatsApp Update</span>
                  </button>
                </div>
                {(selected.whatsapp_logs || []).length === 0 ? (
                  <p className="text-xs text-[#1E3A2A]/70">No WhatsApp updates prepared yet.</p>
                ) : (
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {selected.whatsapp_logs?.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-[#FFD34E] bg-[#FFF8E5] p-2.5 text-[11px]"
                      >
                        <div className="flex items-center justify-between font-semibold text-[#075B32]">
                          <span>
                            {log.recipient_type} · {log.event_type}
                          </span>
                          <span>
                            {log.delivery_status === 'not_configured'
                              ? 'click-to-whatsapp'
                              : log.delivery_status}
                          </span>
                        </div>
                        {log.delivery_status === 'failed' && log.error_message && (
                          <p className="mt-0.5 text-red-700">{log.error_message}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

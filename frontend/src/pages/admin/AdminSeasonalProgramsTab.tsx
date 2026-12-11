import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Monitor,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../lib/api';
import type { MediaAsset, ProgramItem, SlideImagePosition } from '../../types';

const IMAGE_POSITIONS: Array<{ value: SlideImagePosition; label: string }> = [
  { value: 'center center', label: 'Center' },
  { value: 'center top', label: 'Top Focus' },
  { value: 'center bottom', label: 'Bottom Focus' },
  { value: 'left center', label: 'Left Focus' },
  { value: 'right center', label: 'Right Focus' },
];

export function AdminSeasonalProgramsTab({
  onContentChanged,
}: {
  onContentChanged: () => Promise<void>;
}) {
  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ProgramItem | null>(null);
  const [creating, setCreating] = useState(false);

  // Program fields
  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [fullDesc, setFullDesc] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [audience, setAudience] = useState('');
  const [schedule, setSchedule] = useState('');
  const [bookingEnabled, setBookingEnabled] = useState(true);
  const [isActive, setIsActive] = useState(false);

  // Slider fields
  const [desktopImage, setDesktopImage] = useState<MediaAsset | null>(null);
  const [mobileImage, setMobileImage] = useState<MediaAsset | null>(null);
  const [slideHeading, setSlideHeading] = useState('');
  const [slideDescription, setSlideDescription] = useState('');
  const [slidePosition, setSlidePosition] = useState<SlideImagePosition>('center center');
  const [primaryCtaText, setPrimaryCtaText] = useState('');
  const [primaryCtaUrl, setPrimaryCtaUrl] = useState('');
  const [secondaryCtaText, setSecondaryCtaText] = useState('');
  const [secondaryCtaUrl, setSecondaryCtaUrl] = useState('');
  const [durationSeconds, setDurationSeconds] = useState<number>(5.5);

  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Slider Preview modal
  const [previewItem, setPreviewItem] = useState<ProgramItem | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');

  const loadPrograms = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getPrograms();
      setPrograms(res.items.filter((p) => p.program_type === 'seasonal'));
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to load seasonal programs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPrograms();
  }, []);

  const flash = (message: string) => {
    setMsg(message);
    setErr(null);
    setTimeout(() => setMsg(null), 4500);
  };

  const openEditor = (p: ProgramItem | null) => {
    setEditing(p);
    setCreating(!p);
    setName(p?.name || '');
    setTamilName(p?.tamil_name || '');
    setShortDesc(p?.short_description || '');
    setFullDesc(p?.full_description || '');
    setStartDate(p?.start_date || '');
    setEndDate(p?.end_date || '');
    setAudience(p?.suitable_audience || '');
    setSchedule(p?.schedule || '');
    setBookingEnabled(p ? p.booking_enabled !== false : true);
    setIsActive(p ? Boolean(p.is_active) : false);

    setDesktopImage(p?.slide_desktop_image || p?.main_image || null);
    setMobileImage(p?.slide_mobile_image || null);
    setSlideHeading(p?.slide_heading || '');
    setSlideDescription(p?.slide_description || '');
    setSlidePosition(p?.slide_image_position || 'center center');
    setPrimaryCtaText(p?.slide_primary_cta_text || '');
    setPrimaryCtaUrl(p?.slide_primary_cta_url || '');
    setSecondaryCtaText(p?.slide_secondary_cta_text || 'Book a Class');
    setSecondaryCtaUrl(p?.slide_secondary_cta_url || '');
    setDurationSeconds(
      p?.slide_duration_ms ? Math.round((p.slide_duration_ms / 1000) * 10) / 10 : 5.5,
    );
    setErr(null);
  };

  const handleUploadDesktop = async (file: File) => {
    setUploadingDesktop(true);
    setErr(null);
    try {
      const res = await adminApi.uploadProgramMedia(file, `Seasonal - ${name || file.name}`);
      setDesktopImage(res.item);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Desktop image upload failed.');
    } finally {
      setUploadingDesktop(false);
    }
  };

  const handleUploadMobile = async (file: File) => {
    setUploadingMobile(true);
    setErr(null);
    try {
      const res = await adminApi.uploadProgramMedia(file, `Seasonal Mobile - ${name || file.name}`);
      setMobileImage(res.item);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Mobile image upload failed.');
    } finally {
      setUploadingMobile(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);

    const payload: Partial<ProgramItem> = {
      name: name.trim(),
      tamil_name: tamilName.trim(),
      program_type: 'seasonal',
      short_description: shortDesc.trim(),
      full_description: fullDesc.trim(),
      learning_objectives: [],
      suitable_audience: audience.trim() || null,
      schedule: schedule.trim() || null,
      start_date: startDate.trim() || null,
      end_date: endDate.trim() || null,
      booking_enabled: bookingEnabled,
      is_active: isActive,
      main_image_id: desktopImage?.id || null,
      slide_heading: slideHeading.trim() || name.trim(),
      slide_description: slideDescription.trim() || shortDesc.trim(),
      slide_desktop_image_id: desktopImage?.id || null,
      slide_mobile_image_id: mobileImage?.id || null,
      slide_image_position: slidePosition,
      slide_primary_cta_text: primaryCtaText.trim() || `Explore ${name.trim()}`,
      slide_primary_cta_url: primaryCtaUrl.trim(),
      slide_secondary_cta_text: secondaryCtaText.trim() || 'Book a Class',
      slide_secondary_cta_url: secondaryCtaUrl.trim(),
      slide_duration_ms: Math.max(2000, Math.min(60000, Math.round((durationSeconds || 5.5) * 1000))),
      is_published: false,
    };

    try {
      if (editing) {
        await adminApi.updateProgram(editing.id, payload);
        flash(
          editing.is_published
            ? `Saved updates to "${payload.name}".`
            : `Saved "${payload.name}" privately (remains hidden until you click Publish to Website).`,
        );
      } else {
        await adminApi.createProgram(payload);
        flash(
          `Created "${payload.name}" privately. It remains hidden from the public website until you click Publish to Website.`,
        );
      }
      setEditing(null);
      setCreating(false);
      await loadPrograms();
      await onContentChanged();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save seasonal program.');
    }
  };

  const handlePublish = async (p: ProgramItem) => {
    setErr(null);
    try {
      await adminApi.publishProgram(p.id);
      await loadPrograms();
      await onContentChanged();
      flash(`Published "${p.name}" to the public website and homepage slider priority queue.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to publish seasonal program.');
    }
  };

  const handleUnpublish = async (p: ProgramItem) => {
    setErr(null);
    try {
      await adminApi.unpublishProgram(p.id);
      await loadPrograms();
      await onContentChanged();
      flash(`Unpublished "${p.name}". Removed from public website while preserving all data.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to unpublish seasonal program.');
    }
  };

  const handleToggleActive = async (p: ProgramItem) => {
    setErr(null);
    await adminApi.updateProgram(p.id, { is_active: !p.is_active });
    await loadPrograms();
    await onContentChanged();
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= programs.length) return;
    const copy = [...programs];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setPrograms(copy);
    await adminApi.reorderPrograms(copy.map((item) => item.id));
    await onContentChanged();
    flash('Seasonal program display priority updated.');
  };

  const liveCount = programs.filter((p) => p.is_published && p.is_active).length;
  const privateCount = programs.length - liveCount;

  const buildPreviewFromForm = (): ProgramItem => ({
    id: editing?.id || 'preview-seasonal',
    slug: editing?.slug || 'seasonal-preview',
    name: name || 'Seasonal Program',
    tamil_name: tamilName,
    program_type: 'seasonal',
    short_description: shortDesc,
    full_description: fullDesc,
    learning_objectives: [],
    suitable_audience: audience || null,
    schedule: schedule || null,
    fee: null,
    start_date: startDate || null,
    end_date: endDate || null,
    booking_enabled: bookingEnabled,
    is_active: isActive,
    main_image_id: desktopImage?.id || null,
    main_image: desktopImage,
    gallery_image_ids: [],
    gallery_images: [],
    slide_heading: slideHeading || name || 'Seasonal Program',
    slide_description: slideDescription || shortDesc,
    slide_desktop_image_id: desktopImage?.id || null,
    slide_desktop_image: desktopImage,
    slide_mobile_image_id: mobileImage?.id || null,
    slide_mobile_image: mobileImage,
    slide_image_position: slidePosition,
    slide_primary_cta_text: primaryCtaText || `Explore ${name || 'Program'}`,
    slide_primary_cta_url: primaryCtaUrl || '/programs',
    slide_secondary_cta_text: bookingEnabled ? secondaryCtaText || 'Book a Class' : '',
    slide_secondary_cta_url: bookingEnabled ? secondaryCtaUrl || '/book' : '',
    display_order: 1,
    is_published: false,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
            Seasonal Programs ({programs.length})
          </h2>
          <p className="text-xs text-[#1E3A2A]/80">
            Prepare summer camps and seasonal workshops privately. Published seasonal programs appear
            first in the homepage slider before regular programs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Seasonal Program</span>
        </button>
      </div>

      {/* Privacy & Launch Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#FFD34E] bg-[#FFD34E]/25 px-5 py-4 text-xs text-[#075B32]">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#00843D]" />
          <span>
            <strong>Public Launch Privacy Guard:</strong> Saving edits never exposes a seasonal
            program publicly. Currently <strong>{privateCount}</strong> private (hidden from public)
            and <strong>{liveCount}</strong> live on website.
          </span>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#00843D] bg-[#00843D]/15 p-3.5 text-sm font-medium text-[#075B32]">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-red-600/35 bg-red-50 p-3.5 text-sm text-red-900">
          {err}
        </div>
      )}

      {/* Editor Form */}
      {(creating || editing) && (
        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-3xl border border-[#00843D]/45 bg-[#FFFFFF] p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
                {editing ? `Prepare / Edit: ${editing.name}` : 'Create Private Seasonal Program'}
              </h3>
              <p className="text-[11px] text-[#00843D]">
                {editing?.is_published
                  ? 'Currently Live on Website — use Unpublish from Website to hide immediately.'
                  : 'Private Draft — saving will keep this program completely hidden from the public.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewItem(buildPreviewFromForm())}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#00843D] hover:bg-[#FFD34E]/40"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview on Slider</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                English Program Name <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                Tamil Program Name (தமிழ் பெயர்)
              </label>
              <input
                type="text"
                value={tamilName}
                onChange={(e) => setTamilName(e.target.value)}
                className="font-tamil mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#075B32]">
                Short Summary <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={2}
                required
                value={shortDesc}
                onChange={(e) => setShortDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#075B32]">
                Full Program Description <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={fullDesc}
                onChange={(e) => setFullDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                Program Start Date (Optional)
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                Program End Date (Optional)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                Suitable Audience (Optional)
              </label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                Schedule / Timings (Optional)
              </label>
              <input
                type="text"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-5 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#075B32]">
                <input
                  type="checkbox"
                  checked={bookingEnabled}
                  onChange={(e) => setBookingEnabled(e.target.checked)}
                />
                <span>Enable Booking (once published)</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#075B32]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Mark Seasonal Program Active</span>
              </label>
            </div>
          </div>

          {/* Homepage Slider Content & Imagery */}
          <div className="space-y-4 border-t border-[#FFD34E] pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#075B32]">
              Homepage Slider Configuration (Shown First When Published)
            </h4>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#075B32]">
                  Slide Short Heading
                </label>
                <input
                  type="text"
                  value={slideHeading}
                  onChange={(e) => setSlideHeading(e.target.value)}
                  placeholder="Headline shown on homepage slider"
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#075B32]">
                    Focal Position
                  </label>
                  <select
                    value={slidePosition}
                    onChange={(e) => setSlidePosition(e.target.value as SlideImagePosition)}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-2.5 text-xs"
                  >
                    {IMAGE_POSITIONS.map((pos) => (
                      <option key={pos.value} value={pos.value}>
                        {pos.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#075B32]">
                    Duration (Sec)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="2"
                    max="60"
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(Number(e.target.value))}
                    className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#075B32]">
                  Slide Short Description
                </label>
                <textarea
                  rows={2}
                  value={slideDescription}
                  onChange={(e) => setSlideDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
                />
              </div>

              {/* Desktop Image Upload */}
              <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#075B32]">
                    Desktop &amp; Card Image
                  </span>
                  <label className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-[#00843D] px-3 py-1 text-[11px] font-semibold text-[#FFFFFF]">
                    {desktopImage ? (
                      <RefreshCw className="h-3 w-3" />
                    ) : (
                      <Upload className="h-3 w-3" />
                    )}
                    <span>
                      {uploadingDesktop ? 'Uploading...' : desktopImage ? 'Replace' : 'Upload'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadDesktop(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {desktopImage ? (
                  <img
                    src={resolveMediaUrl(desktopImage.url)}
                    alt="Seasonal desktop"
                    style={{ objectPosition: slidePosition }}
                    className="aspect-[16/10] w-full rounded-xl object-cover"
                  />
                ) : (
                  <p className="py-6 text-center text-xs text-[#1E3A2A]/70">No image uploaded</p>
                )}
              </div>

              {/* Mobile Image Upload */}
              <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#075B32]">
                    Optional Mobile Image
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-[#00843D] px-3 py-1 text-[11px] font-semibold text-[#FFFFFF]">
                      {mobileImage ? (
                        <RefreshCw className="h-3 w-3" />
                      ) : (
                        <Upload className="h-3 w-3" />
                      )}
                      <span>
                        {uploadingMobile ? 'Uploading...' : mobileImage ? 'Replace' : 'Upload'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadMobile(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {mobileImage && (
                      <button
                        type="button"
                        onClick={() => setMobileImage(null)}
                        className="rounded-full border border-red-600/50 px-2.5 py-1 text-[11px] font-semibold text-red-700"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                {mobileImage ? (
                  <img
                    src={resolveMediaUrl(mobileImage.url)}
                    alt="Seasonal mobile"
                    style={{ objectPosition: slidePosition }}
                    className="aspect-[16/10] w-full rounded-xl object-cover"
                  />
                ) : (
                  <p className="py-6 text-center text-xs text-[#1E3A2A]/70">
                    Uses desktop image on mobile unless supplied
                  </p>
                )}
              </div>

              <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-3.5">
                <span className="block text-xs font-semibold text-[#075B32]">Primary CTA</span>
                <input
                  type="text"
                  value={primaryCtaText}
                  onChange={(e) => setPrimaryCtaText(e.target.value)}
                  placeholder="e.g. Explore Art & Craft"
                  className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
                />
                <input
                  type="text"
                  value={primaryCtaUrl}
                  onChange={(e) => setPrimaryCtaUrl(e.target.value)}
                  placeholder="Auto-links to /programs#<slug> if blank"
                  className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
                />
              </div>

              <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-3.5">
                <span className="block text-xs font-semibold text-[#075B32]">Secondary CTA</span>
                <input
                  type="text"
                  value={secondaryCtaText}
                  onChange={(e) => setSecondaryCtaText(e.target.value)}
                  placeholder="e.g. Book a Class"
                  className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
                />
                <input
                  type="text"
                  value={secondaryCtaUrl}
                  onChange={(e) => setSecondaryCtaUrl(e.target.value)}
                  placeholder="Auto-links to /book?program=<id> if blank"
                  className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#00843D] px-6 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
            >
              <Check className="h-4 w-4" />
              <span>Save Changes (Keep Launch Status)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
              className="rounded-full border border-[#00843D]/40 px-6 py-2 text-xs font-semibold text-[#1E3A2A]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Seasonal Programs List */}
      {loading ? (
        <p className="text-sm text-[#1E3A2A]">Loading seasonal programs...</p>
      ) : (
        <div className="space-y-4">
          {programs.map((p, idx) => {
            const isLive = Boolean(p.is_published && p.is_active);
            const thumb = p.slide_desktop_image || p.main_image;

            return (
              <div
                key={p.id}
                className="flex flex-col gap-4 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="h-28 w-full shrink-0 overflow-hidden rounded-2xl bg-[#FFF8E5] sm:w-44">
                  {thumb ? (
                    <img
                      src={resolveMediaUrl(thumb.url)}
                      alt={p.name}
                      style={{ objectPosition: p.slide_image_position || 'center center' }}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-[#1E3A2A]/70">
                      No image
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#075B32] px-2.5 py-0.5 text-[11px] font-semibold text-[#FFF8E5]">
                      Priority #{idx + 1}
                    </span>

                    {isLive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#00843D] px-2.5 py-0.5 text-[11px] font-semibold text-[#FFFFFF]">
                        <Globe className="h-3 w-3" />
                        <span>Live on Website</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFD34E] px-2.5 py-0.5 text-[11px] font-semibold text-[#075B32]">
                        <Lock className="h-3 w-3" />
                        <span>Private (Unpublished)</span>
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleToggleActive(p)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        p.is_active
                          ? 'bg-[#00843D]/15 text-[#00843D]'
                          : 'border border-amber-700/45 bg-[#FFD34E]/35 text-[#075B32]'
                      }`}
                    >
                      {p.is_active ? 'Active' : 'Inactive'}
                    </button>

                    {(p.start_date || p.end_date) && (
                      <span className="text-[11px] text-[#00843D]">
                        {p.start_date || '—'} to {p.end_date || '—'}
                      </span>
                    )}
                  </div>

                  <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
                    {p.name}
                    {p.tamil_name && (
                      <span className="font-tamil ml-2 text-sm font-normal text-[#00843D]">
                        · {p.tamil_name}
                      </span>
                    )}
                  </h3>
                  <p className="line-clamp-2 text-xs text-[#1E3A2A]/85">{p.short_description}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void handleReorder(idx, -1)}
                    className="rounded-lg border border-[#00843D]/40 p-2 text-[#075B32] disabled:opacity-30"
                    title="Move up priority"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === programs.length - 1}
                    onClick={() => void handleReorder(idx, 1)}
                    className="rounded-lg border border-[#00843D]/40 p-2 text-[#075B32] disabled:opacity-30"
                    title="Move down priority"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewItem(p)}
                    className="rounded-full border border-[#00843D]/45 px-3 py-1.5 text-xs font-semibold text-[#075B32]"
                  >
                    Preview
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditor(p)}
                    className="rounded-full border border-[#00843D] px-3.5 py-1.5 text-xs font-semibold text-[#00843D]"
                  >
                    Edit
                  </button>

                  {p.is_published ? (
                    <button
                      type="button"
                      onClick={() => void handleUnpublish(p)}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-amber-700"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Unpublish</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePublish(p)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#00843D] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Publish to Website</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Homepage Slider Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#075B32]/85 p-4 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-3xl bg-[#FFF8E5] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    previewViewport === 'desktop'
                      ? 'bg-[#00843D] text-[#FFFFFF]'
                      : 'border border-[#00843D]/40 text-[#1E3A2A]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    previewViewport === 'mobile'
                      ? 'bg-[#00843D] text-[#FFFFFF]'
                      : 'border border-[#00843D]/40 text-[#1E3A2A]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-full p-2 text-[#075B32] hover:bg-[#FFD34E]/50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className={`mx-auto rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-5 ${
                previewViewport === 'mobile' ? 'max-w-sm' : 'w-full'
              }`}
            >
              <div
                className={`grid gap-6 items-center ${
                  previewViewport === 'mobile' ? 'grid-cols-1' : 'grid-cols-12'
                }`}
              >
                <div className={previewViewport === 'mobile' ? 'order-2 space-y-3' : 'col-span-6 space-y-3'}>
                  <div className="inline-flex flex-col gap-0.5 rounded-xl border border-[#FFD34E] bg-[#FFFFFF] px-3 py-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#075B32]">
                      {previewItem.name}
                    </span>
                    {previewItem.tamil_name && (
                      <span className="font-tamil text-xs font-medium text-[#00843D]">
                        {previewItem.tamil_name}
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif-display text-2xl font-semibold text-[#075B32] sm:text-3xl">
                    {previewItem.slide_heading || previewItem.name}
                  </h4>
                  <p className="text-xs leading-relaxed text-[#1E3A2A]/90">
                    {previewItem.slide_description || previewItem.short_description}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="rounded-full bg-[#00843D] px-4 py-2 text-xs font-semibold text-[#FFFFFF]">
                      {previewItem.slide_primary_cta_text || `Explore ${previewItem.name}`}
                    </span>
                    {previewItem.booking_enabled !== false && (
                      <span className="rounded-full border border-[#00843D] bg-[#FFD34E] px-4 py-2 text-xs font-semibold text-[#075B32]">
                        {previewItem.slide_secondary_cta_text || 'Book a Class'}
                      </span>
                    )}
                  </div>
                </div>
                <div className={previewViewport === 'mobile' ? 'order-1' : 'col-span-6'}>
                  {(previewViewport === 'mobile'
                    ? previewItem.slide_mobile_image ||
                      previewItem.slide_desktop_image ||
                      previewItem.main_image
                    : previewItem.slide_desktop_image || previewItem.main_image) ? (
                    <img
                      src={resolveMediaUrl(
                        (previewViewport === 'mobile'
                          ? previewItem.slide_mobile_image ||
                            previewItem.slide_desktop_image ||
                            previewItem.main_image
                          : previewItem.slide_desktop_image || previewItem.main_image)!.url,
                      )}
                      alt={previewItem.name}
                      style={{
                        objectPosition: previewItem.slide_image_position || 'center center',
                      }}
                      className="aspect-[4/3] w-full rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-[#FFD34E]/25 text-xs text-[#1E3A2A]">
                      No image
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

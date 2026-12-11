import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  Monitor,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { adminApi, resolveMediaAssetUrl } from '../../lib/api';
import { useAdminPopup } from '../../context/AdminPopupContext';
import { SlideFallbackVisual } from '../../components/HeroSlider';
import type { HeroSlideItem, MediaAsset, SlideImagePosition } from '../../types';

const IMAGE_POSITIONS: Array<{ value: SlideImagePosition; label: string }> = [
  { value: 'center center', label: 'Center' },
  { value: 'center top', label: 'Top Focus' },
  { value: 'center bottom', label: 'Bottom Focus' },
  { value: 'left center', label: 'Left Focus' },
  { value: 'right center', label: 'Right Focus' },
];

export function AdminSliderTab({ onContentChanged }: { onContentChanged: () => Promise<void> }) {
  const { confirm } = useAdminPopup();
  const [slides, setSlides] = useState<HeroSlideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Slide form state
  const [editing, setEditing] = useState<HeroSlideItem | null>(null);
  const [creating, setCreating] = useState(false);

  const [introLabel, setIntroLabel] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [heading, setHeading] = useState('');
  const [description, setDescription] = useState('');
  const [desktopImage, setDesktopImage] = useState<MediaAsset | null>(null);
  const [mobileImage, setMobileImage] = useState<MediaAsset | null>(null);
  const [imagePosition, setImagePosition] = useState<SlideImagePosition>('center center');
  const [primaryCtaText, setPrimaryCtaText] = useState('');
  const [primaryCtaUrl, setPrimaryCtaUrl] = useState('');
  const [secondaryCtaText, setSecondaryCtaText] = useState('');
  const [secondaryCtaUrl, setSecondaryCtaUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);

  // Live preview modal
  const [previewSlide, setPreviewSlide] = useState<HeroSlideItem | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');

  const loadSlides = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getSlides();
      setSlides(res.items);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to load homepage slides.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSlides();
  }, []);

  const flash = (message: string) => {
    setMsg(message);
    setErr(null);
    setTimeout(() => setMsg(null), 4000);
  };

  const openEditor = (slide: HeroSlideItem | null) => {
    setEditing(slide);
    setCreating(!slide);
    setIntroLabel(slide?.intro_label || '');
    setTamilName(slide?.tamil_name || '');
    setHeading(slide?.heading || '');
    setDescription(slide?.description || '');
    setDesktopImage(slide?.desktop_image || null);
    setMobileImage(slide?.mobile_image || null);
    setImagePosition(slide?.image_position || 'center center');
    setPrimaryCtaText(slide ? slide.primary_cta_text : 'Explore Our Programs');
    setPrimaryCtaUrl(slide ? slide.primary_cta_url : '/programs');
    setSecondaryCtaText(slide ? slide.secondary_cta_text : 'Book a Class');
    setSecondaryCtaUrl(slide ? slide.secondary_cta_url : '/book');
    setIsActive(slide ? slide.is_active : true);
    setErr(null);
  };

  const handleUploadDesktop = async (file: File) => {
    setUploadingDesktop(true);
    setErr(null);
    try {
      const res = await adminApi.uploadSlideImage(file, `Slide Desktop - ${heading || file.name}`);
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
      const res = await adminApi.uploadSlideImage(file, `Slide Mobile - ${heading || file.name}`);
      setMobileImage(res.item);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Mobile image upload failed.');
    } finally {
      setUploadingMobile(false);
    }
  };

  const buildDraftPayload = (targetStatus: 'draft' | 'published'): Partial<HeroSlideItem> => ({
    intro_label: introLabel.trim(),
    tamil_name: tamilName.trim(),
    heading: heading.trim(),
    description: description.trim(),
    desktop_image_id: desktopImage?.id || null,
    mobile_image_id: mobileImage?.id || null,
    image_position: imagePosition,
    primary_cta_text: primaryCtaText.trim(),
    primary_cta_url: primaryCtaUrl.trim(),
    secondary_cta_text: secondaryCtaText.trim(),
    secondary_cta_url: secondaryCtaUrl.trim(),
    is_active: isActive,
    status: targetStatus,
  });

  const handleSubmitSlide = async (targetStatus: 'draft' | 'published') => {
    if (heading.trim().length < 2) {
      setErr('Please enter a slide heading.');
      return;
    }
    setErr(null);
    const payload = buildDraftPayload(targetStatus);
    try {
      if (editing) {
        await adminApi.updateSlide(editing.id, payload);
        flash(
          targetStatus === 'published'
            ? `Slide "${payload.heading}" published to homepage.`
            : `Slide "${payload.heading}" saved as draft.`,
        );
      } else {
        await adminApi.createSlide(payload);
        flash(
          targetStatus === 'published'
            ? `New slide "${payload.heading}" created and published.`
            : `New slide "${payload.heading}" saved as draft.`,
        );
      }
      setEditing(null);
      setCreating(false);
      await loadSlides();
      await onContentChanged();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save slide.');
    }
  };

  const handleToggleActive = async (slide: HeroSlideItem) => {
    await adminApi.updateSlide(slide.id, { is_active: !slide.is_active });
    await loadSlides();
    await onContentChanged();
  };

  const handlePublishQuick = async (slide: HeroSlideItem) => {
    await adminApi.updateSlide(slide.id, { status: 'published', is_active: true });
    await loadSlides();
    await onContentChanged();
    flash(`Published "${slide.heading}".`);
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= slides.length) return;
    const copy = [...slides];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setSlides(copy);
    await adminApi.reorderSlides(copy.map((s) => s.id));
    await onContentChanged();
    flash('Slide order updated.');
  };

  const handleDelete = async (slide: HeroSlideItem) => {
    const confirmed = await confirm({
      title: 'Delete Homepage Slide',
      message: `Delete slide "${slide.heading}" permanently?`,
      confirmLabel: 'Delete',
    });
    if (!confirmed) return;
    await adminApi.deleteSlide(slide.id);
    await loadSlides();
    await onContentChanged();
    flash('Slide deleted.');
  };

  const buildCurrentPreviewItem = (): HeroSlideItem => ({
    id: editing?.id || 'preview',
    intro_label: introLabel,
    tamil_name: tamilName,
    heading: heading || 'Slide Heading Preview',
    description,
    desktop_image_id: desktopImage?.id || null,
    desktop_image: desktopImage,
    mobile_image_id: mobileImage?.id || null,
    mobile_image: mobileImage,
    image_position: imagePosition,
    primary_cta_text: primaryCtaText,
    primary_cta_url: primaryCtaUrl,
    secondary_cta_text: secondaryCtaText,
    secondary_cta_url: secondaryCtaUrl,
    display_order: 1,
    is_active: isActive,
    status: 'published',
    created_at: '',
    updated_at: '',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
            Homepage Slider Management
          </h2>
          <p className="text-xs text-[#1E3A2A]/80">
            Separate from the public gallery. Only active, published slides appear on the homepage
            hero slider.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Slide</span>
        </button>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#00843D] bg-[#00843D]/15 p-3.5 text-sm font-medium text-[#075B32]">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-red-600/40 bg-red-50 p-3.5 text-sm text-red-900">
          {err}
        </div>
      )}

      {/* Add / Edit Slide Form */}
      {(creating || editing) && (
        <div className="space-y-5 rounded-3xl border border-[#00843D]/40 bg-[#FFFFFF] p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
              {editing ? `Edit Slide: ${editing.heading}` : 'Create Homepage Slide'}
            </h3>
            <button
              type="button"
              onClick={() => setPreviewSlide(buildCurrentPreviewItem())}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#00843D] hover:bg-[#FFD34E]/40"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview Slide</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                English Program Name / Intro Label
              </label>
              <input
                type="text"
                value={introLabel}
                onChange={(e) => setIntroLabel(e.target.value)}
                placeholder="e.g. Yoga Training"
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
                placeholder="e.g. யோகப் பயிற்சி"
                className="font-tamil mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#075B32]">
                Image Positioning
              </label>
              <select
                value={imagePosition}
                onChange={(e) => setImagePosition(e.target.value as SlideImagePosition)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              >
                {IMAGE_POSITIONS.map((pos) => (
                  <option key={pos.value} value={pos.value}>
                    {pos.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#075B32]">
                Heading <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={heading}
                onChange={(e) => setHeading(e.target.value)}
                placeholder="Main slide headline"
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#075B32]">
                Short Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Concise welcoming description"
                className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
              />
            </div>

            {/* Desktop Image Upload */}
            <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#075B32]">Desktop Photograph</span>
                <div className="flex items-center gap-1.5">
                  <label className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-[#00843D] px-3 py-1 text-[11px] font-semibold text-[#FFFFFF]">
                    {desktopImage ? <RefreshCw className="h-3 w-3" /> : <Upload className="h-3 w-3" />}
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
                  {desktopImage && (
                    <button
                      type="button"
                      onClick={() => setDesktopImage(null)}
                      className="rounded-full border border-red-600/50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              {desktopImage && !desktopImage.is_placeholder ? (
                <img
                  src={resolveMediaAssetUrl(desktopImage)}
                  alt="Desktop preview"
                  style={{ objectPosition: imagePosition }}
                  className="aspect-[16/10] w-full rounded-xl object-cover"
                />
              ) : (
                <div className="space-y-1.5 rounded-xl border border-dashed border-[#00843D]/35 bg-[#FFFFFF]/70 px-3 py-5 text-center">
                  <p className="text-xs font-medium text-[#075B32]">
                    {desktopImage?.is_placeholder
                      ? 'Starter placeholder only (hidden on public homepage)'
                      : 'No desktop image uploaded'}
                  </p>
                  <p className="text-[11px] text-[#1E3A2A]/75">
                    Upload your real program photo, or leave blank to display the clean academy visual card.
                  </p>
                </div>
              )}
            </div>

            {/* Optional Mobile Image Upload */}
            <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#075B32]">
                  Mobile Photograph (Optional)
                </span>
                <div className="flex items-center gap-1.5">
                  <label className="cursor-pointer inline-flex items-center gap-1 rounded-full bg-[#00843D] px-3 py-1 text-[11px] font-semibold text-[#FFFFFF]">
                    {mobileImage ? <RefreshCw className="h-3 w-3" /> : <Upload className="h-3 w-3" />}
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
                      className="rounded-full border border-red-600/50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              {mobileImage && !mobileImage.is_placeholder ? (
                <img
                  src={resolveMediaAssetUrl(mobileImage)}
                  alt="Mobile preview"
                  style={{ objectPosition: imagePosition }}
                  className="aspect-[16/10] w-full rounded-xl object-cover"
                />
              ) : (
                <p className="py-6 text-center text-xs text-[#1E3A2A]/70">
                  Uses desktop image on mobile unless supplied
                </p>
              )}
            </div>

            {/* CTAs (leave blank to remove button) */}
            <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#075B32]">Primary CTA Button</span>
                {primaryCtaText && (
                  <button
                    type="button"
                    onClick={() => {
                      setPrimaryCtaText('');
                      setPrimaryCtaUrl('');
                    }}
                    className="text-[11px] font-semibold text-red-700 hover:underline"
                  >
                    Remove button
                  </button>
                )}
              </div>
              <input
                type="text"
                value={primaryCtaText}
                onChange={(e) => setPrimaryCtaText(e.target.value)}
                placeholder="Button label (leave blank to hide)"
                className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
              />
              <input
                type="text"
                list="agilam-program-routes"
                value={primaryCtaUrl}
                onChange={(e) => setPrimaryCtaUrl(e.target.value)}
                placeholder="Destination (e.g. /programs#yoga-training)"
                className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
              />
              <datalist id="agilam-program-routes">
                <option value="/programs#yoga-training">Yoga Training</option>
                <option value="/programs#silambam-training">Silambam Training</option>
                <option value="/programs#thirukkural-learning">Thirukkural Learning</option>
                <option value="/programs#handwriting-development">Handwriting Development</option>
                <option value="/programs#western-keyboard-training">Western Keyboard Training</option>
                <option value="/programs">All Programs</option>
                <option value="/about">About Agilam</option>
              </datalist>
            </div>

            <div className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#075B32]">Secondary CTA Button</span>
                {secondaryCtaText && (
                  <button
                    type="button"
                    onClick={() => {
                      setSecondaryCtaText('');
                      setSecondaryCtaUrl('');
                    }}
                    className="text-[11px] font-semibold text-red-700 hover:underline"
                  >
                    Remove button
                  </button>
                )}
              </div>
              <input
                type="text"
                value={secondaryCtaText}
                onChange={(e) => setSecondaryCtaText(e.target.value)}
                placeholder="Button label (leave blank to hide)"
                className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
              />
              <input
                type="text"
                list="agilam-booking-routes"
                value={secondaryCtaUrl}
                onChange={(e) => setSecondaryCtaUrl(e.target.value)}
                placeholder="Destination (e.g. /book?program=prog-yoga-training)"
                className="min-h-9 w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
              />
              <datalist id="agilam-booking-routes">
                <option value="/book?program=prog-yoga-training">Book Yoga Training</option>
                <option value="/book?program=prog-silambam-training">Book Silambam Training</option>
                <option value="/book?program=prog-thirukkural-learning">Book Thirukkural Learning</option>
                <option value="/book?program=prog-handwriting-development">Book Handwriting Development</option>
                <option value="/book?program=prog-western-keyboard-training">Book Western Keyboard Training</option>
                <option value="/book">General Booking Page</option>
              </datalist>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#075B32]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>Active (eligible to appear on homepage when published)</span>
          </label>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleSubmitSlide('published')}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#00843D] px-6 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
            >
              <Check className="h-4 w-4" />
              <span>Publish Slide</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSubmitSlide('draft')}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#00843D] px-5 py-2 text-xs font-semibold text-[#00843D] hover:bg-[#FFD34E]/40"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
              className="rounded-full border border-[#00843D]/40 px-5 py-2 text-xs text-[#1E3A2A]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Slides List */}
      {loading ? (
        <p className="text-sm text-[#1E3A2A]">Loading homepage slides...</p>
      ) : (
        <div className="space-y-4">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="flex flex-col gap-4 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="h-28 w-full shrink-0 overflow-hidden rounded-2xl bg-[#FFF8E5] sm:w-44">
                {slide.desktop_image && !slide.desktop_image.is_placeholder ? (
                  <img
                    src={resolveMediaAssetUrl(slide.desktop_image)}
                    alt={slide.heading}
                    style={{ objectPosition: slide.image_position }}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-[#075B32] to-[#00843D] px-3 text-center text-[#FFF8E5]">
                    <span className="text-[11px] font-semibold text-[#FFD34E]">
                      {slide.desktop_image?.is_placeholder ? 'Upload Real Photo' : 'Fallback Visual'}
                    </span>
                    <span className="mt-0.5 text-[10px] text-[#FFF8E5]/85">
                      {slide.intro_label || 'Clean card shown'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#075B32] px-2.5 py-0.5 text-[11px] font-semibold text-[#FFF8E5]">
                    Slide #{idx + 1}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      slide.status === 'published'
                        ? 'bg-[#00843D]/15 text-[#00843D]'
                        : 'bg-[#FFD34E] text-[#075B32]'
                    }`}
                  >
                    {slide.status === 'published' ? 'Published' : 'Draft'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(slide)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      slide.is_active
                        ? 'bg-[#00843D] text-[#FFFFFF]'
                        : 'border border-amber-700/50 bg-[#FFD34E]/35 text-[#075B32]'
                    }`}
                  >
                    {slide.is_active ? 'Active' : 'Inactive'}
                  </button>
                </div>

                <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
                  {slide.heading}
                </h3>
                {(slide.intro_label || slide.tamil_name) && (
                  <p className="text-xs font-medium text-[#00843D]">
                    <span>{slide.intro_label}</span>
                    {slide.intro_label && slide.tamil_name && <span className="mx-1.5">·</span>}
                    {slide.tamil_name && <span className="font-tamil">{slide.tamil_name}</span>}
                  </p>
                )}
                {slide.description && (
                  <p className="line-clamp-2 text-xs text-[#1E3A2A]/85">{slide.description}</p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => void handleReorder(idx, -1)}
                  className="rounded-lg border border-[#00843D]/40 p-2 text-[#075B32] disabled:opacity-30"
                  title="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === slides.length - 1}
                  onClick={() => void handleReorder(idx, 1)}
                  className="rounded-lg border border-[#00843D]/40 p-2 text-[#075B32] disabled:opacity-30"
                  title="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSlide(slide)}
                  className="rounded-full border border-[#00843D]/45 px-3 py-1.5 text-xs font-semibold text-[#075B32]"
                >
                  Preview
                </button>
                {slide.status === 'draft' && (
                  <button
                    type="button"
                    onClick={() => void handlePublishQuick(slide)}
                    className="rounded-full bg-[#FFD34E] px-3 py-1.5 text-xs font-semibold text-[#075B32]"
                  >
                    Publish
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEditor(slide)}
                  className="rounded-full bg-[#00843D] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(slide)}
                  className="rounded-lg p-2 text-red-700 hover:bg-red-50"
                  title="Delete slide"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slide Preview Modal */}
      {previewSlide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#075B32]/85 p-4 backdrop-blur-sm"
          onClick={() => setPreviewSlide(null)}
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
                onClick={() => setPreviewSlide(null)}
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
                  {(previewSlide.intro_label || previewSlide.tamil_name) && (
                    <div className="inline-flex flex-col gap-0.5 rounded-xl border border-[#FFD34E] bg-[#FFFFFF] px-3 py-1.5">
                      {previewSlide.intro_label && (
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#075B32]">
                          {previewSlide.intro_label}
                        </span>
                      )}
                      {previewSlide.tamil_name && (
                        <span className="font-tamil text-xs font-medium text-[#00843D]">
                          {previewSlide.tamil_name}
                        </span>
                      )}
                    </div>
                  )}
                  <h4 className="font-serif-display text-2xl font-semibold text-[#075B32] sm:text-3xl">
                    {previewSlide.heading}
                  </h4>
                  <p className="text-xs leading-relaxed text-[#1E3A2A]/90">
                    {previewSlide.description}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {previewSlide.primary_cta_text && (
                      <span className="rounded-full bg-[#00843D] px-4 py-2 text-xs font-semibold text-[#FFFFFF]">
                        {previewSlide.primary_cta_text}
                      </span>
                    )}
                    {previewSlide.secondary_cta_text && (
                      <span className="rounded-full border border-[#00843D] bg-[#FFD34E] px-4 py-2 text-xs font-semibold text-[#075B32]">
                        {previewSlide.secondary_cta_text}
                      </span>
                    )}
                  </div>
                </div>
                <div className={previewViewport === 'mobile' ? 'order-1' : 'col-span-6'}>
                  {(() => {
                    const desktopAsset =
                      previewSlide.desktop_image && !previewSlide.desktop_image.is_placeholder
                        ? previewSlide.desktop_image
                        : null;
                    const mobileAsset =
                      previewSlide.mobile_image && !previewSlide.mobile_image.is_placeholder
                        ? previewSlide.mobile_image
                        : null;
                    const activePreviewImg =
                      previewViewport === 'mobile' ? mobileAsset || desktopAsset : desktopAsset;
                    return activePreviewImg ? (
                      <img
                        src={resolveMediaAssetUrl(activePreviewImg)}
                        alt={previewSlide.heading}
                        style={{ objectPosition: previewSlide.image_position }}
                        className="aspect-[4/3] w-full rounded-2xl object-cover"
                      />
                    ) : (
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl">
                        <SlideFallbackVisual
                          introLabel={previewSlide.intro_label}
                          tamilName={previewSlide.tamil_name}
                          heading={previewSlide.heading}
                        />
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

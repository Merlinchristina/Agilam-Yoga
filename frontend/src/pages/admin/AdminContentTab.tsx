import { useEffect, useState } from 'react';
import { Check, Mail, Plus, RotateCcw, Trash2, Upload, Youtube } from 'lucide-react';
import { adminApi, buildPublicWhatsAppLink, resolveMediaAssetUrl } from '../../lib/api';
import { buildYouTubeEmbedUrl } from '../../lib/youtube';
import type { EnquiryRecord, MediaAsset, SiteSettings } from '../../types';

export function AdminContentTab({
  onContentChanged,
  whatsappCloudConfigured = false,
}: {
  onContentChanged: () => Promise<void>;
  whatsappCloudConfigured?: boolean;
}) {
  const [settings, setSettings] = useState<Partial<SiteSettings>>({});
  const [academyLogo, setAcademyLogo] = useState<MediaAsset | null>(null);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingAboutPhoto, setUploadingAboutPhoto] = useState(false);
  const [selectedAboutMediaId, setSelectedAboutMediaId] = useState('');
  const [youtubeUrl1, setYoutubeUrl1] = useState('');
  const [youtubeUrl2, setYoutubeUrl2] = useState('');
  const [savingYoutube, setSavingYoutube] = useState(false);
  const [youtubeErr, setYoutubeErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = async () => {
    const [sRes, mRes, eRes] = await Promise.all([
      adminApi.getSettings(),
      adminApi.getMedia(),
      adminApi.getEnquiries(),
    ]);
    setSettings(sRes.settings);
    setYoutubeUrl1(sRes.settings.homepage_youtube_url_1 || '');
    setYoutubeUrl2(sRes.settings.homepage_youtube_url_2 || '');
    setAcademyLogo(sRes.academy_logo || null);
    setMedia(mRes.items);
    setEnquiries(eRes.items);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleUploadLogo = async (file: File) => {
    setUploadingLogo(true);
    try {
      const res = await adminApi.uploadLogo(file);
      setAcademyLogo(res.academy_logo);
      await onContentChanged();
      setMsg('Official academy logo updated across navigation, footer, admin, and favicon.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleResetLogo = async () => {
    await adminApi.resetLogo();
    setAcademyLogo(null);
    await onContentChanged();
    setMsg('Custom logo cleared.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminApi.updateSettings(settings);
      await onContentChanged();
      setMsg('Website content and contact details saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleEnquiryStatus = async (id: string, status: 'New' | 'Reviewed' | 'Replied') => {
    await adminApi.updateEnquiryStatus(id, status);
    await loadData();
  };

  const updateField = (key: keyof SiteSettings, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const mediaById = new Map(media.map((m) => [m.id, m]));
  const aboutImageIds = Array.isArray(settings.about_image_ids) ? settings.about_image_ids : [];
  const aboutPhotos = aboutImageIds
    .map((id) => mediaById.get(id))
    .filter((item): item is MediaAsset => Boolean(item));
  const availableGalleryForAbout = media.filter(
    (m) =>
      !aboutImageIds.includes(m.id) &&
      m.category !== 'Brand' &&
      m.category !== 'HeroSlider' &&
      m.category !== 'Founder',
  );

  const saveAboutImageIds = async (nextIds: string[], successMessage: string) => {
    await adminApi.updateSettings({ about_image_ids: nextIds });
    setSettings((prev) => ({ ...prev, about_image_ids: nextIds }));
    await onContentChanged();
    setMsg(successMessage);
  };

  const handleUploadAboutPhoto = async (files: FileList) => {
    if (files.length === 0) return;
    setUploadingAboutPhoto(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('files', f));
      fd.append('category', 'Academy');
      const res = await adminApi.uploadMedia(fd);
      const nextIds = [...aboutImageIds, ...res.items.map((item) => item.id)];
      await saveAboutImageIds(
        nextIds,
        `Added ${res.items.length} photo(s) to the About page.`,
      );
      await loadData();
    } finally {
      setUploadingAboutPhoto(false);
    }
  };

  const handleAddExistingAboutPhoto = async () => {
    if (!selectedAboutMediaId || aboutImageIds.includes(selectedAboutMediaId)) return;
    await saveAboutImageIds(
      [...aboutImageIds, selectedAboutMediaId],
      'Added selected photo to the About page.',
    );
    setSelectedAboutMediaId('');
  };

  const handleRemoveAboutPhoto = async (id: string) => {
    await saveAboutImageIds(
      aboutImageIds.filter((existingId) => existingId !== id),
      'Removed photo from About page.',
    );
  };

  const handleSaveYouTubeVideos = async (e: React.FormEvent) => {
    e.preventDefault();
    setYoutubeErr(null);

    const url1 = youtubeUrl1.trim();
    const url2 = youtubeUrl2.trim();
    if (url1 && !buildYouTubeEmbedUrl(url1)) {
      setYoutubeErr('First video URL must be a valid YouTube watch or youtu.be link.');
      return;
    }
    if (url2 && !buildYouTubeEmbedUrl(url2)) {
      setYoutubeErr('Second video URL must be a valid YouTube watch or youtu.be link.');
      return;
    }

    setSavingYoutube(true);
    try {
      await adminApi.updateSettings({
        homepage_youtube_url_1: url1,
        homepage_youtube_url_2: url2,
      });
      await onContentChanged();
      setMsg('Homepage YouTube videos updated.');
    } catch (error) {
      setYoutubeErr(error instanceof Error ? error.message : 'Unable to save YouTube videos.');
    } finally {
      setSavingYoutube(false);
    }
  };

  return (
    <div className="space-y-10">
      {msg && (
        <div className="rounded-xl border border-[#00843D] bg-[#00843D]/15 p-3.5 text-sm font-medium text-[#075B32]">
          {msg}
        </div>
      )}

      {/* Official Academy Logo Management */}
      <div className="space-y-4 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
              Official Academy Logo
            </h2>
            <p className="mt-1 text-xs text-[#1E3A2A]/80">
              Upload the exact Agilam Yoga Centre logo file (PNG, WebP, or JPEG). Preserves original
              aspect ratio across desktop &amp; mobile navigation, footer, admin, and favicon.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer inline-flex min-h-10 items-center gap-2 rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]">
              <Upload className="h-4 w-4" />
              <span>{uploadingLogo ? 'Uploading...' : academyLogo ? 'Replace Logo' : 'Upload Logo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUploadLogo(file);
                  e.target.value = '';
                }}
              />
            </label>
            {academyLogo && (
              <button
                type="button"
                onClick={() => void handleResetLogo()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-red-600/50 px-4 py-2 text-xs font-semibold text-red-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear Logo</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-[#FFD34E] bg-[#075B32] p-4">
          {academyLogo ? (
            <img
              src={resolveMediaAssetUrl(academyLogo)}
              alt="Official Agilam Yoga Centre Logo"
              className="h-14 w-auto max-w-[240px] object-contain"
            />
          ) : (
            <p className="text-xs text-[#FFD34E]">
              No official logo file uploaded yet (currently showing emblem + AGILAM YOGA CENTRE
              text fallback, or drop-in <code>public/agilam-logo.png</code> if placed in project
              assets).
            </p>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSaveSettings}
        className="space-y-6 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm"
      >
        <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
          Homepage, About &amp; Contact Content
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Hero Headline</label>
            <input
              type="text"
              value={settings.hero_headline || ''}
              onChange={(e) => updateField('hero_headline', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Hero Banner Image</label>
            <select
              value={settings.hero_image_id || ''}
              onChange={(e) => updateField('hero_image_id', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            >
              <option value="">Select image</option>
              {media.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.category})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#075B32]">Hero Subheadline</label>
            <textarea
              rows={2}
              value={settings.hero_subheadline || ''}
              onChange={(e) => updateField('hero_subheadline', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#075B32]">
              Introduction Heading
            </label>
            <input
              type="text"
              value={settings.intro_heading || ''}
              onChange={(e) => updateField('intro_heading', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">
              Introduction Photograph
            </label>
            <select
              value={settings.intro_image_id || ''}
              onChange={(e) => updateField('intro_image_id', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            >
              <option value="">Select image</option>
              {media.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.category})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#075B32]">
              Introduction Description
            </label>
            <textarea
              rows={2}
              value={settings.intro_description || ''}
              onChange={(e) => updateField('intro_description', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#075B32]">CTA Heading</label>
            <input
              type="text"
              value={settings.cta_heading || ''}
              onChange={(e) => updateField('cta_heading', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">CTA Button Text</label>
            <input
              type="text"
              value={settings.cta_primary_text || ''}
              onChange={(e) => updateField('cta_primary_text', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>

          {/* About Page Editable Fields */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#075B32]">About — Our Story</label>
            <textarea
              rows={3}
              value={settings.about_story || ''}
              onChange={(e) => updateField('about_story', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">About — Vision</label>
            <textarea
              rows={2}
              value={settings.about_vision || ''}
              onChange={(e) => updateField('about_vision', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">About — Mission</label>
            <textarea
              rows={2}
              value={settings.about_mission || ''}
              onChange={(e) => updateField('about_mission', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>

          {/* About Page Photographs */}
          <div className="sm:col-span-2 space-y-3 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#075B32]">
                  About Page Photographs ({aboutPhotos.length})
                </h3>
                <p className="mt-0.5 text-[11px] text-[#1E3A2A]/80">
                  Displayed under &ldquo;Our Approach to Yoga and Traditional Arts&rdquo; on the About page.
                </p>
              </div>
              <label className="cursor-pointer inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingAboutPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) void handleUploadAboutPhoto(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            {aboutPhotos.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {aboutPhotos.map((photo) => (
                  <div
                    key={photo.id}
                    className="overflow-hidden rounded-2xl border border-[#FFD34E] bg-[#FFFFFF]"
                  >
                    <img
                      src={resolveMediaAssetUrl(photo)}
                      alt={photo.alt_text || photo.title}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="truncate text-[11px] font-medium text-[#1E3A2A]">
                        {photo.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveAboutPhoto(photo.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-600/40 px-2 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-50"
                        title="Remove from About page"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {availableGalleryForAbout.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <select
                  value={selectedAboutMediaId}
                  onChange={(e) => setSelectedAboutMediaId(e.target.value)}
                  className="min-h-9 flex-1 rounded-xl border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs"
                >
                  <option value="">Or pick an uploaded photo to add...</option>
                  {availableGalleryForAbout.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.category})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedAboutMediaId}
                  onClick={() => void handleAddExistingAboutPhoto()}
                  className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#00843D] hover:bg-[#00843D] hover:text-[#FFFFFF] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add to About</span>
                </button>
              </div>
            )}
          </div>

          {/* Contact Details */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#075B32]">Academy Address</label>
            <textarea
              rows={2}
              value={settings.contact_address || ''}
              onChange={(e) => updateField('contact_address', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Phone Number</label>
            <input
              type="text"
              value={settings.contact_phone || ''}
              onChange={(e) => updateField('contact_phone', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">
              Official WhatsApp Number (Primary Click-to-WhatsApp Enquiries)
            </label>
            <input
              type="text"
              value={settings.contact_whatsapp || ''}
              onChange={(e) => updateField('contact_whatsapp', e.target.value)}
              placeholder="91XXXXXXXXXX or 10-digit mobile"
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
            {settings.contact_whatsapp && (
              <p className="mt-1 text-[11px] text-[#00843D]">
                Click-to-chat preview:{' '}
                <span className="font-mono">
                  {buildPublicWhatsAppLink(
                    settings.contact_whatsapp,
                    'Hello Agilam Yoga Centre!',
                  )}
                </span>
              </p>
            )}
          </div>
          <div className="sm:col-span-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4 text-xs text-[#1E3A2A]">
            <p className="font-semibold text-[#075B32]">
              WhatsApp Integration — Primary &amp; Optional Settings
            </p>
            <p className="mt-1 leading-relaxed">
              <strong>Primary Integration:</strong> Click-to-WhatsApp is active across the floating
              WhatsApp button, footer, contact page, and booking confirmation using the academy&apos;s
              official WhatsApp number above with a prefilled enquiry message. No API keys are
              required.
            </p>
            <p className="mt-1.5 leading-relaxed text-[#1E3A2A]/85">
              <strong>Optional Advanced Integration (WhatsApp Cloud API):</strong>{' '}
              {whatsappCloudConfigured
                ? 'Active on server — automated WhatsApp messages are enabled in addition to Click-to-WhatsApp.'
                : 'Optional add-on currently inactive. Leave unconfigured to continue using Click-to-WhatsApp seamlessly, or set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID on the server if you ever wish to enable automated template messaging.'}
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Instagram URL</label>
            <input
              type="text"
              value={settings.contact_instagram || ''}
              onChange={(e) => updateField('contact_instagram', e.target.value)}
              placeholder="https://instagram.com/..."
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">
              Google Maps Directions URL
            </label>
            <input
              type="text"
              value={settings.google_maps_directions_url || ''}
              onChange={(e) => updateField('google_maps_directions_url', e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-7 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32] disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          <span>{saving ? 'Saving...' : 'Save Website Content'}</span>
        </button>
      </form>

      {/* Homepage YouTube Videos */}
      <form
        onSubmit={handleSaveYouTubeVideos}
        className="space-y-5 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm"
      >
        <div className="flex items-center gap-2.5">
          <Youtube className="h-5 w-5 text-[#00843D]" />
          <div>
            <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
              Homepage YouTube Videos
            </h2>
            <p className="text-xs text-[#1E3A2A]/80">
              Add up to two YouTube watch or youtu.be links to display in the &ldquo;Watch Our
              Activities&rdquo; section on the homepage.
            </p>
          </div>
        </div>

        {youtubeErr && (
          <div className="rounded-xl border border-red-600/35 bg-red-50 p-3 text-xs text-red-900">
            {youtubeErr}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[
            {
              label: 'YouTube Video 1 URL',
              value: youtubeUrl1,
              setter: setYoutubeUrl1,
              id: 'yt-url-1',
            },
            {
              label: 'YouTube Video 2 URL',
              value: youtubeUrl2,
              setter: setYoutubeUrl2,
              id: 'yt-url-2',
            },
          ].map((slot, idx) => {
            const previewEmbed = buildYouTubeEmbedUrl(slot.value);
            const hasInvalidInput = slot.value.trim().length > 0 && !previewEmbed;
            return (
              <div
                key={slot.id}
                className="space-y-3 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={slot.id} className="text-xs font-semibold text-[#075B32]">
                    {slot.label}
                  </label>
                  {slot.value.trim() && (
                    <button
                      type="button"
                      onClick={() => slot.setter('')}
                      className="inline-flex items-center gap-1 rounded-full border border-red-600/40 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <input
                  id={slot.id}
                  type="url"
                  value={slot.value}
                  onChange={(e) => {
                    slot.setter(e.target.value);
                    setYoutubeErr(null);
                  }}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFFFFF] px-3 text-xs text-[#1E3A2A]"
                />

                {hasInvalidInput && (
                  <p className="text-[11px] font-medium text-red-700">
                    Enter a valid YouTube link (youtube.com/watch?v=... or youtu.be/...).
                  </p>
                )}

                {previewEmbed ? (
                  <div className="aspect-video w-full overflow-hidden rounded-xl border border-[#FFD34E] bg-[#FFFFFF]">
                    <iframe
                      src={previewEmbed}
                      title={`YouTube Video ${idx + 1} Preview`}
                      loading="lazy"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-[#00843D]/35 bg-[#FFFFFF]/65 px-4 text-center text-xs text-[#1E3A2A]/70">
                    No video configured for Slot {idx + 1}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={savingYoutube}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#00843D] px-6 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32] disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          <span>{savingYoutube ? 'Saving...' : 'Save YouTube Videos'}</span>
        </button>
      </form>

      {/* Contact Enquiries */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Mail className="h-5 w-5 text-[#00843D]" />
          <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
            Contact Enquiries ({enquiries.length})
          </h2>
        </div>

        {enquiries.length === 0 ? (
          <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 text-sm text-[#1E3A2A]/80">
            No enquiries received yet.
          </div>
        ) : (
          <div className="space-y-3">
            {enquiries.map((enq) => (
              <div
                key={enq.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#FFD34E] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#075B32]">{enq.full_name}</span>
                    <span className="text-xs text-[#00843D]">{enq.mobile_number}</span>
                    <span className="rounded-full bg-[#FFD34E] px-2.5 py-0.5 text-[11px] font-semibold text-[#075B32]">
                      {enq.status}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#00843D]">{enq.subject}</p>
                  <p className="text-xs text-[#1E3A2A]/90">{enq.message}</p>
                </div>

                <div className="flex shrink-0 gap-2">
                  {(['New', 'Reviewed', 'Replied'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleEnquiryStatus(enq.id, st)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                        enq.status === st
                          ? 'bg-[#00843D] text-[#FFFFFF]'
                          : 'border border-[#00843D]/40 text-[#1E3A2A]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

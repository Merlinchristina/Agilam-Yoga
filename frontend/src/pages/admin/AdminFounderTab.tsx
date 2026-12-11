import { useEffect, useRef, useState } from 'react';
import { Award, Check, Expand, ImagePlus, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../lib/api';
import { useAdminPopup } from '../../context/AdminPopupContext';
import type { AchievementItem, ExperienceItem, FounderProfile, MediaAsset } from '../../types';
import { ImageLightbox } from '../../components/ImageLightbox';

export function AdminFounderTab({ onContentChanged }: { onContentChanged: () => Promise<void> }) {
  const { confirm } = useAdminPopup();
  const [founder, setFounder] = useState<FounderProfile | null>(null);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);

  // Founder draft fields
  const [fullName, setFullName] = useState('');
  const [credentials, setCredentials] = useState('');
  const [shortBio, setShortBio] = useState('');
  const [fullBio, setFullBio] = useState('');
  const [photoId, setPhotoId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [experienceItems, setExperienceItems] = useState<ExperienceItem[]>([]);

  // Founder photo direct upload state
  const [pendingPhoto, setPendingPhoto] = useState<{ file: File; previewUrl: string } | null>(null);
  const pendingPhotoRef = useRef<{ file: File; previewUrl: string } | null>(null);
  pendingPhotoRef.current = pendingPhoto;
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [isDropActive, setIsDropActive] = useState(false);
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Achievement draft
  const [editingAch, setEditingAch] = useState<AchievementItem | null>(null);
  const [creatingAch, setCreatingAch] = useState(false);
  const [achYear, setAchYear] = useState(2026);
  const [achTitle, setAchTitle] = useState('');
  const [achDesc, setAchDesc] = useState('');
  const [achCategory, setAchCategory] = useState('Recognition');
  const [achLocation, setAchLocation] = useState('');
  const [achCertId, setAchCertId] = useState('');

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadAll = async () => {
    const [fRes, aRes, mRes] = await Promise.all([
      adminApi.getFounder(),
      adminApi.getAchievements(),
      adminApi.getMedia(),
    ]);
    const f = fRes.founder;
    setFounder(f);
    setAchievements(aRes.items);
    setMedia(mRes.items);

    if (f) {
      setFullName(f.full_name);
      setCredentials(f.credentials);
      setShortBio(f.short_bio);
      setFullBio(f.full_bio);
      setPhotoId(f.photo_id || '');
      setPhone(f.phone || '');
      setEmail(f.email || '');
      setInstagramUrl(f.instagram_url || '');
      setWhatsappNumber(f.whatsapp_number || '');
      setExperienceItems(f.experience_items || []);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    return () => {
      if (pendingPhotoRef.current) {
        URL.revokeObjectURL(pendingPhotoRef.current.previewUrl);
      }
    };
  }, []);

  const flash = (message: string) => {
    setMsg(message);
    setErr(null);
    window.setTimeout(() => setMsg(null), 4000);
  };

  const clearPendingPhoto = () => {
    if (pendingPhoto) {
      URL.revokeObjectURL(pendingPhoto.previewUrl);
    }
    setPendingPhoto(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const selectFounderPhotoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErr('Please select a valid image file (JPG, JPEG, PNG, WebP, or AVIF).');
      return;
    }
    setErr(null);
    if (pendingPhoto) {
      URL.revokeObjectURL(pendingPhoto.previewUrl);
    }
    setPendingPhoto({ file, previewUrl: URL.createObjectURL(file) });
  };

  const handleUploadPendingPhoto = async () => {
    if (!pendingPhoto) return;
    setUploadingPhoto(true);
    setErr(null);
    try {
      const res = await adminApi.uploadFounderPhoto(pendingPhoto.file);
      setFounder(res.founder);
      setPhotoId(res.founder.photo_id || '');
      clearPendingPhoto();
      await onContentChanged();
      flash('Founder photo uploaded and published.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to upload founder photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveFounderPhoto = async () => {
    if (!founder?.photo && !photoId) return;
    const confirmed = await confirm({
      title: 'Remove Founder Photo',
      message: 'Remove the current founder photo?',
      confirmLabel: 'Remove',
    });
    if (!confirmed) return;
    setUploadingPhoto(true);
    setErr(null);
    try {
      const res = await adminApi.removeFounderPhoto();
      setFounder(res.founder);
      setPhotoId('');
      clearPendingPhoto();
      await onContentChanged();
      flash('Founder photo removed.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to remove founder photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveFounder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      let nextPhotoId = photoId || null;
      if (pendingPhoto) {
        setUploadingPhoto(true);
        const uploaded = await adminApi.uploadFounderPhoto(pendingPhoto.file);
        nextPhotoId = uploaded.founder.photo_id;
        clearPendingPhoto();
      }
      await adminApi.updateFounder({
        full_name: fullName.trim(),
        credentials: credentials.trim(),
        short_bio: shortBio.trim(),
        full_bio: fullBio.trim(),
        photo_id: nextPhotoId,
        phone: phone.trim(),
        email: email.trim(),
        instagram_url: instagramUrl.trim(),
        whatsapp_number: whatsappNumber.trim(),
        experience_items: experienceItems,
      });
      await loadAll();
      await onContentChanged();
      flash('Founder profile updated.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save founder profile.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const openAchForm = (a: AchievementItem | null) => {
    setEditingAch(a);
    setCreatingAch(!a);
    setAchYear(a?.year || 2026);
    setAchTitle(a?.title || '');
    setAchDesc(a?.description || '');
    setAchCategory(a?.category || 'Recognition');
    setAchLocation(a?.location || '');
    setAchCertId(a?.certificate_image_id || '');
  };

  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const payload = {
      year: Number(achYear),
      title: achTitle.trim(),
      description: achDesc.trim(),
      category: achCategory.trim(),
      location: achLocation.trim(),
      certificate_image_id: achCertId || null,
    };

    try {
      if (editingAch) {
        await adminApi.updateAchievement(editingAch.id, payload);
        setMsg(`Updated achievement (${payload.year}).`);
      } else {
        await adminApi.createAchievement(payload);
        setMsg(`Added achievement (${payload.year}).`);
      }
      setEditingAch(null);
      setCreatingAch(false);
      await loadAll();
      await onContentChanged();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save achievement.');
    }
  };

  const handleDeleteAchievement = async (a: AchievementItem) => {
    const confirmed = await confirm({
      title: 'Delete Achievement',
      message: `Delete achievement "${a.title}"?`,
      confirmLabel: 'Delete',
    });
    if (!confirmed) return;
    await adminApi.deleteAchievement(a.id);
    await loadAll();
    await onContentChanged();
    setMsg('Achievement removed.');
  };

  if (!founder) return <p className="text-sm text-[#1E3A2A]">Loading founder data...</p>;

  return (
    <div className="space-y-10">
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

      {/* Founder Profile Form */}
      <form
        onSubmit={handleSaveFounder}
        className="space-y-5 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm"
      >
        <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
          Founder Profile
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Credentials</label>
            <input
              type="text"
              value={credentials}
              onChange={(e) => setCredentials(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <span className="block text-xs font-semibold text-[#075B32]">
              Founder Profile Photograph
            </span>

            <div className="mt-2 grid grid-cols-1 gap-4 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5]/70 p-4 sm:grid-cols-12 sm:items-center">
              {/* Portrait Preview */}
              <div className="sm:col-span-4">
                <div className="relative mx-auto aspect-[3/4] w-40 overflow-hidden rounded-2xl border-2 border-[#FFD34E] bg-[#FFFFFF] shadow-sm sm:w-full sm:max-w-[190px]">
                  {pendingPhoto ? (
                    <>
                      <img
                        src={pendingPhoto.previewUrl}
                        alt="Selected founder portrait preview"
                        className="h-full w-full object-cover object-top"
                      />
                      <span className="absolute left-2 top-2 rounded-full bg-[#FFD34E] px-2.5 py-0.5 text-[10px] font-semibold text-[#075B32]">
                        Preview
                      </span>
                    </>
                  ) : founder.photo ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPhotoPreviewOpen(true)}
                        aria-label="Enlarge founder photo preview"
                        className="group relative block h-full w-full cursor-zoom-in focus:outline-none"
                      >
                        <img
                          src={`${resolveMediaUrl(founder.photo.url)}?v=${encodeURIComponent(founder.photo.updated_at)}`}
                          alt={founder.full_name}
                          className="h-full w-full object-cover object-top"
                        />
                        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#075B32]/80 text-[#FFF8E5] opacity-90 transition-opacity group-hover:bg-[#00843D] sm:opacity-0 sm:group-hover:opacity-100">
                          <Expand className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    </>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center p-4 text-center text-xs text-[#1E3A2A]/70">
                      <ImagePlus className="mb-1.5 h-6 w-6 text-[#00843D]/70" />
                      <span>No founder photo uploaded</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Upload / Replace / Remove Controls */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDropActive(true);
                }}
                onDragLeave={() => setIsDropActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDropActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) selectFounderPhotoFile(file);
                }}
                className={`space-y-3 rounded-2xl border-2 border-dashed p-5 transition-colors sm:col-span-8 ${
                  isDropActive
                    ? 'border-[#00843D] bg-[#00843D]/10'
                    : 'border-[#FFD34E] bg-[#FFFFFF]'
                }`}
              >
                <p className="text-xs leading-relaxed text-[#1E3A2A]/85">
                  Drag and drop a portrait here, or select an image from your device (JPG, JPEG,
                  PNG, WebP, or AVIF). Displayed on the public Founder page and Homepage preview.
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#00843D] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#00843D] transition-colors hover:bg-[#FFD34E]/35">
                    {founder.photo || pendingPhoto ? (
                      <RefreshCw className="h-3.5 w-3.5" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {founder.photo ? 'Replace Photo' : pendingPhoto ? 'Choose Another' : 'Choose Photo'}
                    </span>
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) selectFounderPhotoFile(file);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {pendingPhoto && (
                    <>
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => void handleUploadPendingPhoto()}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32] disabled:opacity-60"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={clearPendingPhoto}
                        className="inline-flex min-h-10 items-center gap-1 rounded-full border border-[#00843D]/35 px-4 py-2 text-xs font-semibold text-[#1E3A2A]"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    </>
                  )}

                  {!pendingPhoto && founder.photo && (
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => void handleRemoveFounderPhoto()}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-red-600/40 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove Photo</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#075B32]">
              Short Homepage Biography
            </label>
            <textarea
              rows={2}
              value={shortBio}
              onChange={(e) => setShortBio(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#075B32]">
              Full Founder Biography
            </label>
            <textarea
              rows={4}
              value={fullBio}
              onChange={(e) => setFullBio(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Phone Placeholder / Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">WhatsApp Number</label>
            <input
              type="text"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+91..."
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Email ID</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="founder@agilamyoga.in"
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#075B32]">Instagram URL</label>
            <input
              type="text"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="https://instagram.com/..."
              className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
            />
          </div>
        </div>

        {/* Experience Items */}
        <div className="space-y-3 border-t border-[#FFD34E] pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#075B32]">
            Experience Highlights
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {experienceItems.map((item, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-3.5"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={item.discipline}
                    onChange={(e) => {
                      const next = [...experienceItems];
                      next[idx] = { ...item, discipline: e.target.value };
                      setExperienceItems(next);
                    }}
                    className="flex-1 rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-2.5 py-1 text-xs font-semibold"
                  />
                  <input
                    type="number"
                    value={item.numeric_years}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      const next = [...experienceItems];
                      next[idx] = { ...item, numeric_years: val, years_label: `${val}+ Years` };
                      setExperienceItems(next);
                    }}
                    className="w-16 rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-2 py-1 text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={item.detail}
                  onChange={(e) => {
                    const next = [...experienceItems];
                    next[idx] = { ...item, detail: e.target.value };
                    setExperienceItems(next);
                  }}
                  className="w-full rounded-lg border border-[#00843D]/40 bg-[#FFFFFF] px-2.5 py-1 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-7 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
        >
          <Check className="h-4 w-4" />
          <span>Save Founder Profile</span>
        </button>
      </form>

      {/* Achievements Manager */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
            Achievements &amp; Certificates ({achievements.length})
          </h2>
          <button
            type="button"
            onClick={() => openAchForm(null)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Achievement</span>
          </button>
        </div>

        {(creatingAch || editingAch) && (
          <form
            onSubmit={handleSaveAchievement}
            className="space-y-4 rounded-3xl border border-[#00843D]/45 bg-[#FFFFFF] p-6 shadow-sm"
          >
            <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
              {editingAch ? 'Edit Achievement' : 'New Achievement'}
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#075B32]">Year</label>
                <input
                  type="number"
                  required
                  value={achYear}
                  onChange={(e) => setAchYear(Number(e.target.value))}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#075B32]">Category</label>
                <input
                  type="text"
                  value={achCategory}
                  onChange={(e) => setAchCategory(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#075B32]">Location</label>
                <input
                  type="text"
                  value={achLocation}
                  onChange={(e) => setAchLocation(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#075B32]">Title</label>
                <input
                  type="text"
                  required
                  value={achTitle}
                  onChange={(e) => setAchTitle(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#075B32]">
                  Certificate Image (Optional)
                </label>
                <select
                  value={achCertId}
                  onChange={(e) => setAchCertId(e.target.value)}
                  className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
                >
                  <option value="">None</option>
                  {media.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.category})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[#075B32]">Description</label>
                <textarea
                  rows={2}
                  required
                  value={achDesc}
                  onChange={(e) => setAchDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
              >
                Save Achievement
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingAch(null);
                  setCreatingAch(false);
                }}
                className="rounded-full border border-[#00843D]/40 px-5 py-2 text-xs text-[#1E3A2A]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="space-y-3">
          {achievements.map((a) => (
            <div
              key={a.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FFD34E] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#00843D] px-2.5 py-0.5 text-[11px] font-semibold text-[#FFFFFF]">
                    {a.year}
                  </span>
                  <Award className="h-3.5 w-3.5 text-[#075B32]" />
                  <h4 className="font-serif-display text-lg font-semibold text-[#075B32]">
                    {a.title}
                  </h4>
                </div>
                <p className="text-xs text-[#1E3A2A]/85">{a.description}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAchForm(a)}
                  className="rounded-full border border-[#00843D] px-3.5 py-1 text-xs font-semibold text-[#00843D]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteAchievement(a)}
                  className="rounded-lg p-1.5 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ImageLightbox
        items={
          founder.photo
            ? [
                {
                  id: founder.photo.id,
                  url: `${founder.photo.url}?v=${encodeURIComponent(founder.photo.updated_at)}`,
                },
              ]
            : []
        }
        activeIndex={photoPreviewOpen && founder.photo ? 0 : null}
        onClose={() => setPhotoPreviewOpen(false)}
        onNavigate={() => undefined}
      />
    </div>
  );
}

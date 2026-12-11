import { useEffect, useState } from 'react';
import { Check, ImagePlus, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../lib/api';
import { useAdminPopup } from '../../context/AdminPopupContext';
import type { MediaAsset, ProgramItem } from '../../types';

export function AdminProgramsTab({ onContentChanged }: { onContentChanged: () => Promise<void> }) {
  const { confirm } = useAdminPopup();
  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [editing, setEditing] = useState<ProgramItem | null>(null);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [fullDesc, setFullDesc] = useState('');
  const [audience, setAudience] = useState('');
  const [schedule, setSchedule] = useState('');
  const [mainImageId, setMainImageId] = useState('');
  const [uploadedMainImage, setUploadedMainImage] = useState<MediaAsset | null>(null);
  const [uploadingMainImage, setUploadingMainImage] = useState(false);
  const [isDropActive, setIsDropActive] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadData = async () => {
    const [pRes, mRes] = await Promise.all([adminApi.getPrograms(), adminApi.getMedia()]);
    setPrograms(pRes.items.filter((p) => p.program_type !== 'seasonal'));
    setMedia(mRes.items);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const populateForm = (p: ProgramItem | null) => {
    setEditing(p);
    setCreating(!p);
    setName(p?.name || '');
    setShortDesc(p?.short_description || '');
    setFullDesc(p?.full_description || '');
    setAudience(p?.suitable_audience || '');
    setSchedule(p?.schedule || '');
    setMainImageId(p?.main_image_id || '');
    setUploadedMainImage(p?.main_image || null);
    setIsPublished(p ? p.is_published : true);
    setErr(null);
  };

  const selectedMainImage =
    (uploadedMainImage && uploadedMainImage.id === mainImageId ? uploadedMainImage : null) ||
    (editing?.main_image && editing.main_image.id === mainImageId ? editing.main_image : null) ||
    media.find((m) => m.id === mainImageId) ||
    null;

  const handleUploadMainImage = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErr('Please select a valid image file (JPG, JPEG, PNG, WebP, or AVIF).');
      return;
    }
    setUploadingMainImage(true);
    setErr(null);
    try {
      const res = await adminApi.uploadProgramMedia(
        file,
        `Program - ${name.trim() || file.name}`,
      );
      setUploadedMainImage(res.item);
      setMainImageId(res.item.id);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to upload main photograph.');
    } finally {
      setUploadingMainImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const payload = {
      name: name.trim(),
      short_description: shortDesc.trim(),
      full_description: fullDesc.trim(),
      learning_objectives: [],
      suitable_audience: audience.trim() || null,
      schedule: schedule.trim() || null,
      main_image_id: mainImageId || null,
      is_published: isPublished,
    };

    try {
      if (editing) {
        await adminApi.updateProgram(editing.id, payload);
        setMsg(`Updated program "${payload.name}".`);
      } else {
        await adminApi.createProgram(payload);
        setMsg(`Created program "${payload.name}".`);
      }
      setEditing(null);
      setCreating(false);
      await loadData();
      await onContentChanged();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save program.');
    }
  };

  const handleDelete = async (p: ProgramItem) => {
    const confirmed = await confirm({
      title: 'Delete Program',
      message: `Delete program "${p.name}"?`,
      confirmLabel: 'Delete',
    });
    if (!confirmed) return;
    await adminApi.deleteProgram(p.id);
    await loadData();
    await onContentChanged();
    setMsg(`Deleted "${p.name}".`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
          Programs ({programs.length})
        </h2>
        <button
          type="button"
          onClick={() => populateForm(null)}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#00843D] px-5 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
        >
          <Plus className="h-4 w-4" />
          <span>Add Program</span>
        </button>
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

      {(creating || editing) && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-[#00843D]/45 bg-[#FFFFFF] p-6 shadow-sm"
        >
          <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">
            {editing ? `Edit: ${editing.name}` : 'Create New Program'}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#075B32]">Program Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#075B32]">Main Photograph</label>
              <div className="mt-1.5 grid grid-cols-1 gap-4 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5]/70 p-4 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-4">
                  <div className="relative mx-auto aspect-[16/10] w-full max-w-[240px] overflow-hidden rounded-xl border border-[#FFD34E] bg-[#FFFFFF]">
                    {selectedMainImage ? (
                      <img
                        src={resolveMediaUrl(selectedMainImage.url)}
                        alt={selectedMainImage.title || name || 'Program photograph'}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center p-3 text-center text-xs text-[#1E3A2A]/70">
                        <ImagePlus className="mb-1 h-5 w-5 text-[#00843D]/70" />
                        <span>No photograph selected</span>
                      </div>
                    )}
                  </div>
                </div>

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
                    if (file) void handleUploadMainImage(file);
                  }}
                  className={`space-y-3 rounded-xl border-2 border-dashed p-4 transition-colors sm:col-span-8 ${
                    isDropActive
                      ? 'border-[#00843D] bg-[#00843D]/10'
                      : 'border-[#FFD34E] bg-[#FFFFFF]'
                  }`}
                >
                  <p className="text-xs leading-relaxed text-[#1E3A2A]/85">
                    Upload a photograph from your computer or mobile device (JPG, PNG, WebP, or AVIF),
                    or drag and drop it here.
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32]">
                      {selectedMainImage ? (
                        <RefreshCw className="h-3.5 w-3.5" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {uploadingMainImage
                          ? 'Uploading...'
                          : selectedMainImage
                            ? 'Replace Photo'
                            : 'Upload from Device'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        disabled={uploadingMainImage}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadMainImage(file);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    {mainImageId && (
                      <button
                        type="button"
                        onClick={() => {
                          setMainImageId('');
                          setUploadedMainImage(null);
                        }}
                        className="inline-flex min-h-9 items-center gap-1 rounded-full border border-red-600/35 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[#1E3A2A]/75">
                      Or select from existing media library
                    </label>
                    <select
                      value={mainImageId}
                      onChange={(e) => {
                        setMainImageId(e.target.value);
                        setUploadedMainImage(null);
                      }}
                      className="mt-1 min-h-9 w-full rounded-xl border border-[#00843D]/35 bg-[#FFF8E5] px-3 text-xs"
                    >
                      <option value="">No image selected</option>
                      {selectedMainImage && !media.some((m) => m.id === selectedMainImage.id) && (
                        <option value={selectedMainImage.id}>
                          {selectedMainImage.title} (Uploaded)
                        </option>
                      )}
                      {media.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title} ({m.category})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#075B32]">
                Short Card Description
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
                Full Program Description
              </label>
              <textarea
                rows={4}
                required
                value={fullDesc}
                onChange={(e) => setFullDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#075B32]">
                Suitable Audience (leave blank until confirmed)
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
                Schedule / Timings (leave blank until supplied)
              </label>
              <input
                type="text"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="mt-1 min-h-10 w-full rounded-xl border border-[#00843D]/40 bg-[#FFF8E5] px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2 flex items-center pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#075B32]">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                />
                <span>Published on Public Website</span>
              </label>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#00843D] px-6 py-2.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
            >
              <Check className="h-4 w-4" />
              <span>Save Program</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setCreating(false);
              }}
              className="rounded-full border border-[#00843D]/40 px-6 py-2.5 text-xs font-semibold text-[#1E3A2A]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {programs.map((p) => (
          <div
            key={p.id}
            className="flex flex-col justify-between rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5 shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif-display text-xl font-semibold text-[#075B32]">{p.name}</h3>
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                    p.is_published
                      ? 'bg-[#00843D]/15 text-[#00843D]'
                      : p.id === 'prog-childrens-fine-arts'
                        ? 'bg-red-50 text-red-800'
                        : 'bg-[#FFD34E] text-[#075B32]'
                  }`}
                >
                  {p.is_published
                    ? 'Published'
                    : p.id === 'prog-childrens-fine-arts'
                      ? 'Retired (Historical)'
                      : 'Draft'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#1E3A2A]/85">
                {p.short_description}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#FFD34E]/70 pt-3">
              <button
                type="button"
                onClick={() => populateForm(p)}
                className="rounded-full bg-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32]"
              >
                Edit Details
              </button>
              <button
                type="button"
                onClick={() => handleDelete(p)}
                className="rounded-lg p-1.5 text-red-700 hover:bg-red-50"
                title="Delete program"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

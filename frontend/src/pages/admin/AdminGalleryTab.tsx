import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Expand,
  GripVertical,
  ImagePlus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../lib/api';
import { useAdminPopup } from '../../context/AdminPopupContext';
import type { MediaAsset } from '../../types';
import { ImageLightbox } from '../../components/ImageLightbox';

const NON_GALLERY_CATEGORIES = new Set([
  'Hero',
  'HeroSlider',
  'Brand',
  'SeasonalPrivate',
  'Founder',
  'Certificates',
  'Programs',
]);

interface PendingUpload {
  id: string;
  file: File;
  previewUrl: string;
}

export function AdminGalleryTab({ onContentChanged }: { onContentChanged: () => Promise<void> }) {
  const { confirm } = useAdminPopup();
  const [items, setItems] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pendingFiles, setPendingFiles] = useState<PendingUpload[]>([]);
  const pendingFilesRef = useRef<PendingUpload[]>([]);
  pendingFilesRef.current = pendingFiles;
  const [isDropActive, setIsDropActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const galleryItems = useMemo(
    () =>
      items.filter(
        (item) => !item.is_placeholder && !NON_GALLERY_CATEGORIES.has(item.category),
      ),
    [items],
  );

  const loadMedia = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getMedia();
      setItems(res.items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load gallery photos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMedia();
  }, []);

  useEffect(() => {
    return () => {
      pendingFilesRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, []);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setErrorMsg(null);
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const addSelectedFiles = (fileList: FileList | File[]) => {
    const valid = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (valid.length === 0) {
      setErrorMsg('Please select valid image files (JPEG, PNG, WebP, or AVIF).');
      return;
    }
    setErrorMsg(null);
    const additions: PendingUpload[] = valid.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPendingFiles((prev) => [...prev, ...additions]);
  };

  const removePendingFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const clearPendingFiles = () => {
    pendingFiles.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPendingFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUpload = async () => {
    if (pendingFiles.length === 0) {
      setErrorMsg('Please select one or more photos to upload.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    try {
      const batchSize = 30;
      let totalUploaded = 0;

      const chunks: PendingUpload[][] = [];
      for (let i = 0; i < pendingFiles.length; i += batchSize) {
        chunks.push(pendingFiles.slice(i, i + batchSize));
      }
      // Upload later chunks first so the first selected photos appear first
      for (let c = chunks.length - 1; c >= 0; c--) {
        const fd = new FormData();
        chunks[c].forEach((entry) => fd.append('files', entry.file));
        const res = await adminApi.uploadMedia(fd);
        totalUploaded += res.items.length;
      }

      clearPendingFiles();
      await loadMedia();
      await onContentChanged();
      flash(
        totalUploaded === 1
          ? 'Photo uploaded to "Our Activities & Achievements".'
          : `${totalUploaded} photos uploaded to "Our Activities & Achievements".`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = async (id: string, file: File) => {
    setErrorMsg(null);
    try {
      await adminApi.replaceMedia(id, file);
      await loadMedia();
      await onContentChanged();
      flash('Photo replaced.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not replace photo.');
    }
  };

  const saveOrder = async (nextGalleryOrder: MediaAsset[]) => {
    const otherItems = items.filter(
      (item) => item.is_placeholder || NON_GALLERY_CATEGORIES.has(item.category),
    );
    setItems([...nextGalleryOrder, ...otherItems]);
    try {
      await adminApi.reorderMedia(nextGalleryOrder.map((i) => i.id));
      await onContentChanged();
      flash('Photo order updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save photo order.');
      await loadMedia();
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= galleryItems.length) return;
    const copy = [...galleryItems];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    await saveOrder(copy);
  };

  const handleDropOnCard = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = galleryItems.findIndex((i) => i.id === draggedId);
    const toIdx = galleryItems.findIndex((i) => i.id === targetId);
    setDraggedId(null);
    setDragOverId(null);
    if (fromIdx === -1 || toIdx === -1) return;

    const copy = [...galleryItems];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    await saveOrder(copy);
  };

  const handleDelete = async (item: MediaAsset) => {
    const confirmed = await confirm({
      title: 'Delete Gallery Photo',
      message: 'Delete this photo permanently from the gallery?',
      confirmLabel: 'Delete',
    });
    if (!confirmed) return;
    try {
      await adminApi.deleteMedia(item.id);
      await loadMedia();
      await onContentChanged();
      flash('Photo deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete photo.');
    }
  };

  const lightboxItems = useMemo(
    () => galleryItems.map((item) => ({ id: item.id, url: item.url })),
    [galleryItems],
  );

  return (
    <div className="space-y-8">
      {statusMsg && (
        <div className="rounded-xl border border-[#00843D] bg-[#00843D]/15 px-4 py-3 text-sm font-medium text-[#075B32]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-600/35 bg-red-50 px-4 py-3 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {/* Simple Multi-Photo Upload Box */}
      <div className="space-y-5 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl font-semibold text-[#075B32]">
              Our Activities &amp; Achievements — Upload Photos
            </h2>
            <p className="mt-1 text-xs text-[#1E3A2A]/80">
              Select or drag one or multiple photos below. Uploaded photos appear automatically on
              the Homepage and Gallery page, newest first.
            </p>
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
            if (e.dataTransfer.files?.length) {
              addSelectedFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            isDropActive
              ? 'border-[#00843D] bg-[#00843D]/10'
              : 'border-[#FFD34E] bg-[#FFF8E5]/70 hover:border-[#00843D]/60'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00843D] text-[#FFD34E]">
            <ImagePlus className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-semibold text-[#075B32]">
            Drag &amp; drop photos here, or choose from your computer
          </p>
          <p className="mt-1 text-xs text-[#1E3A2A]/75">
            Supports single or multiple images (JPEG, PNG, WebP, AVIF up to 8MB each)
          </p>

          <label className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-[#00843D] px-6 py-2.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#075B32]">
            <Upload className="h-4 w-4" />
            <span>Select Photos</span>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  addSelectedFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>

        {/* Selected Files Preview Before Upload */}
        {pendingFiles.length > 0 && (
          <div className="space-y-4 rounded-2xl border border-[#FFD34E] bg-[#FFF8E5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#075B32]">
                Selected Photos Ready to Upload ({pendingFiles.length})
              </p>
              <button
                type="button"
                onClick={clearPendingFiles}
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Clear All
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {pendingFiles.map((entry) => (
                <div
                  key={entry.id}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-[#FFD34E] bg-[#FFFFFF]"
                >
                  <img
                    src={entry.previewUrl}
                    alt="Selected preview"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePendingFile(entry.id)}
                    aria-label="Remove selected photo"
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#075B32]/85 text-[#FFFFFF] hover:bg-red-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={uploading}
                onClick={() => void handleUpload()}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#00843D] px-7 py-2.5 text-xs font-semibold text-[#FFFFFF] shadow-sm transition-colors hover:bg-[#075B32] disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                <span>
                  {uploading
                    ? 'Uploading Photos...'
                    : `Upload ${pendingFiles.length} ${pendingFiles.length === 1 ? 'Photo' : 'Photos'}`}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Uploaded Photos Grid */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif-display text-2xl font-semibold text-[#075B32]">
            Uploaded Photos ({galleryItems.length})
          </h3>
          {galleryItems.length > 1 && (
            <p className="text-xs text-[#1E3A2A]/75">
              Drag photos or use arrows to reorder display sequence
            </p>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-[#1E3A2A]">Loading photos...</p>
        ) : galleryItems.length === 0 ? (
          <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-10 text-center text-sm text-[#1E3A2A]/80">
            No gallery photos uploaded yet. Select one or more photos above to publish to &ldquo;Our
            Activities &amp; Achievements&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {galleryItems.map((item, idx) => (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDraggedId(item.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedId && draggedId !== item.id) {
                    setDragOverId(item.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === item.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleDropOnCard(item.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`group flex flex-col overflow-hidden rounded-3xl border bg-[#FFFFFF] shadow-sm transition-all ${
                  dragOverId === item.id
                    ? 'border-[#00843D] ring-2 ring-[#00843D]'
                    : draggedId === item.id
                      ? 'border-[#FFD34E] opacity-60'
                      : 'border-[#FFD34E]'
                }`}
              >
                <div className="relative aspect-[4/3] bg-[#FFF8E5]">
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="block h-full w-full cursor-zoom-in text-left focus:outline-none"
                    aria-label={`Preview photo ${idx + 1}`}
                  >
                    <img
                      src={`${resolveMediaUrl(item.url)}?v=${encodeURIComponent(item.updated_at)}`}
                      alt="Agilam Yoga Centre uploaded gallery photo"
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-[#075B32]/85 px-2.5 py-1 text-[11px] font-semibold text-[#FFF8E5]">
                    <GripVertical className="h-3.5 w-3.5 text-[#FFD34E]" />
                    <span>#{idx + 1}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    aria-label={`Enlarge photo ${idx + 1}`}
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#075B32]/80 text-[#FFF8E5] opacity-90 transition-opacity hover:bg-[#00843D] sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Expand className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#FFD34E]/60 px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      className="rounded-lg border border-[#00843D]/40 p-1.5 text-[#075B32] hover:bg-[#FFF8E5] disabled:opacity-30"
                      title="Move earlier"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === galleryItems.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      className="rounded-lg border border-[#00843D]/40 p-1.5 text-[#075B32] hover:bg-[#FFF8E5] disabled:opacity-30"
                      title="Move later"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer rounded-full border border-[#00843D]/45 px-3 py-1 text-xs font-semibold text-[#075B32] transition-colors hover:bg-[#FFD34E]/40">
                      <span className="inline-flex items-center gap-1">
                        <RefreshCw className="h-3 w-3" />
                        <span>Replace</span>
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleReplace(item.id, file);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="inline-flex items-center gap-1 rounded-full border border-red-600/40 px-3 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50"
                      title="Delete photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ImageLightbox
        items={lightboxItems}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onNavigate={(idx) => setLightboxIdx(idx)}
      />
    </div>
  );
}

import type {
  AchievementItem,
  AdminUser,
  BookingRecord,
  BookingStatus,
  BootstrapData,
  EnquiryRecord,
  FounderProfile,
  HeroSlideItem,
  MediaAsset,
  MediaCategory,
  ProgramItem,
  SiteSettings,
  WhatsAppLogEntry,
} from '../types';
import staticBootstrapJson from '../data/staticBootstrap.json';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const IS_STANDALONE_STATIC = import.meta.env.PROD && !API_BASE;
const STATIC_BOOTSTRAP = staticBootstrapJson as unknown as BootstrapData;

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_BASE}${url}`;
}

/** Resolve a MediaAsset URL with a version query parameter so replacements bust HTTP caches. */
export function resolveMediaAssetUrl(
  asset: Pick<MediaAsset, 'url' | 'updated_at'> | null | undefined,
): string {
  if (!asset) return '';
  const base = resolveMediaUrl(asset.url);
  if (!base || !asset.updated_at) return base;
  const separator = base.includes('?') ? '&' : '?';
  return `${base}${separator}v=${encodeURIComponent(asset.updated_at)}`;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers: HeadersInit = isFormData
    ? init?.headers || {}
    : {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      };

  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...init,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path.startsWith('/api/admin') && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('agilam:admin-unauthorized'));
    }
    const errMessage =
      (data as { error?: string }).error || `Request failed with status ${response.status}`;
    throw new Error(errMessage);
  }
  return data as T;
}

export function normalizeWhatsAppDigits(phone: string | null | undefined): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildPublicWhatsAppLink(phone: string | null | undefined, message: string): string | null {
  const normalized = normalizeWhatsAppDigits(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function buildBookingWhatsAppMessage(details: {
  name: string;
  phone: string;
  program: string;
  preferredDate: string;
  preferredTime: string;
}): string {
  return [
    'Hello Agilam Yoga Centre!',
    '',
    'I would like to book a class.',
    '',
    `Name: ${details.name}`,
    `Phone: ${details.phone}`,
    `Program: ${details.program}`,
    `Preferred Date: ${details.preferredDate}`,
    `Preferred Time: ${details.preferredTime}`,
    '',
    'Please contact me regarding availability.',
    '',
    'Thank you!',
  ].join('\n');
}

// ==================== PUBLIC API ====================

export const publicApi = {
  getBootstrap: async (): Promise<BootstrapData> => {
    if (IS_STANDALONE_STATIC) {
      return STATIC_BOOTSTRAP;
    }
    return apiFetch<BootstrapData>('/api/public/bootstrap');
  },
  getGallery: async (category?: string, page?: number, limit?: number) => {
    if (IS_STANDALONE_STATIC) {
      const normalizedCategory = category && category !== 'all' ? category : undefined;
      const filtered = normalizedCategory
        ? STATIC_BOOTSTRAP.gallery.filter((item) => item.category === normalizedCategory)
        : STATIC_BOOTSTRAP.gallery;
      const total = filtered.length;
      const safePage = Math.max(1, page ?? 1);
      const safeLimit = Math.max(1, limit ?? (total || 12));
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));
      const start = (safePage - 1) * safeLimit;
      const items = filtered.slice(start, start + safeLimit);
      return {
        items,
        total,
        page: safePage,
        limit: safeLimit,
        totalPages,
        hasMore: safePage < totalPages,
      };
    }
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (page !== undefined) params.set('page', String(page));
    if (limit !== undefined) params.set('limit', String(limit));
    const qs = params.toString();
    return apiFetch<{
      items: MediaAsset[];
      total?: number;
      page?: number;
      limit?: number;
      totalPages?: number;
      hasMore?: boolean;
    }>(qs ? `/api/public/gallery?${qs}` : '/api/public/gallery');
  },
  createBooking: async (payload: {
    full_name: string;
    mobile_number: string;
    email?: string;
    program_id: string;
    preferred_date: string;
    preferred_time: string;
    message?: string;
    whatsapp_consent: boolean;
  }) => {
    if (IS_STANDALONE_STATIC) {
      const program = STATIC_BOOTSTRAP.programs.find((p) => p.id === payload.program_id);
      const programName = program?.name || 'Yoga & Holistic Training';
      const whatsappTarget =
        STATIC_BOOTSTRAP.settings?.contact_whatsapp ||
        STATIC_BOOTSTRAP.founder?.whatsapp_number ||
        STATIC_BOOTSTRAP.settings?.contact_phone ||
        '';
      const manualWhatsappUrl = buildPublicWhatsAppLink(
        whatsappTarget,
        buildBookingWhatsAppMessage({
          name: payload.full_name,
          phone: payload.mobile_number,
          program: programName,
          preferredDate: payload.preferred_date,
          preferredTime: payload.preferred_time,
        }),
      );
      return {
        booking: {
          id: `static-${Date.now()}`,
          booking_ref: `AYC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          full_name: payload.full_name,
          mobile_number: payload.mobile_number,
          program_name: programName,
          preferred_date: payload.preferred_date,
          preferred_time: payload.preferred_time,
          status: 'pending',
          whatsapp_consent: payload.whatsapp_consent,
        },
        acknowledgement_note:
          'Your booking details are ready. Please confirm via WhatsApp below to connect directly with Agilam Yoga Centre.',
        whatsapp: {
          automated_configured: false,
          customer_notification: {
            deliveryStatus: 'manual_fallback',
            errorMessage: null,
            fallbackUrl: manualWhatsappUrl,
          },
          admin_notification: {
            deliveryStatus: 'manual_fallback',
            errorMessage: null,
          },
          manual_whatsapp_fallback_url: manualWhatsappUrl,
          acknowledgement_text: 'Please send the prefilled WhatsApp message to complete your booking.',
        },
      };
    }
    return apiFetch<{
      booking: {
        id: string;
        booking_ref: string;
        full_name: string;
        mobile_number: string;
        program_name: string;
        preferred_date: string;
        preferred_time: string;
        status: string;
        whatsapp_consent: boolean;
      };
      acknowledgement_note: string;
      whatsapp: {
        automated_configured: boolean;
        customer_notification: {
          deliveryStatus: string;
          errorMessage: string | null;
          fallbackUrl: string | null;
        };
        admin_notification: {
          deliveryStatus: string;
          errorMessage: string | null;
        };
        manual_whatsapp_fallback_url: string | null;
        acknowledgement_text: string;
      };
    }>('/api/public/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createEnquiry: async (payload: {
    full_name: string;
    mobile_number: string;
    email?: string;
    subject?: string;
    message: string;
  }) => {
    if (IS_STANDALONE_STATIC) {
      return {
        id: `static-enquiry-${Date.now()}`,
        message: 'Thank you for reaching out to Agilam Yoga Centre.',
      };
    }
    return apiFetch<{ id: string; message: string }>('/api/public/enquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

// ==================== AUTH & ADMIN API ====================

export const authApi = {
  login: (email: string, password: string) =>
    apiFetch<{ admin: AdminUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  me: () => apiFetch<{ admin: AdminUser }>('/api/auth/me'),
};

export const adminApi = {
  getOverview: () =>
    apiFetch<{
      stats: {
        totalBookings: number;
        pendingBookings: number;
        confirmedBookings: number;
        totalMedia: number;
      };
      recentBookings: BookingRecord[];
      recentEnquiries: EnquiryRecord[];
      recentActivity: Array<{
        id: string;
        actor_email: string;
        action: string;
        entity_type: string;
        summary: string;
        created_at: string;
      }>;
      systemStatus: {
        storageProvider: 'local' | 'supabase';
        whatsappConfigured: boolean;
      };
    }>('/api/admin/overview'),

  // Media
  getMedia: () =>
    apiFetch<{
      items: MediaAsset[];
      hero_image_id: string | null;
      intro_image_id: string | null;
    }>('/api/admin/media'),

  uploadMedia: (formData: FormData) =>
    apiFetch<{ items: MediaAsset[] }>('/api/admin/media/upload', {
      method: 'POST',
      body: formData,
    }),

  updateMedia: (
    id: string,
    payload: Partial<{
      title: string;
      caption: string;
      alt_text: string;
      category: MediaCategory;
      is_featured: boolean;
      is_visible: boolean;
      display_order: number;
    }>,
  ) =>
    apiFetch<{ item: MediaAsset }>(`/api/admin/media/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  replaceMedia: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiFetch<{ item: MediaAsset }>(`/api/admin/media/${id}/replace`, {
      method: 'POST',
      body: fd,
    });
  },

  reorderMedia: (orderedIds: string[]) =>
    apiFetch<{ ok: boolean }>('/api/admin/media/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    }),

  setHeroImage: (id: string) =>
    apiFetch<{ hero_image_id: string; hero_image: MediaAsset }>(`/api/admin/media/${id}/set-hero`, {
      method: 'POST',
    }),

  deleteMedia: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/media/${id}`, { method: 'DELETE' }),

  // Bookings
  getBookings: (filters?: { status?: string; program_id?: string; date?: string; search?: string }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.set('status', filters.status);
    if (filters?.program_id) params.set('program_id', filters.program_id);
    if (filters?.date) params.set('date', filters.date);
    if (filters?.search) params.set('search', filters.search);
    return apiFetch<{ items: BookingRecord[] }>(`/api/admin/bookings?${params.toString()}`);
  },

  updateBooking: (
    id: string,
    payload: {
      status: BookingStatus;
      rescheduled_date?: string | null;
      rescheduled_time?: string | null;
      admin_notes?: string;
      send_whatsapp?: boolean;
    },
  ) =>
    apiFetch<{
      booking: BookingRecord;
      whatsappResult: {
        deliveryStatus: string;
        errorMessage: string | null;
        fallbackUrl: string | null;
        previewText: string;
      } | null;
    }>(`/api/admin/bookings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  triggerBookingWhatsApp: (id: string, eventType: string) =>
    apiFetch<{
      whatsappResult: {
        deliveryStatus: string;
        errorMessage: string | null;
        fallbackUrl: string | null;
        previewText: string;
      };
    }>(`/api/admin/bookings/${id}/notify`, {
      method: 'POST',
      body: JSON.stringify({ eventType }),
    }),

  // Programs (Regular & Seasonal)
  getPrograms: () => apiFetch<{ items: ProgramItem[] }>('/api/admin/programs'),
  uploadProgramMedia: (file: File, title?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    if (title) fd.append('title', title);
    return apiFetch<{ item: MediaAsset }>('/api/admin/programs/media', {
      method: 'POST',
      body: fd,
    });
  },
  createProgram: (payload: Partial<ProgramItem>) =>
    apiFetch<{ item: ProgramItem }>('/api/admin/programs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProgram: (id: string, payload: Partial<ProgramItem>) =>
    apiFetch<{ item: ProgramItem }>(`/api/admin/programs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  publishProgram: (id: string) =>
    apiFetch<{ item: ProgramItem }>(`/api/admin/programs/${id}/publish`, { method: 'POST' }),
  unpublishProgram: (id: string) =>
    apiFetch<{ item: ProgramItem }>(`/api/admin/programs/${id}/unpublish`, { method: 'POST' }),
  reorderPrograms: (orderedIds: string[]) =>
    apiFetch<{ ok: boolean }>('/api/admin/programs/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    }),
  deleteProgram: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/programs/${id}`, { method: 'DELETE' }),

  // Founder
  getFounder: () => apiFetch<{ founder: FounderProfile }>('/api/admin/founder'),
  updateFounder: (payload: Partial<FounderProfile>) =>
    apiFetch<{ founder: FounderProfile }>('/api/admin/founder', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  uploadFounderPhoto: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiFetch<{ founder: FounderProfile }>('/api/admin/founder/photo', {
      method: 'POST',
      body: fd,
    });
  },
  removeFounderPhoto: () =>
    apiFetch<{ founder: FounderProfile }>('/api/admin/founder/photo', {
      method: 'DELETE',
    }),

  // Achievements
  getAchievements: () => apiFetch<{ items: AchievementItem[] }>('/api/admin/achievements'),
  createAchievement: (payload: Partial<AchievementItem>) =>
    apiFetch<{ item: AchievementItem }>('/api/admin/achievements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAchievement: (id: string, payload: Partial<AchievementItem>) =>
    apiFetch<{ item: AchievementItem }>(`/api/admin/achievements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAchievement: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/achievements/${id}`, { method: 'DELETE' }),

  // Settings, Logo, Slides & Enquiries
  getSettings: () =>
    apiFetch<{
      settings: SiteSettings;
      hero_image: MediaAsset | null;
      academy_logo: MediaAsset | null;
    }>('/api/admin/settings'),
  updateSettings: (payload: Partial<SiteSettings>) =>
    apiFetch<{ settings: SiteSettings }>('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  uploadLogo: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiFetch<{ academy_logo: MediaAsset }>('/api/admin/logo', {
      method: 'POST',
      body: fd,
    });
  },
  resetLogo: () => apiFetch<{ ok: boolean }>('/api/admin/logo', { method: 'DELETE' }),

  getSlides: () =>
    apiFetch<{ items: HeroSlideItem[]; autoplay_ms: number }>('/api/admin/slides'),
  uploadSlideImage: (file: File, title?: string) => {
    const fd = new FormData();
    fd.append('file', file);
    if (title) fd.append('title', title);
    return apiFetch<{ item: MediaAsset }>('/api/admin/slides/media', {
      method: 'POST',
      body: fd,
    });
  },
  createSlide: (payload: Partial<HeroSlideItem>) =>
    apiFetch<{ item: HeroSlideItem }>('/api/admin/slides', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSlide: (id: string, payload: Partial<HeroSlideItem>) =>
    apiFetch<{ item: HeroSlideItem }>(`/api/admin/slides/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  reorderSlides: (orderedIds: string[]) =>
    apiFetch<{ ok: boolean }>('/api/admin/slides/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    }),
  deleteSlide: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/slides/${id}`, { method: 'DELETE' }),

  getEnquiries: () => apiFetch<{ items: EnquiryRecord[] }>('/api/admin/enquiries'),
  updateEnquiryStatus: (id: string, status: 'New' | 'Reviewed' | 'Replied') =>
    apiFetch<{ ok: boolean }>(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getWhatsAppLogs: () =>
    apiFetch<{ items: WhatsAppLogEntry[]; configured: boolean }>('/api/admin/whatsapp-logs'),
  getSystemStatus: () =>
    apiFetch<{
      uptimeSeconds: number;
      nodeEnv: string;
      memoryMb: number;
      storageProvider: 'local' | 'supabase';
      whatsappConfigured: boolean;
      latency: {
        totalRequests: number;
        serverErrors: number;
        slowRequests: number;
        avgMs: number;
        p95Ms: number;
      };
      storage: {
        dbConnected: boolean;
        dbSizeBytes: number;
        uploadsBytes: number;
        uploadsFileCount: number;
        backupsCount: number;
        latestBackup: {
          filename: string;
          sizeBytes: number;
          createdAt: string;
          verified: boolean;
        } | null;
      };
    }>('/api/admin/system/status'),
  createBackup: () =>
    apiFetch<{
      backup: {
        filename: string;
        sizeBytes: number;
        createdAt: string;
        verified: boolean;
      };
    }>('/api/admin/system/backup', { method: 'POST' }),
};

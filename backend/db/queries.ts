import type { DatabaseSync } from 'node:sqlite';

export const PUBLIC_GALLERY_CATEGORIES = [
  'Gallery',
  'Yoga Practice',
  'Silambam',
  'Educational Activities',
  'Thirukkural',
  'Handwriting',
  'Speech Class',
  'Keyboard',
  'Events',
  'Students',
  'Academy',
] as const;

export interface MediaAssetRow {
  id: string;
  title: string;
  caption: string;
  alt_text: string;
  category: string;
  storage_provider: string;
  storage_path: string;
  url: string;
  mime_type: string;
  file_size: number;
  display_order: number;
  is_featured: number;
  is_visible: number;
  is_placeholder: number;
  created_at: string;
  updated_at: string;
}

export function serializeMedia(row: MediaAssetRow) {
  return {
    id: row.id,
    title: row.title,
    caption: row.caption,
    alt_text: row.alt_text,
    category: row.category,
    storage_provider: row.storage_provider,
    storage_path: row.storage_path,
    url: row.url,
    mime_type: row.mime_type,
    file_size: row.file_size,
    display_order: row.display_order,
    is_featured: Boolean(row.is_featured),
    is_visible: Boolean(row.is_visible),
    is_placeholder: Boolean(row.is_placeholder),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function getSettingsMap(db: DatabaseSync): Record<string, unknown> {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const map: Record<string, unknown> = {};
  for (const row of rows) {
    try {
      map[row.key] = JSON.parse(row.value);
    } catch {
      map[row.key] = row.value;
    }
  }
  return map;
}

export function getMediaMap(db: DatabaseSync): Map<string, ReturnType<typeof serializeMedia>> {
  const rows = db
    .prepare('SELECT * FROM media_assets ORDER BY display_order ASC, created_at DESC')
    .all() as unknown as MediaAssetRow[];
  const map = new Map<string, ReturnType<typeof serializeMedia>>();
  for (const r of rows) {
    map.set(r.id, serializeMedia(r));
  }
  return map;
}

export function getHydratedPrograms(db: DatabaseSync, onlyPublishedActive: boolean) {
  const mediaMap = getMediaMap(db);
  const query = onlyPublishedActive
    ? `SELECT * FROM programs
       WHERE is_published = 1 AND is_active = 1
       ORDER BY CASE WHEN program_type = 'seasonal' THEN 0 ELSE 1 END, display_order ASC, created_at ASC`
    : `SELECT * FROM programs
       ORDER BY CASE WHEN program_type = 'seasonal' THEN 1 ELSE 0 END, display_order ASC, created_at ASC`;
  const rows = db.prepare(query).all() as Array<Record<string, unknown>>;

  return rows.map((row) => {
    const mainImageId = row.main_image_id as string | null;
    const slideDesktopId = (row.slide_desktop_image_id as string | null) || null;
    const slideMobileId = (row.slide_mobile_image_id as string | null) || null;
    let galleryIds: string[] = [];
    let objectives: string[] = [];
    try {
      galleryIds = JSON.parse((row.gallery_image_ids as string) || '[]');
    } catch {
      galleryIds = [];
    }
    try {
      objectives = JSON.parse((row.learning_objectives as string) || '[]');
    } catch {
      objectives = [];
    }

    return {
      id: row.id as string,
      slug: row.slug as string,
      name: row.name as string,
      tamil_name: (row.tamil_name as string) || '',
      program_type: ((row.program_type as string) === 'seasonal' ? 'seasonal' : 'regular') as
        | 'regular'
        | 'seasonal',
      short_description: row.short_description as string,
      full_description: row.full_description as string,
      learning_objectives: objectives,
      suitable_audience: (row.suitable_audience as string | null) || null,
      schedule: (row.schedule as string | null) || null,
      fee: (row.fee as string | null) || null,
      start_date: (row.start_date as string | null) || null,
      end_date: (row.end_date as string | null) || null,
      booking_enabled: row.booking_enabled === undefined ? true : Boolean(row.booking_enabled),
      is_active: row.is_active === undefined ? true : Boolean(row.is_active),
      main_image_id: mainImageId,
      main_image: mainImageId ? mediaMap.get(mainImageId) || null : null,
      gallery_image_ids: galleryIds,
      gallery_images: galleryIds
        .map((id) => mediaMap.get(id))
        .filter((img): img is ReturnType<typeof serializeMedia> => Boolean(img)),
      slide_heading: (row.slide_heading as string) || '',
      slide_description: (row.slide_description as string) || '',
      slide_desktop_image_id: slideDesktopId,
      slide_desktop_image: slideDesktopId ? mediaMap.get(slideDesktopId) || null : null,
      slide_mobile_image_id: slideMobileId,
      slide_mobile_image: slideMobileId ? mediaMap.get(slideMobileId) || null : null,
      slide_image_position: (row.slide_image_position as string) || 'center center',
      slide_primary_cta_text: (row.slide_primary_cta_text as string) || '',
      slide_primary_cta_url: (row.slide_primary_cta_url as string) || '',
      slide_secondary_cta_text: (row.slide_secondary_cta_text as string) || '',
      slide_secondary_cta_url: (row.slide_secondary_cta_url as string) || '',
      slide_duration_ms: (row.slide_duration_ms as number) ?? 5500,
      display_order: row.display_order as number,
      is_published: Boolean(row.is_published),
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
    };
  });
}

export function getHydratedFounder(db: DatabaseSync) {
  const mediaMap = getMediaMap(db);
  const row = db.prepare('SELECT * FROM founder_profile WHERE id = ?').get('primary') as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;

  let experienceItems = [];
  try {
    experienceItems = JSON.parse((row.experience_items as string) || '[]');
  } catch {
    experienceItems = [];
  }

  const photoId = row.photo_id as string | null;
  return {
    id: row.id as string,
    full_name: row.full_name as string,
    credentials: row.credentials as string,
    short_bio: row.short_bio as string,
    full_bio: row.full_bio as string,
    photo_id: photoId,
    photo: photoId ? mediaMap.get(photoId) || null : null,
    experience_items: experienceItems,
    phone: (row.phone as string) || '',
    email: (row.email as string) || '',
    instagram_url: (row.instagram_url as string) || '',
    whatsapp_number: (row.whatsapp_number as string) || '',
    updated_at: row.updated_at as string,
  };
}

export function getHydratedAchievements(db: DatabaseSync) {
  const mediaMap = getMediaMap(db);
  const rows = db
    .prepare('SELECT * FROM achievements ORDER BY year ASC, display_order ASC, created_at ASC')
    .all() as Array<Record<string, unknown>>;

  return rows.map((row) => {
    const certId = row.certificate_image_id as string | null;
    return {
      id: row.id as string,
      year: row.year as number,
      title: row.title as string,
      description: row.description as string,
      category: row.category as string,
      location: row.location as string,
      awarding_body: row.awarding_body as string,
      certificate_image_id: certId,
      certificate_image: certId ? mediaMap.get(certId) || null : null,
      is_featured: Boolean(row.is_featured),
      display_order: row.display_order as number,
    };
  });
}

export function getHydratedSlides(db: DatabaseSync, onlyPublishedActive: boolean) {
  const mediaMap = getMediaMap(db);
  const query = onlyPublishedActive
    ? `SELECT * FROM hero_slides WHERE is_active = 1 AND status = 'published' ORDER BY display_order ASC, created_at ASC`
    : `SELECT * FROM hero_slides ORDER BY display_order ASC, created_at ASC`;
  const rows = db.prepare(query).all() as Array<Record<string, unknown>>;

  const regularSlides = rows.map((row) => {
    const desktopId = row.desktop_image_id as string | null;
    const mobileId = row.mobile_image_id as string | null;
    return {
      id: row.id as string,
      intro_label: (row.intro_label as string) || '',
      tamil_name: (row.tamil_name as string) || '',
      heading: row.heading as string,
      description: (row.description as string) || '',
      desktop_image_id: desktopId,
      desktop_image: desktopId ? mediaMap.get(desktopId) || null : null,
      mobile_image_id: mobileId,
      mobile_image: mobileId ? mediaMap.get(mobileId) || null : null,
      image_position: (row.image_position as string) || 'center center',
      primary_cta_text: (row.primary_cta_text as string) || '',
      primary_cta_url: (row.primary_cta_url as string) || '',
      secondary_cta_text: (row.secondary_cta_text as string) || '',
      secondary_cta_url: (row.secondary_cta_url as string) || '',
      display_order: (row.display_order as number) ?? 0,
      duration_ms:
        typeof row.duration_ms === 'number' && row.duration_ms > 0 ? row.duration_ms : null,
      is_active: Boolean(row.is_active),
      is_seasonal: false,
      status: (row.status as 'draft' | 'published') || 'published',
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
    };
  });

  if (!onlyPublishedActive) {
    return regularSlides;
  }

  // Strictly prepend ONLY explicitly published AND active seasonal programs before regular program slides
  const publishedSeasonal = getHydratedPrograms(db, true).filter(
    (p) => p.program_type === 'seasonal',
  );

  const seasonalSlides = publishedSeasonal.map((p) => {
    const desktopImg = p.slide_desktop_image || p.main_image;
    const mobileImg = p.slide_mobile_image || null;
    const primaryText = p.slide_primary_cta_text || `Explore ${p.name}`;
    const primaryUrl = p.slide_primary_cta_url || `/programs#${p.slug}`;
    const secondaryText = p.booking_enabled ? p.slide_secondary_cta_text || 'Book a Class' : '';
    const secondaryUrl = p.booking_enabled
      ? p.slide_secondary_cta_url || `/book?program=${encodeURIComponent(p.id)}`
      : '';

    return {
      id: `seasonal-slide-${p.id}`,
      intro_label: p.name,
      tamil_name: p.tamil_name,
      heading: p.slide_heading || p.name,
      description: p.slide_description || p.short_description,
      desktop_image_id: desktopImg?.id || null,
      desktop_image: desktopImg,
      mobile_image_id: mobileImg?.id || null,
      mobile_image: mobileImg,
      image_position: p.slide_image_position || 'center center',
      primary_cta_text: primaryText,
      primary_cta_url: primaryUrl,
      secondary_cta_text: secondaryText,
      secondary_cta_url: secondaryUrl,
      display_order: p.display_order,
      duration_ms: p.slide_duration_ms && p.slide_duration_ms > 0 ? p.slide_duration_ms : null,
      is_active: true,
      is_seasonal: true,
      status: 'published' as const,
      created_at: p.created_at,
      updated_at: p.updated_at,
    };
  });

  return [...seasonalSlides, ...regularSlides];
}

/** Shared backward-compatible pagination helper for public & admin list endpoints. */
export function paginateItems<T>(
  items: T[],
  query: Record<string, unknown>,
  defaultLimit = 50,
  maxLimit = 100,
) {
  const total = items.length;
  const hasExplicitPagination = query.page !== undefined || query.limit !== undefined;
  if (!hasExplicitPagination) {
    return {
      items,
      total,
      page: 1,
      limit: total || defaultLimit,
      totalPages: 1,
      hasMore: false,
    };
  }

  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), maxLimit) : defaultLimit;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.min(Math.floor(rawPage), totalPages) : 1;
  const start = (page - 1) * limit;
  const sliced = items.slice(start, start + limit);

  return {
    items: sliced,
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  };
}

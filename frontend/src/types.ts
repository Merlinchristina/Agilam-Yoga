export const GALLERY_CATEGORIES = [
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

export type MediaCategory =
  | (typeof GALLERY_CATEGORIES)[number]
  | 'Hero'
  | 'HeroSlider'
  | 'Programs'
  | 'Founder'
  | 'Certificates'
  | 'Brand';

export interface MediaAsset {
  id: string;
  title: string;
  caption: string;
  alt_text: string;
  category: MediaCategory;
  storage_provider: string;
  storage_path: string;
  url: string;
  mime_type: string;
  file_size: number;
  display_order: number;
  is_featured: boolean;
  is_visible: boolean;
  is_placeholder: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProgramItem {
  id: string;
  slug: string;
  name: string;
  tamil_name?: string;
  program_type?: 'regular' | 'seasonal';
  short_description: string;
  full_description: string;
  learning_objectives: string[];
  suitable_audience: string | null;
  schedule: string | null;
  fee: string | null;
  start_date?: string | null;
  end_date?: string | null;
  booking_enabled?: boolean;
  is_active?: boolean;
  main_image_id: string | null;
  main_image: MediaAsset | null;
  gallery_image_ids: string[];
  gallery_images: MediaAsset[];
  slide_heading?: string;
  slide_description?: string;
  slide_desktop_image_id?: string | null;
  slide_desktop_image?: MediaAsset | null;
  slide_mobile_image_id?: string | null;
  slide_mobile_image?: MediaAsset | null;
  slide_image_position?: SlideImagePosition;
  slide_primary_cta_text?: string;
  slide_primary_cta_url?: string;
  slide_secondary_cta_text?: string;
  slide_secondary_cta_url?: string;
  slide_duration_ms?: number;
  display_order: number;
  is_published: boolean;
}

export interface ExperienceItem {
  discipline: string;
  years_label: string;
  numeric_years: number;
  suffix: string;
  detail: string;
}

export interface FounderProfile {
  id: string;
  full_name: string;
  credentials: string;
  short_bio: string;
  full_bio: string;
  photo_id: string | null;
  photo: MediaAsset | null;
  experience_items: ExperienceItem[];
  phone: string;
  email: string;
  instagram_url: string;
  whatsapp_number: string;
  updated_at: string;
}

export interface AchievementItem {
  id: string;
  year: number;
  title: string;
  description: string;
  category: string;
  location: string;
  awarding_body: string;
  certificate_image_id: string | null;
  certificate_image: MediaAsset | null;
  is_featured: boolean;
  display_order: number;
}

export interface SiteSettings {
  hero_headline: string;
  hero_subheadline: string;
  hero_cta_primary: string;
  hero_cta_secondary: string;
  hero_image_id?: string | null;
  hero_image?: MediaAsset | null;
  hero_slider_autoplay_ms?: number;
  academy_logo_id?: string | null;
  academy_logo?: MediaAsset | null;
  intro_heading: string;
  intro_description: string;
  intro_cta_text: string;
  intro_image_id?: string | null;
  intro_image?: MediaAsset | null;
  cta_heading: string;
  cta_description: string;
  cta_primary_text: string;
  cta_whatsapp_text: string;
  about_story: string;
  about_vision: string;
  about_mission: string;
  about_philosophy: string;
  about_approach: string;
  about_image_ids?: string[];
  about_images?: MediaAsset[];
  homepage_youtube_url_1?: string;
  homepage_youtube_url_2?: string;
  contact_address: string;
  contact_phone: string;
  contact_whatsapp: string;
  contact_instagram: string;
  contact_email: string;
  google_maps_embed_url: string;
  google_maps_directions_url: string;
  footer_intro: string;
}

export type SlideImagePosition =
  | 'center center'
  | 'center top'
  | 'center bottom'
  | 'left center'
  | 'right center';

export interface HeroSlideItem {
  id: string;
  intro_label: string;
  tamil_name?: string;
  heading: string;
  description: string;
  desktop_image_id: string | null;
  desktop_image: MediaAsset | null;
  mobile_image_id: string | null;
  mobile_image: MediaAsset | null;
  image_position: SlideImagePosition;
  primary_cta_text: string;
  primary_cta_url: string;
  secondary_cta_text: string;
  secondary_cta_url: string;
  display_order: number;
  duration_ms?: number | null;
  is_active: boolean;
  is_seasonal?: boolean;
  status: 'draft' | 'published';
  created_at: string;
  updated_at: string;
}

export interface BootstrapData {
  settings: SiteSettings;
  slides: HeroSlideItem[];
  programs: ProgramItem[];
  founder: FounderProfile;
  achievements: AchievementItem[];
  featured_gallery: MediaAsset[];
  gallery: MediaAsset[];
  integrations: {
    whatsappConfigured: boolean;
    hasAdminWhatsAppNumber: boolean;
  };
}

export type BookingStatus = 'Pending' | 'Confirmed' | 'Rescheduled' | 'Cancelled' | 'Completed';

export interface WhatsAppLogEntry {
  id: string;
  booking_id: string;
  booking_ref?: string;
  customer_name?: string;
  recipient_type: 'customer' | 'admin';
  recipient_number: string;
  event_type: string;
  delivery_status: string;
  provider_message_id: string | null;
  error_message: string | null;
  payload_preview: string | null;
  created_at: string;
}

export interface BookingRecord {
  id: string;
  booking_ref: string;
  full_name: string;
  mobile_number: string;
  email: string;
  program_id: string | null;
  program_name: string;
  preferred_date: string;
  preferred_time: string;
  message: string;
  whatsapp_consent: boolean;
  status: BookingStatus;
  rescheduled_date: string | null;
  rescheduled_time: string | null;
  admin_notes: string;
  created_at: string;
  updated_at: string;
  whatsapp_logs?: WhatsAppLogEntry[];
}

export interface EnquiryRecord {
  id: string;
  full_name: string;
  mobile_number: string;
  email: string;
  subject: string;
  message: string;
  status: 'New' | 'Reviewed' | 'Replied';
  created_at: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'admin';
}

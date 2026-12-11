-- Agilam Yoga Centre — Supabase PostgreSQL Schema & Row Level Security
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'supabase',
  storage_path TEXT NOT NULL,
  url TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  file_size INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  is_placeholder BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.programs (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tamil_name TEXT NOT NULL DEFAULT '',
  program_type TEXT NOT NULL DEFAULT 'regular' CHECK (program_type IN ('regular', 'seasonal')),
  short_description TEXT NOT NULL,
  full_description TEXT NOT NULL,
  learning_objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
  suitable_audience TEXT,
  schedule TEXT,
  fee TEXT,
  start_date DATE,
  end_date DATE,
  booking_enabled BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  main_image_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  gallery_image_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  slide_heading TEXT NOT NULL DEFAULT '',
  slide_description TEXT NOT NULL DEFAULT '',
  slide_desktop_image_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  slide_mobile_image_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  slide_image_position TEXT NOT NULL DEFAULT 'center center',
  slide_primary_cta_text TEXT NOT NULL DEFAULT '',
  slide_primary_cta_url TEXT NOT NULL DEFAULT '',
  slide_secondary_cta_text TEXT NOT NULL DEFAULT '',
  slide_secondary_cta_url TEXT NOT NULL DEFAULT '',
  slide_duration_ms INTEGER NOT NULL DEFAULT 5500,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.founder_profile (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  full_name TEXT NOT NULL,
  credentials TEXT NOT NULL,
  short_bio TEXT NOT NULL,
  full_bio TEXT NOT NULL,
  photo_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  experience_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  phone TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Recognition',
  location TEXT NOT NULL DEFAULT '',
  awarding_body TEXT NOT NULL DEFAULT '',
  certificate_image_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  is_featured BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  program_id TEXT REFERENCES public.programs(id) ON DELETE SET NULL,
  program_name TEXT NOT NULL,
  preferred_date DATE NOT NULL,
  preferred_time TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  whatsapp_consent BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Rescheduled', 'Cancelled', 'Completed')),
  rescheduled_date DATE,
  rescheduled_time TEXT,
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contact_enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT 'General Enquiry',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Reviewed', 'Replied')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.whatsapp_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('customer', 'admin')),
  recipient_number TEXT NOT NULL,
  event_type TEXT NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  delivery_status TEXT NOT NULL,
  provider_message_id TEXT,
  error_message TEXT,
  payload_preview TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.hero_slides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  intro_label TEXT NOT NULL DEFAULT '',
  tamil_name TEXT NOT NULL DEFAULT '',
  heading TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  desktop_image_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  mobile_image_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  image_position TEXT NOT NULL DEFAULT 'center center',
  primary_cta_text TEXT NOT NULL DEFAULT '',
  primary_cta_url TEXT NOT NULL DEFAULT '',
  secondary_cta_text TEXT NOT NULL DEFAULT '',
  secondary_cta_url TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 5500,
  is_active BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE id = auth.uid()
  );
$$;

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.founder_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

-- Public read policies (only published/visible content)
CREATE POLICY "Public read published active slides" ON public.hero_slides FOR SELECT USING (is_active = true AND status = 'published');
CREATE POLICY "Public read visible media" ON public.media_assets FOR SELECT USING (is_visible = true);
CREATE POLICY "Public read settings" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "Public read published programs" ON public.programs FOR SELECT USING (is_published = true AND is_active = true);
CREATE POLICY "Public read founder" ON public.founder_profile FOR SELECT USING (true);
CREATE POLICY "Public read achievements" ON public.achievements FOR SELECT USING (true);

-- Public insert-only for bookings & contact enquiries
CREATE POLICY "Public submit booking" ON public.bookings FOR INSERT WITH CHECK (status = 'Pending');
CREATE POLICY "Public submit enquiry" ON public.contact_enquiries FOR INSERT WITH CHECK (status = 'New');

-- Admin full management policies
CREATE POLICY "Admin read self" ON public.admin_users FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Admin manage media" ON public.media_assets FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage settings" ON public.site_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage programs" ON public.programs FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage founder" ON public.founder_profile FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage achievements" ON public.achievements FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage bookings" ON public.bookings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage enquiries" ON public.contact_enquiries FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin read whatsapp logs" ON public.whatsapp_logs FOR SELECT USING (public.is_admin());
CREATE POLICY "Admin read activity logs" ON public.activity_logs FOR SELECT USING (public.is_admin());
CREATE POLICY "Admin manage hero slides" ON public.hero_slides FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

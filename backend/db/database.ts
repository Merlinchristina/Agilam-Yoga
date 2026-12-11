import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';
import { hashPassword } from '../middleware/auth.js';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    fs.mkdirSync(env.dataDir, { recursive: true });
    const dbPath = path.join(env.dataDir, 'agilam.db');
    dbInstance = new DatabaseSync(dbPath);
    dbInstance.exec('PRAGMA journal_mode = WAL;');
    dbInstance.exec('PRAGMA synchronous = NORMAL;');
    dbInstance.exec('PRAGMA busy_timeout = 5000;');
    dbInstance.exec('PRAGMA foreign_keys = ON;');
    initializeSchema(dbInstance);
    seedInitialData(dbInstance);
  }
  return dbInstance;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      alt_text TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      storage_provider TEXT NOT NULL DEFAULT 'local',
      storage_path TEXT NOT NULL,
      url TEXT NOT NULL,
      mime_type TEXT NOT NULL DEFAULT 'image/png',
      file_size INTEGER NOT NULL DEFAULT 0,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_visible INTEGER NOT NULL DEFAULT 1,
      is_placeholder INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      tamil_name TEXT NOT NULL DEFAULT '',
      program_type TEXT NOT NULL DEFAULT 'regular',
      short_description TEXT NOT NULL,
      full_description TEXT NOT NULL,
      learning_objectives TEXT NOT NULL DEFAULT '[]',
      suitable_audience TEXT,
      schedule TEXT,
      fee TEXT,
      start_date TEXT,
      end_date TEXT,
      booking_enabled INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      main_image_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      gallery_image_ids TEXT NOT NULL DEFAULT '[]',
      slide_heading TEXT NOT NULL DEFAULT '',
      slide_description TEXT NOT NULL DEFAULT '',
      slide_desktop_image_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      slide_mobile_image_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      slide_image_position TEXT NOT NULL DEFAULT 'center center',
      slide_primary_cta_text TEXT NOT NULL DEFAULT '',
      slide_primary_cta_url TEXT NOT NULL DEFAULT '',
      slide_secondary_cta_text TEXT NOT NULL DEFAULT '',
      slide_secondary_cta_url TEXT NOT NULL DEFAULT '',
      slide_duration_ms INTEGER NOT NULL DEFAULT 5500,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS founder_profile (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      credentials TEXT NOT NULL,
      short_bio TEXT NOT NULL,
      full_bio TEXT NOT NULL,
      photo_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      experience_items TEXT NOT NULL DEFAULT '[]',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      whatsapp_number TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      year INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Recognition',
      location TEXT NOT NULL DEFAULT '',
      awarding_body TEXT NOT NULL DEFAULT '',
      certificate_image_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      is_featured INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_ref TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      program_id TEXT REFERENCES programs(id) ON DELETE SET NULL,
      program_name TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      preferred_time TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      whatsapp_consent INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Pending',
      rescheduled_date TEXT,
      rescheduled_time TEXT,
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_enquiries (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT 'General Enquiry',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'New',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS whatsapp_logs (
      id TEXT PRIMARY KEY,
      booking_id TEXT REFERENCES bookings(id) ON DELETE CASCADE,
      recipient_type TEXT NOT NULL,
      recipient_number TEXT NOT NULL,
      event_type TEXT NOT NULL,
      idempotency_key TEXT UNIQUE NOT NULL,
      delivery_status TEXT NOT NULL,
      provider_message_id TEXT,
      error_message TEXT,
      payload_preview TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hero_slides (
      id TEXT PRIMARY KEY,
      intro_label TEXT NOT NULL DEFAULT '',
      tamil_name TEXT NOT NULL DEFAULT '',
      heading TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      desktop_image_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      mobile_image_id TEXT REFERENCES media_assets(id) ON DELETE SET NULL,
      image_position TEXT NOT NULL DEFAULT 'center center',
      primary_cta_text TEXT NOT NULL DEFAULT '',
      primary_cta_url TEXT NOT NULL DEFAULT '',
      secondary_cta_text TEXT NOT NULL DEFAULT '',
      secondary_cta_url TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER DEFAULT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe incremental column migrations for existing tables
  const slideCols = db.prepare(`PRAGMA table_info(hero_slides)`).all() as Array<{ name: string }>;
  if (!slideCols.some((c) => c.name === 'duration_ms')) {
    db.exec(`ALTER TABLE hero_slides ADD COLUMN duration_ms INTEGER NOT NULL DEFAULT 5500;`);
  }
  if (!slideCols.some((c) => c.name === 'tamil_name')) {
    db.exec(`ALTER TABLE hero_slides ADD COLUMN tamil_name TEXT NOT NULL DEFAULT '';`);
  }

  const founderCols = db.prepare(`PRAGMA table_info(founder_profile)`).all() as Array<{ name: string }>;
  if (!founderCols.some((c) => c.name === 'email')) {
    db.exec(`ALTER TABLE founder_profile ADD COLUMN email TEXT NOT NULL DEFAULT '';`);
  }

  const programCols = db.prepare(`PRAGMA table_info(programs)`).all() as Array<{ name: string }>;
  const existingProgramColNames = new Set(programCols.map((c) => c.name));
  const programAlterMigrations: Array<[string, string]> = [
    ['tamil_name', `ALTER TABLE programs ADD COLUMN tamil_name TEXT NOT NULL DEFAULT '';`],
    ['program_type', `ALTER TABLE programs ADD COLUMN program_type TEXT NOT NULL DEFAULT 'regular';`],
    ['start_date', `ALTER TABLE programs ADD COLUMN start_date TEXT;`],
    ['end_date', `ALTER TABLE programs ADD COLUMN end_date TEXT;`],
    ['booking_enabled', `ALTER TABLE programs ADD COLUMN booking_enabled INTEGER NOT NULL DEFAULT 1;`],
    ['is_active', `ALTER TABLE programs ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;`],
    ['slide_heading', `ALTER TABLE programs ADD COLUMN slide_heading TEXT NOT NULL DEFAULT '';`],
    ['slide_description', `ALTER TABLE programs ADD COLUMN slide_description TEXT NOT NULL DEFAULT '';`],
    ['slide_desktop_image_id', `ALTER TABLE programs ADD COLUMN slide_desktop_image_id TEXT;`],
    ['slide_mobile_image_id', `ALTER TABLE programs ADD COLUMN slide_mobile_image_id TEXT;`],
    ['slide_image_position', `ALTER TABLE programs ADD COLUMN slide_image_position TEXT NOT NULL DEFAULT 'center center';`],
    ['slide_primary_cta_text', `ALTER TABLE programs ADD COLUMN slide_primary_cta_text TEXT NOT NULL DEFAULT '';`],
    ['slide_primary_cta_url', `ALTER TABLE programs ADD COLUMN slide_primary_cta_url TEXT NOT NULL DEFAULT '';`],
    ['slide_secondary_cta_text', `ALTER TABLE programs ADD COLUMN slide_secondary_cta_text TEXT NOT NULL DEFAULT '';`],
    ['slide_secondary_cta_url', `ALTER TABLE programs ADD COLUMN slide_secondary_cta_url TEXT NOT NULL DEFAULT '';`],
    ['slide_duration_ms', `ALTER TABLE programs ADD COLUMN slide_duration_ms INTEGER NOT NULL DEFAULT 5500;`],
  ];
  for (const [colName, sql] of programAlterMigrations) {
    if (!existingProgramColNames.has(colName)) {
      db.exec(sql);
    }
  }

  // Performance indexes for common query & filter paths
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_bookings_status_created ON bookings(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_bookings_program_id ON bookings(program_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_preferred_date ON bookings(preferred_date);
    CREATE INDEX IF NOT EXISTS idx_media_gallery ON media_assets(is_visible, is_placeholder, category, display_order, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_programs_public ON programs(is_published, is_active, program_type, display_order);
    CREATE INDEX IF NOT EXISTS idx_slides_public ON hero_slides(status, is_active, display_order);
    CREATE INDEX IF NOT EXISTS idx_enquiries_status_created ON contact_enquiries(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_booking_created ON whatsapp_logs(booking_id, created_at DESC);
  `);
}

function seedInitialData(db: DatabaseSync): void {
  // 1. Seed default Admin user if none exists
  const adminCount = (db.prepare('SELECT COUNT(*) as count FROM admin_users').get() as { count: number }).count;
  if (adminCount === 0) {
    db.prepare(
      `INSERT INTO admin_users (id, email, name, role, password_hash)
       VALUES (?, ?, ?, 'super_admin', ?)`,
    ).run(
      crypto.randomUUID(),
      env.adminSeedEmail,
      env.adminSeedName,
      hashPassword(env.adminSeedPassword),
    );
  }

  // 2. Seed initial placeholder media assets (served dynamically from backend storage; replaceable in /admin)
  const mediaCount = (db.prepare('SELECT COUNT(*) as count FROM media_assets').get() as { count: number }).count;
  const mediaIds = {
    hero: 'media-seed-hero',
    yoga: 'media-seed-yoga',
    silambam: 'media-seed-silambam',
    fineArts: 'media-seed-fine-arts',
    keyboard: 'media-seed-keyboard',
    academy: 'media-seed-academy',
    founder: 'media-seed-founder',
  };

  if (mediaCount === 0) {
    const seedMedia = [
      {
        id: mediaIds.hero,
        title: 'Morning Yoga Practice Sanctuary',
        caption: 'Serene morning yoga practice placeholder — replace via Admin Dashboard.',
        alt_text: 'Yoga practitioner in peaceful morning sunlight surrounded by greenery',
        category: 'Hero',
        storage_path: 'seed/hero-serenity.jpg',
        url: '/uploads/seed/hero-serenity.jpg',
        display_order: 1,
        is_featured: 1,
        is_visible: 1,
        is_placeholder: 1,
      },
      {
        id: mediaIds.yoga,
        title: 'Yoga Training Space',
        caption: 'Calm indoor yoga training studio placeholder — replace with academy photograph.',
        alt_text: 'Calm sunlit yoga studio space with natural woven mats',
        category: 'Yoga Practice',
        storage_path: 'seed/yoga-practice.jpg',
        url: '/uploads/seed/yoga-practice.jpg',
        display_order: 2,
        is_featured: 1,
        is_visible: 1,
        is_placeholder: 1,
      },
      {
        id: mediaIds.silambam,
        title: 'Traditional Silambam Practice',
        caption: 'Traditional South Indian Silambam staff training placeholder — replace via Admin.',
        alt_text: 'Traditional Silambam bamboo staff practice in sunlit courtyard',
        category: 'Silambam',
        storage_path: 'seed/silambam-training.jpg',
        url: '/uploads/seed/silambam-training.jpg',
        display_order: 3,
        is_featured: 1,
        is_visible: 1,
        is_placeholder: 1,
      },
      {
        id: mediaIds.fineArts,
        title: "Children's Fine Arts Studio",
        caption: "Children's fine arts creative table placeholder — replace via Admin.",
        alt_text: 'Fine arts studio table with watercolor brushes and botanical sketches',
        category: 'Students',
        storage_path: 'seed/fine-arts.jpg',
        url: '/uploads/seed/fine-arts.jpg',
        display_order: 4,
        is_featured: 1,
        is_visible: 1,
        is_placeholder: 1,
      },
      {
        id: mediaIds.keyboard,
        title: 'Western Keyboard Learning Room',
        caption: 'Western keyboard training space placeholder — replace via Admin.',
        alt_text: 'Western keyboard in a peaceful sunlit room with greenery',
        category: 'Events',
        storage_path: 'seed/keyboard-training.jpg',
        url: '/uploads/seed/keyboard-training.jpg',
        display_order: 5,
        is_featured: 1,
        is_visible: 1,
        is_placeholder: 1,
      },
      {
        id: mediaIds.academy,
        title: 'Agilam Sanctuary Courtyard',
        caption: 'Academy interior & courtyard placeholder — replace with Ariyalur centre photos.',
        alt_text: 'Peaceful Indian wellness sanctuary courtyard with warm ivory walls and greenery',
        category: 'Academy',
        storage_path: 'seed/academy-courtyard.jpg',
        url: '/uploads/seed/academy-courtyard.jpg',
        display_order: 6,
        is_featured: 1,
        is_visible: 1,
        is_placeholder: 1,
      },
      {
        id: mediaIds.founder,
        title: 'Founder Portrait (Placeholder)',
        caption: 'Editorial founder portrait placeholder — upload verified portrait of Hariprasath via Admin.',
        alt_text: 'Editorial portrait placeholder for founder Hariprasath',
        category: 'Founder',
        storage_path: 'seed/founder-portrait.jpg',
        url: '/uploads/seed/founder-portrait.jpg',
        display_order: 7,
        is_featured: 0,
        is_visible: 0,
        is_placeholder: 1,
      },
    ];

    const insertMedia = db.prepare(
      `INSERT INTO media_assets
       (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
       VALUES (?, ?, ?, ?, ?, 'local', ?, ?, 'image/jpeg', 0, ?, ?, ?, ?)`,
    );

    for (const item of seedMedia) {
      insertMedia.run(
        item.id,
        item.title,
        item.caption,
        item.alt_text,
        item.category,
        item.storage_path,
        item.url,
        item.display_order,
        item.is_featured,
        item.is_visible,
        item.is_placeholder,
      );
    }
  }

  // 3. Seed site settings (all editable from Admin Dashboard)
  const settingsDefaults: Record<string, unknown> = {
    hero_headline: 'Find Your Strength. Discover Your Balance.',
    hero_subheadline:
      'Where ancient wisdom meets modern discipline. Experience yoga, movement and traditional arts at Agilam Yoga Centre.',
    hero_cta_primary: 'Explore Our Programs',
    hero_cta_secondary: 'Book a Class',
    hero_image_id: mediaIds.hero,

    intro_heading: 'More Than a Yoga Centre. A Journey of Transformation.',
    intro_description:
      'Agilam Yoga Centre is a multidisciplinary centre focused on yoga, physical discipline, traditional arts and the holistic development of individuals.',
    intro_cta_text: 'About Agilam',
    intro_image_id: mediaIds.academy,

    cta_heading: 'Begin Your Journey With Agilam.',
    cta_description: 'Discover the power of movement, discipline and traditional wisdom.',
    cta_primary_text: 'Book Your First Class',
    cta_whatsapp_text: 'Chat on WhatsApp',

    about_story:
      'Rooted in Ariyalur, Tamil Nadu, Agilam Yoga Centre brings together traditional Indian bodily discipline, contemplative breathwork, and creative expression under one calm roof. Designed for both children and adults, the centre encourages steady personal growth through mindful practice.',
    about_vision:
      'To cultivate balanced, resilient, and mindful individuals by making authentic yoga, traditional Silambam, fine arts, and music education accessible to the community.',
    about_mission:
      'To guide learners of all ages with structured training, patience, and respect for traditional Indian wellness while supporting physical vitality, mental clarity, and creative confidence.',
    about_philosophy:
      'True wellbeing unites strength with stillness. Every posture in yoga, every footwork pattern in Silambam, every brushstroke in fine arts, and every musical phrase on the keyboard nurtures attention, posture, and inner calm.',
    about_approach:
      'Sessions emphasize foundational alignment, breath awareness, gradual progression, and personal guidance rather than rushed routines—creating a welcoming, respectful atmosphere for beginners and dedicated practitioners alike.',
    about_image_ids: [mediaIds.academy, mediaIds.yoga, mediaIds.silambam],

    contact_address:
      'Agilam Yoga Centre, Government Arts and Science, Jeeva Nandan Complex, College Road, Rajaji Nagar-2, Kamarajar Nagar, Ariyalur, Tamil Nadu 621713, India.',
    contact_phone: 'Phone number to be updated',
    contact_whatsapp: '',
    contact_instagram: 'Instagram profile to be updated',
    contact_email: '',
    google_maps_embed_url:
      'https://maps.google.com/maps?q=Agilam+Yoga+Centre,+Ariyalur,+Tamil+Nadu&t=&z=16&ie=UTF8&iwloc=&output=embed',
    google_maps_directions_url:
      'https://www.google.com/maps/search/?api=1&query=Agilam+Yoga+Centre+Ariyalur+Tamil+Nadu',

    footer_intro:
      'A peaceful sanctuary in Ariyalur dedicated to Yoga, traditional Silambam, Children’s Fine Arts, and Western Keyboard training.',
    homepage_youtube_url_1: 'https://www.youtube.com/watch?v=jbzr9EznciU',
    homepage_youtube_url_2: 'https://www.youtube.com/watch?v=fnpah7SyUbg',
  };

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)`,
  );
  for (const [key, val] of Object.entries(settingsDefaults)) {
    insertSetting.run(key, JSON.stringify(val));
  }

  // 4. Seed 4 Initial Programs (no invented fees or class timings)
  const programCount = (db.prepare('SELECT COUNT(*) as count FROM programs').get() as { count: number }).count;
  if (programCount === 0) {
    const initialPrograms = [
      {
        id: 'prog-yoga-training',
        slug: 'yoga-training',
        name: 'Yoga Training',
        short_description:
          'Structured asana practice, pranayama, posture awareness, and restorative mindfulness rooted in authentic Indian yoga traditions.',
        full_description:
          'Our Yoga Training program guides students through mindful postures (asanas), controlled breathing (pranayama), flexibility conditioning, and focused relaxation. Training emphasizes steady progress, joint safety, and mental clarity for both newcomers and returning practitioners.',
        learning_objectives: [
          'Foundational yogasana alignment and breath synchronization',
          'Core stability, balance, and mobility development',
          'Pranayama breath regulation and relaxation techniques',
          'Guided preparation for personal wellness or competitive yogasana',
        ],
        suitable_audience: null,
        schedule: null,
        fee: null,
        main_image_id: mediaIds.yoga,
        gallery_image_ids: [mediaIds.yoga, mediaIds.hero],
        display_order: 1,
      },
      {
        id: 'prog-silambam-training',
        slug: 'silambam-training',
        name: 'Silambam Training',
        short_description:
          'Classical Tamil bamboo-staff martial art cultivating agility, footwork precision, coordination, and traditional discipline.',
        full_description:
          'Silambam is one of Tamil Nadu’s treasured traditional martial arts. Training focuses on rhythmic bamboo-staff handling, grounded stances, directional footwork, reflexes, and respectful martial etiquette—building stamina and focus in a structured environment.',
        learning_objectives: [
          'Traditional Silambam stances, grips, and footwork patterns',
          'Single and varied staff rotation techniques with control',
          'Endurance, hand-eye coordination, and spatial awareness',
          'Respect for Tamil martial heritage and personal discipline',
        ],
        suitable_audience: null,
        schedule: null,
        fee: null,
        main_image_id: mediaIds.silambam,
        gallery_image_ids: [mediaIds.silambam],
        display_order: 2,
      },
      {
        id: 'prog-childrens-fine-arts',
        slug: 'childrens-fine-arts',
        name: "Children's Fine Arts",
        short_description:
          'Guided drawing, colour harmony, sketching, and visual expression designed to nurture creativity and patient concentration.',
        full_description:
          'Guided by Diploma-trained fine arts instruction, our Children’s Fine Arts program introduces young learners to observational drawing, composition, colour mixing, and artistic expression in a calm, encouraging setting that develops patience and creative confidence.',
        learning_objectives: [
          'Observation, line control, shading, and perspective fundamentals',
          'Exploring colour harmony across traditional and modern mediums',
          'Creative imagination paired with steady concentration',
          'Encouraging portfolio and creative project growth',
        ],
        suitable_audience: null,
        schedule: null,
        fee: null,
        main_image_id: mediaIds.fineArts,
        gallery_image_ids: [mediaIds.fineArts],
        display_order: 3,
      },
      {
        id: 'prog-western-keyboard-training',
        slug: 'western-keyboard-training',
        name: 'Western Keyboard Training',
        short_description:
          'Methodical Western keyboard instruction covering notation, finger technique, rhythm, and graded musical progression.',
        full_description:
          'With instruction grounded in 8 completed grades of Western keyboard music, students learn musical notation, scales, chord structures, timing, and expressive performance—building discipline, listening skills, and joyful musical fluency.',
        learning_objectives: [
          'Reading staff notation, rhythm, and key signatures',
          'Proper posture, finger dexterity, and two-hand coordination',
          'Scales, chords, accompaniment, and melodic repertoire',
          'Structured preparation aligned with graded music learning',
        ],
        suitable_audience: null,
        schedule: null,
        fee: null,
        main_image_id: mediaIds.keyboard,
        gallery_image_ids: [mediaIds.keyboard],
        display_order: 4,
      },
    ];

    const insertProgram = db.prepare(
      `INSERT INTO programs
       (id, slug, name, short_description, full_description, learning_objectives, suitable_audience, schedule, fee, main_image_id, gallery_image_ids, display_order, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    );

    for (const p of initialPrograms) {
      insertProgram.run(
        p.id,
        p.slug,
        p.name,
        p.short_description,
        p.full_description,
        JSON.stringify(p.learning_objectives),
        p.suitable_audience,
        p.schedule,
        p.fee,
        p.main_image_id,
        JSON.stringify(p.gallery_image_ids),
        p.display_order,
      );
    }
  }

  // 5. Seed Founder Profile (strictly using verified supplied facts)
  const founderCount = (db.prepare('SELECT COUNT(*) as count FROM founder_profile').get() as { count: number }).count;
  if (founderCount === 0) {
    const experienceItems = [
      {
        discipline: 'Yoga Experience',
        years_label: '6+ Years',
        numeric_years: 6,
        suffix: '+',
        detail: '6 years in yoga practice, instruction, and yogasana mastery.',
      },
      {
        discipline: 'Silambam Experience',
        years_label: '13+ Years',
        numeric_years: 13,
        suffix: '+',
        detail: '13 years in traditional Silambam martial arts.',
      },
      {
        discipline: 'Fine Arts Experience',
        years_label: '4+ Years',
        numeric_years: 4,
        suffix: '+',
        detail: 'Diploma in Fine Arts with 4 years of experience.',
      },
      {
        discipline: 'Keyboard Experience',
        years_label: '4+ Years',
        numeric_years: 4,
        suffix: '+',
        detail: 'Completed 8 grades in Western keyboard music, with 4 years of experience.',
      },
    ];

    db.prepare(
      `INSERT INTO founder_profile
       (id, full_name, credentials, short_bio, full_bio, photo_id, experience_items, phone, instagram_url, whatsapp_number)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      'primary',
      'Hariprasath',
      'B.E., MSc, DFN, MSW.',
      'A multidisciplinary educator and practitioner with experience in yoga, Silambam, fine arts and Western keyboard music.',
      'Hariprasath B.E., MSc, DFN, MSW. is a multidisciplinary educator and practitioner dedicated to holistic physical, artistic, and mental development. Combining academic breadth with 6 years in yoga, 13 years in Silambam, a Diploma in Fine Arts with 4 years of experience, and 8 completed grades in Western keyboard music with 4 years of experience, he leads Agilam Yoga Centre in Ariyalur with discipline, warmth, and traditional depth.',
      mediaIds.founder,
      JSON.stringify(experienceItems),
      'Phone number to be updated',
      '',
      '',
    );
  }

  // 6. Seed Verified Achievements (2020 - 2026) — exact preserved descriptions
  const achievementCount = (db.prepare('SELECT COUNT(*) as count FROM achievements').get() as { count: number }).count;
  if (achievementCount === 0) {
    const seedAchievements = [
      {
        year: 2020,
        title: 'Award for Multidisciplinary Expertise',
        description: 'Award for Multidisciplinary Expertise from Anantha Kalpha Organisation, Coimbatore.',
        category: 'Award',
        location: 'Coimbatore',
        awarding_body: 'Anantha Kalpha Organisation',
        display_order: 1,
      },
      {
        year: 2021,
        title: 'Yogachariya Title Award',
        description: 'Yogachariya title award from Tamil Nadu Yogasana Association.',
        category: 'Title',
        location: 'Tamil Nadu',
        awarding_body: 'Tamil Nadu Yogasana Association',
        display_order: 2,
      },
      {
        year: 2022,
        title: 'All India Book of Records — Moon Salutations',
        description:
          'All India Book of Records recognition for team participation in the most Moon Salutations in one hour without a break.',
        category: 'Record Recognition',
        location: 'India',
        awarding_body: 'All India Book of Records',
        display_order: 3,
      },
      {
        year: 2022,
        title: 'Nova World Book of Records — 108 Sun Salutations',
        description:
          'Nova World Book of Records recognition for most participants achieving 108 Sun Salutations virtually.',
        category: 'Record Recognition',
        location: 'Virtual',
        awarding_body: 'Nova World Book of Records',
        display_order: 4,
      },
      {
        year: 2023,
        title: 'Nova World Book of Records — 108 & 216 Sun Salutations',
        description:
          'Nova World Book of Records recognition for 108 Sun Salutations virtually and a team performance of 216 Sun Salutations virtually.',
        category: 'Record Recognition',
        location: 'Virtual',
        awarding_body: 'Nova World Book of Records',
        display_order: 5,
      },
      {
        year: 2024,
        title: '5th Tamil Nadu Sports Yogasana Championship — Second Place',
        description: 'Second place in the 5th Tamil Nadu Sports Yogasana Championship, Trichy.',
        category: 'Championship',
        location: 'Trichy',
        awarding_body: 'Tamil Nadu Sports Yogasana Championship',
        display_order: 6,
      },
      {
        year: 2025,
        title: 'Yoga Grand Master Award',
        description: 'Yoga Grand Master Award from Tamil Nadu Sports Yoga Foundation, Karur.',
        category: 'Award',
        location: 'Karur',
        awarding_body: 'Tamil Nadu Sports Yoga Foundation',
        display_order: 7,
      },
      {
        year: 2025,
        title: '10 Different Types of Silambam Stick Rotation World Record',
        description:
          '10 different types of Silambam stick rotation world record organised by Vallalar Arivoli Association, Madurai.',
        category: 'Silambam Record',
        location: 'Madurai',
        awarding_body: 'Vallalar Arivoli Association',
        display_order: 8,
      },
      {
        year: 2025,
        title: 'Guinness World Records Achiever Recognition',
        description:
          'Guinness World Records achiever recognition for performing more asanas in 300 seconds at Thanjavur.',
        category: 'World Record',
        location: 'Thanjavur',
        awarding_body: 'Guinness World Records Recognition',
        display_order: 9,
      },
      {
        year: 2025,
        title: 'Ariyalur District-Level CM Trophy Silambam — Third Place',
        description: 'Third place in Ariyalur district-level CM Trophy Silambam.',
        category: 'Championship',
        location: 'Ariyalur',
        awarding_body: 'CM Trophy District Level',
        display_order: 10,
      },
      {
        year: 2026,
        title: 'Lifetime Achievement Award',
        description:
          'Lifetime Achievement Award from Tamil Nadu Yoga Masters Association and Kalaikovil Yogalaya, Trichy.',
        category: 'Lifetime Honour',
        location: 'Trichy',
        awarding_body: 'Tamil Nadu Yoga Masters Association & Kalaikovil Yogalaya',
        display_order: 11,
      },
      {
        year: 2026,
        title: 'International World Records — Upavishta Konasana',
        description:
          'International World Records recognition for the most participants performing Upavishta Konasana, Pudukottai.',
        category: 'World Record',
        location: 'Pudukottai',
        awarding_body: 'International World Records',
        display_order: 12,
      },
    ];

    const insertAch = db.prepare(
      `INSERT INTO achievements
       (id, year, title, description, category, location, awarding_body, certificate_image_id, is_featured, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 1, ?)`,
    );

    for (const a of seedAchievements) {
      insertAch.run(
        crypto.randomUUID(),
        a.year,
        a.title,
        a.description,
        a.category,
        a.location,
        a.awarding_body,
        a.display_order,
      );
    }
  }

  migrateAndSeedUpgrades(db);
}

function migrateAndSeedUpgrades(db: DatabaseSync): void {
  // 1. Seed new settings keys without overwriting custom admin edits
  const upgradeSettings: Record<string, unknown> = {
    hero_slider_autoplay_ms: 5500,
    academy_logo_id: null,
  };
  const insertSetting = db.prepare(`INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)`);
  for (const [k, v] of Object.entries(upgradeSettings)) {
    insertSetting.run(k, JSON.stringify(v));
  }

  // Gently update old unmodified seed copy mentioning "Children's Fine Arts"
  const oldFooterIntro = JSON.stringify(
    'A peaceful sanctuary in Ariyalur dedicated to Yoga, traditional Silambam, Children’s Fine Arts, and Western Keyboard training.',
  );
  const newFooterIntro = JSON.stringify(
    'A peaceful sanctuary in Ariyalur dedicated to Yoga, traditional Silambam, Thirukkural Learning, Handwriting Development, and Western Keyboard training.',
  );
  db.prepare(`UPDATE site_settings SET value = ? WHERE key = 'footer_intro' AND value = ?`).run(
    newFooterIntro,
    oldFooterIntro,
  );
  const previousSixFooterIntro = JSON.stringify(
    'A peaceful sanctuary in Ariyalur dedicated to Yoga, traditional Silambam, Thirukkural Learning, Handwriting Development, Speech Class, and Western Keyboard training.',
  );
  db.prepare(`UPDATE site_settings SET value = ? WHERE key = 'footer_intro' AND value = ?`).run(
    newFooterIntro,
    previousSixFooterIntro,
  );

  const oldAboutVision = JSON.stringify(
    'To cultivate balanced, resilient, and mindful individuals by making authentic yoga, traditional Silambam, fine arts, and music education accessible to the community.',
  );
  const newAboutVision = JSON.stringify(
    'To cultivate balanced, resilient, and mindful individuals by making authentic yoga, traditional Silambam, Thirukkural wisdom, handwriting, speech, and music education accessible to the community.',
  );
  db.prepare(`UPDATE site_settings SET value = ? WHERE key = 'about_vision' AND value = ?`).run(
    newAboutVision,
    oldAboutVision,
  );

  const oldAboutPhilosophy = JSON.stringify(
    'True wellbeing unites strength with stillness. Every posture in yoga, every footwork pattern in Silambam, every brushstroke in fine arts, and every musical phrase on the keyboard nurtures attention, posture, and inner calm.',
  );
  const newAboutPhilosophy = JSON.stringify(
    'True wellbeing unites strength with stillness. Every posture in yoga, every footwork pattern in Silambam, every Thirukkural couplet, every mindful handwriting stroke, every confident spoken word, and every musical phrase on the keyboard nurtures attention and inner calm.',
  );
  db.prepare(`UPDATE site_settings SET value = ? WHERE key = 'about_philosophy' AND value = ?`).run(
    newAboutPhilosophy,
    oldAboutPhilosophy,
  );

  // 2. Seed editorial media placeholders for the 3 new programs (never touches existing media records)
  const newMediaSeeds = [
    {
      id: 'media-seed-thirukkural',
      title: 'Thirukkural Learning & Tamil Wisdom',
      caption: 'Thirukkural couplets, Tamil literature books, and guided reflection — replace via Admin.',
      alt_text: 'Open Thirukkural book and traditional palm-leaf manuscript illustration',
      category: 'Thirukkural',
      storage_path: 'seed/thirukkural-learning.svg',
      url: '/uploads/seed/thirukkural-learning.svg',
      mime_type: 'image/svg+xml',
      display_order: 8,
      is_featured: 1,
      is_visible: 1,
      is_placeholder: 1,
    },
    {
      id: 'media-seed-handwriting',
      title: 'Handwriting Development Practice',
      caption: 'Structured handwriting notebooks, stroke formation, and writing posture — replace via Admin.',
      alt_text: 'Ruled handwriting practice notebook and pen illustration',
      category: 'Handwriting',
      storage_path: 'seed/handwriting-development.svg',
      url: '/uploads/seed/handwriting-development.svg',
      mime_type: 'image/svg+xml',
      display_order: 9,
      is_featured: 1,
      is_visible: 1,
      is_placeholder: 1,
    },
  ];

  const insertMediaIgnore = db.prepare(
    `INSERT OR IGNORE INTO media_assets
     (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
     VALUES (?, ?, ?, ?, ?, 'local', ?, ?, ?, 0, ?, ?, ?, ?)`,
  );

  for (const m of newMediaSeeds) {
    insertMediaIgnore.run(
      m.id,
      m.title,
      m.caption,
      m.alt_text,
      m.category,
      m.storage_path,
      m.url,
      m.mime_type,
      m.display_order,
      m.is_featured,
      m.is_visible,
      m.is_placeholder,
    );
  }

  // Keep Keyboard seed item neatly mapped to 'Keyboard' category if untouched
  db.prepare(
    `UPDATE media_assets SET category = 'Keyboard' WHERE id = 'media-seed-keyboard' AND category = 'Events'`,
  ).run();

  // 3. Retire Children's Fine Arts from public display & new bookings WITHOUT deleting historical records
  db.prepare(`UPDATE programs SET is_published = 0 WHERE id = 'prog-childrens-fine-arts'`).run();

  // Ensure the 6 active programs exist with concise unified descriptions (incorporating former objectives)
  const activePrograms = [
    {
      id: 'prog-yoga-training',
      slug: 'yoga-training',
      name: 'Yoga Training',
      short_description:
        'Structured asana practice, pranayama, posture awareness, and restorative mindfulness rooted in authentic Indian yoga traditions.',
      full_description:
        'Our Yoga Training program guides learners through foundational yogasana alignment, breath synchronization, and pranayama regulation. Sessions focus on building core stability, balance, mobility, and restorative relaxation in a calm, supportive setting. Participants gain practical tools for everyday physical wellbeing alongside steady guidance for personal or competitive yogasana practice.',
      learning_objectives: [],
      main_image_id: 'media-seed-yoga',
      gallery_image_ids: ['media-seed-yoga', 'media-seed-hero'],
      display_order: 1,
    },
    {
      id: 'prog-silambam-training',
      slug: 'silambam-training',
      name: 'Silambam Training',
      short_description:
        'Classical Tamil bamboo-staff martial art cultivating agility, footwork precision, coordination, and traditional discipline.',
      full_description:
        'Silambam Training introduces students to Tamil Nadu’s traditional bamboo-staff martial art through structured stances, grips, and directional footwork. Practice develops staff control, varied rotation techniques, endurance, and hand-eye coordination. Learners build agility, spatial awareness, and personal discipline rooted in Tamil martial heritage.',
      learning_objectives: [],
      main_image_id: 'media-seed-silambam',
      gallery_image_ids: ['media-seed-silambam'],
      display_order: 2,
    },
    {
      id: 'prog-thirukkural-learning',
      slug: 'thirukkural-learning',
      name: 'Thirukkural Learning',
      short_description:
        'Guided study of Thirukkural (திருக்குறள்), Tamil literary values, memorization, meaning, and everyday ethical wisdom.',
      full_description:
        'Our Thirukkural Learning program introduces learners to Thiruvalluvar’s timeless Tamil classic through clear pronunciation and rhythmic couplet recitation. Sessions explore practical meanings and ethical values across Virtue, Wealth, and Wisdom using structured memory techniques. Students develop an appreciation for Tamil literature alongside thoughtful everyday expression.',
      learning_objectives: [],
      main_image_id: 'media-seed-thirukkural',
      gallery_image_ids: ['media-seed-thirukkural'],
      display_order: 3,
    },
    {
      id: 'prog-handwriting-development',
      slug: 'handwriting-development',
      name: 'Handwriting Development',
      short_description:
        'Methodical handwriting practice using guided notebooks and writing exercises for legibility, spacing, speed, and poise.',
      full_description:
        'Handwriting Development helps learners achieve neat, consistent, and legible penmanship through structured writing practice in guided notebooks. Training emphasizes proper sitting posture, paper alignment, comfortable pen grip, and uniform stroke formation across Tamil and English writing exercises. Regular practice strengthens letter proportion, line spacing, steady writing speed, and calm concentration.',
      learning_objectives: [],
      main_image_id: 'media-seed-handwriting',
      gallery_image_ids: ['media-seed-handwriting'],
      display_order: 4,
    },
    {
      id: 'prog-western-keyboard-training',
      slug: 'western-keyboard-training',
      name: 'Western Keyboard Training',
      short_description:
        'Methodical Western keyboard instruction covering notation, finger technique, rhythm, and graded musical progression.',
      full_description:
        'Our Western Keyboard Training offers methodical instruction in staff notation, rhythm, key signatures, and two-hand finger dexterity. Guided by experience across 8 completed grades in Western keyboard music, students progress through scales, chords, accompaniment, and melodic repertoire. Regular practice builds musical discipline, attentive listening, and joyful fluency.',
      learning_objectives: [],
      main_image_id: 'media-seed-keyboard',
      gallery_image_ids: ['media-seed-keyboard'],
      display_order: 5,
    },
  ];

  const insertProgIgnore = db.prepare(
    `INSERT OR IGNORE INTO programs
     (id, slug, name, short_description, full_description, learning_objectives, suitable_audience, schedule, fee, main_image_id, gallery_image_ids, display_order, is_published)
     VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, 1)`,
  );
  const updateOrderStmt = db.prepare(`UPDATE programs SET display_order = ? WHERE id = ?`);
  // Upgrade existing starter programs that still have non-empty legacy learning_objectives
  const migrateLegacyObjectivesStmt = db.prepare(
    `UPDATE programs
     SET full_description = ?, learning_objectives = '[]', updated_at = datetime('now')
     WHERE id = ? AND learning_objectives != '[]'`,
  );

  for (const p of activePrograms) {
    insertProgIgnore.run(
      p.id,
      p.slug,
      p.name,
      p.short_description,
      p.full_description,
      JSON.stringify(p.learning_objectives),
      p.main_image_id,
      JSON.stringify(p.gallery_image_ids),
      p.display_order,
    );
    updateOrderStmt.run(p.display_order, p.id);
    migrateLegacyObjectivesStmt.run(p.full_description, p.id);
  }

  // 4. Seed / upgrade dedicated Hero Slider assets & six program-specific slides
  //    (kept strictly separate from normal gallery; never touches custom admin-added slides)
  const sliderMedia = [
    {
      id: 'media-slider-seed-1',
      title: 'Hero Slide 1 — Yoga Training',
      url: '/uploads/seed/hero-serenity.jpg',
      storage_path: 'seed/hero-serenity.jpg',
      mime_type: 'image/jpeg',
    },
    {
      id: 'media-slider-seed-2',
      title: 'Hero Slide 2 — Silambam Training',
      url: '/uploads/seed/silambam-training.jpg',
      storage_path: 'seed/silambam-training.jpg',
      mime_type: 'image/jpeg',
    },
    {
      id: 'media-slider-seed-3',
      title: 'Hero Slide 3 — Thirukkural Learning',
      url: '/uploads/seed/thirukkural-learning.svg',
      storage_path: 'seed/thirukkural-learning.svg',
      mime_type: 'image/svg+xml',
    },
    {
      id: 'media-slider-seed-4',
      title: 'Hero Slide 4 — Handwriting Development',
      url: '/uploads/seed/handwriting-development.svg',
      storage_path: 'seed/handwriting-development.svg',
      mime_type: 'image/svg+xml',
    },
    {
      id: 'media-slider-seed-6',
      title: 'Hero Slide 6 — Western Keyboard Training',
      url: '/uploads/seed/keyboard-training.jpg',
      storage_path: 'seed/keyboard-training.jpg',
      mime_type: 'image/jpeg',
    },
  ];

  const upsertSliderMedia = db.prepare(
    `INSERT INTO media_assets
     (id, title, caption, alt_text, category, storage_provider, storage_path, url, mime_type, file_size, display_order, is_featured, is_visible, is_placeholder)
     VALUES (?, ?, '', ?, 'HeroSlider', 'local', ?, ?, ?, 0, ?, 0, 0, 1)
     ON CONFLICT(id) DO UPDATE SET
       title = CASE WHEN is_placeholder = 1 THEN excluded.title ELSE media_assets.title END,
       storage_path = CASE WHEN is_placeholder = 1 THEN excluded.storage_path ELSE media_assets.storage_path END,
       url = CASE WHEN is_placeholder = 1 THEN excluded.url ELSE media_assets.url END,
       mime_type = CASE WHEN is_placeholder = 1 THEN excluded.mime_type ELSE media_assets.mime_type END`,
  );

  for (let i = 0; i < sliderMedia.length; i++) {
    const sm = sliderMedia[i];
    upsertSliderMedia.run(
      sm.id,
      sm.title,
      sm.title,
      sm.storage_path,
      sm.url,
      sm.mime_type,
      100 + i,
    );
  }

  const existingSlidesCount = (
    db.prepare('SELECT COUNT(*) as count FROM hero_slides').get() as { count: number }
  ).count;
  const starterThreeIdsCount = (
    db
      .prepare(
        `SELECT COUNT(*) as count FROM hero_slides WHERE id IN ('slide-seed-1', 'slide-seed-2', 'slide-seed-3')`,
      )
      .get() as { count: number }
  ).count;

  const sixProgramSlides = [
    {
      id: 'slide-seed-1',
      intro_label: 'Yoga Training',
      tamil_name: 'யோகப் பயிற்சி',
      heading: 'Find Your Strength. Discover Your Balance.',
      description:
        'Experience the harmony of body and mind through yoga, mindful movement and traditional practices.',
      desktop_image_id: 'media-slider-seed-1',
      mobile_image_id: null,
      image_position: 'center center',
      primary_cta_text: 'Explore Yoga',
      primary_cta_url: '/programs#yoga-training',
      secondary_cta_text: 'Book a Class',
      secondary_cta_url: '/book?program=prog-yoga-training',
      display_order: 1,
    },
    {
      id: 'slide-seed-2',
      intro_label: 'Silambam Training',
      tamil_name: 'சிலம்பப் பயிற்சி',
      heading: 'Preserve Tradition. Master the Art of Silambam.',
      description:
        'Discover the traditional Tamil martial art of Silambam through movement, discipline and practice.',
      desktop_image_id: 'media-slider-seed-2',
      mobile_image_id: null,
      image_position: 'center center',
      primary_cta_text: 'Explore Silambam',
      primary_cta_url: '/programs#silambam-training',
      secondary_cta_text: 'Book a Class',
      secondary_cta_url: '/book?program=prog-silambam-training',
      display_order: 2,
    },
    {
      id: 'slide-seed-3',
      intro_label: 'Thirukkural Learning',
      tamil_name: 'திருக்குறள் பயிற்சி',
      heading: 'Discover the Wisdom of Thirukkural.',
      description:
        'Explore the timeless teachings of Thiruvalluvar through learning, understanding and Tamil literary appreciation.',
      desktop_image_id: 'media-slider-seed-3',
      mobile_image_id: null,
      image_position: 'center center',
      primary_cta_text: 'Explore Thirukkural',
      primary_cta_url: '/programs#thirukkural-learning',
      secondary_cta_text: 'Book a Class',
      secondary_cta_url: '/book?program=prog-thirukkural-learning',
      display_order: 3,
    },
    {
      id: 'slide-seed-4',
      intro_label: 'Handwriting Development',
      tamil_name: 'கையெழுத்துப் பயிற்சி',
      heading: 'Every Letter Builds Confidence.',
      description:
        'Develop neat, consistent and legible handwriting through structured writing practice.',
      desktop_image_id: 'media-slider-seed-4',
      mobile_image_id: null,
      image_position: 'center center',
      primary_cta_text: 'Explore Handwriting',
      primary_cta_url: '/programs#handwriting-development',
      secondary_cta_text: 'Book a Class',
      secondary_cta_url: '/book?program=prog-handwriting-development',
      display_order: 4,
    },
    {
      id: 'slide-seed-6',
      intro_label: 'Western Keyboard Training',
      tamil_name: 'மேற்கத்திய விசைப்பலகை இசைப் பயிற்சி',
      heading: 'Discover the Joy of Music.',
      description:
        'Explore Western keyboard music through musical notes, structured learning and regular practice.',
      desktop_image_id: 'media-slider-seed-6',
      mobile_image_id: null,
      image_position: 'center center',
      primary_cta_text: 'Explore Keyboard',
      primary_cta_url: '/programs#western-keyboard-training',
      secondary_cta_text: 'Book a Class',
      secondary_cta_url: '/book?program=prog-western-keyboard-training',
      display_order: 6,
    },
  ];

  // Populate the 6 program-specific slides on fresh install OR when upgrading the initial 3-slide starter set
  if (existingSlidesCount === 0 || (existingSlidesCount === 3 && starterThreeIdsCount === 3)) {
    const upsertSlide = db.prepare(
      `INSERT INTO hero_slides
       (id, intro_label, tamil_name, heading, description, desktop_image_id, mobile_image_id, image_position, primary_cta_text, primary_cta_url, secondary_cta_text, secondary_cta_url, display_order, is_active, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published')
       ON CONFLICT(id) DO UPDATE SET
         intro_label = excluded.intro_label,
         tamil_name = excluded.tamil_name,
         heading = excluded.heading,
         description = excluded.description,
         desktop_image_id = excluded.desktop_image_id,
         primary_cta_text = excluded.primary_cta_text,
         primary_cta_url = excluded.primary_cta_url,
         secondary_cta_text = excluded.secondary_cta_text,
         secondary_cta_url = excluded.secondary_cta_url,
         display_order = excluded.display_order,
         updated_at = datetime('now')`,
    );

    for (const s of sixProgramSlides) {
      upsertSlide.run(
        s.id,
        s.intro_label,
        s.tamil_name,
        s.heading,
        s.description,
        s.desktop_image_id,
        s.mobile_image_id,
        s.image_position,
        s.primary_cta_text,
        s.primary_cta_url,
        s.secondary_cta_text,
        s.secondary_cta_url,
        s.display_order,
      );
    }
  } else {
    // Backfill English program label & Tamil program name onto existing starter slides where tamil_name is still empty
    const backfillTamilStmt = db.prepare(
      `UPDATE hero_slides
       SET intro_label = ?, tamil_name = ?, updated_at = datetime('now')
       WHERE id = ? AND tamil_name = ''`,
    );
    for (const s of sixProgramSlides) {
      backfillTamilStmt.run(s.intro_label, s.tamil_name, s.id);
    }
  }

  // 5. Backfill Tamil names on regular programs
  const regularTamilNames: Array<[string, string]> = [
    ['prog-yoga-training', 'யோகப் பயிற்சி'],
    ['prog-silambam-training', 'சிலம்பப் பயிற்சி'],
    ['prog-thirukkural-learning', 'திருக்குறள் பயிற்சி'],
    ['prog-handwriting-development', 'கையெழுத்துப் பயிற்சி'],
    ['prog-western-keyboard-training', 'மேற்கத்திய விசைப்பலகை இசைப் பயிற்சி'],
  ];
  const backfillProgTamil = db.prepare(
    `UPDATE programs SET tamil_name = ? WHERE id = ? AND tamil_name = ''`,
  );
  for (const [pid, tname] of regularTamilNames) {
    backfillProgTamil.run(tname, pid);
  }

  // Permanently remove retired Speech Class program & its hero slide if still present
  db.prepare(`DELETE FROM programs WHERE id = 'prog-speech-class'`).run();
  db.prepare(`DELETE FROM hero_slides WHERE id = 'slide-seed-5'`).run();
  db.prepare(`DELETE FROM media_assets WHERE id IN ('media-seed-speech', 'media-slider-seed-5')`).run();

  // Populate official class schedule timings from the Agilam timetable (one-time migration)
  const timetableApplied = db
    .prepare(`SELECT value FROM site_settings WHERE key = 'schedule_timetable_v1'`)
    .get() as { value: string } | undefined;
  if (!timetableApplied) {
    const programSchedules: Array<[string, string]> = [
      [
        'prog-yoga-training',
        'Morning: Mon – Fri, 6:00 AM – 7:30 AM | Evening: Thu & Sat, 5:30 PM – 7:00 PM',
      ],
      [
        'prog-silambam-training',
        'Morning: Sun, 6:30 AM – 8:00 AM | Evening: Tue, 5:30 PM – 7:00 PM',
      ],
      ['prog-thirukkural-learning', 'Morning: Sun, 12:00 PM – 1:00 PM'],
      [
        'prog-handwriting-development',
        'Morning: Sun, 10:30 AM – 12:00 PM (Drawing & Handwriting) | Evening: Wed, 5:30 PM – 7:00 PM (Drawing)',
      ],
      ['prog-western-keyboard-training', 'Evening: Sun, 5:30 PM – 7:00 PM'],
    ];
    const updateScheduleStmt = db.prepare(
      `UPDATE programs SET schedule = ?, updated_at = datetime('now') WHERE id = ?`,
    );
    for (const [pid, sched] of programSchedules) {
      updateScheduleStmt.run(sched, pid);
    }
    db.prepare(
      `INSERT OR REPLACE INTO site_settings (key, value, updated_at) VALUES ('schedule_timetable_v1', 'true', datetime('now'))`,
    ).run();
  }

  // 6. Seed 4 Seasonal Programs (strictly INACTIVE and UNPUBLISHED by default — completely private until official launch)
  const seasonalMediaSeeds = [
    {
      id: 'media-seasonal-art-craft',
      title: 'Seasonal Placeholder — Art & Craft',
      url: '/uploads/seed/seasonal-art-craft.svg',
      storage_path: 'seed/seasonal-art-craft.svg',
    },
    {
      id: 'media-seasonal-rubiks-cube',
      title: "Seasonal Placeholder — Rubik's Cube",
      url: '/uploads/seed/seasonal-rubiks-cube.svg',
      storage_path: 'seed/seasonal-rubiks-cube.svg',
    },
    {
      id: 'media-seasonal-public-speaking',
      title: 'Seasonal Placeholder — Public Speaking Training',
      url: '/uploads/seed/seasonal-public-speaking.svg',
      storage_path: 'seed/seasonal-public-speaking.svg',
    },
    {
      id: 'media-seasonal-abacus',
      title: 'Seasonal Placeholder — Abacus',
      url: '/uploads/seed/seasonal-abacus.svg',
      storage_path: 'seed/seasonal-abacus.svg',
    },
  ];

  for (let i = 0; i < seasonalMediaSeeds.length; i++) {
    const sm = seasonalMediaSeeds[i];
    insertMediaIgnore.run(
      sm.id,
      sm.title,
      '',
      sm.title,
      'SeasonalPrivate',
      sm.storage_path,
      sm.url,
      'image/svg+xml',
      200 + i,
      0,
      0,
      1,
    );
  }

  const seasonalSeeds = [
    {
      id: 'seasonal-art-craft',
      slug: 'art-and-craft',
      name: 'Art & Craft',
      tamil_name: 'ஓவியம் மற்றும் கைவினைப் பயிற்சி',
      short_description:
        'Creative hands-on art and craft sessions designed to spark imagination, colour sense, and joyful making.',
      full_description:
        'Our Art & Craft seasonal program invites learners to explore drawing, paper crafts, colour expression, and creative projects in a calm, encouraging environment. Guided sessions help participants build patience, fine motor coordination, and creative confidence.',
      main_image_id: 'media-seasonal-art-craft',
      slide_heading: 'Create With Joy. Explore Art & Craft.',
      slide_description:
        'Hands-on drawing, paper craftwork, and creative expression in a welcoming learning setting.',
      slide_primary_cta_text: 'Explore Art & Craft',
      slide_primary_cta_url: '/programs#art-and-craft',
      slide_secondary_cta_text: 'Book a Class',
      slide_secondary_cta_url: '/book?program=seasonal-art-craft',
      display_order: 1,
    },
    {
      id: 'seasonal-rubiks-cube',
      slug: 'rubiks-cube',
      name: "Rubik's Cube",
      tamil_name: 'ரூபிக்ஸ் கியூப் பயிற்சி',
      short_description:
        "Structured Rubik's Cube solving techniques that strengthen spatial reasoning, memory, and focused problem-solving.",
      full_description:
        "Our Rubik's Cube seasonal program guides learners step-by-step from foundational cube notation and layer-by-layer solving to pattern recognition. Regular guided practice nurtures logical thinking, concentration, memory, and patience.",
      main_image_id: 'media-seasonal-rubiks-cube',
      slide_heading: "Think Sharp. Master the Rubik's Cube.",
      slide_description:
        'Step-by-step cube solving sessions that cultivate logic, memory, and focused problem-solving.',
      slide_primary_cta_text: "Explore Rubik's Cube",
      slide_primary_cta_url: '/programs#rubiks-cube',
      slide_secondary_cta_text: 'Book a Class',
      slide_secondary_cta_url: '/book?program=seasonal-rubiks-cube',
      display_order: 2,
    },
    {
      id: 'seasonal-public-speaking',
      slug: 'public-speaking-training',
      name: 'Public Speaking Training',
      tamil_name: 'பொதுப் பேச்சுப் பயிற்சி',
      short_description:
        'Focused seasonal workshop on stage presence, speech structuring, vocal clarity, and confident audience engagement.',
      full_description:
        'Our Public Speaking Training seasonal program helps participants express ideas with clarity, poise, and confidence in front of an audience. Learners practice speech preparation, voice modulation, body language, and supportive stage presentations.',
      main_image_id: 'media-seasonal-public-speaking',
      slide_heading: 'Speak With Clarity. Lead With Confidence.',
      slide_description:
        'Guided stage presentation, voice modulation, and confident communication practice.',
      slide_primary_cta_text: 'Explore Public Speaking',
      slide_primary_cta_url: '/programs#public-speaking-training',
      slide_secondary_cta_text: 'Book a Class',
      slide_secondary_cta_url: '/book?program=seasonal-public-speaking',
      display_order: 3,
    },
    {
      id: 'seasonal-abacus',
      slug: 'abacus',
      name: 'Abacus',
      tamil_name: 'அபாகஸ் பயிற்சி',
      short_description:
        'Foundational abacus bead arithmetic and mental calculation training to build number fluency, speed, and focus.',
      full_description:
        'Our Abacus seasonal program introduces learners to bead-based calculation techniques and visualization exercises for confident arithmetic. Regular guided practice strengthens number sense, concentration, memory, and mental agility.',
      main_image_id: 'media-seasonal-abacus',
      slide_heading: 'Sharpen Focus. Build Numerical Confidence.',
      slide_description:
        'Guided abacus and mental arithmetic practice for focus, memory, and calculation fluency.',
      slide_primary_cta_text: 'Explore Abacus',
      slide_primary_cta_url: '/programs#abacus',
      slide_secondary_cta_text: 'Book a Class',
      slide_secondary_cta_url: '/book?program=seasonal-abacus',
      display_order: 4,
    },
  ];

  const insertSeasonalIgnore = db.prepare(
    `INSERT OR IGNORE INTO programs
     (id, slug, name, tamil_name, program_type, short_description, full_description, learning_objectives, suitable_audience, schedule, fee, start_date, end_date, booking_enabled, is_active, main_image_id, gallery_image_ids, slide_heading, slide_description, slide_desktop_image_id, slide_mobile_image_id, slide_image_position, slide_primary_cta_text, slide_primary_cta_url, slide_secondary_cta_text, slide_secondary_cta_url, slide_duration_ms, display_order, is_published)
     VALUES (?, ?, ?, ?, 'seasonal', ?, ?, '[]', NULL, NULL, NULL, NULL, NULL, 1, 0, ?, '[]', ?, ?, ?, NULL, 'center center', ?, ?, ?, ?, 0, ?, 0)`,
  );

  for (const sp of seasonalSeeds) {
    insertSeasonalIgnore.run(
      sp.id,
      sp.slug,
      sp.name,
      sp.tamil_name,
      sp.short_description,
      sp.full_description,
      sp.main_image_id,
      sp.slide_heading,
      sp.slide_description,
      sp.main_image_id,
      sp.slide_primary_cta_text,
      sp.slide_primary_cta_url,
      sp.slide_secondary_cta_text,
      sp.slide_secondary_cta_url,
      sp.display_order,
    );
  }

  // Safe one-time migration so starter slides inherit the global Admin autoplay interval
  const migratedDuration = db
    .prepare(`SELECT value FROM site_settings WHERE key = 'slides_duration_migrated_v1'`)
    .get();
  if (!migratedDuration) {
    db.prepare(`UPDATE hero_slides SET duration_ms = 0 WHERE duration_ms = 5500`).run();
    db.prepare(
      `INSERT OR IGNORE INTO site_settings (key, value) VALUES ('slides_duration_migrated_v1', 'true')`,
    ).run();
  }

  // Safe one-time migration so existing uploaded gallery photos appear newest-first
  const migratedGalleryOrder = db
    .prepare(`SELECT value FROM site_settings WHERE key = 'gallery_order_newest_v1'`)
    .get();
  if (!migratedGalleryOrder) {
    const existingUploads = db
      .prepare(
        `SELECT id FROM media_assets
         WHERE is_placeholder = 0 AND category NOT IN ('HeroSlider', 'Brand', 'SeasonalPrivate')
         ORDER BY created_at DESC`,
      )
      .all() as Array<{ id: string }>;
    if (existingUploads.length > 0) {
      db.prepare(
        `UPDATE media_assets SET display_order = display_order + ? WHERE is_placeholder = 1`,
      ).run(existingUploads.length);
      const updateOrder = db.prepare(`UPDATE media_assets SET display_order = ? WHERE id = ?`);
      existingUploads.forEach((row, index) => {
        updateOrder.run(index + 1, row.id);
      });
    }
    db.prepare(
      `INSERT OR IGNORE INTO site_settings (key, value) VALUES ('gallery_order_newest_v1', 'true')`,
    ).run();
  }

  // Safe one-time migration so the Contact page map pinpoints Agilam Yoga Centre, Ariyalur
  const migratedMapPin = db
    .prepare(`SELECT value FROM site_settings WHERE key = 'maps_agilam_pin_v1'`)
    .get();
  if (!migratedMapPin) {
    const currentEmbed = db
      .prepare(`SELECT value FROM site_settings WHERE key = 'google_maps_embed_url'`)
      .get() as { value?: string } | undefined;
    if (!currentEmbed?.value || currentEmbed.value.includes('Government+Arts+and+Science')) {
      db.prepare(
        `INSERT INTO site_settings (key, value, updated_at)
         VALUES ('google_maps_embed_url', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      ).run(
        JSON.stringify(
          'https://maps.google.com/maps?q=Agilam+Yoga+Centre,+Ariyalur,+Tamil+Nadu&t=&z=16&ie=UTF8&iwloc=&output=embed',
        ),
      );
    }
    db.prepare(
      `INSERT OR IGNORE INTO site_settings (key, value) VALUES ('maps_agilam_pin_v1', 'true')`,
    ).run();
  }

  // Safe one-time cleanup: Registration & Affiliation is shown inside each existing slide rather than as a separate slide
  const removedRegistrationSlide = db
    .prepare(`SELECT value FROM site_settings WHERE key = 'registration_slide_removed_v1'`)
    .get();
  if (!removedRegistrationSlide) {
    db.prepare(`DELETE FROM hero_slides WHERE id = 'slide-registration-affiliation'`).run();
    db.prepare(
      `INSERT OR IGNORE INTO site_settings (key, value) VALUES ('registration_slide_removed_v1', 'true')`,
    ).run();
  }
}

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseStorageConfigured } from '../config/env.js';

export interface StoredFileResult {
  storageProvider: 'local' | 'supabase';
  storagePath: string;
  url: string;
  mimeType: string;
  fileSize: number;
}

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
};

let supabaseClient: SupabaseClient | null = null;

function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseClient) {
    supabaseClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseClient;
}

export async function ensureUploadDirectories(): Promise<void> {
  await fs.mkdir(path.join(env.uploadsDir, 'seed'), { recursive: true });
  await fs.mkdir(path.join(env.uploadsDir, 'custom'), { recursive: true });
}

export function isAllowedImageMime(mimeType: string): boolean {
  return Object.prototype.hasOwnProperty.call(ALLOWED_MIME_EXTENSIONS, mimeType);
}

function buildSafeFilename(originalName: string, mimeType: string): string {
  const ext = ALLOWED_MIME_EXTENSIONS[mimeType] || '.png';
  const base = path
    .basename(originalName, path.extname(originalName))
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'image';
  const unique = crypto.randomBytes(6).toString('hex');
  return `${Date.now()}-${unique}-${base}${ext}`;
}

export async function saveUploadedImage(file: {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}): Promise<StoredFileResult> {
  if (!isAllowedImageMime(file.mimetype)) {
    throw new Error('Unsupported image format. Allowed formats: JPEG, PNG, WebP, AVIF.');
  }

  const filename = buildSafeFilename(file.originalname, file.mimetype);

  if (isSupabaseStorageConfigured()) {
    const client = getSupabaseAdmin();
    const objectPath = `media/${filename}`;
    const { error } = await client.storage
      .from(env.supabaseStorageBucket)
      .upload(objectPath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }

    const { data: publicUrlData } = client.storage
      .from(env.supabaseStorageBucket)
      .getPublicUrl(objectPath);

    return {
      storageProvider: 'supabase',
      storagePath: objectPath,
      url: publicUrlData.publicUrl,
      mimeType: file.mimetype,
      fileSize: file.size,
    };
  }

  await ensureUploadDirectories();
  const relativePath = `custom/${filename}`;
  const fullPath = path.join(env.uploadsDir, relativePath);
  await fs.writeFile(fullPath, file.buffer);

  return {
    storageProvider: 'local',
    storagePath: relativePath,
    url: `/uploads/${relativePath}`,
    mimeType: file.mimetype,
    fileSize: file.size,
  };
}

export async function deleteStoredImage(
  storageProvider: string,
  storagePath: string,
): Promise<void> {
  if (!storagePath) return;

  if (storageProvider === 'supabase' && isSupabaseStorageConfigured()) {
    const client = getSupabaseAdmin();
    await client.storage.from(env.supabaseStorageBucket).remove([storagePath]).catch(() => undefined);
    return;
  }

  // Only remove user-uploaded custom files on disk; preserve seed assets on disk so reset/reseed stays intact
  if (storageProvider === 'local' && storagePath.startsWith('custom/')) {
    const fullPath = path.join(env.uploadsDir, storagePath);
    await fs.unlink(fullPath).catch(() => undefined);
  }
}

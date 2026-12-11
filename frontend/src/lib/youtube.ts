const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts a validated 11-character YouTube video ID from standard watch,
 * short (youtu.be), shorts, live, or embed URLs. Rejects raw HTML/non-YouTube URLs.
 */
export function extractYouTubeVideoId(rawUrl: string | null | undefined): string | null {
  const input = (rawUrl || '').trim();
  if (!input || input.includes('<') || input.includes('>')) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let candidateId: string | null = null;

  if (host === 'youtu.be') {
    candidateId = parsed.pathname.split('/').filter(Boolean)[0] || null;
  } else if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    if (parsed.pathname === '/watch') {
      candidateId = parsed.searchParams.get('v');
    } else {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        candidateId = parts[1];
      }
    }
  }

  if (!candidateId || !YOUTUBE_ID_REGEX.test(candidateId)) {
    return null;
  }

  return candidateId;
}

/** Builds a safe privacy-enhanced YouTube embed URL (no autoplay). */
export function buildYouTubeEmbedUrl(rawUrl: string | null | undefined): string | null {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) return null;
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
}

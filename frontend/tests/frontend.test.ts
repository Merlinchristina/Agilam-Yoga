import { describe, expect, it } from 'vitest';
import { buildYouTubeEmbedUrl, extractYouTubeVideoId } from '../src/lib/youtube';
import {
  buildBookingWhatsAppMessage,
  buildPublicWhatsAppLink,
  normalizeWhatsAppDigits,
} from '../src/lib/api';

describe('YouTube URL validation & privacy-enhanced embedding', () => {
  it('extracts video IDs from watch, youtu.be, and shorts URLs', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=jbzr9EznciU')).toBe('jbzr9EznciU');
    expect(extractYouTubeVideoId('https://youtu.be/fnpah7SyUbg?si=test')).toBe('fnpah7SyUbg');
    expect(extractYouTubeVideoId('https://www.youtube.com/shorts/jbzr9EznciU')).toBe('jbzr9EznciU');
    expect(buildYouTubeEmbedUrl('https://www.youtube.com/watch?v=jbzr9EznciU')).toBe(
      'https://www.youtube-nocookie.com/embed/jbzr9EznciU?rel=0',
    );
  });

  it('rejects arbitrary HTML iframe strings and non-YouTube URLs', () => {
    expect(extractYouTubeVideoId('<iframe src="https://evil.com"></iframe>')).toBeNull();
    expect(extractYouTubeVideoId('https://example.com/watch?v=jbzr9EznciU')).toBeNull();
    expect(buildYouTubeEmbedUrl('not-a-url')).toBeNull();
  });
});

describe('Frontend Booking WhatsApp URL & Message Formatting', () => {
  it('normalizes 10-digit, leading-zero, and +91 founder phone numbers to 91XXXXXXXXXX', () => {
    expect(normalizeWhatsAppDigits('7708077807')).toBe('917708077807');
    expect(normalizeWhatsAppDigits('07708077807')).toBe('917708077807');
    expect(normalizeWhatsAppDigits('+91 77080 77807')).toBe('917708077807');
  });

  it('generates the exact booking message format', () => {
    const msg = buildBookingWhatsAppMessage({
      name: 'Priya Dharshini',
      phone: '+91 98765 43210',
      program: 'Yoga Training',
      preferredDate: '2026-12-15',
      preferredTime: 'Morning (6:00 AM – 9:00 AM)',
    });

    expect(msg).toBe(
      [
        'Hello Agilam Yoga Centre!',
        '',
        'I would like to book a class.',
        '',
        'Name: Priya Dharshini',
        'Phone: +91 98765 43210',
        'Program: Yoga Training',
        'Preferred Date: 2026-12-15',
        'Preferred Time: Morning (6:00 AM – 9:00 AM)',
        '',
        'Please contact me regarding availability.',
        '',
        'Thank you!',
      ].join('\n'),
    );
  });

  it('builds a valid https://wa.me/91... URL with encodeURIComponent encoding', () => {
    const message = buildBookingWhatsAppMessage({
      name: 'Arun & Co',
      phone: '9876543210',
      program: 'Silambam Training',
      preferredDate: '2026-12-20',
      preferredTime: 'Evening (5:00 PM – 8:00 PM)',
    });

    const clientUrl = buildPublicWhatsAppLink('7708077807', message);
    expect(clientUrl).toBe(`https://wa.me/917708077807?text=${encodeURIComponent(message)}`);
    expect(clientUrl).toContain('Arun%20%26%20Co');
  });
});

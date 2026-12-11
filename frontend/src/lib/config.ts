const rawPublicUrl = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();

/**
 * URL of the customer-facing public website (used by the standalone Admin Portal
 * to link out cleanly across subdomains, e.g. admin.agilamyogacentre.in -> www.agilamyogacentre.in).
 */
export const PUBLIC_SITE_URL = (rawPublicUrl || 'http://localhost:5173').replace(/\/$/, '');

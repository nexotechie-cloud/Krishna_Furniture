/**
 * Temporary frontend-only admin access for local testing.
 * Never enable this flag in a publicly accessible production deployment.
 */
export const isAdminLoginBypassed = import.meta.env.VITE_BYPASS_ADMIN_LOGIN === 'true';

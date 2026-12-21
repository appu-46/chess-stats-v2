// The places people poke at when they're looking for a way in: admin
// panels, config and secret files, source control. Nothing lives at any
// of them here, so whoever goes looking gets rickrolled (ui/Rickroll.tsx)
// instead of the usual not-found page. robots.txt and a comment in
// index.html point the curious at /admin on purpose.

// Matched against the first part of the path, case ignored.
const NOSEY_SEGMENTS = new Set([
  'admin',
  'administrator',
  'wp-admin',
  'wp-login.php',
  'phpmyadmin',
  'cpanel',
  'secret',
  'secrets',
  'private',
  'config',
  'backup',
  '.env',
  '.git',
  '.aws',
])

export const RICKROLL_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'

export function isNoseyPath(pathname: string): boolean {
  const first = pathname.split('/').find(Boolean)?.toLowerCase()
  if (!first) return false
  // admin.php, config.json, backup.zip, .env.local...
  const stem = first.replace(
    /\.(php|json|ya?ml|zip|sql|bak|local|production)$/,
    '',
  )
  return NOSEY_SEGMENTS.has(first) || NOSEY_SEGMENTS.has(stem)
}

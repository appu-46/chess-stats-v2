/// <reference types="node" />
// Runs once a day on Netlify's schedule (no URL; nobody calls it).
//
// Supabase pauses a free project after 7 days without activity, and a
// paused project takes the site's sign-in, favourites and famous players
// down with it until someone restores it by hand. A quiet week is likely
// while the site has few visitors, so this makes one tiny read a day: the
// first row of famous_players, which anyone may read (see its RLS policy
// in supabase/migrations/20261101000000_famous_players.sql).
//
// Uses the same public URL and anon key as the site itself, so it can do
// nothing the site's visitors couldn't. Results show in Netlify's function
// logs; a failure there means the database may be heading for a pause.

export const config = { schedule: '@daily' }

export default async function keepSupabaseAwake() {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error(
      'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not available to functions',
    )
  }

  const response = await fetch(
    `${url}/rest/v1/famous_players?select=username&limit=1`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } },
  )
  if (!response.ok) {
    // Errors from in front of Supabase (e.g. Cloudflare's "521: Web server
    // is down" while a project starts) are whole HTML pages: keep the title.
    const body = await response.text()
    const title = /<title>([^<]*)<\/title>/i.exec(body)?.[1]
    throw new Error(
      `Supabase answered ${response.status}: ${title ?? body.slice(0, 200)}`,
    )
  }
  console.log('Supabase is awake')
}

// Where visitors write with thoughts and criticism. The address is put
// together here, in two pieces, so it isn't a ready string for scrapers to
// pick out of the site's files.
const ADDRESS = ['abhishek.prajapati.dev', 'gmail.com'].join('@')

// A mail link with a subject, so feedback is easy to tell from other mail.
export function contactHref(subject: string) {
  return `mailto:${ADDRESS}?subject=${encodeURIComponent(subject)}`
}

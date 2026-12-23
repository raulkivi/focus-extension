/** Map a YouTube URL to the recommendation surface it shows, or null. */
export function surfaceForUrl(url) {
  let path;
  try {
    path = new URL(url).pathname;
  } catch {
    return null;
  }
  if (path === '/') return 'home';
  if (path === '/results') return 'search';
  if (path === '/watch') return 'watch';
  return null;
}

// Measures how well src/content/selectors.js fits a rendered page. Pure DOM code: unit-tested in jsdom,
// bundled into the real page by live-check.mjs.
import { extractVideo } from '../src/content/extractor.js';
import { readWatchChannel } from '../src/content/pageChannel.js';
import { VIDEO_ITEMS, SHORTS_SHELVES, SURFACE_ROOTS, VIDEO_LINK, CHANNEL_LINK } from '../src/content/selectors.js';

// Ads and not-yet-rendered placeholders legitimately have no readable title or channel.
const MIN_READ_RATIO = 0.8;

const videoId = (link) => new URL(link.getAttribute('href'), 'https://www.youtube.com').searchParams.get('v');

function customElementOf(node) {
  let el = node;
  while (el && !el.localName.includes('-')) el = el.parentElement;
  return el?.localName ?? 'unknown';
}

/** Collect the facts for one surface; `uncovered` lists videos that no VIDEO_ITEMS selector reaches. */
export function sampleSurface(root, surface) {
  const items = [...root.querySelectorAll(VIDEO_ITEMS[surface])];
  const videos = items.map(extractVideo);
  const known = [VIDEO_ITEMS[surface], ...SHORTS_SHELVES.map((s) => s.match)].join(', ');
  const uncovered = new Map();
  for (const container of root.querySelectorAll(SURFACE_ROOTS[surface])) {
    for (const link of container.querySelectorAll(VIDEO_LINK)) {
      const video = videoId(link);
      if (!link.closest(known) && !uncovered.has(video)) uncovered.set(video, { video, element: customElementOf(link) });
    }
  }
  return {
    surface,
    items: items.length,
    withTitle: videos.filter(Boolean).length,
    withChannel: videos.filter((v) => v?.channel).length,
    withChannelLink: items.filter((el) => el.querySelector(CHANNEL_LINK)).length,
    uncovered: [...uncovered.values()],
    ...(surface === 'watch' && { pageChannel: readWatchChannel(root) !== null }),
  };
}

/** Judge a sample. An empty page proves nothing, so it is `inconclusive` rather than `ok`. */
export function assessSample({ items, withTitle, withChannel, uncovered, pageChannel }) {
  if (items === 0 && uncovered.length === 0) {
    return { status: 'inconclusive', problems: ['No videos on the page'] };
  }
  const problems = [];
  for (const [what, count] of [['title', withTitle], ['channel', withChannel]]) {
    if (count < items * MIN_READ_RATIO) problems.push(`The ${what} could be read on only ${count} of ${items} items`);
  }
  if (uncovered.length) {
    const elements = [...new Set(uncovered.map((u) => u.element))].join(', ');
    problems.push(`${uncovered.length} video(s) not matched by VIDEO_ITEMS, inside: ${elements}`);
  }
  if (pageChannel === false) problems.push('The channel of the video being watched could not be read');
  return { status: problems.length ? 'broken' : 'ok', problems };
}

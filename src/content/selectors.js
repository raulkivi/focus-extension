/**
 * Every YouTube DOM selector lives here. When YouTube changes its markup,
 * this is the only file that should need editing.
 */

/** Video items to evaluate, per surface (scoped to that surface's container). */
export const VIDEO_ITEMS = {
  home: 'ytd-browse[page-subtype="home"] ytd-rich-item-renderer',
  search: [
    'ytd-search ytd-video-renderer',
    'ytd-search ytd-item-section-renderer > #contents > yt-lockup-view-model',
  ].join(', '),
  watch: [
    'ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer',
    'ytd-watch-next-secondary-results-renderer yt-lockup-view-model',
  ].join(', '),
};

/**
 * Every ad in the feeds sits in such a slot. The home feed wraps it in an item of its own, which must go with it.
 * Seen on a live home feed (December 2026). For search and the sidebar the name comes from YouTube's page scripts.
 */
export const AD_SLOT = 'ytd-ad-slot-renderer';
export const AD_WRAPPER = 'ytd-rich-item-renderer';

/**
 * Shorts shelves. `hide` is the ancestor to hide when it exists, so the
 * shelf's heading and spacing disappear too.
 */
export const SHORTS_SHELVES = [
  { match: 'ytd-rich-shelf-renderer[is-shorts]', hide: 'ytd-rich-section-renderer' },
  { match: 'ytd-reel-shelf-renderer' },
  { match: 'grid-shelf-view-model' },
];

/**
 * Inside a video item: first non-empty match wins.
 * Lockup classes exist in BEM (`yt-…__title`) and camelCase (`yt…Title`) spellings; YouTube moved to camelCase in 2026.
 */
export const TITLE = [
  '#video-title',
  '.ytLockupMetadataViewModelTitle',
  '.yt-lockup-metadata-view-model__title',
  'h3[title]',
  '#video-title-link[title]',
  '[class*="FeedAdMetadataViewModelHostTextsStyle"][class*="Headline"]', // ads
];
export const CHANNEL = [
  'ytd-channel-name #text',
  '#channel-name #text',
  '.ytContentMetadataViewModelMetadataText',
  '.yt-content-metadata-view-model__metadata-text',
  'ad-details-line-view-model', // the advertiser of an ad
];
/** Search results have it; watch-sidebar lockups do not (checked live, December 2026). */
export const CHANNEL_LINK = 'a[href^="/@"], a[href^="/channel/"]';
/** Watch page: the channel of the video being watched. */
export const WATCH_CHANNEL_LINK = 'ytd-watch-metadata ytd-channel-name a';
export const DESCRIPTION = ['.metadata-snippet-text', '#description-text'];
export const SHORTS_LINK = 'a[href^="/shorts/"], a[href*="youtube.com/shorts/"]';

/**
 * Search: a course or playlist lockup draws a stack above its thumbnail, which then starts STACK_OFFSET_PX below
 * the item's top. A direct child of the item (checked live, December 2026).
 */
export const STACKED_THUMBNAIL = '.ytLockupViewModelCollectionStack2';
export const STACK_OFFSET_PX = 10;

/** Where each surface's videos and ads can appear. */
export const SURFACE_ROOTS = {
  home: 'ytd-browse[page-subtype="home"]',
  search: 'ytd-search',
  watch: 'ytd-watch-next-secondary-results-renderer',
};
export const VIDEO_LINK = 'a[href*="/watch?v="]';

/**
 * YouTube can answer a watch page request with status 200 and a bot check, which never has the AI label (seen live,
 * 2026-12-24, with the typographic apostrophe). The reason is part of the marker because age-restricted videos
 * should have the same status (not checked live). The unescaped quotes keep a title from faking it.
 */
export const BOT_CHECK_MARKERS = ['\u2019', "'"].map(
  (apostrophe) => `"playabilityStatus":{"status":"LOGIN_REQUIRED","reason":"Sign in to confirm you${apostrophe}re not a bot"`,
);

/**
 * A watch page requested with `Accept-Language: WATCH_PAGE_LANGUAGE` contains one of these when YouTube labels the
 * video as made with AI (checked live, 2026-12-23). The label text is localised, hence the fixed request language.
 * Creators' text must not count as the label. Text that contains a marker does not match, because its quotes are escaped
 * inside the page's JSON. Text that is exactly the label does stand alone under `content` (suggested titles, the
 * description), so that marker includes the surrounding `trailingLabel` key, added later from the recorded page and not
 * rechecked live.
 */
export const AI_LABEL_MARKERS = ['"label":"AI: Content was made with AI"', '"trailingLabel":{"content":"Made with AI"'];
export const WATCH_PAGE_LANGUAGE = 'en';

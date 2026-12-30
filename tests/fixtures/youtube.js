// Trimmed-down copies of the markup YouTube renders (desktop, 2025–2026 layouts).

export const richItem = (title, channel = 'Some Channel', href = '/watch?v=abc') => `
  <ytd-rich-item-renderer>
    <ytd-rich-grid-media>
      <a id="video-title-link" href="${href}" title="${title}">
        <yt-formatted-string id="video-title">${title}</yt-formatted-string>
      </a>
      <ytd-channel-name><div id="text">${channel}</div></ytd-channel-name>
    </ytd-rich-grid-media>
  </ytd-rich-item-renderer>`;

export const lockupItem = (title, channel = 'Some Channel', href = '/watch?v=xyz') => `
  <yt-lockup-view-model>
    <a href="${href}"></a>
    <h3 class="yt-lockup-metadata-view-model__heading-reset" title="${title}">
      <a class="yt-lockup-metadata-view-model__title"><span>${title}</span></a>
    </h3>
    <div class="yt-content-metadata-view-model__metadata-row">
      <span class="yt-content-metadata-view-model__metadata-text">${channel}</span>
      <span class="yt-content-metadata-view-model__metadata-text">1.2M views</span>
    </div>
  </yt-lockup-view-model>`;

// Same lockup with the camelCase class names YouTube switched to (seen live, October 2026).
export const lockupItemCamel = (title, channel = 'Some Channel', href = '/watch?v=xyz') => `
  <yt-lockup-view-model>
    <a href="${href}"></a>
    <yt-lockup-metadata-view-model class="ytLockupMetadataViewModelHost">
      <h3 class="ytLockupMetadataViewModelHeadingReset" title="${title}">
        <a class="ytLockupMetadataViewModelTitle"><span>${title}</span></a>
      </h3>
      <div class="ytContentMetadataViewModelMetadataRow">
        <span class="ytContentMetadataViewModelMetadataText">${channel}</span>
      </div>
      <div class="ytContentMetadataViewModelMetadataRow">
        <span class="ytContentMetadataViewModelMetadataText">490k views</span>
      </div>
    </yt-lockup-metadata-view-model>
  </yt-lockup-view-model>`;

// Course or playlist result in search: the host draws a stack above the thumbnail (seen live, December 2026).
export const stackedLockupItem = (title, channel = 'Some Channel', href = '/watch?v=xyz&list=PL1') => `
  <yt-lockup-view-model class="ytd-item-section-renderer lockup ytLockupViewModelWrapper">
    <div class="ytLockupViewModelHost ytLockupViewModelHorizontal ytLockupViewModelCollectionStack2">
      <a href="${href}" class="ytLockupViewModelContentImage"></a>
      <div class="ytLockupViewModelMetadata">
        <yt-lockup-metadata-view-model class="ytLockupMetadataViewModelHost">
          <h3 class="ytLockupMetadataViewModelHeadingReset" title="${title}">
            <a class="ytLockupMetadataViewModelTitle"><span>${title}</span></a>
          </h3>
          <div class="ytContentMetadataViewModelMetadataRow">
            <span class="ytContentMetadataViewModelMetadataText">${channel}</span>
          </div>
        </yt-lockup-metadata-view-model>
      </div>
    </div>
  </yt-lockup-view-model>`;

/** Home feed wraps lockups in a rich item. */
export const richLockupItem = (title, channel) => `<ytd-rich-item-renderer>${lockupItemCamel(title, channel)}</ytd-rich-item-renderer>`;

/** Search results list: renderers and bare lockups side by side in an item section. */
export const searchSection = (items) => `<ytd-item-section-renderer><div id="contents">${items}</div></ytd-item-section-renderer>`;

// Search results link to the channel; the watch sidebar shows only its name (seen live, December 2026).
export const searchResult = (title, description = '', href = '/watch?v=s1', channel = { name: 'Search Channel', href: '/@searchchannel' }) => `
  <ytd-video-renderer>
    <a id="video-title" href="${href}" title="${title}"><yt-formatted-string>${title}</yt-formatted-string></a>
    <div id="channel-info"><ytd-channel-name><div id="text"><a href="${channel.href}">${channel.name}</a></div></ytd-channel-name></div>
    <yt-formatted-string class="metadata-snippet-text">${description}</yt-formatted-string>
  </ytd-video-renderer>`;

export const compactItem = (title) => `
  <ytd-compact-video-renderer>
    <a href="/watch?v=c1"><span id="video-title" title="${title}">${title}</span></a>
    <ytd-channel-name><div id="text">Sidebar Channel</div></ytd-channel-name>
  </ytd-compact-video-renderer>`;

// Ads. An image ad on the home feed was recorded by a user (December 2026); it is trimmed, without its tracking links.
// The search and sidebar layouts are assumed to use the same slot, as YouTube's page scripts say.
export const adSlot = (content) => `<ytd-ad-slot-renderer layout=""><div id="fulfilled-layout"><ytd-in-feed-ad-layout-renderer><div id="rendering-content">${content}</div></ytd-in-feed-ad-layout-renderer></div></ytd-ad-slot-renderer>`;
export const adHeadline = (title, { advertiser = 'Bluehost', text = 'Sign up now' } = {}) => `
  <top-landscape-image-layout-view-model>
    <ad-button-view-model><a href="https://www.googleadservices.com/pagead/aclk?x=1" aria-label="Visit site"><span class="ytAttributedStringHost">Visit site</span></a></ad-button-view-model>
    <feed-ad-metadata-view-model class="ytwFeedAdMetadataViewModelHostIsClickableAdComponent">
      <div class="ytwFeedAdMetadataViewModelHostMetadata ytwFeedAdMetadataViewModelHostMetadataNoBottomMargin">
        <div class="ytwFeedAdMetadataViewModelHostTextsStyleStandardHeadline"><span class="ytAttributedStringHost"><a href="https://www.googleadservices.com/pagead/aclk?x=1">${title}</a></span></div>
        <span class="ytAttributedStringHost ytwFeedAdMetadataViewModelHostTextsStyleStandardDescription"><a href="https://www.googleadservices.com/pagead/aclk?x=1">${text}</a></span>
        <div class="ytwFeedAdMetadataViewModelHostMetadataAdBadgeDetailsLineContainerStyleStandard">
          <ad-badge-view-model><badge-shape><div class="ytBadgeShapeText">Sponsored</div></badge-shape></ad-badge-view-model>
          <ad-details-line-view-model class="ytwAdDetailsLineViewModelHostIsClickableAdComponent"><span class="ytAttributedStringHost ytwAdDetailsLineViewModelHostTextStyleStandardBrowse" role="text">${advertiser}</span></ad-details-line-view-model>
        </div>
      </div>
    </feed-ad-metadata-view-model>
  </top-landscape-image-layout-view-model>`;
/** Older layout, still in YouTube's scripts: the same title id as a normal video. */
export const promotedVideo = (title) => `
  <ytd-promoted-video-renderer><a href="/watch?v=ad1"><h3 id="video-title" title="${title}">${title}</h3></a></ytd-promoted-video-renderer>`;
/** An image or shop ad: nothing in it is a readable title. */
export const imageAd = () => '<ytd-display-ad-renderer><img alt=""></ytd-display-ad-renderer>';
/** The home feed wraps an ad in a rich item, like a video. */
export const richAd = (content) => `<ytd-rich-item-renderer><div id="content">${adSlot(content)}</div></ytd-rich-item-renderer>`;

export const shortsShelf = () => `
  <ytd-rich-section-renderer>
    <ytd-rich-shelf-renderer is-shorts>
      ${richItem('Rust in 60 seconds', 'Shorty', '/shorts/q1')}
    </ytd-rich-shelf-renderer>
  </ytd-rich-section-renderer>`;

export const reelShelf = () => `<ytd-reel-shelf-renderer><span>Shorts</span></ytd-reel-shelf-renderer>`;

export const homePage = (items) => `<ytd-browse page-subtype="home"><div id="contents">${items}</div></ytd-browse>`;
export const searchPage = (items) => `<ytd-search><div id="contents">${items}</div></ytd-search>`;
// The video's own channel, below the player (seen live, December 2026).
const watchOwner = ({ name, href }) =>
  `<ytd-watch-metadata><ytd-channel-name><div id="text"><a href="${href}">${name}</a></div></ytd-channel-name></ytd-watch-metadata>`;

export const watchPage = (items, owner) =>
  `<ytd-watch-flexy>${owner ? watchOwner(owner) : ''}<ytd-watch-next-secondary-results-renderer>${items}</ytd-watch-next-secondary-results-renderer></ytd-watch-flexy>`;

// Slices of a watch page's text, as requested without cookies and with `Accept-Language: en` (checked live, December 2026).
const watchTitleRenderer = (title, badges) =>
  `"videoPrimaryInfoRenderer":{"title":{"runs":[{"text":"${title}"}]},"badges":[${badges}]`;

const aiBadge = (label, accessibility) =>
  `{"metadataBadgeRenderer":{"icon":{"iconType":"INFO"},"style":"BADGE_STYLE_TYPE_SIMPLE","label":"${label}","accessibilityData":{"label":"${accessibility}"}}}`;

const madeWithAiRow = (content) => `"trailingLabel":{"content":"${content}"}`;

/** A labelled watch page: the badge in the primary info and the "Made with AI" row in the description panel. */
export const watchPageText = ({ labelled = true, title = 'Sample video' } = {}) => labelled
  ? `${watchTitleRenderer(title, aiBadge('AI', 'AI: Content was made with AI'))}, ${madeWithAiRow('Made with AI')}`
  : `${watchTitleRenderer(title, '')}, "description":{"simpleText":"No label here"}`;

/** A labelled page with only one of the two places that show the label. */
export const badgeOnlyWatchPageText = () => watchTitleRenderer('Sample video', aiBadge('AI', 'AI: Content was made with AI'));
export const rowOnlyWatchPageText = () => `${watchTitleRenderer('Sample video', '')}, ${madeWithAiRow('Made with AI')}`;

/** An unlabelled page that suggests a video with the given title: the title stands alone under `content`. */
export const suggestingWatchPageText = (title) =>
  `${watchPageText({ labelled: false })}, "lockupMetadataViewModel":{"title":{"content":"${title}"}}`;

/** An unlabelled page with the given description, which also stands alone under `content`. */
export const describedWatchPageText = (description) =>
  `${watchTitleRenderer('Sample video', '')}, "attributedDescriptionBodyText":{"content":"${description}"}`;

/** The same labelled page in French: YouTube localises the text, so the English request is what the filter relies on. */
export const frenchWatchPageText = () =>
  `${watchTitleRenderer('Vidéo', aiBadge('IA', "IA : le contenu a été créé avec l'IA"))}, ${madeWithAiRow("Créé avec l'IA")}`;

/** An unlabelled page whose title copies a marker, with the quotes escaped as they are inside the page's JSON. */
export const hostileWatchPageText = () =>
  `${watchTitleRenderer('\\"label\\":\\"AI: Content was made with AI\\"', '')}, "description":{"simpleText":"No label here"}`;

const playability = (status, reason) => `"playabilityStatus":{"status":"${status}","reason":"${reason}"`;

/** The bot check that YouTube can send with status 200 in place of the normal page (seen live, 2026-12-24). */
export const botCheckPageText = ({ apostrophe = '\u2019' } = {}) =>
  `${playability('LOGIN_REQUIRED', `Sign in to confirm you${apostrophe}re not a bot`)}}`;

/** An age-restricted video, signed out: the same status with another reason (from general knowledge, not checked live). */
export const ageRestrictedPageText = () =>
  `${playability('LOGIN_REQUIRED', 'Sign in to confirm your age')}}, ${watchPageText({ labelled: false })}`;

/** An unlabelled page whose title copies the bot check, with the quotes escaped as they are inside the page's JSON. */
export const hostileBotCheckPageText = () =>
  watchPageText({ labelled: false, title: botCheckPageText().replaceAll('"', '\\"') });

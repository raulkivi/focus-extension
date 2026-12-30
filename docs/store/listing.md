# Chrome Web Store listing

**Last changed:** 2026-12-24 · **Source:** https://github.com/raulkivi/focus-extension

Text to paste into the Developer Dashboard, and what the owner has to decide and do. `tests/store.test.js` checks this
file against `static/manifest.json`, so change both together.

**Decided by the owner on 2026-12-23:** the name is [Focus](#name-decision), this public repository holds the privacy
statement and takes support issues, and the first release is Public.

## Store listing tab

### Name

Comes from the manifest (at most 75 characters).

```text
Focus
```

### Summary

Comes from the manifest's `description` (at most 132 characters).

```text
Hide YouTube recommendations that don't match your focus topics.
```

### Detailed description

```text
Hides recommended videos that don't match the topics you choose, so your YouTube feed stays about what you came for.

Pick ready-made packs such as Chess, Cooking or Guitar, or add your own topic with keywords. A video stays when its title, channel name or description snippet contains one of your keywords. Everything else is hidden.

What you can do
• Filter the home feed, search results and the suggestions beside a video, each with its own switch
• Hide Shorts
• Mark a topic Human-made only to hide its videos that the site labels as made with AI (off by default)
• Always show or always hide a channel, whatever its titles say
• See how many items were hidden, and bring them back dimmed with one click
• Pause for 15 minutes, 1 hour or until tomorrow morning; filtering resumes by itself
• Test a title to see whether it stays, and which keyword matched
• Label each video with the reason it stays or goes (off by default)
• Export and import your setup as a file

How matching works
Matching uses whole words and ignores upper and lower case and accents. It compares words, so a video that uses other words for a subject is hidden until you add those words. Ads in the feeds follow the same rule; ads that play in or around the video are not affected. The mobile site is not supported.

Human-made only topics
The extension hides only videos that carry the site's AI label. An AI video without the label stays. To read the label, it requests the video's watch page, so a video can show briefly before it is hidden.

Optional AI (experimental)
Chrome's built-in AI can check videos that match no keyword and keep the ones that fit a topic. It is off by default, runs on your computer and can be wrong. It needs a computer that supports it and a model of several GB, which Chrome downloads only after you click the button.

Privacy
The extension reads video titles, channel names and description snippets on the page to filter them, inside your browser. While no topic is Human-made only, it makes no network requests of its own. With that switch on, it requests video pages from youtube.com, without cookies or a referrer, for videos that match such a topic, and stores their ids with the answer on your device. Your setup is saved in Chrome's sync storage, so it follows your Chrome profile if Chrome Sync is on.

YouTube is a trademark of Google LLC. This extension is not made or endorsed by Google or YouTube.
```

The spam policy FAQ advises using any one keyword fewer than five times, so "YouTube" appears three times.
"Google Permissions" governs the use of the mark; see the name decision.

### Category

```text
Workflow & Planning
```

"Well-being" is the other category that could fit.

### Language

```text
English
```

### Images

The store icon is `static/icons/icon-128.png`. Upload the screenshots in this order; the first is the most visible.
All show the extension on a mock feed. `npm run store-assets` renders them again.

| File | Size | Shows |
|---|---|---|
| [images/screenshot-1-feed.png](images/screenshot-1-feed.png) | 1280x800 | Filtered feed, focus bar and popup |
| [images/screenshot-2-show-them.png](images/screenshot-2-show-them.png) | 1280x800 | Hidden videos shown dimmed, with the optional labels on |
| [images/screenshot-3-channel.png](images/screenshot-3-channel.png) | 1280x800 | A channel that is always hidden |
| [images/screenshot-4-options.png](images/screenshot-4-options.png) | 1280x800 | Topic cards with keywords, and the title test, enlarged |
| [images/screenshot-5-welcome.png](images/screenshot-5-welcome.png) | 1280x800 | Topic packs on the welcome page |
| [images/promo-small.png](images/promo-small.png) | 440x280 | Small promo tile (optional) |
| [images/promo-marquee.png](images/promo-marquee.png) | 1400x560 | Marquee (optional, used only if the store features the item) |

Checked against the store's image page on 2026-12-23:

- Screenshots: all five are 1280x800 PNG without an alpha channel, full bleed. One is required, five is the maximum.
- The store currently downscales every screenshot to 640x400. Screenshot 4 therefore shows only the topics part of
  the options page, enlarged 1.3 times (owner's decision, 2026-12-23).
- Promo tiles: 440x280 and 1400x560, PNG, both optional.
- Store icon: the page says the 128x128 icon's artwork should be 96x96 with 16 pixels of transparent padding on each
  side. `icon-128.png` has that padding since 0.2.1 (owner's decision, 2026-12-23); `tests/manifest.test.js` checks it.

### Other fields

| Field | Value |
|---|---|
| Homepage URL | `https://github.com/raulkivi/focus-extension` |
| Support URL | `https://github.com/raulkivi/focus-extension/issues` |
| Official URL | Leave empty: the pull-down offers only sites verified in Google Search Console |
| Mature content | No |
| YouTube video link | Leave empty |

## Distribution tab

| Field | Value |
|---|---|
| Visibility | Public, published as soon as the review passes (the owner's decision, confirmed 2026-12-23); Unlisted and Private go through the same review |
| Regions | All regions |
| Paid item | No |

## Test instructions tab

Leave it empty. The store's page says it is only useful when an item needs credentials or a paid account, and it is not
required for publishing. Focus needs neither.

## Privacy tab

### Single purpose

```text
Hide videos on www.youtube.com that do not match the topics and channels the user has chosen, including, for topics the user marks Human-made only, videos that YouTube labels as made with AI.
```

### Justification: `storage`

```text
Saves the user's topics, keywords, channel lists and filter settings with chrome.storage.sync, so they are kept between sessions and follow the user's Chrome profile. For topics marked Human-made only, chrome.storage.local keeps up to 3,000 checked video ids, each with a labelled flag and the day of the check; this is not synced. Nothing else is stored.
```

### Justification: `https://www.youtube.com/*`

This is the content script's match pattern. The dashboard may ask for it as a host permission.

```text
The content script reads the title, channel, description snippet and link of each listed video on the page and hides the ones that do not match the user's topics or channel lists. It also shows a small bar with the number of hidden items and, if the user turns it on, a label on each video with the reason it stays or goes. For a topic the user marks Human-made only, it also requests the watch page of each matching video from the same origin, without cookies or a referrer, to read YouTube's AI label. This is the extension's only purpose and it works only on this site. The match covers the whole site because YouTube moves between the home page, search results and videos without loading a new page.
```

### Remote code

Choose the answer that says you are **not** using remote code. If a reason is asked for:

```text
All JavaScript is bundled in the package. The extension loads no scripts from the network and does not use eval. The extension pages' content security policy allows scripts only from the package. For Human-made only topics, the content script requests watch pages from youtube.com and only searches their text for the AI label; nothing from them is run. The optional AI feature uses the model built into Chrome; its answer is only a topic number and is never run as code.
```

### Data use

Suggested answers. The owner signs these declarations, so check them against the dashboard's own definitions.
The owner chose "No" for web history on 2026-12-23.

| Data type | Answer | Why |
|---|---|---|
| Website content | **Yes** | Titles, channel names, description snippets and video ids are read to filter them. For Human-made only topics, the watch page of a matching video is requested and read, and the video id is stored with the answer on the device. If the user turns on the AI, titles and channel names also go to Chrome's on-device model. A channel's name and handle are saved when the user lists it from the popup, and Chrome Sync may copy them. |
| Web history | No | The current page's path is looked at, to tell page types apart, and is not stored. The stored video ids are of listed videos checked for a Human-made only topic, not of pages the user visited. A check request is sent without a referrer, so it does not carry the current page's address. |
| All other types | No | The code does not read or store them. |

- Google's FAQ says handling must be disclosed even when data stays on the device, so "Yes" for website content is the
  cautious answer. Nothing reaches the developer.
- Google has announced changes to this form for January 2027: an "I do not collect any user data" checkbox, an "Other
  user data" type for data that leaves the device and fits no other type, and a mandatory privacy policy URL. Do not
  tick the first one, because saved topics can leave the device through Chrome Sync. The new type may suit topics and settings.
  The blog post (16 December 2026) names no day: a four-week transition starts when the form changes, and an email
  in January gives the timeline.
- The three certifications (no sale to third parties, no use unrelated to the single purpose, no use for
  creditworthiness or lending) are true of this code. Their exact wording was not checked.

### Privacy policy URL

Works while this repository is public:
`https://github.com/raulkivi/focus-extension/blob/main/docs/store/privacy.md`.

## Name decision

The owner chose **Focus** on 2026-12-23. It replaces "YouTube Focus", which started with Google's trademark; this is not
legal advice.

- Chrome's branding guidelines say not to use a Google trademark, or a confusingly similar one, as the name of an
  extension without Google's written permission. The impersonation policy forbids suggesting that another company made or
  endorses the extension.
- "Focus" contains no Google mark. The summary and description say that the extension works on YouTube, and the
  description carries the trademark attribution.
- **Drawback:** the word is generic. Other extensions use it, so this one is harder to find by name and to tell apart.
  No search for the name in the store or in trademark registers was done.
- If that becomes a problem, "Topic Filter for YouTube™" uses the "for" form that the guidelines allow, and "TopicKeeper"
  has no mark.
- The icon (a white play triangle inside viewfinder brackets on indigo) does not copy YouTube's red logo.

The name appears in `static/`, the popup, the README and this folder; `tests/productName.test.js` and `tests/store.test.js`
keep them in step. The package and the backup format keep the identifier `youtube-focus`, so existing
backups still import. The promo tiles do not show the name.

## Before submitting

**Status:** version 0.2.1 was submitted for review by the owner on 2026-12-23. The store URL is added here once the
item is published.

- [x] Choose the name, and apply it.
- [x] Open the privacy policy URL in a private window, to check that everyone can read it. Checked on 2026-12-23 without
      signing in: the privacy URL, the support URL and the homepage URL all answer.
- [ ] Read Google's Generative AI Prohibited Uses Policy. Chrome's Prompt API documentation asks developers to follow it;
      its wording was not checked.
- [x] Register a [developer account](https://developer.chrome.com/docs/webstore/register) and pay the one-time fee
      (a Google blog post says $5; the dashboard shows the amount).
- [x] Turn on 2-Step Verification for that Google Account; publishing requires it.
- [x] Complete the account details, including the trader or non-trader declaration.
- [x] Set the version in `static/manifest.json`, then run `npm test`, `npm run build && npm run test:e2e` and `npm run zip`.
      Done for 0.2.1 (tag `v0.2.1`): the unit tests and the e2e suite pass.
- [x] Upload the zip in the Developer Dashboard: `youtube-focus-0.2.1.zip` from the
      [0.2.1 release](https://github.com/raulkivi/focus-extension/releases/tag/v0.2.1), which is byte-identical to
      `npm run zip` on that tag. It holds 15 files, with `manifest.json` at the top level.
      From the next version on, upload the zip that CI attaches to the release: see
      [Releasing](../../CONTRIBUTING.md#releasing).
- [x] Paste the texts above, upload the images, and use the repository's issues page as the support link.
- [x] Choose **Public** on the Distribution tab (the owner's decision). Unlisted, which only people with the link can
      open, goes through the same review and stays an option for a trial.
- [x] Read the declarations on the Privacy tab, then submit for review. Leave automatic publishing ticked (the owner's
      decision). Unticking it would let an approved item wait up to 30 days for a manual Publish.

What to expect, from the store's review page (opened 2026-12-23):

- Most reviews finish within a few days; some take up to a few weeks. After three weeks, contact developer support.
- A new developer and a new extension are both named as reasons for a longer review. Focus asks for no broad host
  permission and no sensitive permission, which the page names as the other reasons.
- A new account can publish at most two extensions until it asks for more.

## Sources

Two rounds on 2026-12-23. The first went **through web search summaries only**. In the second, these pages were opened
directly: images, listing information, privacy fields, distribution, publish, register, test instructions, listing
requirements, review process and the December 2026 updates. Still from summaries only, so open them before relying on
the wording: the registration fee's amount, the 2-Step Verification requirement, the trader declaration, the name and
summary limits, and the branding pages.

- [Supplying images](https://developer.chrome.com/docs/webstore/images),
  [listing information](https://developer.chrome.com/docs/webstore/cws-dashboard-listing),
  [listing requirements](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements),
  [best practices](https://developer.chrome.com/docs/webstore/best-practices) (categories)
- [Manifest name](https://developer.chrome.com/docs/extensions/reference/manifest/name) and
  [description](https://developer.chrome.com/docs/extensions/reference/manifest/description) limits
- [Spam policy FAQ](https://developer.chrome.com/docs/webstore/program-policies/spam-faq)
- [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy),
  [user data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq),
  [limited use](https://developer.chrome.com/docs/webstore/program-policies/limited-use),
  [December 2026 updates](https://developer.chrome.com/blog/cws-updates-dec-2026) (changes to the form)
- [Distribution](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution),
  [trader disclosure](https://developer.chrome.com/docs/webstore/program-policies/trader-disclosure)
- [Chrome Web Store branding guidelines](https://developer.chrome.com/docs/webstore/branding),
  [impersonation and intellectual property](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property),
  [YouTube API branding guidelines](https://developers.google.com/youtube/terms/branding-guidelines)

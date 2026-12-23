import { surfaceForUrl } from './page.js';
import { VIDEO_ITEMS, SHORTS_SHELVES } from './selectors.js';
import { extractVideo as defaultExtract } from './extractor.js';
import { videoLabel } from '../core/videoLabel.js';

const NO_LABELS = { apply() {} };

/**
 * Decides which feed items to hide for the current page and applies it.
 *
 * Each scan recomputes the full hidden set from scratch, because YouTube
 * recycles item elements for new videos; this keeps the logic stateless.
 * Collaborators are injected: `hider` (hide/show/hiddenElements), `labeler` (apply),
 * `createPolicy(settings)` (active/decide) and `extract(element)`.
 */
export class FeedFilter {
  constructor({ root, hider, labeler = NO_LABELS, createPolicy, extract = defaultExtract }) {
    this.root = root;
    this.hider = hider;
    this.labeler = labeler;
    this.createPolicy = createPolicy;
    this.extract = extract;
    this.settings = null;
    this.policy = null;
  }

  setSettings(settings) {
    this.settings = settings;
    this.policy = this.createPolicy(settings);
  }

  /** Apply the filter to the page at `url`; returns how many videos and Shorts shelves are hidden. */
  scan(url) {
    const { toHide, shelves, labels } = this.#select(surfaceForUrl(url));
    for (const el of this.hider.hiddenElements(this.root)) {
      if (!toHide.has(el)) this.hider.show(el);
    }
    for (const el of toHide) this.hider.hide(el);
    this.labeler.apply(this.root, labels);
    return { videos: toHide.size - shelves.size, shelves: shelves.size };
  }

  #select(surface) {
    const toHide = new Set();
    const shelves = new Set();
    const labels = new Map();
    const s = this.settings;
    if (!s?.enabled || !surface) return { toHide, shelves, labels };

    if (s.surfaces.shorts) {
      for (const shelf of SHORTS_SHELVES) {
        for (const el of this.root.querySelectorAll(shelf.match)) {
          const outer = (shelf.hide && el.closest(shelf.hide)) || el;
          toHide.add(outer);
          shelves.add(outer);
        }
      }
    }

    const filterVideos = s.surfaces[surface] && (this.policy.active || s.videoLabels);
    if (!filterVideos && !s.surfaces.shorts) return { toHide, shelves, labels };

    for (const el of this.root.querySelectorAll(VIDEO_ITEMS[surface])) {
      // Already hidden along with its container (e.g. a short in a Shorts shelf).
      if ([...shelves].some((shelf) => shelf.contains(el))) continue;
      const video = this.extract(el);
      if (!video) continue;
      const decision = this.#decide(video, filterVideos);
      if (!decision) continue;
      if (!decision.keep) toHide.add(el);
      const label = s.videoLabels && videoLabel(decision, s.topics);
      if (label) labels.set(el, label);
    }
    return { toHide, shelves, labels };
  }

  /** The one decision per video that both hiding and labelling use; null when nothing applies to it. */
  #decide(video, filterVideos) {
    if (this.settings.surfaces.shorts && video.isShort) return { keep: false, reason: 'short' };
    return filterVideos ? this.policy.decide(video) : null;
  }
}

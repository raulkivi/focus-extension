// Welcome page (UX-13): pick packs, add a custom topic, start.
import { HELP_URL } from '../src/ui/help.js';

export async function run(h) {
  await h.setSettings({ topics: [] });
  const welcome = await h.openExt('welcome');
  h.check('welcome: start disabled before a pick', await welcome.locator('#start').isDisabled());
  const help = welcome.locator('.welcome-side a.help-link');
  h.check('welcome help link opens the guide in a new tab', (await help.getAttribute('href')) === HELP_URL
    && (await help.getAttribute('target')) === '_blank' && (await help.getAttribute('rel')).includes('noopener'));
  const title = (selector) => welcome.locator(selector).first().getAttribute('title');
  h.check('welcome Start and Skip have tooltips', !!(await title('#start')) && !!(await title('#skip')));
  h.check('welcome pack card says it adds', (await title('.pack-card >> nth=0')).startsWith('Add the topic'));
  await welcome.click('.pack-card >> text=Guitar');
  h.check('welcome picked card says it removes',
    (await title('.pack-card[aria-pressed="true"]')) === 'Remove Guitar from your picks');
  await welcome.click('.pack-card >> text=Cooking');
  h.check('welcome: start enabled after picks', await welcome.locator('#start').isEnabled());
  await welcome.fill('#custom', 'Woodworking');
  await welcome.click('#custom-form button');
  await welcome.click('#start');
  await welcome.waitForURL('https://www.youtube.com/');
  const saved = await h.getSettings();
  h.check('welcome saves picked packs and custom topic',
    ['Guitar', 'Cooking', 'Woodworking'].every((n) => saved.topics.some((t) => t.name === n)));
  h.check('welcome leaves search off', saved.surfaces.search === false && saved.surfaces.home === true);
  await welcome.close();
}

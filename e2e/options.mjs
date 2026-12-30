// Options page: add topic, duplicate, verdict probe, backup import.
import path from 'node:path';
import { HELP_URL } from '../src/ui/help.js';

export async function run(h) {
  await h.setSettings();
  const options = await h.openExt('options');

  // Placeholders must fit their inputs at every layout width, or the hint is cut off.
  await options.waitForSelector('li.topic');
  const cutOff = [];
  for (const width of [1366, 1000, 700, 400]) {
    await options.setViewportSize({ width, height: 800 });
    cutOff.push(...await options.evaluate((w) => [...document.querySelectorAll('input[placeholder]')].filter((input) => {
      const style = getComputedStyle(input);
      const canvas = document.createElement('canvas').getContext('2d');
      canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return canvas.measureText(input.placeholder).width > room;
    }).map((input) => `${input.id || input.name} at ${w}px`), width));
  }
  await options.setViewportSize({ width: 1280, height: 720 });
  h.check(`options placeholders fit their inputs${cutOff.length ? ` (cut off: ${cutOff.join(', ')})` : ''}`, cutOff.length === 0);
  await options.fill('#add-form input[name=name]', 'Chess');
  await options.fill('#add-form input[name=keywords]', 'openings, endgame');
  await options.click('#add-form button[type=submit]');
  await options.waitForSelector('li.topic >> text=Chess');
  const stored = (await h.getSettings()).topics;
  h.check('options page saves a new topic', stored.some((t) => t.name === 'Chess' && t.keywords.includes('endgame')));
  await options.fill('#add-form input[name=name]', 'chess');
  await options.click('#add-form button[type=submit]');
  h.check('duplicate topic is rejected', (await options.textContent('#add-error')).includes('already'));

  // UX-9: verdict probe
  await options.fill('#probe', 'Endgame tricks');
  const kept = await options.textContent('#verdict');
  h.check('options verdict: kept', kept.includes('Stays in your feed') && kept.includes('“endgame”'));
  await options.fill('#probe', 'Cat fails');
  h.check('options verdict: hidden', (await options.textContent('#verdict')).includes('Hidden'));

  // CH-6: channel lists
  const submit = async (name, rule, handle = '') => {
    await options.fill('#channel-form input[name=name]', name);
    await options.fill('#channel-form input[name=handle]', handle);
    await options.check(`#channel-form input[value=${rule}]`);
    await options.click('#channel-form button[type=submit]');
  };
  await submit('Clickbait TV', 'block', '@ClickbaitTV');
  await options.waitForSelector('#channels-block li >> text=Clickbait TV');
  const [saved] = await h.getChannels();
  h.check('CH-6 saves a channel with its handle', saved.name === 'Clickbait TV' && saved.handle === '@clickbaittv' && saved.rule === 'block');
  await options.fill('#probe', 'Endgame tricks');
  await options.fill('#probe-channel', 'clickbait tv');
  h.check('CH-6 verdict explains a blocked channel', (await options.textContent('#verdict')).includes('You always hide this channel.'));
  await options.fill('#probe-channel', '');
  await submit('Clickbait TV', 'block');
  await options.waitForFunction(() => document.getElementById('channel-error').textContent);
  h.check('CH-6 rejects a duplicate', (await options.textContent('#channel-error')).includes('already on this list'));
  await options.click('#channels-block button:has-text("Show instead")');
  await options.waitForSelector('#channels-allow li >> text=Clickbait TV');
  h.check('CH-6 moves a channel to the other list', (await h.getChannels())[0].rule === 'allow');
  h.check('CH-6 keeps the topics', (await h.getSettings()).topics.some((t) => t.name === 'Chess'));
  await options.click('#channels-allow button[aria-label="Remove Clickbait TV"]');
  await options.waitForFunction(() => !document.querySelector('#channels-allow li:not(.empty)'));
  h.check('CH-6 removes a channel', (await h.getChannels()).length === 0);

  // UX-12b: backup import
  await options.setInputFiles('#import-file', path.resolve('e2e/fixtures/backup.json'));
  await options.waitForFunction(() => document.getElementById('save-error').textContent.includes('Imported'));
  h.check('UX-12b import reports the counts', (await options.textContent('#save-error')) === 'Imported 2, skipped 0');
  const names = (await h.getSettings()).topics.map((t) => t.name);
  h.check('UX-12b import stores the topics', names.includes('Woodturning') && names.includes('Bonsai'));
  // UH-3: help link, tooltips, rule order
  const help = options.locator('.opt-nav a.help-link');
  h.check('options help link opens the guide in a new tab', (await help.getAttribute('href')) === HELP_URL
    && (await help.getAttribute('target')) === '_blank' && (await help.getAttribute('rel')).includes('noopener'));
  const titled = async (selector) => {
    const titles = await options.locator(selector).evaluateAll((els) => els.map((e) => e.title));
    return titles.length > 0 && titles.every((t) => t !== '' && t !== 'undefined');
  };
  for (const selector of ['.topic-head .switch', '.topic-head button.danger', '.chip-remove', '.kw-name',
    '.topic-human .switch', '#surfaces .switch', '#export-topics', '#import-topics', '#ai-download']) {
    h.check(`options ${selector} has a tooltip`, await titled(selector));
  }
  h.check('options lists the five rules in order', (await options.locator('.opt-order li').count()) === 5);

  // UH-3: channel cards are as tall as their content, not as the form beside them
  await submit('Ferris Academy', 'allow');
  await options.waitForSelector('#channels-allow li >> text=Ferris Academy');
  h.check('options channel row buttons have tooltips', await titled('#channels-allow button'));
  const height = async (selector) => (await options.locator(selector).boundingBox()).height;
  const [card, form] = [await height('#channels-allow >> xpath=..'), await height('#channel-form')];
  h.check(`options channel card is as tall as its content (${Math.round(card)} of ${Math.round(form)} px)`, card < form / 2);

  // UH-3: undo after deleting a topic; every topic in turn would do, a middle one also checks the position.
  await options.click('.topic:has(h3:text-is("Woodturning")) .topic-human .switch');
  await options.waitForSelector('.topic-human .switch[aria-checked="true"]');
  const before = (await h.getSettings()).topics;
  await options.click('button[aria-label="Delete topic Woodturning"]');
  await options.waitForSelector('.undo-row >> text=Deleted “Woodturning”');
  h.check('options: deleting a topic offers Undo', (await h.getSettings()).topics.length === before.length - 1);
  await options.click('.undo-row button');
  await options.waitForSelector('.undo-row', { state: 'detached' });
  await options.waitForSelector('button[aria-label="Delete topic Woodturning"]');
  h.check('options: Undo restores the topic with keywords, human-made only and place',
    JSON.stringify((await h.getSettings()).topics) === JSON.stringify(before));

  // UH-3: the offer survives the list becoming empty
  await h.setSettings({ topics: [before[0]] });
  await options.click(`button[aria-label="Delete topic ${before[0].name}"]`);
  await options.waitForSelector('#topic-list .empty');
  await options.click('.undo-row button');
  await options.waitForSelector('li.topic');
  h.check('options: Undo works from an empty topic list', (await h.getSettings()).topics.map((t) => t.name).join() === before[0].name);

  // A backup from someone else must not turn on requests or hide channels unnoticed.
  const shared = { app: 'youtube-focus', version: 1, topics: [{ name: 'Origami', humanOnly: true }], channels: [{ name: 'Paper TV', rule: 'block' }] };
  await options.setInputFiles('#import-file', { name: 'shared.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(shared)) });
  await options.waitForFunction(() => document.getElementById('save-error').textContent.includes('Imported'));
  const report = await options.textContent('#save-error');
  h.check(`import says what it turned on (${report})`, report.startsWith('Imported 2, skipped 0. ')
    && report.includes('1 imported topic is Human-made only') && report.includes('1 imported channel is always hidden'));
  await options.close();
}

// Options page: add topic, duplicate, verdict probe, backup import.
import path from 'node:path';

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
  await options.close();
}

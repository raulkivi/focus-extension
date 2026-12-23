// Welcome page (UX-13): pick packs, add a custom topic, start.
export async function run(h) {
  await h.setSettings({ topics: [] });
  const welcome = await h.openExt('welcome');
  h.check('welcome: start disabled before a pick', await welcome.locator('#start').isDisabled());
  await welcome.click('.pack-card >> text=Guitar');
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

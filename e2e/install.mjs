// A fresh profile opens the welcome page on install.
export async function run(h) {
  const page = await h.installPage();
  await page.waitForURL(/\/welcome\.html$/);
  h.check('install opens the welcome page', page.url().endsWith('/welcome.html'));
  await page.close();
}

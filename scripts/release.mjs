// node scripts/release.mjs v1.2.3: packs dist/ into release/ with a checksum and the release notes.
// Used by .github/workflows/release.yml after a build.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { releaseInfo } from './releaseInfo.js';
import { zipDir } from './zipDir.js';

const tag = process.argv[2] ?? '';
const files = ['package.json', 'package-lock.json', 'dist/manifest.json'];
const versions = Object.fromEntries(files.map((file) => [file, JSON.parse(readFileSync(file, 'utf8')).version]));
const { version, notes } = releaseInfo({ tag, versions, changelog: readFileSync('CHANGELOG.md', 'utf8') });

const name = `youtube-focus-${version}.zip`;
rmSync('release', { recursive: true, force: true });
mkdirSync('release');
zipDir('dist', `release/${name}`);
const sha256 = createHash('sha256').update(readFileSync(`release/${name}`)).digest('hex');
writeFileSync(`release/${name}.sha256`, `${sha256}  ${name}\n`);
writeFileSync('release/notes.md', `${notes}

Install: download \`${name}\`, unzip it, and load the folder in \`chrome://extensions\` with Developer mode on (**Load unpacked**).
`);
console.log(`${sha256}  ${name}`);

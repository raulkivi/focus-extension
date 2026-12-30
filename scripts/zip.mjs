// npm run zip: packs dist/ into youtube-focus.zip.
import { zipDir } from './zipDir.js';

zipDir('dist', 'youtube-focus.zip');
console.log('Packed dist/ into youtube-focus.zip');

/**
 * Checks that a tag such as "v0.3.0" matches the version in every file of `versions` ({ file name: version }), and
 * returns `{ version, notes }`, where notes is that version's section of the changelog. Throws when anything is off.
 */
export function releaseInfo({ tag, versions, changelog }) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error(`"${tag}" is not a release tag such as v1.2.3`);
  const version = tag.slice(1);
  for (const [file, found] of Object.entries(versions)) {
    if (found !== version) throw new Error(`${file} has version ${found}, but the tag is ${tag}`);
  }
  const section = changelog.split(/^## /m).find((part) => part.startsWith(`[${version}]`));
  if (!section) throw new Error(`CHANGELOG.md has no section for ${version}`);
  const notes = section.slice(section.indexOf('\n')).replace(/^\[[^\]]+\]: .*$/gm, '').trim();
  return { version, notes };
}

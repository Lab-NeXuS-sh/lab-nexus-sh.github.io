import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export async function brandIcons(root, logo) {
  const source = fileURLToPath(new URL('.' + logo, root));
  const bytes = await readFile(source);
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const directory = new URL('assets/icons/', root);
  await mkdir(directory, { recursive: true });
  let footer = logo;
  let favicon = logo;
  if (logo.endsWith('.svg') && bytes.includes('class="symbol-ink"')) {
    const svg = bytes.toString('utf8');
    footer = '/assets/icons/nexus-footer.svg';
    favicon = '/assets/icons/nexus-tab.svg';
    await writeFile(new URL('.' + footer, root), svg.replaceAll('class="symbol-ink" stroke="#0C1627"', 'class="symbol-ink" stroke="#FFFFFF"'));
    await writeFile(new URL('.' + favicon, root), svg.replace('</title>', '</title><style>@media (prefers-color-scheme: dark) { .symbol-ink { stroke: white; } }</style>'));
  }
  const tags = [];
  for (const size of [16, 32, 48, 180]) {
    const name = `nexus-${size}.png`;
    const output = fileURLToPath(new URL(name, directory));
    const dimension = String(size);
    if (process.platform === 'darwin') {
      execFileSync('sips', ['-s', 'format', 'png', '-Z', dimension, '--padToHeightWidth', dimension, dimension, source, '--out', output]);
    } else {
      execFileSync('convert', ['-background', 'none', source, '-resize', `${size}x${size}`, '-gravity', 'center', '-extent', `${size}x${size}`, output]);
    }
    tags.push(`<link rel="${size === 180 ? 'apple-touch-icon' : 'icon'}" type="image/png" sizes="${size}x${size}" href="/assets/icons/${name}?v=${version}">`);
  }
  if (logo.toLowerCase().endsWith('.svg')) {
    tags.push(`<link rel="icon" type="image/svg+xml" sizes="any" href="${favicon}?v=${version}">`);
  }
  return { tags: tags.join('\n'), source: `${logo}?v=${version}`, footer: `${footer}?v=${version}` };
}

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => fs.readFileSync(path.join(root, 'src', file), 'utf8');
const artworkBuf = fs.readFileSync(path.join(root, 'src/assets/episodes.webp'));
const artworkBase64 = artworkBuf.toString('base64');

const imagePath = 'assets/episodes.' + createHash('sha256').update(artworkBuf).digest('hex').slice(0,12) + '.webp';
const common = ['data/stage3.js', 'data/stories.js', 'ui/cards.js'];
const pages = [
  ['index', '人生刻度', ['data/stage1.js', 'data/stage2.js', 'data/theater.js',
    ...common, 'engine/diagnosis.js', 'engine/exploration.js', 'engine/storage.js', 'ui/poster.js', 'ui/app.js']],
  ['mirror', '好友360盲测邀请', [...common, 'ui/mirror.js']],
];

for (const dir of ['dist', 'web-dist', 'web-dist/assets']) {
  fs.mkdirSync(path.join(root, dir), { recursive: true });
}

// 线上版将插画作为独立可缓存静态资源，内容变更时更新资源路径
fs.writeFileSync(path.join(root, 'web-dist/'+imagePath), artworkBuf);

const rawCss = ['ui/styles.css', 'ui/illustrated.css'].map(read).join('\n');
const cssOffline = rawCss.replace('../assets/episodes.webp', 'data:image/webp;base64,' + artworkBase64);
const cssOnline = rawCss.replace('../assets/episodes.webp', imagePath);

for (const [page, name, sources] of pages) {
  const js = sources.map((file) => '// ' + file + '\n' + read(file)
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(const|let|var|function|async function)\s+/gm, '$1 ')).join('\n\n');
  const bundle = '(() => {\n"use strict";\n' + js + '\n})();';
  new Script(bundle, { filename: page + '.js' });

  const tpl = read(page + '.html');
  const offlineHtml = tpl
    .replace(/<link rel="stylesheet"[\s\S]*?<\/head>/, () => '<style>' + cssOffline + '</style>\n</head>')
    .replace(/<script type="module"[^>]+><\/script>/, () => '<script>' + bundle + '</script>');
  const onlineHtml = tpl
    .replace(/<link rel="stylesheet"[\s\S]*?<\/head>/, () => '<link rel="preload" as="image" href="'+imagePath+'" />\n<style>' + cssOnline + '</style>\n</head>')
    .replace(/<script type="module"[^>]+><\/script>/, () => '<script>' + bundle + '</script>');

  fs.writeFileSync(path.join(root, 'dist/' + name + '.html'), offlineHtml);
  fs.writeFileSync(path.join(root, 'web-dist/' + page + '.html'), onlineHtml);
  console.log('Built dist/' + name + '.html', Math.round(Buffer.byteLength(offlineHtml) / 1024) + ' KB (offline)');
  console.log('Built web-dist/' + page + '.html', Math.round(Buffer.byteLength(onlineHtml) / 1024) + ' KB (online)');
}
console.log('Built web-dist/'+imagePath, Math.round(artworkBuf.length / 1024) + ' KB');

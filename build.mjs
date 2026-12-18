import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = path.dirname(fileURLToPath(import.meta.url));
const read = file => fs.readFileSync(path.join(root, 'src', file), 'utf8');
const artwork = fs.readFileSync(path.join(root,'src/assets/episodes.webp')).toString('base64');
const common = ['data/stage3.js', 'data/stories.js', 'ui/cards.js'];
const pages = [
  ['index', '人生刻度', ['data/stage1.js', 'data/stage2.js', 'data/theater.js',
    ...common, 'engine/diagnosis.js', 'engine/storage.js', 'ui/app.js']],
  ['mirror', '好友360盲测邀请', [...common, 'ui/mirror.js']],
];
for (const dir of ['dist', 'web-dist']) fs.mkdirSync(path.join(root, dir), { recursive:true });
const css = ['ui/styles.css','ui/illustrated.css'].map(read).join('\n')
  .replace('../assets/episodes.webp', 'data:image/webp;base64,'+artwork);
for (const [page, name, sources] of pages) {
  const js = sources.map(file => '// '+file+'\n'+read(file)
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^export\s+(const|let|var|function|async function)\s+/gm, '$1 ')).join('\n\n');
  const bundle = '(() => {\n"use strict";\n'+js+'\n})();';
  new Script(bundle, { filename: page+'.js' });
  const html = read(page+'.html')
    .replace(/<link rel="stylesheet"[\s\S]*?<\/head>/, () => '<style>'+css+'</style>\n</head>')
    .replace(/<script type="module"[^>]+><\/script>/, () => '<script>'+bundle+'</script>');
  for (const file of ['dist/'+name+'.html','web-dist/'+page+'.html']) {
    fs.writeFileSync(path.join(root,file),html);
    console.log('Built', file, Math.round(Buffer.byteLength(html)/1024)+' KB');
  }
}

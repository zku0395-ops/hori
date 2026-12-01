// img/ の 中の 絵を しらべて、data/img.js を 作り直す：node sukihaku/tools/img_list.js
const fs = require('fs');
const path = require('path');
const IMG = path.join(__dirname, '..', 'img');
const list = [];
const walk = (dir, pre) => fs.readdirSync(dir).sort().forEach(f => {
  const p = path.join(dir, f);
  if (fs.statSync(p).isDirectory()) walk(p, pre + f + '/');
  else if (/\.(webp|png|jpg)$/.test(f)) list.push(pre + f);
});
walk(IMG, '');
const head = `// img/ に ある ChatGPT の 絵の なまえ（ここに ある 絵だけ を よみこみます。ない 絵は 自作の 絵と 絵文字で 出します）
// 絵を 入れたら、ここに なまえを 足します（例：'kancho.webp', 'items/t01.webp'）
// node sukihaku/tools/img_list.js を うごかすと、img/ の 中を 見て この ファイルを 作り直します
`;
fs.writeFileSync(path.join(__dirname, '..', 'data', 'img.js'), head + 'window.SUKIHAKU_IMG = [\n' + list.map(f => `  '${f}',\n`).join('') + '];\n');
console.log(list.length + ' まいの 絵を 書きました');

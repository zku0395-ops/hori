/* かなづかいの くに の ことばの 声（data/kana/voice/）を たしかめて、ある 声の 一覧（data/kana/voice.js）を 作る。
   つかいかた： node hikarinoishi/tools/checkkv.js        … 一覧を 作る
               node hikarinoishi/tools/checkkv.js list   … これから 作る 声の 名前と ことばも 出す（10こずつ）
   声の 名前：k001〜 ＝ ことば（はじめて 出て くる 順）／ b241〜 ＝ 文（もんだいの 番号）。あとから 名前を 変えない。 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'data', 'kana');
const w = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'kana.js'), 'utf8'), { window: w });
const Q = w.KANA_Q, items = [], seen = {};
Q.forEach((r) => { if (r[1] !== 's' && !seen[r[3]]) { seen[r[3]] = 1; items.push(['k' + String(items.length + 1).padStart(3, '0'), r[3] + '。', r[3]]); } });
Q.forEach((r) => { if (r[1] === 's') { const t = r[6].replace('□', r[3]); items.push(['b' + String(r[0]).padStart(3, '0'), t, t]); } });
const vdir = path.join(dir, 'voice');
const have = fs.existsSync(vdir) ? fs.readdirSync(vdir).filter((f) => /^[kb]\d{3}\.(wav|mp3)$/.test(f)) : [];
let ng = 0; const bad = (m) => { ng++; console.log('✖ ' + m); };
const map = {}, names = {};
items.forEach(([id, say]) => { names[id] = 1; const f = have.find((x) => x.split('.')[0] === id); if (f) { if (fs.statSync(path.join(vdir, f)).size < 8000) bad(f + '：小さすぎる（音が 入って いない かも）'); map[say] = f; } });
have.forEach((f) => { if (!names[f.split('.')[0]]) bad(f + '：ことばが ない'); });
// ことばの 絵（data/kana/img/k001.webp …。名前は 声と 同じ 番号）
const idir = path.join(dir, 'img');
const ihave = fs.existsSync(idir) ? fs.readdirSync(idir).filter((f) => /^k\d{3}\.webp$/.test(f)) : [];
const imap = {};
items.forEach(([id, , word]) => { if (id[0] === 'k' && ihave.includes(id + '.webp')) imap[word] = id + '.webp'; });
ihave.forEach((f) => { if (!names[f.split('.')[0]]) bad(f + '：ことばが ない'); });
fs.writeFileSync(path.join(dir, 'voice.js'), '/* tools/checkkv.js が 作る。読み上げる ことば（文）→ 声の ファイル／ことば → 絵の ファイル */\nwindow.KANA_VOICE = ' + JSON.stringify(map) + ';\nwindow.KANA_IMG = ' + JSON.stringify(imap) + ';\n');
console.log('絵 ' + Object.keys(imap).length + 'こ');
console.log('ことば・文 ' + items.length + 'こ ／ 声 ' + Object.keys(map).length + 'こ');
if (process.argv[2] === 'list') {
  const rest = items.filter(([, say]) => !map[say]);
  for (let i = 0; i < rest.length; i += 10) { const g = rest.slice(i, i + 10); console.log(g.map((x) => x[0]).join(',') + '\n  ' + g.map((x) => x[1]).join(' ')); }
}
console.log(ng ? '✖ ' + ng + 'こ' : 'ぜんぶ OK');
process.exit(ng ? 1 : 0);

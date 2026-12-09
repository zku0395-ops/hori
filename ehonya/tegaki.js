/* てがきの よみとり（「ことばの勇者」と 同じ もの）（アプリの中だけで うごく。書いた線は どこにも おくらない）
   しくみ：書いた線を 同じ大きさに そろえ、「どの場所に・どの向きの線が あるか」を数にして、
   見本（tegaki-data.js の ひらがな・カタカナ、tegaki-kanji.js の 1〜6年の漢字。どちらも KanjiVG）と くらべ、にている じゅんに ならべる。
   書き順や 画数が ちがっても よめるように、線の向きと 場所だけを つかう。 */
(function (root) {
  const BOX = 64, DIRS = 4, BLUR = 0.5;
  const GRID_KANA = 10, GRID_KANJI = 14; // 漢字は 線が 多いので、ますを こまかく する

  // 線を ます（64×64）の まん中に、たてよこの 比を たもったまま そろえる
  function normalize(strokes, o) {
    o = o || {};
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    strokes.forEach(s => s.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }));
    const w = Math.max(x1 - x0, 1e-6), h = Math.max(y1 - y0, 1e-6);
    const size = Math.max(w, h), k = 46 / size;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const sl = o.slant || 0, ax = o.ax || 1, ay = o.ay || 1, rot = o.rot || 0;
    const c = Math.cos(rot), sn = Math.sin(rot);
    return strokes.map(s => s.map(p => {
      let x = (p[0] - cx) * k * ax, y = (p[1] - cy) * k * ay;
      x += sl * y;
      return [BOX / 2 + x * c - y * sn, BOX / 2 + x * sn + y * c];
    }));
  }

  // 「場所 × 線の向き」の 数の ならび（かなは 10×10ます、漢字は 14×14ます × 4つの向き）を つくる
  function feature(strokes, o, GRID) {
    GRID = GRID || GRID_KANA; const DIM = GRID * GRID * DIRS;
    const pts = normalize(strokes, o);
    const f = new Float32Array(DIM);
    const cell = BOX / GRID;
    const put = (x, y, d, v) => {
      const gx = x / cell - 0.5, gy = y / cell - 0.5;
      const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const X = ix + a, Y = iy + b; if (X < 0 || Y < 0 || X >= GRID || Y >= GRID) continue;
        const wgt = (a ? fx : 1 - fx) * (b ? fy : 1 - fy);
        const d0 = Math.floor(d), fd = d - d0;
        f[(Y * GRID + X) * DIRS + (d0 % DIRS)] += v * wgt * (1 - fd);
        f[(Y * GRID + X) * DIRS + ((d0 + 1) % DIRS)] += v * wgt * fd;
      }
    };
    pts.forEach(s => {
      if (s.length === 1) { for (let d = 0; d < DIRS; d++) put(s[0][0], s[0][1], d, 0.6); return; }
      for (let i = 1; i < s.length; i++) {
        const ax = s[i - 1][0], ay = s[i - 1][1], dx = s[i][0] - ax, dy = s[i][1] - ay;
        const len = Math.hypot(dx, dy); if (len < 1e-6) continue;
        let ang = Math.atan2(dy, dx); if (ang < 0) ang += Math.PI; if (ang >= Math.PI) ang -= Math.PI;
        const d = ang / Math.PI * DIRS;
        const n = Math.max(1, Math.ceil(len / 1.5));
        for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; put(ax + dx * t, ay + dy * t, d, len / n); }
      }
    });
    // となりの ますにも すこし にじませる（書く場所の ずれに つよくする）
    const g = new Float32Array(DIM);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) for (let d = 0; d < DIRS; d++) {
      let v = 0, wsum = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= GRID || Y >= GRID) continue;
        const wgt = (a ? BLUR : 1) * (b ? BLUR : 1); v += wgt * f[(Y * GRID + X) * DIRS + d]; wsum += wgt;
      }
      g[(y * GRID + x) * DIRS + d] = v / wsum;
    }
    let sum = 0;
    for (let i = 0; i < DIM; i++) { g[i] = Math.sqrt(g[i]); sum += g[i] * g[i]; }
    const nrm = Math.sqrt(sum) || 1;
    for (let i = 0; i < DIM; i++) g[i] /= nrm;
    return g;
  }

  // 見本を すこしずつ かたむけたり のばしたり して ふやす（子どもの 字の くせに 合わせる）
  const VARIANTS = [
    {}, { slant: -0.18 }, { slant: 0.18 }, { ax: 0.8 }, { ay: 0.8 }, { rot: -0.14 }, { rot: 0.14 },
    { ax: 0.85, slant: -0.12 }, { ay: 0.85, rot: 0.1 },
  ];
  const VARIANTS_KANJI = VARIANTS.slice(0, 7);
  // 見本は、つかう 文字の しゅるいごとに、はじめて つかう ときに つくる（漢字は 数が 多いので）
  const TEMPL = {};
  const kindOf = ch => /[\u4e00-\u9fff]/.test(ch) ? 'kanji' : /[\u30a1-\u30fa]/.test(ch) ? 'kata' : ch === 'ー' ? 'both' : 'hira';
  function init(kind) {
    if (TEMPL[kind]) return;
    const list = TEMPL[kind] = [];
    const data = kind === 'kanji' ? root.TEGAKI_KANJI || {} : root.TEGAKI_DATA || {};
    const G = kind === 'kanji' ? GRID_KANJI : GRID_KANA, vs = kind === 'kanji' ? VARIANTS_KANJI : VARIANTS;
    Object.keys(data).forEach(ch => {
      const k = kindOf(ch); if (k !== kind && k !== 'both') return;
      vs.forEach(v => list.push({ ch, f: feature(data[ch], v, G) }));
    });
  }

  const DAKU = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
  const HANDAKU = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' };

  function rank(strokes, kind) {
    init(kind);
    const f = feature(strokes, null, kind === 'kanji' ? GRID_KANJI : GRID_KANA), n = f.length;
    const best = {};
    TEMPL[kind].forEach(t => {
      const tf = t.f; let s = 0; for (let i = 0; i < n; i++) s += f[i] * tf[i];
      if (!(t.ch in best) || s > best[t.ch]) best[t.ch] = s;
    });
    return Object.keys(best).sort((a, b) => best[b] - best[a]).map(ch => ({ ch, score: best[ch] }));
  }
  const bbox = ss => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ss.forEach(s => s.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }));
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }; };
  const plen = s => { let l = 0; for (let i = 1; i < s.length; i++) l += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return l; };

  // さいごに 書いた 右上の 小さな線が ゛（2本）か ゜（まる）かを しらべる
  function findMark(strokes) {
    const n = strokes.length; if (n < 2) return null;
    const all = bbox(strokes), size = Math.max(all.w, all.h, 1e-6);
    const small = s => { const b = bbox([s]);
      return Math.max(b.w, b.h) < 0.33 * size && b.cx > all.x0 + 0.5 * all.w && b.cy < all.y0 + 0.55 * all.h ? b : null; };
    const last = strokes[n - 1], bl = small(last);
    if (!bl) return null;
    const d = Math.max(bl.w, bl.h, 1e-6);
    const gap = Math.hypot(last[0][0] - last[last.length - 1][0], last[0][1] - last[last.length - 1][1]);
    if (plen(last) > 2.2 * d && gap < 0.6 * d) return { type: 'handaku', rest: strokes.slice(0, n - 1) };
    if (n >= 3) { const bp = small(strokes[n - 2]);
      if (bp && Math.hypot(bp.cx - bl.cx, bp.cy - bl.cy) < 0.3 * size) return { type: 'daku', rest: strokes.slice(0, n - 2) }; }
    // 小さな線が 1本だけ：゛を つづけて 書いたのかも しれない（「か」の 点などと まぎらわしい）
    return { type: 'daku', weak: true, rest: strokes.slice(0, n - 1) };
  }

  // strokes: [[ [x,y], … ], …]（1画ごと）。kind: 'hira'（ひらがな）/ 'kata'（カタカナ）/ 'kanji'（1〜6年の漢字）。にている じゅんに 文字を かえす
  function recognize(strokes, max, kind) {
    max = max || 4; kind = kind === 'kata' || kind === 'kanji' ? kind : 'hira';
    strokes = strokes.filter(s => s.length);
    if (!strokes.length) return [];
    const plain = rank(strokes, kind);
    if (kind === 'kanji') return plain.slice(0, max);
    const mark = findMark(strokes);
    if (!mark) return plain.slice(0, max);
    // ゛゜ が あるとき：のこりの線で もとの字を よみ、゛゜を つけた字を 先に 出す
    const map0 = mark.type === 'daku' ? DAKU : HANDAKU;
    const up = c => String.fromCharCode(c.charCodeAt(0) + 0x60), down = c => String.fromCharCode(c.charCodeAt(0) - 0x60);
    const map = kind === 'kata' ? c => (c === 'ウ' && mark.type === 'daku' ? 'ヴ' : map0[down(c)] && up(map0[down(c)])) : c => map0[c];
    const marked = rank(mark.rest, kind).filter(r => map(r.ch)).map(r => ({ ch: map(r.ch), score: r.score }));
    let out;
    if (mark.weak) { // どちらか わからないとき：にている じゅんに まぜる
      out = [plain[0]]; if (marked[0]) out.push(marked[0]);
      out.sort((a, b) => b.score - a.score);
      [plain[1], marked[1], plain[2]].forEach(r => { if (r && out.length < max) out.push(r); });
    } else {
      out = marked.slice(0, max - 1);
      plain.forEach(r => { if (out.length < max) out.push(r); });
    }
    return out;
  }

  root.TEGAKI = { init, recognize, feature };
  if (typeof module !== 'undefined') module.exports = root.TEGAKI;
})(typeof window !== 'undefined' ? window : globalThis);

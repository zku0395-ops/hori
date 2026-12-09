// プリント用の 絵を 作ります（PDF が 大きく なりすぎないように、アプリの 絵を JPEG に します）。
// つかいかた：SHARP_DIR=<sharp を 入れた フォルダ> node ehonyaprint/tools/make-img.js
// ・ehonya/img/ の s21_1.webp … と peta_1.webp から、ehonyaprint/img/ に カラー（◯.jpg）と しろくろ（◯_g.jpg）を 作ります。
// ・アプリの 絵を 直したら、これを 動かしてから make-pdf.js を 動かします。
const fs = require('fs'), path = require('path');
const sharp = require((process.env.SHARP_DIR ? process.env.SHARP_DIR + '/node_modules/' : '') + 'sharp');
const SRC = path.join(__dirname, '..', '..', 'ehonya', 'img'), OUT = path.join(__dirname, '..', 'img');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const files = fs.readdirSync(SRC).filter(f => /^s\d\d_\d\.webp$/.test(f) || f === 'peta_1.webp');
  for (const f of files) {
    const name = f.replace('.webp', ''), buf = fs.readFileSync(path.join(SRC, f));
    const size = name === 'peta_1' ? 240 : 520;
    const base = () => sharp(buf).resize(size, size, { fit: 'contain', background: '#ffffff' }).flatten({ background: '#ffffff' });
    await base().jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, name + '.jpg'));
    await base().grayscale().jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, name + '_g.jpg'));
  }
  console.log('できました：' + files.length + 'まい × 2');
})();

# ChatGPT で 白い 背景に「よこ ○れつ × たて ○だん」で ならべて 作った 絵を、1マスずつ 切りわけて、小さい JPG に します。
# 絵の ない 白い ところ（れつの 間・だんの 間）を さがして 切るので、マスの 大きさが 少し ちがっても 切れます。
# つかいかた：
#   powershell -NoProfile -ExecutionPolicy Bypass -File hikarinoishi\tools\splitgrid.ps1 -Src "C:\...\Downloads\絵.png" -Names "mt001,mt002,…" -OutDir "hikarinoishi\data\maruten\img"
#   -Names … 左上から 右へ、つぎの だんへ の じゅんばん   -Cols・-Rows … れつと だんの 数（はじめは 5×2）  -Size … 長い ほうの 辺（はじめは 360）
param(
  [Parameter(Mandatory = $true)][string]$Src,
  [Parameter(Mandatory = $true)][string]$Names,
  [Parameter(Mandatory = $true)][string]$OutDir,
  [int]$Cols = 5, [int]$Rows = 2, [int]$Size = 360, [int]$Quality = 84
)
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class SplitGrid {
  // ink[y*w+x] = 白で ない
  static bool[] Ink(Bitmap b, out int w, out int h) {
    w = b.Width; h = b.Height; var d = b.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    byte[] px = new byte[d.Stride * h]; Marshal.Copy(d.Scan0, px, 0, px.Length); b.UnlockBits(d);
    bool[] m = new bool[w * h];
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { int i = y * d.Stride + x * 4; m[y * w + x] = px[i + 3] > 20 && (px[i] < 238 || px[i + 1] < 238 || px[i + 2] < 238); }
    return m;
  }
  // 白い 帯の まん中で n こに 分ける（見つからない ときは 等分）
  static int[] Cuts(int[] cnt, int n, int thr) {
    int len = cnt.Length; int[] cuts = new int[n + 1]; cuts[0] = 0; cuts[n] = len;
    for (int k = 1; k < n; k++) {
      int ideal = len * k / n, win = len / (n * 3), best = -1, bestLen = 0;
      int a = Math.Max(1, ideal - win), z = Math.Min(len - 2, ideal + win), run = -1;
      for (int i = a; i <= z + 1; i++) {
        bool white = i <= z && cnt[i] <= thr;
        if (white) { if (run < 0) run = i; }
        else if (run >= 0) { int l = i - run; if (l > bestLen) { bestLen = l; best = run + l / 2; } run = -1; }
      }
      cuts[k] = best >= 0 ? best : ideal;
    }
    return cuts;
  }
  public static string[] Run(string src, string[] names, string outDir, int cols, int rows, int size, long q) {
    var log = new List<string>();
    using (Bitmap s0 = new Bitmap(src)) using (Bitmap b = new Bitmap(s0.Width, s0.Height, PixelFormat.Format32bppArgb)) {
      using (Graphics g0 = Graphics.FromImage(b)) { g0.Clear(Color.White); g0.DrawImage(s0, 0, 0, s0.Width, s0.Height); }
      int w, h; bool[] m = Ink(b, out w, out h);
      int[] rowCnt = new int[h]; for (int y = 0; y < h; y++) { int c = 0; for (int x = 0; x < w; x++) if (m[y * w + x]) c++; rowCnt[y] = c; }
      int[] ry = Cuts(rowCnt, rows, w / 200);
      ImageCodecInfo jpg = null; foreach (var c in ImageCodecInfo.GetImageEncoders()) if (c.MimeType == "image/jpeg") jpg = c;
      var ep = new EncoderParameters(1); ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, q);
      for (int r = 0; r < rows; r++) {
        int y0 = ry[r], y1 = ry[r + 1];
        int[] colCnt = new int[w]; for (int x = 0; x < w; x++) { int c = 0; for (int y = y0; y < y1; y++) if (m[y * w + x]) c++; colCnt[x] = c; }
        int[] cx = Cuts(colCnt, cols, (y1 - y0) / 200);
        for (int k = 0; k < cols; k++) {
          int idx = r * cols + k; if (idx >= names.Length || names[idx] == "") continue;
          int x0 = cx[k], x1 = cx[k + 1], l = x1, t = y1, rr = x0, bb = y0;
          for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) if (m[y * w + x]) { if (x < l) l = x; if (x > rr) rr = x; if (y < t) t = y; if (y > bb) bb = y; }
          if (rr <= l || bb <= t) { log.Add(names[idx] + " : 絵が 見つからない"); continue; }
          int pad = Math.Max(4, (rr - l) / 40); l = Math.Max(x0, l - pad); t = Math.Max(y0, t - pad); rr = Math.Min(x1 - 1, rr + pad); bb = Math.Min(y1 - 1, bb + pad);
          int cw = rr - l + 1, ch = bb - t + 1; double sc = Math.Min(1.0, (double)size / Math.Max(cw, ch)); int ow = Math.Max(1, (int)(cw * sc)), oh = Math.Max(1, (int)(ch * sc));
          using (Bitmap o = new Bitmap(ow, oh, PixelFormat.Format24bppRgb)) {
            using (Graphics g = Graphics.FromImage(o)) { g.Clear(Color.White); g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
              g.DrawImage(b, new Rectangle(0, 0, ow, oh), new Rectangle(l, t, cw, ch), GraphicsUnit.Pixel); }
            o.Save(System.IO.Path.Combine(outDir, names[idx] + ".jpg"), jpg, ep);
          }
          log.Add(names[idx] + " : " + cw + "x" + ch + " -> " + ow + "x" + oh);
        }
      }
    }
    return log.ToArray();
  }
}
"@ -ReferencedAssemblies System.Drawing
if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force $OutDir | Out-Null }
[SplitGrid]::Run((Resolve-Path $Src).Path, $Names.Split(','), (Resolve-Path $OutDir).Path, $Cols, $Rows, $Size, $Quality) | ForEach-Object { $_ }

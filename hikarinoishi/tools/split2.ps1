# マゼンタ（ピンクむらさき）の ベタ塗り 背景で 作った「6ぴきの シート」を、1ぴきずつ すきとおった PNG に して img/ に 入れます。
# マスの 線を またぐ 絵でも、となりと くっついた 絵でも、かたまりごとに 見つけて 切りわけます。
# つかいかた：
#   powershell -NoProfile -ExecutionPolicy Bypass -File hikarinoishi\tools\split2.ps1 -Src "C:\...\Downloads\まもの.png" -Names "mon_2_s1,mon_2_s2,mon_2_s3,mon_2_s4,mon_2_r1,mon_2_s5"
#   -Names … 上の だんの 左から 右、つぎに 下の だんの 左から 右 の じゅんばん（入れない ものは 空に する 例："a,,c"）
param(
  [Parameter(Mandatory = $true)][string]$Src,
  [Parameter(Mandatory = $true)][string]$Names,
  [int]$Max = 512,
  [string]$OutDir = ''
)
if (-not $OutDir) { $OutDir = Join-Path $PSScriptRoot '..\img' }
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.Linq; using System.Runtime.InteropServices;
public static class Split2 {
  static int[] Label(bool[] m, int gw, int gh, out List<int> areas) {
    int[] lab = new int[gw * gh]; int nl = 0; areas = new List<int>(); var q = new Queue<int>();
    for (int i0 = 0; i0 < gw * gh; i0++) if (m[i0] && lab[i0] == 0) {
      nl++; int cnt = 0; lab[i0] = nl; q.Enqueue(i0);
      while (q.Count > 0) { int c = q.Dequeue(); cnt++; int cy = c / gw, cx = c % gw;
        for (int k = 0; k < 4; k++) { int ny = cy + (k==0?-1:k==1?1:0), nx = cx + (k==2?-1:k==3?1:0);
          if (ny>=0&&ny<gh&&nx>=0&&nx<gw) { int ni = ny*gw+nx; if (m[ni] && lab[ni]==0) { lab[ni]=nl; q.Enqueue(ni); } } } }
      areas.Add(cnt);
    }
    return lab;
  }
  public static string[] Run(string src, string[] names, int max, string outDir) {
    var log = new List<string>();
    using (Bitmap s = new Bitmap(src)) using (Bitmap b = new Bitmap(s.Width, s.Height, PixelFormat.Format32bppArgb)) {
      using (Graphics g = Graphics.FromImage(b)) { g.DrawImage(s, 0, 0, s.Width, s.Height); }
      int W = b.Width, H = b.Height;
      BitmapData d = b.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
      int stride = d.Stride; byte[] p = new byte[Math.Abs(stride) * H]; Marshal.Copy(d.Scan0, p, 0, p.Length);
      // 1) マゼンタを すきとおらせる
      for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
        int i = y * stride + x * 4;
        int B = p[i], G = p[i+1], R = p[i+2];
        int m = Math.Min(R, B) - G;
        double a = 1.0 - Math.Max(0.0, Math.Min(1.0, (m - 70) / 90.0));
        if (a < 1.0) { int spill = Math.Max(0, m); double k = 1.0 - a;
          p[i+2] = (byte)Math.Max(0, R - spill * k); p[i] = (byte)Math.Max(0, B - spill * k); }
        p[i+3] = (byte)Math.Round(a * 255);
      }
      // 2) 4ピクセルごとの 地図を つくる
      int S = 4, gw = W / S, gh = H / S; int N = gw * gh;
      bool[] on = new bool[N];
      for (int gy = 0; gy < gh; gy++) for (int gx = 0; gx < gw; gx++) {
        bool any = false;
        for (int yy = 0; yy < S && !any; yy++) for (int xx = 0; xx < S; xx++) { if (p[(gy*S+yy)*stride + (gx*S+xx)*4 + 3] > 60) { any = true; break; } }
        on[gy * gw + gx] = any;
      }
      // 3) すこしずつ けずって、名前の かずだけ「しん」が 見つかる ところを さがす（くっついた 絵を 分ける）
      int want = names.Length; int[] lab = null; List<int> big = null; int usedE = -1;
      bool[] er = (bool[])on.Clone();
      for (int E = 0; E <= 14; E++) {
        if (E > 0) { bool[] nx2 = new bool[N];
          for (int gy = 1; gy < gh-1; gy++) for (int gx = 1; gx < gw-1; gx++) { int i = gy*gw+gx;
            nx2[i] = er[i] && er[i-1] && er[i+1] && er[i-gw] && er[i+gw]; }
          er = nx2; }
        List<int> ar; int[] l2 = Label(er, gw, gh, out ar);
        var cand = Enumerable.Range(1, ar.Count).Where(l => ar[l-1] >= 500).OrderByDescending(l => ar[l-1]).ToList();
        if (cand.Count >= want) { lab = l2; big = cand.Take(want).ToList(); usedE = E; break; }
      }
      if (lab == null) { b.UnlockBits(d); log.Add("★ " + want + " こに 分けられません でした"); return log.ToArray(); }
      log.Add("けずった 回数 " + usedE + (usedE > 0 ? "（くっついた 絵を 分けました）" : ""));
      // 4) 「しん」から ひろげて、絵の ある マスを いちばん ちかい「しん」に わりあてる
      int[] own = new int[N]; var q = new Queue<int>();
      for (int i = 0; i < N; i++) { if (lab[i] != 0 && big.Contains(lab[i])) { own[i] = lab[i]; q.Enqueue(i); } }
      while (q.Count > 0) { int c = q.Dequeue(); int cy = c / gw, cx = c % gw;
        for (int k = 0; k < 4; k++) { int ny = cy + (k==0?-1:k==1?1:0), nx = cx + (k==2?-1:k==3?1:0);
          if (ny>=0&&ny<gh&&nx>=0&&nx<gw) { int ni = ny*gw+nx; if (on[ni] && own[ni]==0) { own[ni]=own[c]; q.Enqueue(ni); } } } }
      // はなれた かけら（羽の 先など）は、ちかくの 絵に くっつける（10マス＝40ピクセル まで）。ふちも 2マス ひろげる
      int[] dist = new int[N]; int[] near = (int[])own.Clone();
      for (int i = 0; i < N; i++) { dist[i] = own[i] != 0 ? 0 : 9999; if (own[i] != 0) q.Enqueue(i); }
      while (q.Count > 0) { int c = q.Dequeue(); if (dist[c] >= 10) continue; int cy = c / gw, cx = c % gw;
        for (int k = 0; k < 4; k++) { int ny = cy + (k==0?-1:k==1?1:0), nx = cx + (k==2?-1:k==3?1:0);
          if (ny>=0&&ny<gh&&nx>=0&&nx<gw) { int ni = ny*gw+nx; if (dist[ni] > dist[c] + 1) { dist[ni] = dist[c] + 1; near[ni] = near[c]; q.Enqueue(ni); } } } }
      List<int> fa; int[] fl = Label(on, gw, gh, out fa);
      var fragOwner = new Dictionary<int, int>();
      for (int i = 0; i < N; i++) if (on[i] && own[i] == 0 && near[i] != 0 && !fragOwner.ContainsKey(fl[i])) fragOwner[fl[i]] = near[i];
      for (int i = 0; i < N; i++) { if (on[i] && own[i] == 0 && fragOwner.ContainsKey(fl[i])) own[i] = fragOwner[fl[i]]; }
      for (int i = 0; i < N; i++) { if (own[i] == 0 && dist[i] <= 2 && near[i] != 0) own[i] = near[i]; }
      // 5) はんいと じゅんばん（上の だん→下の だん、左→右）
      var info = new List<int[]>();
      foreach (int l in big) {
        int mnx = W, mny = H, mxx = -1, mxy = -1;
        for (int gy = 0; gy < gh; gy++) for (int gx = 0; gx < gw; gx++) if (own[gy*gw+gx] == l && on[gy*gw+gx]) {
          mnx = Math.Min(mnx, gx*S); mny = Math.Min(mny, gy*S); mxx = Math.Max(mxx, gx*S+S-1); mxy = Math.Max(mxy, gy*S+S-1); }
        info.Add(new int[] { l, mnx, mny, mxx, mxy });
      }
      var byY = info.OrderBy(a => (a[2] + a[4]) / 2).ToList();
      int rows = want > 3 ? 2 : 1; int perRow = (int)Math.Ceiling(want / (double)rows);
      var ordered = new List<int[]>();
      for (int r = 0; r < rows; r++) ordered.AddRange(byY.Skip(r * perRow).Take(perRow).OrderBy(a => (a[1] + a[3]) / 2));
      // 6) 切りだして 書きだす
      for (int n = 0; n < ordered.Count && n < names.Length; n++) {
        string name = names[n].Trim(); if (name.Length == 0) continue;
        int[] f = ordered[n]; int l = f[0];
        int pad = 8; int x0 = Math.Max(0, f[1]-pad), y0 = Math.Max(0, f[2]-pad), x1 = Math.Min(W-1, f[3]+pad), y1 = Math.Min(H-1, f[4]+pad);
        int w = x1-x0+1, h = y1-y0+1;
        using (Bitmap c = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
          BitmapData cd = c.LockBits(new Rectangle(0,0,w,h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
          byte[] cp = new byte[Math.Abs(cd.Stride) * h];
          for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int sx = x0 + x, sy = y0 + y; int gi = (sy / S) * gw + (sx / S);
            if (gi < N && own[gi] == l) { int si = sy*stride + sx*4, di = y*cd.Stride + x*4; cp[di]=p[si]; cp[di+1]=p[si+1]; cp[di+2]=p[si+2]; cp[di+3]=p[si+3]; }
          }
          Marshal.Copy(cp, 0, cd.Scan0, cp.Length); c.UnlockBits(cd);
          int side = Math.Max(w, h); int size = Math.Min(max, side); double sc = (double)size / side;
          using (Bitmap o = new Bitmap(size, size, PixelFormat.Format32bppArgb)) using (Graphics g2 = Graphics.FromImage(o)) {
            g2.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
            g2.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
            g2.Clear(Color.Transparent);
            float dw = (float)(w * sc), dh = (float)(h * sc);
            g2.DrawImage(c, new RectangleF((size - dw) / 2f, size - dh, dw, dh), new RectangleF(0, 0, w, h), GraphicsUnit.Pixel);
            string path = System.IO.Path.Combine(outDir, name + ".png");
            o.Save(path, ImageFormat.Png);
            log.Add(name + "  " + size + "x" + size + "  " + (new System.IO.FileInfo(path).Length / 1024) + " KB");
          }
        }
      }
      b.UnlockBits(d);
    }
    return log.ToArray();
  }
}
"@ -ReferencedAssemblies System.Drawing, System.Core
[Split2]::Run($Src, $Names.Split(','), $Max, (Resolve-Path $OutDir).Path) | ForEach-Object { Write-Output $_ }

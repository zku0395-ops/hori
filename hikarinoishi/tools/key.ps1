# マゼンタ（ピンクむらさき）の ベタ塗り 背景の 絵を、背景が すきとおった PNG に します。
# つかいかた： powershell -NoProfile -ExecutionPolicy Bypass -File hikarinoishi\tools\key.ps1 -Src "C:\...\Downloads\まもの.png" -Out "C:\...\keyed.png"
param([Parameter(Mandatory = $true)][string]$Src, [Parameter(Mandatory = $true)][string]$Out)
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class MagentaKey {
  public static void Run(string src, string dst) {
    using (Bitmap s = new Bitmap(src)) using (Bitmap b = new Bitmap(s.Width, s.Height, PixelFormat.Format32bppArgb)) {
      using (Graphics g = Graphics.FromImage(b)) { g.DrawImage(s, 0, 0, s.Width, s.Height); }
      BitmapData d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
      int n = Math.Abs(d.Stride) * b.Height; byte[] p = new byte[n]; Marshal.Copy(d.Scan0, p, 0, n);
      for (int i = 0; i < n; i += 4) {
        int B = p[i], G = p[i+1], R = p[i+2];
        int m = Math.Min(R, B) - G;
        double a = 1.0 - Math.Max(0.0, Math.Min(1.0, (m - 70) / 90.0));
        if (a < 1.0) {
          int spill = Math.Max(0, m);
          double k = 1.0 - a;
          int r2 = (int)Math.Max(0, R - spill * k), b2 = (int)Math.Max(0, B - spill * k);
          p[i] = (byte)b2; p[i+2] = (byte)r2;
        }
        p[i+3] = (byte)Math.Round(a * 255);
      }
      Marshal.Copy(p, 0, d.Scan0, n); b.UnlockBits(d);
      b.Save(dst, ImageFormat.Png);
    }
  }
}
"@ -ReferencedAssemblies System.Drawing
[MagentaKey]::Run($Src, $Out)
Write-Output "ok: $Out"

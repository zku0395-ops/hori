# 切りわけた 絵に 入った、となりの 絵の かけらを けします（すきとおった すきまで はなれた、小さい ほうの かたまりを けす）。
# つかいかた： powershell -NoProfile -ExecutionPolicy Bypass -File hikarinoishi\tools\clean.ps1 -Names "buddy_okami,mon_s2"
param([Parameter(Mandatory = $true)][string]$Names)
Add-Type -AssemblyName System.Drawing
foreach ($name in $Names.Split(',')) {
  $path = Join-Path $PSScriptRoot ("..\img\" + $name.Trim() + ".png")
  $src = [System.Drawing.Bitmap]::FromFile($path)
  $bmp = New-Object System.Drawing.Bitmap $src
  $src.Dispose()
  $w = $bmp.Width; $h = $bmp.Height
  foreach ($axis in 'x', 'y') {
    $n = if ($axis -eq 'x') { $w } else { $h }
    $m = if ($axis -eq 'x') { $h } else { $w }
    $cnt = New-Object int[] $n
    for ($i = 0; $i -lt $n; $i++) { for ($j = 0; $j -lt $m; $j += 2) {
      $a = if ($axis -eq 'x') { $bmp.GetPixel($i, $j).A } else { $bmp.GetPixel($j, $i).A }
      if ($a -gt 40) { $cnt[$i]++ } } }
    # つづいて いる かたまりを さがし、いちばん 大きい ものだけ のこす
    $runs = @(); $s = -1; $sum = 0
    for ($i = 0; $i -le $n; $i++) {
      $on = ($i -lt $n) -and ($cnt[$i] -gt 0)
      if ($on) { if ($s -lt 0) { $s = $i; $sum = 0 }; $sum += $cnt[$i] }
      elseif ($s -ge 0) { $runs += , @($s, ($i - 1), $sum); $s = -1 }
    }
    if ($runs.Count -gt 1) {
      $best = $runs | Sort-Object { $_[2] } -Descending | Select-Object -First 1
      $clear = [System.Drawing.Color]::FromArgb(0, 0, 0, 0)
      for ($i = 0; $i -lt $n; $i++) { if ($i -lt $best[0] -or $i -gt $best[1]) { for ($j = 0; $j -lt $m; $j++) {
        if ($axis -eq 'x') { $bmp.SetPixel($i, $j, $clear) } else { $bmp.SetPixel($j, $i, $clear) } } } }
      Write-Output "$name : $axis の かけらを けしました"
    }
  }
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

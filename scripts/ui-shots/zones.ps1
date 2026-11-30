param([string]$Png = "$env:TEMP\tns-shots\shot.png")

# Средние RGB по зонам окна — диагностика «что где не так» по скриншоту.
# Использование: .\scripts\ui-shots\zones.ps1 -Png "$env:TEMP\tns-shots\stage1.png"

Add-Type -AssemblyName System.Drawing
$bmp = [System.Drawing.Bitmap]::FromFile($Png)

function Zone($name, $x0, $y0, $x1, $y1) {
  $r = 0; $g = 0; $b = 0; $n = 0
  for ($y = $y0; $y -lt $y1; $y += 6) {
    for ($x = $x0; $x -lt $x1; $x += 6) {
      $c = $bmp.GetPixel($x, $y)
      $r += $c.R; $g += $c.G; $b += $c.B; $n++
    }
  }
  Write-Output ("{0,-22} mean RGB {1},{2},{3} (n={4})" -f $name, [int]($r / $n), [int]($g / $n), [int]($b / $n), $n)
}

Zone "titlebar" 100 5 1180 40
Zone "pipeline strip" 100 60 1180 90
Zone "settings center" 300 200 900 380
Zone "left margin" 5 200 30 500
Zone "right margin" 1250 200 1275 500
Zone "bottom edge" 300 830 1000 870

$c1 = $bmp.GetPixel(640, 440)
$c2 = $bmp.GetPixel(50, 700)
$c3 = $bmp.GetPixel(1150, 200)
Write-Output ("center(640,440): {0},{1},{2}" -f $c1.R, $c1.G, $c1.B)
Write-Output ("leftboard(50,700): {0},{1},{2}" -f $c2.R, $c2.G, $c2.B)
Write-Output ("rightboard(1150,200): {0},{1},{2}" -f $c3.R, $c3.G, $c3.B)
$bmp.Dispose()

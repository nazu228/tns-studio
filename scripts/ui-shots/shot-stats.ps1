param(
  [string]$Name = "shot",
  [string]$OutDir = "$env:TEMP\tns-shots"
)

# Снимок окна TNS Studio + пиксельная статистика (верификация UI без глаз).
# Использование: .\scripts\ui-shots\shot-stats.ps1 -Name my-check
# Требует ЗАПУЩЕННОЕ окно приложения (npx tauri dev).

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class WinRect {
  [DllImport("user32.dll")]
  public static extern bool GetWindowRect(IntPtr h, out RECT r);
  public struct RECT { public int L, T, R, B; }
}
"@

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$p = Get-Process | Where-Object { $_.ProcessName -like "*tns*" -and $_.MainWindowTitle -ne "" } | Select-Object -First 1
if (-not $p) { Write-Output "NO WINDOW (приложение не запущено)"; exit 1 }

$rect = New-Object WinRect+RECT
[WinRect]::GetWindowRect($p.MainWindowHandle, [ref]$rect) | Out-Null
$w = $rect.R - $rect.L
$h = $rect.B - $rect.T
if ($w -le 0 -or $h -le 0) { Write-Output "BAD RECT $w x $h"; exit 1 }

$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$full = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$g = [System.Drawing.Graphics]::FromImage($full)
$g.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
$g.Dispose()

$crop = New-Object System.Drawing.Bitmap($w, $h)
$g2 = [System.Drawing.Graphics]::FromImage($crop)
$g2.DrawImage($full, (New-Object System.Drawing.Rectangle(0, 0, $w, $h)), (New-Object System.Drawing.Rectangle($rect.L, $rect.T, $w, $h)), [System.Drawing.GraphicsUnit]::Pixel)
$g2.Dispose()
$full.Dispose()

$file = Join-Path $OutDir "$Name.png"
$crop.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)

# Статистика: светлые/тёмные пиксели + присутствие циана (акценты) и меди (дорожки)
$cyan = 0; $copper = 0; $dark = 0; $bright = 0; $n = 0
for ($y = 0; $y -lt $h; $y += 4) {
  for ($x = 0; $x -lt $w; $x += 4) {
    $c = $crop.GetPixel($x, $y)
    $n++
    if ($c.B -gt 150 -and $c.G -gt 130 -and $c.R -lt 110) { $cyan++ }
    if ($c.R -gt 140 -and $c.G -gt 80 -and $c.G -lt 185 -and $c.B -lt 110) { $copper++ }
    if (($c.R + $c.G + $c.B) -lt 150) { $dark++ }
    if (($c.R + $c.G + $c.B) -gt 500) { $bright++ }
  }
}
$crop.Dispose()

Write-Output "FILE=$file SIZE=${w}x${h}"
Write-Output ("samples={0} cyan%={1} copper%={2} dark%={3} bright%={4}" -f $n, [math]::Round(100 * $cyan / $n, 2), [math]::Round(100 * $copper / $n, 2), [math]::Round(100 * $dark / $n, 2), [math]::Round(100 * $bright / $n, 2))

# .NET System.Drawing 기반 OG 카드(1200x630) 및 앱 아이콘 3종(192, 512, 180) 자체 렌더링
# 사용법:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\gen-brand-assets.ps1 -Title "My Web App" -Subtitle "Zero-dependency modular web app" -AccentHex "#2563EB"
param(
  [string]$Title = "My Web App",
  [string]$Subtitle = "Zero-dependency modular web app",
  [string]$AccentHex = "#2563EB",
  [string]$BgHex = "#0F172A",
  [string]$BadgeText = ""
)

Add-Type -AssemblyName System.Drawing

$rootDir = Split-Path -Parent $PSScriptRoot
$accent = [System.Drawing.ColorTranslator]::FromHtml($AccentHex)
$bg = [System.Drawing.ColorTranslator]::FromHtml($BgHex)
$white = [System.Drawing.Color]::White
$muted = [System.Drawing.Color]::FromArgb(203, 213, 225)

if (-not $BadgeText) {
  $clean = ($Title -replace '[^A-Za-z0-9가-힣]', '')
  $BadgeText = if ($clean.Length -ge 1) { $clean.Substring(0, 1).ToUpper() } else { "A" }
}

function New-RoundedRectPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function Save-AppIcon([int]$size, [string]$outFile) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.Clear([System.Drawing.Color]::Transparent)

  $rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
  $path = New-RoundedRectPath 0 0 $size $size ([float]($size * 0.22))
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $accent, $bg, 45)
  $g.FillPath($grad, $path)

  $font = New-Object System.Drawing.Font("Malgun Gothic", [float]($size * 0.44), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $brush = New-Object System.Drawing.SolidBrush($white)
  $g.DrawString($BadgeText, $font, $brush, [System.Drawing.RectangleF]::new(0, [float]($size * 0.03), $size, $size), $sf)

  $bmp.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $brush.Dispose(); $sf.Dispose(); $font.Dispose(); $grad.Dispose(); $path.Dispose(); $g.Dispose(); $bmp.Dispose()
}

function Save-OgCard([string]$outFile) {
  $w = 1200; $h = 630
  $bmp = New-Object System.Drawing.Bitmap($w, $h)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

  $rect = New-Object System.Drawing.Rectangle(0, 0, $w, $h)
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $bg, [System.Drawing.Color]::FromArgb(30, 41, 59), 30)
  $g.FillRectangle($bgBrush, $rect)

  # 좌측 포인트 바
  $accentBrush = New-Object System.Drawing.SolidBrush($accent)
  $g.FillRectangle($accentBrush, 0, 0, 18, $h)

  # 배지 박스
  $badgePath = New-RoundedRectPath 96 150 96 96 22
  $g.FillPath($accentBrush, $badgePath)
  $badgeFont = New-Object System.Drawing.Font("Malgun Gothic", 46, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $sfCenter = New-Object System.Drawing.StringFormat
  $sfCenter.Alignment = [System.Drawing.StringAlignment]::Center
  $sfCenter.LineAlignment = [System.Drawing.StringAlignment]::Center
  $whiteBrush = New-Object System.Drawing.SolidBrush($white)
  $g.DrawString($BadgeText, $badgeFont, $whiteBrush, [System.Drawing.RectangleF]::new(96, 154, 96, 96), $sfCenter)

  # 타이틀 & 서브타이틀
  $titleFont = New-Object System.Drawing.Font("Malgun Gothic", 68, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $subFont = New-Object System.Drawing.Font("Malgun Gothic", 30, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
  $mutedBrush = New-Object System.Drawing.SolidBrush($muted)
  $g.DrawString($Title, $titleFont, $whiteBrush, [System.Drawing.RectangleF]::new(96, 286, 1020, 110))
  $g.DrawString($Subtitle, $subFont, $mutedBrush, [System.Drawing.RectangleF]::new(98, 404, 1020, 96))

  $bmp.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $mutedBrush.Dispose(); $subFont.Dispose(); $titleFont.Dispose(); $whiteBrush.Dispose(); $sfCenter.Dispose(); $badgeFont.Dispose(); $badgePath.Dispose(); $accentBrush.Dispose(); $bgBrush.Dispose(); $g.Dispose(); $bmp.Dispose()
}

Save-AppIcon 192 (Join-Path $rootDir "icon-192.png")
Save-AppIcon 512 (Join-Path $rootDir "icon-512.png")
Save-AppIcon 180 (Join-Path $rootDir "apple-touch-icon.png")
Save-OgCard (Join-Path $rootDir "og-card.png")

Write-Host "[brand-assets] icon-192.png, icon-512.png, apple-touch-icon.png, og-card.png 생성 완료"

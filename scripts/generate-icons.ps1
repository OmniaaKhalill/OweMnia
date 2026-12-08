# Generates the PWA PNG icons with System.Drawing (Windows).
# Run from the repository root: powershell -ExecutionPolicy Bypass -File scripts/generate-icons.ps1
Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot '..\public\icons'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-OweMniaIcon {
    param(
        [int]$Size,
        [string]$FileName
    )

    $scale = $Size / 512.0
    $bitmap = New-Object System.Drawing.Bitmap($Size, $Size)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    $bounds = New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)
    $gradient = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $bounds,
        [System.Drawing.Color]::FromArgb(8, 20, 31),
        [System.Drawing.Color]::FromArgb(9, 45, 38),
        45.0
    )
    $graphics.FillRectangle($gradient, $bounds)

    $green = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(52, 211, 153), (42 * $scale))
    $green.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $green.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $green.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    $rose = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(251, 113, 133), (42 * $scale))
    $rose.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $rose.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $rose.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

    # Green arrow pointing right
    $graphics.DrawLine($green, [float](118 * $scale), [float](196 * $scale), [float](360 * $scale), [float](196 * $scale))
    $greenHead = @(
        (New-Object System.Drawing.PointF([float](332 * $scale), [float](150 * $scale))),
        (New-Object System.Drawing.PointF([float](392 * $scale), [float](196 * $scale))),
        (New-Object System.Drawing.PointF([float](332 * $scale), [float](242 * $scale)))
    )
    $graphics.DrawLines($green, $greenHead)

    # Rose arrow pointing left
    $graphics.DrawLine($rose, [float](394 * $scale), [float](316 * $scale), [float](152 * $scale), [float](316 * $scale))
    $roseHead = @(
        (New-Object System.Drawing.PointF([float](180 * $scale), [float](270 * $scale))),
        (New-Object System.Drawing.PointF([float](120 * $scale), [float](316 * $scale))),
        (New-Object System.Drawing.PointF([float](180 * $scale), [float](362 * $scale)))
    )
    $graphics.DrawLines($rose, $roseHead)

    $path = Join-Path $outDir $FileName
    $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)

    $gradient.Dispose()
    $green.Dispose()
    $rose.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()

    Write-Host "Created $path"
}

New-OweMniaIcon -Size 192 -FileName 'icon-192.png'
New-OweMniaIcon -Size 512 -FileName 'icon-512.png'
New-OweMniaIcon -Size 512 -FileName 'icon-maskable-512.png'
New-OweMniaIcon -Size 180 -FileName 'apple-touch-icon.png'

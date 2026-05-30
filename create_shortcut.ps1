$desktopPath = [System.IO.Path]::Combine([Environment]::GetFolderPath("Desktop"))

$srcPng = "C:\Users\rhmka\.gemini\antigravity\brain\fe2c51d2-a976-411f-af2c-328bbdad9599\hermes_logo_1779356185210.png"
$destFolder = $PSScriptRoot
$destPng = Join-Path $destFolder "hermes_logo.png"
$destIco = Join-Path $destFolder "hermes_logo.ico"
$htmlPath = Join-Path $destFolder "index.html"

# Copy logo
if (Test-Path $srcPng) {
    Copy-Item -Path $srcPng -Destination $destPng -Force
    Write-Host "Copied logo to $destPng"
} else {
    Write-Warning "Source logo not found at: $srcPng"
}

# Convert PNG to ICO
try {
    Add-Type -AssemblyName System.Drawing
    if (Test-Path $destPng) {
        $bmp = [System.Drawing.Bitmap]::FromFile($destPng)
        $resizedBmp = New-Object System.Drawing.Bitmap(256, 256)
        $g = [System.Drawing.Graphics]::FromImage($resizedBmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.DrawImage($bmp, 0, 0, 256, 256)
        
        $hIcon = $resizedBmp.GetHicon()
        $icon = [System.Drawing.Icon]::FromHandle($hIcon)
        
        $stream = New-Object System.IO.FileStream($destIco, [System.IO.FileMode]::Create)
        $icon.Save($stream)
        
        $stream.Close()
        $g.Dispose()
        $resizedBmp.Dispose()
        $bmp.Dispose()
        
        Write-Host "Converted to ICO successfully: $destIco"
    }
} catch {
    Write-Error "Failed to convert to ICO: $_"
}

# Create shortcut on Desktop
try {
    $WshShell = New-Object -ComObject WScript.Shell
    $shortcutFile = Join-Path $desktopPath "Hermes Chat.lnk"
    $Shortcut = $WshShell.CreateShortcut($shortcutFile)
    $Shortcut.TargetPath = $htmlPath
    $Shortcut.WorkingDirectory = $destFolder
    
    if (Test-Path $destIco) {
        $Shortcut.IconLocation = "$destIco,0"
    }
    
    $Shortcut.Save()
    Write-Host "Created Desktop shortcut: Hermes Chat.lnk"
} catch {
    Write-Error "Failed to create shortcut: $_"
}

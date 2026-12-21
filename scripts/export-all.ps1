<#
.SYNOPSIS
    Multi-platform export helper using FFmpeg (Reels 1080x1920, YouTube 1920x1080, and CapCut editable bundle).
.PARAMETER InputVideo
    Path to the source rendered video file.
.PARAMETER SubtitleFile
    Optional path to the .srt subtitle file.
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$InputVideo,
    [string]$SubtitleFile = ""
)

if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    Write-Error "FFmpeg is not installed or not in PATH. Install it first (e.g., winget install Gyan.FFmpeg)."
    exit 1
}

if (-not (Test-Path $InputVideo)) {
    Write-Error "Input video not found: $InputVideo"
    exit 1
}

$baseName = [System.IO.Path]::GetFileNameWithoutExtension($InputVideo)
$reelsOut = "exports/reels-1080x1920/${baseName}-reels.mp4"
$ytOut = "exports/youtube-1920x1080/${baseName}-youtube.mp4"
$capcutDir = "exports/capcut-bundle/${baseName}"

New-Item -ItemType Directory -Force -Path "exports/reels-1080x1920", "exports/youtube-1920x1080", $capcutDir | Out-Null

Write-Host "Exporting Reels / Shorts / TikTok (1080x1920 @ 30fps, -16 LUFS)..."
ffmpeg -y -i $InputVideo -vf "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fps=30" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:v libx264 -preset medium -crf 18 -c:a aac -b:a 192k $reelsOut

Write-Host "Exporting YouTube (1920x1080 @ 30fps, -16 LUFS)..."
ffmpeg -y -i $InputVideo -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:v libx264 -preset medium -crf 18 -c:a aac -b:a 192k $ytOut

Write-Host "Preparing CapCut editable bundle in $capcutDir..."
Copy-Item -Force $InputVideo "$capcutDir/"
if ($SubtitleFile -and (Test-Path $SubtitleFile)) {
    Copy-Item -Force $SubtitleFile "$capcutDir/"
}
if (Test-Path "raw/voice.mp3") { Copy-Item -Force "raw/voice.mp3" "$capcutDir/" }
if (Test-Path "raw/logo.png") { Copy-Item -Force "raw/logo.png" "$capcutDir/" }

Write-Host "Done! Exports saved to exports/."

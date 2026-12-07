param(
    [string]$Version = ""
)

$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $root

try {
    if (-not $Version) {
        $Version = (Get-Content "package.json" -Raw | ConvertFrom-Json).version
    }

    Write-Host "Building Tomo v$Version"
    npm run check
    if ($LASTEXITCODE -ne 0) { throw "npm run check failed" }

    npm run tauri build
    if ($LASTEXITCODE -ne 0) { throw "Tauri build failed" }

    $exe = Join-Path $root "src-tauri\target\release\tomo.exe"
    if (-not (Test-Path $exe)) { throw "Missing release executable: $exe" }

    $releaseDir = Join-Path $root "dist\release\v$Version"
    New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null

    Copy-Item $exe (Join-Path $releaseDir "tomo.exe") -Force

    $notes = Join-Path $root "docs\release-notes-v$Version.md"
    if (Test-Path $notes) {
        Copy-Item $notes (Join-Path $releaseDir "release-notes-v$Version.md") -Force
    }

    $bundle = Join-Path $root "src-tauri\target\release\bundle"
    if (Test-Path $bundle) {
        Get-ChildItem $bundle -Recurse -File -Include *.exe,*.msi |
            ForEach-Object { Copy-Item $_.FullName -Destination $releaseDir -Force }
    }

    # Portable artifact: the raw executable plus its release notes.
    $portableStage = Join-Path $releaseDir "portable"
    New-Item -ItemType Directory -Force -Path $portableStage | Out-Null
    Copy-Item $exe (Join-Path $portableStage "tomo.exe") -Force
    if (Test-Path $notes) {
        Copy-Item $notes (Join-Path $portableStage "release-notes-v$Version.md") -Force
    }
    $portableZip = Join-Path $releaseDir "tomo-$Version-portable.zip"
    Compress-Archive -Path (Join-Path $portableStage "*") -DestinationPath $portableZip -Force
    Remove-Item $portableStage -Recurse -Force

    $checksumFile = Join-Path $releaseDir "checksums.txt"
    Get-ChildItem $releaseDir -File |
        Where-Object { $_.Name -ne "checksums.txt" } |
        Sort-Object Name |
        ForEach-Object {
            $hash = (Get-FileHash -Algorithm SHA256 -Path $_.FullName).Hash.ToLower()
            "$hash  $($_.Name)"
        } |
        Set-Content $checksumFile -Encoding ascii

    Write-Host ""
    Write-Host "Release artifacts: $releaseDir"
    Get-ChildItem $releaseDir -File | Sort-Object Name | Format-Table Name, Length -AutoSize
    Write-Host "Checksums: $checksumFile"
} finally {
    Pop-Location
}

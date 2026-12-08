param(
    [string]$Directory = ""
)

$ErrorActionPreference = "Stop"

# Compute SHA-256 through .NET: Get-FileHash is missing on some minimal CI
# PowerShell sessions, while the cryptography API is always present.
function Get-Sha256Hex {
    param([Parameter(Mandatory = $true)][string]$Path)

    $stream = [System.IO.File]::OpenRead($Path)
    try {
        $sha = [System.Security.Cryptography.SHA256]::Create()
        try {
            $bytes = $sha.ComputeHash($stream)
        } finally {
            $sha.Dispose()
        }
    } finally {
        $stream.Dispose()
    }

    $hex = [System.BitConverter]::ToString($bytes)
    return $hex.Replace("-", "").ToLowerInvariant()
}

$root = Resolve-Path (Join-Path $PSScriptRoot "..")

if (-not $Directory) {
    $releaseRoot = Join-Path $root "dist\release"
    if (-not (Test-Path $releaseRoot)) {
        throw "No release directory found at $releaseRoot"
    }
    $Directory = Get-ChildItem $releaseRoot -Directory |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1 -ExpandProperty FullName
}

if (-not $Directory -or -not (Test-Path $Directory)) {
    throw "Release directory not found: $Directory"
}

$checksumFile = Join-Path $Directory "checksums.txt"
if (-not (Test-Path $checksumFile)) {
    throw "Missing checksums.txt in $Directory"
}

$checked = 0
foreach ($line in Get-Content $checksumFile) {
    $line = $line.TrimStart([char]0xFEFF).Trim()
    if (-not $line) { continue }
    if ($line -notmatch '^([0-9a-fA-F]{64})\s+(.+)$') {
        throw "Malformed checksum line: $line"
    }
    $expected = $Matches[1].ToLower()
    $name = $Matches[2].Trim()
    $path = Join-Path $Directory $name
    if (-not (Test-Path $path)) {
        throw "Missing release artifact: $name"
    }
    $actual = Get-Sha256Hex -Path $path
    if ($actual -ne $expected) {
        throw "Checksum mismatch for $name"
    }
    Write-Host "OK  $name"
    $checked += 1
}

if ($checked -eq 0) { throw "No artifacts were checked" }
Write-Host ""
Write-Host "$checked artifacts verified in $Directory"

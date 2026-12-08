param(
    [string]$Exe = "C:\Users\user\tomo\src-tauri\target\release\tomo.exe"
)

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TomoStorageCheck {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);

  public static IntPtr FindAppWindow(int pid) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => {
      uint processId;
      GetWindowThreadProcessId(h, out processId);
      if (processId != (uint)pid) return true;
      var title = new StringBuilder(256);
      GetWindowText(h, title, 256);
      var className = new StringBuilder(256);
      GetClassName(h, className, 256);
      RECT rect;
      GetWindowRect(h, out rect);
      if (className.ToString() == "Tauri Window" && title.ToString() == "Tomo" && (rect.Right - rect.Left) >= 400) {
        found = h;
        return false;
      }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@

$configDir = Join-Path $env:APPDATA "com.tomo.study"
$storageDir = Join-Path $configDir "storage"
$webviewDir = Join-Path $env:LOCALAPPDATA "com.tomo.study"
$required = @(
    "settings.v2",
    "tasks.v2",
    "sessions.v2",
    "path.v1",
    "growth.v1",
    "pomodoro.v1",
    "schedules.v1",
    "voice.v1"
)

function Stop-Tomo {
    Get-Process tomo -ErrorAction SilentlyContinue |
        Stop-Process -Force -ErrorAction SilentlyContinue
    Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like "*com.tomo.study*" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
}

function Remove-Retry($path) {
    for ($attempt = 0; $attempt -lt 5; $attempt++) {
        if (-not (Test-Path -LiteralPath $path)) { return }
        try {
            Remove-Item -LiteralPath $path -Recurse -Force -ErrorAction Stop
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    if (Test-Path -LiteralPath $path) { throw "Could not remove $path" }
}

function Clear-TomoState {
    Stop-Tomo
    Remove-Retry $configDir
    Remove-Retry $webviewDir
    Remove-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" `
        -Name "Tomo" -ErrorAction SilentlyContinue
}

function Wait-For($test, $label, [int]$Seconds = 25) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        if (& $test) { return }
        Start-Sleep -Milliseconds 200
    } while ((Get-Date) -lt $deadline)
    throw "Timed out waiting for $label"
}

function Start-Tomo {
    $process = Start-Process -FilePath $Exe -PassThru
    $deadline = (Get-Date).AddSeconds(25)
    $handle = [IntPtr]::Zero
    do {
        Start-Sleep -Milliseconds 250
        $process.Refresh()
        if ($process.HasExited) {
            throw "App exited during launch (code $($process.ExitCode))"
        }
        $handle = [TomoStorageCheck]::FindAppWindow($process.Id)
    } while ($handle -eq [IntPtr]::Zero -and (Get-Date) -lt $deadline)
    if ($handle -eq [IntPtr]::Zero) { throw "App window did not appear" }

    $visibleDeadline = (Get-Date).AddSeconds(15)
    while (
        -not [TomoStorageCheck]::IsWindowVisible($handle) -and
        -not $process.HasExited -and
        (Get-Date) -lt $visibleDeadline
    ) {
        Start-Sleep -Milliseconds 250
    }
    if ($process.HasExited) { throw "App exited while waiting for its first paint" }
    if (-not [TomoStorageCheck]::IsWindowVisible($handle)) {
        throw "App window did not become visible"
    }

    return $process
}

function Read-Envelope($path) {
    $json = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
    $properties = $json.PSObject.Properties.Name
    if (-not ($properties -contains "tomoSchema")) {
        throw "$path is missing tomoSchema"
    }
    if ([int]$json.tomoSchema -ne 1) {
        throw "$path has unexpected schema $($json.tomoSchema)"
    }
    if (-not ($properties -contains "value")) {
        throw "$path is missing its value"
    }
    return $json
}

function Tasks-Json($path) {
    $envelope = Read-Envelope $path
    return ($envelope.value | ConvertTo-Json -Depth 20 -Compress)
}

try {
    Clear-TomoState
    "storage starting from a clean app state"

    $first = Start-Tomo
    Wait-For {
        Test-Path -LiteralPath (Join-Path $storageDir "legacy-localstorage-migrated")
    } "the legacy migration marker"
    "storage marker=True"

    foreach ($name in $required) {
        $file = Join-Path $storageDir "tomo.$name.json"
        Wait-For { Test-Path -LiteralPath $file } "tomo.$name.json"
        $null = Read-Envelope $file
    }
    "storage primary-files=$($required.Count) schema=1"

    Start-Sleep -Seconds 1
    $temps = @(Get-ChildItem -LiteralPath $storageDir -Filter "*.tmp" -Force -ErrorAction SilentlyContinue)
    if ($temps.Count -gt 0) {
        throw "Temporary files were left behind: $($temps.Name -join ', ')"
    }
    "storage temp-files=0"

    $tasksFile = Join-Path $storageDir "tomo.tasks.v2.json"
    $tasksBackup = "$tasksFile.bak"
    $tasksBefore = Tasks-Json $tasksFile
    Start-Sleep -Seconds 2
    Stop-Tomo

    $second = Start-Tomo
    Wait-For { Test-Path -LiteralPath $tasksBackup } "tomo.tasks.v2.json.bak"
    $null = Read-Envelope $tasksBackup
    if ((Tasks-Json $tasksFile) -ne $tasksBefore) {
        throw "Tasks changed after a restart"
    }
    "storage restart-preserved=True backup=True"

    Stop-Tomo
    [System.IO.File]::WriteAllText($tasksFile, "not json")
    Start-Sleep -Milliseconds 300

    $third = Start-Tomo
    $recovered = $false
    $deadline = (Get-Date).AddSeconds(20)
    do {
        try {
            $recovered = (Tasks-Json $tasksFile) -eq $tasksBefore
        } catch {
            $recovered = $false
        }
        if (-not $recovered) { Start-Sleep -Milliseconds 200 }
    } while (-not $recovered -and (Get-Date) -lt $deadline)
    if (-not $recovered) {
        throw "The app did not recover tasks from the backup slot"
    }
    "storage corrupt-primary-recovery=True"
    "storage PASS"
} finally {
    Stop-Tomo
    Clear-TomoState
}

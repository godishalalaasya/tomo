param(
    [string]$Exe = "C:\Users\user\tomo\src-tauri\target\release\tomo.exe"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TomoPersist {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);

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
$windowState = Join-Path $configDir "window-state.json"

function Stop-Tomo {
    Get-Process tomo -ErrorAction SilentlyContinue |
        Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 600
}

function Clear-TomoState {
    Stop-Tomo
    foreach ($dir in @(
        $configDir,
        (Join-Path $env:LOCALAPPDATA "com.tomo.study")
    )) {
        if (Test-Path $dir) {
            Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
    Remove-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" `
        -Name "Tomo" -ErrorAction SilentlyContinue
}

function Wait-For($test, $label, [int]$Seconds = 15) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        if (& $test) { return }
        Start-Sleep -Milliseconds 200
    } while ((Get-Date) -lt $deadline)
    throw "Timed out waiting for $label"
}

function Start-Tomo([switch]$Hidden) {
    if ($Hidden) {
        $process = Start-Process -FilePath $Exe -ArgumentList "--hidden" -PassThru
    } else {
        $process = Start-Process -FilePath $Exe -PassThru
    }
    $deadline = (Get-Date).AddSeconds(25)
    $handle = [IntPtr]::Zero
    do {
        Start-Sleep -Milliseconds 250
        $process.Refresh()
        if ($process.HasExited) {
            throw "App exited during launch (code $($process.ExitCode))"
        }
        $handle = [TomoPersist]::FindAppWindow($process.Id)
    } while ($handle -eq [IntPtr]::Zero -and (Get-Date) -lt $deadline)
    if ($handle -eq [IntPtr]::Zero) { throw "App window did not appear" }

    if (-not $Hidden) {
        $visibleDeadline = (Get-Date).AddSeconds(15)
        while (
            -not [TomoPersist]::IsWindowVisible($handle) -and
            -not $process.HasExited -and
            (Get-Date) -lt $visibleDeadline
        ) {
            Start-Sleep -Milliseconds 250
        }
        if (-not [TomoPersist]::IsWindowVisible($handle)) {
            throw "App window did not become visible"
        }
        [TomoPersist]::ShowWindow($handle, 5) | Out-Null
        [TomoPersist]::SetForegroundWindow($handle) | Out-Null
        Start-Sleep -Milliseconds 300
    }

    return [pscustomobject]@{ Process = $process; Handle = $handle }
}

function Get-OuterRect($handle) {
    $rect = New-Object TomoPersist+RECT
    [TomoPersist]::GetWindowRect($handle, [ref]$rect) | Out-Null
    return [pscustomobject]@{
        X = $rect.Left
        Y = $rect.Top
        Width = $rect.Right - $rect.Left
        Height = $rect.Bottom - $rect.Top
    }
}

function Get-ClientSize($handle) {
    $rect = New-Object TomoPersist+RECT
    [TomoPersist]::GetClientRect($handle, [ref]$rect) | Out-Null
    return [pscustomobject]@{
        Width = $rect.Right - $rect.Left
        Height = $rect.Bottom - $rect.Top
    }
}

function Invoke-Button($name) {
    $deadline = (Get-Date).AddSeconds(20)
    do {
        try {
            $root = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
            if ($root) {
                $condition = New-Object System.Windows.Automation.PropertyCondition(
                    [System.Windows.Automation.AutomationElement]::NameProperty,
                    $name
                )
                $button = $root.FindFirst(
                    [System.Windows.Automation.TreeScope]::Descendants,
                    $condition
                )
                if ($button) {
                    $button.GetCurrentPattern(
                        [System.Windows.Automation.InvokePattern]::Pattern
                    ).Invoke()
                    return
                }
            }
        } catch {}
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $deadline)
    throw "Button not found: $name"
}

function Invoke-StateButton($name, $test, $label) {
    # A click can land while the WebView or window is still settling. Retry the
    # action instead of failing on one missed invocation.
    $overallDeadline = (Get-Date).AddSeconds(20)
    do {
        Invoke-Button $name
        $attemptDeadline = (Get-Date).AddSeconds(4)
        do {
            if (& $test) { return }
            Start-Sleep -Milliseconds 200
        } while ((Get-Date) -lt $attemptDeadline)
    } while ((Get-Date) -lt $overallDeadline)
    throw "Timed out waiting for $label"
}

function Read-SavedState {
    $deadline = (Get-Date).AddSeconds(10)
    do {
        if (Test-Path $windowState) {
            try {
                return Get-Content $windowState -Raw | ConvertFrom-Json
            } catch {
                Start-Sleep -Milliseconds 200
                continue
            }
        }
        Start-Sleep -Milliseconds 200
    } while ((Get-Date) -lt $deadline)
    throw "window-state.json was not written"
}

Clear-TomoState
"persistence starting from a clean app state"

# 1. Move the window, wait for the throttled save, then relaunch.
$first = Start-Tomo
Start-Sleep -Milliseconds 800
$initial = Get-OuterRect $first.Handle
"persistence initial outer=$($initial.X),$($initial.Y) $($initial.Width)x$($initial.Height)"

# Stay above the 980x640 logical minimum and inside the runner's 1024x768
# work area, otherwise restore clamps to the minimum and recenters.
$targetX = 20
$targetY = 20
$targetWidth = 1000
$targetHeight = 700
[TomoPersist]::SetWindowPos(
    $first.Handle,
    [IntPtr]::Zero,
    $targetX,
    $targetY,
    $targetWidth,
    $targetHeight,
    0x14
) | Out-Null
Start-Sleep -Seconds 2
$moved = Get-OuterRect $first.Handle
$movedClient = Get-ClientSize $first.Handle
"persistence moved outer=$($moved.X),$($moved.Y) $($moved.Width)x$($moved.Height) client=$($movedClient.Width)x$($movedClient.Height)"

$saved = Read-SavedState
"persistence saved x=$($saved.x) y=$($saved.y) w=$($saved.width) h=$($saved.height) maximized=$($saved.maximized)"
if ([math]::Abs($saved.x - $moved.X) -gt 8 -or [math]::Abs($saved.y - $moved.Y) -gt 8) {
    throw "Saved position ($($saved.x),$($saved.y)) does not match $($moved.X),$($moved.Y)"
}
if ([math]::Abs($saved.width - $movedClient.Width) -gt 8 -or [math]::Abs($saved.height - $movedClient.Height) -gt 8) {
    throw "Saved size ($($saved.width)x$($saved.height)) does not match $($movedClient.Width)x$($movedClient.Height)"
}

Stop-Process -Id $first.Process.Id -Force
Start-Sleep -Milliseconds 800

$second = Start-Tomo
Start-Sleep -Milliseconds 800
$restored = Get-OuterRect $second.Handle
$restoredClient = Get-ClientSize $second.Handle
"persistence restored outer=$($restored.X),$($restored.Y) $($restored.Width)x$($restored.Height) client=$($restoredClient.Width)x$($restoredClient.Height)"
if ([math]::Abs($saved.x - $restored.X) -gt 8 -or [math]::Abs($saved.y - $restored.Y) -gt 8) {
    throw "Restored position does not match the saved position"
}
if ([math]::Abs($saved.width - $restoredClient.Width) -gt 8 -or [math]::Abs($saved.height - $restoredClient.Height) -gt 8) {
    throw "Restored size does not match the saved size"
}
"persistence position-and-size=PASS"

# 2. Maximize through the titlebar so Tauri records the state, wait for the
# save, then relaunch and confirm the maximized state.
$handle = $second.Handle
Invoke-StateButton "Maximize window" `
    { [TomoPersist]::IsZoomed($second.Handle) } "the window to maximize"
Wait-For { (Read-SavedState).maximized } "the maximized state to save" 8
$maxSaved = Read-SavedState
"persistence maximized-saved maximized=$($maxSaved.maximized)"

Stop-Process -Id $second.Process.Id -Force
Start-Sleep -Milliseconds 800

$third = Start-Tomo
Wait-For { [TomoPersist]::IsZoomed($third.Handle) } "restored maximized window" 15
"persistence maximized-restored=True"

Stop-Process -Id $third.Process.Id -Force
Start-Sleep -Milliseconds 800

# 3. A hidden launch must stay out of sight even with a maximized saved state.
$hidden = Start-Tomo -Hidden
$visibleSamples = 0
$samples = 60
for ($i = 0; $i -lt $samples; $i++) {
    if ([TomoPersist]::IsWindowVisible($hidden.Handle)) { $visibleSamples += 1 }
    Start-Sleep -Milliseconds 100
}
$hiddenZoomed = [TomoPersist]::IsZoomed($hidden.Handle)
"persistence hidden-launch visible-samples=$visibleSamples/$samples zoomed=$hiddenZoomed"
if ($visibleSamples -ne 0) { throw "Hidden launch showed the window" }
if ($hiddenZoomed) { throw "Hidden launch maximized the window" }

Stop-Process -Id $hidden.Process.Id -Force
Clear-TomoState
"persistence PASS"

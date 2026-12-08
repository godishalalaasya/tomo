param(
    [string]$Exe = "C:\Users\user\tomo\src-tauri\target\release\tomo.exe",
    [string]$IconOut = "$env:TEMP\tomo-window-icon.png"
)

# Release-candidate rerun marker: rebuild the v0.8.0 artifacts from the commit
# that carries the final validation evidence and release notes.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TomoValidate {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hWnd);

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
      if (className.ToString() == "Tauri Window" && title.ToString() == "Tomo" && (rect.Right - rect.Left) >= 1000) {
        found = h;
        return false;
      }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@

$process = Start-Process -FilePath $Exe -PassThru
$deadline = (Get-Date).AddSeconds(20)
$handle = [IntPtr]::Zero
do {
    Start-Sleep -Milliseconds 300
    $process.Refresh()
    $handle = [TomoValidate]::FindAppWindow($process.Id)
} while ($handle -eq [IntPtr]::Zero -and -not $process.HasExited -and (Get-Date) -lt $deadline)
if ($process.HasExited) { throw "App exited during launch" }
if ($handle -eq [IntPtr]::Zero) { throw "App window did not appear" }

# A cold WebView2 start can take several seconds before the frontend calls
# apply_launch_visibility. Wait for the real window instead of sampling once.
$visibleDeadline = (Get-Date).AddSeconds(15)
while (
    -not [TomoValidate]::IsWindowVisible($handle) -and
    -not $process.HasExited -and
    (Get-Date) -lt $visibleDeadline
) {
    Start-Sleep -Milliseconds 300
}
if (-not [TomoValidate]::IsWindowVisible($handle)) {
    throw "App window did not become visible"
}

function Get-Rect {
    $rect = New-Object TomoValidate+RECT
    [TomoValidate]::GetWindowRect($handle, [ref]$rect) | Out-Null
    return [pscustomobject]@{
        X = $rect.Left
        Y = $rect.Top
        Width = $rect.Right - $rect.Left
        Height = $rect.Bottom - $rect.Top
    }
}

function Find-Button($name) {
    try {
        $root = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
        if (-not $root) { return $null }
        $condition = New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::NameProperty,
            $name
        )
        return $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
    } catch {
        return $null
    }
}

function Wait-Button($name) {
    # A cold WebView2 start can show the native window before the frontend
    # renders its titlebar. Poll instead of assuming the controls are ready.
    $buttonDeadline = (Get-Date).AddSeconds(20)
    do {
        $button = Find-Button $name
        if ($button) { return $button }
        Start-Sleep -Milliseconds 300
    } while (-not $process.HasExited -and (Get-Date) -lt $buttonDeadline)
    if ($process.HasExited) { throw "App exited while waiting for: $name" }
    return $null
}

function Invoke-Button($name) {
    $button = Wait-Button $name
    if (-not $button) { throw "Button not found: $name" }
    $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
}

function Invoke-StateButton($name, $test, $label) {
    # A click can be delivered while the WebView is still settling. Retry the
    # action a few times instead of failing on one missed invocation.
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

$dpi = [TomoValidate]::GetDpiForWindow($handle)
$scale = $dpi / 96.0
$rect = Get-Rect
$style = [TomoValidate]::GetWindowLongPtr($handle, -16).ToInt64()
$exStyle = [TomoValidate]::GetWindowLongPtr($handle, -20).ToInt64()
$topmost = [bool]($exStyle -band 0x8)
$layered = [bool]($exStyle -band 0x80000)
$transparent = [bool]($style -band 0x20)
$thickFrame = [bool]($style -band 0x40000)
$appWindow = [bool]($exStyle -band 0x40000)

"launch dpi=$dpi scale=$scale visible=$([TomoValidate]::IsWindowVisible($handle)) rect=$($rect.X),$($rect.Y) $($rect.Width)x$($rect.Height)"
"style topmost=$topmost layered=$layered transparent=$transparent thickFrame=$thickFrame appWindow=$appWindow"

function Wait-State($test, $label) {
    $stateDeadline = (Get-Date).AddSeconds(8)
    do {
        if (& $test) { return }
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $stateDeadline)
    throw "Timed out waiting for $label"
}

[TomoValidate]::ShowWindow($handle, 5) | Out-Null
[TomoValidate]::SetForegroundWindow($handle) | Out-Null
Start-Sleep -Milliseconds 300

Invoke-StateButton "Minimize window" `
    { [TomoValidate]::IsIconic($handle) } "the window to minimize"
"minimized iconic=$([TomoValidate]::IsIconic($handle))"
[TomoValidate]::ShowWindow($handle, 9) | Out-Null
[TomoValidate]::SetForegroundWindow($handle) | Out-Null
Wait-State {
    -not [TomoValidate]::IsIconic($handle) -and [TomoValidate]::IsWindowVisible($handle)
} "the window to restore from minimize"
"restored-from-minimize iconic=$([TomoValidate]::IsIconic($handle)) visible=$([TomoValidate]::IsWindowVisible($handle))"

Invoke-StateButton "Maximize window" `
    { [TomoValidate]::IsZoomed($handle) } "the window to maximize"
"maximized zoomed=$([TomoValidate]::IsZoomed($handle))"
Invoke-StateButton "Maximize window" `
    { -not [TomoValidate]::IsZoomed($handle) } "the window to restore from maximize"
"restored-from-maximize zoomed=$([TomoValidate]::IsZoomed($handle))"

# Extract the window's big icon to a PNG so the taskbar/icon wiring can be
# checked visually without a full desktop screenshot.
$hIcon = [TomoValidate]::SendMessage($handle, 0x7F, [IntPtr]1, [IntPtr]::Zero)
if ($hIcon -eq [IntPtr]::Zero) {
    $hIcon = [TomoValidate]::SendMessage($handle, 0x7F, [IntPtr]0, [IntPtr]::Zero)
}
if ($hIcon -eq [IntPtr]::Zero) {
    "window-icon unavailable"
} else {
    $icon = [System.Drawing.Icon]::FromHandle($hIcon)
    $bitmap = $icon.ToBitmap()
    $bitmap.Save($IconOut, [System.Drawing.Imaging.ImageFormat]::Png)
    $bitmap.Dispose()
    "window-icon saved=$IconOut size=$($icon.Width)x$($icon.Height)"
}

$dataDir = Join-Path $env:LOCALAPPDATA "com.tomo.study"
"data-dir exists=$(Test-Path $dataDir) path=$dataDir"

# The titlebar X hides to the tray by design; quitting is a tray-menu action.
Invoke-Button "Hide Tomo to tray"
Start-Sleep -Milliseconds 900
$hidden = -not [TomoValidate]::IsWindowVisible($handle)
$alive = -not $process.HasExited
"hide-to-tray clicked hidden=$hidden process-alive=$alive"
Stop-Process -Id $process.Id -Force
if (-not $hidden -or -not $alive) {
    throw "Titlebar close did not hide the window to the tray"
}

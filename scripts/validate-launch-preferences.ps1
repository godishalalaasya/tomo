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
public static class TomoLaunch {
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

$runKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
$hiddenFile = Join-Path $env:APPDATA "com.tomo.study\start-hidden.txt"
$expectedCommand = (Resolve-Path -LiteralPath $Exe).Path

function Wait-For($test, $label, [int]$Seconds = 15) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        if (& $test) { return }
        Start-Sleep -Milliseconds 200
    } while ((Get-Date) -lt $deadline)
    throw "Timed out waiting for $label"
}

function Get-RunValue {
    try {
        return (Get-ItemProperty -Path $runKey -Name "Tomo" -ErrorAction Stop).Tomo
    } catch {
        return $null
    }
}

function Get-StartHidden {
    if (-not (Test-Path $hiddenFile)) { return $null }
    return (Get-Content $hiddenFile -Raw).Trim()
}

function Find-Button($name) {
    try {
        $root = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
        if (-not $root) { return $null }
        $condition = New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Button
        )
        $buttons = $root.FindAll(
            [System.Windows.Automation.TreeScope]::Descendants,
            $condition
        )
        foreach ($button in $buttons) {
            if ($button.Current.Name -eq $name) { return $button }
        }
    } catch {
        return $null
    }
    return $null
}

function Invoke-Button($name) {
    $deadline = (Get-Date).AddSeconds(20)
    do {
        $button = Find-Button $name
        if ($button) {
            $button.GetCurrentPattern(
                [System.Windows.Automation.InvokePattern]::Pattern
            ).Invoke()
            return
        }
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $deadline)
    throw "Button not found: $name"
}

function Get-Toggles {
    $result = @()
    try {
        $root = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
        if (-not $root) { return $result }
        $condition = New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Button
        )
        $buttons = $root.FindAll(
            [System.Windows.Automation.TreeScope]::Descendants,
            $condition
        )
        foreach ($button in $buttons) {
            $pattern = $null
            if ($button.TryGetCurrentPattern(
                [System.Windows.Automation.TogglePattern]::Pattern,
                [ref]$pattern
            )) {
                $result += $button
            }
        }
    } catch {
        return $result
    }
    return $result
}

function Toggle-Control($element) {
    $pattern = $null
    if ($element.TryGetCurrentPattern(
        [System.Windows.Automation.TogglePattern]::Pattern,
        [ref]$pattern
    )) {
        $pattern.Toggle()
        return
    }
    $pattern = $null
    if ($element.TryGetCurrentPattern(
        [System.Windows.Automation.InvokePattern]::Pattern,
        [ref]$pattern
    )) {
        $pattern.Invoke()
        return
    }
    throw "Toggle control supports neither Toggle nor Invoke"
}

Get-Process tomo -ErrorAction SilentlyContinue |
    Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

$process = Start-Process -FilePath $Exe -PassThru
$deadline = (Get-Date).AddSeconds(25)
$handle = [IntPtr]::Zero
do {
    Start-Sleep -Milliseconds 250
    $process.Refresh()
    if ($process.HasExited) {
        throw "App exited during launch (code $($process.ExitCode))"
    }
    $handle = [TomoLaunch]::FindAppWindow($process.Id)
} while ($handle -eq [IntPtr]::Zero -and (Get-Date) -lt $deadline)
if ($handle -eq [IntPtr]::Zero) { throw "App window did not appear" }

$visibleDeadline = (Get-Date).AddSeconds(15)
while (
    -not [TomoLaunch]::IsWindowVisible($handle) -and
    -not $process.HasExited -and
    (Get-Date) -lt $visibleDeadline
) {
    Start-Sleep -Milliseconds 250
}
if (-not [TomoLaunch]::IsWindowVisible($handle)) {
    throw "App window did not become visible"
}

Invoke-Button "Settings"
Wait-For { @(Get-Toggles).Count -ge 2 } "startup toggles" 20
$toggles = @(Get-Toggles)
$names = @($toggles | ForEach-Object {
    if ($_.Current.Name) { $_.Current.Name } else { "(unnamed)" }
})
"launch-preferences toggles=$($toggles.Count) names=$($names -join ', ')"
if ($toggles.Count -lt 2) { throw "Expected two startup toggles" }

# Re-read the controls before each toggle: React re-renders can replace the
# accessibility element even when the switch keeps the same position.
$current = @(Get-Toggles)
Toggle-Control $current[0]
Wait-For {
    $value = Get-RunValue
    $value -and ($value.Trim('"') -ieq $expectedCommand)
} "the Windows Run entry" 10
"launch-preferences autostart entry=$(Get-RunValue)"

$current = @(Get-Toggles)
Toggle-Control $current[1]
Wait-For { (Get-StartHidden) -eq "1" } "the start-hidden flag" 10
"launch-preferences start-hidden=$(Get-StartHidden)"

$current = @(Get-Toggles)
Toggle-Control $current[1]
Wait-For { (Get-StartHidden) -eq "0" } "the start-hidden reset" 10
"launch-preferences start-hidden-reset=$(Get-StartHidden)"

$current = @(Get-Toggles)
Toggle-Control $current[0]
Wait-For { -not (Get-RunValue) } "the Run entry removal" 10
"launch-preferences autostart-removed=True"

Stop-Process -Id $process.Id -Force
Remove-ItemProperty -Path $runKey -Name "Tomo" -ErrorAction SilentlyContinue
"launch-preferences PASS"

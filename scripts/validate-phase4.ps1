param(
    [string]$Exe = "src-tauri\target\release\tomo.exe"
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TomoP4 {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
  public const uint LEFTDOWN = 0x0002;
  public const uint LEFTUP = 0x0004;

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
      if (className.ToString() == "Tauri Window" && title.ToString() == "Tomo") {
        found = h;
        return false;
      }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@

$exePath = (Resolve-Path $Exe).Path
$dataDir = Join-Path $env:LOCALAPPDATA "com.tomo.study"
$script:process = $null
$script:handle = [IntPtr]::Zero

function Stop-Tomo {
    if ($script:process -and -not $script:process.HasExited) {
        Stop-Process -Id $script:process.Id -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 2
    }
    Get-Process tomo -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 500
}

function Remove-TomoData {
    for ($attempt = 0; $attempt -lt 5; $attempt++) {
        if (-not (Test-Path $dataDir)) { break }
        try {
            Remove-Item $dataDir -Recurse -Force -ErrorAction Stop
            break
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    if (Test-Path $dataDir) { throw "Could not clear $dataDir" }

    # Launch visibility is stored by the native shell outside WebView storage.
    # A previous run may have left the app in a hidden mode.
    $visibilityFile = Join-Path $env:APPDATA "com.tomo.study\visibility.txt"
    Remove-Item $visibilityFile -Force -ErrorAction SilentlyContinue
}

function Start-Tomo {
    Stop-Tomo
    $process = Start-Process -FilePath $exePath -PassThru
    $deadline = (Get-Date).AddSeconds(25)
    $handle = [IntPtr]::Zero
    while ((Get-Date) -lt $deadline) {
        $process.Refresh()
        if ($process.HasExited) { throw "App exited during launch (code $($process.ExitCode))" }
        $handle = [TomoP4]::FindAppWindow($process.Id)
        if ($handle -ne [IntPtr]::Zero -and [TomoP4]::IsWindowVisible($handle)) { break }
        Start-Sleep -Milliseconds 300
    }
    if ($handle -eq [IntPtr]::Zero) { throw "App window did not appear" }
    if (-not [TomoP4]::IsWindowVisible($handle)) { throw "App window did not become visible" }
    [TomoP4]::SetForegroundWindow($handle) | Out-Null
    Start-Sleep -Milliseconds 700
    $script:process = $process
    $script:handle = $handle
    "PASS launch visible pid=$($process.Id) hwnd=$handle"
}

function Get-AllControls {
    $root = [System.Windows.Automation.AutomationElement]::FromHandle($script:handle)
    return $root.FindAll(
        [System.Windows.Automation.TreeScope]::Descendants,
        [System.Windows.Automation.Condition]::TrueCondition
    )
}

function Find-Control {
    param(
        [string]$NameContains,
        [string]$TypeName = "",
        [string[]]$TypeNames = @()
    )
    $wanted = @()
    if ($TypeName) { $wanted += $TypeName }
    $wanted += $TypeNames
    foreach ($element in (Get-AllControls)) {
        try {
            $name = $element.Current.Name
            # CSS uppercases several labels, so match names case-insensitively.
            if (-not $name -or $name.IndexOf($NameContains, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) {
                continue
            }
            if ($wanted.Count -gt 0) {
                $controlType = $element.Current.ControlType.ProgrammaticName
                $matched = $false
                foreach ($type in $wanted) {
                    if ($type -and $controlType -eq "ControlType.$type") { $matched = $true; break }
                }
                if (-not $matched) { continue }
            }
            return $element
        } catch {
            continue
        }
    }
    return $null
}

function Wait-Control {
    param(
        [string]$NameContains,
        [string]$TypeName = "",
        [string[]]$TypeNames = @(),
        [int]$Seconds = 10
    )
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        $found = Find-Control -NameContains $NameContains -TypeName $TypeName -TypeNames $TypeNames
        if ($found) { return $found }
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $deadline)
    throw "Control not found: '$NameContains' type='$TypeName'"
}

function Wait-AnyControl {
    param(
        [string[]]$Names,
        [string]$TypeName = "",
        [string[]]$TypeNames = @(),
        [int]$Seconds = 10
    )
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        foreach ($name in $Names) {
            $found = Find-Control -NameContains $name -TypeName $TypeName -TypeNames $TypeNames
            if ($found) { return $found }
        }
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $deadline)
    throw "None of these controls appeared: $($Names -join ', ')"
}

function Wait-ExactControlCount {
    param(
        [string]$Name,
        [int]$Minimum = 1,
        [int]$Seconds = 8
    )
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        $count = 0
        foreach ($element in (Get-AllControls)) {
            try {
                $current = $element.Current.Name
                if ($current -and $current.Equals($Name, [System.StringComparison]::OrdinalIgnoreCase)) {
                    $count++
                }
            } catch { continue }
        }
        if ($count -ge $Minimum) { return $count }
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $deadline)
    throw "Expected at least $Minimum controls named '$Name'"
}

function Wait-ControlGone {
    param(
        [string]$NameContains,
        [int]$Seconds = 10
    )
    $deadline = (Get-Date).AddSeconds($Seconds)
    do {
        if (-not (Find-Control -NameContains $NameContains)) { return }
        Start-Sleep -Milliseconds 250
    } while ((Get-Date) -lt $deadline)
    throw "Control still present: '$NameContains'"
}

function Invoke-Control {
    param(
        $Element,
        [string]$Mode = "invoke"
    )
    if ($Mode -eq "toggle") {
        try {
            $Element.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Toggle()
            return
        } catch { }
    }
    if ($Mode -eq "select") {
        try {
            $Element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern).Select()
            return
        } catch { }
    }
    try {
        $Element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        return
    } catch { }

    # Last resort: click the element's center.
    [TomoP4]::SetForegroundWindow($script:handle) | Out-Null
    $rect = $Element.Current.BoundingRectangle
    if ($rect.Width -le 0 -or $rect.Height -le 0) { throw "Element has no clickable bounds" }
    $x = [int]($rect.X + $rect.Width / 2)
    $y = [int]($rect.Y + $rect.Height / 2)
    [TomoP4]::SetCursorPos($x, $y) | Out-Null
    Start-Sleep -Milliseconds 120
    [TomoP4]::mouse_event([TomoP4]::LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
    Start-Sleep -Milliseconds 80
    [TomoP4]::mouse_event([TomoP4]::LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
}

function Set-ControlValue {
    param(
        $Element,
        [string]$Value
    )
    try {
        $pattern = $Element.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
        $pattern.SetValue($Value)
        Start-Sleep -Milliseconds 300
        if ($pattern.Current.Value -eq $Value) { return }
    } catch { }

    # Number inputs are exposed as Spinner controls with a range value.
    try {
        $range = $Element.GetCurrentPattern([System.Windows.Automation.RangeValuePattern]::Pattern)
        $range.SetValue([double]$Value)
        Start-Sleep -Milliseconds 300
        if ([math]::Round($range.Current.Value) -eq [double]$Value) { return }
    } catch { }

    $Element.SetFocus()
    Start-Sleep -Milliseconds 150
    [System.Windows.Forms.SendKeys]::SendWait("^a")
    [System.Windows.Forms.SendKeys]::SendWait($Value)
    [System.Windows.Forms.SendKeys]::SendWait("{TAB}")
    Start-Sleep -Milliseconds 300
}

function Set-ControlValueByLabel {
    param(
        [string]$Label,
        [string]$Value,
        [string[]]$TypeNames = @("Edit")
    )
    $element = Wait-Control -NameContains $Label -TypeNames $TypeNames -Seconds 8
    Set-ControlValue -Element $element -Value $Value
    "set '$Label' = '$Value'"
}

function Get-TimerSeconds {
    foreach ($element in (Get-AllControls)) {
        try {
            $name = $element.Current.Name
            if ($name -match '^(\d{1,3}):([0-5]\d)$') {
                return ([int]$matches[1] * 60 + [int]$matches[2])
            }
        } catch { continue }
    }
    return -1
}

function Click-Nav {
    param([string]$Name)
    $button = Wait-Control -NameContains $Name -TypeName "Button" -Seconds 10
    Invoke-Control -Element $button
    Start-Sleep -Milliseconds 600
    "PASS navigate $Name"
}

function Confirm-NativeDialog {
    Start-Sleep -Milliseconds 800
    [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
    Start-Sleep -Milliseconds 700
    if (-not (Find-Control -NameContains "Delete")) { return }
    $desktop = [System.Windows.Automation.AutomationElement]::RootElement
    $okCondition = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::NameProperty,
        "OK"
    )
    $ok = $desktop.FindFirst(
        [System.Windows.Automation.TreeScope]::Descendants,
        $okCondition
    )
    if ($ok) {
        Invoke-Control -Element $ok
        Start-Sleep -Milliseconds 700
    }
}

function Dump-Controls {
    "--- visible controls ---"
    foreach ($element in (Get-AllControls)) {
        try {
            $name = $element.Current.Name
            if ($name) {
                "  {0} | {1} | id='{2}'" -f $element.Current.ControlType.ProgrammaticName, $name, $element.Current.AutomationId
            }
        } catch { continue }
    }
}

try {
    Stop-Tomo
    Remove-TomoData
    Start-Tomo

    # --- Opt-in awareness and the native Windows readout -------------------
    Click-Nav "Settings"
    Wait-Control -NameContains "Only quiet signals" -Seconds 10 | Out-Null
    $awareness = Wait-Control -NameContains "Activity awareness" -TypeName "Button" -Seconds 10
    Invoke-Control -Element $awareness -Mode "toggle"
    Wait-AnyControl -Names @(
        "Windows is accepting notifications",
        "Windows says quiet mode is on"
    ) -Seconds 15 | Out-Null
    "PASS awareness native readout"
    $awareness = Wait-Control -NameContains "Activity awareness" -TypeName "Button" -Seconds 5
    Invoke-Control -Element $awareness -Mode "toggle"
    Wait-Control -NameContains "Awareness is off." -Seconds 10 | Out-Null
    "PASS awareness disables cleanly"

    # --- A 1-minute preset for the end-to-end timer test --------------------
    Invoke-Control -Element (Wait-Control -NameContains "Add preset" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Save preset" -TypeName "Button" -Seconds 8 | Out-Null
    Set-ControlValueByLabel "Preset name" "CI 1 minute" -TypeNames @("Edit")
    Set-ControlValueByLabel "Focus" "1" -TypeNames @("Spinner")
    Set-ControlValueByLabel "Short break" "1" -TypeNames @("Spinner")
    Set-ControlValueByLabel "Long break" "1" -TypeNames @("Spinner")
    Set-ControlValueByLabel "Rounds" "2" -TypeNames @("Spinner")
    Invoke-Control -Element (Wait-Control -NameContains "Save preset" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "CI 1 minute" -Seconds 8 | Out-Null
    Wait-Control -NameContains "1 / 1 / 1" -Seconds 8 | Out-Null
    # Saving a new preset while no phase is active also selects it: the row
    # name and the "Active preset" value both read "CI 1 minute".
    Wait-ExactControlCount -Name "CI 1 minute" -Minimum 2 -Seconds 8 | Out-Null
    "PASS custom preset saved and selected"

    # --- Schedule create, restart persistence, edit, toggle, delete --------
    Click-Nav "Schedule"
    Invoke-Control -Element (Wait-Control -NameContains "New appearance" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Pick a moment" -Seconds 8 | Out-Null
    Set-ControlValueByLabel "Name" "Phase 4 CI"
    Invoke-Control -Element (Wait-Control -NameContains "Show Tomo" -TypeName "RadioButton" -Seconds 8) -Mode "select"
    Invoke-Control -Element (Wait-Control -NameContains "Create appearance" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Phase 4 CI" -Seconds 10 | Out-Null
    "PASS schedule create"

    # Let the persistence effect flush before force-killing the app.
    Start-Sleep -Seconds 1
    Stop-Tomo
    Start-Tomo
    Click-Nav "Schedule"
    Wait-Control -NameContains "Phase 4 CI" -Seconds 10 | Out-Null
    "PASS schedule persists across restart"

    Invoke-Control -Element (Wait-Control -NameContains "Edit" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Adjust the moment" -Seconds 8 | Out-Null
    Set-ControlValueByLabel "Name" "Phase 4 CI edited"
    Invoke-Control -Element (Wait-Control -NameContains "Save appearance" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Phase 4 CI edited" -Seconds 10 | Out-Null
    "PASS schedule edit"

    Invoke-Control -Element (Wait-Control -NameContains "Disable Phase 4 CI edited" -TypeName "Button" -Seconds 8) -Mode "toggle"
    Wait-Control -NameContains "Enable Phase 4 CI edited" -TypeName "Button" -Seconds 8 | Out-Null
    Invoke-Control -Element (Wait-Control -NameContains "Enable Phase 4 CI edited" -TypeName "Button" -Seconds 8) -Mode "toggle"
    Wait-Control -NameContains "Disable Phase 4 CI edited" -TypeName "Button" -Seconds 8 | Out-Null
    "PASS schedule enable and disable"

    Invoke-Control -Element (Wait-Control -NameContains "Delete Phase 4 CI edited" -TypeName "Button" -Seconds 8)
    Confirm-NativeDialog
    Wait-ControlGone -NameContains "Phase 4 CI edited" -Seconds 10
    "PASS schedule delete"

    # --- Focus controls never log anything ---------------------------------
    Click-Nav "Focus room"
    Invoke-Control -Element (Wait-Control -NameContains "Start" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Pause" -TypeName "Button" -Seconds 8 | Out-Null
    Wait-Control -NameContains "+5 min" -TypeName "Button" -Seconds 8 | Out-Null
    $beforeExtend = Get-TimerSeconds
    Invoke-Control -Element (Wait-Control -NameContains "+5 min" -TypeName "Button" -Seconds 8)
    Start-Sleep -Milliseconds 800
    $afterExtend = Get-TimerSeconds
    if ($beforeExtend -lt 0 -or $afterExtend -lt $beforeExtend + 240) {
        throw "Extend did not add five minutes (before=$beforeExtend after=$afterExtend)"
    }
    "PASS extend adds five minutes ($beforeExtend -> $afterExtend seconds)"

    Invoke-Control -Element (Wait-Control -NameContains "Pause" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Resume" -TypeName "Button" -Seconds 8 | Out-Null
    Invoke-Control -Element (Wait-Control -NameContains "Resume" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Pause" -TypeName "Button" -Seconds 8 | Out-Null
    Invoke-Control -Element (Wait-Control -NameContains "End early" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Start" -TypeName "Button" -Seconds 8 | Out-Null
    if (Find-Control -NameContains "Log session") { throw "End early created a log prompt" }
    "PASS pause, resume, and end early do not log"

    Click-Nav "Study log"
    Wait-Control -NameContains "No sessions yet." -Seconds 8 | Out-Null
    "PASS focus controls left the study log empty"

    # --- Hidden-window completion, cancel, then explicit logging -----------
    Click-Nav "Settings"
    $scheduled = Wait-Control -NameContains "Hidden until a timer" -TypeName "RadioButton" -Seconds 8
    Invoke-Control -Element $scheduled -Mode "select"
    Start-Sleep -Milliseconds 700
    $selected = $scheduled.GetCurrentPattern(
        [System.Windows.Automation.SelectionItemPattern]::Pattern
    ).Current.IsSelected
    if (-not $selected) { throw "Visibility radio did not become selected" }
    "PASS visibility set to hidden until a timer"

    Click-Nav "Focus room"
    Invoke-Control -Element (Wait-Control -NameContains "Start" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Pause" -TypeName "Button" -Seconds 8 | Out-Null
    Invoke-Control -Element (Wait-Control -NameContains "Hide Tomo to tray" -TypeName "Button" -Seconds 8)
    $hideDeadline = (Get-Date).AddSeconds(8)
    while ([TomoP4]::IsWindowVisible($script:handle) -and (Get-Date) -lt $hideDeadline) {
        Start-Sleep -Milliseconds 250
    }
    if ([TomoP4]::IsWindowVisible($script:handle)) { throw "Window did not hide to tray" }
    "PASS window hidden while the timer runs"

    $completionDeadline = (Get-Date).AddSeconds(100)
    while (-not [TomoP4]::IsWindowVisible($script:handle) -and (Get-Date) -lt $completionDeadline) {
        Start-Sleep -Milliseconds 500
    }
    if (-not [TomoP4]::IsWindowVisible($script:handle)) {
        throw "Window did not return when the hidden timer completed"
    }
    [TomoP4]::SetForegroundWindow($script:handle) | Out-Null
    Wait-Control -NameContains "Log session" -TypeName "Button" -Seconds 15 | Out-Null
    Wait-Control -NameContains "1 minute done" -Seconds 10 | Out-Null
    "PASS hidden timer completed and asked for confirmation"

    Invoke-Control -Element (Wait-Control -NameContains "Don't log" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Start" -TypeName "Button" -Seconds 8 | Out-Null
    Click-Nav "Study log"
    Wait-Control -NameContains "No sessions yet." -Seconds 8 | Out-Null
    "PASS canceling completion logs nothing"

    Click-Nav "Focus room"
    Invoke-Control -Element (Wait-Control -NameContains "Start" -TypeName "Button" -Seconds 8)
    Wait-Control -NameContains "Pause" -TypeName "Button" -Seconds 8 | Out-Null
    Invoke-Control -Element (Wait-Control -NameContains "Hide Tomo to tray" -TypeName "Button" -Seconds 8)
    $hideDeadline = (Get-Date).AddSeconds(8)
    while ([TomoP4]::IsWindowVisible($script:handle) -and (Get-Date) -lt $hideDeadline) {
        Start-Sleep -Milliseconds 250
    }
    if ([TomoP4]::IsWindowVisible($script:handle)) { throw "Window did not hide for the logging run" }

    $completionDeadline = (Get-Date).AddSeconds(100)
    while (-not [TomoP4]::IsWindowVisible($script:handle) -and (Get-Date) -lt $completionDeadline) {
        Start-Sleep -Milliseconds 500
    }
    if (-not [TomoP4]::IsWindowVisible($script:handle)) {
        throw "Window did not return for the logging run"
    }
    [TomoP4]::SetForegroundWindow($script:handle) | Out-Null
    Invoke-Control -Element (Wait-Control -NameContains "Log session" -TypeName "Button" -Seconds 15)
    Wait-Control -NameContains "Start break" -TypeName "Button" -Seconds 8 | Out-Null
    "PASS explicit log starts the break"

    Click-Nav "Study log"
    Wait-Control -NameContains "1 min" -Seconds 10 | Out-Null
    Wait-ControlGone -NameContains "No sessions yet." -Seconds 5
    "PASS confirmed session appears in the study log"

    "PHASE4 WINDOWS VALIDATION PASSED"
} catch {
    "PHASE4 WINDOWS VALIDATION FAILED: $_"
    try { Dump-Controls } catch { }
    throw
} finally {
    Stop-Tomo
}

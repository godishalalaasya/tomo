param(
    [string]$Exe = "C:\Users\user\tomo\src-tauri\target\release\tomo.exe",
    [int]$HiddenSeconds = 60
)

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class TomoDpi {
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr context);
}
"@
# The harness must report physical pixels so UIA click points line up with the screen.
[void][TomoDpi]::SetProcessDpiAwarenessContext([IntPtr](-4))

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class TomoTest {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int command);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint dx, uint dy, uint data, UIntPtr extra);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hWnd, uint command);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hWnd);

  const byte VK_MENU = 0x12, VK_SHIFT = 0x10, VK_T = 0x54;
  const uint KEYUP = 0x0002;
  const uint LEFTDOWN = 0x0002, LEFTUP = 0x0004;
  const uint WM_CLOSE = 0x0010;

  public static IntPtr Find(uint pid) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((hWnd, lParam) => {
      uint p; GetWindowThreadProcessId(hWnd, out p);
      var cls = new StringBuilder(128); GetClassName(hWnd, cls, 128);
      if (p == pid && cls.ToString() == "Tauri Window") { found = hWnd; return false; }
      return true;
    }, IntPtr.Zero);
    return found;
  }

  public static bool Visible(uint pid) {
    IntPtr h = Find(pid);
    return h != IntPtr.Zero && IsWindowVisible(h);
  }

  public static void Restore(uint pid) {
    IntPtr h = Find(pid);
    if (h == IntPtr.Zero) return;
    if (IsIconic(h)) ShowWindow(h, 9);
  }

  public static void ForceForeground(uint pid) {
    IntPtr h = Find(pid);
    if (h == IntPtr.Zero) return;
    if (IsIconic(h)) ShowWindow(h, 9);
    ShowWindow(h, 5);
    SetForegroundWindow(h);
    SetForegroundWindow(GetWindow(h, 6));
  }

  public static bool IsForeground(uint pid) {
    IntPtr h = Find(pid);
    return h != IntPtr.Zero && GetForegroundWindow() == h;
  }

  public static RECT Rect(uint pid) {
    RECT r = new RECT();
    IntPtr h = Find(pid);
    if (h != IntPtr.Zero) GetWindowRect(h, out r);
    return r;
  }

  public static double Scale(uint pid) {
    IntPtr h = Find(pid);
    if (h == IntPtr.Zero) return 1.0;
    uint dpi = GetDpiForWindow(h);
    return dpi == 0 ? 1.0 : dpi / 96.0;
  }

  public static void Click(int x, int y) {
    SetCursorPos(x, y);
    System.Threading.Thread.Sleep(60);
    mouse_event(LEFTDOWN, 0, 0, 0, UIntPtr.Zero);
    System.Threading.Thread.Sleep(40);
    mouse_event(LEFTUP, 0, 0, 0, UIntPtr.Zero);
  }

  public static void Hotkey() {
    keybd_event(VK_MENU, 0, 0, UIntPtr.Zero);
    keybd_event(VK_SHIFT, 0, 0, UIntPtr.Zero);
    keybd_event(VK_T, 0, 0, UIntPtr.Zero);
    System.Threading.Thread.Sleep(40);
    keybd_event(VK_T, 0, KEYUP, UIntPtr.Zero);
    keybd_event(VK_SHIFT, 0, KEYUP, UIntPtr.Zero);
    keybd_event(VK_MENU, 0, KEYUP, UIntPtr.Zero);
  }

  public static void Close(uint pid) {
    IntPtr h = Find(pid);
    if (h != IntPtr.Zero) PostMessage(h, WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
  }
}
"@

$script:failures = New-Object System.Collections.Generic.List[string]
$script:checks = 0

function Check([bool]$condition, [string]$label, [string]$detail = "") {
    $script:checks++
    if ($condition) {
        Write-Host ("PASS  {0}{1}" -f $label, $(if ($detail) { "  ($detail)" } else { "" })) -ForegroundColor Green
    } else {
        Write-Host ("FAIL  {0}{1}" -f $label, $(if ($detail) { "  ($detail)" } else { "" })) -ForegroundColor Red
        $script:failures.Add($label)
    }
}

function Wait-Until([scriptblock]$predicate, [int]$timeoutMs, [string]$failure) {
    $deadline = [DateTime]::UtcNow.AddMilliseconds($timeoutMs)
    while ([DateTime]::UtcNow -lt $deadline) {
        if (& $predicate) { return $true }
        Start-Sleep -Milliseconds 150
    }
    throw $failure
}

function Start-Tomo {
    param([int]$SettleMs = 4500, [switch]$Accessible)
    if ($Accessible) {
        $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--force-renderer-accessibility"
    } else {
        Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
    }
    $proc = Start-Process -FilePath $script:exe -PassThru -WindowStyle Normal
    Start-Sleep -Milliseconds $SettleMs
    [TomoTest]::Restore([uint32]$proc.Id)
    return $proc
}

function Stop-Tomo($proc) {
    if ($null -eq $proc) { return }
    if (-not $proc.HasExited) {
        try { $proc.Kill() } catch { }
        $proc.WaitForExit(5000) | Out-Null
    }
    $stale = Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like "*com.tomo.study*" }
    foreach ($browser in $stale) {
        if (-not $browser.CommandLine.Contains("--type=")) {
            Stop-Process -Id $browser.ProcessId -Force -ErrorAction SilentlyContinue
        }
    }
}

function Get-TomoElement([int]$appId) {
    $hwnd = [TomoTest]::Find([uint32]$appId)
    if ($hwnd -eq [IntPtr]::Zero) { throw "Tomo window handle not found." }
    return [System.Windows.Automation.AutomationElement]::FromHandle($hwnd)
}

function Find-Ui($root, [string]$nameLike, [string]$type = "") {
    $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
    $fallback = $null
    foreach ($element in $all) {
        $current = $element.Current
        if ($current.Name -like $nameLike) {
            if ($type -and $current.ControlType.ProgrammaticName -notlike "*$type") { continue }
            if (-not $current.IsOffscreen) { return $element }
            if ($null -eq $fallback) { $fallback = $element }
        }
    }
    return $fallback
}

function Click-Mouse($element) {
    try {
        $scroll = $element.GetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern)
        $scroll.ScrollIntoView()
        Start-Sleep -Milliseconds 200
    } catch { }
    $rect = $element.Current.BoundingRectangle
    if ($rect.Width -le 0 -or $rect.Height -le 0) { throw "Element '$($element.Current.Name)' has no clickable bounds." }
    [TomoTest]::ForceForeground([uint32]$script:appPid)
    Start-Sleep -Milliseconds 300
    [TomoTest]::Click([int]($rect.Left + $rect.Width / 2), [int]($rect.Top + $rect.Height / 2))
    Start-Sleep -Milliseconds 550
}
function Click-Ui($element, [switch]$NoFocus) {
    if ($null -eq $element) { throw "Cannot click a missing element." }
    try {
        $scroll = $element.GetCurrentPattern([System.Windows.Automation.ScrollItemPattern]::Pattern)
        $scroll.ScrollIntoView()
        Start-Sleep -Milliseconds 250
    } catch { }
    $rect = $element.Current.BoundingRectangle
    $isRadio = $element.Current.ControlType.ProgrammaticName -like "*RadioButton*"

    # Chromium's SelectionItem.Select is unreliable for radio inputs; a real
    # click is both closer to the user and deterministic.
    if ($isRadio -and $rect.Width -gt 0 -and $rect.Height -gt 0) {
        Click-Mouse $element
        return
    }

    $actioned = $false
    try {
        $invoke = $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
        $invoke.Invoke()
        $actioned = $true
    } catch { }
    if (-not $actioned) {
        try {
            $select = $element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
            $select.Select()
            $actioned = $true
        } catch { }
    }
    if (-not $actioned) {
        if ($rect.Width -le 0 -or $rect.Height -le 0) {
            throw "Element '$($element.Current.Name)' has no clickable bounds."
        }
        Click-Mouse $element
    }
    Start-Sleep -Milliseconds 550
}

function Click-UiName([int]$appId, [string]$nameLike, [string]$type = "") {
    for ($attempt = 0; $attempt -lt 16; $attempt++) {
        [TomoTest]::ForceForeground([uint32]$appId)
        $root = Get-TomoElement $appId
        $element = Find-Ui $root $nameLike $type
        if ($null -ne $element) {
            $rect = $element.Current.BoundingRectangle
            if ($rect.Width -gt 0 -and $rect.Height -gt 0) {
                Click-Ui $element
                return
            }
        }
        Start-Sleep -Milliseconds 400
    }
    throw "UI element not found: $nameLike"
}

function Get-DirectWebview([int]$appId) {
    $children = Get-CimInstance Win32_Process -Filter "ParentProcessId = $appId" -ErrorAction SilentlyContinue
    return @($children | Where-Object { $_.Name -eq "msedgewebview2.exe" } | ForEach-Object { $_.ProcessId })
}

function Get-TomoTree([int]$rootId) {
    $all = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue
    $ids = New-Object System.Collections.Generic.HashSet[int]
    [void]$ids.Add($rootId)
    $changed = $true
    while ($changed) {
        $changed = $false
        foreach ($row in $all) {
            $parent = [int]$row.ParentProcessId
            $child = [int]$row.ProcessId
            if ($ids.Contains($parent) -and -not $ids.Contains($child)) {
                [void]$ids.Add($child)
                $changed = $true
            }
        }
    }
    $result = New-Object System.Collections.Generic.List[System.Diagnostics.Process]
    foreach ($id in $ids) {
        $process = Get-Process -Id $id -ErrorAction SilentlyContinue
        if ($null -ne $process) { $result.Add($process) }
    }
    return $result
}

function Get-TreeCpu($tree) {
    $total = 0.0
    foreach ($process in $tree) {
        try { $process.Refresh(); $total += $process.TotalProcessorTime.TotalSeconds } catch { }
    }
    return $total
}

function Get-TreeMemory($tree) {
    $perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process -ErrorAction SilentlyContinue
    $private = @{}
    foreach ($entry in $perf) { $private[[int]$entry.IDProcess] = [double]$entry.WorkingSetPrivate }
    $total = 0.0
    foreach ($process in $tree) {
        if ($private.ContainsKey($process.Id)) { $total += $private[$process.Id] / 1MB }
    }
    return $total
}

function Get-TreeCommit($tree) {
    $total = 0.0
    foreach ($process in $tree) {
        try { $process.Refresh(); $total += $process.PrivateMemorySize64 / 1MB } catch { }
    }
    return $total
}

function Measure-Tomo([int]$rootId, [int]$seconds) {
    $startCpu = Get-TreeCpu (Get-TomoTree $rootId)
    $start = [DateTime]::UtcNow
    $samples = New-Object System.Collections.Generic.List[double]
    $deadline = $start.AddSeconds($seconds)
    while ([DateTime]::UtcNow -lt $deadline) {
        Start-Sleep -Seconds 3
        $samples.Add((Get-TreeMemory (Get-TomoTree $rootId)))
    }
    $cpu = (Get-TreeCpu (Get-TomoTree $rootId)) - $startCpu
    $elapsed = ([DateTime]::UtcNow - $start).TotalSeconds
    $cores = [Environment]::ProcessorCount
    return [pscustomobject]@{
        PrivateMb = [Math]::Round((($samples | Measure-Object -Average).Average), 1)
        CommitMb = [Math]::Round((Get-TreeCommit (Get-TomoTree $rootId)), 1)
        CpuPercent = [Math]::Round(($cpu / $elapsed / $cores) * 100, 3)
    }
}

function Hide-ToTray([int]$appId) {
    try { Click-UiName $appId "Hide Tomo to tray" "Button" } catch { }
    Start-Sleep -Milliseconds 800
    if ([TomoTest]::Visible([uint32]$appId)) {
        # The accessibility tree can be stale right after a page transition.
        # WM_CLOSE exercises the same close-to-tray handler as the titlebar.
        [TomoTest]::Close([uint32]$appId)
        Start-Sleep -Milliseconds 800
    }
}

function Select-Visibility([int]$appId, [string]$label, [string]$mode) {
    $expected = $mode
    $file = Join-Path $env:APPDATA "com.tomo.study\visibility.txt"
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        if (-not [TomoTest]::Visible([uint32]$appId)) {
            [TomoTest]::Hotkey()
            Start-Sleep -Milliseconds 900
        }
        [TomoTest]::ForceForeground([uint32]$appId)
        Start-Sleep -Milliseconds 900
        try { Click-UiName $appId "Settings" "Button" } catch { }
        Start-Sleep -Milliseconds 1000

        $radio = $null
        for ($find = 0; $find -lt 8 -and $null -eq $radio; $find++) {
            $root = Get-TomoElement $appId
            $radio = Find-Ui $root "*$label*" "RadioButton"
            if ($null -eq $radio) { Start-Sleep -Milliseconds 300 }
        }
        if ($null -eq $radio) { continue }

        Click-Mouse $radio
        Start-Sleep -Milliseconds 900
        $persisted = if (Test-Path -LiteralPath $file) { (Get-Content -LiteralPath $file -Raw).Trim() } else { "" }
        if ($persisted -eq $expected) {
            return [pscustomobject]@{ Found = $true; Selected = $true; Persisted = $persisted }
        }
    }
    $persisted = if (Test-Path -LiteralPath $file) { (Get-Content -LiteralPath $file -Raw).Trim() } else { "" }
    return [pscustomobject]@{ Found = $false; Selected = ($persisted -eq $expected); Persisted = $persisted }
}

if (-not (Test-Path -LiteralPath $Exe)) { throw "Missing executable: $Exe" }
$script:exe = (Resolve-Path -LiteralPath $Exe).Path

# ── Baseline reset ─────────────────────────────────────────────────────
# Each check needs a known visibility mode. Back up the app's file storage and
# any legacy WebView storage (small; tasks and sessions are user data) and
# restore them when the run ends.
$appDataRoot = Join-Path $env:APPDATA "com.tomo.study"
$storageRoot = Join-Path $appDataRoot "storage"
$webviewStorageRoot = Join-Path $env:LOCALAPPDATA "com.tomo.study\EBWebView\Default\Local Storage"
$modeFile = Join-Path $appDataRoot "visibility.txt"
$backupRoot = Join-Path $env:TEMP "tomo-validation-backup"
Get-Process tomo -ErrorAction SilentlyContinue | Stop-Process -Force
Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*com.tomo.study*" } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 3
$backupMarker = Join-Path $backupRoot "ready"
if (-not (Test-Path -LiteralPath $backupMarker)) {
    if (Test-Path -LiteralPath $backupRoot) { Remove-Item -LiteralPath $backupRoot -Recurse -Force }
    New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
    if (Test-Path -LiteralPath $storageRoot) {
        Copy-Item -LiteralPath $storageRoot -Destination (Join-Path $backupRoot "Storage") -Recurse -Force
    }
    if (Test-Path -LiteralPath $webviewStorageRoot) {
        Copy-Item -LiteralPath $webviewStorageRoot -Destination (Join-Path $backupRoot "LocalStorage") -Recurse -Force
    }
    if (Test-Path -LiteralPath $modeFile) {
        Copy-Item -LiteralPath $modeFile -Destination (Join-Path $backupRoot "visibility.txt") -Force
    }
    New-Item -ItemType File -Path $backupMarker -Force | Out-Null
}
if (Test-Path -LiteralPath $storageRoot) { Remove-Item -LiteralPath $storageRoot -Recurse -Force }
if (Test-Path -LiteralPath $webviewStorageRoot) { Remove-Item -LiteralPath $webviewStorageRoot -Recurse -Force }
if (Test-Path -LiteralPath $modeFile) { Remove-Item -LiteralPath $modeFile -Force }
Write-Host "Baseline reset: file storage and legacy WebView storage backed up and cleared for a deterministic run." -ForegroundColor DarkGray

Write-Host "Tomo summon validation" -ForegroundColor Cyan
Write-Host "Executable: $script:exe"
Write-Host "Cores: $([Environment]::ProcessorCount)"
Write-Host ""

# ?????? 1. Always-visible launch ?????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????
$proc = Start-Tomo -Accessible
$script:appPid = $proc.Id
$hwnd = [TomoTest]::Find([uint32]$proc.Id)
Check ($hwnd -ne [IntPtr]::Zero) "launch creates the native window"
Check ([TomoTest]::Visible([uint32]$proc.Id)) "default (always) mode shows Tomo at launch"

$rect = [TomoTest]::Rect([uint32]$proc.Id)
$scale = [TomoTest]::Scale([uint32]$proc.Id)
$logicalW = [Math]::Round(($rect.Right - $rect.Left) / $scale)
$logicalH = [Math]::Round(($rect.Bottom - $rect.Top) / $scale)
Check ($logicalW -ge 1160 -and $logicalW -le 1210) "window width is ~1180 logical" "$($rect.Right - $rect.Left)px outer, ~${logicalW} logical"
Check ($logicalH -ge 600 -and $logicalH -le 690) "window height clamps to the work area" "$($rect.Bottom - $rect.Top)px outer, ~${logicalH} logical"

$webviewBefore = Get-DirectWebview $proc.Id
Check ($webviewBefore.Count -ge 1) "WebView2 process tree is running" "browser pid(s): $($webviewBefore -join ',')"

[TomoTest]::ForceForeground([uint32]$proc.Id)
$visiblePerf = Measure-Tomo $proc.Id 12
[TomoTest]::ForceForeground([uint32]$proc.Id)
Start-Sleep -Milliseconds 900
Check ([TomoTest]::Visible([uint32]$proc.Id)) "window is still visible after the idle sample"
Write-Host ("INFO  visible idle: {0} MB private working set ({1} MB commit), {2}% all cores" -f $visiblePerf.PrivateMb, $visiblePerf.CommitMb, $visiblePerf.CpuPercent)
Write-Host "INFO  accessibility harness is active for functional checks; clean budgets are measured in phase 8."

# ?????? 2. Compact mode ????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????????
Click-UiName $script:appPid "Compact mode" "Button"
Start-Sleep -Milliseconds 1200
$rect = [TomoTest]::Rect([uint32]$script:appPid)
$compactW = $rect.Right - $rect.Left
$compactH = $rect.Bottom - $rect.Top
Check ($compactW -ge 460 -and $compactW -le 510) "compact mode shrinks to ~320 logical wide" "${compactW}px outer"
Check ($compactH -ge 570 -and $compactH -le 640) "compact mode shrinks to ~400 logical tall" "${compactH}px outer"
$root = Get-TomoElement $script:appPid
$wake = Find-Ui $root "Wake Tomo*" "Button"
Check ($null -ne $wake) "compact view exposes a click-to-wake control"
Click-Ui $wake
Start-Sleep -Milliseconds 1400
$rect = [TomoTest]::Rect([uint32]$script:appPid)
$restoredW = $rect.Right - $rect.Left
Check ($restoredW -ge 1160) "clicking the character wakes the full window" "${restoredW}px outer"

# ?????? 3. Only-when-I-call-him mode ?????????????????????????????????????????????????????????????????????????????????????????????????????????????????????
$mode = Select-Visibility $script:appPid "Only when I call him" "summon"
Check ($mode.Found -and $mode.Selected) "'Only when I call him' is selectable and persists in the UI"

Hide-ToTray $script:appPid
Wait-Until { -not [TomoTest]::Visible([uint32]$script:appPid) } 5000 "Tomo did not hide to the tray."
Check (-not $proc.HasExited) "hiding to tray keeps the process alive"

$hiddenPerf = Measure-Tomo $proc.Id $HiddenSeconds
Write-Host ("INFO  hidden idle: {0} MB private working set ({1} MB commit), {2}% all cores" -f $hiddenPerf.PrivateMb, $hiddenPerf.CommitMb, $hiddenPerf.CpuPercent)
Check ($hiddenPerf.CpuPercent -le 0.5) "hidden idle CPU is within 0.5% of all cores" "$($hiddenPerf.CpuPercent)%"
Check ($hiddenPerf.PrivateMb -le 200) "hidden private working set is within 200 MB" "$($hiddenPerf.PrivateMb) MB"

$webviewHidden = Get-DirectWebview $script:appPid
Check ((($webviewHidden | Sort-Object) -join ',') -eq (($webviewBefore | Sort-Object) -join ',')) "hiding does not recreate WebView2" "before=$($webviewBefore -join ',') after=$($webviewHidden -join ',')"

[TomoTest]::Hotkey()
Wait-Until { [TomoTest]::Visible([uint32]$script:appPid) } 5000 "Hotkey did not summon Tomo."
Check ([TomoTest]::IsForeground([uint32]$script:appPid)) "hotkey summons Tomo and brings him to the foreground"
$webviewShown = Get-DirectWebview $script:appPid
Check ((($webviewShown | Sort-Object) -join ',') -eq (($webviewBefore | Sort-Object) -join ',')) "summoning reuses the same WebView2 process"

# ?????? 4. Hidden-until-a-timer mode survives restart ???????????????????????????????????????????????????????????????
$mode = Select-Visibility $script:appPid "Hidden until a timer" "scheduled"
Check ($mode.Found -and $mode.Selected) "'Hidden until a timer' is selectable"
Hide-ToTray $script:appPid
Start-Sleep -Milliseconds 300
Stop-Tomo $proc
Start-Sleep -Seconds 4

$proc = Start-Tomo 5000 -Accessible
$script:appPid = $proc.Id
Start-Sleep -Seconds 2
Check (-not [TomoTest]::Visible([uint32]$script:appPid)) "timer mode starts hidden without flashing up"
[TomoTest]::Hotkey()
Wait-Until { [TomoTest]::Visible([uint32]$script:appPid) } 5000 "Hotkey did not summon Tomo from timer mode."
Check ([TomoTest]::Visible([uint32]$script:appPid)) "hotkey still summons from timer mode"

# ?????? 5. Call mode never self-appears after restart ???????????????????????????????????????????????????????????????
$mode = Select-Visibility $script:appPid "Only when I call him" "summon"
Check ($mode.Found -and $mode.Selected) "call mode reselected before restart"
Hide-ToTray $script:appPid
Start-Sleep -Milliseconds 300
Stop-Tomo $proc
Start-Sleep -Seconds 4

$proc = Start-Tomo 5000 -Accessible
$script:appPid = $proc.Id
Start-Sleep -Seconds 3
Check (-not [TomoTest]::Visible([uint32]$script:appPid)) "call mode never self-appears at launch"
Check (-not $proc.HasExited) "call mode keeps Tomo alive in the tray"

# ?? 6. Tray click summons ?????????????????????????????????????????????
$trayShown = $false
try {
    $root = [System.Windows.Automation.AutomationElement]::RootElement
    $overflowWindow = $null
    foreach ($window in $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)) {
        if ($window.Current.ClassName -eq "TopLevelWindowForOverflowXamlIsland") {
            $overflowWindow = $window
            break
        }
    }

    if ($null -eq $overflowWindow) {
        $overflowButton = $null
        foreach ($element in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
            $current = $element.Current
            if ($current.Name -eq "Show Hidden Icons" -and -not $current.IsOffscreen) {
                $overflowButton = $element
                break
            }
        }
        if ($null -ne $overflowButton) {
            $buttonRect = $overflowButton.Current.BoundingRectangle
            [TomoTest]::Click([int]($buttonRect.Left + $buttonRect.Width / 2), [int]($buttonRect.Top + $buttonRect.Height / 2))
            Start-Sleep -Milliseconds 1200
        } else {
            Write-Host "INFO  hidden-icons button not found"
        }
        foreach ($window in $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)) {
            if ($window.Current.ClassName -eq "TopLevelWindowForOverflowXamlIsland") {
                $overflowWindow = $window
                break
            }
        }
    }

    if ($null -ne $overflowWindow) {
        $trayIcon = $null
        foreach ($element in $overflowWindow.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
            $current = $element.Current
            if ($current.Name -like "Tomo*study companion*") {
                $trayIcon = $element
                break
            }
        }
        if ($null -ne $trayIcon) {
            $trayRect = $trayIcon.Current.BoundingRectangle
            [TomoTest]::Click([int]($trayRect.Left + $trayRect.Width / 2), [int]($trayRect.Top + $trayRect.Height / 2))
            $trayShown = Wait-Until { [TomoTest]::Visible([uint32]$script:appPid) } 5000 "Tray click did not show Tomo."
            if (-not $trayShown) { Write-Host "INFO  tray icon was clicked but the window stayed hidden" }
        } else {
            Write-Host "INFO  Tomo tray icon not found in the overflow window"
        }
    }
} catch {
    Write-Host "INFO  tray automation error: $($_.Exception.Message)"
}

Check $trayShown "tray click shows Tomo"
if (-not $trayShown) {
    # Fall back to the hotkey so the remaining restart check still runs.
    [TomoTest]::Hotkey()
    Start-Sleep -Seconds 1
}

# ?????? 7. Restore default mode and verify quit path ??????????????????????????????????????????????????????????????????
$mode = Select-Visibility $script:appPid "Always visible" "always"
Check ($mode.Found -and $mode.Selected) "always-visible mode restored"
Stop-Tomo $proc
Start-Sleep -Seconds 4

$proc = Start-Tomo 5000 -Accessible
$script:appPid = $proc.Id
Start-Sleep -Seconds 2
Check ([TomoTest]::Visible([uint32]$script:appPid)) "always-visible preference survives a restart"

Click-UiName $script:appPid "Settings" "Button"
Start-Sleep -Milliseconds 700
Click-UiName $script:appPid "Quit" "Button"
$exited = $proc.WaitForExit(6000)
Check $exited "Quit Tomo exits the process and removes the tray icon"
if (-not $exited) { Stop-Tomo $proc }

Start-Sleep -Seconds 6
$proc = Start-Tomo 6000 -Accessible
$script:appPid = $proc.Id
Start-Sleep -Seconds 3
Check ([TomoTest]::Visible([uint32]$script:appPid)) "launch after quit still shows Tomo in always mode" "window=$([TomoTest]::Find([uint32]$script:appPid)) alive=$(-not $proc.HasExited) webview=$((Get-DirectWebview $script:appPid) -join ',')"
Stop-Tomo $proc

# -- 8. Clean performance run (no accessibility harness) -----------------
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
Start-Sleep -Seconds 5
$proc = Start-Tomo 6000
$script:appPid = $proc.Id
Check ([TomoTest]::Visible([uint32]$script:appPid)) "clean launch shows Tomo in always mode"
$cleanVisible = Measure-Tomo $proc.Id 20
Write-Host ("INFO  clean visible idle: {0} MB private working set ({1} MB commit), {2}% all cores" -f $cleanVisible.PrivateMb, $cleanVisible.CommitMb, $cleanVisible.CpuPercent)
Check ($cleanVisible.PrivateMb -le 200) "visible private working set is within 200 MB" "$($cleanVisible.PrivateMb) MB"
Check ($cleanVisible.CpuPercent -le 2.0) "visible idle CPU is within 2% of all cores" "$($cleanVisible.CpuPercent)%"

[TomoTest]::Close([uint32]$script:appPid)
Wait-Until { -not [TomoTest]::Visible([uint32]$script:appPid) } 5000 "Close button did not hide Tomo to the tray."
Start-Sleep -Seconds 2
$cleanHidden = Measure-Tomo $proc.Id $HiddenSeconds
Write-Host ("INFO  clean hidden idle: {0} MB private working set ({1} MB commit), {2}% all cores" -f $cleanHidden.PrivateMb, $cleanHidden.CommitMb, $cleanHidden.CpuPercent)
Check ($cleanHidden.CpuPercent -le 0.5) "hidden idle CPU is within 0.5% of all cores" "$($cleanHidden.CpuPercent)%"
Check ($cleanHidden.PrivateMb -le 200) "hidden private working set is within 200 MB" "$($cleanHidden.PrivateMb) MB"
Stop-Tomo $proc

# ── Restore the user's profile ─────────────────────────────────────────
Start-Sleep -Seconds 2
if (Test-Path -LiteralPath $storageRoot) { Remove-Item -LiteralPath $storageRoot -Recurse -Force -ErrorAction SilentlyContinue }
if (Test-Path -LiteralPath $webviewStorageRoot) { Remove-Item -LiteralPath $webviewStorageRoot -Recurse -Force -ErrorAction SilentlyContinue }
if (Test-Path -LiteralPath (Join-Path $backupRoot "Storage")) {
    Copy-Item -LiteralPath (Join-Path $backupRoot "Storage") -Destination $storageRoot -Recurse -Force
}
if (Test-Path -LiteralPath (Join-Path $backupRoot "LocalStorage")) {
    Copy-Item -LiteralPath (Join-Path $backupRoot "LocalStorage") -Destination $webviewStorageRoot -Recurse -Force
}
if (Test-Path -LiteralPath (Join-Path $backupRoot "visibility.txt")) {
    Copy-Item -LiteralPath (Join-Path $backupRoot "visibility.txt") -Destination $modeFile -Force
} else {
    Remove-Item -LiteralPath $modeFile -Force -ErrorAction SilentlyContinue
}
Remove-Item -LiteralPath $backupRoot -Recurse -Force -ErrorAction SilentlyContinue
Write-Host "Profile restored." -ForegroundColor DarkGray

Write-Host ""
Write-Host ("{0} checks, {1} failed" -f $script:checks, $script:failures.Count) -ForegroundColor Cyan
if ($script:failures.Count -gt 0) {
    $script:failures | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    exit 1
}
Write-Host "All summon checks passed." -ForegroundColor Green

param(
    [string]$Exe = "C:\Users\user\tomo\src-tauri\target\release\tomo.exe",
    [int]$Seconds = 30,
    [switch]$Fresh,
    [switch]$Hide
)

$ErrorActionPreference = "Stop"

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TomoMeasure {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);

  // .NET's MainWindowHandle can resolve to Tauri's hidden helper window.
  // Pick the real Tauri window by class/title and a sane width.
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

function Get-ProcessTreeIds {
    param([int]$RootId)
    $all = Get-CimInstance Win32_Process
    $children = @{}
    foreach ($proc in $all) {
        $parent = [int]$proc.ParentProcessId
        if (-not $children.ContainsKey($parent)) { $children[$parent] = New-Object System.Collections.Generic.List[int] }
        $children[$parent].Add([int]$proc.ProcessId)
    }
    $result = New-Object System.Collections.Generic.List[int]
    $queue = New-Object System.Collections.Generic.Queue[int]
    $queue.Enqueue($RootId)
    while ($queue.Count -gt 0) {
        $current = $queue.Dequeue()
        $result.Add($current)
        if ($children.ContainsKey($current)) { foreach ($child in $children[$current]) { $queue.Enqueue($child) } }
    }
    return $result
}

function Clear-TomoData {
    Get-Process tomo -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Milliseconds 500
    $dataDir = Join-Path $env:LOCALAPPDATA "com.tomo.study"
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

    # The native shell remembers launch visibility, start-hidden, and window
    # bounds outside app storage. Reset them so a fresh measurement starts with
    # the default visible window instead of inheriting an earlier run.
    $configDir = Join-Path $env:APPDATA "com.tomo.study"
    Remove-Item (Join-Path $configDir "storage") -Recurse -Force -ErrorAction SilentlyContinue
    foreach ($name in @("visibility.txt", "start-hidden.txt", "window-state.json")) {
        Remove-Item (Join-Path $configDir $name) -Force -ErrorAction SilentlyContinue
    }
    Remove-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "Tomo" -ErrorAction SilentlyContinue
}

function Hide-TomoWindow {
    param([IntPtr]$Handle)

    # CSS can uppercase control names, and a cold WebView may expose the UIA
    # tree a little after the first paint. Retry a case-insensitive match.
    $buttonCondition = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
        [System.Windows.Automation.ControlType]::Button
    )
    $button = $null
    $findDeadline = (Get-Date).AddSeconds(15)
    do {
        $root = [System.Windows.Automation.AutomationElement]::FromHandle($Handle)
        $buttons = $root.FindAll(
            [System.Windows.Automation.TreeScope]::Descendants,
            $buttonCondition
        )
        foreach ($candidate in $buttons) {
            try {
                $name = $candidate.Current.Name
                if ($name -and $name.IndexOf(
                    "Hide Tomo to tray",
                    [System.StringComparison]::OrdinalIgnoreCase
                ) -ge 0) {
                    $button = $candidate
                    break
                }
            } catch { continue }
        }
        if ($button) { break }
        Start-Sleep -Milliseconds 300
    } while ((Get-Date) -lt $findDeadline)
    if (-not $button) { throw "Hide Tomo to tray button not found" }

    $button.GetCurrentPattern(
        [System.Windows.Automation.InvokePattern]::Pattern
    ).Invoke()
    $hideDeadline = (Get-Date).AddSeconds(8)
    while ([TomoMeasure]::IsWindowVisible($Handle) -and (Get-Date) -lt $hideDeadline) {
        Start-Sleep -Milliseconds 250
    }
    if ([TomoMeasure]::IsWindowVisible($Handle)) {
        throw "Window did not hide for the hidden footprint run"
    }
    Start-Sleep -Seconds 2
}

if ($Fresh) { Clear-TomoData }
Get-Process tomo -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 500

$process = Start-Process -FilePath $Exe -PassThru
$deadline = (Get-Date).AddSeconds(20)
$handle = [IntPtr]::Zero
do {
    Start-Sleep -Milliseconds 300
    $process.Refresh()
    $handle = [TomoMeasure]::FindAppWindow($process.Id)
} while ($handle -eq [IntPtr]::Zero -and -not $process.HasExited -and (Get-Date) -lt $deadline)
if ($process.HasExited) { throw "App exited during launch" }
if ($handle -eq [IntPtr]::Zero) { throw "App window did not appear" }

# A cold WebView2 start can take several seconds before the window is shown.
$visibleDeadline = (Get-Date).AddSeconds(15)
while (
    -not [TomoMeasure]::IsWindowVisible($handle) -and
    -not $process.HasExited -and
    (Get-Date) -lt $visibleDeadline
) {
    Start-Sleep -Milliseconds 300
}
if ($process.HasExited) { throw "App exited while waiting for its first paint" }
if (-not [TomoMeasure]::IsWindowVisible($handle)) {
    throw "App window did not become visible; rerun with -Hide to measure the hidden state"
}

[TomoMeasure]::SetForegroundWindow($handle) | Out-Null
Start-Sleep -Seconds 6
if ($Hide) { Hide-TomoWindow -Handle $handle }

$rootId = $process.Id
$processIds = Get-ProcessTreeIds -RootId $rootId
$before = Get-Process -Id $processIds -ErrorAction SilentlyContinue
$cpu0 = ($before | Measure-Object -Property CPU -Sum).Sum
$start = Get-Date
Write-Host "Measuring $Exe"
Write-Host "Root PID: $rootId"
Write-Host "Tree PIDs: $($processIds -join ', ')"
Write-Host ("Sampling for {0} seconds..." -f $Seconds)
Start-Sleep -Seconds $Seconds

$after = Get-Process -Id $processIds -ErrorAction SilentlyContinue
$cpu1 = ($after | Measure-Object -Property CPU -Sum).Sum
$elapsed = ((Get-Date) - $start).TotalSeconds
$logical = [Environment]::ProcessorCount
$cpuDelta = [double]$cpu1 - [double]$cpu0
$totalCpuPercent = ($cpuDelta / $elapsed / $logical) * 100
$singleCorePercent = ($cpuDelta / $elapsed) * 100

$perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process
$perfById = @{}
foreach ($entry in $perf) { $perfById[[int]$entry.IDProcess] = $entry }

$rows = foreach ($proc in $after) {
    $entry = $perfById[$proc.Id]
    $privateWorkingSet = if ($entry) { [double]$entry.WorkingSetPrivate } else { 0 }
    [pscustomobject]@{
        Name = $proc.ProcessName
        PID = $proc.Id
        WorkingSetMB = [math]::Round($proc.WorkingSet64 / 1MB, 1)
        PrivateWorkingSetMB = [math]::Round($privateWorkingSet / 1MB, 1)
        PrivateCommitMB = [math]::Round($proc.PrivateMemorySize64 / 1MB, 1)
        CpuSeconds = [math]::Round($proc.CPU, 2)
    }
}

$totalWorkingSet = ($rows | Measure-Object -Property WorkingSetMB -Sum).Sum
$totalPrivateWorkingSet = ($rows | Measure-Object -Property PrivateWorkingSetMB -Sum).Sum
$totalPrivateCommit = ($rows | Measure-Object -Property PrivateCommitMB -Sum).Sum

$rect = New-Object TomoMeasure+RECT
[TomoMeasure]::GetWindowRect($handle, [ref]$rect) | Out-Null
$style = [TomoMeasure]::GetWindowLongPtr($handle, -20).ToInt64()
$topmost = [bool]($style -band 0x8)
$visible = [TomoMeasure]::IsWindowVisible($handle)

Write-Host ""
$rows | Sort-Object WorkingSetMB -Descending | Format-Table -AutoSize
Write-Host ("Totals: working set {0:N1} MB | private working set {1:N1} MB | private commit {2:N1} MB" -f $totalWorkingSet, $totalPrivateWorkingSet, $totalPrivateCommit)
Write-Host ("CPU over {0:N1}s: {1:N2}% of all cores ({2:N2}% of one core)" -f $elapsed, $totalCpuPercent, $singleCorePercent)
$state = if ($visible) { "visible" } else { "hidden" }
Write-Host ("State: {0}" -f $state)
Write-Host ("Window: {0}x{1} visible={2} topmost={3}" -f ($rect.Right - $rect.Left), ($rect.Bottom - $rect.Top), $visible, $topmost)

$null = $process.CloseMainWindow()
if (-not $process.WaitForExit(5000)) { Stop-Process -Id $rootId -Force }

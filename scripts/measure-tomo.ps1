param(
    [string]$ProcessName = "tomo",
    [int]$Seconds = 20
)

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class TomoWin32 {
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT { public int X; public int Y; }

    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT point);
    [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hWnd, uint flags);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern int GetWindowRgn(IntPtr hWnd, IntPtr hRgn);
    [DllImport("gdi32.dll")] public static extern IntPtr CreateRectRgn(int x1, int y1, int x2, int y2);
    [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr hObject);
    [DllImport("gdi32.dll")] public static extern int GetRgnBox(IntPtr hRgn, out RECT rect);
}
"@

$GA_ROOT = 2
$GWL_EXSTYLE = -20
$WS_EX_TOPMOST = 0x00000008
$RGN_ERROR = 0
$NULLREGION = 1
$SIMPLEREGION = 2
$COMPLEXREGION = 3

function Get-ProcessTreeIds {
    param([int]$RootId)

    $all = Get-CimInstance Win32_Process
    $children = @{}
    foreach ($proc in $all) {
        $parent = [int]$proc.ParentProcessId
        if (-not $children.ContainsKey($parent)) {
            $children[$parent] = New-Object System.Collections.Generic.List[int]
        }
        $children[$parent].Add([int]$proc.ProcessId)
    }

    $result = New-Object System.Collections.Generic.List[int]
    $queue = New-Object System.Collections.Generic.Queue[int]
    $queue.Enqueue($RootId)

    while ($queue.Count -gt 0) {
        $current = $queue.Dequeue()
        $result.Add($current)
        if ($children.ContainsKey($current)) {
            foreach ($child in $children[$current]) {
                $queue.Enqueue($child)
            }
        }
    }

    return $result
}

function Get-TomoWindowHandle {
    param([int]$RootId)

    $process = Get-Process -Id $RootId -ErrorAction SilentlyContinue
    if ($process -and $process.MainWindowHandle -ne 0) {
        return [IntPtr]$process.MainWindowHandle
    }

    $script:foundHandle = [IntPtr]::Zero
    $callback = [TomoWin32+EnumWindowsProc]{
        param([IntPtr]$hWnd, [IntPtr]$lParam)

        [uint32]$windowPid = 0
        [void][TomoWin32]::GetWindowThreadProcessId($hWnd, [ref]$windowPid)
        if ($windowPid -eq $RootId -and [TomoWin32]::IsWindowVisible($hWnd)) {
            $script:foundHandle = $hWnd
            return $false
        }
        return $true
    }

    [void][TomoWin32]::EnumWindows($callback, [IntPtr]::Zero)
    return $script:foundHandle
}

function Get-WindowRootName {
    param([IntPtr]$Handle)

    $root = [TomoWin32]::GetAncestor($Handle, $GA_ROOT)
    if ($root -eq [IntPtr]::Zero) {
        return "<none>"
    }

    $procId = 0
    [void][TomoWin32]::GetWindowThreadProcessId($root, [ref]$procId)
    $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($proc) {
        return "$($proc.ProcessName) (PID $procId, hwnd 0x$($root.ToString('X')))"
    }
    return "PID $procId, hwnd 0x$($root.ToString('X'))"
}

$rootProcess = Get-Process -Name $ProcessName -ErrorAction Stop | Select-Object -First 1
$rootId = $rootProcess.Id
$processIds = Get-ProcessTreeIds -RootId $rootId

Write-Host "Tomo root PID: $rootId"
Write-Host "Process tree PIDs: $($processIds -join ', ')"
Write-Host ""

$perf = Get-CimInstance Win32_PerfFormattedData_PerfProc_Process
$perfById = @{}
foreach ($entry in $perf) {
    $perfById[[int]$entry.IDProcess] = $entry
}

$processes = Get-Process -Id $processIds -ErrorAction SilentlyContinue
$cpu0 = ($processes | Measure-Object -Property CPU -Sum).Sum
$start = Get-Date

Write-Host ("Sampling for {0} seconds..." -f $Seconds)
Start-Sleep -Seconds $Seconds

$processes = Get-Process -Id $processIds -ErrorAction SilentlyContinue
$cpu1 = ($processes | Measure-Object -Property CPU -Sum).Sum
$end = Get-Date
$elapsed = ($end - $start).TotalSeconds
$cpuDelta = [double]$cpu1 - [double]$cpu0
$logical = [Environment]::ProcessorCount
$totalCpuPercent = ($cpuDelta / $elapsed / $logical) * 100
$singleCorePercent = ($cpuDelta / $elapsed) * 100

$rows = foreach ($proc in $processes) {
    $perfEntry = $perfById[$proc.Id]
    $privateWorkingSet = if ($perfEntry) { [double]$perfEntry.WorkingSetPrivate } else { 0 }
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

Write-Host ""
$rows | Sort-Object WorkingSetMB -Descending | Format-Table -AutoSize

Write-Host ""
Write-Host ("Totals: working set {0:N1} MB | private working set {1:N1} MB | private commit {2:N1} MB" -f $totalWorkingSet, $totalPrivateWorkingSet, $totalPrivateCommit)
Write-Host ("CPU over {0:N1}s: {1:N2}% of all cores ({2:N2}% of one core)" -f $elapsed, $totalCpuPercent, $singleCorePercent)
Write-Host ""

$hwnd = Get-TomoWindowHandle -RootId $rootId
if ($hwnd -eq [IntPtr]::Zero) {
    Write-Host "Tomo window handle not found."
    exit 0
}

$rect = New-Object TomoWin32+RECT
[void][TomoWin32]::GetWindowRect($hwnd, [ref]$rect)
$width = $rect.Right - $rect.Left
$height = $rect.Bottom - $rect.Top

$exStyle = [long][TomoWin32]::GetWindowLongPtr($hwnd, $GWL_EXSTYLE)
$isTopmost = (($exStyle -band $WS_EX_TOPMOST) -ne 0)

$rgn = [TomoWin32]::CreateRectRgn(0, 0, 0, 0)
$rgnType = [TomoWin32]::GetWindowRgn($hwnd, $rgn)
$rgnBox = New-Object TomoWin32+RECT
$rgnBoxResult = [TomoWin32]::GetRgnBox($rgn, [ref]$rgnBox)
[void][TomoWin32]::DeleteObject($rgn)

$rgnTypeName = switch ($rgnType) {
    $RGN_ERROR { "ERROR" }
    $NULLREGION { "NULLREGION" }
    $SIMPLEREGION { "SIMPLEREGION" }
    $COMPLEXREGION { "COMPLEXREGION" }
    default { "UNKNOWN($rgnType)" }
}

Write-Host ("Window: hwnd=0x{0:X} rect=({1}, {2}) {3}x{4} visible={5} topmost={6}" -f `
    $hwnd.ToInt64(), $rect.Left, $rect.Top, $width, $height, [TomoWin32]::IsWindowVisible($hwnd), $isTopmost)
Write-Host ("Window region: {0}, box=({1}, {2})-({3}, {4})" -f `
    $rgnTypeName, $rgnBox.Left, $rgnBox.Top, $rgnBox.Right, $rgnBox.Bottom)
Write-Host ""

$points = @(
    @{ Name = "body center"; X = $rect.Left + [int]($width / 2); Y = $rect.Top + [int]($height * 0.56) },
    @{ Name = "top-left transparent corner"; X = $rect.Left + 8; Y = $rect.Top + 8 },
    @{ Name = "gap above HUD"; X = $rect.Left + [int]($width / 2); Y = $rect.Top + $height - 55 },
    @{ Name = "HUD center"; X = $rect.Left + [int]($width / 2); Y = $rect.Top + $height - 30 }
)

foreach ($point in $points) {
    $pt = New-Object TomoWin32+POINT
    $pt.X = $point.X
    $pt.Y = $point.Y
    $hit = [TomoWin32]::WindowFromPoint($pt)
    $root = [TomoWin32]::GetAncestor($hit, $GA_ROOT)
    $interactive = ($root -eq $hwnd)
    Write-Host ("Point {0,-28} ({1}, {2}) -> {3} | Tomo interactive: {4}" -f `
        $point.Name, $point.X, $point.Y, (Get-WindowRootName -Handle $hit), $interactive)
}

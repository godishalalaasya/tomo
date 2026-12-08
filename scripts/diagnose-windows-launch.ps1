param(
    [string]$Exe = "src-tauri\target\release\tomo.exe"
)

$ErrorActionPreference = "Stop"

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class TomoDiag {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

  public static List<string> WindowsForPid(int pid) {
    var rows = new List<string>();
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
      rows.Add(string.Format(
        "hwnd={0} class='{1}' title='{2}' visible={3} iconic={4} rect={5},{6} {7}x{8}",
        h, className, title, IsWindowVisible(h), IsIconic(h),
        rect.Left, rect.Top, rect.Right - rect.Left, rect.Bottom - rect.Top));
      return true;
    }, IntPtr.Zero);
    return rows;
  }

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
            foreach ($child in $children[$current]) { $queue.Enqueue($child) }
        }
    }
    return $result
}

$resolved = (Resolve-Path $Exe).Path
Write-Host "Launching $resolved"
$process = Start-Process -FilePath $resolved -PassThru
Start-Sleep -Seconds 12
$process.Refresh()
Write-Host "Root pid=$($process.Id) exited=$($process.HasExited)"
if ($process.HasExited) {
    Write-Host "Exit code=$($process.ExitCode)"
    exit 1
}

$ids = @(Get-ProcessTreeIds -RootId $process.Id)
Write-Host "Process tree: $($ids -join ', ')"
foreach ($id in $ids) {
    $proc = Get-Process -Id $id -ErrorAction SilentlyContinue
    if ($proc) {
        Write-Host ("  {0} pid={1} ws={2:N1}MB" -f $proc.ProcessName, $proc.Id, ($proc.WorkingSet64 / 1MB))
    }
}

$handle = [TomoDiag]::FindAppWindow($process.Id)
Write-Host "App hwnd=$handle"
foreach ($row in [TomoDiag]::WindowsForPid($process.Id)) { Write-Host "  $row" }

Write-Host "WebView2 processes:"
$webviews = Get-Process msedgewebview2 -ErrorAction SilentlyContinue
if ($webviews) {
    foreach ($view in $webviews) { Write-Host ("  pid={0} ws={1:N1}MB" -f $view.Id, ($view.WorkingSet64 / 1MB)) }
} else {
    Write-Host "  none"
}

$dataDir = Join-Path $env:LOCALAPPDATA "com.tomo.study"
Write-Host "Data dir: $dataDir exists=$(Test-Path $dataDir)"
if (Test-Path $dataDir) {
    Get-ChildItem $dataDir -Force | ForEach-Object { Write-Host "  $($_.Name)" }
    $webviewData = Join-Path $dataDir "EBWebView"
    Write-Host "WebView2 user data exists=$(Test-Path $webviewData)"
}

$appStorageDir = Join-Path $env:APPDATA "com.tomo.study\storage"
Write-Host "App storage dir: $appStorageDir exists=$(Test-Path $appStorageDir)"
if (Test-Path $appStorageDir) {
    $storageFiles = Get-ChildItem $appStorageDir -File
    Write-Host "  storage files=$($storageFiles.Count)"
    $storageFiles | ForEach-Object { Write-Host "  $($_.Name)" }
}

if ($handle -ne [IntPtr]::Zero) {
    Write-Host "Before ShowWindow visible=$([TomoDiag]::IsWindowVisible($handle)) iconic=$([TomoDiag]::IsIconic($handle))"
    [TomoDiag]::ShowWindow($handle, 5) | Out-Null
    Start-Sleep -Seconds 2
    Write-Host "After ShowWindow visible=$([TomoDiag]::IsWindowVisible($handle)) iconic=$([TomoDiag]::IsIconic($handle))"

    Add-Type -AssemblyName UIAutomationClient
    Add-Type -AssemblyName UIAutomationTypes
    $root = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
    $buttons = $root.FindAll(
        [System.Windows.Automation.TreeScope]::Descendants,
        [System.Windows.Automation.PropertyCondition]::new(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Button
        )
    )
    Write-Host "UIA buttons found=$($buttons.Count)"
    foreach ($button in $buttons) {
        Write-Host "  button name='$($button.Current.Name)'"
    }
}

if (-not $process.HasExited) {
    Stop-Process -Id $process.Id -Force
    Write-Host "Stopped pid=$($process.Id)"
}

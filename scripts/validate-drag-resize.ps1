param(
    [string]$Exe = "C:\Users\user\tomo\src-tauri\target\release\tomo.exe"
)

$ErrorActionPreference = "Stop"
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TomoDrag {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr lParam);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder s, int max);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr hWnd, ref POINT point);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr insertAfter, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT point);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hWnd);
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
  Start-Sleep -Milliseconds 400
  $process.Refresh()
  $handle = [TomoDrag]::FindAppWindow($process.Id)
} while ($handle -eq [IntPtr]::Zero -and -not $process.HasExited -and (Get-Date) -lt $deadline)
if ($process.HasExited) { throw "App exited during launch" }
if ($handle -eq [IntPtr]::Zero) { throw "Window not ready" }

$dpi = [TomoDrag]::GetDpiForWindow($handle)
$scale = $dpi / 96.0
[TomoDrag]::SetWindowPos($handle, [IntPtr]::Zero, 64, 0, 0, 0, 0x0001 -bor 0x0004) | Out-Null
[TomoDrag]::SetForegroundWindow($handle) | Out-Null
Start-Sleep -Milliseconds 900

function GetOuter {
  $r = New-Object TomoDrag+RECT
  [TomoDrag]::GetWindowRect($handle, [ref]$r) | Out-Null
  return [pscustomobject]@{ X = $r.Left; Y = $r.Top; Width = $r.Right - $r.Left; Height = $r.Bottom - $r.Top }
}
function MoveTo($x, $y) {
  [TomoDrag]::SetCursorPos($x, $y) | Out-Null
  Start-Sleep -Milliseconds 120
  $p = New-Object TomoDrag+POINT
  [TomoDrag]::GetCursorPos([ref]$p) | Out-Null
  return "$($p.X),$($p.Y)"
}

$before = GetOuter
"before-drag outer=$($before.X),$($before.Y) $($before.Width)x$($before.Height) scale=$scale"

# Focus click on the titlebar, clear of the window controls.
$actual = MoveTo 640 20
[TomoDrag]::mouse_event([TomoDrag]::LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 120
[TomoDrag]::mouse_event([TomoDrag]::LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 500
[TomoDrag]::SetForegroundWindow($handle) | Out-Null
Start-Sleep -Milliseconds 400

# Drag the titlebar by 50x30.
$sx = 640; $sy = 20
$actual = MoveTo $sx $sy
[TomoDrag]::mouse_event([TomoDrag]::LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 200
for ($i = 1; $i -le 15; $i++) {
  [TomoDrag]::SetCursorPos($sx + [int](50 * $i / 15), $sy + [int](30 * $i / 15)) | Out-Null
  Start-Sleep -Milliseconds 40
}
[TomoDrag]::mouse_event([TomoDrag]::LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 800
$after = GetOuter
"after-drag outer=$($after.X),$($after.Y) $($after.Width)x$($after.Height) cursor-start=$actual"

# Resize from the east edge, dragging left so the taskbar cannot interfere.
[TomoDrag]::SetWindowPos($handle, [IntPtr]::Zero, 64, 0, 0, 0, 0x0001 -bor 0x0004) | Out-Null
Start-Sleep -Milliseconds 500
$client = New-Object TomoDrag+RECT
[TomoDrag]::GetClientRect($handle, [ref]$client) | Out-Null
$origin = New-Object TomoDrag+POINT
[TomoDrag]::ClientToScreen($handle, [ref]$origin) | Out-Null
$ex = $origin.X + $client.Right - 4
$ey = $origin.Y + [int]($client.Bottom / 2)
$beforeResize = GetOuter
$actual = MoveTo $ex $ey
[TomoDrag]::mouse_event([TomoDrag]::LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 250
for ($i = 1; $i -le 12; $i++) {
  [TomoDrag]::SetCursorPos($ex - (4 * $i), $ey) | Out-Null
  Start-Sleep -Milliseconds 45
}
[TomoDrag]::mouse_event([TomoDrag]::LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 800
$afterResize = GetOuter
"before-resize outer=$($beforeResize.X),$($beforeResize.Y) $($beforeResize.Width)x$($beforeResize.Height) cursor-start=$actual target=$ex,$ey"
"after-resize outer=$($afterResize.X),$($afterResize.Y) $($afterResize.Width)x$($afterResize.Height)"

Stop-Process -Id $process.Id -Force

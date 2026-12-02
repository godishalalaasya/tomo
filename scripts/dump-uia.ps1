param([int]$ProcessId = 0, [int]$MaxDepth = 40)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class UiaWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int m);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  public static IntPtr Find(uint pid) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => {
      uint p; GetWindowThreadProcessId(h, out p);
      var c = new StringBuilder(128); GetClassName(h, c, 128);
      if (p == pid && c.ToString() == "Tauri Window") { found = h; return false; }
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@
if ($ProcessId -eq 0) { $ProcessId = (Get-Process tomo -ErrorAction Stop | Select-Object -First 1).Id }
$hwnd = [UiaWin]::Find([uint32]$ProcessId)
if ($hwnd -eq [IntPtr]::Zero) { throw "No Tauri window for pid $ProcessId" }
$window = [System.Windows.Automation.AutomationElement]::FromHandle($hwnd)
"window name='$($window.Current.Name)' class='$($window.Current.ClassName)'"

function Show-Node($element, $depth) {
    if ($depth -gt $MaxDepth) { return }
    $name = $element.Current.Name
    $type = $element.Current.ControlType.ProgrammaticName -replace 'ControlType\.', ''
    $auto = $element.Current.AutomationId
    $offscreen = if ($element.Current.IsOffscreen) { ' offscreen' } else { '' }
    if ($name -or $auto) {
        Write-Output ("{0}{1} name='{2}' id='{3}'{4}" -f ('  ' * $depth), $type, $name, $auto, $offscreen)
    }
    $walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
    $child = $walker.GetFirstChild($element)
    while ($null -ne $child) {
        Show-Node $child ($depth + 1)
        $child = $walker.GetNextSibling($child)
    }
}

Show-Node $window 0

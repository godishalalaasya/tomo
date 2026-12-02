$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class Probe {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int m);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  public static IntPtr Find(uint pid) { IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); var c=new StringBuilder(64); GetClassName(h,c,64); if(p==pid&&c.ToString()=="Tauri Window"){f=h;return false;} return true;},IntPtr.Zero); return f; }
}
"@
function Dump([int]$id) {
  $h = [Probe]::Find([uint32]$id)
  "visible=$([Probe]::IsWindowVisible($h)) iconic=$([Probe]::IsIconic($h))"
  $root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
  foreach ($el in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
    $c = $el.Current
    if ($c.ControlType.ProgrammaticName -like '*Button*' -and $c.Name) {
      "  button '$($c.Name)' offscreen=$($c.IsOffscreen) rect=$($c.BoundingRectangle)"
    }
  }
}
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--force-renderer-accessibility'
$p = Start-Process "C:\Users\user\tomo\src-tauri\target\release\tomo.exe" -PassThru
Start-Sleep -Seconds 6
Dump $p.Id
"--- after 15s idle ---"
Start-Sleep -Seconds 15
Dump $p.Id

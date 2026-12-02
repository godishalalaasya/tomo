$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class P6 {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int m);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, UIntPtr e);
  public static IntPtr Find(uint pid) { IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); var c=new StringBuilder(64); GetClassName(h,c,64); if(p==pid&&c.ToString()=="Tauri Window"){f=h;return false;} return true;},IntPtr.Zero); return f; }
  public static void Click(int x,int y){ SetCursorPos(x,y); System.Threading.Thread.Sleep(80); mouse_event(2,0,0,0,UIntPtr.Zero); mouse_event(4,0,0,0,UIntPtr.Zero); }
  public static string Class(IntPtr h){ var c=new StringBuilder(128); GetClassName(h,c,128); return c.ToString(); }
}
"@
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--force-renderer-accessibility'
Get-Process tomo -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3
$p = Start-Process "C:\Users\user\tomo\src-tauri\target\release\tomo.exe" -PassThru -WindowStyle Normal
Start-Sleep -Seconds 6
[void][P6]::PostMessage([P6]::Find([uint32]$p.Id), 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)
Start-Sleep -Seconds 2
$root = [System.Windows.Automation.AutomationElement]::RootElement
$show = $null
foreach ($el in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
  if ($el.Current.Name -eq "Show Hidden Icons" -and -not $el.Current.IsOffscreen) { $show = $el; break }
}
"show hidden icons found=$($null -ne $show) rect=$($show.Current.BoundingRectangle)"
$r = $show.Current.BoundingRectangle
[P6]::Click([int]($r.Left + $r.Width/2), [int]($r.Top + $r.Height/2))
Start-Sleep -Seconds 1
"--- after overflow ---"
$windows = $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)
foreach ($w in $windows) {
  $c = $w.Current
  $cls = $c.ClassName
  if ($c.Name -notlike "*OpenCode*" -and ($c.Name -or $cls -match "Overflow|Tray|Notify|Xaml")) {
    "window class='$cls' name='$($c.Name)' rect=$($c.BoundingRectangle)"
    foreach ($el in $w.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
      $ec = $el.Current
      if ($ec.Name -like "*Tomo*" -or $ec.Name -like "*study companion*") {
        "   $($ec.ControlType.ProgrammaticName) name='$($ec.Name)' offscreen=$($ec.IsOffscreen) rect=$($ec.BoundingRectangle) class='$($ec.ClassName)'"
      }
    }
  }
}

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class P3 {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int m);
  public static IntPtr Find(uint pid) { IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); var c=new StringBuilder(64); GetClassName(h,c,64); if(p==pid&&c.ToString()=="Tauri Window"){f=h;return false;} return true;},IntPtr.Zero); return f; }
}
"@
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--force-renderer-accessibility'
Get-Process tomo -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3
$p = Start-Process "C:\Users\user\tomo\src-tauri\target\release\tomo.exe" -PassThru
Start-Sleep -Seconds 6
$root = [System.Windows.Automation.AutomationElement]::FromHandle([P3]::Find([uint32]$p.Id))
$settings = $null
foreach ($el in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
  if ($el.Current.Name -eq "Settings" -and $el.Current.ControlType.ProgrammaticName -like "*Button*") { $settings = $el; break }
}
"settings found=$($null -ne $settings)"
$settings.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
Start-Sleep -Seconds 2
$root = [System.Windows.Automation.AutomationElement]::FromHandle([P3]::Find([uint32]$p.Id))
foreach ($el in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
  $c = $el.Current
  if ($c.ControlType.ProgrammaticName -like "*Radio*" -or $c.Name -match 'visibility|when I call|timer|Always visible') {
    "$($c.ControlType.ProgrammaticName) name='$($c.Name)' offscreen=$($c.IsOffscreen) rect=$($c.BoundingRectangle)"
  }
}

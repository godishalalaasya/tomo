$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class P5 {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int m);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  public static IntPtr Find(uint pid) { IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); var c=new StringBuilder(64); GetClassName(h,c,64); if(p==pid&&c.ToString()=="Tauri Window"){f=h;return false;} return true;},IntPtr.Zero); return f; }
}
"@
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--force-renderer-accessibility'
Get-Process tomo -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 3
$p = Start-Process "C:\Users\user\tomo\src-tauri\target\release\tomo.exe" -PassThru -WindowStyle Normal
Start-Sleep -Seconds 6
[void][P5]::PostMessage([P5]::Find([uint32]$p.Id), 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)
Start-Sleep -Seconds 2
$root = [System.Windows.Automation.AutomationElement]::RootElement
foreach ($el in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)) {
  $c = $el.Current
  if ($c.Name -like "*Tomo*" -or $c.Name -like "*hidden icon*") {
    $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
    $anc = $walker.GetParent($el); $path = @()
    for ($i=0; $i -lt 4 -and $null -ne $anc; $i++) { $path += ($anc.Current.ClassName + "/" + $anc.Current.Name); $anc = $walker.GetParent($anc) }
    "$($c.ControlType.ProgrammaticName) name='$($c.Name)' offscreen=$($c.IsOffscreen) rect=$($c.BoundingRectangle) path=$($path -join ' < ')"
  }
}

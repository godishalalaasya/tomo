$ErrorActionPreference = "Stop"
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class P4 {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int m);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  public static IntPtr Find(uint pid) { IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ uint p; GetWindowThreadProcessId(h,out p); var c=new StringBuilder(64); GetClassName(h,c,64); if(p==pid&&c.ToString()=="Tauri Window"){f=h;return false;} return true;},IntPtr.Zero); return f; }
  public static void Restore(uint pid) { IntPtr h=Find(pid); if (h!=IntPtr.Zero) { ShowWindow(h,9); SetForegroundWindow(h);} }
}
"@
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS='--force-renderer-accessibility'
$p = Start-Process "C:\Users\user\tomo\src-tauri\target\release\tomo.exe" -PassThru
foreach ($step in @(2,5,8,12,16,20,25)) {
  Start-Sleep -Milliseconds 1500
  $h = [P4]::Find([uint32]$p.Id)
  "t~$step iconic=$([P4]::IsIconic($h)) visible=$([P4]::IsWindowVisible($h))"
  if ($step -in @(5,12)) { [P4]::Restore([uint32]$p.Id); "  restored" }
}
Start-Sleep -Seconds 3
$h = [P4]::Find([uint32]$p.Id)
"final iconic=$([P4]::IsIconic($h)) visible=$([P4]::IsWindowVisible($h))"

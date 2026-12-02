param([int]$ProcessId = 0, [int]$MaxDepth = 6)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

if ($ProcessId -eq 0) {
    $ProcessId = (Get-Process tomo -ErrorAction Stop | Select-Object -First 1).Id
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$cond = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ProcessIdProperty, $ProcessId)
$window = $root.FindFirst([System.Windows.Automation.TreeScope]::Children, $cond)
if ($null -eq $window) { throw "No UIA window for pid $ProcessId" }

function Show-Node($element, $depth) {
    if ($depth -gt $MaxDepth) { return }
    $name = $element.Current.Name
    $type = $element.Current.ControlType.ProgrammaticName -replace 'ControlType\.', ''
    $auto = $element.Current.AutomationId
    $offscreen = if ($element.Current.IsOffscreen) { ' offscreen' } else { '' }
    if ($name -or $auto) {
        Write-Output ("{0}{1} [{2}] name='{3}' id='{4}'{5}" -f ('  ' * $depth), $type, '', $name, $auto, $offscreen)
    }
    $walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
    $child = $walker.GetFirstChild($element)
    while ($null -ne $child) {
        Show-Node $child ($depth + 1)
        $child = $walker.GetNextSibling($child)
    }
}

Show-Node $window 0

param(
    [string]$ProcessName = "tomo",
    [int]$Seconds = 30,
    [int]$SampleMs = 250
)

$ErrorActionPreference = "Stop"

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

$rootProcess = Get-Process -Name $ProcessName -ErrorAction Stop | Select-Object -First 1
$rootId = $rootProcess.Id
$processIds = Get-ProcessTreeIds -RootId $rootId
$logical = [Environment]::ProcessorCount

Write-Host "Tomo root PID: $rootId"
Write-Host "Process tree PIDs: $($processIds -join ', ')"
Write-Host ("Sampling every {0} ms for {1} seconds." -f $SampleMs, $Seconds)
Write-Host "Click each Rehearse button in Settings while this runs."
Write-Host ""

$processes = Get-Process -Id $processIds -ErrorAction SilentlyContinue
$lastCpu = ($processes | Measure-Object -Property CPU -Sum).Sum
$lastTime = Get-Date
$endTime = $lastTime.AddSeconds($Seconds)
$samples = New-Object System.Collections.Generic.List[double]
$peak = 0.0
$peakAt = $null
$peakWorkingSet = 0.0
$peakPrivate = 0.0

while ((Get-Date) -lt $endTime) {
    Start-Sleep -Milliseconds $SampleMs

    $now = Get-Date
    $processes = Get-Process -Id $processIds -ErrorAction SilentlyContinue
    $cpu = ($processes | Measure-Object -Property CPU -Sum).Sum
    $elapsed = ($now - $lastTime).TotalSeconds
    if ($elapsed -le 0) { continue }

    $percent = (($cpu - $lastCpu) / $elapsed / $logical) * 100
    if ($percent -lt 0) { $percent = 0 }
    $samples.Add($percent)

    if ($percent -gt $peak) {
        $peak = $percent
        $peakAt = $now
    }

    $workingSet = ($processes | Measure-Object -Property WorkingSet64 -Sum).Sum / 1MB
    $privateCommit = ($processes | Measure-Object -Property PrivateMemorySize64 -Sum).Sum / 1MB
    if ($workingSet -gt $peakWorkingSet) { $peakWorkingSet = $workingSet }
    if ($privateCommit -gt $peakPrivate) { $peakPrivate = $privateCommit }

    $lastCpu = $cpu
    $lastTime = $now
}

$processes = Get-Process -Id $processIds -ErrorAction SilentlyContinue
$workingSet = ($processes | Measure-Object -Property WorkingSet64 -Sum).Sum / 1MB
$privateCommit = ($processes | Measure-Object -Property PrivateMemorySize64 -Sum).Sum / 1MB
$average = if ($samples.Count) { ($samples | Measure-Object -Average).Average } else { 0 }
$sorted = $samples | Sort-Object
$p95 = if ($sorted.Count) {
    $sorted[[Math]::Min($sorted.Count - 1, [Math]::Floor($sorted.Count * 0.95))]
} else {
    0
}

Write-Host ""
Write-Host ("Samples: {0}" -f $samples.Count)
Write-Host ("CPU peak: {0:N2}% of all cores" -f $peak)
Write-Host ("CPU average: {0:N2}% of all cores" -f $average)
Write-Host ("CPU p95: {0:N2}% of all cores" -f $p95)
if ($peakAt) {
    Write-Host ("Peak sample time: {0:HH:mm:ss.fff}" -f $peakAt)
}
Write-Host ("Working set: {0:N1} MB | private commit: {1:N1} MB" -f $workingSet, $privateCommit)
Write-Host ("Peak working set: {0:N1} MB | peak private commit: {1:N1} MB" -f $peakWorkingSet, $peakPrivate)
Write-Host ""
Write-Host "Compare the peak against the <=2% visible idle / short-burst budget."
Write-Host "Compare peak private commit against the <=200 MB memory budget."

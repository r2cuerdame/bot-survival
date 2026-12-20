$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Out-Json($items) { ConvertTo-Json -InputObject @($items) -Depth 6 -Compress }
$groups = @('Gemini Models', 'Claude and GPT models')
$script:code = 'read_failed'
try {
    $exe = (Get-Command agy -ErrorAction SilentlyContinue).Source
    if (-not $exe) { $exe = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe' }
    if (-not (Test-Path $exe)) { $script:code = 'not_found'; throw 'x' }
    $script:code = 'run_failed'
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $exe; $psi.Arguments = 'usage'
    $psi.UseShellExecute = $false; $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $p = [System.Diagnostics.Process]::Start($psi)
    $task = $p.StandardOutput.ReadToEndAsync()
    if (-not $p.WaitForExit(20000)) { try { $p.Kill() } catch {}; $script:code = 'timeout'; throw 'x' }
    $text = $task.Result
    $script:code = 'read_failed'
    $map = [ordered]@{}
    foreach ($g in $groups) { $map[$g] = New-Object System.Collections.ArrayList }
    foreach ($line in ($text -split "`r?`n")) {
        $c = $line -split "`t"
        if ($c.Count -lt 3) { continue }
        $name = $c[0].Trim(); $label = $c[1].Trim(); $val = $c[2].Trim()
        $reset = if ($c.Count -ge 4) { $c[3].Trim() } else { '' }
        if (-not $map.Contains($name)) { $map[$name] = New-Object System.Collections.ArrayList }
        $kind = if ($label -match 'Five Hour|5\s*h') { '5h' } elseif ($label -match 'Week') { 'week' } else { $label }
        $pct = $null; $state = 'ok'
        if ($val -match '^\s*(\d+(?:\.\d+)?)\s*%') {
            $pct = [double]$Matches[1]
            if ($pct -le 0) { $state = 'blocked' }
        } elseif ($val -match 'disabled') { $state = 'disabled' }
        else { $state = 'unknown' }
        $resetsAt = $null
        if ($reset) {
            try { $resetsAt = ([DateTimeOffset]::Parse($reset, [Globalization.CultureInfo]::InvariantCulture)).UtcDateTime.ToString('yyyy-MM-ddTHH:mm:ssZ') } catch {}
        }
        [void]$map[$name].Add([ordered]@{ kind = $kind; remainingPct = $pct; resetsAt = $resetsAt; state = $state })
    }
    $out = @()
    foreach ($k in $map.Keys) {
        $w = @($map[$k])
        $err = if ($w.Count -eq 0) { 'no_data' } else { $null }
        $out += [ordered]@{ name = $k; windows = $w; error = $err }
    }
    Out-Json $out
} catch {
    $c = $script:code
    if ($_.Exception -is [System.UnauthorizedAccessException] -or $_.Exception.InnerException -is [System.UnauthorizedAccessException]) { $c = 'access_denied' }
    Out-Json ($groups | ForEach-Object { [ordered]@{ name = $_; windows = @(); error = $c } })
}

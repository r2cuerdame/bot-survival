$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
function Out-Json($items) { ConvertTo-Json -InputObject @($items) -Depth 6 -Compress }
function To-Iso([double]$unix) { ([DateTimeOffset]::FromUnixTimeSeconds([long]$unix)).UtcDateTime.ToString('yyyy-MM-ddTHH:mm:ssZ') }
function Get-ErrCode($e) {
    $x = $e.Exception
    while ($x.InnerException -and -not ($x -is [System.UnauthorizedAccessException] -or $x -is [System.IO.IOException])) { $x = $x.InnerException }
    if ($script:code) { return $script:code }
    if ($x -is [System.UnauthorizedAccessException]) { return 'access_denied' }
    if ($x -is [System.IO.FileNotFoundException] -or $x -is [System.IO.DirectoryNotFoundException]) { return 'not_found' }
    if ($x -is [System.IO.IOException]) { return 'locked' }
    return 'read_failed'
}
function Read-Shared($path) {
    $fs = New-Object System.IO.FileStream($path, 'Open', 'Read', 'ReadWrite')
    try { $sr = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8); $sr.ReadToEnd() } finally { $fs.Dispose() }
}
$script:code = $null
try {
    $root = Join-Path $env:USERPROFILE '.codex\sessions'
    if (-not (Test-Path $root)) { $script:code = 'no_sessions'; throw 'x' }
    $files = Get-ChildItem $root -Recurse -Filter 'rollout-*.jsonl' | Sort-Object LastWriteTime -Descending | Select-Object -First 8
    $rl = $null; $ts = $null
    foreach ($f in $files) {
        $lines = (Read-Shared $f.FullName) -split "`n"
        for ($i = $lines.Count - 1; $i -ge 0; $i--) {
            $l = $lines[$i]
            if ($l.IndexOf('"rate_limits"') -lt 0) { continue }
            try { $ev = $l | ConvertFrom-Json } catch { continue }
            $cand = $null
            if ($ev.payload -and $ev.payload.type -eq 'token_count' -and $ev.payload.rate_limits) { $cand = $ev.payload.rate_limits }
            if ($cand -and ($cand.primary -or $cand.secondary)) { $rl = $cand; $ts = $ev.timestamp; break }
        }
        if ($rl) { break }
    }
    if (-not $rl) { $script:code = 'no_record'; throw 'x' }
    $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $wins = @()
    foreach ($slot in @($rl.primary, $rl.secondary)) {
        if (-not $slot) { continue }
        $wm = [int]$slot.window_minutes
        $kind = if ($wm -eq 300) { '5h' } elseif ($wm -eq 10080) { 'week' } else { "${wm}m" }
        $used = [double]$slot.used_percent
        $rem = [math]::Round([math]::Max(0, 100 - $used), 1)
        $resetsAt = $null; $state = 'ok'
        if ($slot.resets_at) {
            $resetsAt = To-Iso $slot.resets_at
        }
        if ($rem -le 0) { $state = 'blocked' }
        $wins += [ordered]@{ kind = $kind; remainingPct = $rem; resetsAt = $resetsAt; state = $state }
    }
    $obs = $null
    if ($ts -is [datetime]) { $obs = $ts.ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ') }
    elseif ($ts) { try { $obs = ([DateTimeOffset]::Parse("$ts", [Globalization.CultureInfo]::InvariantCulture)).UtcDateTime.ToString('yyyy-MM-ddTHH:mm:ssZ') } catch {} }
    Out-Json @([ordered]@{ name = 'Codex'; windows = $wins; observedAt = $obs; error = $null })
} catch {
    Out-Json @([ordered]@{ name = 'Codex'; windows = @(); observedAt = $null; error = (Get-ErrCode $_) })
}

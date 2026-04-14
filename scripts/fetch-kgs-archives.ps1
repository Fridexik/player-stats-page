param(
    [string]$DuelsPath = (Join-Path $PSScriptRoot '..\src\data\duelsData.js'),
    [string]$SeasonsPath = (Join-Path $PSScriptRoot '..\src\data\seasonsData.js'),
    [switch]$FastArchiveOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$script:KnownSgfOverrides = @{
    '2025-10-08|fridex|matous' = 'https://files.gokgs.com/games/2025/10/8/Matous-Fridex.sgf'
    '2025-10-08|matous|fridex' = 'https://files.gokgs.com/games/2025/10/8/Matous-Fridex.sgf'
    '2026-03-04|fridex|grdddj' = 'https://files.gokgs.com/games/2026/3/4/grdddj-Fridex.sgf'
    '2026-03-04|grdddj|fridex' = 'https://files.gokgs.com/games/2026/3/4/grdddj-Fridex.sgf'
}

$script:RequestHeaders = @{
    'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0 Safari/537.36'
    'Accept' = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
}

function Get-KgsNick {
    param([string]$Text)

    if ([string]::IsNullOrWhiteSpace($Text)) {
        return $null
    }

    $match = [regex]::Match($Text, '\(([^()]+)\)\s*$')
    if ($match.Success) {
        return $match.Groups[1].Value.Trim()
    }

    return $null
}

function Remove-Diacritics {
    param([string]$Text)

    if ([string]::IsNullOrWhiteSpace($Text)) {
        return ''
    }

    $normalized = $Text.Normalize([Text.NormalizationForm]::FormD)
    $builder = New-Object System.Text.StringBuilder

    foreach ($char in $normalized.ToCharArray()) {
        if ([Globalization.CharUnicodeInfo]::GetUnicodeCategory($char) -ne [Globalization.UnicodeCategory]::NonSpacingMark) {
            [void]$builder.Append($char)
        }
    }

    return $builder.ToString().Normalize([Text.NormalizationForm]::FormC)
}

function Convert-CzechDateToKey {
    param([string]$Text)

    if ([string]::IsNullOrWhiteSpace($Text)) {
        return $null
    }

    $months = @{
        'ledna' = 1
        'unora' = 2
        'brezna' = 3
        'dubna' = 4
        'kvetna' = 5
        'cervna' = 6
        'cervence' = 7
        'srpna' = 8
        'zari' = 9
        'rijna' = 10
        'listopadu' = 11
        'prosince' = 12
    }

    $match = [regex]::Match($Text.Trim(), '^(\d{1,2})\.\s+([^\s]+)\s+(\d{4})$')
    if (-not $match.Success) {
        return $null
    }

    $day = [int]$match.Groups[1].Value
    $monthName = Remove-Diacritics ($match.Groups[2].Value.ToLowerInvariant())
    $year = [int]$match.Groups[3].Value

    if (-not $months.ContainsKey($monthName)) {
        return $null
    }

    return '{0:D4}-{1:D2}-{2:D2}' -f $year, $months[$monthName], $day
}

function Get-CleanHtmlText {
    param([string]$Html)

    if ([string]::IsNullOrWhiteSpace($Html)) {
        return ''
    }

    return [System.Net.WebUtility]::HtmlDecode(([regex]::Replace($Html, '<.*?>', '') -replace '\s+', ' ').Trim())
}

function Get-ArchiveEntries {
    param(
        [string]$User,
        [int]$Year,
        [int]$Month
    )

    $cacheKey = '{0}|{1:D4}|{2:D2}' -f $User, $Year, $Month
    if ($script:ArchiveCache.ContainsKey($cacheKey)) {
        return $script:ArchiveCache[$cacheKey]
    }

    $archiveUrl = 'https://www.gokgs.com/gameArchives.jsp?user={0}&year={1}&month={2}' -f [uri]::EscapeDataString($User), $Year, $Month

    try {
        $html = (Invoke-WebRequest $archiveUrl -UseBasicParsing -Headers $script:RequestHeaders -TimeoutSec 12).Content
    }
    catch {
        Write-Warning ("Could not load KGS archive page for {0} {1:D4}-{2:D2}: {3}" -f $User, $Year, $Month, $_.Exception.Message)
        $script:ArchiveCache[$cacheKey] = @()
        return @()
    }

    $entries = New-Object System.Collections.Generic.List[object]
    $rowMatches = [regex]::Matches($html, '(?is)<tr>(.*?)</tr>')

    foreach ($row in $rowMatches) {
        $cells = [regex]::Matches($row.Groups[1].Value, '(?is)<td.*?>(.*?)</td>')
        if ($cells.Count -lt 7) {
            continue
        }

        $viewHtml = $cells[0].Groups[1].Value
        $whiteHtml = $cells[1].Groups[1].Value
        $blackHtml = $cells[2].Groups[1].Value
        $startHtml = $cells[4].Groups[1].Value
        $resultHtml = $cells[6].Groups[1].Value

        $sgfMatch = [regex]::Match($viewHtml, 'href="([^"]+\.sgf[^"]*)"', 'IgnoreCase')
        $sgfUrl = if ($sgfMatch.Success) { $sgfMatch.Groups[1].Value } else { $null }
        $startText = Get-CleanHtmlText $startHtml
        $dateKey = $null

        if ($startText -match '^(\d{1,2})\/(\d{1,2})\/(\d{2})') {
            $dateKey = '{0:D4}-{1:D2}-{2:D2}' -f (2000 + [int]$Matches[3]), [int]$Matches[1], [int]$Matches[2]
        }

        $entries.Add([pscustomobject]@{
            white = Get-CleanHtmlText $whiteHtml
            black = Get-CleanHtmlText $blackHtml
            dateKey = $dateKey
            result = Get-CleanHtmlText $resultHtml
            sgf = $sgfUrl
            archiveUrl = $archiveUrl
        })
    }

    $script:ArchiveCache[$cacheKey] = $entries
    return $entries
}

function Test-SgfUrl {
    param([string]$Url)

    if ([string]::IsNullOrWhiteSpace($Url)) {
        return $false
    }

    if ($script:SgfUrlCache.ContainsKey($Url)) {
        return $script:SgfUrlCache[$Url]
    }

    try {
        Invoke-WebRequest -Uri $Url -Method Head -UseBasicParsing -Headers $script:RequestHeaders -TimeoutSec 8 | Out-Null
        $script:SgfUrlCache[$Url] = $true
    }
    catch {
        $script:SgfUrlCache[$Url] = $false
    }

    return $script:SgfUrlCache[$Url]
}

function Get-SgfContent {
    param([string]$Url)

    if ([string]::IsNullOrWhiteSpace($Url)) {
        return $null
    }

    if ($script:SgfContentCache.ContainsKey($Url)) {
        return $script:SgfContentCache[$Url]
    }

    try {
        $content = (Invoke-WebRequest -Uri $Url -UseBasicParsing -Headers $script:RequestHeaders -TimeoutSec 15).Content

        if (-not [string]::IsNullOrWhiteSpace($content)) {
            $script:SgfContentCache[$Url] = $content
        }
        else {
            $script:SgfContentCache[$Url] = $null
        }
    }
    catch {
        $script:SgfContentCache[$Url] = $null
    }

    return $script:SgfContentCache[$Url]
}

function Normalize-KgsText {
    param([string]$Text)

    if ([string]::IsNullOrWhiteSpace($Text)) {
        return ''
    }

    return ([regex]::Replace($Text.ToLowerInvariant(), '[^a-z0-9]+', ''))
}

function Get-LevenshteinDistance {
    param(
        [string]$Left,
        [string]$Right
    )

    if ($null -eq $Left) { $Left = '' }
    if ($null -eq $Right) { $Right = '' }

    $n = $Left.Length
    $m = $Right.Length

    if ($n -eq 0) { return $m }
    if ($m -eq 0) { return $n }

    $matrix = New-Object 'int[,]' ($n + 1), ($m + 1)

    for ($i = 0; $i -le $n; $i++) { $matrix[$i, 0] = $i }
    for ($j = 0; $j -le $m; $j++) { $matrix[0, $j] = $j }

    for ($i = 1; $i -le $n; $i++) {
        for ($j = 1; $j -le $m; $j++) {
            $cost = if ($Left[$i - 1] -eq $Right[$j - 1]) { 0 } else { 1 }
            $deletion = $matrix[($i - 1), $j] + 1
            $insertion = $matrix[$i, ($j - 1)] + 1
            $substitution = $matrix[($i - 1), ($j - 1)] + $cost
            $matrix[$i, $j] = [Math]::Min([Math]::Min($deletion, $insertion), $substitution)
        }
    }

    return $matrix[$n, $m]
}

function Get-NickCaseVariants {
    param([string]$Nick)

    if ([string]::IsNullOrWhiteSpace($Nick)) {
        return @()
    }

    $variants = New-Object System.Collections.Generic.List[string]
    foreach ($value in @(
        $Nick,
        $Nick.ToLowerInvariant(),
        ($Nick.Substring(0, 1).ToUpperInvariant() + $Nick.Substring(1).ToLowerInvariant())
    )) {
        if (-not [string]::IsNullOrWhiteSpace($value) -and -not $variants.Contains($value)) {
            $variants.Add($value)
        }
    }

    return $variants
}

function Get-NickMatchScore {
    param(
        [string]$Expected,
        [string]$Actual
    )

    $expectedNorm = Normalize-KgsText $Expected
    $actualNorm = Normalize-KgsText $Actual

    if ([string]::IsNullOrWhiteSpace($expectedNorm) -or [string]::IsNullOrWhiteSpace($actualNorm)) {
        return 0
    }

    if ($expectedNorm -eq $actualNorm) {
        return 100
    }

    if ($expectedNorm.Contains($actualNorm) -or $actualNorm.Contains($expectedNorm)) {
        return 75
    }

    $distance = Get-LevenshteinDistance $expectedNorm $actualNorm
    if ($distance -le 1) {
        return 65
    }

    if ($distance -le 2 -and [Math]::Min($expectedNorm.Length, $actualNorm.Length) -ge 5) {
        return 55
    }

    $prefixLength = [Math]::Min(4, [Math]::Min($expectedNorm.Length, $actualNorm.Length))
    if ($prefixLength -ge 3 -and $expectedNorm.Substring(0, $prefixLength) -eq $actualNorm.Substring(0, $prefixLength)) {
        return 40
    }

    return 0
}

function Get-DuelWinnerColor {
    param([string]$ResultText)

    if ([string]::IsNullOrWhiteSpace($ResultText)) {
        return $null
    }

    $trimmed = $ResultText.Trim()
    if ($trimmed.StartsWith('Č+') -or $trimmed.StartsWith('C+')) {
        return 'black'
    }
    if ($trimmed.StartsWith('B+') -or $trimmed.StartsWith('W+')) {
        return 'white'
    }

    return $null
}

function Get-ArchiveWinnerColor {
    param([string]$ResultText)

    if ([string]::IsNullOrWhiteSpace($ResultText)) {
        return $null
    }

    $trimmed = $ResultText.Trim().ToUpperInvariant()
    if ($trimmed.StartsWith('B+')) {
        return 'black'
    }
    if ($trimmed.StartsWith('W+')) {
        return 'white'
    }

    return $null
}

function Get-BestArchiveMatch {
    param(
        [object]$Duel,
        [string]$DateKey,
        [string]$BlackNick,
        [string]$WhiteNick,
        [switch]$SkipDirectProbe
    )

    $year = [int]$DateKey.Substring(0, 4)
    $month = [int]$DateKey.Substring(5, 2)
    $day = [int]$DateKey.Substring(8, 2)
    $archiveOwner = if ($BlackNick) { $BlackNick } elseif ($WhiteNick) { $WhiteNick } else { $null }
    $archiveUrl = if ($archiveOwner) {
        'https://www.gokgs.com/gameArchives.jsp?user={0}&year={1}&month={2}' -f [uri]::EscapeDataString($archiveOwner), $year, $month
    }
    else {
        $null
    }

    if (-not $SkipDirectProbe -and $BlackNick -and $WhiteNick) {
        $overrideKey = '{0}|{1}|{2}' -f $DateKey, (Normalize-KgsText $BlackNick), (Normalize-KgsText $WhiteNick)
        if ($script:KnownSgfOverrides.ContainsKey($overrideKey)) {
            $overrideUrl = $script:KnownSgfOverrides[$overrideKey]
            if (Test-SgfUrl $overrideUrl) {
                return [pscustomobject]@{
                    sgf = $overrideUrl
                    archiveUrl = $archiveUrl
                    result = $null
                    matchType = 'manual-override'
                }
            }
        }

        $whiteVariants = Get-NickCaseVariants $WhiteNick
        $blackVariants = Get-NickCaseVariants $BlackNick
        $baseList = New-Object System.Collections.Generic.List[string]

        foreach ($whiteVariant in $whiteVariants) {
            foreach ($blackVariant in $blackVariants) {
                foreach ($candidateBase in @(
                    ('https://files.gokgs.com/games/{0}/{1}/{2}/{3}-{4}' -f $year, $month, $day, $whiteVariant, $blackVariant),
                    ('https://files.gokgs.com/games/{0}/{1}/{2}/{3}-{4}' -f $year, $month, $day, $blackVariant, $whiteVariant)
                )) {
                    if (-not $baseList.Contains($candidateBase)) {
                        $baseList.Add($candidateBase)
                    }
                }
            }
        }

        foreach ($base in $baseList) {
            foreach ($suffix in @('.sgf', '-1.sgf', '-2.sgf')) {
                $candidateUrl = $base + $suffix
                if (Test-SgfUrl $candidateUrl) {
                    return [pscustomobject]@{
                        sgf = $candidateUrl
                        archiveUrl = $archiveUrl
                        result = $null
                        matchType = 'direct-probe'
                    }
                }
            }
        }
    }

    $candidateUsers = @($BlackNick, $WhiteNick) | Where-Object { $_ } | Select-Object -Unique
    $expectedWinner = Get-DuelWinnerColor $Duel.result
    $bestEntry = $null
    $bestScore = -1

    foreach ($user in $candidateUsers) {
        $entriesOnDate = @(Get-ArchiveEntries -User $user -Year $year -Month $month | Where-Object { $_.dateKey -eq $DateKey })

        foreach ($entry in $entriesOnDate) {
            $score = 0

            $score += Get-NickMatchScore $BlackNick $entry.black
            $score += Get-NickMatchScore $WhiteNick $entry.white
            $score -= [Math]::Max((Get-NickMatchScore $BlackNick $entry.white), (Get-NickMatchScore $WhiteNick $entry.black))

            if ($entry.black -ieq $user -or $entry.white -ieq $user) {
                $score += 8
            }

            $archiveWinner = Get-ArchiveWinnerColor $entry.result
            if ($expectedWinner -and $archiveWinner -and $expectedWinner -eq $archiveWinner) {
                $score += 10
            }

            if ($entry.sgf) {
                $score += 6
            }

            if ((-not $BlackNick -or -not $WhiteNick) -and $entriesOnDate.Count -eq 1) {
                $score += 35
            }

            if ($score -gt $bestScore) {
                $bestScore = $score
                $bestEntry = $entry
            }
        }
    }

    if ($bestEntry -and $bestScore -ge 60) {
        return [pscustomobject]@{
            sgf = $bestEntry.sgf
            archiveUrl = $bestEntry.archiveUrl
            result = $bestEntry.result
            matchType = 'archive-heuristic'
        }
    }

    if ($archiveUrl) {
        return [pscustomobject]@{
            sgf = $null
            archiveUrl = $archiveUrl
            result = $null
            matchType = 'archive-only'
        }
    }

    return $null
}

function Update-DuelArchiveData {
    param(
        [object[]]$Duels,
        [string]$Label = 'dataset',
        [switch]$SkipRemoteLookup,
        [switch]$SkipDirectProbe
    )

    $matchedArchives = 0
    $matchedSgf = 0
    $missingNick = 0
    $heuristicMatches = 0

    foreach ($duel in $Duels) {
        if ($duel.sgf -and $duel.sgfContent) {
            $matchedArchives++
            $matchedSgf++
            continue
        }

        $dateKey = Convert-CzechDateToKey $duel.date
        $blackSource = if ($duel.blackPlayer) { $duel.blackPlayer } else { $duel.homePlayer }
        $whiteSource = if ($duel.whitePlayer) { $duel.whitePlayer } else { $duel.awayPlayer }
        $blackNick = Get-KgsNick $blackSource
        $whiteNick = Get-KgsNick $whiteSource

        $duel | Add-Member -NotePropertyName kgsBlack -NotePropertyValue $blackNick -Force
        $duel | Add-Member -NotePropertyName kgsWhite -NotePropertyValue $whiteNick -Force
        $duel | Add-Member -NotePropertyName sgfContent -NotePropertyValue $duel.sgfContent -Force

        $fallbackOwner = if ($blackNick) { $blackNick } elseif ($whiteNick) { $whiteNick } else { $null }
        if ($fallbackOwner -and $dateKey) {
            $year = [int]$dateKey.Substring(0, 4)
            $month = [int]$dateKey.Substring(5, 2)
            $fallbackArchiveUrl = 'https://www.gokgs.com/gameArchives.jsp?user={0}&year={1}&month={2}' -f [uri]::EscapeDataString($fallbackOwner), $year, $month
            $duel | Add-Member -NotePropertyName archiveUrl -NotePropertyValue $fallbackArchiveUrl -Force
            $duel | Add-Member -NotePropertyName matchType -NotePropertyValue 'archive-only' -Force
        }

        if (-not $dateKey) {
            $missingNick++
            continue
        }

        if (-not $blackNick -and -not $whiteNick) {
            $missingNick++
            continue
        }

        if ($SkipRemoteLookup) {
            continue
        }

        $match = Get-BestArchiveMatch -Duel $duel -DateKey $dateKey -BlackNick $blackNick -WhiteNick $whiteNick -SkipDirectProbe:$SkipDirectProbe
        if ($null -eq $match) {
            continue
        }

        $matchedArchives++
        $duel.sgf = $match.sgf
        $duel | Add-Member -NotePropertyName archiveUrl -NotePropertyValue $match.archiveUrl -Force
        $duel | Add-Member -NotePropertyName archiveResult -NotePropertyValue $match.result -Force
        $duel | Add-Member -NotePropertyName matchType -NotePropertyValue $match.matchType -Force

        if ($match.sgf) {
            $duel | Add-Member -NotePropertyName sgfContent -NotePropertyValue (Get-SgfContent $match.sgf) -Force
        }

        if ($match.matchType -eq 'archive-heuristic') {
            $heuristicMatches++
        }

        if ($match.sgf) {
            $matchedSgf++
        }
    }

    return [pscustomobject]@{
        Label = $Label
        DuelsProcessed = $Duels.Count
        ArchiveMatches = $matchedArchives
        DirectSgfLinks = $matchedSgf
        HeuristicPageMatches = $heuristicMatches
        MissingKgsNickInfo = $missingNick
    }
}

if (-not (Test-Path $DuelsPath)) {
    throw "Duels file not found: $DuelsPath"
}

$script:ArchiveCache = @{}
$script:SgfUrlCache = @{}
$script:SgfContentCache = @{}

$results = New-Object System.Collections.Generic.List[object]

$raw = Get-Content -Path $DuelsPath -Raw -Encoding UTF8
$json = $raw -replace '^\s*window\.DUELS_DATA\s*=\s*', '' -replace ';\s*$', ''
$parsed = $json | ConvertFrom-Json

if ($parsed -is [System.Array]) {
    $duels = @($parsed)
}
elseif ($parsed.PSObject.Properties.Name -contains 'value') {
    $duels = @($parsed.value)
}
else {
    $duels = @($parsed)
}

$results.Add((Update-DuelArchiveData -Duels $duels -Label '2025/2026 active duels' -SkipRemoteLookup:$FastArchiveOnly)) | Out-Null
$js = 'window.DUELS_DATA = ' + (ConvertTo-Json -InputObject ([object[]]$duels) -Depth 8) + ';'
Set-Content -Path $DuelsPath -Value $js -Encoding UTF8

if (Test-Path $SeasonsPath) {
    $seasonRaw = Get-Content -Path $SeasonsPath -Raw -Encoding UTF8
    $seasonJson = $seasonRaw -replace '^\s*window\.SEASONS_DATA\s*=\s*', '' -replace ';\s*$', ''
    $seasonJson = $seasonJson -replace 'window\.LEAGUE_DATA', '"__REF_LEAGUE__"'
    $seasonJson = $seasonJson -replace 'window\.ALL_PLAYERS', '"__REF_PLAYERS__"'
    $seasonJson = $seasonJson -replace 'window\.DUELS_DATA', '"__REF_DUELS__"'
    $seasons = $seasonJson | ConvertFrom-Json

    foreach ($seasonProp in $seasons.PSObject.Properties) {
        $seasonKey = $seasonProp.Name
        $seasonData = $seasonProp.Value

        if ($seasonKey -eq '2025-2026') {
            continue
        }

        $seasonDuels = @($seasonData.duels)
        if ($seasonDuels.Count -eq 0) {
            continue
        }

        $label = if ($seasonData.label) { $seasonData.label } else { $seasonKey }
        $results.Add((Update-DuelArchiveData -Duels $seasonDuels -Label $label)) | Out-Null

        foreach ($seasonDuel in $seasonDuels) {
            $seasonDuel | Add-Member -NotePropertyName sgfContent -NotePropertyValue $null -Force
        }

        $seasonData.duels = @($seasonDuels)
    }

    $seasonJs = 'window.SEASONS_DATA = ' + (ConvertTo-Json -InputObject $seasons -Depth 16) + ';'
    $seasonJs = $seasonJs -replace '"__REF_LEAGUE__"', 'window.LEAGUE_DATA'
    $seasonJs = $seasonJs -replace '"__REF_PLAYERS__"', 'window.ALL_PLAYERS'
    $seasonJs = $seasonJs -replace '"__REF_DUELS__"', 'window.DUELS_DATA'
    Set-Content -Path $SeasonsPath -Value $seasonJs -Encoding UTF8
}

Write-Host ''
Write-Host 'KGS archive fetch completed.' -ForegroundColor Green
foreach ($result in $results) {
    Write-Host ('[{0}] processed={1}, archiveMatches={2}, sgfLinks={3}, heuristic={4}, missingNick={5}' -f $result.Label, $result.DuelsProcessed, $result.ArchiveMatches, $result.DirectSgfLinks, $result.HeuristicPageMatches, $result.MissingKgsNickInfo)
}
Write-Host ('Updated duel file    : {0}' -f (Resolve-Path $DuelsPath))
if (Test-Path $SeasonsPath) {
    Write-Host ('Updated seasons file : {0}' -f (Resolve-Path $SeasonsPath))
}
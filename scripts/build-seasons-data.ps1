$ErrorActionPreference = 'Stop'

function Strip-Html([string]$s) {
    if ([string]::IsNullOrWhiteSpace($s)) { return '' }
    $t = $s -replace '<br\s*/?>', ' ' -replace '<[^>]+>', ' '
    $t = [System.Net.WebUtility]::HtmlDecode($t)
    return ($t -replace '\s+', ' ').Trim()
}

function Parse-Int([string]$s) {
    $m = [regex]::Match($s, '-?\d+')
    if ($m.Success) { return [int]$m.Value }
    return $null
}

function Get-RoundMeta([string]$segment, [int]$position) {
    $prefix = $segment.Substring(0, [Math]::Min($position, $segment.Length))
    $matches = [regex]::Matches($prefix, '(\d+)\.\s*kolo', 'IgnoreCase')
    if ($matches.Count -eq 0) {
        return [ordered]@{ round = 0; roundLabel = 'Neurcene kolo'; date = '' }
    }

    $last = $matches[$matches.Count - 1]
    $round = Parse-Int $last.Groups[1].Value
    $snippetLen = [Math]::Min(260, $prefix.Length - $last.Index)
    $snippet = $prefix.Substring($last.Index, $snippetLen)
    $snippetPlain = Strip-Html $snippet

    $date = ''
    $dateMatch = [regex]::Match($snippetPlain, '\d{1,2}\.\s*[^\d]{3,20}\s*\d{4}', 'IgnoreCase')
    if ($dateMatch.Success) {
        $date = $dateMatch.Value.Trim()
    }

    $roundValue = 0
    $roundLabel = 'Neurcene kolo'
    if ($null -ne $round) {
        $roundValue = $round
        $roundLabel = "${round}. kolo"
    }

    return [ordered]@{
        round = $roundValue
        roundLabel = $roundLabel
        date = $date
    }
}

function Parse-Standings([string]$year, [string]$segment) {
    $roundMarker = [regex]::Match($segment, '1\.\s*kolo', 'IgnoreCase')
    if ($roundMarker.Success) { $preRounds = $segment.Substring(0, $roundMarker.Index) } else { $preRounds = $segment }

    $standings = @()
    $leagueIdx = 1
    $tables = [regex]::Matches($preRounds, '<table[\s\S]*?</table>', 'IgnoreCase')

    foreach ($tm in $tables) {
        $rows = [regex]::Matches($tm.Value, '<tr[\s\S]*?</tr>', 'IgnoreCase')
        if ($rows.Count -lt 2) { continue }

        $teams = @()
        foreach ($r in $rows) {
            $cells = [regex]::Matches($r.Value, '<td[\s\S]*?</td>', 'IgnoreCase')
            if ($cells.Count -lt 3) { continue }

            $c = @($cells | ForEach-Object { Strip-Html $_.Value })
            $rank = Parse-Int $c[0]
            if ($null -eq $rank) { continue }

            $team = $c[1]
            if ([string]::IsNullOrWhiteSpace($team)) { continue }

            $played = Parse-Int $c[2]
            if ($null -eq $played) { $played = 0 }

            $boardsCell = ($c | Where-Object { $_ -match '^\d+-\d+-\d+-\d+$' } | Select-Object -First 1)
            if (-not $boardsCell) { $boardsCell = '0-0-0-0' }

            $recordCell = ($c | Where-Object { $_ -match '^\d+-\d+-\d+$' } | Select-Object -First 1)
            if (-not $recordCell) { $recordCell = '0-0-0' }

            $intCells = @($c | ForEach-Object { Parse-Int $_ } | Where-Object { $null -ne $_ })
            if ($intCells.Count -gt 0) { $matchPoints = $intCells[$intCells.Count - 1] } else { $matchPoints = 0 }

            $boardPoints = 0
            if ($boardsCell -ne '0-0-0-0') {
                $idx = [array]::IndexOf($c, $boardsCell)
                if ($idx -gt 2) {
                    $bp = Parse-Int $c[$idx - 1]
                    if ($null -ne $bp) { $boardPoints = $bp }
                }
            } elseif ($intCells.Count -gt 2) {
                $boardPoints = $intCells[2]
            }

            $teams += [ordered]@{
                rank = $rank
                team = $team
                played = $played
                boardPoints = $boardPoints
                boards = $boardsCell
                penalties = 0
                record = $recordCell
                matchPoints = $matchPoints
            }
        }

        if ($teams.Count -gt 2) {
            $teams = $teams | Sort-Object rank
            $standings += [ordered]@{
                league = ("{0}. liga" -f $leagueIdx)
                note = ("Archivni tabulka sezony {0}." -f $year)
                teams = @($teams)
            }
            $leagueIdx++
        }
    }

    return @($standings)
}

function Parse-Duels([string]$segment, [hashtable]$teamToLeague) {
    $duels = @()
    $seen = @{}
    $tables = [regex]::Matches($segment, '<table[\s\S]*?</table>', 'IgnoreCase')

    foreach ($tm in $tables) {
        $rows = [regex]::Matches($tm.Value, '<tr[\s\S]*?</tr>', 'IgnoreCase')
        if ($rows.Count -ne 5) { continue }

        $head = [regex]::Matches($rows[0].Value, '<td[\s\S]*?</td>', 'IgnoreCase')
        if ($head.Count -lt 3) { continue }

        $teamA = Strip-Html $head[0].Value
        $teamB = Strip-Html $head[1].Value
        $score = Strip-Html $head[2].Value

        if ([string]::IsNullOrWhiteSpace($teamA) -or [string]::IsNullOrWhiteSpace($teamB)) { continue }
        if ($score -notmatch '^\d+\s*:\s*\d+$') { continue }

        $roundMeta = Get-RoundMeta $segment $tm.Index

        for ($board = 1; $board -le 4; $board++) {
            $cells = [regex]::Matches($rows[$board].Value, '<td[\s\S]*?</td>', 'IgnoreCase')
            if ($cells.Count -lt 3) { continue }

            $leftRaw = $cells[0].Value
            $rightRaw = $cells[1].Value
            $result = Strip-Html $cells[2].Value
            $homePlayer = Strip-Html $leftRaw
            $awayPlayer = Strip-Html $rightRaw

            if ([string]::IsNullOrWhiteSpace($homePlayer) -or [string]::IsNullOrWhiteSpace($awayPlayer)) { continue }

            $winner = 'unknown'
            if ($leftRaw -match '<strong>') { $winner = 'home' }
            elseif ($rightRaw -match '<strong>') { $winner = 'away' }

            $duelKey = (($teamA + '|' + $teamB + '|' + $score + '|' + $board + '|' + $homePlayer + '|' + $awayPlayer + '|' + $result) -replace '\s+', ' ').Trim()
            if ($seen.ContainsKey($duelKey)) { continue }
            $seen[$duelKey] = $true

            $league = ''
            if ($teamToLeague.ContainsKey($teamA)) { $league = $teamToLeague[$teamA] }
            elseif ($teamToLeague.ContainsKey($teamB)) { $league = $teamToLeague[$teamB] }
            else { $league = 'Neurcena liga' }

            $duels += [ordered]@{
                round = $roundMeta.round
                roundLabel = $roundMeta.roundLabel
                date = $roundMeta.date
                board = $board
                teamA = $teamA
                teamB = $teamB
                matchScore = $score
                homePlayer = $homePlayer
                awayPlayer = $awayPlayer
                blackPlayer = $homePlayer
                whitePlayer = $awayPlayer
                result = $result
                winner = $winner
                league = $league
                sgf = $null
                archiveUrl = $null
                sgfContent = $null
            }
        }
    }

    return @($duels | Sort-Object -Property @{Expression='round';Descending=$false}, @{Expression='league';Descending=$false}, @{Expression='teamA';Descending=$false}, @{Expression='board';Descending=$false})
}

function Build-PlayersFromDuels($duels) {
    $stats = @{}
    foreach ($d in $duels) {
        foreach ($pair in @(@($d.homePlayer, $d.teamA, ($d.winner -eq 'home')), @($d.awayPlayer, $d.teamB, ($d.winner -eq 'away')))) {
            $name = $pair[0]
            $team = $pair[1]
            $isWin = $pair[2]
            if ([string]::IsNullOrWhiteSpace($name)) { continue }

            if (-not $stats.ContainsKey($name)) {
                $stats[$name] = [ordered]@{ name = $name; team = $team; plays = 0; wins = 0 }
            }

            $stats[$name].plays++
            if ($isWin) { $stats[$name].wins++ }
        }
    }

    return @(
        $stats.Values |
        ForEach-Object {
            [ordered]@{
                name = $_.name
                team = $_.team
                plays = $_.plays
                wins = $_.wins
                losses = ($_.plays - $_.wins)
            }
        } |
        Sort-Object -Property @{Expression='wins';Descending=$true}, @{Expression='plays';Descending=$true}, @{Expression='name';Descending=$false}
    )
}

function Convert-Season($year, $segment) {
    $standings = Parse-Standings $year $segment
    $teamToLeague = @{}
    foreach ($league in $standings) {
        foreach ($team in $league.teams) {
            if (-not $teamToLeague.ContainsKey($team.team)) {
                $teamToLeague[$team.team] = $league.league
            }
        }
    }

    $duels = Parse-Duels $segment $teamToLeague
    $players = Build-PlayersFromDuels $duels

    $teamMatches = 0
    if ($standings.Count -gt 0) {
        $sum = ($standings | ForEach-Object { $_.teams | ForEach-Object { $_.played } } | Measure-Object -Sum).Sum
        if ($sum) { $teamMatches = [int]($sum / 2) }
    }

    return [ordered]@{
        id = ($year -replace '/', '-')
        label = $year
        leagueData = [ordered]@{
            meta = [ordered]@{
                season = $year
                snapshotDate = 'Archiv Gowebu'
                publishedPlayers = $players.Count
                teamMatches = $teamMatches
                boardGames = $duels.Count
                sources = @('https://goweb.cz/ceska-liga-druzstev-rocnik-2018-2019/')
            }
            rules = @(
                'Archivni data z Gowebu; detaily jsou spojene vice rocniku na jedne strance.',
                'Vyhra v zapase = 2 body, remiza = 1 bod, prohra = 0 bodu.',
                'Pomocna kriterie se mohou lisit podle rocniku.'
            )
            topPlayers = @()
            standings = @($standings)
            rounds = @()
        }
        players = @($players)
        duels = @($duels)
    }
}

$html = (Invoke-WebRequest -UseBasicParsing 'https://goweb.cz/ceska-liga-druzstev-rocnik-2018-2019/').Content
$years = @('2024/2025', '2023/2024', '2022/2023', '2021/2022', '2020/2021', '2019/2020', '2018/2019')

$seasons = [ordered]@{}
$seasons['2025-2026'] = [ordered]@{
    id = '2025-2026'
    label = '2025/2026'
    leagueData = '__REF_LEAGUE__'
    players = '__REF_PLAYERS__'
    duels = '__REF_DUELS__'
}

for ($i = 0; $i -lt $years.Count; $i++) {
    $year = $years[$i]
    $start = $html.LastIndexOf($year)
    if ($start -lt 0) { continue }

    if ($i -lt $years.Count - 1) {
        $end = $html.LastIndexOf($years[$i + 1])
    } else {
        $end = $html.Length
    }
    if ($end -lt 0) { $end = $html.Length }

    $segment = $html.Substring($start, $end - $start)
    $season = Convert-Season $year $segment
    $seasons[$season.id] = $season
}

$json = $seasons | ConvertTo-Json -Depth 14
$json = $json -replace '"__REF_LEAGUE__"', 'window.LEAGUE_DATA' -replace '"__REF_PLAYERS__"', 'window.ALL_PLAYERS' -replace '"__REF_DUELS__"', 'window.DUELS_DATA'
$js = "window.SEASONS_DATA = $json;"
Set-Content -Path 'src/data/seasonsData.js' -Value $js -Encoding UTF8

$summary = foreach ($k in $seasons.Keys) {
    if ($k -eq '2025-2026') {
        "${k}: reference"
    } else {
        $v = $seasons[$k]
        $maxPlays = 0
        if ($v.players.Count -gt 0) {
            foreach ($p in $v.players) {
                $playsVal = Parse-Int ([string]$p.plays)
                if ($null -ne $playsVal -and $playsVal -gt $maxPlays) {
                    $maxPlays = $playsVal
                }
            }
        }
        "${k}: leagues=$($v.leagueData.standings.Count), players=$($v.players.Count), duels=$($v.duels.Count), maxPlays=$maxPlays"
    }
}
$summary -join "`n"

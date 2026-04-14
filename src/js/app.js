const defaultSeasonData = {
    id: 'legacy-default',
    label: window.LEAGUE_DATA?.meta?.season || 'Sezona',
    leagueData: window.LEAGUE_DATA,
    players: window.ALL_PLAYERS || window.LEAGUE_DATA?.topPlayers || [],
    duels: window.DUELS_DATA || []
};

const seasonsCatalog = Object.keys(window.SEASONS_DATA || {}).length
    ? window.SEASONS_DATA
    : { [defaultSeasonData.id]: defaultSeasonData };

const seasonIds = Object.keys(seasonsCatalog);
const playerState = {
    search: '',
    team: 'all',
    minGames: 0,
    sort: 'wins-desc',
    limit: 'all'
};
const duelState = {
    search: '',
    round: 'all',
    league: 'all',
    sgf: 'all',
    limit: '100'
};

let currentSeasonId = seasonIds[0];
let activeSeason = null;
let activeLeagueData = null;
let activePlayers = [];
let activeDuels = [];
let activeTeamToLeague = new Map();
let sgfViewerPlayer = null;

function normalizeSgfContent(value) {
    if (!value || typeof value !== 'string') {
        return '';
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return '';
    }

    if (trimmed.startsWith('(;')) {
        return trimmed;
    }

    if (/^\d+(?:\s+\d+)+$/.test(trimmed)) {
        try {
            const bytes = trimmed
                .split(/\s+/)
                .map((part) => Number(part))
                .filter((part) => Number.isInteger(part) && part >= 0 && part <= 255);

            if (bytes.length) {
                if (window.TextDecoder) {
                    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
                }

                return String.fromCharCode(...bytes);
            }
        } catch (error) {
            console.warn('SGF decode fallback failed:', error);
        }
    }

    return trimmed;
}

function normalizePlayerIdentity(value) {
    return (value || '')
        .replace(/\s+\d+\s*-(?:kyu|dan)\b.*$/i, '')
        .replace(/\s*\([^)]*\)\s*$/g, '')
        .trim()
        .toLocaleLowerCase('cs');
}

function formatPercent(value) {
    return `${value.toFixed(1).replace('.', ',')} %`;
}

function formatDelta(value) {
    if (value === null || Number.isNaN(value)) {
        return '—';
    }

    if (value === 0) {
        return '0';
    }

    return `${value > 0 ? '+' : ''}${value}`;
}

function playerRate(player) {
    return player.plays ? (player.wins / player.plays) * 100 : 0;
}

function createCell(label, value) {
    const cell = document.createElement('td');
    cell.dataset.label = label;
    cell.textContent = value;
    return cell;
}

function getSeasonPlayers(season) {
    return [...(season?.players || season?.leagueData?.topPlayers || [])];
}

function getDisplayPlayerName(value) {
    return (value || '')
        .replace(/\s+\d+\s*-(?:kyu|dan)\b.*$/i, '')
        .replace(/\s*\([^)]*\)\s*$/g, '')
        .trim() || value || 'Neznamy hrac';
}

function getCareerPlayerStats() {
    const careerMap = new Map();

    seasonIds.forEach((seasonId) => {
        const season = seasonsCatalog[seasonId];
        const seasonLabel = season?.label || season?.leagueData?.meta?.season || seasonId;

        getSeasonPlayers(season).forEach((player) => {
            const key = normalizePlayerIdentity(player.name);
            if (!key) {
                return;
            }

            const existing = careerMap.get(key) || {
                key,
                name: getDisplayPlayerName(player.name),
                plays: 0,
                wins: 0,
                losses: 0,
                seasons: new Set(),
                teams: new Set()
            };

            existing.plays += Number(player.plays || 0);
            existing.wins += Number(player.wins || 0);
            existing.losses += Number(player.losses || 0);

            if (player.team) {
                existing.teams.add(player.team);
            }

            existing.seasons.add(seasonLabel);
            careerMap.set(key, existing);
        });
    });

    return [...careerMap.values()];
}

function getPlayerTeamSummary(playerName) {
    const target = normalizePlayerIdentity(playerName);
    const teamCounts = new Map();

    seasonIds.forEach((seasonId) => {
        const season = seasonsCatalog[seasonId];
        const seasonTeams = new Set(
            getSeasonPlayers(season)
                .filter((player) => normalizePlayerIdentity(player.name) === target)
                .map((player) => (player.team || '').trim())
                .filter(Boolean)
        );

        seasonTeams.forEach((team) => {
            teamCounts.set(team, (teamCounts.get(team) || 0) + 1);
        });
    });

    return [...teamCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'cs'))
        .map(([team, seasons]) => `${team}${seasons > 1 ? ` ${seasons}x` : ''}`)
        .join(', ') || '—';
}

function buildTeamToLeagueMap(data) {
    return new Map(
        (data?.standings || []).flatMap((league) =>
            (league.teams || []).map((team) => [team.team, league.league])
        )
    );
}

function getSeasonDuels(season, teamToLeagueMap) {
    const rawDuels = season?.duels?.value || season?.duels || [];
    return [...rawDuels].map((duel) => ({
        ...duel,
        league: duel.league || teamToLeagueMap.get(duel.teamA) || teamToLeagueMap.get(duel.teamB) || 'Neurcena liga'
    }));
}

function hasReplayLink(duel) {
    return Boolean(duel?.sgf || duel?.sgfContent);
}

function hasArchiveLink(duel) {
    return Boolean(duel?.archiveUrl);
}

function sortPlayers(players, sortKey = playerState.sort) {
    const sorters = {
        'wins-desc': (a, b) => b.wins - a.wins || b.plays - a.plays || playerRate(b) - playerRate(a) || a.name.localeCompare(b.name, 'cs'),
        'plays-desc': (a, b) => b.plays - a.plays || b.wins - a.wins || a.name.localeCompare(b.name, 'cs'),
        'rate-desc': (a, b) => playerRate(b) - playerRate(a) || b.wins - a.wins || b.plays - a.plays || a.name.localeCompare(b.name, 'cs'),
        'name-asc': (a, b) => a.name.localeCompare(b.name, 'cs') || b.wins - a.wins
    };

    return [...players].sort(sorters[sortKey] || sorters['wins-desc']);
}

function getFilteredPlayers() {
    const searchNeedle = playerState.search.trim().toLocaleLowerCase('cs');

    return activePlayers.filter((player) => {
        const matchesSearch = !searchNeedle || `${player.name} ${player.team}`.toLocaleLowerCase('cs').includes(searchNeedle);
        const matchesTeam = playerState.team === 'all' || player.team === playerState.team;
        const matchesGames = player.plays >= playerState.minGames;

        return matchesSearch && matchesTeam && matchesGames;
    });
}

function getFilteredDuels() {
    const searchNeedle = duelState.search.trim().toLocaleLowerCase('cs');

    return activeDuels.filter((duel) => {
        const searchText = `${duel.homePlayer} ${duel.awayPlayer} ${duel.blackPlayer} ${duel.whitePlayer} ${duel.teamA} ${duel.teamB} ${duel.result} ${duel.league}`.toLocaleLowerCase('cs');
        const matchesSearch = !searchNeedle || searchText.includes(searchNeedle);
        const matchesRound = duelState.round === 'all' || String(duel.round) === duelState.round;
        const matchesLeague = duelState.league === 'all' || duel.league === duelState.league;
        const matchesSgf = duelState.sgf === 'all'
            || (duelState.sgf === 'with-sgf' && (hasReplayLink(duel) || hasArchiveLink(duel)))
            || (duelState.sgf === 'without-sgf' && !hasReplayLink(duel) && !hasArchiveLink(duel));

        return matchesSearch && matchesRound && matchesLeague && matchesSgf;
    });
}

function sortDuels(duels) {
    return [...duels].sort(
        (a, b) => b.round - a.round || a.league.localeCompare(b.league, 'cs') || a.teamA.localeCompare(b.teamA, 'cs') || a.board - b.board
    );
}

function closeSgfViewer() {
    const modal = document.getElementById('sgf-viewer-modal');
    const host = document.getElementById('sgf-viewer-player');
    const status = document.getElementById('sgf-viewer-status');

    if (!modal || !host || !status) {
        return;
    }

    modal.hidden = true;
    const playerModal = document.getElementById('player-detail-modal');
    if (!playerModal || playerModal.hidden) {
        document.body.classList.remove('modal-open');
    }
    host.innerHTML = '<p class="sgf-viewer-fallback">Vyberte partii v tabulce duelu.</p>';
    status.textContent = '';
    sgfViewerPlayer = null;
}

async function openSgfViewer(duel) {
    const modal = document.getElementById('sgf-viewer-modal');
    const title = document.getElementById('sgf-viewer-title');
    const meta = document.getElementById('sgf-viewer-meta');
    const status = document.getElementById('sgf-viewer-status');
    const host = document.getElementById('sgf-viewer-player');
    const externalLink = document.getElementById('sgf-viewer-external');

    if (!modal || !title || !meta || !status || !host || !externalLink) {
        return;
    }

    let sgfText = normalizeSgfContent(duel.sgfContent);

    title.textContent = `${duel.blackPlayer || duel.homePlayer} vs ${duel.whitePlayer || duel.awayPlayer}`;
    meta.textContent = `${duel.roundLabel || `${duel.round}. kolo`} • ${duel.league} • deska #${duel.board} • ${duel.result}`;

    if (!sgfText && duel.sgf) {
        status.textContent = 'Nacitam SGF z verejneho archivu...';
        host.innerHTML = '<p class="sgf-viewer-fallback">Nacitam partii, pockejte prosim.</p>';
        modal.hidden = false;
        document.body.classList.add('modal-open');

        try {
            const response = await fetch(duel.sgf);
            if (response.ok) {
                const fetchedText = await response.text();
                sgfText = normalizeSgfContent(fetchedText);
                if (sgfText) {
                    duel.sgfContent = sgfText;
                }
            }
        } catch (error) {
            console.warn('SGF fetch failed:', error);
        }
    }

    if (sgfText && duel.sgfContent !== sgfText) {
        duel.sgfContent = sgfText;
    }

    status.textContent = sgfText
        ? `${duel.teamA} - ${duel.teamB}`
        : duel.archiveUrl
            ? 'Interaktivni SGF u teto historicke partie neni lokalne ulozeno. Muzete otevrit archivovy odkaz vpravo nahore.'
            : 'Interaktivni SGF neni v lokalni cache, ale muzete otevrit zdrojovy odkaz.';

    if (duel.sgf || duel.archiveUrl) {
        externalLink.hidden = false;
        externalLink.href = duel.sgf || duel.archiveUrl;
        externalLink.textContent = duel.sgf ? 'Otevrit SGF ↗' : 'Otevrit archiv ↗';
    } else {
        externalLink.hidden = true;
        externalLink.removeAttribute('href');
    }

    modal.hidden = false;
    document.body.classList.add('modal-open');

    if (!sgfText || !window.WGo || !window.WGo.BasicPlayer) {
        host.innerHTML = '<p class="sgf-viewer-fallback">Tuto partii zatim nelze vykreslit primo v prehravaci. Pouzijte odkaz vpravo nahore.</p>';
        return;
    }

    host.innerHTML = '';
    requestAnimationFrame(() => {
        try {
            sgfViewerPlayer = new window.WGo.BasicPlayer(host, {
                sgf: sgfText,
                enableWheel: true,
                enableKeys: true,
                lockScroll: false,
                markLastMove: true,
                formatMoves: true,
                formatNicks: true,
                board: {
                    background: '#d8b07a',
                    lineWidth: 1.2
                }
            });
        } catch (error) {
            console.error('SGF viewer failed to initialize:', error);
            host.innerHTML = '<p class="sgf-viewer-fallback">SGF viewer se nepodarilo nacist. Zkuste externi odkaz.</p>';
        }
    });
}

function getSummaryCards(data) {
    const allTeams = (data.standings || []).flatMap((league) =>
        (league.teams || []).map((team) => ({ ...team, league: league.league }))
    );
    const players = sortPlayers(activePlayers, 'wins-desc');

    const leader = [...allTeams].sort(
        (a, b) => b.matchPoints - a.matchPoints || b.boardPoints - a.boardPoints
    )[0];

    const mostActive = [...players].sort(
        (a, b) => b.plays - a.plays || b.wins - a.wins
    )[0];

    const mostWins = [...players].sort(
        (a, b) => b.wins - a.wins || b.plays - a.plays
    )[0];

    const bestRate = [...players]
        .filter((player) => player.plays >= 5)
        .sort((a, b) => playerRate(b) - playerRate(a) || b.wins - a.wins)[0];

    return [
        {
            label: 'Lidr sezony',
            value: leader?.team || 'Nedostupne',
            note: leader ? `${leader.league} • ${leader.matchPoints} bodu` : 'Archiv nema tabulku.'
        },
        {
            label: 'Nejaktivnejsi hrac',
            value: mostActive?.name || 'Nedostupne',
            note: mostActive ? `${mostActive.plays} partii` : 'V teto sezone neni seznam hracu.'
        },
        {
            label: 'Nejvice vyher',
            value: mostWins?.name || 'Nedostupne',
            note: mostWins ? `${mostWins.wins} vyher z ${mostWins.plays}` : 'V teto sezone neni seznam hracu.'
        },
        {
            label: 'Nejlepsi uspesnost',
            value: bestRate?.name || 'Nedostupne',
            note: bestRate ? `${formatPercent(playerRate(bestRate))} • min. 5 partii` : 'V teto sezone neni dost dat.'
        },
        {
            label: 'Pokryti dat',
            value: `${data.meta.boardGames} partii`,
            note: `${data.meta.teamMatches} tymovych zapasu`
        }
    ];
}

function collectPlayerSeasonStats(playerName) {
    const target = normalizePlayerIdentity(playerName);

    return seasonIds
        .map((seasonId) => {
            const season = seasonsCatalog[seasonId];
            const players = getSeasonPlayers(season);
            const matches = players.filter((player) => normalizePlayerIdentity(player.name) === target);

            if (!matches.length) {
                return null;
            }

            const played = matches.reduce((sum, player) => sum + Number(player.plays || 0), 0);
            const wins = matches.reduce((sum, player) => sum + Number(player.wins || 0), 0);
            const losses = matches.reduce((sum, player) => sum + Number(player.losses || 0), 0);
            const teams = [...new Set(matches.map((player) => player.team).filter(Boolean))].join(', ');

            return {
                season: season.label || season.leagueData?.meta?.season || seasonId,
                played,
                wins,
                losses,
                rate: played ? (wins / played) * 100 : 0,
                teams
            };
        })
        .filter(Boolean)
        .sort((a, b) => {
            const yearA = Number((a.season || '').slice(0, 4));
            const yearB = Number((b.season || '').slice(0, 4));
            return yearA - yearB;
        });
}

function renderPlayerProfile(playerName) {
    const card = document.getElementById('player-profile-card');
    const title = document.getElementById('player-profile-title');
    const summary = document.getElementById('player-profile-summary');
    const body = document.getElementById('player-profile-body');

    if (!card || !title || !summary || !body) {
        return;
    }

    if (!playerName) {
        card.hidden = true;
        body.innerHTML = '';
        return;
    }

    const rows = collectPlayerSeasonStats(playerName);
    const totals = rows.reduce(
        (accumulator, row) => {
            accumulator.played += row.played;
            accumulator.wins += row.wins;
            accumulator.losses += row.losses;
            return accumulator;
        },
        { played: 0, wins: 0, losses: 0 }
    );

    title.textContent = playerName;
    if (!rows.length) {
        summary.textContent = 'U tohoto hrace nebyla nalezena zadna archivni data.';
        body.innerHTML = '';
        card.hidden = false;
        return;
    }

    const totalRate = totals.played ? formatPercent((totals.wins / totals.played) * 100) : '0,0 %';
    summary.textContent = `Soucet vsech sezon: ${totals.wins}/${totals.played} (${totalRate}) • nalezeno sezon: ${rows.length}.`;

    body.innerHTML = '';
    rows.forEach((row) => {
        const tr = document.createElement('tr');
        tr.appendChild(createCell('Sezona', row.season));
        tr.appendChild(createCell('Tym', row.teams || '—'));
        tr.appendChild(createCell('Partie', String(row.played)));
        tr.appendChild(createCell('Vyhry', String(row.wins)));
        tr.appendChild(createCell('Prohry', String(row.losses)));
        tr.appendChild(createCell('Uspesnost', formatPercent(row.rate)));
        body.appendChild(tr);
    });

    const totalRow = document.createElement('tr');
    totalRow.className = 'total-row';
    totalRow.appendChild(createCell('Sezona', 'Celkem'));
    totalRow.appendChild(createCell('Tym', getPlayerTeamSummary(playerName)));
    totalRow.appendChild(createCell('Partie', String(totals.played)));
    totalRow.appendChild(createCell('Vyhry', String(totals.wins)));
    totalRow.appendChild(createCell('Prohry', String(totals.losses)));
    totalRow.appendChild(createCell('Uspesnost', totalRate));
    body.appendChild(totalRow);

    card.hidden = false;
}

function getPlayerDuels(playerName) {
    const target = normalizePlayerIdentity(playerName);

    return sortDuels(
        activeDuels.filter((duel) =>
            [duel.homePlayer, duel.awayPlayer, duel.blackPlayer, duel.whitePlayer]
                .filter(Boolean)
                .some((name) => normalizePlayerIdentity(name) === target)
        )
    );
}

function closePlayerDetail() {
    const modal = document.getElementById('player-detail-modal');
    if (!modal) {
        return;
    }

    modal.hidden = true;
    const sgfModal = document.getElementById('sgf-viewer-modal');
    if (!sgfModal || sgfModal.hidden) {
        document.body.classList.remove('modal-open');
    }
}

function openPlayerDetail(playerName) {
    const modal = document.getElementById('player-detail-modal');
    const title = document.getElementById('player-detail-title');
    const summary = document.getElementById('player-detail-summary');
    const seasonsBody = document.getElementById('player-detail-seasons-body');
    const gamesBody = document.getElementById('player-detail-games-body');
    const gamesSummary = document.getElementById('player-detail-games-summary');

    if (!modal || !title || !summary || !seasonsBody || !gamesBody || !gamesSummary) {
        return;
    }

    const target = normalizePlayerIdentity(playerName);
    const rows = collectPlayerSeasonStats(playerName);
    const duels = getPlayerDuels(playerName);
    const totals = rows.reduce(
        (accumulator, row) => {
            accumulator.played += row.played;
            accumulator.wins += row.wins;
            accumulator.losses += row.losses;
            return accumulator;
        },
        { played: 0, wins: 0, losses: 0 }
    );
    const totalRate = totals.played ? formatPercent((totals.wins / totals.played) * 100) : '0,0 %';

    closeSgfViewer();
    title.textContent = playerName;
    summary.textContent = `Celkem ${totals.wins}/${totals.played} (${totalRate}) napric ${rows.length || 1} sezonami.`;

    seasonsBody.innerHTML = '';
    if (!rows.length) {
        const emptyRow = document.createElement('tr');
        const emptyCell = document.createElement('td');
        emptyCell.colSpan = 6;
        emptyCell.textContent = 'Archivni statistiky tohoto hrace nejsou k dispozici.';
        emptyCell.dataset.label = 'Sezony';
        emptyRow.appendChild(emptyCell);
        seasonsBody.appendChild(emptyRow);
    } else {
        rows.forEach((row) => {
            const tr = document.createElement('tr');
            tr.appendChild(createCell('Sezona', row.season));
            tr.appendChild(createCell('Tym', row.teams || '—'));
            tr.appendChild(createCell('Partie', String(row.played)));
            tr.appendChild(createCell('Vyhry', String(row.wins)));
            tr.appendChild(createCell('Prohry', String(row.losses)));
            tr.appendChild(createCell('Uspesnost', formatPercent(row.rate)));
            seasonsBody.appendChild(tr);
        });

        const totalRow = document.createElement('tr');
        totalRow.className = 'total-row';
        totalRow.appendChild(createCell('Sezona', 'Celkem'));
        totalRow.appendChild(createCell('Tym', getPlayerTeamSummary(playerName)));
        totalRow.appendChild(createCell('Partie', String(totals.played)));
        totalRow.appendChild(createCell('Vyhry', String(totals.wins)));
        totalRow.appendChild(createCell('Prohry', String(totals.losses)));
        totalRow.appendChild(createCell('Uspesnost', totalRate));
        seasonsBody.appendChild(totalRow);
    }

    gamesBody.innerHTML = '';
    gamesSummary.textContent = duels.length
        ? `V aktivni sezone evidujeme ${duels.length} partii tohoto hrace. Kliknutim na Prehrat otevrite SGF viewer.`
        : 'V aktivni sezone neni u tohoto hrace zadny zaznamenany duel.';

    if (!duels.length) {
        const emptyRow = document.createElement('tr');
        const emptyCell = document.createElement('td');
        emptyCell.colSpan = 7;
        emptyCell.textContent = 'Pro tohoto hrace zatim neni k dispozici seznam partii v aktivni sezone.';
        emptyCell.dataset.label = 'Partie';
        emptyRow.appendChild(emptyCell);
        gamesBody.appendChild(emptyRow);
    } else {
        duels.forEach((duel) => {
            const row = document.createElement('tr');
            const blackName = duel.blackPlayer || duel.homePlayer || '—';
            const whiteName = duel.whitePlayer || duel.awayPlayer || '—';
            const isBlack = normalizePlayerIdentity(blackName) === target;
            const isHomePlayer = normalizePlayerIdentity(duel.homePlayer) === target;
            const opponent = isBlack ? whiteName : blackName;
            const color = isBlack ? 'Cerny' : 'Bily';
            const didWin = duel.winner === 'home'
                ? isHomePlayer
                : duel.winner === 'away'
                    ? !isHomePlayer
                    : null;
            const resultLabel = didWin === null ? duel.result : `${didWin ? 'Vyhra' : 'Prohra'} • ${duel.result}`;

            row.appendChild(createCell('Kolo', duel.roundLabel || `${duel.round}. kolo`));
            row.appendChild(createCell('Liga', duel.league));
            row.appendChild(createCell('Deska', `#${duel.board}`));
            row.appendChild(createCell('Souper', opponent));
            row.appendChild(createCell('Barva', color));
            row.appendChild(createCell('Vysledek', resultLabel));

            const sgfCell = document.createElement('td');
            sgfCell.dataset.label = 'SGF';

            if (hasReplayLink(duel)) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'sgf-link';
                button.textContent = 'Prehrat';
                button.addEventListener('click', () => {
                    closePlayerDetail();
                    openSgfViewer(duel);
                });
                sgfCell.appendChild(button);
            }

            if (duel.sgf || duel.archiveUrl) {
                const external = document.createElement('a');
                external.className = duel.sgf ? 'sgf-external-link' : 'sgf-link sgf-link-secondary';
                external.href = duel.sgf || duel.archiveUrl;
                external.target = '_blank';
                external.rel = 'noreferrer';
                external.textContent = duel.sgf ? '↗' : 'Archiv';
                sgfCell.appendChild(external);
            }

            if (!sgfCell.childNodes.length) {
                const missing = document.createElement('span');
                missing.className = 'sgf-missing';
                missing.textContent = 'Nenalezeno';
                sgfCell.appendChild(missing);
            }

            row.appendChild(sgfCell);
            gamesBody.appendChild(row);
        });
    }

    modal.hidden = false;
    document.body.classList.add('modal-open');
}

function renderRules(data) {
    const list = document.getElementById('rules-list');
    list.innerHTML = '';
    (data.rules || []).forEach((rule) => {
        const item = document.createElement('li');
        item.textContent = rule;
        list.appendChild(item);
    });
}

function renderSummaryCards(data) {
    const container = document.getElementById('summary-cards');
    const cards = getSummaryCards(data);

    container.innerHTML = '';
    cards.forEach((card) => {
        const article = document.createElement('article');
        article.className = 'stat-card';
        article.innerHTML = `
            <span class="label">${card.label}</span>
            <strong>${card.value}</strong>
            <small>${card.note}</small>
        `;
        container.appendChild(article);
    });
}

function renderGlobalDashboard() {
    const container = document.getElementById('overall-summary-cards');

    if (!container) {
        return;
    }

    const careerPlayers = getCareerPlayerStats();
    const totalMatches = seasonIds.reduce((sum, seasonId) => sum + Number(seasonsCatalog[seasonId]?.leagueData?.meta?.teamMatches || 0), 0);
    const totalGames = seasonIds.reduce((sum, seasonId) => sum + Number(seasonsCatalog[seasonId]?.leagueData?.meta?.boardGames || 0), 0);
    const totalWins = careerPlayers.reduce((sum, player) => sum + player.wins, 0);
    const totalPlayed = careerPlayers.reduce((sum, player) => sum + player.plays, 0);

    const mostWins = [...careerPlayers].sort(
        (a, b) => b.wins - a.wins || b.plays - a.plays || a.name.localeCompare(b.name, 'cs')
    )[0];
    const mostActive = [...careerPlayers].sort(
        (a, b) => b.plays - a.plays || b.wins - a.wins || a.name.localeCompare(b.name, 'cs')
    )[0];

    const cards = [
        {
            label: 'Hraci napric sezonami',
            value: String(careerPlayers.length),
            note: 'Unikatni hraci podle sjednocenych jmen'
        },
        {
            label: 'Partie celkem',
            value: String(totalGames),
            note: `${totalMatches} tymovych zapasu v archivu`
        },
        {
            label: 'Souhrnna uspesnost',
            value: totalPlayed ? formatPercent((totalWins / totalPlayed) * 100) : '0,0 %',
            note: totalPlayed ? `${totalWins} vyher z ${totalPlayed} partii` : 'Zatim bez dostatecnych dat'
        },
        {
            label: 'Karierni lider vyher',
            value: mostWins?.name || 'Nedostupne',
            note: mostWins ? `${mostWins.wins} vyher` : 'Archiv nema dost dat'
        },
        {
            label: 'Nejaktivnejsi hrac',
            value: mostActive?.name || 'Nedostupne',
            note: mostActive ? `${mostActive.plays} partii` : 'Archiv nema dost dat'
        }
    ];

    container.innerHTML = '';
    cards.forEach((card) => {
        const article = document.createElement('article');
        article.className = 'stat-card';
        article.innerHTML = `
            <span class="label">${card.label}</span>
            <strong>${card.value}</strong>
            <small>${card.note}</small>
        `;
        container.appendChild(article);
    });
}

function renderPlayers() {
    const tbody = document.getElementById('players-body');
    const filteredPlayers = sortPlayers(getFilteredPlayers());
    const visiblePlayers = playerState.limit === 'all'
        ? filteredPlayers
        : filteredPlayers.slice(0, Number(playerState.limit));

    tbody.innerHTML = '';

    if (!visiblePlayers.length) {
        const emptyRow = document.createElement('tr');
        const emptyCell = document.createElement('td');
        emptyCell.colSpan = 7;
        emptyCell.textContent = 'Zadny hrac neodpovida zvolenemu filtru.';
        emptyCell.dataset.label = 'Vysledek';
        emptyRow.appendChild(emptyCell);
        tbody.appendChild(emptyRow);
    }

    visiblePlayers.forEach((player, index) => {
        const row = document.createElement('tr');
        row.appendChild(createCell('#', String(index + 1)));

        const nameCell = document.createElement('td');
        nameCell.dataset.label = 'Hrac';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'player-link';
        button.textContent = player.name;
        button.title = 'Otevrit detail hrace a seznam jeho partii';
        button.addEventListener('click', () => openPlayerDetail(player.name));
        nameCell.appendChild(button);
        row.appendChild(nameCell);

        row.appendChild(createCell('Tym', player.team));
        row.appendChild(createCell('Partie', String(player.plays)));
        row.appendChild(createCell('Vyhry', String(player.wins)));
        row.appendChild(createCell('Prohry', String(player.losses)));
        row.appendChild(createCell('Uspesnost', formatPercent(playerRate(player))));
        tbody.appendChild(row);
    });

    const note = document.getElementById('players-note');
    if (note) {
        note.textContent = `Kliknutim na jmeno otevrete detail hrace, celkove statistiky a seznam partii se SGF. V teto sezone je ${activePlayers.length} zaznamenanych hracu.`;
    }

    const summary = document.getElementById('players-summary');
    if (summary) {
        const sortLabel = document.getElementById('player-sort')?.selectedOptions?.[0]?.textContent || 'Vyhry ↓';
        summary.textContent = `Zobrazeno ${visiblePlayers.length} z ${filteredPlayers.length} vyhovujicich hracu (celkem ${activePlayers.length}). Razeni: ${sortLabel}.`;
    }
}

function renderDuels() {
    const tbody = document.getElementById('duels-body');
    const filteredDuels = sortDuels(getFilteredDuels());
    const visibleDuels = duelState.limit === 'all'
        ? filteredDuels
        : filteredDuels.slice(0, Number(duelState.limit));

    tbody.innerHTML = '';

    if (!visibleDuels.length) {
        const emptyRow = document.createElement('tr');
        const emptyCell = document.createElement('td');
        emptyCell.colSpan = 8;
        emptyCell.textContent = 'Zadny duel neodpovida zvolenemu filtru.';
        emptyCell.dataset.label = 'Vysledek';
        emptyRow.appendChild(emptyCell);
        tbody.appendChild(emptyRow);
    }

    visibleDuels.forEach((duel) => {
        const row = document.createElement('tr');
        row.appendChild(createCell('Kolo', duel.roundLabel || `${duel.round}. kolo`));
        row.appendChild(createCell('Liga', duel.league));
        row.appendChild(createCell('Deska', `#${duel.board}`));
        row.appendChild(createCell('Cerny', duel.blackPlayer || duel.homePlayer));
        row.appendChild(createCell('Bily', duel.whitePlayer || duel.awayPlayer));
        row.appendChild(createCell('Zapas', `${duel.teamA} - ${duel.teamB}`));
        row.appendChild(createCell('Vysledek', duel.result));

        const sgfCell = document.createElement('td');
        sgfCell.dataset.label = 'SGF';
        if (hasReplayLink(duel)) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'sgf-link';
            button.textContent = 'Prehrat';
            button.addEventListener('click', () => openSgfViewer(duel));
            sgfCell.appendChild(button);

            if (duel.sgf || duel.archiveUrl) {
                const external = document.createElement('a');
                external.className = duel.sgf ? 'sgf-external-link' : 'sgf-link sgf-link-secondary';
                external.href = duel.sgf || duel.archiveUrl;
                external.target = '_blank';
                external.rel = 'noreferrer';
                external.title = duel.sgf ? 'Otevrit SGF v novem okne' : 'Otevrit archiv v novem okne';
                external.textContent = duel.sgf ? '↗' : 'Archiv';
                sgfCell.appendChild(external);
            }
        } else if (hasArchiveLink(duel)) {
            const link = document.createElement('a');
            link.className = 'sgf-link sgf-link-secondary';
            link.href = duel.archiveUrl;
            link.target = '_blank';
            link.rel = 'noreferrer';
            link.textContent = 'Archiv';
            sgfCell.appendChild(link);
        } else {
            const missing = document.createElement('span');
            missing.className = 'sgf-missing';
            missing.textContent = activeSeason?.id === '2025-2026'
                ? 'Nenalezeno'
                : 'Archiv bez SGF';
            sgfCell.appendChild(missing);
        }
        row.appendChild(sgfCell);

        tbody.appendChild(row);
    });

    const sgfCount = activeDuels.filter((duel) => duel.sgf).length;
    const archiveCount = activeDuels.filter((duel) => duel.archiveUrl).length;
    const summary = document.getElementById('duels-summary');
    if (summary) {
        summary.textContent = `Zobrazeno ${visibleDuels.length} z ${filteredDuels.length} duelu. Prime SGF odkazy: ${sgfCount}, archivove odkazy KGS: ${archiveCount}.`;
    }
}

function renderLeagueTables(data) {
    const container = document.getElementById('league-tables');
    container.innerHTML = '';

    (data.standings || []).forEach((league) => {
        const article = document.createElement('article');
        article.className = 'league-card';

        const header = document.createElement('header');
        header.innerHTML = `<h3>${league.league}</h3><p>${league.note}</p>`;
        article.appendChild(header);

        const wrap = document.createElement('div');
        wrap.className = 'table-wrap';

        const table = document.createElement('table');
        table.innerHTML = `
            <thead>
                <tr>
                    <th>Por.</th>
                    <th>Tym</th>
                    <th>Z</th>
                    <th>Body desek</th>
                    <th>1.-4. deska</th>
                    <th>Kont.</th>
                    <th>V-R-P</th>
                    <th>Body</th>
                </tr>
            </thead>
        `;

        const tbody = document.createElement('tbody');
        const sortedTeams = [...(league.teams || [])].sort((a, b) => (a.rank || 999) - (b.rank || 999));

        sortedTeams.forEach((team) => {
            const row = document.createElement('tr');
            if (team.rank === 1) {
                row.classList.add('leader-row');
            }
            if (team.rank === sortedTeams.length) {
                row.classList.add('bottom-row');
            }

            const rankCell = document.createElement('td');
            rankCell.dataset.label = 'Por.';
            rankCell.innerHTML = `<span class="rank-badge">${team.rank}</span>`;
            row.appendChild(rankCell);
            row.appendChild(createCell('Tym', team.team));
            row.appendChild(createCell('Z', String(team.played)));
            row.appendChild(createCell('Body desek', String(team.boardPoints)));
            row.appendChild(createCell('1.-4. deska', team.boards));
            row.appendChild(createCell('Kont.', String(team.penalties)));
            row.appendChild(createCell('V-R-P', team.record));
            row.appendChild(createCell('Body', String(team.matchPoints)));
            tbody.appendChild(row);
        });

        table.appendChild(tbody);
        wrap.appendChild(table);
        article.appendChild(wrap);
        container.appendChild(article);
    });
}

function renderRounds(data) {
    const container = document.getElementById('rounds-list');
    container.innerHTML = '';

    (data.rounds || []).forEach((round, index) => {
        const details = document.createElement('details');
        details.className = 'round-card';
        if (index === (data.rounds || []).length - 1) {
            details.open = true;
        }

        const summary = document.createElement('summary');
        summary.innerHTML = `<span>${round.name}</span><span>${round.date}</span>`;
        details.appendChild(summary);

        const content = document.createElement('div');
        content.className = 'round-content';
        const grid = document.createElement('div');
        grid.className = 'round-grid';

        const groups = (round.matches || []).reduce((accumulator, match) => {
            if (!accumulator[match.league]) {
                accumulator[match.league] = [];
            }
            accumulator[match.league].push(match);
            return accumulator;
        }, {});

        Object.entries(groups).forEach(([leagueName, matches]) => {
            const section = document.createElement('section');
            section.className = 'round-group';

            const title = document.createElement('h4');
            title.textContent = leagueName;
            section.appendChild(title);

            const list = document.createElement('ul');
            list.className = 'match-list';

            matches.forEach((match) => {
                const item = document.createElement('li');
                item.innerHTML = `
                    <div>${match.home} - ${match.away}</div>
                    <span class="match-score">${match.score}</span>
                `;
                list.appendChild(item);
            });

            section.appendChild(list);
            grid.appendChild(section);
        });

        content.appendChild(grid);
        details.appendChild(content);
        container.appendChild(details);
    });
}

function refreshPlayerTeamOptions() {
    const teamFilter = document.getElementById('team-filter');
    if (!teamFilter) {
        return;
    }

    teamFilter.innerHTML = '<option value="all">Vsechny tymy</option>';
    const teams = [...new Set(activePlayers.map((player) => player.team))].sort((a, b) => a.localeCompare(b, 'cs'));

    teams.forEach((team) => {
        const option = document.createElement('option');
        option.value = team;
        option.textContent = team;
        teamFilter.appendChild(option);
    });

    teamFilter.value = playerState.team;
}

function refreshDuelFilterOptions() {
    const roundFilter = document.getElementById('duel-round-filter');
    const leagueFilter = document.getElementById('duel-league-filter');
    if (!roundFilter || !leagueFilter) {
        return;
    }

    roundFilter.innerHTML = '<option value="all">Vsechna kola</option>';
    leagueFilter.innerHTML = '<option value="all">Vsechny ligy</option>';

    [...new Set(activeDuels.map((duel) => duel.round))]
        .sort((a, b) => a - b)
        .forEach((round) => {
            const option = document.createElement('option');
            option.value = String(round);
            option.textContent = `${round}. kolo`;
            roundFilter.appendChild(option);
        });

    [...new Set(activeDuels.map((duel) => duel.league))]
        .sort((a, b) => a.localeCompare(b, 'cs'))
        .forEach((league) => {
            const option = document.createElement('option');
            option.value = league;
            option.textContent = league;
            leagueFilter.appendChild(option);
        });

    roundFilter.value = duelState.round;
    leagueFilter.value = duelState.league;
}

function resetFiltersForSeasonChange() {
    playerState.search = '';
    playerState.team = 'all';
    playerState.minGames = 0;
    playerState.sort = 'wins-desc';
    playerState.limit = 'all';

    duelState.search = '';
    duelState.round = 'all';
    duelState.league = 'all';
    duelState.sgf = 'all';
    duelState.limit = '100';

    const controlMap = {
        'player-search': '',
        'team-filter': 'all',
        'min-games-filter': '0',
        'player-sort': 'wins-desc',
        'player-limit': 'all',
        'duel-search': '',
        'duel-round-filter': 'all',
        'duel-league-filter': 'all',
        'duel-sgf-filter': 'all',
        'duel-limit': '100'
    };

    Object.entries(controlMap).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) {
            el.value = value;
        }
    });
}

function updateSeasonHeader() {
    const seasonLabel = activeLeagueData?.meta?.season || activeSeason?.label || 'Sezona';
    const eyebrow = document.getElementById('hero-season-tag');
    const snapshot = document.getElementById('snapshot-date');
    const coverage = document.getElementById('coverage-note');
    const title = document.querySelector('title');

    if (eyebrow) {
        eyebrow.textContent = `GO • CESKA LIGA DRUZSTEV ${seasonLabel}`;
    }

    if (snapshot) {
        snapshot.textContent = activeLeagueData?.meta?.snapshotDate || 'neuvedeno';
    }

    if (coverage) {
        coverage.textContent = `Zahrnuto je ${activeLeagueData?.meta?.teamMatches || 0} tymovych zapasu a ${activeLeagueData?.meta?.boardGames || 0} partii (${activeLeagueData?.meta?.publishedPlayers || 0} hracu).`;
    }

    if (title) {
        title.textContent = `Ceska liga druzstev ${seasonLabel} | Statistiky`;
    }
}

function renderSeasonTabs() {
    const host = document.getElementById('season-tabs');
    if (!host) {
        return;
    }

    host.innerHTML = '';
    seasonIds.forEach((seasonId) => {
        const season = seasonsCatalog[seasonId];
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `season-btn${seasonId === currentSeasonId ? ' active' : ''}`;
        button.dataset.seasonId = seasonId;
        button.textContent = season.label || season.leagueData?.meta?.season || seasonId;
        host.appendChild(button);
    });
}

function setActiveSeason(seasonId) {
    const season = seasonsCatalog[seasonId];
    if (!season || !season.leagueData) {
        return;
    }

    currentSeasonId = seasonId;
    activeSeason = season;
    activeLeagueData = season.leagueData;
    activeTeamToLeague = buildTeamToLeagueMap(activeLeagueData);
    activePlayers = getSeasonPlayers(season);
    activeDuels = getSeasonDuels(season, activeTeamToLeague);

    resetFiltersForSeasonChange();
    renderSeasonTabs();
    updateSeasonHeader();
    refreshPlayerTeamOptions();
    refreshDuelFilterOptions();

    renderRules(activeLeagueData);
    renderSummaryCards(activeLeagueData);
    renderGlobalDashboard();
    renderPlayers();
    renderDuels();
    renderLeagueTables(activeLeagueData);
    renderRounds(activeLeagueData);
    renderPlayerProfile(null);
    closePlayerDetail();
    closeSgfViewer();
}

function setupSectionTabs() {
    const buttons = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.tab-panel');

    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            const target = button.dataset.tabTarget;

            buttons.forEach((item) => {
                const isActive = item === button;
                item.classList.toggle('active', isActive);
                item.setAttribute('aria-selected', String(isActive));
            });

            panels.forEach((panel) => {
                const isActive = panel.id === target;
                panel.hidden = !isActive;
                panel.classList.toggle('is-active', isActive);
            });
        });
    });
}

function setupSeasonTabs() {
    const host = document.getElementById('season-tabs');
    if (!host) {
        return;
    }

    host.addEventListener('click', (event) => {
        const button = event.target.closest('.season-btn');
        if (!button) {
            return;
        }

        const seasonId = button.dataset.seasonId;
        if (seasonId && seasonId !== currentSeasonId) {
            setActiveSeason(seasonId);
        }
    });
}

function setupPlayerControls() {
    const searchInput = document.getElementById('player-search');
    const teamFilter = document.getElementById('team-filter');
    const minGamesFilter = document.getElementById('min-games-filter');
    const sortSelect = document.getElementById('player-sort');
    const limitSelect = document.getElementById('player-limit');
    const closeProfile = document.getElementById('player-profile-close');

    searchInput.addEventListener('input', (event) => {
        playerState.search = event.target.value;
        renderPlayers();
    });

    teamFilter.addEventListener('change', (event) => {
        playerState.team = event.target.value;
        renderPlayers();
    });

    minGamesFilter.addEventListener('change', (event) => {
        playerState.minGames = Number(event.target.value);
        renderPlayers();
    });

    sortSelect.addEventListener('change', (event) => {
        playerState.sort = event.target.value;
        renderPlayers();
    });

    limitSelect.addEventListener('change', (event) => {
        playerState.limit = event.target.value;
        renderPlayers();
    });

    if (closeProfile) {
        closeProfile.addEventListener('click', () => renderPlayerProfile(null));
    }
}

function setupDuelControls() {
    const duelSearch = document.getElementById('duel-search');
    const roundFilter = document.getElementById('duel-round-filter');
    const leagueFilter = document.getElementById('duel-league-filter');
    const sgfFilter = document.getElementById('duel-sgf-filter');
    const duelLimit = document.getElementById('duel-limit');

    duelSearch.addEventListener('input', (event) => {
        duelState.search = event.target.value;
        renderDuels();
    });

    roundFilter.addEventListener('change', (event) => {
        duelState.round = event.target.value;
        renderDuels();
    });

    leagueFilter.addEventListener('change', (event) => {
        duelState.league = event.target.value;
        renderDuels();
    });

    sgfFilter.addEventListener('change', (event) => {
        duelState.sgf = event.target.value;
        renderDuels();
    });

    duelLimit.addEventListener('change', (event) => {
        duelState.limit = event.target.value;
        renderDuels();
    });
}

function setupSgfViewer() {
    const modal = document.getElementById('sgf-viewer-modal');
    const closeButton = document.getElementById('sgf-viewer-close');
    const backdrop = modal?.querySelector('[data-sgf-close]');

    if (!modal || !closeButton || !backdrop) {
        return;
    }

    closeButton.addEventListener('click', closeSgfViewer);
    backdrop.addEventListener('click', closeSgfViewer);

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modal.hidden) {
            closeSgfViewer();
        }
    });
}

function setupPlayerDetailModal() {
    const modal = document.getElementById('player-detail-modal');
    const closeButton = document.getElementById('player-detail-close');
    const backdrop = modal?.querySelector('[data-player-close]');

    if (!modal || !closeButton || !backdrop) {
        return;
    }

    closeButton.addEventListener('click', closePlayerDetail);
    backdrop.addEventListener('click', closePlayerDetail);

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modal.hidden) {
            closePlayerDetail();
        }
    });
}

function initPage() {
    if (!seasonIds.length) {
        console.error('Season data are not available.');
        return;
    }

    setupSectionTabs();
    setupSeasonTabs();
    setupPlayerControls();
    setupDuelControls();
    setupSgfViewer();
    setupPlayerDetailModal();

    const preferredSeason = seasonIds.find((id) => (seasonsCatalog[id].label || '').includes('2025/2026')) || seasonIds[0];
    setActiveSeason(preferredSeason);
}

initPage();

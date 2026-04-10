const leagueData = window.LEAGUE_DATA;
const allPlayers = [...(window.ALL_PLAYERS || leagueData.topPlayers || [])];
const rawDuels = window.DUELS_DATA?.value || window.DUELS_DATA || [];
const teamToLeague = new Map(
    (leagueData?.standings || []).flatMap((league) =>
        league.teams.map((team) => [team.team, league.league])
    )
);
const allDuels = [...rawDuels].map((duel) => ({
    ...duel,
    league: duel.league || teamToLeague.get(duel.teamA) || teamToLeague.get(duel.teamB) || 'Neurčená liga'
}));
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

function formatPercent(value) {
    return `${value.toFixed(1).replace('.', ',')} %`;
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

function sortPlayers(players, sortKey = playerState.sort) {
    const sorters = {
        'wins-desc': (a, b) => b.wins - a.wins || b.plays - a.plays || playerRate(b) - playerRate(a) || a.name.localeCompare(b.name, 'cs'),
        'plays-desc': (a, b) => b.plays - a.plays || b.wins - a.wins || a.name.localeCompare(b.name, 'cs'),
        'rate-desc': (a, b) => playerRate(b) - playerRate(a) || b.wins - a.wins || b.plays - a.plays || a.name.localeCompare(b.name, 'cs'),
        'name-asc': (a, b) => a.name.localeCompare(b.name, 'cs') || b.wins - a.wins
    };

    return [...players].sort(sorters[sortKey] || sorters['wins-desc']);
}

function getSortedPlayers() {
    return sortPlayers(allPlayers, 'wins-desc');
}

function getFilteredPlayers() {
    const searchNeedle = playerState.search.trim().toLocaleLowerCase('cs');

    return allPlayers.filter((player) => {
        const matchesSearch = !searchNeedle || `${player.name} ${player.team}`.toLocaleLowerCase('cs').includes(searchNeedle);
        const matchesTeam = playerState.team === 'all' || player.team === playerState.team;
        const matchesGames = player.plays >= playerState.minGames;

        return matchesSearch && matchesTeam && matchesGames;
    });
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

function setupPlayerControls() {
    const teamFilter = document.getElementById('team-filter');
    const searchInput = document.getElementById('player-search');
    const minGamesFilter = document.getElementById('min-games-filter');
    const sortSelect = document.getElementById('player-sort');
    const limitSelect = document.getElementById('player-limit');

    const teams = [...new Set(allPlayers.map((player) => player.team))].sort((a, b) => a.localeCompare(b, 'cs'));
    teams.forEach((team) => {
        const option = document.createElement('option');
        option.value = team;
        option.textContent = team;
        teamFilter.appendChild(option);
    });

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
}

function getFilteredDuels() {
    const searchNeedle = duelState.search.trim().toLocaleLowerCase('cs');

    return allDuels.filter((duel) => {
        const searchText = `${duel.homePlayer} ${duel.awayPlayer} ${duel.blackPlayer} ${duel.whitePlayer} ${duel.teamA} ${duel.teamB} ${duel.result} ${duel.league}`.toLocaleLowerCase('cs');
        const matchesSearch = !searchNeedle || searchText.includes(searchNeedle);
        const matchesRound = duelState.round === 'all' || String(duel.round) === duelState.round;
        const matchesLeague = duelState.league === 'all' || duel.league === duelState.league;
        const matchesSgf = duelState.sgf === 'all'
            || (duelState.sgf === 'with-sgf' && Boolean(duel.sgf))
            || (duelState.sgf === 'without-sgf' && !duel.sgf);

        return matchesSearch && matchesRound && matchesLeague && matchesSgf;
    });
}

function sortDuels(duels) {
    return [...duels].sort(
        (a, b) => b.round - a.round || a.league.localeCompare(b.league, 'cs') || a.teamA.localeCompare(b.teamA, 'cs') || a.board - b.board
    );
}

function setupDuelControls() {
    const duelSearch = document.getElementById('duel-search');
    const roundFilter = document.getElementById('duel-round-filter');
    const leagueFilter = document.getElementById('duel-league-filter');
    const sgfFilter = document.getElementById('duel-sgf-filter');
    const duelLimit = document.getElementById('duel-limit');

    [...new Set(allDuels.map((duel) => duel.round))]
        .sort((a, b) => a - b)
        .forEach((round) => {
            const option = document.createElement('option');
            option.value = String(round);
            option.textContent = `${round}. kolo`;
            roundFilter.appendChild(option);
        });

    [...new Set(allDuels.map((duel) => duel.league))]
        .sort((a, b) => a.localeCompare(b, 'cs'))
        .forEach((league) => {
            const option = document.createElement('option');
            option.value = league;
            option.textContent = league;
            leagueFilter.appendChild(option);
        });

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
    const backdrop = modal.querySelector('[data-sgf-close]');

    closeButton.addEventListener('click', closeSgfViewer);
    backdrop.addEventListener('click', closeSgfViewer);

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modal.hidden) {
            closeSgfViewer();
        }
    });
}

function closeSgfViewer() {
    const modal = document.getElementById('sgf-viewer-modal');
    const host = document.getElementById('sgf-viewer-player');
    const status = document.getElementById('sgf-viewer-status');

    modal.hidden = true;
    document.body.classList.remove('modal-open');
    host.innerHTML = '<p class="sgf-viewer-fallback">Vyberte partii v tabulce duelů.</p>';
    status.textContent = '';
    sgfViewerPlayer = null;
}

function openSgfViewer(duel) {
    const modal = document.getElementById('sgf-viewer-modal');
    const title = document.getElementById('sgf-viewer-title');
    const meta = document.getElementById('sgf-viewer-meta');
    const status = document.getElementById('sgf-viewer-status');
    const host = document.getElementById('sgf-viewer-player');
    const externalLink = document.getElementById('sgf-viewer-external');
    const sgfText = normalizeSgfContent(duel.sgfContent);

    if (sgfText && duel.sgfContent !== sgfText) {
        duel.sgfContent = sgfText;
    }

    title.textContent = `${duel.blackPlayer || duel.homePlayer} vs ${duel.whitePlayer || duel.awayPlayer}`;
    meta.textContent = `${duel.roundLabel || `${duel.round}. kolo`} • ${duel.league} • deska #${duel.board} • ${duel.result}`;
    status.textContent = sgfText
        ? `${duel.teamA} – ${duel.teamB}`
        : 'Interaktivní SGF není v lokální cache, ale můžete otevřít zdrojový odkaz.';

    if (duel.sgf || duel.archiveUrl) {
        externalLink.hidden = false;
        externalLink.href = duel.sgf || duel.archiveUrl;
        externalLink.textContent = duel.sgf ? 'Otevřít SGF ↗' : 'Otevřít archiv ↗';
    } else {
        externalLink.hidden = true;
        externalLink.removeAttribute('href');
    }

    modal.hidden = false;
    document.body.classList.add('modal-open');

    if (!sgfText || !window.WGo || !window.WGo.BasicPlayer) {
        host.innerHTML = '<p class="sgf-viewer-fallback">Tuto partii zatím nelze vykreslit přímo v přehrávači. Použijte odkaz vpravo nahoře.</p>';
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
            host.innerHTML = '<p class="sgf-viewer-fallback">SGF viewer se nepodařilo načíst. Zkuste externí odkaz.</p>';
        }
    });
}

function getSummaryCards(data) {
    const allTeams = data.standings.flatMap((league) =>
        league.teams.map((team) => ({ ...team, league: league.league }))
    );
    const players = getSortedPlayers();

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
            label: 'Lídr sezóny',
            value: leader.team,
            note: `${leader.league} • ${leader.matchPoints} bodů` 
        },
        {
            label: 'Nejaktivnější hráč',
            value: mostActive.name,
            note: `${mostActive.plays} partií (sdílené maximum)`
        },
        {
            label: 'Nejvíce výher',
            value: mostWins.name,
            note: `${mostWins.wins} výher z ${mostWins.plays}`
        },
        {
            label: 'Nejlepší úspěšnost',
            value: bestRate.name,
            note: `${formatPercent(playerRate(bestRate))} • min. 5 partií`
        },
        {
            label: 'Pokrytí dat',
            value: `${data.meta.boardGames} partií`,
            note: `${data.meta.teamMatches} týmových zápasů`
        }
    ];
}

function renderRules(data) {
    const list = document.getElementById('rules-list');
    data.rules.forEach((rule) => {
        const item = document.createElement('li');
        item.textContent = rule;
        list.appendChild(item);
    });
}

function renderSummaryCards(data) {
    const container = document.getElementById('summary-cards');
    const cards = getSummaryCards(data);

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
        emptyCell.textContent = 'Žádný hráč neodpovídá zvolenému filtru.';
        emptyCell.dataset.label = 'Výsledek';
        emptyRow.appendChild(emptyCell);
        tbody.appendChild(emptyRow);
    }

    visiblePlayers.forEach((player, index) => {
        const row = document.createElement('tr');
        row.appendChild(createCell('#', String(index + 1)));
        row.appendChild(createCell('Hráč', player.name));
        row.appendChild(createCell('Tým', player.team));
        row.appendChild(createCell('Partie', String(player.plays)));
        row.appendChild(createCell('Výhry', String(player.wins)));
        row.appendChild(createCell('Prohry', String(player.losses)));
        row.appendChild(createCell('Úspěšnost', formatPercent(playerRate(player))));
        tbody.appendChild(row);
    });

    const note = document.getElementById('players-note');
    if (note) {
        note.textContent = `Kompletní přehled všech ${allPlayers.length} hráčů, kteří se objevili ve zveřejněných výsledcích jednotlivých desek.`;
    }

    const summary = document.getElementById('players-summary');
    if (summary) {
        const sortLabel = document.getElementById('player-sort')?.selectedOptions?.[0]?.textContent || 'Výhry ↓';
        summary.textContent = `Zobrazeno ${visiblePlayers.length} z ${filteredPlayers.length} vyhovujících hráčů (celkem ${allPlayers.length}). Řazení: ${sortLabel}.`;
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
        emptyCell.textContent = 'Žádný duel neodpovídá zvolenému filtru.';
        emptyCell.dataset.label = 'Výsledek';
        emptyRow.appendChild(emptyCell);
        tbody.appendChild(emptyRow);
    }

    visibleDuels.forEach((duel) => {
        const row = document.createElement('tr');
        row.appendChild(createCell('Kolo', duel.roundLabel || `${duel.round}. kolo`));
        row.appendChild(createCell('Liga', duel.league));
        row.appendChild(createCell('Deska', `#${duel.board}`));
        row.appendChild(createCell('Černý', duel.blackPlayer || duel.homePlayer));
        row.appendChild(createCell('Bílý', duel.whitePlayer || duel.awayPlayer));
        row.appendChild(createCell('Zápas', `${duel.teamA} – ${duel.teamB}`));
        row.appendChild(createCell('Výsledek', duel.result));

        const sgfCell = document.createElement('td');
        sgfCell.dataset.label = 'SGF';
        if (duel.sgf || duel.sgfContent) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'sgf-link';
            button.textContent = 'Přehrát';
            button.addEventListener('click', () => openSgfViewer(duel));
            sgfCell.appendChild(button);

            if (duel.sgf) {
                const external = document.createElement('a');
                external.className = 'sgf-external-link';
                external.href = duel.sgf;
                external.target = '_blank';
                external.rel = 'noreferrer';
                external.title = 'Otevřít SGF v novém okně';
                external.textContent = '↗';
                sgfCell.appendChild(external);
            }
        } else if (duel.archiveUrl) {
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
            missing.textContent = 'Nenalezeno';
            sgfCell.appendChild(missing);
        }
        row.appendChild(sgfCell);

        tbody.appendChild(row);
    });

    const sgfCount = allDuels.filter((duel) => duel.sgf).length;
    const archiveCount = allDuels.filter((duel) => duel.archiveUrl).length;
    const summary = document.getElementById('duels-summary');
    if (summary) {
        summary.textContent = `Zobrazeno ${visibleDuels.length} z ${filteredDuels.length} duelů. Přímé SGF odkazy: ${sgfCount}, archivové odkazy KGS: ${archiveCount}.`;
    }
}

function renderLeagueTables(data) {
    const container = document.getElementById('league-tables');

    data.standings.forEach((league) => {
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
                    <th>Poř.</th>
                    <th>Tým</th>
                    <th>Z</th>
                    <th>Body desek</th>
                    <th>1.–4. deska</th>
                    <th>Kont.</th>
                    <th>V-R-P</th>
                    <th>Body</th>
                </tr>
            </thead>
        `;

        const tbody = document.createElement('tbody');
        league.teams.forEach((team) => {
            const row = document.createElement('tr');
            if (team.rank === 1) {
                row.classList.add('leader-row');
            }
            if (team.rank === league.teams.length) {
                row.classList.add('bottom-row');
            }

            const rankCell = document.createElement('td');
            rankCell.dataset.label = 'Poř.';
            rankCell.innerHTML = `<span class="rank-badge">${team.rank}</span>`;
            row.appendChild(rankCell);
            row.appendChild(createCell('Tým', team.team));
            row.appendChild(createCell('Z', String(team.played)));
            row.appendChild(createCell('Body desek', String(team.boardPoints)));
            row.appendChild(createCell('1.–4. deska', team.boards));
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

    data.rounds.forEach((round, index) => {
        const details = document.createElement('details');
        details.className = 'round-card';
        if (index === data.rounds.length - 1) {
            details.open = true;
        }

        const summary = document.createElement('summary');
        summary.innerHTML = `<span>${round.name}</span><span>${round.date}</span>`;
        details.appendChild(summary);

        const content = document.createElement('div');
        content.className = 'round-content';
        const grid = document.createElement('div');
        grid.className = 'round-grid';

        const groups = round.matches.reduce((accumulator, match) => {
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
                    <div>${match.home} – ${match.away}</div>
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

function initPage() {
    if (!leagueData) {
        console.error('League data are not available.');
        return;
    }

    document.getElementById('snapshot-date').textContent = leagueData.meta.snapshotDate;
    document.getElementById('coverage-note').textContent =
        `Zahrnuto je ${leagueData.meta.teamMatches} týmových zápasů a ${leagueData.meta.boardGames} zveřejněných partií (${leagueData.meta.publishedPlayers} hráčů).`;

    renderRules(leagueData);
    renderSummaryCards(leagueData);
    setupSectionTabs();
    setupPlayerControls();
    setupDuelControls();
    setupSgfViewer();
    renderPlayers();
    renderDuels();
    renderLeagueTables(leagueData);
    renderRounds(leagueData);
}

initPage();
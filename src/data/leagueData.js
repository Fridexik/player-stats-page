window.LEAGUE_DATA = {
    meta: {
        season: '2025/2026',
        snapshotDate: '10. 4. 2026',
        publishedPlayers: 229,
        teamMatches: 98,
        boardGames: 394,
        sources: [
            'https://goweb.cz/ceskaliga/',
            'https://goweb.cz/kalendar-a-losovani/',
            'https://goweb.cz/ceska-liga-tabulky/'
        ]
    },
    rules: [
        'Čtyři desky v každém zápase družstev, standardně ve středu od 20:00 na KGS.',
        'Výhra v zápase = 2 body, remíza = 1 bod, prohra = 0 bodů.',
        'Pomocná kritéria: board-points, výhry na 1.–3. desce, poté los.'
    ],
    topPlayers: [
        { name: 'František Čáha', team: 'Weiqi Club Praha A', plays: 7, wins: 7, losses: 0 },
        { name: 'Patrik Maček', team: 'Bratislava Optimisti', plays: 7, wins: 6, losses: 1 },
        { name: 'Michal Kovařík', team: 'Praha-Můstek', plays: 7, wins: 6, losses: 1 },
        { name: 'Boris Dovčík', team: 'Košice A', plays: 7, wins: 6, losses: 1 },
        { name: 'Michal Timko', team: 'Weiqi Club Praha A', plays: 7, wins: 6, losses: 1 },
        { name: 'Tomáš Grosser', team: 'Karlovy Vary Masters', plays: 7, wins: 6, losses: 1 },
        { name: 'Luděk Skořepa', team: 'Karlovy Vary Future Stars', plays: 7, wins: 6, losses: 1 },
        { name: 'Ondřej Vašek', team: 'Ostrava B', plays: 7, wins: 6, losses: 1 },
        { name: 'David Holeček', team: 'Praha-Muzeum', plays: 7, wins: 6, losses: 1 },
        { name: 'Jan Brinda', team: 'Frýdek-Místek', plays: 7, wins: 5, losses: 2 },
        { name: 'Zbyněk Dach', team: 'Pálava Mikulov', plays: 6, wins: 6, losses: 0 },
        { name: 'Richard Knecht', team: 'Blansko A', plays: 6, wins: 6, losses: 0 }
    ],
    standings: [
        {
            league: '1. liga',
            note: 'První čtyři týmy drží postup do finále, poslední tým sestupuje.',
            teams: [
                { rank: 1, team: 'Weiqi Club Praha A', played: 7, boardPoints: 24, boards: '6-6-6-6', penalties: 0, record: '6-0-1', matchPoints: 12 },
                { rank: 2, team: 'Košice A', played: 7, boardPoints: 20, boards: '6-6-5-3', penalties: 0, record: '5-1-1', matchPoints: 11 },
                { rank: 3, team: 'Praha-Můstek', played: 7, boardPoints: 15, boards: '2-3-6-4', penalties: 0, record: '3-2-2', matchPoints: 8 },
                { rank: 4, team: 'Ostrava A', played: 7, boardPoints: 13, boards: '2-3-3-5', penalties: 0, record: '3-1-3', matchPoints: 7 },
                { rank: 5, team: 'Karlovy Vary Masters', played: 7, boardPoints: 12, boards: '6-3-2-1', penalties: 0, record: '2-2-3', matchPoints: 6 },
                { rank: 6, team: 'Bratislava Pesimisti', played: 7, boardPoints: 11, boards: '0-4-3-4', penalties: 0, record: '3-0-4', matchPoints: 6 },
                { rank: 7, team: 'So-Imba ?!', played: 7, boardPoints: 11, boards: '3-2-2-4', penalties: 0, record: '2-0-5', matchPoints: 4 },
                { rank: 8, team: 'Union Plzeň', played: 7, boardPoints: 5, boards: '3-1-1-1', penalties: 1, record: '1-0-6', matchPoints: 2 }
            ]
        },
        {
            league: '2. liga',
            note: 'Blansko A drží první místo, poslední Olomouc zůstává bez bodu.',
            teams: [
                { rank: 1, team: 'Blansko A', played: 7, boardPoints: 19, boards: '7-3-4-5', penalties: 0, record: '5-2-0', matchPoints: 12 },
                { rank: 2, team: 'Pálava Mikulov', played: 7, boardPoints: 20, boards: '6-7-4-3', penalties: 0, record: '5-1-1', matchPoints: 11 },
                { rank: 3, team: 'Praha-Muzeum', played: 7, boardPoints: 19, boards: '5-4-4-6', penalties: 0, record: '4-3-0', matchPoints: 11 },
                { rank: 4, team: 'Písek A', played: 7, boardPoints: 17, boards: '4-4-3-6', penalties: 0, record: '4-0-3', matchPoints: 8 },
                { rank: 5, team: 'Frýdek-Místek', played: 7, boardPoints: 12, boards: '3-6-3-1', penalties: 1, record: '2-2-3', matchPoints: 6 },
                { rank: 6, team: 'PromoGo Praha A', played: 7, boardPoints: 10, boards: '2-2-4-2', penalties: 0, record: '1-3-3', matchPoints: 5 },
                { rank: 7, team: 'Košice B', played: 7, boardPoints: 8, boards: '1-2-3-3', penalties: 1, record: '1-1-5', matchPoints: 3 },
                { rank: 8, team: 'Olomouc', played: 7, boardPoints: 4, boards: '0-0-3-2', penalties: 1, record: '0-0-7', matchPoints: 0 }
            ]
        },
        {
            league: '3. liga',
            note: 'Bratislava Optimisti vedou, Praha-Mírák ztrácí kvůli kontumacím.',
            teams: [
                { rank: 1, team: 'Bratislava Optimisti', played: 7, boardPoints: 21, boards: '6-5-6-4', penalties: 0, record: '5-2-0', matchPoints: 12 },
                { rank: 2, team: 'Karlovy Vary Future Stars', played: 7, boardPoints: 19, boards: '3-5-6-5', penalties: 0, record: '4-2-1', matchPoints: 10 },
                { rank: 3, team: 'Ostrava B', played: 7, boardPoints: 16, boards: '3-1-6-6', penalties: 0, record: '3-3-1', matchPoints: 9 },
                { rank: 4, team: 'Písek B', played: 7, boardPoints: 15, boards: '5-3-3-4', penalties: 0, record: '3-2-2', matchPoints: 8 },
                { rank: 5, team: 'Weiqi Club Praha B', played: 7, boardPoints: 14, boards: '3-5-3-3', penalties: 0, record: '3-1-3', matchPoints: 7 },
                { rank: 6, team: 'Bratislava Nihilisti', played: 7, boardPoints: 11, boards: '4-3-2-2', penalties: 0, record: '2-1-4', matchPoints: 5 },
                { rank: 7, team: 'Praha-Mírák', played: 7, boardPoints: 5, boards: '2-3-2-2', penalties: 4, record: '1-1-5', matchPoints: 3 },
                { rank: 8, team: 'Košice C', played: 7, boardPoints: 7, boards: '2-3-0-2', penalties: 0, record: '0-2-5', matchPoints: 2 }
            ]
        },
        {
            league: '4. liga',
            note: 'Po zveřejněných 6 utkáních vede jasně Blansko B.',
            teams: [
                { rank: 1, team: 'Blansko B', played: 6, boardPoints: 22, boards: '5-5-6-6', penalties: 0, record: '5-1-0', matchPoints: 11 },
                { rank: 2, team: 'PromoGo Praha B', played: 6, boardPoints: 15, boards: '3-5-4-3', penalties: 0, record: '4-1-1', matchPoints: 9 },
                { rank: 3, team: 'Český Ráj', played: 6, boardPoints: 7, boards: '4-2-1-0', penalties: 0, record: '1-1-4', matchPoints: 3 },
                { rank: 4, team: 'Bratislava Komparzisti', played: 6, boardPoints: 4, boards: '0-0-1-3', penalties: 0, record: '0-1-5', matchPoints: 1 }
            ]
        }
    ],
    rounds: [
        {
            name: '1. kolo',
            date: '8. října 2025',
            matches: [
                { league: '1. liga', home: 'Weiqi Club Praha A', away: 'Ostrava A', score: '4:0' },
                { league: '1. liga', home: 'So-Imba ?!', away: 'Bratislava Pesimisti', score: '3:1' },
                { league: '1. liga', home: 'Košice A', away: 'Union Plzeň', score: '4:0' },
                { league: '1. liga', home: 'Praha-Můstek', away: 'Karlovy Vary Masters', score: '2:2' },
                { league: '2. liga', home: 'Písek A', away: 'Košice B', score: '3:1' },
                { league: '2. liga', home: 'Blansko A', away: 'Olomouc', score: '3:1' },
                { league: '2. liga', home: 'Pálava Mikulov', away: 'PromoGo Praha A', score: '4:0' },
                { league: '2. liga', home: 'Frýdek-Místek', away: 'Praha-Muzeum', score: '1:3' },
                { league: '3. liga', home: 'Bratislava Optimisti', away: 'Košice C', score: '3:1' },
                { league: '3. liga', home: 'Ostrava B', away: 'Bratislava Nihilisti', score: '4:0' },
                { league: '3. liga', home: 'Weiqi Club Praha B', away: 'Praha-Mírák', score: '4:0' },
                { league: '3. liga', home: 'Karlovy Vary Future Stars', away: 'Písek B', score: '3:1' },
                { league: '4. liga', home: 'Český Ráj', away: 'PromoGo Praha B', score: '1:3' },
                { league: '4. liga', home: 'Blansko B', away: 'Bratislava Komparzisti', score: '4:0' }
            ]
        },
        {
            name: '2. kolo',
            date: '5. listopadu 2025',
            matches: [
                { league: '1. liga', home: 'Ostrava A', away: 'So-Imba ?!', score: '3:1' },
                { league: '1. liga', home: 'Bratislava Pesimisti', away: 'Weiqi Club Praha A', score: '3:1' },
                { league: '1. liga', home: 'Union Plzeň', away: 'Praha-Můstek', score: '3:1' },
                { league: '1. liga', home: 'Karlovy Vary Masters', away: 'Košice A', score: '0:4' },
                { league: '2. liga', home: 'Košice B', away: 'Blansko A', score: '1:3' },
                { league: '2. liga', home: 'Olomouc', away: 'Písek A', score: '0:4' },
                { league: '2. liga', home: 'PromoGo Praha A', away: 'Frýdek-Místek', score: '2:2' },
                { league: '2. liga', home: 'Praha-Muzeum', away: 'Pálava Mikulov', score: '2:2' },
                { league: '3. liga', home: 'Košice C', away: 'Ostrava B', score: '2:2' },
                { league: '3. liga', home: 'Bratislava Nihilisti', away: 'Bratislava Optimisti', score: '0:4' },
                { league: '3. liga', home: 'Praha-Mírák', away: 'Karlovy Vary Future Stars', score: '1:3' },
                { league: '3. liga', home: 'Písek B', away: 'Weiqi Club Praha B', score: '4:0' },
                { league: '4. liga', home: 'Bratislava Komparzisti', away: 'Český Ráj', score: '1:3' },
                { league: '4. liga', home: 'PromoGo Praha B', away: 'Blansko B', score: '2:2' }
            ]
        },
        {
            name: '3. kolo',
            date: '3. prosince 2025',
            matches: [
                { league: '1. liga', home: 'Košice A', away: 'Ostrava A', score: '4:0' },
                { league: '1. liga', home: 'Praha-Můstek', away: 'Bratislava Pesimisti', score: '4:0' },
                { league: '1. liga', home: 'Weiqi Club Praha A', away: 'Union Plzeň', score: '4:0' },
                { league: '1. liga', home: 'So-Imba ?!', away: 'Karlovy Vary Masters', score: '1:3' },
                { league: '2. liga', home: 'Pálava Mikulov', away: 'Košice B', score: '3:1' },
                { league: '2. liga', home: 'Frýdek-Místek', away: 'Olomouc', score: '3:1' },
                { league: '2. liga', home: 'Písek A', away: 'PromoGo Praha A', score: '4:0' },
                { league: '2. liga', home: 'Blansko A', away: 'Praha-Muzeum', score: '2:2' },
                { league: '3. liga', home: 'Weiqi Club Praha B', away: 'Košice C', score: '2:2' },
                { league: '3. liga', home: 'Karlovy Vary Future Stars', away: 'Bratislava Nihilisti', score: '2:2' },
                { league: '3. liga', home: 'Bratislava Optimisti', away: 'Praha-Mírák', score: '3:1' },
                { league: '3. liga', home: 'Ostrava B', away: 'Písek B', score: '2:2' },
                { league: '4. liga', home: 'Český Ráj', away: 'Blansko B', score: '0:4' },
                { league: '4. liga', home: 'Bratislava Komparzisti', away: 'PromoGo Praha B', score: '0:4' }
            ]
        },
        {
            name: '4. kolo',
            date: '7. ledna 2026',
            matches: [
                { league: '1. liga', home: 'Ostrava A', away: 'Praha-Můstek', score: '1:3' },
                { league: '1. liga', home: 'Bratislava Pesimisti', away: 'Košice A', score: '1:3' },
                { league: '1. liga', home: 'Union Plzeň', away: 'So-Imba ?!', score: '0:4' },
                { league: '1. liga', home: 'Karlovy Vary Masters', away: 'Weiqi Club Praha A', score: '1:3' },
                { league: '2. liga', home: 'Košice B', away: 'Frýdek-Místek', score: '1:3' },
                { league: '2. liga', home: 'Olomouc', away: 'Pálava Mikulov', score: '0:4' },
                { league: '2. liga', home: 'PromoGo Praha A', away: 'Blansko A', score: '1:3' },
                { league: '2. liga', home: 'Praha-Muzeum', away: 'Písek A', score: '3:1' },
                { league: '3. liga', home: 'Košice C', away: 'Karlovy Vary Future Stars', score: '0:4' },
                { league: '3. liga', home: 'Bratislava Nihilisti', away: 'Weiqi Club Praha B', score: '1:3' },
                { league: '3. liga', home: 'Praha-Mírák', away: 'Ostrava B', score: '1:3' },
                { league: '3. liga', home: 'Písek B', away: 'Bratislava Optimisti', score: '0:4' }
            ]
        },
        {
            name: '5. kolo',
            date: '4. února 2026',
            matches: [
                { league: '1. liga', home: 'Karlovy Vary Masters', away: 'Ostrava A', score: '2:2' },
                { league: '1. liga', home: 'Union Plzeň', away: 'Bratislava Pesimisti', score: '1:3' },
                { league: '1. liga', home: 'Weiqi Club Praha A', away: 'Praha-Můstek', score: '4:0' },
                { league: '1. liga', home: 'So-Imba ?!', away: 'Košice A', score: '1:3' },
                { league: '2. liga', home: 'Praha-Muzeum', away: 'Košice B', score: '4:0' },
                { league: '2. liga', home: 'PromoGo Praha A', away: 'Olomouc', score: '3:1' },
                { league: '2. liga', home: 'Písek A', away: 'Frýdek-Místek', score: '3:1' },
                { league: '2. liga', home: 'Blansko A', away: 'Pálava Mikulov', score: '3:1' },
                { league: '3. liga', home: 'Písek B', away: 'Košice C', score: '3:1' },
                { league: '3. liga', home: 'Praha-Mírák', away: 'Bratislava Nihilisti', score: '0:4' },
                { league: '3. liga', home: 'Bratislava Optimisti', away: 'Karlovy Vary Future Stars', score: '2:2' },
                { league: '3. liga', home: 'Ostrava B', away: 'Weiqi Club Praha B', score: '3:1' },
                { league: '4. liga', home: 'PromoGo Praha B', away: 'Český Ráj', score: '3:1' },
                { league: '4. liga', home: 'Bratislava Komparzisti', away: 'Blansko B', score: '0:4' }
            ]
        },
        {
            name: '6. kolo',
            date: '4. března 2026',
            matches: [
                { league: '1. liga', home: 'Ostrava A', away: 'Union Plzeň', score: '3:1' },
                { league: '1. liga', home: 'Bratislava Pesimisti', away: 'Karlovy Vary Masters', score: '3:1' },
                { league: '1. liga', home: 'Praha-Můstek', away: 'So-Imba ?!', score: '3:1' },
                { league: '1. liga', home: 'Košice A', away: 'Weiqi Club Praha A', score: '0:4' },
                { league: '2. liga', home: 'Košice B', away: 'PromoGo Praha A', score: '2:2' },
                { league: '2. liga', home: 'Olomouc', away: 'Praha-Muzeum', score: '1:3' },
                { league: '2. liga', home: 'Frýdek-Místek', away: 'Blansko A', score: '2:2' },
                { league: '2. liga', home: 'Pálava Mikulov', away: 'Písek A', score: '3:1' },
                { league: '3. liga', home: 'Košice C', away: 'Praha-Mírák', score: '0:4' },
                { league: '3. liga', home: 'Bratislava Nihilisti', away: 'Písek B', score: '1:3' },
                { league: '3. liga', home: 'Karlovy Vary Future Stars', away: 'Ostrava B', score: '4:0' },
                { league: '3. liga', home: 'Weiqi Club Praha B', away: 'Bratislava Optimisti', score: '1:3' },
                { league: '4. liga', home: 'Český Ráj', away: 'Bratislava Komparzisti', score: '2:2' },
                { league: '4. liga', home: 'Blansko B', away: 'PromoGo Praha B', score: '4:0' }
            ]
        },
        {
            name: '7. kolo',
            date: '8. dubna 2026',
            matches: [
                { league: '1. liga', home: 'Bratislava Pesimisti', away: 'Ostrava A', score: '0:4' },
                { league: '1. liga', home: 'Karlovy Vary Masters', away: 'Union Plzeň', score: '3:1' },
                { league: '1. liga', home: 'Košice A', away: 'Praha-Můstek', score: '2:2' },
                { league: '1. liga', home: 'Weiqi Club Praha A', away: 'So-Imba ?!', score: '4:0' },
                { league: '2. liga', home: 'Olomouc', away: 'Košice B', score: '1:3' },
                { league: '2. liga', home: 'Praha-Muzeum', away: 'PromoGo Praha A', score: '2:2' },
                { league: '2. liga', home: 'Pálava Mikulov', away: 'Frýdek-Místek', score: '3:1' },
                { league: '2. liga', home: 'Písek A', away: 'Blansko A', score: '1:3' },
                { league: '3. liga', home: 'Bratislava Nihilisti', away: 'Košice C', score: '3:1' },
                { league: '3. liga', home: 'Písek B', away: 'Praha-Mírák', score: '2:2' },
                { league: '3. liga', home: 'Weiqi Club Praha B', away: 'Karlovy Vary Future Stars', score: '3:1' },
                { league: '3. liga', home: 'Bratislava Optimisti', away: 'Ostrava B', score: '2:2' },
                { league: '4. liga', home: 'Blansko B', away: 'Český Ráj', score: '4:0' },
                { league: '4. liga', home: 'PromoGo Praha B', away: 'Bratislava Komparzisti', score: '3:1' }
            ]
        }
    ]
};
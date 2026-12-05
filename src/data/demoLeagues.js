/**
 * In-memory sample board for App Review (Guideline 2.1a).
 * These leagues are never written to device storage.
 */
import { canonTeam, getActiveSlate, NFL_SEASON } from './nflSchedule.js';

export function isDemoLeague(league) {
  return Boolean(league && league.demo === true);
}

const SLOT_PLAN = [
  { slot: 'QB', pos: 'QB' },
  { slot: 'RB', pos: 'RB' },
  { slot: 'RB', pos: 'RB' },
  { slot: 'WR', pos: 'WR' },
  { slot: 'WR', pos: 'WR' },
  { slot: 'TE', pos: 'TE' },
  { slot: 'FLEX', pos: 'FLEX' },
  { slot: 'D/ST', pos: 'D/ST' },
  { slot: 'K', pos: 'K' }
];

const ROSTER_POSITIONS = SLOT_PLAN.map((row) => row.slot);

/** [team, nickname, qb, rb, rb, wr, wr, te, k] */
const CLUBS = [
  ['ARI', 'Cardinals', 'Kyler Murray', 'James Conner', 'Trey Benson', 'Marvin Harrison Jr.', 'Michael Wilson', 'Trey McBride', 'Matt Prater'],
  ['ATL', 'Falcons', 'Michael Penix Jr.', 'Bijan Robinson', 'Tyler Allgeier', 'Drake London', 'Darnell Mooney', 'Kyle Pitts', 'Younghoe Koo'],
  ['BAL', 'Ravens', 'Lamar Jackson', 'Derrick Henry', 'Justice Hill', 'Zay Flowers', 'Rashod Bateman', 'Mark Andrews', 'Justin Tucker'],
  ['BUF', 'Bills', 'Josh Allen', 'James Cook', 'Ray Davis', 'Khalil Shakir', 'Keon Coleman', 'Dalton Kincaid', 'Tyler Bass'],
  ['CAR', 'Panthers', 'Bryce Young', 'Chuba Hubbard', 'Rico Dowdle', 'Tetairoa McMillan', 'Xavier Legette', 'Tommy Tremble', 'Eddy Pineiro'],
  ['CHI', 'Bears', 'Caleb Williams', "D'Andre Swift", 'Kyle Monangai', 'DJ Moore', 'Rome Odunze', 'Cole Kmet', 'Cairo Santos'],
  ['CIN', 'Bengals', 'Joe Burrow', 'Chase Brown', 'Samaje Perine', "Ja'Marr Chase", 'Tee Higgins', 'Mike Gesicki', 'Evan McPherson'],
  ['CLE', 'Browns', 'Joe Flacco', 'Quinshon Judkins', 'Jerome Ford', 'Jerry Jeudy', 'Cedric Tillman', 'David Njoku', 'Andre Szmyt'],
  ['DAL', 'Cowboys', 'Dak Prescott', 'Javonte Williams', 'Miles Sanders', 'CeeDee Lamb', 'George Pickens', 'Jake Ferguson', 'Brandon Aubrey'],
  ['DEN', 'Broncos', 'Bo Nix', 'RJ Harvey', 'J.K. Dobbins', 'Courtland Sutton', 'Troy Franklin', 'Evan Engram', 'Wil Lutz'],
  ['DET', 'Lions', 'Jared Goff', 'Jahmyr Gibbs', 'David Montgomery', 'Amon-Ra St. Brown', 'Jameson Williams', 'Sam LaPorta', 'Jake Bates'],
  ['GB', 'Packers', 'Jordan Love', 'Josh Jacobs', 'Emanuel Wilson', 'Jayden Reed', 'Romeo Doubs', 'Tucker Kraft', 'Brandon McManus'],
  ['HOU', 'Texans', 'C.J. Stroud', 'Joe Mixon', 'Woody Marks', 'Nico Collins', 'Jayden Higgins', 'Dalton Schultz', "Ka'imi Fairbairn"],
  ['IND', 'Colts', 'Daniel Jones', 'Jonathan Taylor', 'DJ Giddens', 'Michael Pittman Jr.', 'Josh Downs', 'Tyler Warren', 'Spencer Shrader'],
  ['JAX', 'Jaguars', 'Trevor Lawrence', 'Travis Etienne', 'Bhayshul Tuten', 'Brian Thomas Jr.', 'Parker Washington', 'Brenton Strange', 'Cam Little'],
  ['KC', 'Chiefs', 'Patrick Mahomes', 'Kareem Hunt', 'Isiah Pacheco', 'Xavier Worthy', 'Rashee Rice', 'Travis Kelce', 'Harrison Butker'],
  ['LAC', 'Chargers', 'Justin Herbert', 'Omarion Hampton', 'Kimani Vidal', 'Ladd McConkey', 'Quentin Johnston', 'Oronde Gadsden', 'Cameron Dicker'],
  ['LAR', 'Rams', 'Matthew Stafford', 'Kyren Williams', 'Blake Corum', 'Puka Nacua', 'Davante Adams', 'Tyler Higbee', 'Joshua Karty'],
  ['LV', 'Raiders', 'Geno Smith', 'Ashton Jeanty', 'Zamir White', 'Jakobi Meyers', 'Tre Tucker', 'Brock Bowers', 'Daniel Carlson'],
  ['MIA', 'Dolphins', 'Tua Tagovailoa', "De'Von Achane", 'Jaylen Wright', 'Jaylen Waddle', 'Malik Washington', 'Julian Hill', 'Jason Sanders'],
  ['MIN', 'Vikings', 'J.J. McCarthy', 'Aaron Jones', 'Jordan Mason', 'Justin Jefferson', 'Jordan Addison', 'T.J. Hockenson', 'Will Reichard'],
  ['NE', 'Patriots', 'Drake Maye', 'TreVeyon Henderson', 'Rhamondre Stevenson', 'Stefon Diggs', 'Kayshon Boutte', 'Hunter Henry', 'Andres Borregales'],
  ['NO', 'Saints', 'Spencer Rattler', 'Alvin Kamara', 'Kendre Miller', 'Chris Olave', 'Rashid Shaheed', 'Juwan Johnson', 'Blake Grupe'],
  ['NYG', 'Giants', 'Jaxson Dart', 'Cam Skattebo', 'Tyrone Tracy', 'Malik Nabers', "Wan'Dale Robinson", 'Theo Johnson', 'Graham Gano'],
  ['NYJ', 'Jets', 'Justin Fields', 'Breece Hall', 'Braelon Allen', 'Garrett Wilson', 'Josh Reynolds', 'Mason Taylor', 'Nick Folk'],
  ['PHI', 'Eagles', 'Jalen Hurts', 'Saquon Barkley', 'Will Shipley', 'A.J. Brown', 'DeVonta Smith', 'Dallas Goedert', 'Jake Elliott'],
  ['PIT', 'Steelers', 'Aaron Rodgers', 'Jaylen Warren', 'Kaleb Johnson', 'DK Metcalf', 'Calvin Austin', 'Pat Freiermuth', 'Chris Boswell'],
  ['SEA', 'Seahawks', 'Sam Darnold', 'Kenneth Walker', 'Zach Charbonnet', 'Jaxon Smith-Njigba', 'Cooper Kupp', 'AJ Barner', 'Jason Myers'],
  ['SF', '49ers', 'Brock Purdy', 'Christian McCaffrey', 'Isaac Guerendo', 'Brandon Aiyuk', 'Jauan Jennings', 'George Kittle', 'Jake Moody'],
  ['TB', 'Buccaneers', 'Baker Mayfield', 'Bucky Irving', 'Rachaad White', 'Mike Evans', 'Chris Godwin', 'Cade Otton', 'Chase McLaughlin'],
  ['TEN', 'Titans', 'Cam Ward', 'Tony Pollard', 'Tyjae Spears', 'Calvin Ridley', 'Elic Ayomanor', 'Chig Okonkwo', 'Joey Slye'],
  ['WAS', 'Commanders', 'Jayden Daniels', 'Jacory Croskey-Merritt', 'Austin Ekeler', 'Terry McLaurin', 'Deebo Samuel', 'Zach Ertz', 'Matt Gay']
];

const POS_BY_INDEX = ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'K'];

const LEAGUE_SHELLS = [
  {
    id: 'demo-yahoo',
    platform: 'Yahoo',
    name: 'Harbor Lights',
    leagueName: 'Harbor Lights',
    myTeamName: 'North Star',
    oppTeamName: 'Red Line',
    scoringSource: 'yahoo',
    yahooNative: true,
    yahooStatsOk: true,
    myRecord: { wins: 6, losses: 3, ties: 0 },
    oppRecord: { wins: 5, losses: 4, ties: 0 },
    myRank: 2,
    oppRank: 5,
    myWinOdds: 62,
    oppWinOdds: 38
  },
  {
    id: 'demo-espn',
    platform: 'ESPN',
    name: 'Gridiron Office',
    leagueName: 'Gridiron Office',
    myTeamName: 'Desk Jockeys',
    oppTeamName: 'The Overtime',
    scoringSource: 'espn',
    myRecord: { wins: 7, losses: 2, ties: 0 },
    oppRecord: { wins: 4, losses: 5, ties: 0 },
    myRank: 1,
    oppRank: 8,
    myWinOdds: 71,
    oppWinOdds: 29
  },
  {
    id: 'demo-sleeper',
    platform: 'Sleeper',
    name: 'Group Chat Dynasty',
    leagueName: 'Group Chat Dynasty',
    myTeamName: 'Chaos RB',
    oppTeamName: 'Silent Majority',
    scoringSource: 'sleeper',
    myRecord: { wins: 5, losses: 4, ties: 0 },
    oppRecord: { wins: 6, losses: 3, ties: 0 },
    myRank: 4,
    oppRank: 3,
    myWinOdds: 44,
    oppWinOdds: 56
  }
];

/**
 * Started by the user in one sample league and started by an opponent in another.
 * Extra rows are shared root-for / root-against exposure, not extra conflicts.
 */
const SCRIPT = [
  {
    prefer: "Ja'Marr Chase",
    pos: 'WR',
    slots: [
      { league: 0, side: 'mine', index: 3 },
      { league: 1, side: 'opp', index: 3 }
    ]
  },
  {
    prefer: 'Saquon Barkley',
    pos: 'RB',
    slots: [
      { league: 1, side: 'mine', index: 1 },
      { league: 2, side: 'opp', index: 1 }
    ]
  },
  {
    prefer: 'Josh Allen',
    pos: 'QB',
    slots: [
      { league: 2, side: 'mine', index: 0 },
      { league: 0, side: 'opp', index: 0 }
    ]
  },
  {
    prefer: 'Amon-Ra St. Brown',
    pos: 'WR',
    slots: [
      { league: 0, side: 'mine', index: 4 },
      { league: 2, side: 'mine', index: 3 }
    ]
  },
  {
    prefer: 'Patrick Mahomes',
    pos: 'QB',
    slots: [
      { league: 1, side: 'opp', index: 0 },
      { league: 2, side: 'opp', index: 0 }
    ]
  }
];

function playingTeams(games) {
  const teams = [];
  const seen = new Set();
  (games || []).forEach((game) => {
    [game?.away, game?.home].forEach((team) => {
      const code = canonTeam(team);
      if (!code || seen.has(code)) return;
      seen.add(code);
      teams.push(code);
    });
  });
  return teams;
}

function clubPool(teams) {
  const allowed = new Set(teams);
  const players = [];
  const nicknames = {};
  CLUBS.forEach((club) => {
    const [team, nickname, qb, rb1, rb2, wr1, wr2, te, k] = club;
    nicknames[team] = nickname;
    if (allowed.size && !allowed.has(team)) return;
    [qb, rb1, rb2, wr1, wr2, te, k].forEach((name, index) => {
      players.push({
        name,
        team,
        pos: POS_BY_INDEX[index]
      });
    });
  });
  return { players, nicknames };
}

function scoreLine(name, pos) {
  let hash = 0;
  const text = String(name || '');
  for (let i = 0; i < text.length; i += 1) hash = (hash + text.charCodeAt(i) * (i + 3)) % 1000;
  const special = pos === 'K' || pos === 'D/ST';
  const actual = special
    ? Math.round((4 + (hash % 70) / 10) * 10) / 10
    : Math.round((9 + (hash % 160) / 10) * 10) / 10;
  let proj = Math.round((actual - 2.8 + (hash % 4) * 0.7) * 10) / 10;
  if (proj < 3) proj = Math.round((actual + 1.6) * 10) / 10;
  if (proj === actual) proj = Math.round((actual + 1.2) * 10) / 10;
  return { actual, proj };
}

function toPlayer(player, slot, starter) {
  const { actual, proj } = scoreLine(player.name, player.pos);
  return {
    name: player.name,
    nflTeam: player.team,
    team: player.team,
    position: player.pos,
    slot: starter ? slot : 'BN',
    points: actual,
    actualPoints: actual,
    projPoints: proj,
    projectedPoints: proj,
    projected: proj,
    hasActualLine: true,
    isStarter: starter,
    isLive: false,
    inRedZone: false,
    gameClock: 'Scheduled',
    bigPlay: null
  };
}

function matchesPos(player, pos) {
  if (pos === 'FLEX') return player.pos === 'RB' || player.pos === 'WR';
  return player.pos === pos;
}

function takePlayer(pool, pos, banned) {
  const index = pool.findIndex((player) => !banned.has(player.name) && matchesPos(player, pos));
  if (index < 0) return null;
  const [player] = pool.splice(index, 1);
  banned.add(player.name);
  return player;
}

function emptyBoards() {
  return [0, 1, 2].map(() => ({
    mine: Array(SLOT_PLAN.length).fill(null),
    opp: Array(SLOT_PLAN.length).fill(null)
  }));
}

function placeScript(pool, boards) {
  const reserved = new Set();
  SCRIPT.forEach((row) => {
    const preferred = pool.findIndex((player) => player.name === row.prefer && player.pos === row.pos);
    let player = null;
    if (preferred >= 0) {
      [player] = pool.splice(preferred, 1);
    } else {
      player = takePlayer(pool, row.pos, reserved);
    }
    if (!player) return;
    reserved.add(player.name);
    row.slots.forEach((spot) => {
      boards[spot.league][spot.side][spot.index] = player;
    });
  });
  return reserved;
}

function namesOnLeague(board) {
  const names = new Set();
  [...board.mine, ...board.opp].forEach((player) => {
    if (player?.name) names.add(player.name);
  });
  return names;
}

function fillBoard(board, pool, reserved, defenses, nicknames) {
  ['mine', 'opp'].forEach((side) => {
    board[side].forEach((filled, index) => {
      if (filled) return;
      const plan = SLOT_PLAN[index];
      if (plan.pos === 'D/ST') {
        const team = defenses.find((code) => !namesOnLeague(board).has(`${nicknames[code] || code} D/ST`));
        if (!team) return;
        defenses.splice(defenses.indexOf(team), 1);
        board[side][index] = {
          name: `${nicknames[team] || team} D/ST`,
          team,
          pos: 'D/ST'
        };
        return;
      }
      const banned = new Set([...reserved, ...namesOnLeague(board)]);
      const player = takePlayer(pool, plan.pos, banned);
      if (player) board[side][index] = player;
    });
  });
}

function fillBench(board, pool, reserved) {
  return ['mine', 'opp'].map(() => {
    const bench = [];
    for (let i = 0; i < 2; i += 1) {
      const banned = new Set([...reserved, ...namesOnLeague(board), ...bench.map((player) => player.name)]);
      const player = takePlayer(pool, 'FLEX', banned);
      if (!player) break;
      bench.push(player);
    }
    return bench;
  });
}

function packSide(players, slots) {
  return players
    .map((player, index) => (player ? toPlayer(player, slots[index] || player.pos, true) : null))
    .filter(Boolean);
}

/**
 * Players started on the user's side of one league and an opponent's side of another.
 */
export function findCrossLeagueConflicts(leagues) {
  const mine = new Map();
  const opp = new Map();
  (leagues || []).forEach((league) => {
    (league?.portfolio || []).forEach((player) => {
      if (!player?.name || player.isStarter === false) return;
      const ids = mine.get(player.name) || new Set();
      ids.add(league.id);
      mine.set(player.name, ids);
    });
    (league?.threats || []).forEach((player) => {
      if (!player?.name || player.isStarter === false) return;
      const ids = opp.get(player.name) || new Set();
      ids.add(league.id);
      opp.set(player.name, ids);
    });
  });
  const names = [];
  mine.forEach((mineIds, name) => {
    const oppIds = opp.get(name);
    if (!oppIds) return;
    const crossed = [...mineIds].some((id) => [...oppIds].some((oppId) => oppId !== id));
    if (crossed) names.push(name);
  });
  return names;
}

/**
 * Three populated leagues for the slate the app is showing.
 * Pass `games` from the live board so every starter is in a game that week.
 */
export function buildDemoLeagues({ week, games, now } = {}) {
  const active = getActiveSlate(now);
  const slateGames = Array.isArray(games) && games.length ? games : (active?.games || []);
  const slateWeek = Number(week) || active?.week || 9;
  const teams = playingTeams(slateGames);
  const { players, nicknames } = clubPool(teams);
  const pool = players.slice();
  const boards = emptyBoards();
  const reserved = placeScript(pool, boards);
  const defenses = teams.slice();
  boards.forEach((board) => fillBoard(board, pool, reserved, defenses, nicknames));
  const benches = boards.map((board) => fillBench(board, pool, reserved));

  return LEAGUE_SHELLS.map((shell, index) => {
    const mine = packSide(boards[index].mine, ROSTER_POSITIONS);
    const opp = packSide(boards[index].opp, ROSTER_POSITIONS);
    const bench = (benches[index][0] || []).map((player) => toPlayer(player, 'BN', false));
    return {
      ...shell,
      demo: true,
      season: String(NFL_SEASON || 2026),
      lineupWeek: slateWeek,
      lineupProjected: false,
      rosterPositions: ROSTER_POSITIONS.slice(),
      opponent: shell.oppTeamName,
      portfolio: mine,
      threats: opp,
      starters: mine,
      opponentStarters: opp,
      bench,
      userTeam: {
        name: shell.myTeamName,
        starters: mine,
        bench,
        record: shell.myRecord,
        rank: shell.myRank
      },
      oppTeam: {
        name: shell.oppTeamName,
        starters: opp,
        record: shell.oppRecord,
        rank: shell.oppRank
      }
    };
  });
}

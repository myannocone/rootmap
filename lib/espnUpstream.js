// Private league reads always include mMatchup, mRoster, mTeam, and mSettings.
// mBoxscore and mScoreboard add the weekly lineup and team records.
export const ESPN_LEAGUE_VIEWS = ['mMatchup', 'mRoster', 'mTeam', 'mSettings', 'mBoxscore', 'mScoreboard'];

export const BROWSER_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function cookieToken(value) {
  return String(value || '').replace(/[\r\n]/g, '').trim();
}

export function espnFantasyFilter(week) {
  const scoringPeriod = Number(week);
  if (!Number.isInteger(scoringPeriod) || scoringPeriod < 1) return '';
  return JSON.stringify({
    schedule: { filterMatchupPeriodIds: { value: [scoringPeriod] } },
    players: {
      filterStatsForCurrentSeasonScoringPeriodId: { value: [scoringPeriod] },
      filterStatsForSourceIds: { value: [0, 1] },
      filterStatsForSplitTypeIds: { value: [1] }
    }
  });
}

export function espnUpstreamHeaders({ swid = '', espnS2 = '', week } = {}) {
  const headers = {
    Accept: 'application/json',
    'User-Agent': BROWSER_USER_AGENT,
    'x-fantasy-source': 'kona',
    'x-fantasy-platform': 'kona-PROD'
  };
  const filter = espnFantasyFilter(week);
  if (filter) headers['x-fantasy-filter'] = filter;
  const swidValue = cookieToken(swid);
  const s2Value = cookieToken(espnS2);
  if (swidValue && s2Value) {
    headers.Cookie = `SWID=${swidValue}; espn_s2=${s2Value};`;
  }
  return headers;
}

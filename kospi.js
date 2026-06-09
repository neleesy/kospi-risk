// api/kospi.js
// ─────────────────────────────────────────────────────────────
// Vercel 서버리스 함수. 코스피 데이터를 "서버에서" 대신 불러와 JSON으로 돌려준다.
// 브라우저는 자기 도메인의 /api/kospi 만 호출하므로 CORS 문제가 발생하지 않는다.
// Node 18+ 의 전역 fetch 를 쓰므로 별도 의존성·package.json 이 필요 없다.
//
// 호출 예:  /api/kospi              (기본: 코스피, 전체기간, 일봉)
//           /api/kospi?range=5y     (최근 5년)
//           /api/kospi?symbol=^GSPC (미장 S&P500 — 추후 비교용)
// ─────────────────────────────────────────────────────────────

// 야후 / Stooq 심볼 매핑
const SYMBOLS = {
  '^KS11': { yahoo: '^KS11', stooq: '^kospi' },  // 코스피
  '^GSPC': { yahoo: '^GSPC', stooq: '^spx'   }   // S&P500 (참고: 미장 비교용)
};

// 1순위: 야후 파이낸스
async function fromYahoo(sym, range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${interval}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible)' } });
  if (!r.ok) throw new Error('yahoo ' + r.status);
  const data = await r.json();
  const res = data && data.chart && data.chart.result && data.chart.result[0];
  if (!res) throw new Error('yahoo empty');
  const ts = res.timestamp || [];
  const cl = (res.indicators && res.indicators.quote && res.indicators.quote[0].close) || [];
  const prices = [], dates = [];
  for (let i = 0; i < ts.length; i++) {
    if (cl[i] != null) { prices.push(cl[i]); dates.push(ts[i] * 1000); }
  }
  if (prices.length < 30) throw new Error('yahoo too few');
  return { prices, dates, source: 'Yahoo Finance' };
}

// 2순위(폴백): Stooq CSV
async function fromStooq(stooqSym) {
  const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(stooqSym)}&i=d`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible)' } });
  if (!r.ok) throw new Error('stooq ' + r.status);
  const text = await r.text();
  const lines = text.trim().split(/\r?\n/);            // Date,Open,High,Low,Close,Volume
  const prices = [], dates = [];
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(',');
    const close = parseFloat(c[4]);
    if (!isNaN(close)) { prices.push(close); dates.push(new Date(c[0]).getTime()); }
  }
  if (prices.length < 30) throw new Error('stooq too few');
  return { prices, dates, source: 'Stooq' };
}

module.exports = async (req, res) => {
  // 같은 도메인에서 부르면 사실 불필요하지만, 안전하게 허용 + 10분 캐시
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=86400');

  const q = req.query || {};
  const symbol   = SYMBOLS[q.symbol] ? q.symbol : '^KS11';
  const range    = q.range || 'max';
  const interval = q.interval || '1d';
  const map = SYMBOLS[symbol];

  try {
    let out;
    try { out = await fromYahoo(map.yahoo, range, interval); }   // 야후 먼저
    catch (e1) { out = await fromStooq(map.stooq); }             // 실패하면 Stooq
    res.status(200).json({ symbol, count: out.prices.length, source: out.source, prices: out.prices, dates: out.dates });
  } catch (e) {
    res.status(502).json({ error: '데이터 제공처 두 곳 모두 실패: ' + String((e && e.message) || e) });
  }
};

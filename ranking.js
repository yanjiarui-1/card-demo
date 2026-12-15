(function (root) {
  "use strict";

  const hour = 60 * 60 * 1000;
  const periodLength = 24 * hour;
  const legacyPeriodLength = 48 * hour;
  const timeKey = "card-demo:campaign:v1:rank-period";
  const legacyTimeKey = "card-demo:campaign:v1:time";
  const awardPrefix = "card-demo:campaign:v1:level:";
  const streakBreakKey = "card-demo:campaign:v1:streak-break";
  const runKey = "card-demo:campaign:v1:run";
  const maxMultiplier = 5;
  const names = [
    "松果小铺", "月亮邮差", "橘子汽水", "薄荷毛球", "布丁船长",
    "云朵收纳员", "黑莓篮子", "玻璃风铃", "毛衣企鹅", "睡帽兔",
    "海盐饼干", "桂花书签", "琥珀松鼠", "白桃钟摆", "玩具火车",
    "午后蜗牛", "小麦画家", "棉花企鹅", "木星茶杯",
  ];

  const starLimit = (difficulty) => difficulty === "Super Hard" ? 5 : difficulty === "Hard" ? 4 : 3;

  function prizesFor(rank, endsAt) {
    if (rank === 1) return [["undo", 2], ["magnet", 2], ["champion", 1]];
    if (rank === 2) return [["undo", 1], ["magnet", 1]];
    if (rank === 3) return [[randomSequence(Math.floor(endsAt / 1000))() < 0.5 ? "undo" : "magnet", 1]];
    return [];
  }

  function randomSequence(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function legacyRankAt({ start, observed, endsAt, ended }, playerPoints, lastMultiplier) {
    const elapsed = (Math.min(observed, endsAt - 1) - start) / hour;
    const seed = Math.floor(start / 1000) >>> 0;
    const entries = names.map((name, index) => {
      const random = randomSequence(seed ^ Math.imul(index + 1, 0x9e3779b9));
      const head = index < 4;
      const steady = index < 12;
      let score = head ? 5 + Math.floor(random() * 4) : steady ? 1 + Math.floor(random() * 4) : 0;
      const baseScore = score;
      const rate = 0.9 + random() * (head ? 1.6 : 1.2);
      const delay = steady ? random() * 0.75 : 0.5 + random() * 3;
      // Fixed score checkpoints give each opponent a reproducible, nondecreasing trajectory.
      for (let checkpoint = delay; checkpoint <= elapsed; checkpoint += 0.25 + random() * 1.25) {
        const activeHours = checkpoint - delay;
        const burst = head ? Math.min(activeHours, 8) * 1.4 : 0;
        const candidate = baseScore + Math.floor(activeHours * rate + burst + random() * 2);
        score = Math.max(score, candidate);
      }
      return { name, score, index: index + 1 };
    });
    entries.push({ name: "你", score: playerPoints, index: 0 });
    entries.sort((a, b) => b.score - a.score || a.index - b.index);
    const rank = entries.findIndex((entry) => entry.index === 0) + 1;
    return { entries, rank, playerPoints, lastMultiplier,
      nextMultiplier: Math.min(lastMultiplier + 1, maxMultiplier), endsAt, ended };
  }

  const raceKey = "card-demo:campaign:v1:race-v2";
  const minute = 60000;
  const speeds = [[2,5], [3,8], [8,15], [15,30]];
  const order = (a,b) => b.score - a.score || a.index - b.index;
  function roll(race) {
    race.seed = (Math.imul(race.seed,1664525) + 1013904223) >>> 0;
    return race.seed / 4294967296;
  }
  function interval(race, bot) {
    const [lo,hi] = speeds[bot.group];
    return Math.round((lo + (hi-lo)*roll(race))*minute);
  }

  function newRace(period, goal = 180, legacy = null) {
    const start = period.start;
    const at = legacy ? Math.min(period.observed,period.endsAt-1) : start;
    const race = { start, goal, seed: Math.floor(start/1000) >>> 0, input: at, wins: 0,
      first: null, locked: false, lastWin: 0, pace: minute, gain: 3, passTime: 0, passWin: -5 };
    race.bots = names.map((name,i) => {
      const group = i < 4 ? 0 : i < 9 ? 1 : i < 14 ? 2 : 3;
      const score = legacy ? legacy.entries.find(e => e.index === i+1).score :
        [12,9,6,3][group] + Math.floor(roll(race)*3) - (i >= 15 ? 3 : 0);
      const bot = { index:i+1, group, score, tier:1, chase:0, pass:false, last:0 };
      bot.next = at + interval(race,bot);
      return bot;
    });
    if (legacy?.rank === 1 && legacy.playerPoints) {
      race.first = 0;
      race.locked = legacy.playerPoints >= goal;
    }
    return race;
  }

  function standings(period, race, playerPoints, lastMultiplier) {
    const entries = race.bots.map(({index,score}) => ({index,score,name:names[index-1]}));
    entries.push({index:0,score:playerPoints,name:"你"});
    entries.sort(order);
    return {entries, rank:entries.findIndex(e => !e.index)+1, playerPoints, lastMultiplier,
      nextMultiplier:Math.min(5,lastMultiplier+1), endsAt:period.endsAt, ended:period.ended,
      goal:race.goal, locked:race.locked};
  }

  // Fix the offline ceiling once, so repeated visits cannot ratchet up the gap.
  function restLimits(race, points, tier) {
    const budget = [1,2,3].reduce((sum,n) => sum + 3*Math.min(5,tier+n),0);
    const count = 1 + Math.floor(roll(race)*6);
    const lead = Math.ceil(budget*(.35+.65*roll(race)));
    const limits = [];
    [...race.bots].sort(order).forEach((bot,i) => {
      limits[bot.index] = i < count ? points + Math.ceil(lead*(count-i)/count) : points-(i-count+1);
    });
    return limits;
  }

  // Process timers in timestamp order, independent of view refreshes or tab suspension.
  function advance(race, until, points, tier) {
    let changed = false;
    while (true) {
      let next = Infinity, bot;
      for (const rival of race.bots) {
        const due = rival.chase || rival.next;
        if (due < next) { next = due; bot = rival; }
      }
      if (next > until) return changed;
      changed = true;
      const idle = next-race.input >= 5*minute;
      const chasing = !!bot.chase;
      const near = race.first !== null && !idle && bot.group === 0;
      const limit = Math.min(5,tier+1);
      let cap;
      const gap = 1 + (bot.index % 4) + bot.group + Math.floor(roll(race)*limit);
      if (race.locked) cap = points-gap-1;
      else if (race.first === null) cap = 48-2*bot.index + Math.floor((next-race.start)/(2*hour));
      else if (idle) {
        race.rest ??= restLimits(race,points,tier);
        cap = race.rest[bot.index];
      } else if (bot.pass && chasing && !race.bots.some(b => b.score > points)) {
        cap = points + 3*limit;
      } else cap = points-gap;

      // Both clocks share a minimum interval and a ceiling. Never remove points.
      if (bot.score < cap && next-bot.last >= 12000) {
        const carrots = roll(race)<.72 ? 3 : roll(race)<.75 ? 4 : 5;
        const natural = carrots * Math.min(bot.tier,limit);
        const gain = chasing ? Math.ceil(race.gain*(.85+.55*roll(race))) : natural;
        bot.score += Math.min(cap-bot.score,gain,5*limit);
        bot.tier = roll(race)<.22+.1*bot.group ? 1 : Math.min(5,bot.tier+1);
        bot.last = next;
        if (!idle && bot.pass && bot.score > points) {
          race.passTime = next;
          race.passWin = race.wins;
        }
      }
      bot.pass = false;
      bot.chase = 0;
      bot.next = next + (near ? Math.round((1.5+roll(race))*minute) : interval(race,bot));
    }
  }

  function planChase(race, now, points, gain) {
    if (!gain) return;
    race.wins++;
    if (race.lastWin) race.pace = Math.round(.6*race.pace+.4*Math.max(20000,Math.min(180000,now-race.lastWin)));
    race.lastWin = now;
    race.gain = .35*race.gain+.65*gain;
    const sorted = [...race.bots].sort(order);
    const leading = sorted[0].score <= points;
    if (leading) {
      race.first ??= race.wins;
      if (points >= race.goal) race.locked = true;
    }
    const pool = points < race.goal ? 9-Math.floor(6*points/race.goal) :
      Math.max(0,3-Math.floor((points-race.goal)/45));
    const candidates = sorted.filter(b => b.score <= points).slice(0,pool);
    const count = Math.min(candidates.length,2+Math.floor(roll(race)*3));
    const pass = leading && !race.locked && race.wins-race.first > 3 &&
      race.wins-race.passWin >= 5 && now-race.passTime >= 10*minute && roll(race)<.12;
    for (const b of race.bots) b.pass = false;
    for (let i=0;i<count;i++) {
      const [bot] = candidates.splice(i===0 ? 0 : Math.floor(roll(race)*candidates.length),1);
      // Coalesce the two timers instead of paying a bonus on top of a natural tick.
      bot.pass = pass && i===0;
      bot.chase = Math.max(bot.last+12000,Math.min(bot.chase || bot.next,
        now+Math.round(Math.max(8000,race.pace*(.22+.36*roll(race))))));
    }
  }

  function createStore(getStorage, levelCount) {
    const memory = new Map();
    const wallStart = Date.now();
    const monotonicStart = performance.now();
    const clock = () => Math.floor(Math.max(Date.now(), wallStart + performance.now() - monotonicStart));
    let lastObserved = 0;

    function read(key) {
      try {
        return getStorage().getItem(key) ?? memory.get(key);
      } catch {
        return memory.get(key);
      }
    }

    function write(key, value) {
      memory.set(key, value);
      try {
        getStorage().setItem(key, value);
      } catch {
        // Local file privacy settings can limit saving to the current session.
      }
    }

    function readTime(key) {
      const [start, seen] = (read(key) ?? "").split("/").map(Number);
      if (start > 0 && Number.isSafeInteger(start) && Number.isSafeInteger(seen) && seen >= start) return { start, seen };
      return null;
    }

    function currentPeriod(now, saveTime = true) {
      const saved = readTime(timeKey);
      const legacy = saved ? null : readTime(legacyTimeKey);
      // Preserve the last 48-hour season the player saw, including its award keys.
      const start = saved?.start ?? (legacy
        ? legacy.start + Math.floor((legacy.seen - legacy.start) / legacyPeriodLength) * legacyPeriodLength : now);
      const observed = lastObserved = Math.max(now, lastObserved, saved?.seen ?? legacy?.seen ?? 0);
      if (!saved || (saveTime && observed !== saved.seen)) write(timeKey, `${start}/${observed}`);
      const endsAt = start + periodLength;
      const period = { start, observed, endsAt, ended: observed >= endsAt };
      if (!saved && !legacy) saveRace(newRace(period));
      return period;
    }

    function timing(now = clock()) {
      return currentPeriod(now, false);
    }

    function startNext(endsAt, now = clock()) {
      const period = currentPeriod(now);
      if (!period.ended || period.endsAt !== endsAt) return;
      const final = snapshot(now);
      const { items, claimed } = prizeStatus(final);
      if (items.length && !claimed) return;
      const factor = final.rank === 1 ? 1.08 : final.rank <= 4 ? 1.03 : final.rank <= 12 ? .9 : .8;
      const goal = final.playerPoints ? Math.max(150,Math.min(750,Math.round(final.playerPoints*factor))) : final.goal;
      write(timeKey, `${period.observed}/${period.observed}`);
      saveRace(newRace({start:period.observed},goal));
    }

    function progress(periodStart) {
      let cleared = 0;
      let totalStars = 0;
      let seasonPoints = 0;
      let lastMultiplier = 0;
      let nextSeasonClear = 0;
      for (; cleared < levelCount; cleared++) {
        const entry = read(awardPrefix + cleared);
        if (entry === undefined) break;
        const [start, earned, tier] = entry.split("/").map(Number);
        if (!Number.isSafeInteger(start) || !Number.isInteger(earned) || earned < 0 || earned > 5) break;
        // Older clears have no tier. Keep their original points without assuming a streak.
        const multiplier = Number.isInteger(tier) && tier >= 1 && tier <= maxMultiplier ? tier : 0;
        totalStars += earned;
        if (start === periodStart) {
          seasonPoints += earned * (multiplier || 1);
          lastMultiplier = multiplier;
          nextSeasonClear = cleared + 1;
        }
      }
      if (read(streakBreakKey) === `${periodStart}/${nextSeasonClear}`) lastMultiplier = 0;
      return { cleared, totalStars, seasonPoints, lastMultiplier };
    }

    function saveRace(race) { write(raceKey,JSON.stringify(race)); }

    function loadRace(period, points, tier) {
      let race;
      try { race = JSON.parse(read(raceKey)); } catch { /* old save */ }
      if (race?.start !== period.start || race.bots?.length !== names.length) {
        race = newRace(period,180,legacyRankAt(period,points,tier));
        saveRace(race);
      }
      if (advance(race,Math.min(period.observed,period.endsAt-1),points,tier)) saveRace(race);
      return race;
    }

    function activity(now = clock()) {
      const period = currentPeriod(now);
      if (period.ended) return;
      const {seasonPoints,lastMultiplier} = progress(period.start);
      const race = loadRace(period,seasonPoints,lastMultiplier);
      race.input = period.observed;
      delete race.rest;
      saveRace(race);
    }

    function snapshot(now = clock()) {
      const period = currentPeriod(now);
      const { seasonPoints, lastMultiplier } = progress(period.start);
      return standings(period, loadRace(period,seasonPoints,lastMultiplier), seasonPoints, lastMultiplier);
    }

    function readRun() {
      try { return JSON.parse(read(runKey)) ?? {}; }
      catch { return {}; }
    }

    function prizeStatus(board) {
      const items = board.ended && board.playerPoints > 0 ? prizesFor(board.rank, board.endsAt) : [];
      return { items, claimed: Boolean(items.length && readRun().rankPrize === board.endsAt) };
    }

    function claimPrize(endsAt, initialInventory, now = clock()) {
      const board = snapshot(now);
      if (board.endsAt !== endsAt) return null;
      const { items, claimed } = prizeStatus(board);
      if (!items.length || claimed) return null;
      const run = readRun();
      const inventory = { ...initialInventory, ...run.inventory };
      let championFrame = Boolean(run.championFrame);
      for (const [type, count] of items) {
        if (type === "champion") championFrame = true;
        else inventory[type] += count;
      }
      const updated = { ...run, inventory, championFrame, rankPrize: endsAt };
      // Persist the claim and the granted items together so reopening cannot award them twice.
      write(runKey, JSON.stringify(updated));
      return updated;
    }

    function breakStreak(level, now = clock()) {
      const period = currentPeriod(now);
      const { start, ended } = period;
      if (ended) return;
      const { cleared, seasonPoints, lastMultiplier } = progress(start);
      if (level !== cleared || !lastMultiplier) return;
      const race = loadRace(period,seasonPoints,lastMultiplier);
      race.input = period.observed;
      delete race.rest;
      race.gain = 3;
      for (const bot of race.bots) {
        if (bot.chase) bot.next = period.observed + interval(race,bot);
        bot.pass = false;
        bot.chase = 0;
      }
      saveRace(race);
      write(streakBreakKey, `${start}/${cleared}`);
    }

    function reward(level, stars, now = clock()) {
      const period = currentPeriod(now);
      const { cleared, seasonPoints, lastMultiplier } = progress(period.start);
      const race = loadRace(period,seasonPoints,lastMultiplier);
      const before = standings(period,race,seasonPoints,lastMultiplier);
      const accepted = level === cleared && level < levelCount && Number.isInteger(stars) && stars >= 0 && stars <= 5;
      const awarded = accepted ? stars : 0;
      const multiplier = period.ended ? 0 : before.nextMultiplier;
      const points = awarded * multiplier;
      if (accepted) write(awardPrefix + level, `${period.ended ? 0 : period.start}/${awarded}/${multiplier}`);
      let after = before;
      if (accepted && !period.ended) {
        race.input = period.observed;
        delete race.rest;
        planChase(race,period.observed,seasonPoints+points,points);
        saveRace(race);
        after = standings(period,race,seasonPoints+points,multiplier);
      }
      return { accepted, awarded, points, multiplier, before, after };
    }

    return { activity, timing, startNext, snapshot, reward, progress, breakStreak, prizeStatus, claimPrize };
  }

  const api = { starLimit, maxMultiplier, createStore, prizesFor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CardRanking = api;
})(globalThis);

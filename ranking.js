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

  function rankAt({ start, observed, endsAt, ended }, playerPoints, lastMultiplier) {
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
      return { start, observed, endsAt, ended: observed >= endsAt };
    }

    function timing(now = clock()) {
      return currentPeriod(now, false);
    }

    function startNext(endsAt, now = clock()) {
      const period = currentPeriod(now);
      if (!period.ended || period.endsAt !== endsAt) return;
      const { items, claimed } = prizeStatus(snapshot(now));
      if (items.length && !claimed) return;
      write(timeKey, `${period.observed}/${period.observed}`);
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

    function snapshot(now = clock()) {
      const period = currentPeriod(now);
      const { seasonPoints, lastMultiplier } = progress(period.start);
      return rankAt(period, seasonPoints, lastMultiplier);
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
      const { start, ended } = currentPeriod(now);
      if (ended) return;
      const { cleared, lastMultiplier } = progress(start);
      if (level === cleared && lastMultiplier > 0) write(streakBreakKey, `${start}/${cleared}`);
    }

    function reward(level, stars, now = clock()) {
      const period = currentPeriod(now);
      const { cleared, seasonPoints, lastMultiplier } = progress(period.start);
      const before = rankAt(period, seasonPoints, lastMultiplier);
      const accepted = level === cleared && level < levelCount && Number.isInteger(stars) && stars >= 0 && stars <= 5;
      const awarded = accepted ? stars : 0;
      const multiplier = period.ended ? 0 : before.nextMultiplier;
      const points = awarded * multiplier;
      if (accepted) write(awardPrefix + level, `${period.ended ? 0 : period.start}/${awarded}/${multiplier}`);
      const after = accepted && !period.ended ? rankAt(period, seasonPoints + points, multiplier) : before;
      return { accepted, awarded, points, multiplier, before, after };
    }

    return { timing, startNext, snapshot, reward, progress, breakStreak, prizeStatus, claimPrize };
  }

  const api = { starLimit, maxMultiplier, createStore, prizesFor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CardRanking = api;
})(globalThis);

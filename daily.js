(function (root) {
  "use strict";
  const colors = "abcdefgijmnopqrs";
  const legacyTheme = {
    id: "harbor", name: "海港寻踪", items: ["海盗", "渔民", "鱼类", "海豚", "酒桶", "提桶"],
    variants: Object.fromEntries([..."abcdef"].map(color => [color, [1, 2, 3, 4].map(i => color + i)])),
  };
  const theme = {
    id: "harbor2", name: "海港寻踪",
    items: ["海盗", "渔民", "鱼类", "海豚", "酒桶", "提桶", "螃蟹", "龙虾",
      "帆船", "汽船", "灯塔", "宝箱", "贝壳", "珊瑚", "泳圈", "章鱼"],
    variants: Object.fromEntries([...colors].map(color =>
      [color, Array.from({ length: 6 }, (_, i) => color + (i + 1))])),
  };
  function collection(id, name, labels, shorter) {
    const items = labels.split(" ");
    const variants = Object.fromEntries([...colors].map(c =>
      [c, theme.variants[c].slice(0, shorter.includes(c) ? 5 : 6)]));
    return {id, name, items, variants};
  }
  const collections = [
    theme,
    collection("snowday", "冰雪世界", "圣诞老人 雪人 圣诞树 花环 毛线帽 手套 雪橇 滑雪板 冰刀鞋 雪地靴 雪花 南瓜头 礼盒 圣诞袜 铃铛 热可可", "i"),
    collection("woodland", "森林奇遇", "狼 狐狸 兔子 松鼠 蘑菇 花 树 树叶 猫头鹰 啄木鸟 橡果 松果 熊 刺猬 鹿 蝴蝶", "ps"),
  ];
  function themeFor(day, version, preview = null) {
    if (version === 1) return legacyTheme;
    return version < 4 ? theme : collections[preview ?? day % collections.length];
  }
  function dateKey(date = new Date()) {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  }
  function generate(seed, legacy = false, version = 4) {
    const deckTheme = themeFor(Math.max(0, seeds.indexOf(seed)), version);
    const delayed = seed % 2 === 0;
    function shuffle(cards) {
      for (let i = cards.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = Math.floor(seed / 4294967296 * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      return cards;
    }
    if (!legacy) {
      // Separate lookalikes in waves, with a few early arrivals from the other wave.
      const first = shuffle([..."nopqrs"]);
      const later = first.splice(3);
      for (const pair of ["ab", "cd", "ef", "gi", "jm"]) {
        const [early, late] = shuffle([...pair]);
        first.push(early);
        later.push(late);
      }
      const earlyItems = shuffle([...first.join("").repeat(6)]);
      const lateItems = shuffle([...later.join("").repeat(6)]);
      for (let i = 0; i < 5; i++) {
        [earlyItems[i], lateItems[i]] = [lateItems[i], earlyItems[i]];
      }
      shuffle(first);
      shuffle(later);
      shuffle(earlyItems);
      shuffle(lateItems);
      const piles = Array.from({length: 6}, (_, i) => {
        const pile = [...earlyItems.splice(0, 8), ...lateItems.splice(0, 8)];
        if (i < (delayed ? 2 : 4)) pile.unshift(first.pop() + "6");
        else pile.splice((delayed ? 9 : 6) + i % 2, 0, first.pop() + "6");
        if (i < 2) pile.splice(9 + i, 0, first.pop() + "6");
        pile.splice(10 + i, 0, later.pop() + "6");
        if (i >= 4) pile.splice(18, 0, later.pop() + "6");
        return pile;
      });
      shuffle(piles);
      // Keep the opening and tray waves intact. Trim late copies with their targets.
      for (const color of colors) {
        const capacity = deckTheme.variants[color].length;
        if (capacity === 6) continue;
        const tray = piles.find(p => p.includes(color + "6"));
        tray[tray.indexOf(color + "6")] = color + capacity;
        const deepest = piles.reduce((a,b) => a.lastIndexOf(color) >= b.lastIndexOf(color) ? a : b);
        deepest.splice(deepest.lastIndexOf(color), 1);
      }
      return {
        name: deckTheme.name, rows: 6, slots: 2, budget: 100, difficulty: "Super Hard", colors,
        grid: piles.map(pile => pile.slice(0, 6).join(" ")),
        reserve: piles.map(pile => pile.slice(6).join(" ")),
      };
    }
    const deck = shuffle([..."abcdef".repeat(16)]);
    const columns = shuffle([0, 1, 2, 3, 4, 5]);
    const trays = shuffle(["b16", "d16", "e16", "f16"]);
    const piles = columns.map((col, i) => {
      const pile = deck.splice(0, 16);
      const position = i < 2 ? 0 : [8, 10, 12, 14][i - 2];
      pile.splice(position, 0, i < 2 ? "ac"[i] + "16" : trays[i - 2]);
      return pile;
    });
    return {
      name: theme.name, rows: 6, slots: 2, budget: 100, difficulty: "Super Hard",
      grid: columns.map(i => piles[i].slice(0, 6).join(" ")),
      reserve: columns.map(i => piles[i].slice(6).join(" ")),
    };
  }
  // Rotate tested layouts at local midnight. Each board has a fixed deal on retry.
  const oldSeeds = Array.from({length: 31}, (_, i) => i + 1).filter(n => ![5, 9, 11, 14, 19, 25, 26].includes(n));
  const previousSeeds = [1, 14, 5, 26, 13, 62, 17, 65, 23, 78, 41, 38, 53, 80, 55, 84, 61, 102, 63, 124, 67, 66, 73, 126];
  // 15–17 December 2026 occupy slots 18–20 of the original 24-day cycle.
  const harborSeeds = previousSeeds.slice();
  harborSeeds.splice(18, 3, 71, 174, 220);
  const previews = [71, 604, 632];
  const seeds = previousSeeds.slice();
  seeds[1] = 714;
  seeds[11] = 822;
  seeds[17] = 630;
  seeds.splice(18, previews.length, ...previews);
  function forDay(day, legacy = false, version = 4) {
    const rotation = legacy ? oldSeeds : version === 2 ? previousSeeds : version === 3 ? harborSeeds : seeds;
    return generate(rotation[day % rotation.length], legacy, version);
  }
  // Integer local calendar dates, independent of DST or the 24-hour ranking clock.
  function streakAt(log, day) {
    const current = log?.last === day;
    const count = current || log?.last === day - 1 ? log.count : 0;
    return { current, count, best: log?.best || 0,
      missed: log ? Math.max(0,day-log.last-1) : 0,
      recover: current && !!log.previous, slot: count ? (count-1)%7+1 : 0 };
  }

  function chest(day) {
    if (day % 7 === 4) return { undo: 1, magnet: 1 };
    if (day > 0 && day % 7 === 0) return { undo: 2, magnet: 2 };
    return null;
  }

  // Return a new run so the stamp and the inventory credit share a single write.
  function stamp(run, day, initial, repair = false) {
    const old = run.attendance;
    if (repair ? !(old?.last === day && old.previous) : old?.last >= day) return run;
    const delta = day - old?.last;
    const before = repair ? old.previous : delta === 1 ? old.count : 0;
    const count = before + (repair ? 2 : 1);
    const previous = !repair && delta === 2 && old.count >= 2 ? old.count : 0;
    const days = {...old?.days, [day]: 1};
    if (repair) days[day-1] = 2;
    const gift = chest(count) || (repair && chest(count-1));
    const attendance = {last:day, count, best:Math.max(count,old?.best||0), days, previous,
      interrupted: !repair && delta>1 ? old.count : 0, gift: gift || null};
    const next = {...run, attendance};
    if (gift) {
      const inventory = {...initial,...run.inventory};
      for (const key of Object.keys(gift)) inventory[key]+=gift[key];
      next.inventory = inventory;
    }
    return next;
  }

  const api = { streakAt, chest, stamp, collections, themeFor, theme, legacyTheme, colors, dateKey, generate, forDay, seeds, previews };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CardDaily = api;
})(globalThis);

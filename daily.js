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
  function dateKey(date = new Date()) {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  }
  function generate(seed, legacy = false) {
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
      return {
        name: theme.name, rows: 6, slots: 2, budget: 100, difficulty: "Super Hard", colors,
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
  const previews = [71, 174, 220];
  const seeds = previousSeeds.slice();
  seeds.splice(18, previews.length, ...previews);
  function forDay(day, legacy = false, version = 3) {
    const rotation = legacy ? oldSeeds : version === 2 ? previousSeeds : seeds;
    return generate(rotation[day % rotation.length], legacy);
  }
  const api = { theme, legacyTheme, colors, dateKey, generate, forDay, seeds, previews };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CardDaily = api;
})(globalThis);

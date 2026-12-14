(function (root) {
  "use strict";
  const colors = "abcdef";
  const theme = {
    id: "harbor", name: "海港寻踪", items: ["海盗", "渔民", "鱼类", "海豚", "酒桶", "提桶"],
    variants: Object.fromEntries([...colors].map(color => [color, [1, 2, 3, 4].map(i => color + i)])),
  };
  function dateKey(date = new Date()) {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  }
  function generate(seed) {
    function shuffle(cards) {
      for (let i = cards.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = Math.floor(seed / 4294967296 * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
      }
      return cards;
    }
    const deck = shuffle([...colors.repeat(16)]);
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
  const seeds = Array.from({length: 31}, (_, i) => i + 1).filter(n => ![5, 9, 11, 14, 19, 25, 26].includes(n));
  const forDay = day => generate(seeds[day % seeds.length]);
  const api = { theme, dateKey, generate, forDay, seeds };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CardDaily = api;
})(globalThis);

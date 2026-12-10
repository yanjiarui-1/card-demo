(function (root) {
  "use strict";

  const board = (col, row) => ({ zone: "board", col, row });
  const hold = (slot) => ({ zone: "hold", slot });
  const same = (a, b) => a && b && a.zone === b.zone &&
    (a.zone === "hold" ? a.slot === b.slot : a.col === b.col && a.row === b.row);

  const cardsIn = (state) => [...state.grid, ...state.queues, state.held].flat().filter(Boolean);

  function countSupply(cards) {
    const byColor = new Map();
    let wilds = 0;
    for (const card of cards) {
      if (card.wild) wilds++;
      if (!card.color) continue;
      const balance = card.cap ? -(card.cap - card.count) : 1;
      byColor.set(card.color, (byColor.get(card.color) ?? 0) + balance);
    }
    return { balance: [...byColor.values()], wilds };
  }

  function prepare(level) {
    const make = (code, id) => {
      if (code === ".") return null;
      if (code === "w") return { id, wild: true };
      const rock = /^r([1-6])$/.exec(code);
      if (rock) return { id, rockGroup: Number(rock[1]) };
      const faceDown = code.startsWith("?");
      const match = /^([a-f])([1-9])?(?:([klh])([1-6])([1-6])?)?$/.exec(faceDown ? code.slice(1) : code);
      if (!match || (match[5] && (match[3] !== "l" || match[4] === match[5]))) throw new Error(`Invalid card: ${code}`);
      if (match[2] && (match[3] === "k" || match[3] === "h")) {
        throw new Error(`A tray cannot be a tool: ${code}`);
      }
      const card = match[2]
        ? { id, color: match[1], count: 0, cap: Number(match[2]) }
        : { id, color: match[1] };
      if (faceDown) {
        if (card.cap) throw new Error(`A mystery card must be an ordinary card: ${code}`);
        card.faceDown = true;
      }
      if (match[3]) {
        const groupField = { k: "keyGroup", l: "lockGroup", h: "hammerGroup" }[match[3]];
        card[groupField] = Number(match[4]);
      }
      if (match[5]) card.lockGroup2 = Number(match[5]);
      return card;
    };
    const makeCols = (cols, zone) => cols.map((col, c) =>
      col.split(" ").filter(Boolean).map((piece, r) => make(piece, `${zone}:${c}:${r}`)));
    const state = {
      rows: level.rows,
      grid: makeCols(level.grid, "b"),
      queues: makeCols(level.reserve, "q"),
      held: Array(level.slots).fill(null),
      steps: level.budget,
      collected: 0,
      goal: 0,
    };
    if (level.openingTrays) state.openingTrays = level.openingTrays;
    if (level.closeFinish) state.closeFinish = level.requiresHolding ? "waiting" : "ready";
    if (level.ice) {
      if (level.ice.length !== state.grid.length || level.ice.some((layers, col) =>
        !Number.isInteger(layers) || layers < 0 || layers > 3 ||
        (layers > 0 && !state.grid[col][state.rows - 1]))) {
        throw new Error(`Invalid top-row ice: ${level.name}`);
      }
      state.ice = [...level.ice];
    }
    const keys = new Set();
    const locks = new Set();
    const hammers = new Set();
    const rocks = new Set();
    const cards = cardsIn(state);
    for (const card of cards) {
      if (card.rockGroup) {
        if (rocks.has(card.rockGroup)) throw new Error(`Duplicate rock number: ${level.name}`);
        rocks.add(card.rockGroup);
        continue;
      }
      if (card.cap) state.goal++;
      if (card.keyGroup) keys.add(card.keyGroup);
      for (const group of lockGroups(card)) locks.add(group);
      if (card.hammerGroup) {
        if (hammers.has(card.hammerGroup)) throw new Error(`Duplicate hammer number: ${level.name}`);
        hammers.add(card.hammerGroup);
      }
    }
    if (keys.size !== locks.size || [...locks].some((group) => !keys.has(group))) {
      throw new Error(`Unmatched lock or key: ${level.name}`);
    }
    if (locks.size) state.openedLocks = 0;
    if (hammers.size !== rocks.size) {
      throw new Error(`Unequal numbers of rocks and hammers: ${level.name}`);
    }
    const { balance, wilds } = countSupply(cards);
    if (!state.goal || balance.some((amount) => amount > 0) ||
        balance.reduce((total, amount) => total + amount, 0) !== -wilds ||
        !Number.isInteger(state.rows) || state.rows < 1 ||
        state.grid.length !== state.queues.length || !state.queues.every((col) => col.every(Boolean)) ||
        state.grid.some((col) => col.length > state.rows)) {
      throw new Error(`Invalid level supply or board: ${level.name}`);
    }
    settle(state);
    return state;
  }

  function settle(state) {
    const added = [];
    state.grid.forEach((col, c) => {
      if (state.ice?.[c]) {
        const top = state.rows - 1;
        const fixed = col[top];
        const below = col.slice(0, top).filter(Boolean);
        state.grid[c] = below.concat(Array(top - below.length).fill(null), fixed);
        return;
      }
      const compact = col.filter(Boolean);
      const needed = state.rows - compact.length;
      const refill = state.queues[c].splice(0, needed);
      added.push(...refill.map((card) => card.id));
      state.grid[c] = compact.concat(refill);
    });
    return added;
  }

  function isHoldLocked(state, slot) {
    return Boolean(state.lockedHolding & (1 << slot));
  }

  function valid(state, at) {
    return at && (at.zone === "hold"
      ? Number.isInteger(at.slot) && at.slot >= 0 && at.slot < state.held.length && !isHoldLocked(state, at.slot)
      : at.zone === "board" && Number.isInteger(at.col) && Number.isInteger(at.row) &&
        at.col >= 0 && at.col < state.grid.length && at.row >= 0 && at.row < state.rows);
  }

  function get(state, at) {
    if (!valid(state, at)) return null;
    return (at.zone === "hold" ? state.held[at.slot] : state.grid[at.col][at.row]) || null;
  }

  function iceAt(state, at) {
    return at?.zone === "board" && at.row === state.rows - 1 ? (state.ice?.[at.col] || 0) : 0;
  }

  const lockBit = (group) => 1 << (group - 1);

  function lockGroups(card) {
    if (!card?.lockGroup) return [];
    return card.lockGroup2 ? [card.lockGroup, card.lockGroup2] : [card.lockGroup];
  }

  function locksRemaining(state, card) {
    return lockGroups(card).filter((group) => !(state.openedLocks & lockBit(group)));
  }

  function isLocked(state, card) {
    return Boolean(card?.lockGroup && (!(state.openedLocks & lockBit(card.lockGroup)) ||
      (card.lockGroup2 && !(state.openedLocks & lockBit(card.lockGroup2)))));
  }

  function placement(state, from, to) {
    const moving = get(state, from);
    if (!moving || moving.cap || moving.rockGroup || moving.faceDown || !valid(state, to) || same(from, to) ||
        iceAt(state, from) || iceAt(state, to) || isLocked(state, moving)) return null;
    const target = get(state, to);
    if (target) {
      if (target.rockGroup && moving.hammerGroup) return { kind: "strike", cost: 1 };
      if (moving.hammerGroup || !target.cap || target.count >= target.cap || isLocked(state, target)) return null;
      return moving.wild || target.color === moving.color ? { kind: "merge", cost: 1 } : { kind: "wrongTray" };
    }
    if (from.zone === "board" && to.zone === "board" && from.col === to.col) {
      const column = state.grid[from.col];
      const end = state.ice?.[from.col] ? state.rows - 1 : column.length;
      if (!column.slice(from.row + 1, end).some(Boolean)) return null;
    }
    const holding = to.zone === "hold";
    return { kind: holding ? "hold" : "relocate", cost: holding && from.zone === "hold" ? 0 : 1 };
  }

  function check(state, from, to) {
    const action = placement(state, from, to);
    return action?.kind === "wrongTray" ? null : action;
  }

  function locations(state, uniqueVacancies) {
    const places = [];
    state.grid.forEach((col, c) => {
      if (uniqueVacancies && state.ice?.[c]) {
        const vacancy = col.indexOf(null);
        col.forEach((card, row) => {
          if (card || row === vacancy) places.push(board(c, row));
        });
        return;
      }
      const count = uniqueVacancies ? Math.min(col.length + 1, state.rows) : state.rows;
      for (let r = 0; r < count; r++) places.push(board(c, r));
    });
    state.held.forEach((_, i) => places.push(hold(i)));
    return places;
  }

  function options(state, from, uniqueVacancies = false) {
    return locations(state, uniqueVacancies).filter((to) => check(state, from, to));
  }

  function actions(state) {
    const result = [];
    const places = locations(state, true);
    for (const from of places) {
      const card = get(state, from);
      if (!card || card.cap || card.rockGroup || card.faceDown) continue;
      for (const to of places) {
        const action = check(state, from, to);
        if (action?.cost) result.push({ from, to });
      }
    }
    return result;
  }

  function status(state) {
    if (state.collected === state.goal) return "won";
    if (state.wildShortage) return "shortage";
    if (state.steps === 0) return "budget";
    for (const from of locations(state, true)) {
      if (options(state, from, true).some((to) => check(state, from, to).cost)) return "active";
    }
    return "deadlock";
  }

  function revealNeighbors(state, removed, revealed) {
    if (removed.zone !== "board") return;
    const { col, row } = removed;
    for (const [c, r] of [[col - 1, row], [col + 1, row], [col, row - 1], [col, row + 1]]) {
      const card = get(state, board(c, r));
      if (card?.faceDown) {
        state.grid[c][r] = { ...card, faceDown: false };
        revealed.push(card.id);
      }
    }
  }

  function prepareOpeningTray(state, from, piece) {
    const visible = [...state.grid, state.held].flat().filter((card) => card?.color && !card.cap &&
      !card.faceDown && !card.hammerGroup && !isLocked(state, card));
    const supply = new Map();
    for (const card of visible) supply.set(card.color, (supply.get(card.color) ?? 0) + 1);
    let selected;
    state.queues.forEach((queue, col) => queue.forEach((card, index) => {
      if (!card.cap || isLocked(state, card)) return;
      const available = supply.get(card.color) ?? 0;
      if (!available) return;
      const score = Number(card.color === piece.color) * 4 + Math.min(1, available / card.cap) +
        Number(col === from.col) * .05;
      if (!selected || score > selected.score) selected = { col, index, score };
    }));
    if (!selected) return false;

    // Move an existing tray forward without changing the number of any kind of card.
    const destination = state.queues[from.col];
    const source = state.queues[selected.col];
    const [tray] = source.splice(selected.index, 1);
    if (source !== destination && destination.length) source.splice(selected.index, 0, destination.shift());
    destination.unshift(tray);
    state.openingTrays--;
    return true;
  }

  function remainingRequiredMoves(state) {
    let moves = 0;
    for (const card of cardsIn(state)) {
      if (card.cap) moves += card.cap - card.count;
      if (card.rockGroup) moves++;
    }
    return moves;
  }

  function finishSearch(takeNode) {
    const cardKey = (card) => card ? [
      card.color, card.cap ? card.cap - card.count : 0, card.wild, card.faceDown,
      card.rockGroup, card.hammerGroup, card.keyGroup, card.lockGroup, card.lockGroup2,
    ].join(":") : ".";
    const ordinaryMove = (kind) => kind === "merge" || kind === "strike";
    return (initial) => {
      const required = remainingRequiredMoves(initial);
      for (let budget = required; budget <= initial.steps; budget++) {
        const visited = new Map();
        const visit = (state, slack) => {
          if (state.collected === state.goal) return true;
          if (!state.steps || state.wildShortage) return false;
          const key = JSON.stringify([
            state.grid.map((col) => col.map(cardKey)), state.queues.map((col) => col.map(cardKey)),
            state.held.map(cardKey), state.ice, state.openedLocks, state.openingTrays,
          ]);
          if ((visited.get(key) ?? -1) >= state.steps) return false;
          if (!takeNode()) return undefined;
          visited.set(key, state.steps);

          const choices = actions(state).map(({ from, to }) =>
            ({ from, to, required: ordinaryMove(check(state, from, to).kind) }));
          choices.sort((a, b) => Number(b.required) - Number(a.required));
          for (const { from, to, required } of choices) {
            if (!required && !slack) continue;
            const move = applyMove(state, from, to, false, false);
            const found = visit(move.next, slack - Number(!required));
            if (found !== false) return found;
          }
          return false;
        };
        const found = visit({ ...initial, steps: budget }, budget - required);
        if (found === undefined) return undefined;
        if (found) return budget;
      }
      return Infinity;
    };
  }

  function prepareCloseFinish(state) {
    if (!state.steps || state.steps > 17 || state.wildShortage) return false;
    const spareAtBest = state.steps - remainingRequiredMoves(state);
    if (spareAtBest < 0 || spareAtBest > 3) return false;

    // Only swap ordinary queued items or trays. Leave keys, locks, stones, ice and mysteries in place.
    const movable = (card) => card?.color && !card.keyGroup && !card.lockGroup && !card.hammerGroup && !card.faceDown;
    const reserve = state.queues.flatMap((queue, col) => state.ice?.[col] ? [] :
      queue.flatMap((card, index) => movable(card) ? [{ card, col, index }] : []));
    const incoming = ({ col, index }) => index < state.rows - state.grid[col].filter(Boolean).length;
    const swaps = [];
    reserve.forEach((target, i) => {
      if (!incoming(target)) return;
      reserve.forEach((other, j) => {
        if ((j > i || !incoming(other)) &&
            (target.card.color !== other.card.color || target.card.cap !== other.card.cap)) {
          swaps.push([target, other]);
        }
      });
    });
    if (!swaps.length) return false;

    const preview = (queues) => {
      const sample = { ...state, grid: state.grid.map((col) => [...col]), queues: queues.map((queue) => [...queue]) };
      settle(sample);
      return sample;
    };
    let nodes = 700;
    const shortest = finishSearch(() => nodes-- > 0);
    const base = shortest(preview(state.queues));
    if (base === undefined || state.steps - base === 0 || state.steps - base === 1) return false;

    // With spare moves, aim for one left. If FIFO is stuck, take any proven recovery.
    let best;
    for (const [a, b] of swaps.slice(0, 8)) {
      const queues = state.queues.map((queue) => [...queue]);
      queues[a.col][a.index] = b.card;
      queues[b.col][b.index] = a.card;
      const length = shortest(preview(queues));
      if (length === undefined) break;
      if (!Number.isFinite(length)) continue;
      const spare = state.steps - length;
      if (base !== Infinity && spare > 1) continue;
      if (!best || Math.abs(spare - 1) < Math.abs(best.spare - 1)) best = { queues, spare };
      if (spare === 1) break;
    }
    if (!best) return false;
    state.queues = best.queues;
    return true;
  }

  function hasSortingMove(state) {
    const places = locations(state, true).filter((at) => get(state, at));
    return places.some((from) => places.some((to) => {
      const kind = check(state, from, to)?.kind;
      return kind === "strike" || (kind === "merge" &&
        (!get(state, from).wild || !applyMove(state, from, to, false, false).next.wildShortage));
    }));
  }

  function rescueRefill(state, col, piece) {
    if (state.ice?.[col] || state.held.filter(Boolean).length < 2 || state.steps < remainingRequiredMoves(state)) return false;
    const preview = (queues) => {
      const sample = { ...state, grid: state.grid.map((lane) => [...lane]), queues };
      settle(sample);
      return sample;
    };
    const copyQueues = () => state.queues.map((queue) => [...queue]);
    if (hasSortingMove(preview(copyQueues()))) return false;

    // The original cards remain in circulation. Frozen queues and mechanic cards keep their order.
    const movable = (card) => card.color && !card.keyGroup && !card.lockGroup && !card.hammerGroup && !card.faceDown;
    const front = state.queues[col][0];
    const candidates = state.queues.flatMap((queue, source) => state.ice?.[source] ? [] :
      queue.flatMap((card, slot) => movable(card) && (source !== col || slot !== 0) ?
        [{ card, source, slot }] : []));
    candidates.sort((a, b) => Number(Boolean(b.card.cap)) - Number(Boolean(a.card.cap)) ||
      Number(b.card.color === piece.color) - Number(a.card.color === piece.color) ||
      Number(b.source === col) - Number(a.source === col));
    let nodes = 1800;
    const shortest = finishSearch(() => nodes-- > 0);
    const keepsSolution = (queues) => {
      const settled = preview(queues.map((queue) => [...queue]));
      if (!hasSortingMove(settled) || !Number.isFinite(shortest(settled))) return false;
      state.queues = queues;
      return true;
    };
    for (const { source, slot } of candidates) {
      const queues = copyQueues();
      const [card] = queues[source].splice(slot, 1);
      if (front && movable(front) && source !== col) queues[source].splice(slot, 0, queues[col].shift());
      queues[col].unshift(card);
      if (keepsSolution(queues)) return true;
      if (nodes < 1) break;
    }
    // On plain boards with no trays in play, a single swap may leave the other trays
    // buried in full columns. Try routing those trays through the column that just opened.
    const queued = state.queues.flat();
    if (state.ice?.some(Boolean) || queued.some((card) => !movable(card)) ||
        state.grid.some((column) => column.some((card) => card?.cap))) return false;
    const trays = queued.filter((card) => card.cap);
    if (!trays.length) return false;
    const supply = new Map();
    for (const card of [...state.grid.flat(), ...state.held].filter(Boolean)) {
      supply.set(card.color, (supply.get(card.color) ?? 0) + 1);
    }
    const bySupply = [...trays].sort((a, b) => (supply.get(b.color) ?? 0) / b.cap - (supply.get(a.color) ?? 0) / a.cap);
    nodes = 6500;
    for (const { card: first } of candidates.filter(({ card }) => card.cap)) {
      const rest = bySupply.filter((tray) => tray !== first);
      const sets = [[first], [first, ...rest], [first, ...[...rest].reverse()]];
      for (const set of sets) {
        const queues = state.queues.map((queue) => queue.filter((card) => !set.includes(card)));
        queues[col].unshift(...set);
        if (keepsSolution(queues)) return true;
      }
      const items = queued.filter((card) => !card.cap).sort((a, b) =>
        Number(b.color === first.color) - Number(a.color === first.color));
      for (let offset = 0; offset < state.queues.length && nodes > 0; offset++) {
        const queues = state.queues.map(() => []);
        queues[col].push(first, ...rest);
        items.forEach((card, i) => queues[(i + offset) % queues.length].push(card));
        if (keepsSolution(queues)) return true;
      }
      if (nodes < 1) break;
    }
    return false;
  }

  function apply(state, from, to, free = false, adaptive = true) {
    return applyMove(state, from, to, free, adaptive && !free);
  }

  function applyMove(state, from, to, free, adaptive) {
    const legal = check(state, from, to);
    const action = legal && free ? { ...legal, cost: 0 } : legal;
    if (!action || state.steps < action.cost || state.collected === state.goal || state.wildShortage) return null;
    const next = {
      ...state,
      grid: state.grid.map((col) => [...col]),
      queues: state.queues.map((col) => [...col]),
      held: [...state.held],
      steps: state.steps - action.cost,
    };
    const set = (at, value) => {
      if (at.zone === "hold") next.held[at.slot] = value;
      else next.grid[at.col][at.row] = value;
    };
    const piece = get(state, from);
    const target = get(state, to);
    let completed = false;
    let unlocked = 0;
    let broken = null;
    const thawed = [];
    const revealed = [];
    if (action.kind !== "strike") set(from, null);
    if (action.kind === "strike") {
      const { hammerGroup, ...ordinaryCard } = piece;
      set(from, ordinaryCard);
      set(to, null);
      broken = { ...to, group: target.rockGroup };
    } else if (action.kind === "merge") {
      if (piece.keyGroup && !(state.openedLocks & lockBit(piece.keyGroup))) {
        unlocked = piece.keyGroup;
        next.openedLocks = state.openedLocks | lockBit(unlocked);
      }
      completed = target.count + 1 === target.cap;
      if (completed) {
        next.collected++;
        if (state.ice) {
          next.ice = state.ice.map((layers, col) => {
            if (layers === 1) thawed.push(col);
            return Math.max(0, layers - 1);
          });
        }
      }
      set(to, completed ? null : { ...target, count: target.count + 1 });
      // Use the cells vacated by sorting, before gravity and refill change adjacency.
      revealNeighbors(next, from, revealed);
      if (completed) revealNeighbors(next, to, revealed);
      if (piece.wild) {
        // Include hidden and queued cards so a shortage is independent of the visible layout.
        const { balance, wilds } = countSupply(cardsIn(next));
        next.wildShortage = balance.reduce((total, value) => total + Math.max(0, -value), 0) > wilds;
      }
    } else if (to.zone === "board" && !state.ice?.[to.col]) {
      next.grid[to.col].push(piece);
    } else {
      set(to, piece);
    }
    const parked = action.kind === "hold" && from.zone === "board";
    if (parked && next.closeFinish === "waiting") next.closeFinish = "ready";
    const openingTray = next.openingTrays > 0 && parked &&
      !next.ice?.[from.col] && prepareOpeningTray(next, from, piece);
    const closeRefill = adaptive && next.closeFinish === "ready" && action.cost > 0 && !openingTray &&
      prepareCloseFinish(next);
    const assistedRefill = adaptive && parked && !openingTray && !closeRefill && rescueRefill(next, from.col, piece);
    const refill = settle(next);
    return { next, action, completed, refill, piece, target, thawed, unlocked, broken, revealed, openingTray, closeRefill, assistedRefill };
  }

  function magnet(state, to) {
    const tray = get(state, to);
    if (!tray?.cap || iceAt(state, to) || isLocked(state, tray)) return null;
    const merges = [];
    let next = state;
    let target = to;
    while (target) {
      const places = locations(next, false);
      const from = places.find((at) => get(next, at)?.color === tray.color && check(next, at, target)?.kind === "merge");
      if (!from) break;
      const detail = apply(next, from, target, true);
      if (!detail) break;
      next = detail.next;
      merges.push(detail);
      if (detail.completed) break;
      // Refilling a column can move the original tray down a row.
      target = places.find((at) => get(next, at)?.id === tray.id);
    }
    return merges.length ? { next, merges } : null;
  }

  function oneMoveShort(state) {
    if (status(state) !== "budget") return false;
    const probe = { ...state, steps: 1 };
    return actions(probe).some(({ from, to }) => {
      const move = apply(probe, from, to);
      return move && status(move.next) === "won";
    });
  }

  function revive(state, checkpoints, carrotsDepleted = false) {
    const failure = status(state);
    if (!carrotsDepleted && (failure === "active" || failure === "won")) return null;
    const candidates = failure === "budget" || failure === "active" ? [state, ...checkpoints] : checkpoints;
    for (const candidate of candidates) {
      const next = { ...candidate, steps: candidate.steps + 5, lockedHolding: state.lockedHolding };
      if (status(next) === "active") return { next, rewound: candidate !== state };
    }
    return null;
  }

  function isClutchMerge(state, move, source, target) {
    if (move.action.kind !== "merge" || move.next.wildShortage || state.steps < 2 || state.steps > 9 ||
        move.next.collected === state.goal || (!move.piece.wild && state.steps - remainingRequiredMoves(state) > 1) ||
        (state.closeFinish && state.queues.some((queue) => queue.length))) return false;

    // Compare rival placements of the selected card first. For a card with one tray, compare alternate sorting targets.
    const otherTargets = options(state, source, true)
      .filter((to) => !same(to, target) && check(state, source, to).kind === "merge")
      .map((to) => ({ from: source, to }));
    const alternatives = otherTargets.length ? otherTargets : actions(state).filter(({ from, to }) =>
      !same(to, target) && ["merge", "strike"].includes(check(state, from, to).kind));
    if (!alternatives.length) return false;
    let nodes = 350;
    const shortest = finishSearch(() => nodes-- > 0);
    if (!Number.isFinite(shortest(move.next))) return false;
    return alternatives.every(({ from, to }) => shortest(apply(state, from, to).next) === Infinity);
  }

  const api = { prepare, board, hold, same, get, iceAt, isLocked, lockGroups, locksRemaining, isHoldLocked, placement, check, options,
    actions, status, apply, magnet, oneMoveShort, revive, isClutchMerge };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CardRules = api;
})(globalThis);

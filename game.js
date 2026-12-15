(() => {
  "use strict";

  const R = window.CardRules;
  const levels = window.CardLevels;
  const themes = window.CardThemes;
  const rankStore = window.CardRanking.createStore(() => localStorage, levels.length);
  const daily = window.CardDaily;
  const dailyKey = "card-demo:daily:harbor:v1";
  const dailyIndex = levels.length;
  let dailyDay, homeDay, dailyVersion, preview = null;
  const isDaily = () => stage === dailyIndex;
  const themeAt = index => index === dailyIndex ? daily.themeFor(dailyDay, dailyVersion, preview) : themes[index];
  const localizedTheme = index => window.CardText.themeFor(language, themeAt(index));
  function currentLevel() {
    if (!isDaily()) return levels[stage];
    if (preview !== null) return daily.generate(daily.previews[preview]);
    return daily.forDay(dailyDay, dailyVersion === 1, dailyVersion);
  }
  const categoryName = (color) => localizedTheme(stage).items[(isDaily() ? daily.colors : "abcdef").indexOf(color)];
  const byId = (id) => document.getElementById(id);
  const playfield = byId("playfield");
  const reserveRow = byId("reserve");
  const board = byId("board");
  const holding = byId("holding");
  const dragGuide = byId("drag-guide");
  const dragGuideShade = byId("drag-guide-shade");
  const guideCutouts = [...dragGuideShade.querySelectorAll(".guide-cutout")];
  const feedback = byId("feedback");
  const feedbackText = byId("feedback-text");
  const result = byId("result");
  const mechanicIntro = byId("mechanic-intro");
  const ranking = byId("ranking");
  const rankVisible = () => !ranking.hidden;
  const rankGiftPreview = byId("rank-gift-preview");
  const rankRules = byId("rank-rules");
  const home = byId("home");
  const play = byId("play");
  const picker = byId("level-picker");
  const settings = byId("settings");
  const profile = byId("profile");
  const adDialog = byId("reward-ad");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const mascot = byId("mascot");
  const sine = "cubic-bezier(.37,0,.63,1)";
  const circOut = "cubic-bezier(0,.55,.45,1)";
  const effectsEnabled = () => !motion.matches && typeof Element.prototype.animate === "function";
  const snowflake = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M3.5 10.5l4-.9-1-4M20.5 13.5l-4 .9 1 4M6.5 18.5l1-4-4-.9M17.5 5.5l-1 4 4 .9"/></svg>';
  const lockIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg>';
  const keyIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="4"/><path d="m11 11 9 9m-5-5 3-3m0 6 3-3"/></svg>';
  const wildGlyph = '<path d="M24 4 29 18 43 24 29 30 24 44 19 30 5 24 19 18Z" fill="currentColor"/><path d="M24 15v18m-9-9h18" stroke="#e9fff4" stroke-width="2" stroke-linecap="round"/><circle cx="9" cy="10" r="2" fill="currentColor"/><circle cx="38" cy="38" r="2" fill="currentColor"/>';
  const carrot = byId("carrot-art").innerHTML.trim();
  const profileNameInput = byId("profile-name-input");
  const avatarAtlas = byId("avatar-atlas").content.firstElementChild.getAttribute("src");
  document.documentElement.style.setProperty("--avatar-atlas", `url("${avatarAtlas}")`);
  const storageKey = "card-demo:v3:preferences";
  const resetKey = "card-demo:reset";
  const runKey = "card-demo:campaign:v1:run";
  const mechanicKey = "card-demo:campaign:v1:mechanics";
  const dragGuideKey = "card-demo:campaign:v1:drag-guides";
  const savedDragGuides = readSaved(dragGuideKey);
  const seenDragGuides = new Set(Array.isArray(savedDragGuides) ? savedDragGuides : []);
  const dragLessons = new Map([
    [0, { kind: "merge", from: R.board(0, 1), to: R.board(1, 1), text: "按住图片，拖到同类托盘" }],
    [3, { kind: "hold", from: R.board(0, 0), to: R.hold(0), text: "按住图片，拖到空的暂存位" }],
  ]);
  const layoutRevision = 2;
  const initialInventory = { undo: 3, magnet: 2 };
  const testingInventory = { ...initialInventory };
  const toolNames = { undo: "撤回", magnet: "吸铁石" };
  const mechanics = {
    ice: ["冰冻列", "冰会封住列顶和候补。每收齐一个托盘，所有冰冻列各融一层。融完后，这一列恢复补牌。"],
    lock: ["锁与钥匙", "把钥匙牌放进同类托盘，就能解开相同编号的锁。双锁要两把钥匙。"],
    gift: ["锤子与礼盒", "把锤子拖到礼盒上。锤子用一次就消失，盒里的物品会留在原位，再把它放进同类托盘。"],
    mystery: ["问号牌", "从问号牌的上、下、左、右归类移走一张牌，或收齐紧邻的托盘，就能翻开问号。"],
    frostKeys: ["冰钥双门", "两把钥匙分别冻在一层冰和两层冰里。先收齐一类取出第一把，归类开锁，再找第二把。"],
    hammerKey: ["锤后藏钥", "用带钥匙记号的锤子打开礼盒。这把锤子让出格子，同列的钥匙牌就能落下。"],
    twinReveal: ["双钥翻窗", "两张问号夹着一张可以归类的牌。移走中间的牌，同时翻出两把钥匙。"],
    confluence: ["五艺合流", "冰、锁、礼盒、问号和万能牌同场。先从能归类的邻牌和能打开的礼盒入手。"],
    wild: ["万能牌", "万能牌可以填入任意托盘一格。先看看哪类物品不够，把万能牌留给它。"],
  };
  const savedMechanics = readSaved(mechanicKey);
  const seenMechanics = new Set(Array.isArray(savedMechanics) ? savedMechanics : []);
  const undoLimit = 3;
  const avatarChoices = [
    { name: "团团兔" },
    { name: "莓果马克杯", theme: 1, art: "a-1" },
    { name: "草莓", theme: 2, art: "d-1" },
    { name: "小仙人掌", theme: 16, art: "a" },
    { name: "橘猫", tile: 0 },
    { name: "小熊猫", tile: 1 },
    { name: "柯基", tile: 2 },
    { name: "小绵羊", tile: 3 },
    { name: "小刺猬", tile: 4 },
    { name: "小黄鸭", tile: 5 },
  ];
  const animalAvatars = [0, 4, 5, 6, 7, 8, 9];
  const avatarOrder = [...animalAvatars, 1, 2, 3];
  const frameChoices = new Map([
    ["lilac", "丁香"], ["mint", "薄荷"], ["peach", "蜜桃"],
    ["sky", "晴空"], ["honey", "蜂蜜"], ["berry", "莓果"],
  ]);
  // Only permanent campaign clears count. Replays and daily practice never award frames.
  const specialFrames = new Map([
    ["sprout",   ["春芽", 5, "#a5e894", "#36866c"]],
    ["bloom",    ["桃花", 10, "#ffadc9", "#ba5081"]],
    ["bunny",    ["绒耳", 20, "#edb6f3", "#9858ae"]],
    ["tide",     ["海星", 30, "#7af5ef", "#3973c9"]],
    ["moon",     ["月夜", 45, "#b9aeff", "#5545b3"]],
    ["frost",    ["冰羽", 60, "#aefaff", "#468ddd"]],
    ["rose",     ["蔷薇", 80, "#ffaaa9", "#bd3257"]],
    ["aurora",   ["极光", 100, "#79ffe9", "#8e46dc"]],
    ["champion", ["冠军头像框", null, "#ffe683", "#c87524"]],
  ]);
  for (const [id,[name]] of specialFrames) frameChoices.set(id,name);

  function frameAvailable(id, cleared, champion) {
    if (id === "champion") return !!champion;
    return frameChoices.has(id) && cleared >= (specialFrames.get(id)?.[1] ?? 0);
  }

  // A separate SVG per design keeps gradients local and scales down to the leaderboard.
  const frameImages = new Map();
  function frameImage(id) {
    if (frameImages.has(id)) return frameImages.get(id);
    const [,level,light,dark] = specialFrames.get(id);
    const pair = part => part + '<g transform="translate(120 0) scale(-1 1)">' + part + '</g>';
    const put = (part,x,y,size=1) => `<g transform="translate(${x} ${y}) scale(${size})">${part}</g>`;
    const ring = (width,color) => `<rect x="14" y="14" width="92" height="92" rx="24" fill="none" stroke="${color}" stroke-width="${width}"/>`;
    const gold = 'url(#gold)', silk = 'url(#silk)';
    const leaf = '<path d="M25 102Q4 102 3 80Q21 81 25 102M24 102Q9 91 14 69Q30 80 24 102" fill="url(#silk)"/><path d="M12 91L24 102L20 82" fill="none" stroke="#fff9"/>';
    const wing = '<path d="M20 101Q-2 81 2 65Q18 69 25 93M23 102Q2 98 1 82Q16 83 26 97M25 103Q12 109 5 97L23 96" fill="url(#silk)" stroke="#fff9dd" stroke-width="2"/>';
    const ear = '<g transform="rotate(-29 23 17)"><ellipse cx="23" cy="17" rx="10" ry="17" fill="url(#silk)"/><ellipse cx="23" cy="16" rx="5" ry="11" fill="#ffdde6" stroke="none"/></g>';
    const star = '<path d="M0-12L4-4L12-3L6 3L7 11L0 7L-7 11L-6 3L-12-3L-4-4Z" fill="url(#gold)" stroke="#bc7634" stroke-linejoin="round"/>';
    const gem = '<path d="M-11-2L-5-10H5L11-2L0 11Z" fill="url(#silk)" stroke="#ffdb76" stroke-width="3"/><path d="M-8-2L-4-8H3L0-2Z" fill="white" stroke="none"/>';
    const flower = '<g fill="#fff6df">'+[0,72,144,216,288].map(a=>`<ellipse cy="-6" rx="5" ry="6" transform="rotate(${a})"/>`).join("")+'</g><circle r="5" fill="url(#gold)"/>';
    const crown = '<path d="M43 5L53 11L60 1L67 11L77 5L73 21Q60 18 47 21Z" fill="url(#gold)" stroke="#be7629" stroke-width="2"/>'+put(gem,60,12,.56);
    const bow = pair('<path d="M59 106Q32 82 33 109Q33 124 59 110Z" fill="url(#silk)"/><path d="M40 104L54 108L40 111" fill="#fff8" stroke="none"/>')+put(gem,60,107);
    const moon = '<path d="M61 1A12 12 0 1 0 73 15Q56 18 61 1Z" fill="url(#gold)" stroke="#bb7d37"/>';
    const crystal = '<path d="M0-16L8 0L0 14L-8 0Z" fill="url(#silk)" stroke="#fffbeb" stroke-width="2"/><path d="M0-14V10L-6 0Z" fill="#fffa" stroke="none"/>';
    const trim = level>=30 || id==="champion";
    const sides = id==="sprout" || id==="rose" || id==="champion" ? leaf :
      id==="bunny" ? ear : level>=60 ? wing : "";
    const top = id==="moon" ? moon+put(star,70,7,.44) :
      id==="frost" ? put(crystal,60,16)+pair(put(crystal,49,14,.56)) :
      level>=80 || id==="champion" ? crown : id==="bloom" ? put(flower,60,14) : "";
    const corners = id==="bloom" || id==="rose" ? flower : id==="frost" ? crystal : star;
    const bottom = ["bunny","rose","aurora"].includes(id) ? bow :
      id==="sprout" ? put(flower,60,105) : id==="champion" ? put(star,60,105,1.14) : "";
    const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs><linearGradient id="silk" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".24" stop-color="${light}"/><stop offset=".84" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient>
      <linearGradient id="gold" x2=".25" y2="1"><stop stop-color="#fffed3"/><stop offset=".45" stop-color="#ffcf54"/><stop offset=".72" stop-color="#e9922b"/><stop offset="1" stop-color="#fff0a9"/></linearGradient></defs>
      <g stroke="${dark}" stroke-width="1.6" stroke-linejoin="round">
      ${pair(sides===ear ? ear : "")}${ring(11,dark)}${ring(9,trim?gold:"#fff6e5")}${ring(6,silk)}
      ${pair(sides===ear ? "" : sides)}${top}
      ${trim ? pair(put(star,20,27,.53)+put(star,12,44,.3)) : ""}
      ${id==="tide" ? pair('<g fill="#f0ffff" stroke="#699ddc"><circle cx="10" cy="83" r="6"/><circle cx="17" cy="71" r="4"/><circle cx="12" cy="62" r="2"/></g>') : ""}
      ${id==="sprout" || id==="bunny" ? "" : pair(put(corners,21,99,.9))}
      ${bottom}</g></svg>`;
    const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(art);
    frameImages.set(id,src);
    return src;
  }

  const normalizeNickname = (name) => typeof name === "string" ? name.trim().slice(0, profileNameInput.maxLength).trimEnd() : "";
  const saved = loadPreferences();
  let stage = -1;
  let testing = false;
  let pickerTesting = false;
  let formalRun = readSaved(runKey);
  let quick = saved.quick === true;
  let sound = saved.sound !== false;
  let music = saved.music === true;
  let vibration = saved.vibration === true;
  let language = saved.language === "en" ? "en" : "zh-CN";
  const t = (phrase, ...values) => window.CardText.translate(language, phrase, values);
  let avatar = Number.isInteger(saved.avatar) && avatarChoices[saved.avatar] ? saved.avatar : 0;
  let avatarFrame = frameAvailable(saved.avatarFrame, rankStore.progress().cleared, formalRun?.championFrame)
    ? saved.avatarFrame : "lilac";
  let nickname = normalizeNickname(saved.nickname);
  let profileDraft;
  let state;
  let starCapacity;
  let stars;
  let winReward;
  let itemArt;
  let selected = null;
  let cellElements = new Map();
  let busy = false;
  let round = 0;
  let drag = null;
  let dragLesson = null;
  let guideReady = false;
  let guideTouched = false;
  let guideCells = [];
  let wildUndo = null;
  let inventory;
  let undoHistory;
  let hint = null;
  let magnetArmed = false;
  let adTimer;
  let skipPointerClickUntil = 0;
  let audio;
  let musicTrack;
  let musicSource;
  let displayedRankEnd;
  let dismissedRankEnd;
  let boardShake;
  let clutchShown = false;
  let praiseTimer, rallyTimer, chain = 0, firstLike = true, lastPraise = -Infinity;
  const portraits = Array.from(byId("cheer-art").content.querySelectorAll("img"), img => img.src);
  const tier = difficulty => difficulty === "Super Hard" ? "super" : difficulty === "Hard" ? "hard" : "normal";
  const roundStatus = () => stars <= 0 ? "carrots" : R.status(state);
  const staticText = Array.from(document.querySelectorAll("[data-i18n]"), (el) => [el, el.textContent]);
  const staticLabels = Array.from(document.querySelectorAll("[data-i18n-label]"), (el) => [el, el.getAttribute("aria-label")]);

  function runEffect(element, frames, timing, cleanup) {
    if (!effectsEnabled()) {
      cleanup?.();
      return;
    }
    const animation = element.animate(frames, timing);
    if (cleanup) animation.finished.then(cleanup, cleanup);
    return animation;
  }

  function sparkBurst(parent, count, { delay = 0, distance = 34, duration = 520, stars = false } = {}) {
    if (!effectsEnabled()) return;
    const burst = parent.classList.contains("tray-clear");
    const colors = ["#ecab54", "#aa86c1", "#79a983", "#de897b", "#f4c773"];
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      const radius = distance * (.48 + (i % 5) * .13);
      const flight = `${Math.cos(angle) * radius}px,${Math.sin(angle) * radius}px`;
      const spark = document.createElement("i");
      spark.className = stars ? "dust-spark sort-spark" : "dust-spark";
      spark.setAttribute("aria-hidden", "true");
      spark.style.setProperty("--spark-color", stars ? ["#fff8c3", "#f7bc4e", "#fff6d8"][i % 3] : colors[i % colors.length]);
      spark.style.setProperty("--spark-size", `${stars ? 5 + i % 5 : 3 + i % 5}px`);
      parent.append(spark);
      runEffect(spark, [
        { opacity: 0, transform: "scale(.2)" },
        ...(burst ? [
          {opacity:1,offset:.42,transform:`translate(${Math.cos(angle)*radius*.62}px,${Math.sin(angle)*radius*.62}px) scale(1.2)`},
          {opacity:1,offset:.74,transform:`translate(${flight}) rotate(64deg) scale(.92)`},
        ] : [{ opacity: 1, offset: .18 }]),
        { opacity: 0, transform: `translate(${flight}) rotate(${90 + i * 17}deg) scale(.5)` },
      ], { duration, delay: delay + (i % 5) * 13, fill: "backwards", easing: burst ? "ease-out" : circOut }, () => spark.remove());
    }
  }

  function traceCell(element, kind, duration, delay = 0) {
    if (!effectsEnabled()) return;
    element.querySelector(".cell-trace")?.remove();
    const trace = document.createElement("span");
    trace.className = `cell-trace ${kind}`;
    trace.setAttribute("aria-hidden", "true");
    element.append(trace);
    runEffect(trace, [{ opacity: 0 }, { opacity: 1, offset: .22 }, { opacity: 0 }],
      { duration, delay, fill: "backwards", easing: "ease-out" }, () => trace.remove());
  }

  function showPlacementError(target) {
    boardShake?.cancel();
    boardShake = runEffect(board, [[0, 0], [50, 8], [100, -8], [140, 5], [180, -5], [210, 0]]
      .map(([at, dx]) => ({ offset: at / 210, transform: `translateX(${dx}px)` })), 210);
    traceCell(target, "error", 1100, 67);
    target.querySelector(".sort-wrong")?.remove();
    const mark = document.createElement("span");
    mark.className = "sort-wrong";
    mark.setAttribute("aria-hidden", "true");
    mark.append(document.createElement("i"), document.createElement("i"));
    target.append(mark);
    if (!effectsEnabled()) {
      setTimeout(() => mark.remove(), 650);
      return;
    }
    for (const [i, stroke] of [...mark.children].entries()) {
      runEffect(stroke, [{ scale: "0 1" }, { scale: "1 1" }],
        { duration: i ? 127 : 98, delay: i ? 166 : 68, fill: "both", easing: circOut });
    }
    runEffect(mark, [{ opacity: 1 }, { opacity: 1, offset: .72 }, { opacity: 0 }],
      { duration: 490, fill: "both" }, () => mark.remove());
  }

  function hideRally() {
    clearTimeout(rallyTimer);
    byId("rally").hidden = true;
  }
  play.addEventListener("pointerdown", hideRally, true);
  play.addEventListener("keydown", hideRally, true);

  function breakChain() {
    chain = 0;
    clearTimeout(praiseTimer);
    byId("praise").hidden = true;
    byId("praise").parentElement.classList.remove("active");
    hideRally();
  }

  function resetCheers() {
    play.querySelectorAll(".tray-clear").forEach(el=>el.remove());
    breakChain();
    firstLike = true;
    lastPraise = -Infinity;
  }

  function showRally() {
    const banner = byId("rally");
    const difficulty = play.dataset.tier;
    const title = isDaily() ? "每日挑战" : difficulty === "hard" ? "Hard!" :
      difficulty === "super" ? "Super Hard!" : "一起加油！";
    const tips = ["先找能收齐的托盘", "看看候补，想好下一步", "留个空位，方便周转"];
    const cards = state.grid.flat();
    const tip = isDaily() ? "看清细节，再放进托盘" : state.ice?.some(Boolean) ? "收齐一盘，冰层就会变薄" :
      cards.some(card => card?.keyGroup) ? "先归类钥匙牌，打开锁头" :
      cards.some(card => card?.giftGroup) ? "用锤子敲开礼盒" :
      cards.some(card => card?.faceDown) ? "从问号牌旁边开始整理" :
      difficulty === "super" ? "留个空位，等关键牌落下" :
      !cards.some(card => card?.cap) ? "先暂存一张，让托盘落下" :
      tips[stage % tips.length];
    banner.querySelector("strong").textContent = t(title);
    banner.querySelector("span").textContent = isDaily() && preview===null ?
      t("{0} · 通关点亮签到",localizedTheme(stage).name) : t(tip);
    banner.querySelector("img").src = portraits[difficulty === "super" ? 3 : difficulty === "hard" ? 2 : 1];
    banner.hidden = false;
    rallyTimer = setTimeout(hideRally, 2500);
  }

  function showCheer(destination, kind, text, number = 0) {
    const node = byId("praise");
    const duration = { like: 833, good: 1000, highlight: 967, combo: 1083, clutch: 1500 }[kind];
    clearTimeout(praiseTimer);
    node.hidden = true;
    node.querySelectorAll("i").forEach(el => el.remove());
    node.dataset.kind = kind;
    node.querySelector("img").src = portraits[{ like: 0, good: 1, highlight: 2, combo: 3, clutch: 3 }[kind]];
    node.querySelector("strong").textContent = t(text);
    node.querySelector("b").textContent = number ? String(number) : "";
    // Restart even when two consecutive cues use the same animation.
    void node.offsetWidth;
    node.hidden = false;
    const anchor = node.parentElement;
    const cell = destination.getBoundingClientRect();
    const bounds = board.closest(".board-panel").getBoundingClientRect();
    const margin = anchor.offsetWidth * .6 + 5;
    const left = Math.max(bounds.left, 0), right = Math.min(bounds.right, innerWidth);
    const x = right-left < margin*2 ? (left+right)/2 :
      Math.max(left+margin, Math.min(right-margin, cell.left+cell.width/2));
    anchor.style.left = x+"px";
    anchor.style.top = Math.max(bounds.top+anchor.offsetHeight+14, cell.top-6)+"px";
    anchor.classList.remove("active");
    void anchor.offsetWidth;
    anchor.classList.add("active");
    lastPraise = performance.now();
    const delay = kind === "like" ? 333 : kind === "highlight" ? 217 : 167;
    sparkBurst(node, 4, { stars: true, delay, distance: 75, duration: 470 });
    sparkBurst(node, 5, { delay, distance: 62, duration: 420 });
    praiseTimer = setTimeout(() => {
      node.hidden = true;
      node.parentElement.classList.remove("active");
    }, duration);
  }

  function encourage(detail, from, sorting, praise, destination) {
    const cheer = (...args) => showCheer(destination, ...args);
    hideRally();
    chain = sorting ? chain + 1 : 0;
    if (praise) clutchShown = true;
    if (roundStatus() !== "active" && !(detail.completed && roundStatus() === "won")) return;
    if (praise) return cheer("clutch", detail.unlocked ? "漂亮解围！" : praise);
    if (!sorting) return;
    // Let a milestone follow a short cue, but never interrupt a rescue.
    const elapsed = performance.now() - lastPraise;
    const milestone = chain === 3 || chain === 6 || chain % 5 === 0 && chain >= 10;
    if (!detail.completed && elapsed < (byId("praise").dataset.kind === "clutch" ? 1500 : milestone ? 700 : 1400)) return;
    if (firstLike && !detail.completed) {
      firstLike = false;
      cheer("like", "好样的！");
    } else if (!milestone && from.zone === "hold" && !state.held.some(Boolean)) {
      cheer("good", "暂存台清空！");
    } else if (chain >= 6 && (chain === 6 || chain % 5 === 0)) {
      cheer("combo", chain >= 10 ? "势不可挡！" : "精彩连击！", chain);
    } else if (chain === 3) {
      cheer("highlight", "连续归类", chain);
    } else if (detail.thawed.length || detail.unlocked || detail.completed) {
      cheer("good", detail.thawed.length ? "成功破冰！" : detail.unlocked ? "顺利解锁！" : "收齐一盘！");
    }
  }

  function readSaved(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function loadPreferences() {
    return readSaved(storageKey) ?? readSaved("card-demo:v2") ?? readSaved("card-demo:v1") ?? {};
  }

  function saveLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Play remains available when browser storage is disabled.
    }
  }

  const attendance = byId("attendance");
  let toastTimer;
  function creditStamp(day, repair = false) {
    const run = readSaved(runKey) ?? formalRun ?? {};
    const next = daily.stamp(run,day,initialInventory,repair);
    if (next !== run) {
      formalRun = next;
      saveLocal(runKey,next);
    }
    return next.attendance;
  }
  function stampLog() {
    return (readSaved(runKey) ?? formalRun)?.attendance;
  }
  function dailyClock() {
    const now = new Date();
    const midnight = new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
    const left = formatRankTime(midnight.getTime(),now.getTime());
    byId("daily-date").textContent = "◷ " + left;
    byId("daily-date").setAttribute("aria-label",t("距明日刷新 {0}",left));
  }
  function stampHeader(log) {
    const {count,current} = daily.streakAt(log,homeDay);
    byId("stamp-label").textContent = count ? t("连签 {0} 天",count) : t("每日签到");
    byId("open-stamps").dataset.done = current;
    byId("daily").dataset.done = current;
    dailyClock();
  }
  const stampPreview = byId("stamp-preview");
  function closeStampGift() {
    stampPreview.hidden = true;
    attendance.querySelector('[aria-expanded="true"]')?.setAttribute("aria-expanded","false");
  }
  attendance.addEventListener("click", e=>{
    if(!e.target.closest("#stamp-week button, #stamp-preview")) closeStampGift();
  });
  attendance.addEventListener("cancel", e=>{
    if(!stampPreview.hidden) { e.preventDefault(); closeStampGift(); }
  });
  function renderStamps() {
    closeStampGift();
    const day = daily.dateKey(), log = stampLog();
    const {current,count,missed,recover,slot} = daily.streakAt(log,day);
    byId("stamp-count").textContent = count;
    byId("stamp-message").textContent = recover ? t("已签到。补回昨天，可恢复为连续 {0} 天。",log.previous+2) :
      current && log.gift ? t("连签奖励已到账！") :
      current && log.interrupted ? t("上次连签已中断，今天重新点亮第 1 天。") :
      current ? t("今日已签到，明天再来吧！") :
      missed===1 && log.count>=2 ? t("昨天漏签了，今天通关后可以补签。") :
      missed ? t("已中断，今天通关后从第 1 天重新开始。") : t("通关今日挑战，点亮今天的签到！");
    const week = byId("stamp-week");
    week.replaceChildren();
    // Before today's win, show the cycle containing the next stamp.
    const filled = !current && slot===7 ? 0 : slot;
    const start = day - filled + Number(current);
    const weekday = new Intl.DateTimeFormat(language,{weekday:"short",timeZone:"UTC"});
    for(let i=1;i<=7;i++) {
      const date = start+i-1;
      const cell=document.createElement("div");
      const gift=daily.chest(i);
      const mark=document.createElement(gift?"button":"b");
      const label=document.createElement("small");
      label.textContent=weekday.format(new Date(date*86400000));
      if(date===day) cell.setAttribute("aria-current","date");
      if(i<=filled) cell.className="lit";
      if(gift) {
        mark.type="button";
        mark.setAttribute("aria-expanded","false");
        mark.setAttribute("aria-controls","stamp-preview");
        mark.setAttribute("aria-label",t("第{0}天",i)+" "+t("礼盒")+(i<=filled?" ✓":""));
        const img=document.createElement("img");
        img.src=themeImage("christmas",i===4?"b-1":"b"); img.alt="";
        mark.append(img);
        mark.onclick=()=>{
          const open=mark.getAttribute("aria-expanded")==="true";
          closeStampGift();
          if(open) return;
          mark.setAttribute("aria-expanded","true");
          stampPreview.dataset.place=i===4?"1":"3";
          stampPreview.querySelector("strong").textContent=mark.getAttribute("aria-label");
          stampPreview.querySelector("ul").replaceChildren(...prizeItems(Object.entries(gift)));
          stampPreview.hidden=false;
        };
      } else if(i<=filled) mark.textContent="✓";
      if(i===filled && current) cell.classList.add("new-stamp");
      cell.append(label,mark);week.append(cell);
    }
    byId("stamp-repair").hidden=!recover;
    byId("stamp-repair").textContent=t("▶ 模拟广告补签");
    byId("stamp-play").textContent=t(current ? "继续" : "去挑战");
  }
  function openStamps(celebrate=false) {
    renderStamps();
    if (!attendance.open) attendance.showModal();
    attendance.scrollTop=0;
    if (celebrate && effectsEnabled()) {
      runEffect(attendance.querySelector(".stamp-hero img"), [
        {transform:"translateY(8px) scale(.7)"},{transform:"translateY(-5px) scale(1.08) rotate(-6deg)",offset:.62},
        {transform:"none"}],{duration:560,easing:circOut});
    }
  }
  function enterDaily() {
    renderHome();
    if (daily.streakAt(stampLog(),homeDay).current) {
      const toast=byId("daily-toast");
      toast.textContent=t("今日挑战已完成，明天再来吧！");
      toast.hidden=false;
      clearTimeout(toastTimer);
      toastTimer=setTimeout(()=>toast.hidden=true,2100);
      return;
    }
    loadLevel(dailyIndex);
  }
  byId("open-stamps").onclick=()=>openStamps();
  byId("stamp-close").onclick=()=>attendance.close();
  byId("stamp-play").onclick=()=>{
    attendance.close();
    if (!daily.streakAt(stampLog(),daily.dateKey()).current) enterDaily();
  };
  byId("stamp-repair").onclick=()=>{
    const day=daily.dateKey();
    openRewardAd(t("补签昨天"),t("补回漏签的 1 天，延续之前的连续签到。"),()=>{
      if (day===daily.dateKey()) creditStamp(day,true);
      renderHome();
      openStamps();
    });
  };

  function syncInventory() {
    if (testing || isDaily()) return;
    const latest = readSaved(runKey)?.inventory;
    if (latest) Object.assign(inventory, latest);
  }

  function saveRun(stockChanged = false) {
    if (isDaily()) {
      if (preview !== null || dailyDay !== daily.dateKey()) return;
      const previous = readSaved(dailyKey);
      if (previous?.day === dailyDay && previous.done) return;
      const done = state.collected === state.goal;
      saveLocal(dailyKey, { version: dailyVersion, day: dailyDay, state, stars, inventory, undoHistory, done });
      if (done) creditStamp(dailyDay);
      return;
    }
    if (testing || stage !== rankStore.progress().cleared) return;
    if (!stockChanged) syncInventory();
    formalRun = { ...(readSaved(runKey) ?? formalRun), layoutRevision, stage, state, stars, wildUndo, inventory, undoHistory };
    saveLocal(runKey, formalRun);
  }

  function saveSettings() {
    saveLocal(storageKey, { quick, sound, music, vibration, language, avatar, avatarFrame, nickname });
  }

  function showHome() {
    cancelDrag();
    dragLesson = null;
    clearDragGuide();
    round++;
    busy = false;
    resetCheers();
    play.hidden = true;
    ranking.hidden = true;
    home.hidden = false;
    renderHome();
    byId("home-title").focus({ preventScroll: true });
    refreshRankCountdown();
  }

  function renderHome() {
    const { cleared } = rankStore.progress();
    const finished = cleared === levels.length;
    renderHomeStreak(finished);
    byId("resume").disabled = finished;
    byId("resume").textContent = finished ? t("全部通关") :
      t(cleared || formalRun?.stage === cleared ? "继续第 {0} 关" : "开始第 {0} 关", cleared + 1);
    const resume = byId("resume");
    const difficulty = levels[cleared]?.difficulty;
    resume.dataset.tier = tier(difficulty);
    if (difficulty) {
      const label = document.createElement("span");
      label.textContent = resume.textContent;
      const ribbon = document.createElement("small");
      ribbon.textContent = difficulty;
      resume.replaceChildren(label, ribbon);
    }
    byId("home-levels").hidden = !finished;
    homeDay = daily.dateKey();
    const record = readSaved(dailyKey);
    const today = record?.day === homeDay ? record : null;
    const iconTheme = daily.themeFor(homeDay, today?.version ?? (today ? 1 : 4));
    const icon = { snowday: "n2", woodland: "e1" }[iconTheme.id];
    byId("daily").querySelector("img").src = icon ? themeImage(iconTheme.id, icon) : themeImage("harbor", "d1");
    // Import a completed legacy daily or recover after interruption between writes.
    const log = record?.done && Number.isInteger(record.day) && record.day<=homeDay ?
      creditStamp(record.day) : stampLog();
    stampHeader(log);
    byId("daily-label").textContent = t(log?.last === homeDay ? "今日已完成" :
      today ? today.version >= 2 ? "继续挑战" : "继续旧局" : "每日挑战");
  }

  function themeImage(theme, art) {
    return window.CardThemeAssets?.[theme]?.[art] ?? `themes/${theme}/${art}.webp?v=${theme === "harbor2" ? "harbor-r3" : ["snowday", "woodland"].includes(theme) ? "seasons-r1" : "optical-r1"}`;
  }

  function drawAvatar(portrait, index, frame) {
    const { theme, art, tile } = avatarChoices[index];
    const face = document.createElement("span");
    face.className = "avatar-art";
    if (tile !== undefined) {
      face.classList.add("animal-portrait");
      face.style.backgroundPosition = `${(tile % 3) * 50}% ${Math.floor(tile / 3) * 100}%`;
    } else {
      const image = document.createElement("img");
      image.alt = "";
      image.draggable = false;
      image.src = theme === undefined ? mascot.getAttribute("src") : themeImage(themes[theme].id, art);
      face.append(image);
    }
    portrait.classList.add("avatar-portrait");
    portrait.setAttribute("aria-hidden", "true");
    if (frame) portrait.dataset.frame = frame;
    portrait.replaceChildren(face);
    portrait.classList.toggle("ornate", specialFrames.has(frame));
    if (specialFrames.has(frame)) {
      const rim = document.createElement("img");
      rim.className = "frame-art";
      rim.alt = "";
      rim.draggable = false;
      rim.src = frameImage(frame);
      portrait.append(rim);
    }
  }

  function updateHomeAvatar() {
    drawAvatar(byId("home-avatar"), avatar, avatarFrame);
    byId("open-profile").setAttribute("aria-label", t("个人资料，{0}", nickname || t("你")));
  }

  function profileChoice(name, index, frame, selected, choose) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "profile-choice";
    button.setAttribute("aria-pressed", selected);
    const portrait = document.createElement("span");
    drawAvatar(portrait, index, frame);
    button.append(portrait, t(name));
    button.addEventListener("click", () => {
      button.parentElement.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-pressed", "true");
      choose();
      drawAvatar(byId("profile-avatar"), profileDraft.avatar, profileDraft.frame);
      updateProfileName();
    });
    return button;
  }

  function updateProfileName() {
    const name = normalizeNickname(profileNameInput.value);
    byId("profile-name").textContent = name || t("你");
    byId("profile-save").disabled = profileDraft.avatar === avatar && profileDraft.frame === avatarFrame && name === nickname;
  }

  function showProfileTab(frames) {
    byId("profile-tab-avatar").setAttribute("aria-pressed", !frames);
    byId("profile-tab-frame").setAttribute("aria-pressed", frames);
    byId("avatars").hidden = frames;
    const grid = byId("avatar-frames");
    grid.hidden = !frames;
    if (!frames) return;
    const cleared = rankStore.progress().cleared;
    const champion = (readSaved(runKey) ?? formalRun)?.championFrame;
    grid.replaceChildren();
    for (const [frame,name] of frameChoices) {
      if (frame === "lilac" || frame === "sprout") {
        const heading = document.createElement("strong");
        heading.className = "frame-group";
        heading.textContent = t(frame === "lilac" ? "基础款" : "成就款");
        grid.append(heading);
      }
      const button = profileChoice(name, profileDraft.avatar, frame, frame === profileDraft.frame,
        () => { profileDraft.frame = frame; });
      if (!frameAvailable(frame, cleared, champion)) {
        button.disabled = true;
        const hint = document.createElement("small");
        hint.textContent = frame === "champion" ? t("榜单夺冠") : t("通关{0}关", specialFrames.get(frame)[1]);
        button.append(hint);
      }
      grid.append(button);
    }
    grid.scrollTop = 0;
    const chosen = grid.querySelector('[aria-pressed="true"]');
    if (chosen && specialFrames.has(profileDraft.frame)) chosen.scrollIntoView({block:"nearest"});
  }

  function openProfile() {
    profileDraft = { avatar, frame: avatarFrame };
    profileNameInput.hidden = true;
    profileNameInput.value = nickname;
    profileNameInput.placeholder = t("你");
    byId("profile-name").hidden = false;
    byId("profile-edit-name").hidden = false;
    const grid = byId("avatars");
    grid.replaceChildren(...avatarOrder.map((index) => profileChoice(avatarChoices[index].name, index, "lilac", index === avatar,
      () => { profileDraft.avatar = index; })));
    grid.scrollTop = 0;
    showProfileTab(false);
    drawAvatar(byId("profile-avatar"), avatar, avatarFrame);
    updateProfileName();
    profile.showModal();
  }

  function upgradeHammerCards(snapshot) {
    // Older rounds attached the item to the hammer. Keep that item's ID and
    // position in a box, and let the matching former obstacle become a tool.
    function upgrade(card) {
      if (card?.rockGroup) {
        const { rockGroup, ...rest } = card;
        return { ...rest, hammerGroup: rockGroup };
      }
      if (card?.hammerGroup && card.color) {
        const { hammerGroup, ...rest } = card;
        return { ...rest, giftGroup: hammerGroup };
      }
      return card;
    }
    return { ...snapshot, grid: snapshot.grid.map(col => col.map(upgrade)),
      queues: snapshot.queues.map(col => col.map(upgrade)), held: snapshot.held.map(upgrade) };
  }

  function withHoldingSlots(snapshot) {
    if (snapshot.held.length === 4 && Number.isInteger(snapshot.lockedHolding)) return snapshot;
    return { ...snapshot, held: Array.from({ length: 4 }, (_, i) => snapshot.held[i] ?? null), lockedHolding: 0b1100 };
  }

  function assignItemArt(variants) {
    const images = new Map();
    const cards = [...state.grid, ...state.queues].flat();
    for (const [color, appearances] of Object.entries(variants)) {
      const group = cards.filter((card) => card?.color === color && !card.cap);
      // Some wildcard levels provide only one ordinary item of a category.
      const offset = testing && group.length === 1 ? round - 1 : 0;
      group.forEach((card, i) => images.set(card.id, appearances[(offset + i) % appearances.length]));
    }
    return images;
  }

  function mechanicImage(kind) {
    const image = document.createElement("img");
    image.className = "theme-image";
    image.alt = "";
    image.draggable = false;
    image.src = kind === "gift" ? themeImage("christmas", "b-1") : themeImage("toolbox", "c");
    return image;
  }

  function makeTile(card, preview = false) {
    const el = document.createElement("span");
    el.className = card.faceDown ? "tile mystery" : card.giftGroup ? "tile gift-box" : card.hammerGroup ? "tile hammer" :
      card.cap ? "tile tray" : card.wild ? "tile wild" : "tile";
    el.dataset.cardId = card.id;
    el.setAttribute("aria-hidden", "true");
    if (preview && card.cap) return el;
    if (card.faceDown) {
      el.innerHTML = '<span class="mystery-mark">?</span>';
      return el;
    }
    const theme = themeAt(stage);
    if (card.cap) {
      const name = document.createElement("span");
      name.className = "tray-name";
      name.textContent = categoryName(card.color);
      const count = document.createElement("span");
      count.className = "tray-count";
      count.textContent = `${card.count}/${card.cap}`;
      el.append(name, count);
    } else if (card.giftGroup || card.hammerGroup) {
      el.append(mechanicImage(card.giftGroup ? "gift" : "hammer"));
    } else if (card.color) {
      el.classList.add("themed");
      const image = document.createElement("img");
      image.className = "theme-image";
      image.alt = "";
      image.draggable = false;
      const art = itemArt.get(card.id);
      const variants = theme.variants[card.color];
      image.src = themeImage(theme.id, variants.includes(art) ? art : variants[0]);
      el.append(image);
    } else {
      const glyph = wildGlyph;
      el.innerHTML = `<svg class="glyph" viewBox="0 0 48 48">${glyph}</svg>`;
    }
    const lockIds = R.lockGroups(card);
    if (lockIds.length) el.dataset.lockGroups = lockIds.join(" ");
    const locks = R.locksRemaining(state, card);
    if (locks.length || card.keyGroup) {
      const strip = document.createElement("span");
      strip.className = "card-badges";
      const groups = locks.length ? locks : [card.keyGroup || 0];
      const icon = locks.length ? lockIcon : keyIcon;
      for (const group of groups) {
        const badge = document.createElement("span");
        badge.className = "lock-key-badge";
        if (group) badge.dataset.group = group;
        badge.innerHTML = group ? `${icon}<b>${group}</b>` : icon;
        strip.append(badge);
      }
      el.append(strip);
    }
    return el;
  }

  function makeFrost(layers) {
    const frost = document.createElement("span");
    frost.className = "frost";
    frost.setAttribute("aria-hidden", "true");
    frost.innerHTML = `<span class="frost-count">${snowflake}<b>${layers}</b></span>`;
    return frost;
  }

  const keyFor = (at) => at.zone === "hold" ? `h${at.slot}` : `c${at.col}r${at.row}`;
  const labelFor = (at) => at.zone === "hold" ? t("暂存位 {0}", at.slot + 1) : t("第 {0} 列，距底 {1} 格", at.col + 1, at.row + 1);
  function hammerCache(at) {
    if (at.zone !== "board" || !R.get(state, at)?.hammerGroup) return null;
    const next = state.queues[at.col][0];
    if (next?.giftGroup && !next.faceDown) return "gift";
    return stage >= 70 && next?.keyGroup && !next.faceDown ? "key" : null;
  }

  function makeCell(at, parent) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "cell";
    const key = keyFor(at);
    element.dataset.cell = key;
    element.addEventListener("click", (event) => {
      if (event.detail > 0 && performance.now() < skipPointerClickUntil) return;
      pick(at);
    });
    parent.append(element);
    cellElements.set(key, { at, element });
  }

  function drawLevelPicker() {
    const chooser = byId("levels");
    const { cleared } = rankStore.progress();
    chooser.replaceChildren();
    let title;
    let row;
    levels.forEach((level, i) => {
      if (level.chapter !== title) {
        title = level.chapter;
        const group = document.createElement("section");
        group.className = "level-group";
        const heading = document.createElement("h3");
        heading.textContent = t(title);
        row = document.createElement("div");
        row.className = "level-buttons";
        group.append(heading, row);
        chooser.append(group);
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "level-button";
      button.textContent = String(i + 1).padStart(2, "0");
      const levelName = window.CardText.levelTitle(language, i, level.name);
      button.title = `${localizedTheme(i).name} · ${levelName} · ${t("{0} 行 × {1} 列", level.rows, level.grid.length)}`;
      button.dataset.difficulty = level.difficulty || "";
      const detail = i < cleared ? t("已通关") : i > cleared && !pickerTesting ? t("未解锁") : "";
      const label = `${t("第 {0} 关", i + 1)} ${levelName}`;
      button.setAttribute("aria-label", [label, level.difficulty, detail].filter(Boolean).join(language === "en" ? ", " : "，"));
      if (i === stage) button.setAttribute("aria-current", "step");
      button.dataset.cleared = i < cleared;
      button.disabled = !pickerTesting && i !== cleared;
      button.addEventListener("click", () => loadLevel(i, pickerTesting));
      row.append(button);
    });
    byId("finished-count").textContent = t("已通关 {0} / {1}", cleared, levels.length);
    byId("test-toggle").setAttribute("aria-pressed", pickerTesting);
    byId("picker-description").textContent = t(pickerTesting ? "可试玩任意关卡，成绩不计入正式进度或排行榜。" : "按顺序解锁，已通关的关卡不可重玩。");
  }

  function openPicker() {
    if (busy) return;
    pickerTesting = home.hidden ? testing : rankStore.progress().cleared === levels.length;
    drawLevelPicker();
    picker.showModal();
    const current = picker.querySelector('[aria-current="step"]:not(:disabled)');
    if (current) byId("levels").scrollTop = current.offsetTop - 36;
  }

  function buildBoard() {
    cellElements = new Map();
    board.replaceChildren();
    holding.replaceChildren();
    playfield.style.setProperty("--cols", state.grid.length);
    playfield.style.setProperty("--rows", state.rows);
    for (let row = state.rows - 1; row >= 0; row--) {
      state.grid.forEach((_, col) => makeCell(R.board(col, row), board));
    }
    state.held.forEach((_, i) => makeCell(R.hold(i), holding));
  }

  function render() {
    for (const { at, element } of cellElements.values()) {
      if (at.zone === "hold" && R.isHoldLocked(state, at.slot)) {
        element.dataset.type = "ad-slot";
        element.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/></svg>';
        element.setAttribute("aria-label", t("看广告解锁暂存位 {0}", at.slot + 1));
        continue;
      }
      const card = R.get(state, at);
      const layers = R.iceAt(state, at);
      const locks = card?.faceDown ? [] : R.locksRemaining(state, card);
      const locked = locks.length > 0;
      element.dataset.type = layers ? "frozen" : card?.faceDown ? "mystery" : locked ? "locked" : !card ? "empty"
        : card.giftGroup ? "gift" : card.cap ? "tray" : "item";
      element.replaceChildren(...(card ? [makeTile(card)] : []));
      if (layers) element.append(makeFrost(layers));
      const cache = hammerCache(at);
      if (cache) {
        const marker = document.createElement("span");
        marker.className = "hammer-cache";
        marker.setAttribute("aria-hidden", "true");
        if (cache === "key") marker.innerHTML = keyIcon;
        else marker.append(mechanicImage("gift"));
        element.append(marker);
      }
      const description = !card ? t("空位") : card.faceDown ? t("问号牌，类别隐藏") : card.giftGroup ? t("未打开的礼盒") : card.hammerGroup ? t("开盒锤") : card.wild ? t("万能牌") : card.cap
        ? t("{0}托盘，{1}/{2}", categoryName(card.color), card.count, card.cap) : categoryName(card.color);
      const effects = [
        layers ? t("冰冻 {0} 层", layers) : "",
        ...locks.map((group) => t("{0} 号锁", group)),
        !card?.faceDown && card?.keyGroup ? t("{0} 号钥匙", card.keyGroup) : "",
        cache ? t(cache === "key" ? "移走锤子会带出钥匙" : "移走锤子会带出礼盒") : "",
      ].filter(Boolean);
      element.setAttribute("aria-label", [labelFor(at), description, ...effects].join(language === "en" ? ", " : "，"));
    }
    reserveRow.replaceChildren(...state.queues.map((queue, col) => {
      const el = document.createElement("div");
      const frozen = state.ice?.[col] > 0;
      const next = queue[0];
      el.className = next ? "reserve-stack" : "reserve-stack empty";
      if (next) {
        const cards = document.createElement("div");
        cards.className = "reserve-cards";
        el.append(cards);
        const preview = document.createElement("span");
        preview.className = "reserve-card reserve-preview";
        preview.style.setProperty("--edge-index", queue.length - 1);
        const face = document.createElement("span");
        face.className = "reserve-front";
        face.append(makeTile(next, true));
        const reverse = document.createElement("span");
        reverse.className = "reserve-backface";
        preview.append(face, reverse);
        cards.append(preview);
        // Paint nearer the box last so each covered card exposes its lower corners.
        for (let index = queue.length - 2; index >= 0; index--) {
          const back = document.createElement("span");
          back.className = "reserve-card card-back";
          back.style.setProperty("--edge-index", index);
          back.setAttribute("aria-hidden", "true");
          cards.append(back);
        }
      }
      el.setAttribute("role", "img");
      const kind = next?.faceDown ? "问号牌" : next?.cap ? "托盘牌" :
        next?.wild ? "万能牌" : next?.giftGroup ? "礼盒" : next?.hammerGroup ? "开盒锤" : "物品牌";
      const label = next ? `${t("第 {0} 列候补 {1} 张", col + 1, queue.length)} · ${t("下一张：{0}", t(kind))}`
        : t("第 {0} 列候补已空", col + 1);
      el.setAttribute("aria-label", frozen ? `${label} · ${t("冰冻期间暂停补牌")}` : label);
      return el;
    }));
    byId("steps").textContent = state.steps;
    byId("step-meter").classList.toggle("low", state.steps <= 3);
    byId("step-meter").setAttribute("aria-label", t("剩余 {0} 步", state.steps));
    renderStarMeter();
    renderSelection();
    refreshDragGuide();
  }

  function drawCarrots(meter, label) {
    meter.innerHTML = carrot.repeat(starCapacity);
    for (const icon of Array.from(meter.children).slice(stars)) icon.classList.add("carrot-lost");
    meter.setAttribute("aria-label", label);
  }

  function renderStarMeter() {
    drawCarrots(byId("star-meter"), t("本关剩余 {0} / {1} 根胡萝卜", stars, starCapacity));
  }

  function loseStar() {
    breakChain();
    if (stars === 0) return "胡萝卜已用完";
    stars--;
    renderStarMeter();
    runEffect(byId("star-meter").children[stars], [
      { opacity: 1, transform: "scale(1.16)" },
      { transform: "translateY(3px) scale(.84)", offset: .55 },
      { transform: "scale(1)" },
    ], { duration: 306, easing: sine });
    return "−1 根胡萝卜";
  }

  function renderSelection() {
    const choices = selected ? new Set(R.options(state, selected).map(keyFor)) : new Set();
    for (const [key, { at, element }] of cellElements) {
      const active = Boolean(R.same(at, selected));
      const isSource = Boolean(hint && R.same(at, hint.from));
      const isTarget = Boolean(hint && R.same(at, hint.to));
      const highlighted = isSource || isTarget;
      const glow = element.querySelector(".hint-glow");
      const opacity = !highlighted && glow && getComputedStyle(glow).opacity;
      element.classList.toggle("selected", active);
      element.classList.toggle("can-drop", choices.has(key) && !R.get(state, at)?.cap);
      element.classList.toggle("hint-source", isSource);
      element.classList.toggle("hint-target", isTarget);
      if (highlighted && !glow) {
        const layer = document.createElement("span");
        layer.className = "hint-glow";
        layer.setAttribute("aria-hidden", "true");
        element.append(layer);
      } else if (!highlighted && glow) {
        glow.classList.remove("hint-glow");
        glow.classList.add("hint-glow-exit");
        runEffect(glow, [{ opacity }, { opacity: 0 }], { duration: 120, fill: "both" }, () => glow.remove());
      }
      if (element.dataset.type === "item") element.setAttribute("aria-pressed", active);
      else element.removeAttribute("aria-pressed");
    }
    renderProps();
  }

  function renderProps() {
    byId("prop-hint").setAttribute("aria-label", t("提示，观看广告使用"));
    for (const [name, label] of Object.entries(toolNames)) {
      const count = inventory[name];
      const badge = byId(`${name}-count`);
      const button = byId(`prop-${name}`);
      badge.textContent = count || "▶";
      badge.classList.toggle("prop-ad", count === 0);
      button.setAttribute("aria-label", count ? t("{0}，库存 {1}", t(label), count) : t("{0}，看广告补充", t(label)));
      button.disabled = count > 0 && name === "undo" && !undoHistory.length;
    }
    byId("prop-magnet").setAttribute("aria-pressed", magnetArmed);
  }

  function setFeedback(message, tone = "") {
    const caption = !message && !dragGuide.hidden;
    feedbackText.textContent = caption ? t(dragLesson.text) : message;
    feedback.classList.toggle("guide-caption", caption);
    feedback.dataset.tone = tone;
    updateDragSpotlight();
  }

  function updateControls() {
    byId("quick-tap").setAttribute("aria-pressed", quick);
    byId("sound").setAttribute("aria-pressed", sound);
    byId("music").setAttribute("aria-pressed", music);
    byId("vibration").setAttribute("aria-pressed", vibration);
    byId("current-language").textContent = language === "en" ? "English" : "简体中文";
    for (const button of settings.querySelectorAll("[data-language]")) {
      button.setAttribute("aria-pressed", button.dataset.language === language);
    }
  }

  function refreshLanguage() {
    document.documentElement.lang = language;
    for (const [element, original] of staticText) element.textContent = t(original);
    for (const [element, original] of staticLabels) element.setAttribute("aria-label", t(original));
    updateHomeAvatar();
    updateControls();
    renderHome();
    renderRankCountdown(rankStore.timing());
    if (!play.hidden) {
      updateStageTag();
      render();
      setFeedback("");
    }
  }

  function showSettingsPanel(panel = "settings-main") {
    if (panel === "restart-panel") renderStreakRisk("restart-risk");
    const titles = { "daily-panel": "每日挑战试玩", "settings-main": "设置", "language-panel": "语言", "help-panel": "如何玩", "restart-panel": "重新开始", "reset-panel": "重置 Demo 进度" };
    for (const id of Object.keys(titles)) byId(id).hidden = id !== panel;
    byId("settings-title").textContent = t(titles[panel]);
    if (settings.open) byId(panel).querySelector(panel === "reset-panel" ? ".settings-back" : "button")?.focus({ preventScroll: true });
  }

  function openSettings() {
    if (busy) return;
    cancelDrag();
    if (!play.hidden) {
      hideRally();
      selected = null;
      hint = null;
      magnetArmed = false;
      renderSelection();
      setFeedback("");
    }
    byId("settings-actions").hidden = play.hidden;
    showSettingsPanel();
    settings.showModal();
  }

  function updateStageTag() {
    if (isDaily()) byId("stage-name").textContent = preview === null ? t("每日挑战") : t("试玩第 {0} 关", preview + 1);
    byId("stage-tag").textContent = [testing && !isDaily() ? t("测试") : "", localizedTheme(stage).name, isDaily() ? "" : levels[stage].difficulty]
      .filter(Boolean).join(" · ");
  }

  function loadLevel(index, isTest = false, retry = false, practice = retry ? preview : null) {
    if (index === dailyIndex) {
      dailyDay = daily.dateKey();
      const record = readSaved(dailyKey);
      if (practice === null && record?.day === dailyDay && record.done) return showHome();
      // Finish an existing pre-upgrade deal with its original art and card IDs.
      dailyVersion = practice === null && !retry && record?.day === dailyDay ? record.version ?? 1 : 4;
    } else if (!levels[index] || (!isTest && index !== rankStore.progress().cleared)) return;
    if (picker.open) picker.close();
    if (!play.hidden && !isTest && !testing && stage === index && !retry) return;
    round++;
    cancelDrag();
    clearDragGuide();
    guideReady = false;
    guideTouched = false;
    clutchShown = false;
    resetCheers();
    if (retry && index !== dailyIndex && !isTest) rankStore.breakStreak(index);
    if (result.open) result.close();
    busy = false;
    selected = null;
    wildUndo = null;
    hint = null;
    magnetArmed = false;
    undoHistory = [];
    preview = index === dailyIndex ? practice : null;
    stage = index;
    testing = isTest;
    dragLesson = testing || !seenDragGuides.has(stage) ? dragLessons.get(stage) ?? null : null;
    const level = currentLevel();
    play.dataset.tier = isDaily() ? "normal" : tier(level.difficulty);
    play.classList.toggle("daily-play", isDaily());
    state = withHoldingSlots(R.prepare(level));
    starCapacity = window.CardRanking.starLimit(level.difficulty);
    stars = starCapacity;
    winReward = null;
    itemArt = assignItemArt(themeAt(stage).variants);
    if (!testing) formalRun = readSaved(runKey) ?? formalRun;
    inventory = testing ? testingInventory : { ...initialInventory, ...formalRun?.inventory };
    const compatibleRun = formalRun?.layoutRevision === layoutRevision && formalRun.stage === stage && formalRun.state;
    if (isDaily()) {
      const record = readSaved(dailyKey);
      const today = preview === null && record?.day === dailyDay ? record : null;
      inventory = { ...initialInventory, ...today?.inventory };
      if (today && !retry) ({ state, stars, undoHistory } = today);
    } else if (!testing && !retry && compatibleRun) {
      ({ state, stars, wildUndo } = formalRun);
      state = withHoldingSlots(upgradeHammerCards(state));
      if (wildUndo) wildUndo = { ...wildUndo, state: upgradeHammerCards(wildUndo.state) };
      undoHistory = (formalRun.undoHistory ?? []).map(upgradeHammerCards);
    }
    const originalDepth = Math.max(0, ...level.reserve.map(column => column.trim().split(/\s+/).length - 1));
    const savedDepth = Math.max(0, ...state.queues.map(queue => queue.length - 1));
    playfield.style.setProperty("--reserve-depth", Math.max(originalDepth, savedDepth));
    updateStageTag();
    if (!isDaily()) byId("stage-name").textContent = `LEVEL ${stage + 1}`;
    home.hidden = true;
    play.hidden = false;
    buildBoard();
    render();
    setFeedback("");
    saveRun();
    let intro = level.intro;
    if (!testing && !seenMechanics.has("gift") && (!intro || seenMechanics.has(intro)) &&
        [...state.grid, ...state.queues, state.held].some(col => col.some(card => card?.giftGroup))) intro = "gift";
    if (roundStatus() === "active" && !retry && intro && (testing || !seenMechanics.has(intro))) {
      showMechanicIntro(intro);
    } else {
      startPlay();
    }
  }

  function startPlay() {
    playBoardEntry();
    byId("stage-name").focus({ preventScroll: true });
    const status = roundStatus();
    if (status !== "active") showResult(status);
    if (status !== "active") return;
    if (!dragLesson) {
      if (isDaily() || (!undoHistory.length && state.steps === currentLevel().budget)) showRally();
      return;
    }
    const current = round;
    const showGuide = () => {
      if (round !== current || !dragLesson) return;
      guideReady = true;
      refreshDragGuide();
    };
    if (effectsEnabled()) setTimeout(showGuide, 570);
    else showGuide();
  }

  function clearDragGuide() {
    if (guideCells.length) {
      guideCells[0].classList.remove("guide-source");
      guideCells[1].classList.remove("guide-target");
      guideCells = [];
    }
    dragGuide.hidden = true;
    dragGuideShade.classList.remove("is-visible");
  }

  function updateDragSpotlight() {
    if (dragGuide.hidden || guideTouched) return;
    [...guideCells, feedbackText].forEach((element, i) => {
      const bounds = element.getBoundingClientRect();
      const padding = i === 2 ? 4 : 6;
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const cutout = guideCutouts[i];
      cutout.setAttribute("x", bounds.x + (bounds.width - width) / 2 - padding);
      cutout.setAttribute("y", bounds.y + (bounds.height - height) / 2 - padding);
      cutout.setAttribute("width", width ? width + padding * 2 : 0);
      cutout.setAttribute("height", height + padding * 2);
      cutout.setAttribute("rx", i === 2 ? 10 : 15);
    });
    dragGuideShade.classList.add("is-visible");
  }

  function brightenBoardOnInput(element) {
    if (!dragLesson || (element.dataset.type !== "item" && element !== guideCells[1])) return;
    guideTouched = true;
    dragGuideShade.classList.remove("is-visible");
  }

  function refreshDragGuide() {
    clearDragGuide();
    if (!dragLesson || !guideReady || play.hidden || roundStatus() !== "active") return;
    const matchesLesson = ({ from, to }) => from.zone === "board" && R.check(state, from, to)?.kind === dragLesson.kind;
    const move = matchesLesson(dragLesson) ? dragLesson : R.actions(state).find(matchesLesson);
    if (!move) return;
    const source = cellElements.get(keyFor(move.from)).element;
    const target = cellElements.get(keyFor(move.to)).element;
    const bounds = [source, target].map((element) => element.getBoundingClientRect());
    const viewport = document.documentElement;
    if (bounds.some(({ width, height, left, right, top, bottom }) =>
      width < 16 || height < 16 || left < 0 || top < 0 ||
      right > viewport.clientWidth || bottom > viewport.clientHeight)) {
      if (feedback.classList.contains("guide-caption")) setFeedback("");
      return;
    }
    guideCells = [source, target];
    source.classList.add("guide-source");
    target.classList.add("guide-target");
    const area = dragGuide.parentElement.getBoundingClientRect();
    const [[x, y], [endX, endY]] = bounds.map(({ left, top, width, height }) =>
      [left + width / 2 - area.left, top + height / 2 - area.top]);
    dragGuide.style.setProperty("--guide-x", `${x}px`);
    dragGuide.style.setProperty("--guide-y", `${y}px`);
    dragGuide.style.setProperty("--guide-dx", `${endX - x}px`);
    dragGuide.style.setProperty("--guide-dy", `${endY - y}px`);
    dragGuide.hidden = false;
    if (!feedbackText.textContent) setFeedback("");
    else updateDragSpotlight();
  }

  function showMechanicIntro(key) {
    const [title, description] = mechanics[key];
    byId("mechanic-title").textContent = t(title);
    byId("mechanic-description").textContent = t(description);
    const art = byId("mechanic-art");
    const tokens = {
      ice: [["ice", snowflake]],
      lock: [["lock", lockIcon], ["key", keyIcon]],
      gift: [["hammer", mechanicImage("hammer").outerHTML], ["gift", mechanicImage("gift").outerHTML]],
      mystery: [["mystery", "<strong>?</strong>"]],
      wild: [["wild", makeTile({ wild: true }).innerHTML]],
    };
    tokens.frostKeys = [tokens.ice[0], tokens.lock[1]];
    tokens.hammerKey = [tokens.gift[0], tokens.lock[1]];
    tokens.twinReveal = [tokens.mystery[0], tokens.lock[1], tokens.mystery[0]];
    tokens.confluence = [tokens.ice[0], tokens.gift[1], tokens.wild[0]];
    art.replaceChildren(...tokens[key].map(([kind, graphic]) => {
      const token = document.createElement("span");
      token.className = `mechanic-token mechanic-${kind}`;
      token.innerHTML = graphic;
      return token;
    }));
    mechanicIntro.dataset.mechanic = key;
    mechanicIntro.showModal();
    byId("mechanic-continue").focus({ preventScroll: true });
    sparkBurst(art, 14, { stars: true, delay: 140, distance: 92, duration: 850 });
  }

  function playBoardEntry() {
    if (!effectsEnabled()) return;
    for (const stack of reserveRow.children) animateReserveFeed(stack, true);
    const panel = board.parentElement;
    for (const animation of panel.getAnimations()) animation.cancel();
    runEffect(panel, [{ opacity: 0 }, { opacity: 1 }], 450);
    runEffect(panel, [{ transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 480, easing: circOut });
    for (const { at, element } of cellElements.values()) {
      if (at.zone !== "board") continue;
      const delay = 180 + 40 * (at.col + state.rows - 1 - at.row);
      runEffect(element, [{ opacity: 0 }, { opacity: 1 }], { delay, duration: 400, fill: "backwards" });
      runEffect(element, [
        { transform: "scale(0)", easing: circOut },
        { transform: "scale(1.1)", offset: .293 },
        { transform: "scale(1)" },
      ], { delay, duration: 1000, fill: "backwards", easing: "ease-out" });
    }
  }

  function autoTarget(at) {
    const options = R.options(state, at);
    const first = (kind) => options.find((to) => R.check(state, at, to).kind === kind &&
      (kind !== "hold" || at.zone !== "hold"));
    return first("strike") || first("merge") || first("hold") || options.find((to) =>
      to.zone === "board" && !R.get(state, to) && (at.zone === "hold" || at.col !== to.col)) ||
      first("relocate");
  }

  function pick(at) {
    if (busy || mechanicIntro.open || roundStatus() !== "active") return;
    brightenBoardOnInput(cellElements.get(keyFor(at)).element);
    if (at.zone === "hold" && R.isHoldLocked(state, at.slot)) {
      openSlotAd(at.slot);
      return;
    }
    if (magnetArmed) {
      useMagnet(at);
      return;
    }
    const card = R.get(state, at);
    const frost = R.iceAt(state, at);
    if (card?.faceDown) {
      setFeedback(t("归类移走上下左右的邻牌，就能翻开这张问号牌"), "warn");
      return;
    }
    if (frost) {
      setFeedback(t("这一列还冻着，再收齐 {0} 类即可解冻", frost), "warn");
      return;
    }
    if (R.isLocked(state, card)) {
      const keys = R.locksRemaining(state, card);
      setFeedback(t(keys.length > 1 ? "需要 {0} 和 {1} 号钥匙" : "先把 {0} 号钥匙归入同类托盘", ...keys), "warn");
      return;
    }
    if (selected && tryPlacement(selected, at)) return;
    if (card?.giftGroup) {
      setFeedback(t("用锤子打开礼盒，取出里面的物品"), "warn");
      return;
    }
    if (R.same(selected, at)) {
      selected = null;
      setFeedback("");
    } else if (card && !card.cap) {
      const options = R.options(state, at);
      const needsChoice = card.hammerGroup && options.filter((to) => R.check(state, at, to).kind === "strike").length !== 1;
      if (quick && !card.wild && !needsChoice) {
        const target = autoTarget(at);
        if (target) {
          move(at, target);
          return;
        }
      }
      selected = at;
      const hint = card.wild ? t("选择一个托盘，万能牌会填入一格")
        : card.hammerGroup ? t(options.some(to => R.check(state, at, to).kind === "strike") ? "选择一个礼盒打开" : "先整理候补礼盒所在的列，也可以暂存锤子") : "";
      setFeedback(options.length ? hint : t("这张牌暂时没有去处"));
    } else if (selected) {
      const hammer = R.get(state, selected)?.hammerGroup;
      setFeedback(hammer && card?.cap ? t("把锤子移到礼盒上")
        : card?.cap ? t("找同一类物件的托盘") : t("这个位置不能落牌"), "warn");
    } else if (card?.cap) {
      setFeedback(t("先选一张{0}，再放入这个托盘", categoryName(card.color)));
    }
    renderSelection();
  }

  function tryPlacement(from, to) {
    if (busy || mechanicIntro.open || roundStatus() !== "active") return false;
    const action = R.placement(state, from, to);
    if (!action) return false;
    if (action.kind === "wrongTray") {
      const target = cellElements.get(keyFor(to)).element;
      const penalty = loseStar();
      saveRun();
      showPlacementError(target);
      playTone("wrong");
      setFeedback(isDaily() ? t("这是{0} · {1}", categoryName(R.get(state, from).color), t(penalty)) : t("托盘类别不匹配 · {0}", t(penalty)), "warn");
      pulse(28);
      if (!stars) {
        busy = true;
        selected = null;
        hint = null;
        renderSelection();
        settleAfterMove(effectsEnabled() ? 490 : 0);
      }
    } else {
      move(from, to);
    }
    return true;
  }

  function useHint() {
    if (busy || roundStatus() !== "active") return;
    const priorities = { strike: 0, merge: 1, hold: 2, relocate: 3 };
    const choices = R.actions(state).map((move) => ({ ...move, kind: R.check(state, move.from, move.to).kind }));
    choices.sort((a, b) => priorities[a.kind] - priorities[b.kind] ||
      Number(Boolean(b.kind === "strike" && hammerCache(b.from))) - Number(Boolean(a.kind === "strike" && hammerCache(a.from))));
    const suggestion = choices.find(({ from, to }) =>
      !R.get(state, from).wild || !R.apply(state, from, to)?.next.wildShortage);
    if (!suggestion) {
      setFeedback(t("暂时找不到合适的提示"), "warn");
      return;
    }
    openRewardAd(t("使用提示"), t("观看模拟广告，显示一组可行操作。"), () => {
      selected = null;
      magnetArmed = false;
      hint = suggestion;
      renderSelection();
      setFeedback(t("把标记 ① 的牌移到 ②"), "ok");
      playToolCue("hint");
    });
  }

  function rememberMove() {
    undoHistory = [...undoHistory.slice(1 - undoLimit), state];
  }

  function playToolCue(name) {
    const icon = byId(`prop-${name}`).querySelector(".prop-art");
    const rotation = name === "undo" ? -20 : name === "magnet" ? 15 : 0;
    runEffect(icon, [
      { transform: "scale(.7)" },
      { transform: `scale(1.15) rotate(${rotation}deg)`, offset: 150 / 350, easing: sine },
      { transform: "scale(1) rotate(0deg)" },
    ], { duration: 350, easing: sine });
    runEffect(byId("feedback"), [
      { opacity: .25, transform: "scale(.7)" },
      { opacity: 1, transform: "scale(1.05)", offset: 150 / 350, easing: sine },
      { opacity: 1, transform: "scale(1)" },
    ], { duration: 350, easing: sine });
  }

  function useUndo() {
    if (busy || roundStatus() !== "active") return;
    syncInventory();
    if (!inventory.undo) {
      openRefillAd("undo");
      return;
    }
    if (!undoHistory.length) return;
    breakChain();
    const previous = undoHistory.pop();
    const positions = spritePositions();
    inventory.undo--;
    state = { ...previous, lockedHolding: state.lockedHolding };
    selected = null;
    hint = null;
    magnetArmed = false;
    wildUndo = null;
    if (result.open) result.close();
    saveRun(true);
    render();
    setFeedback(t("已撤回上一次移动"), "ok");
    playToolCue("undo");
    busy = true;
    settleAfterMove(animateMove(positions, { action: { kind: "undo" }, refill: [], thawed: [], revealed: [] }));
  }

  function toggleMagnet() {
    if (busy || roundStatus() !== "active") return;
    syncInventory();
    if (!inventory.magnet) {
      openRefillAd("magnet");
      return;
    }
    magnetArmed = !magnetArmed;
    hint = null;
    selected = null;
    renderSelection();
    setFeedback(magnetArmed ? t("选择一个托盘，吸入当前可归类的同类牌") : "");
    if (magnetArmed) playToolCue("magnet");
  }

  function useMagnet(at) {
    syncInventory();
    if (!inventory.magnet) {
      magnetArmed = false;
      renderProps();
      openRefillAd("magnet");
      return;
    }
    const outcome = R.magnet(state, at);
    if (!outcome) {
      setFeedback(t("选择有同类牌可吸入的托盘"), "warn");
      return;
    }
    const previous = spritePositions();
    breakChain();
    const { merges } = outcome;
    const last = merges[merges.length - 1];
    rememberMove();
    busy = true;
    inventory.magnet--;
    magnetArmed = false;
    state = outcome.next;
    saveRun(true);
    render();
    const effects = {
      ...last,
      action: { kind: "magnet" },
      pieces: merges.map((merge) => merge.piece),
      refill: merges.flatMap((merge) => merge.refill),
      thawed: merges.flatMap((merge) => merge.thawed),
      revealed: merges.flatMap((merge) => merge.revealed),
      unlockedGroups: merges.map((merge) => merge.unlocked).filter(Boolean),
    };
    const destination = cellElements.get(keyFor(at)).element;
    const animationTime = animateMove(previous, effects, destination);
    if (last.completed) showCheer(destination, "good", "收齐一盘！");
    else playTone("complete");
    pulse(15);
    setFeedback(t("已吸入 {0} 张{1}", merges.length, categoryName(last.target.color)), "ok");
    playToolCue("magnet");
    settleAfterMove(animationTime);
  }

  function openSlotAd(slot) {
    cancelDrag();
    magnetArmed = false;
    hint = null;
    selected = null;
    renderSelection();
    openRewardAd(t("解锁暂存位"), t("观看模拟广告，解锁第 {0} 个暂存位。本局有效。", slot + 1), () => {
      state = { ...state, lockedHolding: state.lockedHolding & ~(1 << slot) };
      saveRun();
      render();
      const target = cellElements.get(keyFor(R.hold(slot))).element;
      target.focus({ preventScroll: true });
      traceCell(target, "merge", 420);
      sparkBurst(target, 5, { distance: 24 });
      setFeedback(t("暂存位 {0} 已解锁", slot + 1), "ok");
    });
  }

  function openRefillAd(name) {
    const label = t(toolNames[name]);
    openRewardAd(t("补充{0}", label), t("观看模拟广告，库存增加 1 个{0}。", label), () => {
      syncInventory();
      const added = inventory[name] === 0;
      if (added) {
        inventory[name] = 1;
        saveRun(true);
      }
      renderProps();
      if (added) setFeedback(t("{0}库存 +1", label), "ok");
    });
  }

  function openRewardAd(title, message, grant) {
    if (adDialog.open) return;
    cancelDrag();
    const playAd = byId("ad-play");
    playAd.disabled = false;
    byId("ad-title").textContent = title;
    byId("ad-text").textContent = message;
    playAd.onclick = () => {
      playAd.disabled = true;
      byId("ad-text").textContent = t("模拟广告播放中…");
      const current = round;
      adTimer = setTimeout(() => {
        if (!adDialog.open || round !== current) return;
        adDialog.close();
        grant();
      }, 2000);
    };
    adDialog.showModal();
  }

  function spritePositions() {
    const tiles = new Map();
    for (const el of document.querySelectorAll(".cell .tile")) {
      tiles.set(el.dataset.cardId, el.parentElement.getBoundingClientRect());
    }
    const reserve = new Map();
    const decks = [];
    const stacks = reserveRow.children;
    state.queues.forEach((queue, col) => {
      const front = stacks[col].querySelector(".reserve-preview");
      if (!front) return;
      const origin = front.getBoundingClientRect();
      decks[col] = { origin, head: queue[0].id, depth: queue.length };
      for (const card of queue) reserve.set(card.id, origin);
    });
    return { tiles, reserve, decks };
  }

  function animateReserveFeed(stack, entering = false) {
    const preview = stack.querySelector(".reserve-preview");
    if (!preview) return 0;
    const start = entering
      ? "translateY(calc(-1 * (var(--edge-index) * var(--reserve-edge-height) + var(--reserve-face-height))))"
      : "translateY(calc(var(--reserve-edge-height) - var(--reserve-face-height)))";
    const slide = entering ? 215 : 155;
    const turn = 170;
    const timing = { duration: slide, easing: "ease-out", fill: "backwards" };
    if (entering) {
      for (const back of stack.querySelectorAll(".card-back")) {
        const tucked = "translateY(calc(-1 * (var(--edge-index) + 1) * var(--reserve-edge-height)))";
        runEffect(back, [{ transform: tucked }, { transform: "none" }], timing);
      }
    }
    runEffect(preview, [{ transform: start }, { transform: "none" }], timing);
    const flipTiming = { delay: slide, duration: turn, fill: "backwards", easing: "ease-in-out" };
    runEffect(preview.firstElementChild, [
      { opacity: 0, transform: "perspective(300px) rotateX(-90deg)" },
      { opacity: 0, transform: "perspective(300px) rotateX(-90deg)", offset: .49 },
      { opacity: 1, transform: "perspective(300px) rotateX(-89deg)", offset: .5 },
      { opacity: 1, transform: "none" },
    ], flipTiming);
    runEffect(preview.lastElementChild, [
      { opacity: 1, transform: "none" },
      { opacity: 1, transform: "perspective(300px) rotateX(89deg)", offset: .49 },
      { opacity: 0, transform: "perspective(300px) rotateX(90deg)", offset: .5 },
      { opacity: 0 },
    ], flipTiming);
    return slide + turn;
  }

  function animateRefill(tile, before, after, delay, turnOver) {
    const dx = before.x + (before.width - after.width) / 2 - after.x;
    const dy = before.bottom - after.bottom;
    const clip = Math.max(0, 100 * (1 - before.height / after.height));
    tile.classList.add("dealing");
    const origin = `translate(${dx}px,${dy}px)`;
    const slice = `inset(${clip}% 0 0)`;
    const dealFrames = [{ transform: origin, clipPath: slice }];
    const duration = turnOver ? 495 : 325;
    // Two cards can fall from one lane on a single merge or thaw. Reveal the
    // second at the outlet before its flight, just like a waiting preview.
    let back;
    if (turnOver) {
      back = document.createElement("span");
      back.className = "reserve-backface";
      tile.append(back);
      runEffect(back, [
        { opacity: 1 }, { opacity: 1, offset: .49 },
        { opacity: 0, offset: .5 }, { opacity: 0 },
      ], { delay, duration: 170, fill: "backwards" });
      tile.style.transformOrigin = `center ${100 - (100 - clip) / 2}%`;
      dealFrames.push(
        { transform: origin + " scaleY(.035)", clipPath: slice, offset: 85 / duration },
        { transform: origin, clipPath: slice, offset: 170 / duration },
      );
    }
    dealFrames.push(
      { transform: "translateY(4px)", clipPath: "inset(0)", offset: .88 },
      { transform: "translateY(0)", clipPath: "inset(0)" },
    );
    const movement = tile.animate(dealFrames, { duration, delay, fill: "backwards", easing: turnOver ? "linear" : "cubic-bezier(.47,.1,.58,1)" });
    const cleanUp = () => {
      tile.classList.remove("dealing");
      tile.style.removeProperty("transform-origin");
      back?.remove();
    };
    movement.finished.then(cleanUp, cleanUp);
    return duration + delay;
  }

  function clearTray(destination, target, impact) {
    const r = destination.getBoundingClientRect();
    const fx = document.createElement("div");
    fx.className = "tray-clear";
    fx.setAttribute("aria-hidden", "true");
    Object.assign(fx.style,{left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"});
    fx.style.setProperty("--card-width",r.width+"px");
    const tray = makeTile({...target,count:target.cap});
    fx.append(tray);
    play.append(fx);
    const pop = impact+62;
    runEffect(tray, [
      {transform:"scale(1)"}, {transform:"scale(.92)",offset:.26},
      {transform:"scale(1.13)",filter:"brightness(1.32)",offset:.58},
      {transform:"scale(.15) rotate(9deg)",filter:"brightness(1.8)",opacity:0}
    ], {delay:impact-120,duration:252,fill:"backwards",easing:"ease-in-out"},()=>tray.remove());
    for (const [name,end] of [["ring","scale(1.65)"],["star","rotate(42deg) scale(.15)"]]) {
      const flash = document.createElement("span");
      flash.className="clear-"+name;
      fx.append(flash);
      runEffect(flash, [
        {opacity:0,transform:"scale(.18)"},
        {opacity:1,transform:name==="ring"?"scale(.74)":"scale(1.14)",offset:.29},
        {opacity:.84,transform:name==="ring"?"scale(1.14)":"rotate(18deg) scale(.83)",offset:.55},
        {opacity:0,transform:end}
      ],{duration:395,delay:pop-55,fill:"backwards",easing:"ease-out"},()=>flash.remove());
    }
    const reach = Math.min(102,r.width*1.18);
    sparkBurst(fx,12,{delay:pop-40,distance:reach,stars:true,duration:530});
    sparkBurst(fx,9,{delay:pop-24,distance:reach*.93,duration:465});
    setTimeout(()=>fx.remove(),pop+560);
    playTone("tray",pop/1000);
  }

  function animateMove(previous, detail, destination) {
    if (!effectsEnabled()) {
      if (detail.completed && !detail.next?.wildShortage) playTone("tray");
      return 0;
    }
    const kind = detail.action.kind;
    const undo = kind === "undo";
    let animationTime = undo ? 267 : 175;
    for (const [col, deck] of previous.decks.entries()) {
      if (deck && state.queues[col].length < deck.depth) {
        animationTime = Math.max(animationTime, animateReserveFeed(reserveRow.children[col]));
      }
    }
    const refill = new Map(detail.refill.map((id, i) => [id, i]));
    for (const el of document.querySelectorAll(".cell .tile")) {
      const id = el.dataset.cardId;
      const after = el.parentElement.getBoundingClientRect();
      const at = cellElements.get(el.parentElement.dataset.cell)?.at;
      const deck = previous.decks[at?.col];
      const reserve = refill.has(id) && (deck?.origin ?? previous.reserve.get(id));
      if (reserve) {
        animationTime = Math.max(animationTime, animateRefill(el, reserve, after, Math.min(refill.get(id) * 42, 84), deck && id !== deck.head));
        continue;
      }
      const before = previous.tiles.get(id);
      if (!before) {
        if (undo) runEffect(el, [
          { opacity: .2, transform: "scale(.72)" },
          { opacity: 1, transform: "scale(1.05)", offset: .65 },
          { transform: "scale(1)" },
        ], { duration: 267, easing: circOut });
        continue;
      }
      const dx = before.x - after.x;
      const dy = before.y - after.y;
      if (dx || dy) runEffect(el, [
        { transform: `translate(${dx}px,${dy}px)` },
        { transform: "translate(0,0)" },
      ], { duration: undo ? 267 : 170, easing: undo ? sine : "cubic-bezier(.23,.82,.3,1)" });
    }
    if (["merge", "strike", "magnet"].includes(kind)) {
      const after = destination.getBoundingClientRect();
      const magnet = kind === "magnet";
      for (const [i, piece] of (detail.pieces ?? [detail.piece]).entries()) {
        const before = previous.tiles.get(piece.id) ?? (magnet && previous.reserve.get(piece.id));
        if (!before) continue;
        const dust = makeTile(piece);
        dust.classList.add("fly");
        Object.assign(dust.style, { width: `${before.width}px`, height: `${before.height}px`,
          top: `${before.top}px`, left: `${before.left}px` });
        document.body.append(dust);
        const dx = after.x + after.width / 2 - before.x - before.width / 2;
        const dy = after.y + after.height / 2 - before.y - before.height / 2;
        const path = [{ transform: "scale(.91)", opacity: .96 }];
        if (magnet) path.push({
          transform: `translate(${dx * .34}px,${dy * .35 - 19}px) rotate(-12deg) scale(.83)`, opacity: 1, offset: .4,
        });
        path.push({ transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 });
        const duration = magnet ? 320 : 165;
        const delay = magnet ? Math.min(i * 45, 180) : 0;
        runEffect(dust, path, { duration, delay, fill: "backwards", easing: magnet ? sine : "ease-in" }, () => dust.remove());
        animationTime = Math.max(animationTime, duration + delay);
      }
    }
    if (detail.completed && !detail.next?.wildShortage) {
      const impact = kind === "magnet" ? animationTime : 165;
      clearTray(destination, detail.target, impact);
      // Only hold the result dialog. Sparkles never block the next move.
      if (roundStatus() !== "active") animationTime = Math.max(animationTime, impact+440);
    } else if ((kind === "merge" || kind === "magnet") && !detail.next?.wildShortage) {
      const delay = kind === "magnet" ? Math.max(33, animationTime - 160) : 33;
      traceCell(destination, kind, 470, delay);
      sparkBurst(destination, 6,
        { delay: delay + 83, distance: 27, duration: 483, stars: true });
      const halo = document.createElement("span");
      halo.className = "sort-halo";
      halo.setAttribute("aria-hidden", "true");
      destination.append(halo);
      runEffect(halo, [
        { opacity: 0, transform: "scale(.95)" },
        { opacity: 1, transform: "scale(.95)", offset: 72 / 950 },
        { opacity: .9, transform: "scale(1.05)", offset: 203 / 950 },
        { opacity: 0, transform: "scale(1.05)", offset: 867 / 950 },
        { opacity: 0, transform: "scale(1)" },
      ], { delay, duration: 950, fill: "backwards", easing: sine }, () => halo.remove());
    }
    for (const col of detail.thawed) {
      const slot = cellElements.get(keyFor(R.board(col, state.rows - 1))).element;
      slot.classList.add("thawed");
      setTimeout(() => slot.classList.remove("thawed"), 330);
    }
    for (const group of detail.unlockedGroups ?? (detail.unlocked ? [detail.unlocked] : [])) {
      for (const tile of board.querySelectorAll(`[data-lock-groups~="${group}"]`)) {
        tile.classList.add("unlocked");
      }
    }
    if (detail.openedGift) {
      const item = [...document.querySelectorAll(".cell .tile")].find(tile => tile.dataset.cardId === detail.target.id);
      if (item) {
        const wrapping = makeTile(detail.target);
        item.append(wrapping);
        runEffect(wrapping, [
          { opacity: 1, transform: "none" },
          { opacity: 1, transform: "scale(.92) rotate(-5deg)", offset: .4 },
          { opacity: 0, transform: "translateY(-12%) scale(1.12) rotate(6deg)" },
        ], { duration: 285, easing: "ease-out" }, () => wrapping.remove());
        sparkBurst(item.parentElement, 8, { delay: 115, stars: true });
        animationTime = Math.max(animationTime, 285);
      }
    }
    if (detail.revealed.length) {
      const revealed = new Set(detail.revealed);
      for (const tile of board.querySelectorAll(".tile")) {
        if (revealed.has(tile.dataset.cardId)) tile.classList.add("revealed");
      }
    }
    return animationTime;
  }

  function move(from, to) {
    if (busy || roundStatus() !== "active") return;
    const detail = R.apply(state, from, to);
    if (!detail) {
      setFeedback(t("这个位置放不下"), "warn");
      return;
    }
    if (!testing && !isDaily()) rankStore.activity();
    const previous = spritePositions();
    const sourceEl = cellElements.get(keyFor(from)).element;
    const destination = cellElements.get(keyFor(to)).element;
    const sorting = detail.action.kind === "merge" && !detail.next.wildShortage;
    const praise = sorting && !clutchShown && (detail.next.collected === detail.next.goal && detail.next.steps === 0 ?
      "最后一步通关！" : detail.unlocked && detail.thawed.length ? "一手解锁破冰！" :
        R.isClutchMerge(state, detail, from, to) ? "关键归类！" : "");
    busy = true;
    selected = null;
    hint = null;
    if (from.zone === "board" && detail.action.kind === dragLesson?.kind) {
      if (!testing) {
        seenDragGuides.add(stage);
        saveLocal(dragGuideKey, [...seenDragGuides]);
      }
      dragLesson = null;
      clearDragGuide();
    }
    if (detail.next.wildShortage) {
      wildUndo = { state };
      loseStar();
    } else rememberMove();
    state = detail.next;
    saveRun();
    render();
    const animationTime = animateMove(previous, detail, destination);
    if (sourceEl === document.activeElement && sourceEl.dataset.type !== "item") {
      destination.focus({ preventScroll: true });
    }
    const success = detail.completed || detail.unlocked || detail.openedGift || detail.revealed.length;
    const wrong = detail.next.wildShortage;
    if (wrong) showPlacementError(destination);
    encourage(detail, from, sorting, praise, destination);
    if (wrong || !detail.completed) playTone(wrong ? "wrong" : praise ? "clutch" : success ? "complete" : detail.action.kind);
    pulse(wrong ? 28 : praise ? 22 : success ? 15 : 8);
    const messages = [];
    if (praise) messages.push(t(praise));
    if (detail.openingTray) messages.push(t("暂存后带出可用托盘"));
    if (detail.unlocked) messages.push(t("已打开 {0} 号锁", detail.unlocked));
    if (detail.openedGift) messages.push(t("礼盒已打开 · 把露出的物品放进同类托盘"));
    if (detail.revealed.length) messages.push(t("翻开 {0} 张问号牌", detail.revealed.length));
    if (detail.piece.wild && sorting && !detail.completed) {
      messages.push(t("万能牌填入{0}托盘一格", categoryName(detail.target.color)));
    }
    if (detail.thawed.length) {
      messages.push(t("第 {0} 列解冻，候补恢复", detail.thawed.map((col) => col + 1).join(language === "en" ? ", " : "、")));
    } else if (detail.completed) {
      messages.push(`${t("收齐{0} ✓", categoryName(detail.target.color))}${state.ice?.some(Boolean) ? " · " + t("冰层 −1") : ""}`);
    }
    setFeedback(wrong ? t("万能牌放错了") :
      messages.join(" · ") || t(detail.action.cost ? "−1 步" : "暂存位之间移动免费"),
    wrong ? "warn" : success || sorting ? "ok" : "");
    settleAfterMove(wrong ? Math.max(animationTime, 490) :
      praise && detail.next.collected === detail.next.goal ? Math.max(animationTime, 600) : animationTime);
  }

  function settleAfterMove(animationTime) {
    const current = round;
    const settle = () => {
      if (round !== current) return;
      busy = false;
      const status = roundStatus();
      if (status !== "active") showResult(status);
    };
    if (animationTime) setTimeout(settle, animationTime);
    else settle();
  }

  function showResult(status) {
    breakChain();
    const won = status === "won";
    const shortage = status === "shortage";
    if (won && !testing && !isDaily() && !winReward) {
      winReward = rankStore.reward(stage, stars);
    }
    result.dataset.won = won;
    byId("result-mark").textContent = "✓";
    byId("result-mark").hidden = !won;
    byId("result-mascot").hidden = !won;
    byId("result-confetti").hidden = !won;
    byId("result-sad").hidden = won;
    const allDone = won && !testing && rankStore.progress().cleared === levels.length;
    const title = t(won && preview !== null ? "试玩完成！" : won && isDaily() ? "每日挑战完成！" : allDone ? "全部通关！" : won ? testing ? "测试完成" : "整理完成！"
      : status === "carrots" ? "胡萝卜耗尽了" : shortage ? "万能牌放错了" : status === "deadlock" ? "棋盘卡住了" : "步数用完了");
    const message = won ? (state.steps === 0 ? t("最后一步完成整理！") : t("已整理 {0} 类，剩余 {1} 步。", state.goal, state.steps))
      : status === "carrots" ? t("胡萝卜已经用完，复活后可以继续整理。")
        : shortage ? t("万能牌放进了不合适的托盘，剩下的牌填不满所有托盘。")
        : status === "deadlock" ? t("当前没有可归并或有效挪动的牌。")
          : R.oneMoveShort(state) ? t("只差 1 步就能整理完。") : t("还差 {0} 类物品待整理。", state.goal - state.collected);
    byId("result-title").textContent = title;
    byId("result-text").textContent = message;
    byId("result-reward").hidden = !won;
    const points = byId("result-points");
    points.hidden = !won || testing || !winReward?.accepted || winReward.before.ended;
    if (won) {
      drawCarrots(byId("result-stars"), t("{0} / {1} 根胡萝卜", stars, starCapacity));
      byId("earned-stars").textContent = isDaily() ? t("剩余 {0} 根胡萝卜", stars) : testing ? t("本关剩余 {0} 根胡萝卜 · 测试成绩", stars) :
        winReward.accepted ? t("获得 {0} 根胡萝卜", winReward.awarded) : t("本关奖励已领取");
      if (!points.hidden) points.textContent = rankFormula(winReward);
    }
    setFeedback(`${title} · ${message}`, won ? "ok" : "warn");
    byId("result-actions").hidden = won;
    result.showModal();
    if (!won) {
      const initial = withHoldingSlots(R.prepare(currentLevel()));
      const checkpoints = [wildUndo?.state, ...undoHistory.slice().reverse(), initial].filter(Boolean);
      const recovery = R.revive(state, checkpoints, status === "carrots");
      const revive = byId("result-revive");
      const benefit = t(recovery?.rewound ? "回到可操作的牌面 · 补满胡萝卜并加 5 步" : "补满胡萝卜 · 加 5 步");
      byId("revive-benefit").textContent = benefit;
      renderStreakRisk("streak-risk", !!recovery);
      revive.disabled = !recovery;
      revive.onclick = () => openRewardAd(t("复活继续"), benefit, () => reviveRound(recovery));
      byId("result-restart").onclick = () => loadLevel(stage, testing, true);
      revive.focus({ preventScroll: true });
      runEffect(byId("result-sad").firstElementChild, [
        { opacity: .15, transform: "translateY(9px) scale(.9)" },
        { opacity: 1, transform: "translateY(-3px) rotate(-3deg) scale(1.03)", offset: .63 },
        { transform: "none" },
      ], { duration: 480, easing: circOut });
      return;
    }
    byId("result-title").focus();
    const duration = playWinEffects();
    const current = round;
    setTimeout(() => {
      if (round !== current || !result.open) return;
      result.close();
      if (isDaily() && preview===null && dailyDay===daily.dateKey()) {
        openStamps(true);
        showHome();
      } else if (winReward?.accepted) openRanking(winReward);
      else showHome();
    }, duration);
  }

  function playWinEffects() {
    if (!effectsEnabled()) return 1150;
    const image = byId("result-mascot").firstElementChild;
    const duration = starCapacity > 3 ? 867 : 1100;
    const entrance = runEffect(image, [
      { opacity: 0, transform: "translateY(22%) scale(.71)" },
      { opacity: 1, transform: "translateY(-8%) rotate(-4deg) scale(1.1)", offset: .38, easing: sine },
      { opacity: 1, transform: "translateY(3%) rotate(2deg) scale(.96)", offset: .67 },
      { opacity: 1, transform: "none" },
    ], { duration, easing: circOut });
    const current = round;
    entrance.finished.then(() => {
      if (current !== round || !result.open) return;
      runEffect(image, [
        { transform: "none" }, { transform: "translateY(-3%) rotate(1deg) scale(.985,1.02)" },
        { transform: "none" },
      ], { duration: 3200, easing: sine });
    }, () => {});
    const particles = byId("result-confetti");
    particles.replaceChildren();
    sparkBurst(particles, 25, { delay: 450, distance: 102, duration: 1120 });
    sparkBurst(particles, 10, { delay: 505, distance: 73, duration: 865 });
    for (const [i, icon] of [...byId("result-stars").children].entries()) {
      runEffect(icon, [
        { opacity: 0, transform: "translateY(12px) scale(.48)" },
        { opacity: 1, transform: "translateY(-3px) scale(1.14)", offset: .65 },
        { opacity: 1, transform: "none" },
      ], { duration: 350, delay: 440 + i * 70, fill: "backwards", easing: circOut });
    }
    if (!byId("result-points").hidden) runEffect(byId("result-points"), [
      { opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" },
    ], { duration: 265, delay: 850, fill: "backwards", easing: circOut });
    return 1983;
  }

  function reviveRound(recovery) {
    breakChain();
    if (!recovery || !result.open || roundStatus() === "active") return;
    const positions = spritePositions();
    state = recovery.next;
    stars = starCapacity;
    selected = null;
    hint = null;
    magnetArmed = false;
    wildUndo = null;
    undoHistory = [];
    result.close();
    saveRun();
    render();
    setFeedback(t("已复活 · 胡萝卜已补满，继续整理吧！"), "ok");
    playTone("revive");
    pulse(18);
    const meter = byId("star-meter");
    sparkBurst(meter, 8, { stars: true, distance: 28 });
    runEffect(meter, [{ transform: "scale(.85)" }, { transform: "scale(1.15)", offset: .55 }, { transform: "scale(1)" }],
      { duration: 375, easing: circOut });
    byId("stage-name").focus({ preventScroll: true });
    if (!recovery.rewound) return;
    busy = true;
    settleAfterMove(animateMove(positions, { action: { kind: "undo" }, refill: [], thawed: [], revealed: [] }));
  }

  // Give each rival a consistent identity even when their position changes.
  const rivalFrames = ["sprout", "moon", "honey", "bloom", "mint", "frost", "sky",
    "berry", "bunny", "tide", "peach", "lilac", "rose", "aurora", "mint", "sky", "bloom", "peach", "honey"];

  function refreshPlayerIdentity() {
    updateHomeAvatar();
    for (const portrait of ranking.querySelectorAll('[aria-current="true"] .rank-avatar, #rank-current .rank-avatar')) {
      drawAvatar(portrait, avatar, avatarFrame);
    }
    for (const name of ranking.querySelectorAll('[aria-current="true"] .rank-name')) {
      name.textContent = rankName({ index: 0, name: "你" });
    }
    const pinned = ranking.querySelector(".rank-nickname");
    if (pinned) pinned.textContent = nickname || t("你");
  }

  function rankAvatar(entry) {
    const portrait = document.createElement("span");
    portrait.className = "rank-avatar";
    if (entry.index === 0) drawAvatar(portrait, avatar, avatarFrame);
    else drawAvatar(portrait, animalAvatars[entry.index % animalAvatars.length],
      rivalFrames[(entry.index - 1) % rivalFrames.length]);
    return portrait;
  }

  function rankName(entry) {
    if (entry.index !== 0) return entry.name;
    return nickname ? t("{0}（你）", nickname) : t(entry.name);
  }

  function rankPoints(points) {
    const score = document.createElement("strong");
    score.className = "rank-points";
    score.innerHTML = carrot;
    const value = document.createElement("span");
    value.className = "rank-score-value";
    score.append(value);
    updateRankPoints(score, points);
    return score;
  }

  function updateRankPoints(score, points) {
    score.querySelector(".rank-score-value").textContent = points;
    score.setAttribute("aria-label", t("{0} 榜单积分", points));
  }

  function rankFormula({ awarded, multiplier, points }) {
    return t("{0} 根胡萝卜 × {1} = {2} 榜单积分", awarded, multiplier, points);
  }

  function campaignStreak(period = rankStore.timing()) {
    const last = period.ended ? 0 : rankStore.progress(period.start).lastMultiplier;
    const max = window.CardRanking.maxMultiplier;
    // The fourth win unlocks ×5. Only a win scored at ×5 lights the flame.
    return { multiplier: Math.min(max, last + 1), lit: last === max };
  }

  function renderHomeStreak(finished) {
    const bar = byId("home-streak");
    const period = rankStore.timing();
    bar.hidden = finished || period.ended;
    const { multiplier, lit } = campaignStreak(period);
    bar.classList.toggle("on-fire", !bar.hidden && lit);
    if (bar.hidden) return;
    bar.setAttribute("aria-label", t("下一关倍率 ×{0}", multiplier));
    bar.querySelector("ol").replaceChildren(...Array.from({length:window.CardRanking.maxMultiplier}, (_,i)=>{
      const item = document.createElement("li");
      item.textContent = "×"+(i+1);
      if (i < multiplier) item.className = i+1 === multiplier ? "current" : "reached";
      return item;
    }));
  }

  function renderStreakRisk(id, canRevive = false) {
    const risk = byId(id);
    const multiplier = testing || isDaily() ? 1 : campaignStreak().multiplier;
    risk.hidden = multiplier <= 1;
    if (risk.hidden) return;
    const badge = document.createElement("strong");
    badge.textContent = "×"+multiplier+" → ×1";
    const message = document.createElement("span");
    message.textContent = t("重新开始将中断连胜");
    if (canRevive) message.append(document.createElement("br"), t("复活可保留连胜"));
    risk.replaceChildren(badge, message);
  }

  let displayedScores;
  const scoreKey = board => [board.nextMultiplier, ...board.entries.map(e => e.index + "/" + e.score)].join(",");
  function renderRankScore(snapshot) {
    displayedScores = scoreKey(snapshot);
    byId("rank-goal").textContent = t("本期达到 {0} 分并排在第一，就能保住冠军直到结算。", snapshot.goal);
    const self = snapshot.entries[snapshot.rank - 1];
    const label = document.createElement("span");
    label.className = "rank-nickname";
    label.textContent = nickname || t("你");
    byId("rank-current").replaceChildren(rankAvatar(self), label, rankPoints(snapshot.playerPoints));
  }

  function renderPodium(snapshot) {
    closeRankGift();
    byId("rank-podium").replaceChildren(...snapshot.entries.slice(0, 3).map((entry, i) => {
      const place = document.createElement("li");
      place.dataset.place = i + 1;
      if (entry.index === 0) place.setAttribute("aria-current", "true");
      const medal = document.createElement("span");
      medal.className = "rank-medal";
      medal.textContent = i + 1;
      medal.setAttribute("aria-label", t("第 {0} 名", i + 1));
      const name = document.createElement("strong");
      name.className = "rank-name";
      name.textContent = rankName(entry);
      const gift = document.createElement("button");
      gift.type = "button";
      gift.className = "rank-gift";
      gift.setAttribute("aria-label", t("查看第 {0} 名奖励", i + 1));
      gift.setAttribute("aria-controls", rankGiftPreview.id);
      gift.setAttribute("aria-expanded", "false");
      const image = document.createElement("img");
      image.src = themeImage("christmas", ["b", "b-1", "b-2"][i]);
      image.alt = "";
      gift.append(image);
      gift.addEventListener("click", () => showRankGift(gift, i + 1, snapshot.endsAt));
      place.append(medal, rankAvatar(entry), name, gift, rankPoints(entry.score));
      return place;
    }));
  }

  function closeRankGift() {
    byId("rank-podium").querySelector('[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
    rankGiftPreview.hidden = true;
  }

  function showRankGift(button, place, endsAt) {
    const expanded = button.getAttribute("aria-expanded") === "true";
    closeRankGift();
    if (expanded) return;
    button.setAttribute("aria-expanded", "true");
    rankGiftPreview.dataset.place = place;
    byId("rank-gift-title").textContent = t("第 {0} 名奖励", place);
    byId("rank-gift-items").replaceChildren(...prizeItems(window.CardRanking.prizesFor(place, endsAt)));
    rankGiftPreview.hidden = false;
  }

  function prizeItems(prizes) {
    return prizes.map(([type, count]) => {
      const item = document.createElement("li");
      const name = type === "champion" ? frameChoices.get(type) : toolNames[type];
      const icon = type === "champion" ? document.createElement("span") : byId(`prop-${type}`).querySelector("img").cloneNode();
      if (type === "champion") {
        icon.className = "prize-frame-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.textContent = "★";
      }
      const label = document.createElement("strong");
      label.textContent = t("{0} ×{1}", t(name), count);
      item.append(icon, label);
      return item;
    });
  }

  function renderRankRows(list, snapshot, moving = false) {
    const start = moving ? 0 : 3;
    list.replaceChildren(...snapshot.entries.slice(start).map((entry, i) => {
      const row = document.createElement("li");
      const position = document.createElement("span");
      position.className = "rank-position";
      position.textContent = start + i + 1;
      const name = document.createElement("span");
      name.className = "rank-name";
      name.textContent = rankName(entry);
      if (entry.index === 0) row.setAttribute("aria-current", "true");
      row.append(position, rankAvatar(entry), name, rankPoints(entry.score));
      return row;
    }));
  }

  function scrollForRank(list, row, anchor = 0.5) {
    if (!row) return 0;
    const desired = row.offsetTop + row.offsetHeight / 2 - list.clientHeight * anchor;
    return Math.max(0, Math.min(list.scrollHeight - list.clientHeight, desired));
  }

  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function creditRankCarrots(list, reward) {
    if (!reward.points) return;
    const pinned = byId("rank-current").querySelector(".rank-points");
    const podium = byId("rank-podium").querySelector('[aria-current="true"] .rank-points');
    const target = list.querySelector('[aria-current="true"] .rank-points') ?? podium ?? pinned;
    const source = byId("ranking-title").getBoundingClientRect();
    const bounds = target.getBoundingClientRect();
    const dx = bounds.x + bounds.width / 2 - source.x - source.width / 2;
    const dy = bounds.y + bounds.height / 2 - source.y - source.height / 2;
    const count = Math.min(6, reward.points);
    const fly = Array.from({ length: count }, async (_, i) => {
      const token = document.createElement("span");
      token.className = "rank-flying-carrot";
      token.innerHTML = carrot;
      Object.assign(token.style, { left: `${source.x + source.width / 2}px`, top: `${source.y + source.height / 2}px` });
      ranking.append(token);
      const spread = (i - (count - 1) / 2) * 11;
      const pose = (x, y, scale, angle) =>
        `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(${angle}deg) scale(${scale})`;
      const appear = 140 + i * 33;
      const scatterAt = appear + 90;
      const takeoff = 690 + i * 60;
      const pathLength = 567;
      const timing = { delay: appear, duration: takeoff + pathLength - appear, fill: "both" };
      const offset = (ms) => (ms - appear) / timing.duration;
      try {
        await runEffect(token, [
          { transform: pose(0, 0, .35, 0), opacity: 0 },
          { transform: pose(0, 0, .8, 0), opacity: 1, offset: offset(appear + 33) },
          { transform: pose(0, 0, .8, 0), offset: offset(Math.max(appear + 34, scatterAt)), easing: circOut },
          { transform: pose(spread, -22 - i % 3 * 7, 1.05, i * 9 - 20), offset: offset(scatterAt + 216) },
          { transform: pose(spread, -22 - i % 3 * 7, 1.05, i * 9 - 20), offset: offset(takeoff), easing: sine },
          { transform: pose(dx * .58 - 9, dy * .43 - 25, .85, 16), offset: offset(takeoff + pathLength * .43), easing: sine },
          { transform: pose(dx, dy, .42, 0), opacity: .92 },
        ], timing).finished;
        if (!rankVisible()) return;
        const points = reward.before.playerPoints + Math.round(reward.points * (i + 1) / count);
        updateRankPoints(target, points);
        if (target !== pinned) updateRankPoints(pinned, points);
        if (podium && podium !== target) updateRankPoints(podium, points);
      } finally {
        token.remove();
      }
    });
    await Promise.allSettled(fly);
    if (!rankVisible()) return;
    updateRankPoints(target, reward.after.playerPoints);
    runEffect(target, [{ transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 240, easing: circOut });
  }

  function easeRankProgress(value) {
    const progress = Math.max(0, Math.min(1, value));
    return progress * progress * (3 - 2 * progress);
  }

  function animateRankRise(list, before, after) {
    const rise = before.rank - after.rank;
    const player = list.querySelector('[aria-current="true"]');
    const rows = new Map(before.entries.map((entry, i) => [entry.index, list.children[i]]));
    const origins = new Map([...rows.values()].map((row) => [row, row.offsetTop]));
    const startScroll = list.scrollTop;
    const ordered = after.entries.map((entry) => rows.get(entry.index));
    list.replaceChildren(...ordered);

    const playerOffset = origins.get(player) - player.offsetTop;
    // Each row yields its spot as the player travels through that part of the list.
    const passed = ordered.slice(after.rank, before.rank).map((row, i) => {
      const crossing = (rise - i) / rise;
      return {
        row,
        rank: after.rank + i + 1,
        offset: origins.get(row) - row.offsetTop,
        start: crossing - 0.9 / rise,
        end: crossing,
      };
    });
    const endScroll = scrollForRank(list, player, 0.34);
    ranking.dataset.phase = "climbing";
    let displayedRank = before.rank;

    function draw(progress) {
      player.style.transform = `translateY(${playerOffset * (1 - progress)}px)`;
      list.scrollTop = startScroll + (endScroll - startScroll) * progress;
      const playerRank = Math.round(before.rank - rise * progress);
      for (const { row, rank, offset, start, end } of passed) {
        const slide = easeRankProgress((progress - start) / (end - start));
        row.style.transform = `translateY(${offset * (1 - slide)}px)`;
        if (playerRank !== displayedRank) row.firstElementChild.textContent = rank > playerRank ? rank : rank - 1;
      }
      if (playerRank !== displayedRank) {
        player.firstElementChild.textContent = playerRank;
        displayedRank = playerRank;
      }
    }

    draw(0);
    return new Promise((resolve) => {
      const duration = Math.min(3000, 1000 + 50 * rise);
      const start = performance.now();
      const frame = (now) => {
        const time = (now - start) / duration;
        draw(easeRankProgress(time));
        if (time < 1 && rankVisible()) {
          requestAnimationFrame(frame);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async function replayRanking(list, reward) {
    const { before, after } = reward;
    const rise = before.rank - after.rank;
    const animated = effectsEnabled();
    const moveRow = rise > 0 && animated;
    if (animated) {
      await creditRankCarrots(list, reward);
      if (!rankVisible()) return;
    }
    if (moveRow) {
      list.setAttribute("aria-busy", "true");
      const player = list.querySelector('[aria-current="true"]');
      const lift = runEffect(player, [{ scale: "1" }, { scale: "1.025" }], { duration: 300, fill: "forwards", easing: sine });
      await pause(300);
      if (!rankVisible()) return;
      await animateRankRise(list, before, after);
      lift?.cancel();
      list.removeAttribute("aria-busy");
      if (!rankVisible()) return;
    }
    renderRankRows(list, after);
    renderPodium(after);
    renderRankScore(after);
    ranking.dataset.phase = rise > 0 ? "arrived" : "";
    const player = list.querySelector('[aria-current="true"]');
    list.scrollTop = scrollForRank(list, player, moveRow ? 0.34 : 0.5);
    if (moveRow && after.rank <= 3) {
      const podiumAvatar = byId("rank-podium").querySelector('[aria-current="true"] .rank-avatar');
      runEffect(podiumAvatar, [
        { transform: "translateY(28px) scale(.9)", opacity: .35 },
        { transform: "translateY(-9px) scale(1.2)", opacity: 1, offset: 400 / 734 },
        { transform: "translateY(-9px) scale(1.2)", offset: 467 / 734 },
        { transform: "translateY(0) scale(.95)", offset: 567 / 734 },
        { transform: "scale(1)" },
      ], { duration: 734, easing: circOut });
    }
    setTimeout(() => {
      if (rankVisible()) {
        byId("rank-home").disabled = false;
        byId("rank-info").disabled = false;
        byId("rank-close").disabled = false;
      }
    }, rise > 0 ? 1000 : 650);
  }

  function formatRankTime(endsAt, observed) {
    const seconds = Math.max(0, Math.ceil((endsAt - observed) / 1000));
    const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    return parts.map((value) => String(value).padStart(2, "0")).join(":");
  }

  function renderRankCountdown({ endsAt, observed }) {
    const update = (id, end) => {
      const timer = byId(id);
      const time = formatRankTime(end, observed);
      const label = observed >= end ? t("本期结束") : `${t("本期剩余时间")} ${time}`;
      if (timer.textContent !== time) timer.textContent = time;
      if (timer.getAttribute("aria-label") !== label) timer.setAttribute("aria-label", label);
    };
    const pendingOnHome = dismissedRankEnd === endsAt;
    byId("open-rank").dataset.prize = pendingOnHome;
    if (pendingOnHome) {
      const timer = byId("home-rank-end");
      timer.textContent = t("领取奖励");
      timer.setAttribute("aria-label", t("有榜单奖励待领取"));
    } else update("home-rank-end", endsAt);
    if (rankVisible()) update("rank-end", displayedRankEnd);
  }

  function refreshRankCountdown() {
    if (document.hidden || (home.hidden && !rankVisible())) return;
    const timing = rankStore.timing();
    renderRankCountdown(timing);
    if (!rankVisible()) {
      if (timing.ended && !byId("home-streak").hidden) renderHomeStreak(false);
      if (attendance.open || adDialog.open) return;
      if (timing.ended && timing.endsAt !== dismissedRankEnd && !profile.open && !settings.open && !picker.open) openRanking();
    } else if (!byId("rank-home").disabled && (timing.endsAt !== displayedRankEnd ||
        (timing.ended && ranking.dataset.ended !== "true"))) {
      openRanking(null, ranking.dataset.settlement === "true");
    } else if (!timing.ended && !byId("rank-home").disabled && !rankRules.open && rankGiftPreview.hidden) {
      const board = rankStore.snapshot(timing.observed);
      if (scoreKey(board) === displayedScores) return;
      const list = byId("rank-list");
      const scroll = list.scrollTop;
      renderRankScore(board);
      renderPodium(board);
      renderRankRows(list, board);
      list.scrollTop = scroll;
    }
  }

  function renderRankPrize(snapshot) {
    const { items, claimed } = rankStore.prizeStatus(snapshot);
    const pending = items.length > 0 && !claimed;
    byId("rank-claim").hidden = !pending;
    const status = byId("rank-prize-status");
    status.hidden = !items.length;
    status.textContent = claimed ? t("奖励已到账") : t("第 {0} 名 · 礼盒待领取", snapshot.rank);
    byId("rank-home").textContent = t(snapshot.ended && !pending ? "开启新一期" : "返回首页");
  }

  function openRanking(reward = null, settlement = Boolean(reward)) {
    const current = rankStore.snapshot();
    if (current.ended || (reward && reward.after.endsAt !== current.endsAt)) reward = null;
    const animated = reward && effectsEnabled();
    const moving = animated && reward.before.rank > reward.after.rank;
    const snapshot = animated ? reward.before : reward?.after ?? current;
    const homeButton = byId("rank-home");
    displayedRankEnd = snapshot.endsAt;
    ranking.dataset.settlement = settlement;
    ranking.dataset.ended = snapshot.ended;
    ranking.dataset.phase = animated ? "origin" : "";
    byId("rank-ended-label").hidden = !snapshot.ended;
    renderRankPrize(snapshot);
    homeButton.disabled = Boolean(reward);
    byId("rank-close").disabled = Boolean(reward);
    byId("rank-info").disabled = Boolean(reward);
    renderRankScore(snapshot);
    renderPodium(snapshot);
    const list = byId("rank-list");
    renderRankRows(list, snapshot, moving);
    if (snapshot.ended && rankRules.open) rankRules.close();
    home.hidden = true;
    play.hidden = true;
    ranking.hidden = false;
    renderRankCountdown(rankStore.timing());
    byId("ranking-title").focus({ preventScroll: true });
    const player = list.querySelector('[aria-current="true"]');
    list.scrollTop = scrollForRank(list, player, moving ? 0.68 : 0.5);
    if (reward) replayRanking(list, reward);
  }

  function drawDrag(event) {
    const { source, element } = drag;
    const ghost = document.createElement("span");
    const rect = element.getBoundingClientRect();
    ghost.className = "drag-ghost";
    Object.assign(ghost.style, { width: `${rect.width}px`, height: `${rect.height}px` });
    ghost.append(makeTile(R.get(state, source)));
    document.body.append(ghost);
    drag.ghost = ghost;
    element.classList.add("dragging");
    selected = source;
    renderSelection();
    placeGhost(event);
  }

  function dropTarget(event) {
    const el = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-cell]");
    return el ? cellElements.get(el.dataset.cell) : undefined;
  }

  function placeGhost(event) {
    drag.ghost.style.left = `${event.clientX}px`;
    drag.ghost.style.top = `${event.clientY}px`;
    drag.hover?.classList.remove("drop-hover");
    const target = dropTarget(event);
    drag.hover = target && !R.get(state, target.at)?.cap && R.check(state, drag.source, target.at) ? target.element : null;
    drag.hover?.classList.add("drop-hover");
  }

  function cancelDrag() {
    if (!drag) return;
    const old = drag;
    drag = null;
    old.ghost?.remove();
    old.element.classList.remove("dragging");
    old.hover?.classList.remove("drop-hover");
    if (old.element.hasPointerCapture(old.id)) old.element.releasePointerCapture(old.id);
  }

  function audioContext() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    return Audio ? (audio ??= new Audio()) : null;
  }

  function updateMusic() {
    if (!music || document.hidden) {
      musicSource?.stop();
      musicSource = null;
      return;
    }
    try {
      const context = audioContext();
      if (!context) return;
      if (context.state === "suspended") context.resume().catch(() => {});
      if (musicSource) return;
      if (!musicTrack) {
        const tune = [72, 76, 79, 76, 74, 77, 81, 77, 76, 79, 84, 79, 77, 81, 84, 81,
          76, 79, 83, 79, 74, 77, 79, 77, 72, 76, 79, 76, 74, 72, 67, 0];
        const frames = Math.round(context.sampleRate * 0.34);
        musicTrack = context.createBuffer(1, frames * tune.length, context.sampleRate);
        const samples = musicTrack.getChannelData(0);
        tune.forEach((note, index) => {
          if (!note) return;
          const frequency = 440 * 2 ** ((note - 69) / 12);
          for (let i = 0; i < frames; i++) {
            const time = i / context.sampleRate;
            const phase = 2 * Math.PI * time * frequency;
            const envelope = Math.min(1, i / 240, (frames - i) / 1700) * Math.exp(-time * 9);
            samples[index * frames + i] = 0.065 * envelope * (Math.sin(phase) + 0.18 * Math.sin(2 * phase));
          }
        });
      }
      const source = context.createBufferSource();
      source.buffer = musicTrack;
      source.loop = true;
      source.connect(context.destination);
      source.start();
      musicSource = source;
    } catch {
      // Some browsers do not expose an audio output.
    }
  }

  function pulse(duration) {
    if (vibration && typeof navigator.vibrate === "function") navigator.vibrate(duration);
  }

  function playTone(kind, delay = 0) {
    if (!sound) return;
    try {
      const context = audioContext();
      if (!context) return;
      if (context.state === "suspended") context.resume().catch(() => {});
      if (kind === "tray") {
        // A short rounded pop under a rising bell chord, timed to the star.
        const impact = context.currentTime + delay;
        const note = (offset, hz, endHz, volume, length) => {
          const start = impact+offset;
          const voice=context.createOscillator(), env=context.createGain();
          voice.frequency.setValueAtTime(hz,start);
          voice.frequency.exponentialRampToValueAtTime(endHz,start+.075);
          env.gain.setValueAtTime(.0001,start);
          env.gain.exponentialRampToValueAtTime(volume,start+.005);
          env.gain.exponentialRampToValueAtTime(.0001,start+length);
          voice.connect(env).connect(context.destination);
          voice.start(start); voice.stop(start+length+.01);
        };
        note(0,510,122,.17,.17);
        [784,988,1175,1568].forEach((hz,i)=>{
          note(i*.046,hz,hz,.089,.28+i*.045);
          note(i*.046,hz*2.01,hz*2,.019,.12);
        });
        return;
      }
      const tones = {
        complete: [659, 880, 1175], merge: [659, 988], clutch: [659, 880, 1175, 1568],
        wrong: [277, 185], revive: [392, 523, 659, 784], hold: [320], relocate: [385], strike: [290],
      };
      const accent = ["complete", "merge", "clutch", "revive"].includes(kind);
      tones[kind].forEach((hz, i) => {
        const start = context.currentTime + i * (kind === "wrong" ? .05 : .043);
        const voice = context.createOscillator();
        const envelope = context.createGain();
        voice.type = kind === "wrong" ? "triangle" : "sine";
        voice.frequency.value = hz;
        envelope.gain.setValueAtTime(.0001, start);
        envelope.gain.exponentialRampToValueAtTime(accent ? .07 : .08, start + .008);
        envelope.gain.exponentialRampToValueAtTime(.0001, start + (accent ? .16 : .10));
        voice.connect(envelope);
        envelope.connect(context.destination);
        voice.start(start);
        voice.stop(start + (accent ? .17 : .11));
      });
    } catch {
      // Audio is optional on devices with no available output.
    }
  }

  document.addEventListener("pointerdown", (event) => {
    if (play.hidden || !event.isPrimary || event.button !== 0 || busy || drag || magnetArmed) return;
    const element = event.target.closest?.('[data-type="item"]');
    if (!element || mechanicIntro.open || roundStatus() !== "active") return;
    const source = cellElements.get(element.dataset.cell)?.at;
    if (!source) return;
    brightenBoardOnInput(element);
    drag = { id: event.pointerId, source, element, x: event.clientX, y: event.clientY };
    element.setPointerCapture(event.pointerId);
  });
  document.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.ghost) placeGhost(event);
    else if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 7) drawDrag(event);
  });
  document.addEventListener("pointerup", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { source, ghost } = drag;
    const target = ghost ? dropTarget(event) : null;
    cancelDrag();
    if (ghost) {
      skipPointerClickUntil = performance.now() + 280;
      if (!target || !tryPlacement(source, target.at)) {
        selected = null;
        renderSelection();
        setFeedback(t("可放的位置会亮起"), "warn");
      }
    }
  });
  document.addEventListener("pointercancel", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    cancelDrag();
    selected = null;
    renderSelection();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (rankVisible() && !rankRules.open) {
      if (!rankGiftPreview.hidden) {
        byId("rank-podium").querySelector('[aria-expanded="true"]')?.focus();
        closeRankGift();
      } else if (!byId("rank-close").disabled) leaveRanking();
      return;
    }
    if (play.hidden || result.open || picker.open || adDialog.open || settings.open) return;
    cancelDrag();
    selected = null;
    magnetArmed = false;
    hint = null;
    renderSelection();
    setFeedback("");
  });
  byId("daily").addEventListener("click", enterDaily);
  byId("resume").addEventListener("click", () => loadLevel(rankStore.progress().cleared));
  byId("back-home").addEventListener("click", () => { if (!busy) showHome(); });
  byId("home-levels").addEventListener("click", openPicker);
  byId("levels-close").addEventListener("click", () => picker.close());
  byId("test-toggle").addEventListener("click", () => {
    pickerTesting = !pickerTesting;
    drawLevelPicker();
  });
  byId("open-rank").addEventListener("click", () => openRanking());
  function leaveRanking() {
    if (ranking.dataset.ended === "true") {
      if (!byId("rank-claim").hidden) dismissedRankEnd = displayedRankEnd;
      else rankStore.startNext(displayedRankEnd);
    }
    closeRankGift();
    showHome();
  }
  byId("rank-claim").addEventListener("click", () => {
    const updated = rankStore.claimPrize(displayedRankEnd, initialInventory);
    if (updated) {
      formalRun = updated;
      dismissedRankEnd = undefined;
      playTone("complete");
    }
    renderRankPrize(rankStore.snapshot());
    byId("rank-home").focus({ preventScroll: true });
  });
  ranking.addEventListener("click", (event) => {
    if (!event.target.closest(".rank-gift, .rank-gift-preview")) closeRankGift();
  });
  byId("rank-close").addEventListener("click", leaveRanking);
  byId("rank-home").addEventListener("click", leaveRanking);
  byId("rank-info").addEventListener("click", () => rankRules.showModal());
  byId("rank-rules-close").addEventListener("click", () => rankRules.close());
  byId("rank-rules-done").addEventListener("click", () => rankRules.close());
  result.addEventListener("cancel", (event) => event.preventDefault());
  mechanicIntro.addEventListener("click", () => mechanicIntro.close());
  mechanicIntro.addEventListener("close", () => {
    if (!testing) {
      seenMechanics.add(mechanicIntro.dataset.mechanic);
      saveLocal(mechanicKey, [...seenMechanics]);
    }
    startPlay();
  });
  byId("open-settings").addEventListener("click", openSettings);
  byId("game-settings").addEventListener("click", openSettings);
  byId("settings-close").addEventListener("click", () => settings.close());
  byId("settings-language").addEventListener("click", () => showSettingsPanel("language-panel"));
  byId("settings-help").addEventListener("click", () => showSettingsPanel("help-panel"));
  byId("settings-daily").addEventListener("click", () => showSettingsPanel("daily-panel"));
  for (const button of byId("daily-panel").querySelectorAll("[data-preview]")) {
    button.addEventListener("click", () => {
      settings.close();
      loadLevel(dailyIndex, true, false, Number(button.dataset.preview));
    });
  }
  byId("settings-levels").addEventListener("click", () => {
    settings.close();
    openPicker();
  });
  byId("settings-home").addEventListener("click", () => {
    settings.close();
    showHome();
  });
  byId("settings-reset").addEventListener("click", () => {
    byId("reset-error").hidden = true;
    showSettingsPanel("reset-panel");
  });
  byId("confirm-reset").addEventListener("click", () => {
    let storage;
    try { storage = window.localStorage; } catch { /* This session runs in memory. */ }
    if (storage) {
      try {
        const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
        for (const key of keys) {
          if (key?.startsWith("card-demo:") && key !== resetKey) storage.removeItem(key);
        }
      } catch {
        byId("reset-error").hidden = false;
        return;
      }
      // Other open copies must discard their in-memory runs and ranking caches too.
      try { storage.setItem(resetKey, String(Date.now())); } catch { /* Storage can be read-only in private mode. */ }
    }
    window.location.reload();
  });
  byId("settings-restart").addEventListener("click", () => showSettingsPanel("restart-panel"));
  byId("confirm-restart").addEventListener("click", () => {
    settings.close();
    loadLevel(stage, testing, true);
  });
  for (const button of settings.querySelectorAll(".settings-back")) {
    button.addEventListener("click", () => showSettingsPanel());
  }
  for (const button of settings.querySelectorAll("[data-language]")) {
    button.addEventListener("click", () => {
      language = button.dataset.language;
      saveSettings();
      refreshLanguage();
      showSettingsPanel();
    });
  }
  settings.addEventListener("cancel", (event) => {
    if (!byId("settings-main").hidden) return;
    event.preventDefault();
    showSettingsPanel();
  });
  byId("open-profile").addEventListener("click", openProfile);
  byId("profile-tab-avatar").addEventListener("click", () => showProfileTab(false));
  byId("profile-tab-frame").addEventListener("click", () => showProfileTab(true));
  byId("profile-edit-name").addEventListener("click", () => {
    byId("profile-name").hidden = true;
    profileNameInput.hidden = false;
    profileNameInput.focus();
    profileNameInput.select();
    byId("profile-edit-name").hidden = true;
  });
  profileNameInput.addEventListener("input", updateProfileName);
  byId("profile-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (byId("profile-save").disabled) return;
    avatar = profileDraft.avatar;
    avatarFrame = profileDraft.frame;
    nickname = normalizeNickname(profileNameInput.value);
    saveSettings();
    refreshPlayerIdentity();
    profile.close();
  });
  byId("result-mascot").firstElementChild.src = mascot.getAttribute("src");
  byId("profile-close").addEventListener("click", () => profile.close());
  byId("ad-close").addEventListener("click", () => adDialog.close());
  adDialog.addEventListener("close", () => clearTimeout(adTimer));
  byId("prop-hint").addEventListener("click", useHint);
  byId("prop-undo").addEventListener("click", useUndo);
  byId("prop-magnet").addEventListener("click", toggleMagnet);
  byId("quick-tap").addEventListener("click", () => {
    quick = !quick;
    updateControls();
    saveSettings();
  });
  byId("sound").addEventListener("click", () => {
    sound = !sound;
    updateControls();
    playTone("hold");
    saveSettings();
  });
  byId("music").addEventListener("click", () => {
    music = !music;
    updateControls();
    updateMusic();
    saveSettings();
  });
  byId("vibration").addEventListener("click", () => {
    vibration = !vibration;
    updateControls();
    pulse(15);
    saveSettings();
  });
  document.addEventListener("click", updateMusic, { once: true });
  document.addEventListener("visibilitychange", updateMusic);
  document.addEventListener("visibilitychange", refreshRankCountdown);
  window.addEventListener("resize", refreshDragGuide);
  window.addEventListener("pageshow", refreshDragGuide);
  if (typeof ResizeObserver === "function") {
    const guideObserver = new ResizeObserver(refreshDragGuide);
    guideObserver.observe(board);
    guideObserver.observe(holding);
  }
  window.addEventListener("storage", (event) => {
    if (event.key === resetKey && event.newValue) { window.location.reload(); return; }
    if (event.key === storageKey && event.newValue) {
      const prefs = readSaved(storageKey);
      if (!prefs) return;
      const frame = prefs.avatarFrame;
      const champion = readSaved(runKey)?.championFrame;
      avatarFrame = frameAvailable(frame, rankStore.progress().cleared, champion) ? frame : "lilac";
      avatar = Number.isInteger(prefs.avatar) && avatarChoices[prefs.avatar] ? prefs.avatar : 0;
      nickname = normalizeNickname(prefs.nickname);
      refreshPlayerIdentity();
      if (profile.open) updateProfileName();
    }
    if ((event.key === dailyKey || event.key===runKey) && !home.hidden) {
      renderHome();
      if (attendance.open) renderStamps();
    }
    if (event.key !== runKey) return;
    if (rankVisible() && ranking.dataset.ended === "true") renderRankPrize(rankStore.snapshot());
    if (!testing && !play.hidden) {
      syncInventory();
      renderProps();
    }
  });
  refreshLanguage();
  showHome();
  function refreshDay() {
    const day = daily.dateKey();
    if (homeDay !== day && !home.hidden) byId("daily-toast").hidden=true;
    if (!play.hidden && isDaily() && preview===null && day!==dailyDay && !busy && !result.open) {
      if (settings.open) settings.close();
      if (adDialog.open) adDialog.close();
      showHome();
      const toast=byId("daily-toast");
      toast.textContent=t("新一天的挑战已刷新");
      toast.hidden=false;
      clearTimeout(toastTimer);
      toastTimer=setTimeout(()=>toast.hidden=true,2300);
    }
    if (home.hidden) return;
    if (homeDay !== day) {
      renderHome();
      if (attendance.open) openStamps();
    } else dailyClock();
  }
  document.addEventListener("visibilitychange",()=>{if (!document.hidden) refreshDay();});
  setInterval(() => {
    refreshDay();
    refreshRankCountdown();
  }, 1000);
})();

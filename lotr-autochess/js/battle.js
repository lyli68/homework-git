'use strict';

/* =========================================================
   战斗：敌波、索敌、同时结算、倍速、结算与回合推进
   ========================================================= */

/* ================= 本回合敌人数（预览与实际生成共用） ================= */
function enemyCountFor(round, playerCount) {
  let count = Math.min(9, 2 + Math.ceil(round / 2) + Math.floor(playerCount / 5));
  if (round % 5 === 0) count = Math.max(1, count - 1); // Boss 波减少 1 个普通敌人
  return count;
}

/* ================= 开战 ================= */
function startBattle() {
  if (state.phase !== 'buy') return;

  const playerCount = countBoardPieces();
  if (!playerCount) { toast('请先上阵至少一名棋子'); return; }

  state.phase = 'battle';
  state.selectedHand = null;
  state.selectedEquip = null;
  state.battleUnits = [];
  state.battlePaused = false;
  hideBanner();

  const tiers = traitTiers();

  // ---- 生成我方战斗单位 ----
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 7; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const t = UNIT_TYPES[p.typeId];
      const st = pieceStats(p);
      const u = {
        id: 'p' + p.uid,
        side: 'player',
        name: t.name,
        star: p.star,
        hp: st.hp, maxHp: st.hp,
        atk: st.atk,
        armor: 0, dodge: 0, dr: 0,
        cell: { r, c },
        color: t.color,
        alive: true,
        hit: false, lastDmg: 0,
        traits: [...t.traits],
      };
      // 装备提供的护甲 / 闪避
      u.armor += st.armor;
      u.dodge += st.dodge;
      // 羁绊加成只作用于拥有该羁绊的棋子
      for (const tr of t.traits) {
        const tier = tiers[tr];
        if (tier) TRAITS[tr].apply(u, tier);
      }
      u.dodge = Math.min(0.6, u.dodge);
      u.dr = Math.min(0.6, u.dr);
      state.battleUnits.push(u);
    }
  }

  // ---- 生成敌方 ----
  spawnEnemies(playerCount);

  // ---- 战报：生效羁绊 ----
  const activeNames = [];
  for (const [name, tier] of Object.entries(tiers)) {
    if (tier > 0) activeNames.push(name + ' · ' + TRAITS[name].thresholds[tier - 1].text);
  }
  log('⚔ 第 ' + state.round + ' 回合开战！' + (activeNames.length ? '羁绊：' + activeNames.join('，') : ''));

  renderAll();
  startBattleTimer();
}

/* ================= 战斗计时器与倍速 ================= */
// 根据倍速创建/重建战斗计时器
function battleIntervalMs() { return Math.round(560 / state.battleSpeed); }

function startBattleTimer() {
  if (state.battleTimer) { clearInterval(state.battleTimer); state.battleTimer = null; }
  if (state.phase !== 'battle' || state.battlePaused) return;
  state.battleTimer = setInterval(battleTick, battleIntervalMs());
}

// 切换战斗倍速：×1 → ×2 → ×3
function cycleBattleSpeed() {
  if (state.phase !== 'battle') return;
  state.battleSpeed = state.battleSpeed >= 3 ? 1 : state.battleSpeed + 1;
  startBattleTimer();
  renderAll();
}

// 暂停 / 继续战斗
function toggleBattlePause() {
  if (state.phase !== 'battle') return;
  state.battlePaused = !state.battlePaused;
  startBattleTimer();
  renderAll();
}

/* ================= 生成敌方 ================= */
function spawnEnemies(playerCount) {
  const r = state.round;
  // 敌人数量随回合增长，并略微参考我方上阵人数
  const count = enemyCountFor(r, playerCount);
  const boss = r % 5 === 0;

  // 空闲格子，敌人优先出现在上方几行
  const byRow = [[], [], [], []];
  for (let rr = 0; rr < 4; rr++) {
    for (let cc = 0; cc < 7; cc++) {
      if (!state.board[rr][cc]) byRow[rr].push({ r: rr, c: cc });
    }
  }
  byRow.forEach(row => shuffle(row));
  const spawnCells = [...byRow[0], ...byRow[1], ...byRow[2], ...byRow[3]];

  const hpBase = 150 + 70 * r;
  const atkBase = 12 + 6 * r;
  let slot = 0;

  for (let i = 0; i < count && slot < spawnCells.length; i++, slot++) {
    const tplIndex = Math.min(ENEMY_TEMPLATES.length - 1, Math.floor((r - 1) / 3 + Math.random() * 1.5));
    const t = ENEMY_TEMPLATES[tplIndex];
    const jitter = 0.85 + Math.random() * 0.3;
    const hp = Math.round(hpBase * jitter);
    state.battleUnits.push({
      id: 'e' + r + '-' + i,
      side: 'enemy',
      name: t.name,
      star: 1,
      hp, maxHp: hp,
      atk: Math.round(atkBase * jitter),
      armor: 0, dodge: 0, dr: 0,
      cell: spawnCells[slot],
      color: t.color,
      alive: true,
      hit: false, lastDmg: 0,
    });
  }

  // 每 5 回合一个 Boss（按回合轮换）
  if (boss && slot < spawnCells.length) {
    const bossInfo = bossFor(r);
    const hp = Math.round(hpBase * 2.0);
    state.battleUnits.push({
      id: 'boss' + r,
      side: 'enemy',
      name: bossInfo.name,
      star: 2,
      hp, maxHp: hp,
      atk: Math.round(atkBase * 1.4),
      armor: 20, dodge: 0.1, dr: 0.1,
      cell: spawnCells[slot],
      color: bossInfo.color,
      alive: true,
      hit: false, lastDmg: 0,
    });
    log('☠ ' + bossInfo.name + ' 出现了……');
  }
}

/* ================= 索敌 ================= */
// 最近的敌人（曼哈顿距离，平局取先遍历到的）
function nearestFoe(src, foes) {
  let best = null;
  let bestDist = Infinity;
  for (const f of foes) {
    const d = Math.abs(f.cell.r - src.cell.r) + Math.abs(f.cell.c - src.cell.c);
    if (d < bestDist) { bestDist = d; best = f; }
  }
  return best;
}

/* ================= 每一「跳」的战斗结算 ================= */
function battleTick() {
  const units = state.battleUnits.filter(u => u.alive);
  const players = units.filter(u => u.side === 'player');
  const enemies = units.filter(u => u.side === 'enemy');
  if (!players.length || !enemies.length) { finishBattle(); return; }

  // 清空上一跳的受击标记
  for (const u of units) { u.hit = false; u.lastDmg = 0; }

  // 先收集所有攻击意图：同一跳内同时结算，避免先后顺序影响结果
  const attacks = [];
  for (const u of units) {
    const foes = u.side === 'player' ? enemies : players;
    const target = nearestFoe(u, foes);
    if (target) attacks.push({ attacker: u, target });
  }

  // 结算伤害
  for (const { attacker, target } of attacks) {
    if (Math.random() < target.dodge) continue;               // 闪避：完全免伤
    let dmg = attacker.atk * (1 - target.dr);                 // 减伤
    dmg = dmg * 100 / (100 + target.armor * 2);               // 护甲：按比例减伤
    dmg = Math.max(1, Math.round(dmg));                       // 至少 1 点
    target.hp -= dmg;
    target.lastDmg += dmg;
    target.hit = true;
  }

  // 移除阵亡单位
  for (const u of state.battleUnits) if (u.alive && u.hp <= 0) u.alive = false;

  renderAll();

  const pAlive = state.battleUnits.some(u => u.alive && u.side === 'player');
  const eAlive = state.battleUnits.some(u => u.alive && u.side === 'enemy');
  if (!pAlive || !eAlive) finishBattle();
}

function finishBattle() {
  if (state.battleTimer) { clearInterval(state.battleTimer); state.battleTimer = null; }
  setTimeout(endBattle, 450);
}

/* ================= 战斗结算 ================= */
function endBattle() {
  if (state.phase !== 'battle') return;
  if (state.battleTimer) { clearInterval(state.battleTimer); state.battleTimer = null; }
  state.phase = 'settle';

  const enemiesAlive = state.battleUnits.some(u => u.alive && u.side === 'enemy');
  if (enemiesAlive) {
    // 我方全灭 → 本局失败
    state.phase = 'over';
    renderAll();
    showGameOver();
    return;
  }

  // 胜利结算：基础奖励 + 利息（每 10 金 +1，上限 5）
  const base = 5 + state.round;
  const interest = Math.min(5, Math.floor(state.gold / 10));
  state.gold += base + interest;
  const survivors = state.battleUnits.filter(u => u.alive && u.side === 'player').length;
  log('🏆 战斗胜利：基础奖励 ' + base + ' 金 + 利息 ' + interest + ' 金');
  toast('胜利！获得 ' + (base + interest) + ' 金币');
  showBanner('胜利', '+' + (base + interest) + ' 金币 · 幸存 ' + survivors + ' 名', 'win');
  renderAll();
  setTimeout(nextRound, 1600);
}

/* ================= 下一回合 ================= */
function nextRound() {
  if (state.phase !== 'settle') return;
  state.round += 1;
  state.phase = 'buy';
  state.battleUnits = [];
  state.battlePaused = false;
  hideBanner();
  rollShop();
  renderAll();
  log('—— 第 ' + state.round + ' 回合 · 购买阶段 ——');
}

/* ================= 横幅与失败弹层 ================= */
// 战斗结果横幅
function showBanner(title, sub, kind) {
  const b = document.getElementById('banner');
  b.className = 'banner ' + (kind || '');
  b.innerHTML = '<div class="banner-title">' + title + '</div><div class="banner-sub">' + sub + '</div>';
}

function hideBanner() {
  const b = document.getElementById('banner');
  b.className = 'banner hidden';
  b.innerHTML = '';
}

function showGameOver() {
  overlayEl.classList.remove('hidden');
  overlayEl.innerHTML =
    '<div class="over-card">' +
      '<h2>中土沦陷</h2>' +
      '<p>你坚持到了第 <b>' + state.round + '</b> 回合。</p>' +
      '<button id="restartBtn" type="button">重新开始</button>' +
    '</div>';
  document.getElementById('restartBtn').addEventListener('click', () => location.reload());
}

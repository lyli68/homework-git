'use strict';

/* =========================================================
   渲染：所有界面绘制
   原则：只读 state，不改 state（只清理失效的选中项）
   ========================================================= */

function renderAll() {
  renderTop();
  renderBoard();
  renderHand();
  renderShop();
  renderSynergy();
  renderEquipment();
  renderSelection();
}

/* ================= 顶部信息 ================= */
function renderTop() {
  document.getElementById('roundNum').textContent = state.round;
  document.getElementById('goldNum').textContent = state.gold;
  document.getElementById('interestNum').textContent = '+' + Math.min(5, Math.floor(state.gold / 10));

  document.getElementById('boardCount').textContent = countBoardPieces();

  const tag = document.getElementById('phaseTag');
  const names = { buy: '购买阶段', battle: '战斗阶段', settle: '结算中', over: '游戏结束' };
  tag.textContent = names[state.phase] || '';
  tag.className = 'stat phase ' + state.phase;
}

/* ================= 棋盘 ================= */
function renderBoard() {
  boardEl.innerHTML = '';
  const battleView = state.phase !== 'buy';
  const selecting = state.selectedHand !== null || state.selectedEquip !== null;

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 7; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell' + (selecting ? ' selectable' : '');
      cell.dataset.r = r;
      cell.dataset.c = c;

      let content = null;
      if (battleView) {
        const u = state.battleUnits.find(x => x.alive && x.cell.r === r && x.cell.c === c);
        if (u) content = battleUnitEl(u);
      } else {
        const p = state.board[r][c];
        if (p) content = pieceEl(p);
      }
      if (content) cell.appendChild(content);
      boardEl.appendChild(cell);
    }
  }
}

/* ================= 棋子外观 ================= */
function pieceEl(p) {
  const t = UNIT_TYPES[p.typeId];
  const st = pieceStats(p);
  const el = document.createElement('div');
  el.className = 'piece';
  el.style.setProperty('--pc', t.color);
  el.title = t.name + ' ' + '★'.repeat(p.star) + '｜生命 ' + st.hp + ' 攻击 ' + st.atk +
    (p.equip ? '｜' + EQUIPS[p.equip].name : '');
  el.innerHTML =
    '<div class="pname">' + t.name + '</div>' +
    '<div class="pstar">' + '★'.repeat(p.star) + '</div>' +
    '<div class="pstats">♥' + st.hp + ' ⚔' + st.atk + '</div>' +
    (p.equip ? '<div class="pequip">' + EQUIPS[p.equip].short + '</div>' : '') +
    '<div class="hpbar"><i style="width:100%"></i></div>';
  return el;
}

function battleUnitEl(u) {
  const el = document.createElement('div');
  el.className = 'piece ' + u.side + (u.hit ? ' hit' : '');
  el.style.setProperty('--pc', u.color);
  const pct = Math.max(0, Math.min(100, u.hp / u.maxHp * 100));
  el.innerHTML =
    '<div class="pname">' + u.name + '</div>' +
    '<div class="pstar">' + '★'.repeat(u.star || 1) + '</div>' +
    '<div class="pstats">⚔' + Math.round(u.atk) + '</div>' +
    '<div class="hpbar"><i style="width:' + pct + '%"></i></div>' +
    (u.lastDmg ? '<div class="dmg">-' + u.lastDmg + '</div>' : '');
  return el;
}

/* ================= 手牌 ================= */
function renderHand() {
  // 清理失效的选中状态
  if (state.selectedHand !== null && !state.hand.some(p => p.uid === state.selectedHand)) state.selectedHand = null;

  handEl.innerHTML = '';
  document.getElementById('handCount').textContent = state.hand.length + ' / 8';

  for (let i = 0; i < 8; i++) {
    const slot = document.createElement('div');
    slot.className = 'hand-slot';
    const p = state.hand[i];
    if (p) {
      const el = pieceEl(p);
      if (state.selectedHand === p.uid) el.classList.add('selected');
      el.addEventListener('click', () => onHandClick(p.uid));
      slot.appendChild(el);
    } else {
      const empty = document.createElement('span');
      empty.className = 'empty';
      empty.textContent = '空';
      slot.appendChild(empty);
    }
    handEl.appendChild(slot);
  }
}

/* ================= 商店 ================= */
function renderShop() {
  shopEl.innerHTML = '';
  state.shop.forEach((item, i) => {
    const card = document.createElement('div');
    card.className = 'shop-card' + (item.kind === 'equip' ? ' equip' : '') + (item.sold ? ' sold' : '');

    if (item.kind === 'unit') {
      const t = UNIT_TYPES[item.typeId];
      card.style.borderLeftColor = t.color;
      card.innerHTML =
        '<div class="sc-name">' + t.name + '</div>' +
        '<div class="sc-traits">' + (t.traits.length ? t.traits.join(' · ') : '无羁绊') + '</div>' +
        '<div class="sc-stats">♥ ' + t.hp + ' · ⚔ ' + t.atk + '</div>' +
        '<div class="sc-cost">' + item.cost + ' 金</div>';
    } else {
      const eq = EQUIPS[item.equipId];
      card.style.borderLeftColor = '#7a66aa';
      card.innerHTML =
        '<div class="sc-name">' + eq.name + '</div>' +
        '<div class="sc-traits">' + eq.desc + '</div>' +
        '<div class="sc-cost">' + item.cost + ' 金</div>';
    }

    if (!item.sold && state.phase === 'buy') card.addEventListener('click', () => buyShopItem(i));
    shopEl.appendChild(card);
  });

  const canAct = state.phase === 'buy';
  document.getElementById('rerollBtn').disabled = !canAct;
  const startBtn = document.getElementById('startBtn');
  startBtn.disabled = !canAct;
  startBtn.textContent = canAct ? '结束购买 · 开战'
    : state.phase === 'battle' ? '战斗中…'
    : state.phase === 'settle' ? '结算中…'
    : '游戏结束';

  // 下一波预览（仅购买阶段显示）
  document.getElementById('wavePreview').innerHTML = state.phase === 'buy' ? wavePreviewText() : '';

  // 战斗倍速 / 暂停按钮
  const inBattle = state.phase === 'battle';
  const speedBtn = document.getElementById('speedBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  speedBtn.hidden = !inBattle;
  pauseBtn.hidden = !inBattle;
  speedBtn.textContent = '速度 ×' + state.battleSpeed;
  pauseBtn.textContent = state.battlePaused ? '继续' : '暂停';
}

// 下一波敌情预览
function wavePreviewText() {
  const playerCount = countBoardPieces();
  const count = enemyCountFor(state.round, playerCount);
  const boss = state.round % 5 === 0 ? bossFor(state.round) : null;
  return '第 ' + state.round + ' 波：敌人 <b>' + count + '</b>' + (boss ? ' + <b>' + boss.name + '</b>' : '');
}

/* ================= 羁绊面板 ================= */
function renderSynergy() {
  const counts = traitCounts();
  const el = document.getElementById('synergyList');
  el.innerHTML = '';

  for (const [name, def] of Object.entries(TRAITS)) {
    const n = counts[name] || 0;
    let activeTier = 0;
    def.thresholds.forEach((t, i) => { if (n >= t.need) activeTier = i + 1; });

    const row = document.createElement('div');
    row.className = 'syn' + (activeTier ? ' active' : '');
    const tiers = def.thresholds.map((t, i) =>
      '<span class="tier' + (i < activeTier ? ' on' : '') + '">' + t.need + '：' + t.text + '</span>'
    ).join('');
    row.innerHTML =
      '<div class="syn-head"><span class="name">' + name + '</span><span class="cnt">' + n + '</span></div>' +
      '<div class="tiers">' + tiers + '</div>';
    el.appendChild(row);
  }

  const note = document.createElement('div');
  note.className = 'syn-note';
  note.textContent = '按棋盘棋子的星级累计（2 星算 2），达到数量自动生效。';
  el.appendChild(note);
}

/* ================= 装备背包 ================= */
function renderEquipment() {
  // 清理失效的装备选中状态
  if (state.selectedEquip !== null && !state.equipment.some(e => e.uid === state.selectedEquip)) state.selectedEquip = null;

  const el = document.getElementById('equipList');
  el.innerHTML = '';

  if (!state.equipment.length) {
    const muted = document.createElement('div');
    muted.className = 'muted';
    muted.textContent = '暂无装备，商店有概率刷出。';
    el.appendChild(muted);
    return;
  }

  state.equipment.forEach(item => {
    const eq = EQUIPS[item.equipId];
    const div = document.createElement('div');
    div.className = 'equip-item' + (state.selectedEquip === item.uid ? ' selected' : '');
    div.innerHTML = '<b>' + eq.name + '</b><span>' + eq.desc + '</span>';
    div.addEventListener('click', () => onEquipClick(item.uid));
    el.appendChild(div);
  });
}

/* ================= 选中信息条 ================= */
// 棋子详情 + 出售；或装备提示
function renderSelection() {
  const bar = document.getElementById('selectionBar');
  if (state.phase !== 'buy') { bar.classList.add('hidden'); return; }

  if (state.selectedHand !== null) {
    const p = state.hand.find(x => x.uid === state.selectedHand);
    if (!p) { bar.classList.add('hidden'); return; }
    const t = UNIT_TYPES[p.typeId];
    const st = pieceStats(p);
    bar.classList.remove('hidden');
    bar.innerHTML =
      '<span class="sel-name">' + t.name + ' ' + '★'.repeat(p.star) + '</span>' +
      '<span class="sel-stats">♥ ' + st.hp + ' · ⚔ ' + st.atk + (st.armor ? ' · 甲 ' + st.armor : '') + '</span>' +
      '<span class="sel-traits">' + (t.traits.join(' · ') || '无羁绊') + '</span>' +
      (p.equip ? '<span class="sel-equip">' + EQUIPS[p.equip].name + '</span>' : '') +
      '<span class="spacer"></span>' +
      '<button id="sellBtn" type="button">出售 · ' + sellValue(p) + ' 金</button>';
    document.getElementById('sellBtn').addEventListener('click', sellSelected);
    return;
  }

  if (state.selectedEquip !== null) {
    const item = state.equipment.find(e => e.uid === state.selectedEquip);
    if (!item) { bar.classList.add('hidden'); return; }
    const eq = EQUIPS[item.equipId];
    bar.classList.remove('hidden');
    bar.innerHTML =
      '<span class="sel-name">' + eq.name + '</span>' +
      '<span class="sel-stats">' + eq.desc + '</span>' +
      '<span class="spacer"></span>' +
      '<span class="sel-stats">点击棋子装备</span>';
    return;
  }

  bar.classList.add('hidden');
}

'use strict';

/* =========================================================
   交互：点选、放置、收回、装备佩戴、出售
   ========================================================= */

/* ================= 棋盘点击 ================= */
function onCellClick(r, c) {
  if (state.phase !== 'buy') return;
  const piece = state.board[r][c];

  // 1）选中装备时：点棋子装备
  if (state.selectedEquip !== null) {
    if (!piece) { toast('请点击一个棋子来装备'); return; }
    equipPiece(piece);
    return;
  }

  // 2）选中手牌时：放到空格
  if (state.selectedHand !== null) {
    if (piece) { toast('该格已有棋子'); return; }
    const p = state.hand.find(x => x.uid === state.selectedHand);
    if (!p) { state.selectedHand = null; return; }
    state.hand = state.hand.filter(x => x.uid !== p.uid);
    state.board[r][c] = p;
    state.selectedHand = null;
    renderAll();
    return;
  }

  // 3）什么都没选：点场上棋子收回手牌
  if (piece) {
    if (state.hand.length >= 8) { toast('手牌已满，无法收回'); return; }
    state.board[r][c] = null;
    state.hand.push(piece);
    renderAll();
  }
}

/* ================= 手牌点击 ================= */
function onHandClick(uid) {
  if (state.phase !== 'buy') return;
  const p = state.hand.find(x => x.uid === uid);
  if (!p) return;
  if (state.selectedEquip !== null) { equipPiece(p); return; }
  state.selectedHand = state.selectedHand === uid ? null : uid;
  renderAll();
}

/* ================= 装备背包点击 ================= */
function onEquipClick(uid) {
  if (state.phase !== 'buy') return;
  state.selectedEquip = state.selectedEquip === uid ? null : uid;
  state.selectedHand = null;
  renderAll();
}

/* ================= 给棋子佩戴装备 ================= */
function equipPiece(piece) {
  const item = state.equipment.find(e => e.uid === state.selectedEquip);
  if (!item) { state.selectedEquip = null; renderAll(); return; }
  if (piece.equip) { toast('该棋子已有装备'); return; }
  piece.equip = item.equipId;
  state.equipment = state.equipment.filter(e => e.uid !== item.uid);
  state.selectedEquip = null;
  toast(EQUIPS[item.equipId].name + ' 已装备');
  renderAll();
}

/* ================= 出售棋子 ================= */
// 出售价格：按投入的棋子份数返还（1 星 1 份、2 星 3 份、3 星 9 份）
function sellValue(p) {
  const copies = p.star === 3 ? 9 : p.star === 2 ? 3 : 1;
  return Math.max(1, UNIT_TYPES[p.typeId].cost * copies);
}

function sellSelected() {
  if (state.phase !== 'buy' || state.selectedHand === null) return;
  const idx = state.hand.findIndex(p => p.uid === state.selectedHand);
  if (idx < 0) return;
  const p = state.hand[idx];
  const value = sellValue(p);
  if (p.equip) state.equipment.push({ uid: nextUid(), equipId: p.equip }); // 装备退回背包
  state.hand.splice(idx, 1);
  state.gold += value;
  state.selectedHand = null;
  toast('出售 ' + UNIT_TYPES[p.typeId].name + '，获得 ' + value + ' 金');
  renderAll();
}

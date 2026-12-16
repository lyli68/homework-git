'use strict';

/* =========================================================
   商店：生成、手动刷新、购买
   ========================================================= */

/* ================= 生成 4 件商品 ================= */
function rollShop() {
  const weighted = [];
  for (const id of Object.keys(UNIT_TYPES)) {
    const w = COST_WEIGHT[UNIT_TYPES[id].cost] || 1;
    for (let i = 0; i < w; i++) weighted.push(id);
  }
  state.shop = [];
  for (let i = 0; i < 4; i++) {
    // 15% 概率刷出装备
    if (Math.random() < 0.15) {
      const eqId = rand(Object.keys(EQUIPS));
      state.shop.push({ kind: 'equip', equipId: eqId, cost: EQUIPS[eqId].cost, sold: false });
    } else {
      const id = rand(weighted);
      state.shop.push({ kind: 'unit', typeId: id, cost: UNIT_TYPES[id].cost, sold: false });
    }
  }
}

/* ================= 手动刷新（2 金） ================= */
function rerollShop() {
  if (state.phase !== 'buy') return;
  if (state.gold < 2) { toast('金币不足'); return; }
  state.gold -= 2;
  rollShop();
  renderAll();
}

/* ================= 购买 ================= */
function buyShopItem(index) {
  if (state.phase !== 'buy') return;
  const item = state.shop[index];
  if (!item || item.sold) return;
  if (state.gold < item.cost) { toast('金币不足'); return; }

  if (item.kind === 'unit') {
    if (state.hand.length >= 8) { toast('手牌已满（可先把棋子放上棋盘）'); return; }
    state.gold -= item.cost;
    item.sold = true;
    state.hand.push(createPiece(item.typeId));
    tryMergeAll();
  } else {
    state.gold -= item.cost;
    item.sold = true;
    state.equipment.push({ uid: nextUid(), equipId: item.equipId });
    toast('获得装备：' + EQUIPS[item.equipId].name);
  }
  renderAll();
}

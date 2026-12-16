'use strict';

/* =========================================================
   棋子与成长：实例、属性计算、三合一升星、羁绊统计
   ========================================================= */

/* ================= 棋子实例 ================= */
function createPiece(typeId, star = 1) {
  return { uid: nextUid(), typeId, star, equip: null };
}

// 场上 + 手牌的全部棋子
function allPieces() {
  const list = [];
  for (const row of state.board) for (const p of row) if (p) list.push(p);
  list.push(...state.hand);
  return list;
}

// 棋盘上的棋子数量
function countBoardPieces() {
  let n = 0;
  for (const row of state.board) for (const p of row) if (p) n++;
  return n;
}

// 计算棋子最终属性（星级 + 装备）
function pieceStats(p) {
  const t = UNIT_TYPES[p.typeId];
  const mult = p.star === 3 ? 4 : p.star;   // 1 星 ×1，2 星 ×2，3 星 ×4
  let hp = t.hp * mult;
  let atk = t.atk * mult;
  let armor = 0;
  let dodge = 0;
  if (p.equip === 'sword') atk += 24;
  if (p.equip === 'ring') { atk = Math.round(atk * 1.25); hp = Math.round(hp * 1.25); }
  if (p.equip === 'cloak') { hp += 30; dodge += 0.15; }
  if (p.equip === 'shield') { hp += 100; armor += 12; }
  if (p.equip === 'horn') atk += 30;
  return { hp: Math.round(hp), atk: Math.round(atk), armor, dodge };
}

function findPieceCell(piece) {
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) if (state.board[r][c] === piece) return { r, c };
  return null;
}

function removePieceEverywhere(piece) {
  for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) if (state.board[r][c] === piece) state.board[r][c] = null;
  state.hand = state.hand.filter(p => p.uid !== piece.uid);
}

/* ================= 三合一升星 ================= */
function tryMergeAll() {
  let merged = true;
  while (merged) {
    merged = false;
    search:
    for (const typeId of Object.keys(UNIT_TYPES)) {
      for (const star of [1, 2]) {
        const copies = allPieces().filter(p => p.typeId === typeId && p.star === star);
        if (copies.length < 3) continue;

        const trio = copies.slice(0, 3);
        // 优先保留棋盘上的那个棋子
        const keeper = trio.find(p => findPieceCell(p)) || trio[0];

        for (const p of trio) {
          if (p === keeper) continue;
          if (p.equip) state.equipment.push({ uid: nextUid(), equipId: p.equip }); // 装备退回背包
          removePieceEverywhere(p);
        }
        keeper.star = star + 1;
        toast('合成成功：' + UNIT_TYPES[typeId].name + ' ' + (star + 1) + ' 星');
        log('✦ ' + UNIT_TYPES[typeId].name + ' 升至 ' + (star + 1) + ' 星');
        merged = true;
        break search;
      }
    }
  }
}

/* ================= 羁绊统计 ================= */
// 按棋盘棋子的星级累计（1 星算 1，2 星算 2，3 星算 3）
function traitCounts() {
  const counts = {};
  for (const row of state.board) {
    for (const p of row) {
      if (!p) continue;
      for (const tr of UNIT_TYPES[p.typeId].traits) counts[tr] = (counts[tr] || 0) + p.star;
    }
  }
  return counts;
}

// 返回每个羁绊当前生效档位（0 = 未生效）
function traitTiers() {
  const counts = traitCounts();
  const tiers = {};
  for (const name of Object.keys(TRAITS)) {
    let tier = 0;
    TRAITS[name].thresholds.forEach((t, i) => { if ((counts[name] || 0) >= t.need) tier = i + 1; });
    tiers[name] = tier;
  }
  return tiers;
}

'use strict';

/* =========================================================
   玩法说明弹窗：规则、羁绊、装备、棋子池
   ========================================================= */

function openHelp() {
  helpOverlay.classList.remove('hidden');
  renderHelp();
}

function closeHelp() {
  helpOverlay.classList.add('hidden');
}

function renderHelp() {
  // 羁绊表
  const traitRows = Object.entries(TRAITS).map(([name, def]) =>
    '<div class="codex-row"><b>' + name + '</b><span>' +
    def.thresholds.map(t => t.need + ' 个：' + t.text).join('　／　') + '</span></div>'
  ).join('');

  // 装备表
  const equipRows = Object.entries(EQUIPS).map(([, eq]) =>
    '<div class="codex-row"><b>' + eq.name + '</b><span>' + eq.cost + ' 金 · ' + eq.desc + '</span></div>'
  ).join('');

  // 棋子池（按费用分组）
  const byCost = {};
  for (const t of Object.values(UNIT_TYPES)) (byCost[t.cost] = byCost[t.cost] || []).push(t.name);
  const unitRows = Object.keys(byCost).sort((a, b) => a - b).map(cost =>
    '<div class="codex-row"><b>' + cost + ' 费</b><span>' + byCost[cost].join('、') + '</span></div>'
  ).join('');

  helpOverlay.innerHTML =
    '<div class="modal-card">' +
      '<h2>玩法说明</h2>' +
      '<p>中土自走棋：买棋子、布阵、凑羁绊，然后看你的军团自动战斗。</p>' +

      '<h4>操作</h4>' +
      '<ul>' +
        '<li>点击手牌棋子，再点棋盘空格即可上场；点击场上棋子可收回手牌。</li>' +
        '<li>点击装备背包里的装备，再点棋子即可装备（每个棋子限 1 件）。</li>' +
        '<li>选中手牌棋子后，可在下方信息条出售，装备会自动退回背包。</li>' +
        '<li>快捷键：空格 = 开战 / 暂停，Esc = 取消选择 / 关闭弹窗。</li>' +
      '</ul>' +

      '<h4>回合与经济</h4>' +
      '<ul>' +
        '<li>购买阶段结束后自动进入战斗，胜利后结算金币并进入下一回合。</li>' +
        '<li>开局 50 金；胜利基础奖励 = 5 + 回合数；利息 = 每 10 金 +1，上限 5。</li>' +
        '<li>商店每回合自动刷新 4 件，也可花 2 金手动刷新；每格 15% 概率是装备。</li>' +
      '</ul>' +

      '<h4>升星</h4>' +
      '<p>场上 + 手牌凑齐 3 个同名同星棋子会自动合成：2 星属性 ×2，3 星再 ×2（共 ×4）。</p>' +

      '<h4>羁绊（按棋盘棋子星级累计）</h4>' + traitRows +

      '<h4>装备</h4>' + equipRows +

      '<h4>棋子池</h4>' + unitRows +

      '<h4>战斗</h4>' +
      '<p>单位自动寻找最近的敌人攻击，同一跳内同时结算。伤害 = 攻击 × (1 − 减伤) × 100 / (100 + 护甲 × 2)，至少 1 点；闪避成功则完全免伤。</p>' +
      '<p>每 5 回合会出现一名强大的 Boss，失败一次本局即结束。</p>' +

      '<button class="modal-close" id="helpCloseBtn" type="button">关闭</button>' +
    '</div>';

  document.getElementById('helpCloseBtn').addEventListener('click', closeHelp);
}

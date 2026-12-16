'use strict';

/* =========================================================
   状态层：全局状态、DOM 引用、通用小工具
   ========================================================= */

/* ================= 全局状态 ================= */
const state = {
  round: 1,
  gold: 50,
  phase: 'buy',            // buy 购买 | battle 战斗 | settle 结算 | over 结束
  hand: [],                // 手牌，最多 8 个
  board: [],               // 4 行 × 7 列
  shop: [],                // 商店 4 格
  equipment: [],           // 装备背包 [{ uid, equipId }]
  selectedHand: null,      // 选中的手牌 uid
  selectedEquip: null,     // 选中的装备 uid
  battleUnits: [],         // 战斗中的单位
  battleTimer: null,
  battleSpeed: 1,          // 战斗倍速：1 / 2 / 3
  battlePaused: false,     // 战斗是否暂停
  uid: 1,
};
for (let r = 0; r < 4; r++) state.board.push(new Array(7).fill(null));

/* ================= DOM 引用 ================= */
const boardEl = document.getElementById('board');
const handEl = document.getElementById('hand');
const shopEl = document.getElementById('shop');
const toastEl = document.getElementById('toast');
const overlayEl = document.getElementById('overlay');
const helpOverlay = document.getElementById('helpOverlay');

/* ================= 小工具 ================= */
function nextUid() { return state.uid++; }

function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1600);
}

function log(msg) {
  const box = document.getElementById('log');
  const line = document.createElement('div');
  line.textContent = msg;
  box.prepend(line);
  while (box.children.length > 40) box.lastChild.remove();
}

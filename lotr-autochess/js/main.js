'use strict';

/* =========================================================
   入口：事件绑定、键盘快捷键、启动
   ========================================================= */

/* ================= 事件绑定 ================= */
boardEl.addEventListener('click', e => {
  const cell = e.target.closest('.cell');
  if (!cell) return;
  onCellClick(Number(cell.dataset.r), Number(cell.dataset.c));
});
document.getElementById('rerollBtn').addEventListener('click', rerollShop);
document.getElementById('startBtn').addEventListener('click', startBattle);
document.getElementById('helpBtn').addEventListener('click', openHelp);
document.getElementById('speedBtn').addEventListener('click', cycleBattleSpeed);
document.getElementById('pauseBtn').addEventListener('click', toggleBattlePause);
helpOverlay.addEventListener('click', e => { if (e.target === helpOverlay) closeHelp(); });

/* ================= 键盘快捷键 ================= */
// 空格开战/暂停，Esc 取消选择/关闭弹窗
function onKeyDown(e) {
  if (e.key === 'Escape') {
    if (!helpOverlay.classList.contains('hidden')) { closeHelp(); return; }
    if (state.selectedHand !== null || state.selectedEquip !== null) {
      state.selectedHand = null;
      state.selectedEquip = null;
      renderAll();
    }
    return;
  }
  if (e.code === 'Space') {
    if (!helpOverlay.classList.contains('hidden')) return;
    e.preventDefault();
    if (state.phase === 'buy') startBattle();
    else if (state.phase === 'battle') toggleBattlePause();
  }
}
document.addEventListener('keydown', onKeyDown);

/* ================= 启动 ================= */
rollShop();
renderAll();
log('欢迎来到中土。购买棋子、布阵，然后开战。');

'use strict';

/* =========================================================
   数据层：棋子池、装备、羁绊、商店权重、敌人与 Boss
   调平衡时优先修改本文件
   ========================================================= */

/* ================= 棋子池（费用 / 生命 / 攻击 / 羁绊） ================= */
const UNIT_TYPES = {
  hobbit:     { name: '霍比特人',   cost: 1, hp: 260,  atk: 26,  traits: ['霍比特人'], color: '#5f7d4a' },
  orc:        { name: '半兽人',     cost: 1, hp: 300,  atk: 32,  traits: ['魔多'],     color: '#7a4a3a' },
  gondor:     { name: '刚铎步兵',   cost: 1, hp: 340,  atk: 22,  traits: [],           color: '#5a6b7d' },
  elfArcher:  { name: '精灵弓箭手', cost: 2, hp: 320,  atk: 40,  traits: ['精灵'],     color: '#4f7d6b' },
  dwarfMiner: { name: '矮人矿工',   cost: 2, hp: 420,  atk: 28,  traits: ['矮人'],     color: '#8a6a3a' },
  uruk:       { name: '乌鲁克海',   cost: 2, hp: 440,  atk: 44,  traits: ['魔多'],     color: '#6b3a30' },
  elfQueen:   { name: '精灵女王',   cost: 3, hp: 460,  atk: 56,  traits: ['精灵'],     color: '#3f6b5c' },
  dwarfLord:  { name: '矮人领主',   cost: 3, hp: 600,  atk: 44,  traits: ['矮人'],     color: '#9a7a40' },
  nazgul:     { name: '戒灵',       cost: 3, hp: 540,  atk: 64,  traits: ['魔多'],     color: '#3a3530' },
  aragorn:    { name: '阿拉贡',     cost: 4, hp: 760,  atk: 78,  traits: [],           color: '#556b4f' },
  legolas:    { name: '莱戈拉斯',   cost: 4, hp: 620,  atk: 96,  traits: ['精灵'],     color: '#4a7a5f' },
  gimli:      { name: '金雳',       cost: 4, hp: 840,  atk: 70,  traits: ['矮人'],     color: '#8a5a30' },
  gandalf:    { name: '甘道夫',     cost: 5, hp: 960,  atk: 120, traits: [],           color: '#6b6b8a' },
  sauron:     { name: '索伦',       cost: 5, hp: 1150, atk: 132, traits: ['魔多'],     color: '#5a2a2a' },
  // v1.1 新增棋子：补齐霍比特人与精灵的羁绊人选
  sam:        { name: '山姆',       cost: 1, hp: 330,  atk: 20,  traits: ['霍比特人'], color: '#6f8a4a' },
  pippin:     { name: '皮平',       cost: 1, hp: 250,  atk: 30,  traits: ['霍比特人'], color: '#7a8f4f' },
  elrond:     { name: '埃尔隆德',   cost: 4, hp: 720,  atk: 84,  traits: ['精灵'],     color: '#426b73' },
};

/* ================= 商店出现权重（费用越高越稀有） ================= */
const COST_WEIGHT = { 1: 42, 2: 30, 3: 16, 4: 9, 5: 3 };

/* ================= 装备 ================= */
const EQUIPS = {
  ring:  { name: '至尊魔戒',     short: '戒', cost: 5, desc: '攻击 +25%，生命 +25%' },
  cloak: { name: '精灵斗篷',     short: '篷', cost: 3, desc: '闪避 +15%，生命 +30' },
  sword: { name: '安都瑞尔圣剑', short: '剑', cost: 4, desc: '攻击 +24' },
  shield:{ name: '米那斯提力斯之盾', short: '盾', cost: 4, desc: '生命 +100，护甲 +12' },
  horn:  { name: '洛汗号角',     short: '角', cost: 3, desc: '攻击 +30' },
};

/* ================= 羁绊定义 ================= */
const TRAITS = {
  '霍比特人': {
    thresholds: [
      { need: 2, text: '闪避 15%' },
      { need: 4, text: '闪避 30%' },
    ],
    apply(u, tier) { u.dodge += tier === 1 ? 0.15 : 0.30; },
  },
  '精灵': {
    thresholds: [
      { need: 2, text: '减伤 15%' },
      { need: 4, text: '减伤 30%' },
    ],
    apply(u, tier) { u.dr += tier === 1 ? 0.15 : 0.30; },
  },
  '矮人': {
    thresholds: [
      { need: 2, text: '护甲 +20' },
      { need: 3, text: '护甲 +50' },
    ],
    apply(u, tier) { u.armor += tier === 1 ? 20 : 50; },
  },
  '魔多': {
    thresholds: [
      { need: 2, text: '攻击 +15%' },
      { need: 4, text: '攻击 +40%' },
    ],
    apply(u, tier) { u.atk = Math.round(u.atk * (tier === 1 ? 1.15 : 1.40)); },
  },
};

/* ================= 敌人模板 ================= */
const ENEMY_TEMPLATES = [
  { name: '魔多爪牙', color: '#7a3b32' },
  { name: '半兽人战士', color: '#6b4436' },
  { name: '乌鲁克强兵', color: '#5f2f28' },
  { name: '黑戒灵', color: '#3d3833' },
  { name: '魔多巨魔', color: '#5a4030' },
  { name: '黑暗弩手', color: '#4a3b30' },
];

/* ================= Boss 轮换（每 5 回合） ================= */
const BOSSES = [
  { name: '索伦之影', color: '#4a2020' },
  { name: '炎魔', color: '#7a3a12' },
  { name: '安格玛巫王', color: '#2f2b28' },
  { name: '黑暗魔君索伦', color: '#3a1616' },
];

function bossFor(round) {
  return BOSSES[(Math.max(1, Math.floor(round / 5)) - 1) % BOSSES.length];
}

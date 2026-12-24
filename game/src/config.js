// Rainy Jiangnan Courier — shared data tables.
// Everything the other modules need to agree on lives here: the town's
// extent, the five delivery stops (with the person waiting at each),
// the twelve named seals of the collection codex, townsfolk chatter
// and the weather cycle. Pure data, no THREE objects.
window.RJC = window.RJC || {};

RJC.config = {
  // Half-extent of the playable square; the courier is clamped to it.
  worldHalf: 46,
  // The canal runs along the X axis; only the bridge strip crosses it.
  canalHalfWidth: 5.6,
  bridgeHalfWidth: 2.6,
  roundSeconds: 180,

  // Delivery route, in order. `who` is waiting at the door, `line` is
  // what they say when the letter lands — shown in the speech panel.
  stops: [
    { name: '临河茶馆', who: '茶馆周掌柜', x: -20, z: -8.5,
      line: '哎哟，这么大的雨还送来，灶上给你留了碗姜茶！' },
    { name: '青石书院', who: '书院沈先生', x: 24, z: 8.5,
      line: '是京城学生的家书吧？老夫替他们谢过小哥了。' },
    { name: '回春药铺', who: '药铺阿婆', x: -32, z: 8.5,
      line: '药材单子到了就好，雨天路滑，伞拿去用。' },
    { name: '醉仙酒肆', who: '酒肆老板娘', x: 34, z: -8.5,
      line: '订酒的回信！今晚的黄酒，算姐姐请你的。' },
    { name: '西津渡口', who: '渡口老艄公', x: -40, z: -8.5,
      line: '最后一封也齐了。船还等着，雨小些再走吧。' }
  ],

  // Twelve golden seals, each stamped with a town landmark. Picking one
  // up adds its name to the codex shown on the end screen.
  seals: [
    { name: '茶馆印', x: -12, z: -8.5 }, { name: '书院印', x: 12, z: 8.5 },
    { name: '石桥印', x: 0,   z: 0    }, { name: '药铺印', x: -28, z: 8.5 },
    { name: '酒肆印', x: 28,  z: -8.5 }, { name: '南巷印', x: -6,  z: -14 },
    { name: '北巷印', x: 6,   z: 14   }, { name: '柳岸印', x: 18,  z: -8.5 },
    { name: '灯市印', x: -18, z: 8.5  }, { name: '东埠印', x: 40,  z: 8.5 },
    { name: '西埠印', x: -36, z: 8.5  }, { name: '钟楼印', x: 0,   z: 20 }
  ],

  // Townsfolk names and the small talk they offer when the courier
  // passes close. One line each per meeting, then a cooldown.
  folk: [
    { name: '卖花阿珍', line: '茉莉花串淋了雨更香，信差小哥来一串？' },
    { name: '挑担老吴', line: '桥面湿，跑慢些，去年有人滑进河里喽。' },
    { name: '绣娘小满', line: '听说渡口今晚有船等信，送完就能歇啦。' },
    { name: '货郎阿四', line: '金印子多在巷子口，仔细瞧瞧墙根下。' },
    { name: '渔翁老陈', line: '雨越大鱼越欢，人却越想回家，哈哈。' },
    { name: '更夫老赵', line: '三更天喽——哦，还早，你接着送。' },
    { name: '豆腐西施', line: '热豆浆刚出锅，送完这趟来喝一碗。' },
    { name: '说书先生', line: '话说那雨夜信差，脚下生风，灯笼不灭……' },
    { name: '小童阿宝', line: '哥哥哥哥，你的灯笼会不会被雨浇灭呀？' }
  ],

  // Weather phases cycle in order; each lasts `seconds`. The weather
  // module lerps fog, rain speed/opacity and lantern glow between
  // them, and thunder only rolls during a downpour.
  weather: [
    { id: 'drizzle',  label: '🌦 毛毛雨', seconds: 38,
      fog: 0.0085, rainSpeed: 17, rainOpacity: 0.34, sky: 0x14303e },
    { id: 'rain',     label: '🌧 雨',     seconds: 46,
      fog: 0.011,  rainSpeed: 26, rainOpacity: 0.55, sky: 0x10222e },
    { id: 'downpour', label: '⛈ 暴雨',   seconds: 30,
      fog: 0.0155, rainSpeed: 38, rainOpacity: 0.8,  sky: 0x0a1822 },
    { id: 'clearing', label: '🌙 雨渐歇', seconds: 34,
      fog: 0.0068, rainSpeed: 11, rainOpacity: 0.2,  sky: 0x18384a }
  ],

  scoring: {
    deliveryBase: 200,      // per letter
    speedBonusMax: 150,     // scaled by time still on the clock
    seal: 50,               // per codex seal
    timeBonusPerSecond: 10, // leftover seconds after the fifth letter
    ranks: [
      { min: 2600, label: '🏆 金牌信差' },
      { min: 1800, label: '🥈 银牌信差' },
      { min: 1000, label: '🥉 铜牌信差' }
    ]
  }
};

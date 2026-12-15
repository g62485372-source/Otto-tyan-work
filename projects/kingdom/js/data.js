/* Балансные таблицы игры «Королевство» */
(function () {
  var K = (window.KG = window.KG || {});

  K.SIZE = 8;
  K.RES = ['gold', 'wood', 'food'];
  K.RES_INFO = {
    gold: { name: 'Золото', icon: '🪙' },
    wood: { name: 'Дерево', icon: '🪵' },
    food: { name: 'Еда', icon: '🍞' }
  };

  K.PLAYER_CASTLE = { x: 1, y: 6 };
  K.ENEMY_CASTLE = { x: 6, y: 1 };
  K.BASE_INCOME = { gold: 5, wood: 2, food: 2 };
  K.BUILD_RANGE = 2;
  K.COUNTER_WIN = 1.5;
  K.COUNTER_LOSE = 0.65;

  K.DIFFS = {
    easy: {
      key: 'easy', name: 'Лёгкий', icon: '🌿',
      playerStart: { gold: 35, wood: 25, food: 25 },
      aiStart: { gold: 20, wood: 15, food: 15 },
      playerCastleHp: 100, aiCastleHp: 80,
      aiIncome: 0.85, aiAggro: 0.55, aiBuildChance: 0.55
    },
    normal: {
      key: 'normal', name: 'Обычный', icon: '⚔️',
      playerStart: { gold: 35, wood: 25, food: 25 },
      aiStart: { gold: 35, wood: 25, food: 25 },
      playerCastleHp: 100, aiCastleHp: 100,
      aiIncome: 1.0, aiAggro: 0.85, aiBuildChance: 0.8
    },
    hard: {
      key: 'hard', name: 'Сложный', icon: '🔥',
      playerStart: { gold: 35, wood: 25, food: 25 },
      aiStart: { gold: 45, wood: 35, food: 30 },
      playerCastleHp: 100, aiCastleHp: 110,
      aiIncome: 1.15, aiAggro: 0.95, aiBuildChance: 1.0
    }
  };
  K.DIFF_ORDER = ['easy', 'normal', 'hard'];

  K.UNITS = {
    sword: {
      key: 'sword', name: 'Мечник', icon: '🗡️', desc: 'Крепкий боец ближнего боя. Бьёт всадников.',
      cost: { gold: 15, food: 8 }, hp: 26, atk: 8, move: 2, range: 1, color: '#d97706'
    },
    bow: {
      key: 'bow', name: 'Лучник', icon: '🏹', desc: 'Стреляет на 2 клетки. Бьёт мечников, слаб против всадников.',
      cost: { gold: 15, wood: 8, food: 5 }, hp: 16, atk: 7, move: 2, range: 2, color: '#16a34a'
    },
    horse: {
      key: 'horse', name: 'Всадник', icon: '🐎', desc: 'Быстрый, ходит на 3. Бьёт лучников, слаб против мечников.',
      cost: { gold: 25, food: 12 }, hp: 22, atk: 9, move: 3, range: 1, color: '#7c3aed'
    }
  };
  K.UNIT_ORDER = ['sword', 'bow', 'horse'];

  /* Кого бьёт тип (камень-ножницы-бумага) */
  K.BEATS = { sword: 'horse', horse: 'bow', bow: 'sword' };

  K.BUILDINGS = {
    farm: {
      key: 'farm', name: 'Ферма', icon: '🌾', desc: '+5 еды в ход',
      cost: { gold: 8, wood: 10 }, income: { food: 5 }, color: '#ca8a04'
    },
    sawmill: {
      key: 'sawmill', name: 'Лесопилка', icon: '🪚', desc: '+4 дерева в ход',
      cost: { gold: 8, wood: 8 }, income: { wood: 4 }, color: '#92400e'
    },
    mine: {
      key: 'mine', name: 'Рудник', icon: '⛏️', desc: '+4 золота в ход',
      cost: { wood: 16 }, income: { gold: 4 }, color: '#475569'
    },
    barracks: {
      key: 'barracks', name: 'Казарма', icon: '🏯', desc: 'Позволяет нанимать воинов',
      cost: { gold: 25, wood: 18 }, income: {}, color: '#b91c1c'
    }
  };
  K.BUILDING_ORDER = ['farm', 'sawmill', 'mine', 'barracks'];
  K.MAX_BUILDINGS = 8;
  K.CASTLE_DMG_MULT = 0.6;
  K.BUILD_PER_TURN = 1;

  K.TIPS = [
    'Цель — разрушить замок врага. Береги свой замок!',
    'Строй фермы, лесопилки и рудники, чтобы получать ресурсы.',
    'Казарма нужна, чтобы нанимать воинов. Они появляются рядом с ней.',
    'Мечник бьёт всадника, всадник — лучника, лучник — мечника.',
    'Тапни своего воина, затем клетку для хода или врага для атаки.',
    'Каждый воин может сходить и один раз ударить за ход.'
  ];
})();

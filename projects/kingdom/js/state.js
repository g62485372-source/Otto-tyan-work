/* Состояние игры и вспомогательные запросы (без DOM) */
(function () {
  var K = (window.KG = window.KG || {});

  K.createGame = function (diffKey) {
    var d = K.DIFFS[diffKey] || K.DIFFS.normal;
    var s = {
      difficulty: d.key,
      turn: 1,
      current: 0,
      winner: null,
      players: [
        {
          res: K.cloneRes(d.playerStart),
          castle: { x: K.PLAYER_CASTLE.x, y: K.PLAYER_CASTLE.y, hp: d.playerCastleHp, maxHp: d.playerCastleHp }
        },
        {
          res: K.cloneRes(d.aiStart),
          castle: { x: K.ENEMY_CASTLE.x, y: K.ENEMY_CASTLE.y, hp: d.aiCastleHp, maxHp: d.aiCastleHp }
        }
      ],
      buildings: [],
      units: [],
      nextId: 1,
      log: [],
      stats: { built: 0, hired: 0, kills: 0, dmg: 0 }
    };
    // Стартовые казармы, чтобы можно было сразу играть
    s.buildings.push({ id: s.nextId++, type: 'barracks', owner: 0, x: 0, y: 6 });
    s.buildings.push({ id: s.nextId++, type: 'barracks', owner: 1, x: 7, y: 1 });
    s.buildings.push({ id: s.nextId++, type: 'farm', owner: 0, x: 0, y: 5 });
    s.buildings.push({ id: s.nextId++, type: 'farm', owner: 1, x: 7, y: 2 });
    K.startTurn(s, 0);
    return s;
  };

  K.cloneRes = function (r) {
    return { gold: r.gold || 0, wood: r.wood || 0, food: r.food || 0 };
  };

  K.inBounds = function (x, y) {
    return x >= 0 && y >= 0 && x < K.SIZE && y < K.SIZE;
  };

  /* Расстояние по королю (шахматное) */
  K.dist = function (a, b) {
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  };

  K.manhattan = function (a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  };

  K.occupied = function (s, x, y, ignoreUnitId) {
    var i;
    for (i = 0; i < s.units.length; i++) {
      var u = s.units[i];
      if (u.x === x && u.y === y && u.id !== ignoreUnitId) {
        return { kind: 'unit', ref: u, owner: u.owner };
      }
    }
    for (i = 0; i < s.buildings.length; i++) {
      var b = s.buildings[i];
      if (b.x === x && b.y === y) return { kind: 'building', ref: b, owner: b.owner };
    }
    for (i = 0; i < 2; i++) {
      var c = s.players[i].castle;
      if (c.x === x && c.y === y) return { kind: 'castle', ref: c, owner: i };
    }
    return null;
  };

  K.unitById = function (s, id) {
    for (var i = 0; i < s.units.length; i++) if (s.units[i].id === id) return s.units[i];
    return null;
  };

  K.unitsOf = function (s, owner) {
    return s.units.filter(function (u) { return u.owner === owner; });
  };

  K.buildingsOf = function (s, owner, type) {
    return s.buildings.filter(function (b) {
      return b.owner === owner && (!type || b.type === type);
    });
  };

  K.enemyOf = function (owner) { return owner === 0 ? 1 : 0; };

  K.neighbors = function (x, y) {
    var out = [];
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (K.inBounds(x + dx, y + dy)) out.push({ x: x + dx, y: y + dy });
      }
    }
    return out;
  };

  K.costText = function (cost) {
    var parts = [];
    K.RES.forEach(function (r) {
      if (cost[r]) parts.push(K.RES_INFO[r].icon + cost[r]);
    });
    return parts.join(' ');
  };

  K.addLog = function (s, text, side) {
    s.log.push({ turn: s.turn, text: text, side: side || 0 });
    if (s.log.length > 40) s.log.shift();
  };
})();

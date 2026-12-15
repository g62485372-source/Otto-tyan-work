/* Правила игры: экономика, постройки, найм, движение, бой (без DOM) */
(function () {
  var K = (window.KG = window.KG || {});

  K.incomeFor = function (s, p) {
    var inc = { gold: K.BASE_INCOME.gold, wood: K.BASE_INCOME.wood, food: K.BASE_INCOME.food };
    s.buildings.forEach(function (b) {
      if (b.owner !== p) return;
      var def = K.BUILDINGS[b.type];
      if (!def || !def.income) return;
      for (var k in def.income) inc[k] = (inc[k] || 0) + def.income[k];
    });
    if (p === 1) {
      var mult = K.DIFFS[s.difficulty].aiIncome;
      K.RES.forEach(function (r) { inc[r] = Math.floor(inc[r] * mult); });
    }
    return inc;
  };

  K.startTurn = function (s, p) {
    var inc = K.incomeFor(s, p);
    var res = s.players[p].res;
    K.RES.forEach(function (r) { res[r] += inc[r]; });
    s.units.forEach(function (u) {
      if (u.owner === p) {
        u.movesLeft = K.UNITS[u.type].move;
        u.attacked = false;
      }
    });
    s.act = s.act || { built: [0, 0], hired: [0, 0] };
    s.act.built[p] = 0;
    s.act.hired[p] = 0;
  };

  K.canAfford = function (res, cost) {
    for (var k in cost) if ((res[k] || 0) < cost[k]) return false;
    return true;
  };

  K.pay = function (res, cost) {
    for (var k in cost) res[k] -= cost[k];
  };

  /* Клетки, где игрок p может строить */
  K.validBuildCells = function (s, p, ignoreId) {
    var out = {};
    if (K.buildingsOf(s, p).length >= K.MAX_BUILDINGS) return out;
    var anchors = [s.players[p].castle];
    s.buildings.forEach(function (b) { if (b.owner === p) anchors.push(b); });
    for (var y = 0; y < K.SIZE; y++) {
      for (var x = 0; x < K.SIZE; x++) {
        if (K.occupied(s, x, y, ignoreId)) continue;
        for (var i = 0; i < anchors.length; i++) {
          if (K.dist({ x: x, y: y }, anchors[i]) <= K.BUILD_RANGE) {
            out[x + ',' + y] = true;
            break;
          }
        }
      }
    }
    return out;
  };

  K.build = function (s, p, type, x, y) {
    var def = K.BUILDINGS[type];
    if (!def) return { ok: false, error: 'Неизвестная постройка' };
    var res = s.players[p].res;
    if (!K.canAfford(res, def.cost)) return { ok: false, error: 'Не хватает ресурсов' };
    s.act = s.act || { built: [0, 0], hired: [0, 0] };
    if (s.act.built[p] >= K.BUILD_PER_TURN) return { ok: false, error: 'Одна постройка за ход' };
    var cells = K.validBuildCells(s, p);
    if (!cells[x + ',' + y]) return { ok: false, error: 'Здесь строить нельзя' };
    K.pay(res, def.cost);
    s.act.built[p]++;
    s.buildings.push({ id: s.nextId++, type: type, owner: p, x: x, y: y });
    s.stats.built++;
    if (p === 1) s.stats.aiBuilt = (s.stats.aiBuilt || 0) + 1;
    K.addLog(s, (p === 0 ? 'Вы построили: ' : 'Враг построил: ') + def.name, p);
    return { ok: true, building: s.buildings[s.buildings.length - 1] };
  };

  /* Свободная клетка поблизости от казармы (или замка): ближайшая к казарме */
  K.spawnCellFor = function (s, p) {
    var enemy = s.players[K.enemyOf(p)].castle;
    var sources = K.buildingsOf(s, p, 'barracks');
    sources.push(s.players[p].castle);
    var best = null, bestScore = 1e9;
    for (var i = 0; i < sources.length; i++) {
      var src = sources[i];
      for (var r = 1; r <= 3; r++) {
        for (var y = src.y - r; y <= src.y + r; y++) {
          for (var x = src.x - r; x <= src.x + r; x++) {
            if (!K.inBounds(x, y)) continue;
            var d = Math.max(Math.abs(x - src.x), Math.abs(y - src.y));
            if (d !== r) continue;
            if (K.occupied(s, x, y)) continue;
            var score = r * 10 + K.dist({ x: x, y: y }, enemy) + i;
            if (score < bestScore) { bestScore = score; best = { x: x, y: y }; }
          }
        }
      }
    }
    return best;
  };

  K.canHire = function (s, p, type) {
    var def = K.UNITS[type];
    if (!def) return false;
    var barracks = K.buildingsOf(s, p, 'barracks').length;
    if (!barracks) return false;
    s.act = s.act || { built: [0, 0], hired: [0, 0] };
    if (s.act.hired[p] >= barracks) return false;
    if (!K.canAfford(s.players[p].res, def.cost)) return false;
    return !!K.spawnCellFor(s, p);
  };

  K.hire = function (s, p, type) {
    var def = K.UNITS[type];
    if (!def) return { ok: false, error: 'Неизвестный воин' };
    var barracks = K.buildingsOf(s, p, 'barracks').length;
    if (!barracks) return { ok: false, error: 'Нужна казарма' };
    s.act = s.act || { built: [0, 0], hired: [0, 0] };
    if (s.act.hired[p] >= barracks) return { ok: false, error: 'Казармы уже наняли воина в этот ход' };
    if (!K.canAfford(s.players[p].res, def.cost)) return { ok: false, error: 'Не хватает ресурсов' };
    var cell = K.spawnCellFor(s, p);
    if (!cell) return { ok: false, error: 'Нет места рядом с казармой' };
    K.pay(s.players[p].res, def.cost);
    s.act.hired[p]++;
    var u = {
      id: s.nextId++, type: type, owner: p, x: cell.x, y: cell.y,
      hp: def.hp, maxHp: def.hp, movesLeft: 0, attacked: false
    };
    s.units.push(u);
    s.stats.hired++;
    if (p === 1) s.stats.aiHired = (s.stats.aiHired || 0) + 1;
    K.addLog(s, (p === 0 ? 'Вы наняли: ' : 'Враг нанял: ') + def.name, p);
    return { ok: true, unit: u };
  };

  /* Достижимые клетки отрядом: карта "x,y" -> потраченные очки */
  K.reachableCells = function (s, unit) {
    var out = {};
    if (unit.attacked || unit.movesLeft <= 0) return out;
    var startKey = unit.x + ',' + unit.y;
    var queue = [{ x: unit.x, y: unit.y, d: 0 }];
    out[startKey] = 0;
    while (queue.length) {
      var cur = queue.shift();
      if (cur.d >= unit.movesLeft) continue;
      var nb = K.neighbors(cur.x, cur.y);
      for (var i = 0; i < nb.length; i++) {
        var nx = nb[i].x, ny = nb[i].y, key = nx + ',' + ny;
        if (out[key] !== undefined) continue;
        if (K.occupied(s, nx, ny)) continue;
        out[key] = cur.d + 1;
        queue.push({ x: nx, y: ny, d: cur.d + 1 });
      }
    }
    delete out[startKey];
    return out;
  };

  K.moveUnit = function (s, unit, x, y) {
    if (!K.inBounds(x, y)) return { ok: false, error: 'За пределами карты' };
    if (unit.attacked) return { ok: false, error: 'Воин уже атаковал' };
    var reach = K.reachableCells(s, unit);
    var key = x + ',' + y;
    if (reach[key] === undefined) return { ok: false, error: 'Туда не дойти' };
    unit.movesLeft = 0;
    unit.x = x;
    unit.y = y;
    return { ok: true };
  };

  K.counterMult = function (attType, defType) {
    if (K.BEATS[attType] === defType) return K.COUNTER_WIN;
    if (K.BEATS[defType] === attType) return K.COUNTER_LOSE;
    return 1;
  };

  /* Все вражеские цели в радиусе атаки отряда */
  K.attackTargets = function (s, unit) {
    var def = K.UNITS[unit.type];
    var out = [];
    if (unit.attacked) return out;
    var enemy = K.enemyOf(unit.owner);
    s.units.forEach(function (u) {
      if (u.owner === enemy && K.dist(unit, u) <= def.range) out.push({ kind: 'unit', ref: u, owner: enemy });
    });
    var c = s.players[enemy].castle;
    if (c.hp > 0 && K.dist(unit, c) <= def.range) out.push({ kind: 'castle', ref: c, owner: enemy });
    return out;
  };

  K.previewDamage = function (attType, targetKind, targetRef) {
    var atk = K.UNITS[attType].atk;
    if (targetKind === 'castle') return Math.max(1, Math.round(atk * K.CASTLE_DMG_MULT));
    return Math.max(1, Math.round(atk * K.counterMult(attType, targetRef.type)));
  };

  K.attack = function (s, unit, targetKind, target) {
    if (unit.attacked) return { ok: false, error: 'Воин уже атаковал' };
    var enemy = K.enemyOf(unit.owner);
    var dmg, killed = false;
    if (targetKind === 'unit') {
      if (target.owner !== enemy) return { ok: false, error: 'Это не враг' };
      if (K.dist(unit, target) > K.UNITS[unit.type].range) return { ok: false, error: 'Слишком далеко' };
      dmg = K.previewDamage(unit.type, 'unit', target);
      target.hp -= dmg;
      if (target.hp <= 0) {
        killed = true;
        s.units = s.units.filter(function (u) { return u.id !== target.id; });
        if (unit.owner === 0) s.stats.kills++;
        K.addLog(s, (unit.owner === 0 ? 'Ваш ' : 'Враг ') + K.UNITS[unit.type].name + ' уничтожил ' + K.UNITS[target.type].name, unit.owner);
      }
    } else if (targetKind === 'castle') {
      var c = s.players[enemy].castle;
      if (K.dist(unit, c) > K.UNITS[unit.type].range) return { ok: false, error: 'Слишком далеко' };
      dmg = K.previewDamage(unit.type, 'castle', c);
      c.hp = Math.max(0, c.hp - dmg);
      K.addLog(s, (unit.owner === 0 ? 'Ваш ' : 'Враг ') + K.UNITS[unit.type].name + ' бьёт замок на ' + dmg, unit.owner);
    } else {
      return { ok: false, error: 'Неизвестная цель' };
    }
    unit.attacked = true;
    unit.movesLeft = 0;
    if (unit.owner === 0) s.stats.dmg += dmg;
    else s.stats.aiDmg = (s.stats.aiDmg || 0) + dmg;
    K.checkWinner(s);
    return { ok: true, damage: dmg, killed: killed, winner: s.winner };
  };

  K.checkWinner = function (s) {
    if (s.winner !== null) return s.winner;
    if (s.players[1].castle.hp <= 0) s.winner = 0;
    else if (s.players[0].castle.hp <= 0) s.winner = 1;
    return s.winner;
  };

  K.endTurn = function (s) {
    if (s.winner !== null) return s.winner;
    var next = K.enemyOf(s.current);
    s.current = next;
    if (next === 0) s.turn++;
    K.startTurn(s, next);
    K.checkWinner(s);
    return s.winner;
  };

  /* Есть ли у игрока хоть какой-то полезный ход (для подсказок) */
  K.hasAnyMove = function (s, p) {
    var us = K.unitsOf(s, p);
    for (var i = 0; i < us.length; i++) {
      var u = us[i];
      if (!u.attacked && (u.movesLeft > 0 || K.attackTargets(s, u).length)) return true;
    }
    if (K.buildingsOf(s, p, 'barracks').length) {
      for (var j = 0; j < K.UNIT_ORDER.length; j++) if (K.canHire(s, p, K.UNIT_ORDER[j])) return true;
    }
    if (K.buildingsOf(s, p).length < K.MAX_BUILDINGS) {
      var types = K.BUILDING_ORDER;
      for (var k = 0; k < types.length; k++) {
        if (K.canAfford(s.players[p].res, K.BUILDINGS[types[k]].cost)) return true;
      }
    }
    return false;
  };

  K.totalHp = function (s, owner) {
    return K.unitsOf(s, owner).reduce(function (a, u) { return a + u.hp; }, 0);
  };
})();

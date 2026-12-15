/* Простой, но осмысленный ИИ. Работает для любого игрока (0 или 1) */
(function () {
  var K = (window.KG = window.KG || {});

  function roll(s, salt) {
    var v = Math.sin((s.turn * 131 + s.nextId * 17 + salt * 53) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  }

  function pickBuildType(s, p) {
    var counts = { farm: 0, sawmill: 0, mine: 0, barracks: 0 };
    K.buildingsOf(s, p).forEach(function (b) { counts[b.type]++; });
    var res = s.players[p].res;
    var order = [];
    if (counts.barracks < 1) order.push('barracks');
    if (res.wood < 18 && counts.sawmill < 2) order.push('sawmill');
    if (res.gold < 22 && counts.mine < 2) order.push('mine');
    if (res.food < 20 && counts.farm < 2) order.push('farm');
    order.push('farm', 'sawmill', 'mine');
    if (counts.barracks < 2 && K.unitsOf(s, p).length >= 3) order.push('barracks');
    for (var i = 0; i < order.length; i++) {
      var t = order[i];
      if (K.canAfford(res, K.BUILDINGS[t].cost)) return t;
    }
    return null;
  }

  function pickBuildCell(s, p) {
    var cells = K.validBuildCells(s, p);
    var own = s.players[p].castle;
    var enemy = s.players[K.enemyOf(p)].castle;
    var best = null, bestScore = 1e9;
    for (var key in cells) {
      var parts = key.split(',');
      var c = { x: +parts[0], y: +parts[1] };
      // Компактная база у своего замка, чуть ближе к врагу при равенстве
      var score = K.dist(c, own) * 10 + K.dist(c, enemy);
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  }

  function aiBuild(s, p) {
    var d = K.DIFFS[s.difficulty];
    if (roll(s, 1) > d.aiBuildChance) return;
    if (K.buildingsOf(s, p).length >= K.MAX_BUILDINGS) return;
    var type = pickBuildType(s, p);
    if (!type) return;
    var cell = pickBuildCell(s, p);
    if (cell) K.build(s, p, type, cell.x, cell.y);
  }

  function pickHireType(s, p) {
    var enemy = K.enemyOf(p);
    var enemyUnits = K.unitsOf(s, enemy);
    var best = null, bestScore = -1e9;
    K.UNIT_ORDER.forEach(function (type, idx) {
      if (!K.canHire(s, p, type)) return;
      var score = 10 + roll(s, 7 + idx) * 2;
      enemyUnits.forEach(function (e) {
        if (K.BEATS[type] === e.type) score += 3;
        if (K.BEATS[e.type] === type) score -= 2;
      });
      if (!enemyUnits.length) score += (s.turn + idx) % 3;
      if (score > bestScore) { bestScore = score; best = type; }
    });
    return best;
  }

  function aiHire(s, p) {
    var hired = 0;
    while (hired < 5) {
      var type = pickHireType(s, p);
      if (!type) break;
      var r = K.hire(s, p, type);
      if (!r.ok) break;
      hired++;
    }
  }

  function targetsFrom(s, unit, x, y) {
    var def = K.UNITS[unit.type];
    var enemy = K.enemyOf(unit.owner);
    var here = { x: x, y: y };
    var out = [];
    s.units.forEach(function (u) {
      if (u.owner === enemy && K.dist(here, u) <= def.range) out.push({ kind: 'unit', ref: u });
    });
    var c = s.players[enemy].castle;
    if (c.hp > 0 && K.dist(here, c) <= def.range) out.push({ kind: 'castle', ref: c });
    return out;
  }

  function scoreTarget(unit, t) {
    var enemy = K.enemyOf(unit.owner);
    var dmg = K.previewDamage(unit.type, t.kind, t.ref);
    if (t.kind === 'castle') {
      return 1000 + dmg * 20 + (s_castleLethal(t.ref, dmg) ? 5000 : 0);
    }
    var lethal = dmg >= t.ref.hp;
    return 200 + dmg * 15 + (lethal ? 400 + K.UNITS[t.ref.type].atk * 10 : 0);
  }

  function s_castleLethal(c, dmg) { return c.hp - dmg <= 0; }

  function planUnit(s, u) {
    var enemy = K.enemyOf(u.owner);
    var enemyCastle = s.players[enemy].castle;
    var reach = K.reachableCells(s, u);
    var cells = [{ x: u.x, y: u.y, d: 0 }];
    for (var key in reach) {
      var parts = key.split(',');
      cells.push({ x: +parts[0], y: +parts[1], d: reach[key] });
    }
    var best = { x: u.x, y: u.y, target: null, score: -1e9 };
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      var posScore = -K.dist(c, enemyCastle) * 3;
      var tg = targetsFrom(s, u, c.x, c.y);
      if (!tg.length) {
        if (posScore > best.score) best = { x: c.x, y: c.y, target: null, score: posScore };
        continue;
      }
      for (var j = 0; j < tg.length; j++) {
        var sc = scoreTarget(u, tg[j]) + posScore;
        if (sc > best.score) best = { x: c.x, y: c.y, target: tg[j], score: sc };
      }
    }
    return best;
  }

  K.aiTurn = function (s, p) {
    if (s.winner !== null) return;
    var aggro = K.DIFFS[s.difficulty].aiAggro;
    aiBuild(s, p);
    aiHire(s, p);
    var ids = K.unitsOf(s, p).map(function (u) { return u.id; });
    for (var i = 0; i < ids.length; i++) {
      if (s.winner !== null) break;
      var u = K.unitById(s, ids[i]);
      if (!u) continue;
      // На лёгком/обычном часть воинов может «задуматься»
      if (roll(s, 10 + i) > aggro + 0.15) continue;
      var plan = planUnit(s, u);
      if (plan.x !== u.x || plan.y !== u.y) {
        var mv = K.moveUnit(s, u, plan.x, plan.y);
        if (!mv.ok) continue;
      }
      if (plan.target) {
        var t = plan.target;
        if (t.kind === 'unit') {
          var live = K.unitById(s, t.ref.id);
          if (live && K.dist(u, live) <= K.UNITS[u.type].range) K.attack(s, u, 'unit', live);
        } else {
          K.attack(s, u, 'castle', s.players[K.enemyOf(p)].castle);
        }
      }
    }
  };
})();

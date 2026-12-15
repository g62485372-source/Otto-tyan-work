/* Самопроверка логики (без экрана) и запуск интерфейса */
(function () {
  var K = (window.KG = window.KG || {});

  function validateState(s) {
    var seen = {};
    function checkCell(obj, name) {
      if (!K.inBounds(obj.x, obj.y)) return name + ': выход за границы карты (' + obj.x + ',' + obj.y + ')';
      var key = obj.x + ',' + obj.y;
      if (seen[key]) return name + ': две сущности на клетке ' + key;
      seen[key] = true;
      return null;
    }
    for (var p = 0; p < 2; p++) {
      var pl = s.players[p];
      var err = checkCell(pl.castle, 'замок' + p);
      if (err) return err;
      if (!isFinite(pl.castle.hp) || pl.castle.hp < 0 || pl.castle.hp > pl.castle.maxHp) return 'неверное ХП замка';
      for (var r = 0; r < K.RES.length; r++) {
        var rk = K.RES[r];
        if (typeof pl.res[rk] !== 'number' || !isFinite(pl.res[rk]) || pl.res[rk] < 0) {
          return 'плохой ресурс ' + rk + ': ' + pl.res[rk];
        }
      }
    }
    for (var i = 0; i < s.buildings.length; i++) {
      var b = s.buildings[i];
      err = checkCell(b, 'постройка');
      if (err) return err;
      if (!K.BUILDINGS[b.type]) return 'неизвестная постройка ' + b.type;
    }
    for (var j = 0; j < s.units.length; j++) {
      var u = s.units[j];
      err = checkCell(u, 'отряд');
      if (err) return err;
      if (!K.UNITS[u.type]) return 'неизвестный отряд ' + u.type;
      if (!isFinite(u.hp) || u.hp <= 0 || u.hp > u.maxHp) return 'неверное ХП отряда';
      if (u.movesLeft < 0) return 'отрицательные очки движения';
    }
    if (s.winner !== null) {
      var loser = s.winner === 0 ? 1 : 0;
      if (s.players[loser].castle.hp > 0) return 'победитель есть, а замок жив';
    }
    return null;
  }
  K.validateState = validateState;

  K.selftest = function () {
    try {
      var diffs = K.DIFF_ORDER;
      for (var di = 0; di < diffs.length; di++) {
        var diff = diffs[di];
        var s = K.createGame(diff);
        var guard = 0;
        while (s.winner === null && guard < 160) {
          K.aiTurn(s, 0);
          var verr = validateState(s);
          if (verr) return diff + ': ' + verr;
          if (s.winner !== null) break;
          K.endTurn(s);
          if (s.winner !== null) break;
          K.aiTurn(s, 1);
          verr = validateState(s);
          if (verr) return diff + ': ' + verr;
          if (s.winner !== null) break;
          K.endTurn(s);
          guard++;
        }
        if (s.winner !== 0 && s.winner !== 1) return diff + ': игра не закончилась за ' + guard + ' ходов';
        var finalErr = validateState(s);
        if (finalErr) return diff + ': ' + finalErr;
      }

      // Случайные действия игрока + экономика + ИИ
      var s2 = K.createGame('normal');
      var testRandom = function (n) {
        var v = Math.sin(n * 12.9898) * 43758.5453;
        return v - Math.floor(v);
      };
      var step = 0;
      while (s2.winner === null && step < 80) {
        var res = s2.players[0].res;
        // постройка
        if (testRandom(step) < 0.5) {
          var bkeys = K.BUILDING_ORDER;
          var bt = bkeys[Math.floor(testRandom(step + 1) * bkeys.length)];
          var cells = K.validBuildCells(s2, 0);
          var keys = Object.keys(cells);
          if (K.canAfford(res, K.BUILDINGS[bt].cost) && keys.length) {
            var k = keys[Math.floor(testRandom(step + 2) * keys.length)].split(',');
            K.build(s2, 0, bt, +k[0], +k[1]);
          }
        }
        // найм
        for (var h = 0; h < 3; h++) {
          var ut = K.UNIT_ORDER[Math.floor(testRandom(step + 5 + h) * 3)];
          if (K.canHire(s2, 0, ut)) K.hire(s2, 0, ut);
        }
        // действия отрядов
        var ids = K.unitsOf(s2, 0).map(function (u) { return u.id; });
        for (var ui = 0; ui < ids.length; ui++) {
          var u = K.unitById(s2, ids[ui]);
          if (!u) continue;
          var tg = K.attackTargets(s2, u);
          if (tg.length && testRandom(step + 20 + ui) < 0.8) {
            var t = tg[Math.floor(testRandom(step + 30 + ui) * tg.length)];
            K.attack(s2, u, t.kind, t.ref);
            if (s2.winner !== null) break;
            continue;
          }
          var reach = K.reachableCells(s2, u);
          var rkeys = Object.keys(reach);
          if (rkeys.length && testRandom(step + 40 + ui) < 0.8) {
            var rk = rkeys[Math.floor(testRandom(step + 50 + ui) * rkeys.length)].split(',');
            K.moveUnit(s2, u, +rk[0], +rk[1]);
            var tg2 = K.attackTargets(s2, u);
            if (tg2.length) K.attack(s2, u, tg2[0].kind, tg2[0].ref);
          }
        }
        var e2 = validateState(s2);
        if (e2) return 'случайная игра: ' + e2;
        if (s2.winner !== null) break;
        K.endTurn(s2);
        if (s2.winner !== null) break;
        K.aiTurn(s2, 1);
        e2 = validateState(s2);
        if (e2) return 'случайная игра (ИИ): ' + e2;
        if (s2.winner !== null) break;
        K.endTurn(s2);
        step++;
      }
      if (s2.winner === null) return 'случайная игра не закончилась за 80 ходов';
      if (validateState(s2)) return 'случайная игра: ' + validateState(s2);

      // Новая игра действительно сбрасывает состояние
      var fresh = K.createGame('easy');
      if (fresh.turn !== 1 || fresh.units.length !== 0 || fresh.winner !== null) return 'новая игра не сброшена';
      return true;
    } catch (e) {
      return 'исключение: ' + (e && e.message ? e.message : e);
    }
  };

  window.__selftest = function () {
    return K.selftest();
  };
})();

/* Запуск приложения */
(function () {
  var K = window.KG;
  function boot() {
    K.Screens.init({
      onPlay: function (diff) { K.Game.newGame(diff); },
      onContinue: function () { K.Game.continueGame(); },
      onPause: function (p) { K.Game.onPause(p); },
      onResume: function () { K.Game.onResume(); },
      onRestart: function () { K.Game.restart(); },
      onMenu: function () { K.Game.returnToMenu(); },
      onAgain: function () { K.Game.restart(); }
    });
    K.Game.init();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

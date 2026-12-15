/* Игровой экран: канвас, HUD, панель действий, ввод, ход игрока и ИИ */
(function () {
  var K = (window.KG = window.KG || {});
  var S = null;
  var board, ctx, cell = 46, boardSize = 368, dpr = 1;

  var sel = null;            // {kind:'unit'|'building'|'castle', owner, id}
  var mode = 'main';         // main | build | hire | place
  var placeType = null;
  var busy = false;
  var paused = false;
  var pendingAI = false;
  var timerAI = null;
  var floaters = [];
  var lastFlash = { gold: 0, wood: 0, food: 0 };
  var colors = {
    p: '#3b82f6', pDark: '#1d4ed8', e: '#ef4444', eDark: '#b91c1c',
    tileA: '#2f6040', tileB: '#2a5739'
  };

  function $(id) { return document.getElementById(id); }
  function ownerColor(o) { return o === 0 ? colors.p : colors.e; }
  function ownerColorDark(o) { return o === 0 ? colors.pDark : colors.eDark; }

  /* ---------------- Размер канваса ---------------- */
  function resize() {
    if (!board) return;
    var availW = Math.min(window.innerWidth - 16, 400);
    var availH = window.innerHeight - 58 - 24 - 78 - 150 - 40;
    boardSize = Math.floor(Math.max(220, Math.min(availW, availH, 400)));
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    board.width = Math.round(boardSize * dpr);
    board.height = Math.round(boardSize * dpr);
    board.style.width = boardSize + 'px';
    board.style.height = boardSize + 'px';
    cell = boardSize / K.SIZE;
  }

  /* ---------------- Отрисовка карты ---------------- */
  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function drawBuildingIcon(c, x, y, type) {
    var cx = x + cell / 2, cy = y + cell / 2, s = cell * 0.26;
    c.save();
    c.lineWidth = Math.max(1.5, cell * 0.045);
    if (type === 'farm') {
      c.strokeStyle = '#fde047';
      for (var i = -1; i <= 1; i++) {
        c.beginPath();
        c.moveTo(cx + i * s * 0.7, cy + s);
        c.lineTo(cx + i * s * 0.7, cy - s * 0.9);
        c.stroke();
        c.beginPath();
        c.arc(cx + i * s * 0.7, cy - s * 0.9, s * 0.25, 0, 7);
        c.stroke();
      }
    } else if (type === 'sawmill') {
      c.fillStyle = '#b45309';
      c.fillRect(cx - s * 0.7, cy - s * 0.2, s * 1.4, s * 1.1);
      c.fillStyle = '#22c55e';
      c.beginPath();
      c.moveTo(cx, cy - s * 1.15);
      c.lineTo(cx + s * 0.85, cy - s * 0.05);
      c.lineTo(cx - s * 0.85, cy - s * 0.05);
      c.closePath();
      c.fill();
    } else if (type === 'mine') {
      c.fillStyle = '#94a3b8';
      c.beginPath();
      c.moveTo(cx - s, cy + s);
      c.lineTo(cx - s * 0.2, cy - s * 0.9);
      c.lineTo(cx + s, cy + s);
      c.closePath();
      c.fill();
      c.fillStyle = '#fbbf24';
      c.beginPath();
      c.arc(cx + s * 0.35, cy + s * 0.2, s * 0.34, 0, 7);
      c.fill();
    } else if (type === 'barracks') {
      c.strokeStyle = '#fef2f2';
      c.lineWidth = Math.max(2, cell * 0.06);
      c.beginPath();
      c.moveTo(cx - s * 0.75, cy - s * 0.65);
      c.lineTo(cx + s * 0.75, cy + s * 0.65);
      c.moveTo(cx + s * 0.75, cy - s * 0.65);
      c.lineTo(cx - s * 0.75, cy + s * 0.65);
      c.stroke();
    }
    c.restore();
  }

  function drawHpBar(c, x, y, w, frac) {
    frac = Math.max(0, Math.min(1, frac));
    var h = Math.max(3, cell * 0.085);
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.fillRect(x, y, w, h);
    c.fillStyle = frac > 0.5 ? '#4ade80' : (frac > 0.25 ? '#facc15' : '#f87171');
    c.fillRect(x, y, w * frac, h);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    c.restore();
  }

  function drawCastle(c, p) {
    var cs = S.players[p].castle;
    var x = cs.x * cell, y = cs.y * cell;
    var cx = x + cell / 2, w = cell * 0.56, h = cell * 0.5;
    var top = y + cell * 0.26;
    c.save();
    c.fillStyle = ownerColorDark(p);
    roundRect(c, cx - w / 2, top, w, h, cell * 0.07);
    c.fill();
    c.fillStyle = ownerColor(p);
    c.strokeStyle = '#f8fafc';
    c.lineWidth = Math.max(1.2, cell * 0.035);
    roundRect(c, cx - w / 2, top, w, h, cell * 0.07);
    c.fill();
    c.stroke();
    for (var i = 0; i < 3; i++) {
      var bw = w / 3;
      c.fillStyle = ownerColor(p);
      c.fillRect(cx - w / 2 + i * bw + bw * 0.12, top - cell * 0.11, bw * 0.68, cell * 0.13);
    }
    c.fillStyle = '#1f2937';
    roundRect(c, cx - cell * 0.07, top + h - cell * 0.2, cell * 0.14, cell * 0.2, cell * 0.05);
    c.fill();
    c.strokeStyle = '#f8fafc';
    c.lineWidth = Math.max(1.2, cell * 0.03);
    c.beginPath();
    c.moveTo(cx, top - cell * 0.1);
    c.lineTo(cx, top - cell * 0.32);
    c.stroke();
    c.fillStyle = ownerColor(p);
    c.beginPath();
    c.moveTo(cx, top - cell * 0.32);
    c.lineTo(cx + cell * 0.18, top - cell * 0.26);
    c.lineTo(cx, top - cell * 0.2);
    c.closePath();
    c.fill();
    c.restore();
    drawHpBar(c, x + cell * 0.12, y + cell * 0.08, cell * 0.76, cs.hp / cs.maxHp);
  }

  function unitLetter(type) {
    return type === 'sword' ? 'М' : (type === 'bow' ? 'Л' : 'В');
  }

  function drawUnit(c, u, t) {
    var cx = u.x * cell + cell / 2, cy = u.y * cell + cell / 2;
    var r = cell * 0.33;
    var isSel = sel && sel.kind === 'unit' && sel.id === u.id;
    c.save();
    if (u.attacked) c.globalAlpha = 0.65;
    if (isSel && !busy) {
      var puls = 0.5 + 0.5 * Math.sin(t / 180);
      c.strokeStyle = 'rgba(251,191,36,' + (0.55 + 0.45 * puls) + ')';
      c.lineWidth = Math.max(2, cell * 0.075);
      c.beginPath();
      c.arc(cx, cy, r + cell * 0.08 + puls * cell * 0.025, 0, 7);
      c.stroke();
    }
    c.fillStyle = ownerColorDark(u.owner);
    c.beginPath();
    c.arc(cx, cy, r, 0, 7);
    c.fill();
    c.fillStyle = ownerColor(u.owner);
    c.beginPath();
    c.arc(cx, cy, r * 0.86, 0, 7);
    c.fill();
    c.strokeStyle = '#f8fafc';
    c.lineWidth = Math.max(1.4, cell * 0.04);
    c.beginPath();
    c.arc(cx, cy, r, 0, 7);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '700 ' + Math.round(cell * 0.38) + 'px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(unitLetter(u.type), cx, cy + cell * 0.01);
    c.restore();
    drawHpBar(c, u.x * cell + cell * 0.16, u.y * cell + cell * 0.82, cell * 0.68, u.hp / u.maxHp);
  }

  function drawBoard(t) {
    if (!S || !ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, boardSize, boardSize);
    var x, y, key, i;
    for (y = 0; y < K.SIZE; y++) {
      for (x = 0; x < K.SIZE; x++) {
        ctx.fillStyle = (x + y) % 2 ? colors.tileA : colors.tileB;
        ctx.fillRect(x * cell, y * cell, cell, cell);
        ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * cell + 0.5, y * cell + 0.5, cell - 1, cell - 1);
      }
    }
    if (mode === 'place' && placeType && !busy) {
      var vc = K.validBuildCells(S, 0);
      for (key in vc) {
        var vp = key.split(',');
        var vx = +vp[0] * cell, vy = +vp[1] * cell;
        ctx.fillStyle = 'rgba(134,239,172,0.30)';
        ctx.fillRect(vx + 2, vy + 2, cell - 4, cell - 4);
        ctx.strokeStyle = 'rgba(134,239,172,0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(vx + 3, vy + 3, cell - 6, cell - 6);
        ctx.setLineDash([]);
      }
    }
    var selUnit = null;
    if (sel && sel.kind === 'unit' && sel.owner === 0 && !busy && S.current === 0) {
      selUnit = K.unitById(S, sel.id);
    }
    if (selUnit && !selUnit.attacked) {
      var reach = K.reachableCells(S, selUnit);
      for (key in reach) {
        var rp = key.split(',');
        var rx = +rp[0] * cell + cell / 2, ry = +rp[1] * cell + cell / 2;
        ctx.fillStyle = 'rgba(96,165,250,0.36)';
        ctx.beginPath();
        ctx.arc(rx, ry, cell * 0.22, 0, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(147,197,253,0.9)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      var tg = K.attackTargets(S, selUnit);
      for (i = 0; i < tg.length; i++) {
        var tx = tg[i].ref.x * cell, ty = tg[i].ref.y * cell;
        ctx.fillStyle = 'rgba(239,68,68,0.30)';
        ctx.fillRect(tx + 2, ty + 2, cell - 4, cell - 4);
        ctx.strokeStyle = 'rgba(248,113,113,0.95)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx + 3, ty + 3, cell - 6, cell - 6);
      }
    }
    for (i = 0; i < S.buildings.length; i++) {
      var b = S.buildings[i];
      var bx = b.x * cell, by = b.y * cell;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      roundRect(ctx, bx + cell * 0.1, by + cell * 0.14, cell * 0.8, cell * 0.8, cell * 0.14);
      ctx.fill();
      ctx.fillStyle = ownerColorDark(b.owner);
      roundRect(ctx, bx + cell * 0.09, by + cell * 0.09, cell * 0.82, cell * 0.82, cell * 0.14);
      ctx.fill();
      ctx.strokeStyle = ownerColor(b.owner);
      ctx.lineWidth = Math.max(1.5, cell * 0.045);
      roundRect(ctx, bx + cell * 0.09, by + cell * 0.09, cell * 0.82, cell * 0.82, cell * 0.14);
      ctx.stroke();
      drawBuildingIcon(ctx, bx, by, b.type);
    }
    drawCastle(ctx, 0);
    drawCastle(ctx, 1);
    for (i = 0; i < S.units.length; i++) drawUnit(ctx, S.units[i], t);
    var pulse = 0.5 + 0.5 * Math.sin(t / 500);
    for (var p = 0; p < 2; p++) {
      var cs = S.players[p].castle;
      ctx.strokeStyle = 'rgba(251,191,36,' + (0.15 + 0.25 * pulse) + ')';
      ctx.lineWidth = 2;
      ctx.strokeRect(cs.x * cell + 2, cs.y * cell + 2, cell - 4, cell - 4);
    }
    for (i = 0; i < floaters.length; i++) {
      var f = floaters[i];
      var k = (t - f.start) / f.ttl;
      if (k >= 1 || k < 0) continue;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.font = '800 ' + Math.round(cell * 0.36) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.fillStyle = f.color;
      var fx = f.x * cell + cell / 2;
      var fy = f.y * cell + cell / 2 - k * cell * 0.75;
      ctx.strokeText(f.text, fx, fy);
      ctx.fillText(f.text, fx, fy);
      ctx.restore();
    }
  }

  function addFloater(x, y, text, color) {
    floaters.push({ x: x, y: y, text: text, color: color || '#ffffff', start: performance.now(), ttl: 900 });
    if (floaters.length > 20) floaters.shift();
  }

  /* ---------------- HUD, информация, панель ---------------- */
  function selectedTarget() {
    if (!sel || !S) return null;
    if (sel.kind === 'unit') {
      var u = K.unitById(S, sel.id);
      return u ? { kind: 'unit', ref: u, owner: u.owner } : null;
    }
    if (sel.kind === 'building') {
      for (var i = 0; i < S.buildings.length; i++) {
        if (S.buildings[i].id === sel.id) return { kind: 'building', ref: S.buildings[i], owner: S.buildings[i].owner };
      }
      return null;
    }
    if (sel.kind === 'castle') {
      var c = S.players[sel.owner].castle;
      return { kind: 'castle', ref: c, owner: sel.owner };
    }
    return null;
  }

  function whoText(owner) { return owner === 0 ? 'Твой' : 'Враг'; }

  function infoHtml() {
    if (!S) return '';
    if (busy) return '<div class="title">Ход врага…</div><div class="muted">Противник строит, нанимает и атакует.</div>';
    if (mode === 'place' && placeType) {
      var pd = K.BUILDINGS[placeType];
      return '<div class="title">Постройка: ' + pd.name + '</div><div class="muted">Тапни зелёную клетку рядом со своим замком или постройкой.</div>';
    }
    if (mode === 'build') {
      return '<div class="title">Что построить?</div><div class="muted">Одна постройка за ход. Ферма +5 еды, лесопилка +4 дерева, рудник +4 золота, казарма — для найма.</div>';
    }
    if (mode === 'hire') {
      return '<div class="title">Найм воинов</div><div class="muted">Один воин с казармы за ход. Мечник бьёт всадника, всадник — лучника, лучник — мечника.</div>';
    }
    var t = selectedTarget();
    if (!t) {
      return '<div class="title">Твой ход</div><div class="muted">Тапни синего воина, затем клетку для хода или врага для атаки. Цель — разрушить красный замок.</div>';
    }
    if (t.kind === 'unit') {
      var u = t.ref, ud = K.UNITS[u.type];
      var strong = K.BEATS[u.type], weak = null;
      for (var k in K.BEATS) if (K.BEATS[k] === u.type) weak = k;
      var line = '<div class="title">' + whoText(t.owner) + ' ' + ud.name + ' · ❤️ ' + u.hp + '/' + u.maxHp + '</div>';
      if (t.owner === 0) {
        line += '<div>Ход: ' + u.movesLeft + '/' + ud.move + ' · Дальность: ' + ud.range + ' · Атака: ' +
          (u.attacked ? '<span class="bad">уже была</span>' : '<span class="good">готова</span>') + '</div>';
      } else {
        line += '<div>Ход: ' + ud.move + ' · Дальность: ' + ud.range + ' · Атака: ' + ud.atk + '</div>';
      }
      line += '<div class="muted">Силён против: ' + K.UNITS[strong].name + ' · Слаб против: ' + K.UNITS[weak].name + '</div>';
      return line;
    }
    if (t.kind === 'building') {
      var b = t.ref, bd = K.BUILDINGS[b.type];
      return '<div class="title">' + whoText(t.owner) + ' ' + bd.name + '</div><div>' + bd.desc + '</div>' +
        '<div class="muted">' + (b.owner === 0 ? 'Твоя постройка. Воины появляются рядом с казармой.' : 'Вражеская постройка.') + '</div>';
    }
    if (t.kind === 'castle') {
      var c = t.ref;
      return '<div class="title">' + (t.owner === 0 ? 'Твой замок' : 'Замок врага') + ' · ❤️ ' + c.hp + '/' + c.maxHp + '</div>' +
        '<div class="muted">' + (t.owner === 0 ? 'Защити его! При падении — поражение.' : 'Разрушь его, чтобы победить!') + '</div>';
    }
    return '';
  }

  function panelHtml() {
    if (!S) return '';
    if (busy) {
      return '<div class="panel-title">⏳ Ход врага…</div>' +
        '<div class="row"><button class="btn col" disabled>🏗<span>Строить</span></button>' +
        '<button class="btn col" disabled>⚔️<span>Нанять</span></button></div>' +
        '<button class="btn primary big" disabled>➡ Закончить ход</button>';
    }
    if (mode === 'place') {
      return '<div class="row"><button class="btn" data-act="cancel-place">✖ Отмена</button></div>';
    }
    if (mode === 'build') {
      var res = S.players[0].res;
      var cells = K.validBuildCells(S, 0);
      var noPlace = Object.keys(cells).length === 0;
      var h = '<div class="panel-title">Постройки · 1 за ход</div><div class="grid2">';
      for (var i = 0; i < K.BUILDING_ORDER.length; i++) {
        var t = K.BUILDING_ORDER[i], d = K.BUILDINGS[t];
        var dis = noPlace || !K.canAfford(res, d.cost);
        h += '<button class="btn col" data-act="build" data-type="' + t + '"' + (dis ? ' disabled' : '') + '>' +
          '<span>' + d.icon + ' ' + d.name + '</span><span class="costline">' + K.costText(d.cost) + '</span><span class="sub">' + d.desc + '</span></button>';
      }
      h += '</div><div class="row"><button class="btn" data-act="back">← Назад</button></div>';
      return h;
    }
    if (mode === 'hire') {
      var h2 = '<div class="panel-title">Найм · 1 воин с казармы за ход</div><div class="unit-row">';
      for (var j = 0; j < K.UNIT_ORDER.length; j++) {
        var ut = K.UNIT_ORDER[j], ud = K.UNITS[ut];
        var dis2 = !K.canHire(S, 0, ut);
        h2 += '<button class="btn col" data-act="hire" data-type="' + ut + '"' + (dis2 ? ' disabled' : '') + '>' +
          '<span class="uname">' + ud.icon + ' ' + ud.name + '</span><span class="ucost">' + K.costText(ud.cost) + '</span>' +
          '<span class="sub">❤️' + ud.hp + ' ⚔️' + ud.atk + ' 👟' + ud.move + ' 🎯' + ud.range + '</span></button>';
      }
      h2 += '</div><div class="row"><button class="btn" data-act="back">← Назад</button></div>';
      return h2;
    }
    return '<div class="row"><button class="btn col" data-act="mode-build">🏗<span>Строить</span></button>' +
      '<button class="btn col" data-act="mode-hire">⚔️<span>Нанять</span></button></div>' +
      '<button class="btn primary big" data-act="end-turn">➡ Закончить ход</button>';
  }

  function renderDom() {
    if (!S) return;
    var res = S.players[0].res;
    K.RES.forEach(function (r) {
      var el = $('res' + r.charAt(0).toUpperCase() + r.slice(1));
      if (!el) return;
      if (el.textContent !== String(res[r])) {
        el.textContent = res[r];
        if (lastFlash[r] !== res[r]) {
          var box = el.parentNode;
          box.classList.remove('flash');
          void box.offsetWidth;
          box.classList.add('flash');
        }
      }
      lastFlash[r] = res[r];
    });
    var diff = K.DIFFS[S.difficulty];
    var ban = $('banner');
    ban.classList.remove('enemy', 'good');
    if (busy) {
      ban.textContent = 'Ход врага…';
      ban.classList.add('enemy');
    } else if (mode === 'place' && placeType) {
      ban.textContent = 'Выбери клетку для постройки';
      ban.classList.add('good');
    } else {
      ban.textContent = 'Ход ' + S.turn + ' · ' + (diff ? diff.name : '') +
        ' · Войск: ' + K.unitsOf(S, 0).length + ' против ' + K.unitsOf(S, 1).length;
    }
    $('info').innerHTML = infoHtml();
    $('panel').innerHTML = panelHtml();
  }

  /* ---------------- Сохранение и завершение ---------------- */
  function afterPlayerAction() {
    if (S.winner === null) K.saveGame(S);
    renderDom();
    drawBoard(performance.now());
  }

  function clearTimers() {
    if (timerAI) { clearTimeout(timerAI); timerAI = null; }
    pendingAI = false;
  }

  function finishGame() {
    clearTimers();
    busy = false;
    mode = 'main';
    placeType = null;
    sel = null;
    K.clearSave();
    renderDom();
    K.Screens.showResult(S.winner, S);
  }

  function runAI() {
    if (!S || !busy) return;
    if (S.winner !== null) { finishGame(); return; }
    K.aiTurn(S, 1);
    renderDom();
    if (S.winner !== null) { finishGame(); return; }
    K.endTurn(S);
    busy = false;
    renderDom();
    K.saveGame(S);
    if (S.winner !== null) finishGame();
  }

  function scheduleAI() {
    timerAI = setTimeout(function () {
      timerAI = null;
      if (paused) { pendingAI = true; return; }
      runAI();
    }, 520);
  }

  function endPlayerTurn() {
    if (!S || busy || S.winner !== null || paused) return;
    if (S.current !== 0) return;
    K.Screens.sfx('turn');
    busy = true;
    mode = 'main';
    placeType = null;
    sel = null;
    floaters = [];
    K.endTurn(S);
    if (S.winner !== null) { finishGame(); return; }
    renderDom();
    scheduleAI();
  }

  /* ---------------- Ввод ---------------- */
  function selectAt(x, y) {
    var occ = K.occupied(S, x, y);
    if (occ && occ.kind === 'unit') sel = { kind: 'unit', owner: occ.owner, id: occ.ref.id };
    else if (occ && occ.kind === 'building') sel = { kind: 'building', owner: occ.owner, id: occ.ref.id };
    else if (occ && occ.kind === 'castle') sel = { kind: 'castle', owner: occ.owner, id: occ.owner };
    else sel = null;
  }

  function handleTap(x, y) {
    if (!S || busy || S.winner !== null || K.Screens.isPaused()) return;
    if (mode === 'place' && placeType) {
      var cells = K.validBuildCells(S, 0);
      if (!cells[x + ',' + y]) {
        K.Screens.toast('Сюда строить нельзя');
        K.Screens.sfx('error');
        return;
      }
      var buildRes = K.build(S, 0, placeType, x, y);
      if (!buildRes.ok) {
        K.Screens.toast(buildRes.error);
        K.Screens.sfx('error');
        return;
      }
      var bd = K.BUILDINGS[placeType];
      addFloater(x, y, bd.icon, '#fde68a');
      K.Screens.sfx('build');
      K.Screens.toast('Построено: ' + bd.name);
      mode = 'main';
      placeType = null;
      sel = null;
      afterPlayerAction();
      return;
    }

    if (sel && sel.kind === 'unit' && sel.owner === 0 && S.current === 0) {
      var u = K.unitById(S, sel.id);
      if (!u || u.owner !== 0) { sel = null; renderDom(); return; }
      if (!u.attacked) {
        var targets = K.attackTargets(S, u);
        for (var i = 0; i < targets.length; i++) {
          if (targets[i].ref.x === x && targets[i].ref.y === y) {
            var tr = targets[i];
            var tx = tr.ref.x, ty = tr.ref.y;
            var r = K.attack(S, u, tr.kind, tr.ref);
            if (r.ok) {
              addFloater(tx, ty, '-' + r.damage, r.killed ? '#f87171' : '#fde047');
              if (r.killed) addFloater(tx, ty, '✕', '#fca5a5');
              K.Screens.sfx('attack');
              if (S.winner !== null) { finishGame(); return; }
              afterPlayerAction();
            }
            return;
          }
        }
        var reach = K.reachableCells(S, u);
        if (reach[x + ',' + y] !== undefined) {
          var mv = K.moveUnit(S, u, x, y);
          if (mv.ok) {
            K.Screens.sfx('move');
            afterPlayerAction();
          }
          return;
        }
      }
      var occ = K.occupied(S, x, y);
      if (occ && occ.owner === 1 && occ.kind === 'unit') {
        K.Screens.toast('Враг слишком далеко');
        K.Screens.sfx('error');
      } else if (occ && occ.kind === 'unit') {
        K.Screens.sfx('tap');
      } else {
        K.Screens.sfx('tap');
      }
      selectAt(x, y);
      renderDom();
      return;
    }

    selectAt(x, y);
    K.Screens.sfx('tap');
    renderDom();
  }

  function onBoardClick(ev) {
    if (!S) return;
    var rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var x = Math.floor((ev.clientX - rect.left) / rect.width * K.SIZE);
    var y = Math.floor((ev.clientY - rect.top) / rect.height * K.SIZE);
    if (!K.inBounds(x, y)) return;
    handleTap(x, y);
  }

  function openPanelAction(act, type) {
    if (act === 'mode-build') {
      if (Object.keys(K.validBuildCells(S, 0)).length === 0) {
        K.Screens.toast('Некуда строить: лимит или вся земля занята');
        K.Screens.sfx('error');
        return;
      }
      mode = 'build'; sel = null; K.Screens.sfx('tap'); renderDom();
    } else if (act === 'mode-hire') {
      mode = 'hire'; sel = null; K.Screens.sfx('tap'); renderDom();
    } else if (act === 'back') {
      mode = 'main'; K.Screens.sfx('tap'); renderDom();
    } else if (act === 'end-turn') {
      endPlayerTurn();
    } else if (act === 'cancel-place') {
      mode = 'main'; placeType = null; K.Screens.sfx('tap'); renderDom();
    } else if (act === 'build') {
      var def = K.BUILDINGS[type];
      if (!def) return;
      if (!K.canAfford(S.players[0].res, def.cost)) {
        K.Screens.toast('Не хватает ресурсов');
        K.Screens.sfx('error');
        return;
      }
      placeType = type;
      mode = 'place';
      sel = null;
      K.Screens.sfx('tap');
      renderDom();
    } else if (act === 'hire') {
      var r = K.hire(S, 0, type);
      if (!r.ok) {
        K.Screens.toast(r.error);
        K.Screens.sfx('error');
        return;
      }
      K.Screens.sfx('hire');
      K.Screens.toast('Нанят: ' + K.UNITS[type].name);
      addFloater(r.unit.x, r.unit.y, '+', '#86efac');
      sel = { kind: 'unit', owner: 0, id: r.unit.id };
      mode = 'main';
      afterPlayerAction();
    }
  }

  /* ---------------- Публичный интерфейс ---------------- */
  function loop(ts) {
    var t = ts || performance.now();
    if (floaters.length) {
      floaters = floaters.filter(function (f) { return t - f.start < f.ttl; });
    }
    if (S && board && !$('screen-game').classList.contains('hidden')) {
      drawBoard(t);
    }
    requestAnimationFrame(loop);
  }

  K.Game = {
    init: function () {
      board = $('board');
      ctx = board.getContext('2d');
      board.addEventListener('click', onBoardClick);
      $('panel').addEventListener('click', function (e) {
        var el = e.target.closest ? e.target.closest('[data-act]') : null;
        if (!el || !S) return;
        openPanelAction(el.getAttribute('data-act'), el.getAttribute('data-type'));
      });
      window.addEventListener('resize', function () { resize(); });
      requestAnimationFrame(loop);
    },

    newGame: function (diff) {
      clearTimers();
      paused = false;
      busy = false;
      pendingAI = false;
      floaters = [];
      lastFlash = { gold: 0, wood: 0, food: 0 };
      S = K.createGame(diff || K.Screens.selected());
      K.Screens.setSelected(S.difficulty);
      sel = null; mode = 'main'; placeType = null;
      K.Screens.showGame();
      resize();
      K.saveGame(S);
      renderDom();
      drawBoard(performance.now());
    },

    continueGame: function () {
      var loaded = K.loadGame();
      if (!loaded) {
        K.Screens.toast('Сохранение не найдено');
        K.Screens.showStart();
        return;
      }
      clearTimers();
      paused = false; busy = false; pendingAI = false; floaters = [];
      S = loaded;
      K.Screens.setSelected(S.difficulty);
      sel = null; mode = 'main'; placeType = null;
      K.Screens.showGame();
      resize();
      renderDom();
      drawBoard(performance.now());
    },

    returnToMenu: function () {
      clearTimers();
      if (S && S.winner === null) K.saveGame(S);
      busy = false; paused = false; pendingAI = false; sel = null; mode = 'main'; placeType = null;
      floaters = [];
      K.Screens.showStart();
    },

    onPause: function (isPaused) {
      paused = !!isPaused;
      if (!paused && pendingAI && busy) {
        pendingAI = false;
        runAI();
      }
    },

    onResume: function () {
      paused = false;
      renderDom();
    },

    restart: function () {
      var diff = S ? S.difficulty : K.Screens.selected();
      K.Game.newGame(diff);
    },

    state: function () { return S; },
    isBusy: function () { return busy; }
  };
})();

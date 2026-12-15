/* Экраны: меню, пауза, результат, «как играть», звук и всплывающие подсказки */
(function () {
  var K = (window.KG = window.KG || {});
  var H = {};
  var audioCtx = null;

  function $(id) { return document.getElementById(id); }

  var S = {
    selectedDiff: 'normal',
    sound: true,
    pauseOpen: false
  };

  K.Screens = {
    init: function (handlers) {
      H = handlers || {};
      var settings = K.loadSettings();
      S.sound = settings.sound;

      // Выбор сложности
      var diffBtns = document.querySelectorAll('.diff-btn');
      for (var i = 0; i < diffBtns.length; i++) {
        (function (btn) {
          btn.addEventListener('click', function () {
            S.selectedDiff = btn.getAttribute('data-diff');
            for (var j = 0; j < diffBtns.length; j++) diffBtns[j].classList.remove('selected');
            btn.classList.add('selected');
            K.Screens.sfx('tap');
          });
        })(diffBtns[i]);
      }

      $('btnPlay').addEventListener('click', function () {
        K.Screens.sfx('build');
        if (H.onPlay) H.onPlay(S.selectedDiff);
      });
      $('btnContinue').addEventListener('click', function () {
        K.Screens.sfx('tap');
        if (H.onContinue) H.onContinue();
      });
      $('btnHowStart').addEventListener('click', function () { K.Screens.openHowto(); });
      $('btnSoundStart').addEventListener('click', function () { K.Screens.toggleSound(); });
      $('btnHowClose').addEventListener('click', function () { K.Screens.closeHowto(); });

      $('btnPause').addEventListener('click', function () { K.Screens.openPause(); });
      $('btnResume').addEventListener('click', function () { K.Screens.closePause(true); });
      $('btnPauseHow').addEventListener('click', function () { K.Screens.openHowto(); });
      $('btnPauseSound').addEventListener('click', function () { K.Screens.toggleSound(); });
      $('btnPauseRestart').addEventListener('click', function () {
        K.Screens.closePause(false);
        if (H.onRestart) H.onRestart();
      });
      $('btnPauseMenu').addEventListener('click', function () {
        K.Screens.closePause(false);
        if (H.onMenu) H.onMenu();
      });

      $('btnAgain').addEventListener('click', function () {
        K.Screens.sfx('build');
        K.Screens.hideOverlay('ov-result');
        if (H.onAgain) H.onAgain();
      });
      $('btnResultMenu').addEventListener('click', function () {
        K.Screens.hideOverlay('ov-result');
        if (H.onMenu) H.onMenu();
      });

      K.Screens.refreshSound();
      K.Screens.showStart();
    },

    selected: function () { return S.selectedDiff; },

    setSelected: function (diff) { S.selectedDiff = diff; },

    showStart: function () {
      $('screen-game').classList.add('hidden');
      $('screen-start').classList.remove('hidden');
      $('ov-result').classList.add('hidden');
      $('ov-pause').classList.add('hidden');
      $('ov-howto').classList.add('hidden');
      S.pauseOpen = false;
      var cont = $('btnContinue');
      if (K.hasSave()) cont.classList.remove('hidden');
      else cont.classList.add('hidden');
      var diffBtns = document.querySelectorAll('.diff-btn');
      for (var i = 0; i < diffBtns.length; i++) {
        diffBtns[i].classList.toggle('selected', diffBtns[i].getAttribute('data-diff') === S.selectedDiff);
      }
    },

    showGame: function () {
      $('screen-start').classList.add('hidden');
      $('screen-game').classList.remove('hidden');
      $('ov-result').classList.add('hidden');
      $('ov-pause').classList.add('hidden');
      $('ov-howto').classList.add('hidden');
      S.pauseOpen = false;
    },

    hideOverlay: function (id) { $(id).classList.add('hidden'); },

    openHowto: function () {
      K.Screens.sfx('tap');
      var el = $('ov-howto');
      el.style.zIndex = 60;
      el.classList.remove('hidden');
    },

    closeHowto: function () {
      K.Screens.sfx('tap');
      $('ov-howto').classList.add('hidden');
    },

    openPause: function () {
      if ($('screen-game').classList.contains('hidden')) return;
      if (!$('ov-result').classList.contains('hidden')) return;
      K.Screens.sfx('tap');
      S.pauseOpen = true;
      $('ov-pause').classList.remove('hidden');
      var st = K.Game && K.Game.state ? K.Game.state() : null;
      if (st) {
        var d = K.DIFFS[st.difficulty];
        $('pauseInfo').textContent = 'Ход ' + st.turn + ' · ' + (d ? d.name : '') + '. Игра сохранена.';
      }
      if (H.onPause) H.onPause(true);
    },

    closePause: function (resume) {
      K.Screens.sfx('tap');
      S.pauseOpen = false;
      $('ov-pause').classList.add('hidden');
      if (H.onPause) H.onPause(false);
      if (resume && K.Game && K.Game.onResume) K.Game.onResume();
    },

    isPaused: function () {
      return S.pauseOpen || !$('ov-howto').classList.contains('hidden') || !$('ov-result').classList.contains('hidden');
    },

    showResult: function (winner, state) {
      $('ov-pause').classList.add('hidden');
      $('ov-howto').classList.add('hidden');
      S.pauseOpen = false;
      var win = winner === 0;
      $('resultIcon').textContent = win ? '🏆' : '💀';
      $('resultTitle').textContent = win ? 'Победа!' : 'Поражение';
      $('resultText').textContent = win
        ? 'Замок врага разрушен! Королевство празднует триумф.'
        : 'Ваш замок пал. Попробуйте другую тактику или сложность полегче.';
      var st = state.stats || {};
      var diff = K.DIFFS[state.difficulty];
      $('resultStats').innerHTML =
        '<div><b>' + state.turn + '</b>ходов</div>' +
        '<div><b>' + (diff ? diff.name : '') + '</b>сложность</div>' +
        '<div><b>' + (st.hired || 0) + '</b>нанято воинов</div>' +
        '<div><b>' + (st.kills || 0) + '</b>убито врагов</div>' +
        '<div><b>' + (st.built || 0) + '</b>построек</div>' +
        '<div><b>' + (st.dmg || 0) + '</b>урона по врагу</div>';
      $('ov-result').classList.remove('hidden');
      K.Screens.sfx(win ? 'win' : 'lose');
    },

    toast: function (msg) {
      var t = $('toast');
      if (!t) return;
      t.textContent = msg;
      t.classList.remove('hidden');
      clearTimeout(S.toastTimer);
      S.toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 1500);
    },

    toggleSound: function () {
      S.sound = !S.sound;
      K.saveSettings({ sound: S.sound });
      K.Screens.refreshSound();
      K.Screens.sfx('tap');
    },

    refreshSound: function () {
      $('btnSoundStart').textContent = S.sound ? '🔊' : '🔇';
      $('btnPauseSound').textContent = S.sound ? '🔊 Звук: вкл' : '🔇 Звук: выкл';
    },

    sfx: function (kind) {
      if (!S.sound) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        var map = {
          tap: [420, 0.05, 'sine'], move: [330, 0.07, 'triangle'],
          attack: [170, 0.12, 'sawtooth'], build: [520, 0.1, 'triangle'],
          hire: [620, 0.1, 'sine'], turn: [280, 0.1, 'sine'],
          error: [120, 0.14, 'square'], win: [740, 0.35, 'triangle'],
          lose: [130, 0.4, 'sawtooth'], coin: [880, 0.06, 'sine']
        };
        var cfg = map[kind] || map.tap;
        osc.type = cfg[2];
        osc.frequency.setValueAtTime(cfg[0], audioCtx.currentTime);
        gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.14, audioCtx.currentTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + cfg[1]);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + cfg[1] + 0.02);
      } catch (e) { /* звук не обязателен */ }
    }
  };
})();

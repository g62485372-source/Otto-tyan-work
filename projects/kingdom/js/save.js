/* Сохранение и настройки в localStorage (без падений при отказе хранилища) */
(function () {
  var K = (window.KG = window.KG || {});
  var SAVE_KEY = 'kingdom_save_v1';
  var SET_KEY = 'kingdom_settings_v1';

  K.saveGame = function (s) {
    try {
      if (!s || s.winner !== null) {
        localStorage.removeItem(SAVE_KEY);
        return false;
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ver: 1, state: s }));
      return true;
    } catch (e) {
      return false;
    }
  };

  K.loadGame = function () {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !data.state || data.state.winner !== null) return null;
      var s = data.state;
      if (!s.players || s.players.length !== 2 || !s.players[0].castle || !s.players[1].castle) return null;
      if (s.current !== 0) return null;
      if (!K.DIFFS[s.difficulty]) s.difficulty = 'normal';
      s.buildings = s.buildings || [];
      s.units = s.units || [];
      s.log = s.log || [];
      s.stats = s.stats || { built: 0, hired: 0, kills: 0, dmg: 0 };
      return s;
    } catch (e) {
      return null;
    }
  };

  K.hasSave = function () {
    return !!K.loadGame();
  };

  K.clearSave = function () {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  };

  K.loadSettings = function () {
    try {
      var raw = localStorage.getItem(SET_KEY);
      var cfg = raw ? JSON.parse(raw) : {};
      return { sound: cfg.sound !== false };
    } catch (e) {
      return { sound: true };
    }
  };

  K.saveSettings = function (cfg) {
    try { localStorage.setItem(SET_KEY, JSON.stringify(cfg)); } catch (e) { /* ignore */ }
  };
})();

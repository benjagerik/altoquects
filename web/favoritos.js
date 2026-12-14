// Favoritos de Al Toque Corrientes.
// Con Firebase: usuarios/{uid}/favoritos/{pubId}. En modo prueba: solo en este navegador.
window.Fav = (function () {
  "use strict";
  var KEY = "altoque.favoritos.v1";
  var cache = { uid: null, mapa: {}, t: 0 };
  function fs() { return window.Auth && Auth.mode === "firebase" ? Auth.firestore() : null; }
  function yo() { var u = window.Auth && Auth.current(); return u ? u.id : null; }
  function leer() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function guardar(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

  return {
    cargar: function () {
      var uid = yo();
      if (!uid) { cache = { uid: null, mapa: {}, t: 0 }; return Promise.resolve({}); }
      var x = fs();
      if (!x) { cache = { uid: uid, mapa: leer()[uid] || {}, t: Date.now() }; return Promise.resolve(cache.mapa); }
      if (cache.uid === uid && Date.now() - cache.t < 60000) return Promise.resolve(cache.mapa);
      return x.F.getDocs(x.F.collection(x.db, "usuarios", uid, "favoritos")).then(function (snap) {
        var m = {};
        snap.forEach(function (d) { m[d.id] = d.data(); });
        cache = { uid: uid, mapa: m, t: Date.now() };
        return m;
      });
    },
    hay: function (id) { return !!(cache.uid && cache.mapa[id]); },
    // Ids guardados, los más nuevos primero.
    ids: function () {
      var m = cache.mapa;
      return Object.keys(m).sort(function (a, b) { return (m[b].creado || 0) - (m[a].creado || 0); });
    },
    // Guarda o saca de favoritos. Devuelve true si quedó guardado.
    alternar: function (id) {
      var uid = yo(), x = fs();
      if (cache.uid !== uid) cache = { uid: uid, mapa: {}, t: Date.now() };
      var estaba = !!cache.mapa[id], dato = { creado: Date.now() };
      if (estaba) delete cache.mapa[id]; else cache.mapa[id] = dato;
      function deshacer() { if (estaba) cache.mapa[id] = dato; else delete cache.mapa[id]; }
      if (!x) {
        var l = leer(); l[uid] = l[uid] || {};
        if (estaba) delete l[uid][id]; else l[uid][id] = dato;
        guardar(l);
        return Promise.resolve(!estaba);
      }
      var ref = x.F.doc(x.db, "usuarios", uid, "favoritos", id);
      var op = estaba ? x.F.deleteDoc(ref) : x.F.setDoc(ref, dato);
      return op.then(function () { return !estaba; }).catch(function (e) { deshacer(); throw e; });
    }
  };
})();

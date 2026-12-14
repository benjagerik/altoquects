// Reportes y bloqueos de Al Toque Corrientes.
// Con Firebase: reportes/{id} y usuarios/{uid}/bloqueados/{otro}. En modo prueba: solo en este navegador.
window.Mod = (function () {
  "use strict";
  var KEY_B = "altoque.bloqueos.v1", KEY_R = "altoque.reportes.v1";
  var cache = { uid: null, mapa: {} };

  function fs() { return window.Auth && Auth.mode === "firebase" ? Auth.firestore() : null; }
  function yo() { var u = window.Auth && Auth.current(); return u ? u.id : null; }
  function leer(k, def) { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  return {
    // Carga la lista de personas bloqueadas por quien tiene la sesión abierta.
    cargar: function () {
      var uid = yo();
      if (!uid) { cache = { uid: null, mapa: {} }; return Promise.resolve({}); }
      var x = fs();
      if (!x) { cache = { uid: uid, mapa: (leer(KEY_B, {})[uid]) || {} }; return Promise.resolve(cache.mapa); }
      if (cache.uid === uid && cache.t && Date.now() - cache.t < 60000) return Promise.resolve(cache.mapa);
      return x.F.getDocs(x.F.collection(x.db, "usuarios", uid, "bloqueados")).then(function (snap) {
        var m = {};
        snap.forEach(function (d) { m[d.id] = d.data(); });
        cache = { uid: uid, mapa: m, t: Date.now() };
        return m;
      });
    },
    hay: function (otroUid) { return !!(otroUid && cache.uid && cache.mapa[otroUid]); },
    lista: function () { return Object.keys(cache.mapa).map(function (k) { var o = Object.assign({}, cache.mapa[k]); o.uid = k; return o; }); },

    bloquear: function (otroUid, nombre) {
      var uid = yo(), x = fs(), dato = { nombre: nombre || "", creado: Date.now() };
      if (cache.uid !== uid) cache = { uid: uid, mapa: {} };
      cache.mapa[otroUid] = dato;
      if (!x) { var b = leer(KEY_B, {}); (b[uid] = b[uid] || {})[otroUid] = dato; guardar(KEY_B, b); return Promise.resolve(); }
      return x.F.setDoc(x.F.doc(x.db, "usuarios", uid, "bloqueados", otroUid), dato).catch(function (e) { delete cache.mapa[otroUid]; throw e; });
    },
    desbloquear: function (otroUid) {
      var uid = yo(), x = fs(), antes = cache.mapa[otroUid];
      delete cache.mapa[otroUid];
      if (!x) { var b = leer(KEY_B, {}); if (b[uid]) delete b[uid][otroUid]; guardar(KEY_B, b); return Promise.resolve(); }
      return x.F.deleteDoc(x.F.doc(x.db, "usuarios", uid, "bloqueados", otroUid)).catch(function (e) { cache.mapa[otroUid] = antes; throw e; });
    },

    // r: { tipo: "publicacion"|"usuario", pubId, reportadoUid, motivo, detalle }
    reportar: function (r) {
      var x = fs();
      var doc = { tipo: r.tipo, pubId: r.pubId || "", reportadoUid: r.reportadoUid || "", reportanteUid: yo(), motivo: r.motivo, creado: Date.now() };
      if (r.detalle) doc.detalle = r.detalle.slice(0, 400);
      if (!x) { var l = leer(KEY_R, []); l.push(doc); guardar(KEY_R, l); return Promise.resolve(); }
      return x.F.setDoc(x.F.doc(x.F.collection(x.db, "reportes")), doc);
    }
  };
})();

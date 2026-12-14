// Publicaciones de Al Toque Corrientes.
// Con Firebase: se guardan en Firestore y las ve todo el mundo.
// En modo prueba: se guardan solo en este navegador.
window.DB = (function () {
  "use strict";
  var KEY = "altoque.publicaciones.v1";
  var TTL = 45000;           // la lista se reutiliza 45 s para gastar menos lecturas gratuitas
  var LIMITE = 60;           // cuántas publicaciones se traen por vez
  var cache = { t: 0, list: null };

  var local = [];
  try { local = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { local = []; }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(local)); } catch (e) {} }

  function fs() { return window.Auth && Auth.mode === "firebase" ? Auth.firestore() : null; }
  function nuevasPrimero(a, b) { return (b.creada || 0) - (a.creada || 0); }
  function sinId(p) { var o = {}; Object.keys(p).forEach(function (k) { if (k !== "id") o[k] = p[k]; }); return o; }
  function docs(snap) { var l = []; snap.forEach(function (d) { var o = d.data(); o.id = d.id; l.push(o); }); return l; }

  return {
    real: function () { return !!fs(); },

    // Publicaciones activas, las más nuevas primero.
    activas: function (forzar) {
      var x = fs();
      if (!x) return Promise.resolve(local.filter(function (p) { return p.estadoPub === "activa"; }).sort(nuevasPrimero));
      if (!forzar && cache.list && Date.now() - cache.t < TTL) return Promise.resolve(cache.list);
      var q = x.F.query(x.F.collection(x.db, "publicaciones"), x.F.orderBy("creada", "desc"), x.F.limit(LIMITE));
      return x.F.getDocs(q).then(function (snap) {
        var l = docs(snap).filter(function (p) { return p.estadoPub === "activa"; });
        cache = { t: Date.now(), list: l };
        return l;
      });
    },

    // Una publicación por su id (aunque esté pausada o cerrada).
    obtener: function (id) {
      var x = fs();
      if (!x) return Promise.resolve(local.filter(function (p) { return p.id === id; })[0] || null);
      return x.F.getDoc(x.F.doc(x.db, "publicaciones", id)).then(function (d) {
        if (!d.exists()) return null;
        var o = d.data(); o.id = d.id; return o;
      });
    },

    // Todas las publicaciones de una persona (activas, pausadas y cerradas).
    mias: function (uid) {
      var x = fs();
      if (!x) {
        var l = local.filter(function (p) { return !p.uid || p.uid === uid; });
        l.forEach(function (p) { if (!p.uid) p.uid = uid; });
        saveLocal();
        return Promise.resolve(l.sort(nuevasPrimero));
      }
      var q = x.F.query(x.F.collection(x.db, "publicaciones"), x.F.where("uid", "==", uid));
      return x.F.getDocs(q).then(function (snap) { return docs(snap).sort(nuevasPrimero); });
    },

    // Guarda una publicación nueva y devuelve la publicación con su id.
    crear: function (pub) {
      var x = fs();
      if (!x) { local.unshift(pub); saveLocal(); return Promise.resolve(pub); }
      var ref = x.F.doc(x.F.collection(x.db, "publicaciones"));
      pub.id = ref.id;
      return x.F.setDoc(ref, sinId(pub)).then(function () { cache.t = 0; return pub; });
    },

    cambiarEstado: function (id, estadoPub) {
      var x = fs();
      cache.t = 0;
      if (!x) {
        local.forEach(function (p) { if (p.id === id) p.estadoPub = estadoPub; });
        saveLocal();
        return Promise.resolve();
      }
      return x.F.updateDoc(x.F.doc(x.db, "publicaciones", id), { estadoPub: estadoPub });
    },

    borrar: function (id) {
      var x = fs();
      cache.t = 0;
      if (!x) {
        local = local.filter(function (p) { return p.id !== id; });
        saveLocal();
        return Promise.resolve();
      }
      return x.F.deleteDoc(x.F.doc(x.db, "publicaciones", id));
    }
  };
})();

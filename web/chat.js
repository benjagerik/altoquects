// Chat 1 a 1 de Al Toque Corrientes.
// Con Firebase: Firestore en tiempo real (chats/{pubId_uidComprador}/mensajes).
// En modo prueba: se guarda en este navegador y se actualiza cada pocos segundos.
window.Chat = (function () {
  "use strict";
  var KEY = "altoque.chats.v1";
  var data = { chats: {}, msgs: {} };
  try { data = JSON.parse(localStorage.getItem(KEY)) || data; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }
  function reload() { try { data = JSON.parse(localStorage.getItem(KEY)) || { chats: {}, msgs: {} }; } catch (e) {} }
  function fs() { return window.Auth && Auth.mode === "firebase" ? Auth.firestore() : null; }
  function recientes(a, b) { return (b.ultimoAt || 0) - (a.ultimoAt || 0); }
  function conId(snap) { var l = []; snap.forEach(function (d) { var o = d.data(); o.id = d.id; l.push(o); }); return l; }
  function base(c) {
    return {
      pubId: c.pubId, pubTitulo: c.pubTitulo, pubTipo: c.pubTipo, pubDetalle: c.pubDetalle,
      compradorUid: c.compradorUid, compradorNombre: c.compradorNombre,
      vendedorUid: c.vendedorUid, vendedorNombre: c.vendedorNombre,
      participantes: [c.compradorUid, c.vendedorUid]
    };
  }
  var avisoCache = { t: 0, uid: "", n: 0 };

  return {
    idDe: function (pubId, uid) { return pubId + "_" + uid; },

    obtener: function (id) {
      var x = fs();
      if (!x) { reload(); return Promise.resolve(data.chats[id] || null); }
      return x.F.getDoc(x.F.doc(x.db, "chats", id)).then(function (d) {
        if (!d.exists()) return null;
        var o = d.data(); o.id = id; return o;
      });
    },

    // Manda un mensaje. Si el chat todavía no existe (chat.nuevo), lo crea con el primer mensaje.
    enviar: function (chat, texto, yo) {
      var x = fs(), ahora = Date.now();
      var otro = yo === chat.compradorUid ? chat.vendedorUid : chat.compradorUid;
      var resumen = { ultimoMensaje: texto.slice(0, 80), ultimoAt: ahora, ultimoDe: yo, noLeidoPor: otro };
      avisoCache.t = 0;
      if (!x) {
        reload();
        if (!data.chats[chat.id]) data.chats[chat.id] = Object.assign({ id: chat.id }, base(chat));
        Object.assign(data.chats[chat.id], resumen);
        (data.msgs[chat.id] = data.msgs[chat.id] || []).push({ id: "m" + ahora + Math.random().toString(36).slice(2, 6), de: yo, texto: texto, creado: ahora });
        save();
        return Promise.resolve();
      }
      var ref = x.F.doc(x.db, "chats", chat.id);
      var msg = function () { return x.F.setDoc(x.F.doc(x.F.collection(x.db, "chats", chat.id, "mensajes")), { de: yo, texto: texto, creado: ahora }); };
      if (chat.nuevo) return x.F.setDoc(ref, Object.assign(base(chat), resumen)).then(msg);
      return msg().then(function () { return x.F.updateDoc(ref, resumen); });
    },

    // Mensajes de un chat; avisa cada vez que llega uno. Devuelve la función para dejar de escuchar.
    escuchar: function (id, cb, onErr) {
      var x = fs();
      if (!x) {
        var n = -1;
        function tick() { reload(); var l = data.msgs[id] || []; if (l.length !== n) { n = l.length; cb(l.slice()); } }
        tick();
        var t = setInterval(tick, 1500);
        return function () { clearInterval(t); };
      }
      var q = x.F.query(x.F.collection(x.db, "chats", id, "mensajes"), x.F.orderBy("creado"), x.F.limit(200));
      return x.F.onSnapshot(q, function (snap) { cb(conId(snap)); }, function (e) { if (onErr) onErr(e); });
    },

    misChats: function (uid) {
      var x = fs();
      if (!x) {
        reload();
        return Promise.resolve(Object.keys(data.chats).map(function (k) { return data.chats[k]; })
          .filter(function (c) { return c.participantes.indexOf(uid) > -1; }).sort(recientes));
      }
      var q = x.F.query(x.F.collection(x.db, "chats"), x.F.where("participantes", "array-contains", uid));
      return x.F.getDocs(q).then(function (snap) { return conId(snap).sort(recientes); });
    },

    marcarLeido: function (id, uid) {
      var x = fs();
      avisoCache.t = 0;
      if (!x) { reload(); if (data.chats[id] && data.chats[id].noLeidoPor === uid) { data.chats[id].noLeidoPor = null; save(); } return Promise.resolve(); }
      return x.F.updateDoc(x.F.doc(x.db, "chats", id), { noLeidoPor: null });
    },

    // Cuántos chats tienen mensajes sin leer (se guarda 30 s para gastar pocas lecturas).
    sinLeer: function (uid) {
      if (avisoCache.uid === uid && Date.now() - avisoCache.t < 30000) return Promise.resolve(avisoCache.n);
      return this.misChats(uid).then(function (l) {
        var n = l.filter(function (c) { return c.noLeidoPor === uid; }).length;
        avisoCache = { t: Date.now(), uid: uid, n: n };
        return n;
      });
    }
  };
})();

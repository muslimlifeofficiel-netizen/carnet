/* Pacte (Sami, 25/11) : un défi d'une durée libre, seul ou entre frères (ou entre sœurs).
   Chaque jour, une ligne dans le pointage : « Tenu » ou « Craqué ».
   Un craquage = pacte échoué pour tout le groupe : chacun perd 1 000 points (le rang est gardé).
   Pacte tenu jusqu'au bout : chacun gagne 1 000 points.
   Données partagées : collection « pactes » (un document par pacte). */
(function(){
  var db = null, lu = false, PACTES = [], GAIN = 1000, PERTE = 1000, confirme = null, formOuvert = false;
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function cle(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
  function auj(){ return cle(new Date()); }
  function depuis(k){ var p = String(k).split("-"); return new Date(+p[0], +p[1]-1, +p[2]); }
  function finDe(p){ var d = depuis(p.debut); d.setDate(d.getDate() + (+p.duree||1) - 1); return cle(d); }
  function jourN(p){ return Math.round((depuis(auj()) - depuis(p.debut))/864e5) + 1; }
  function moi(){
    // l'identifiant seul (25/12) : __etatML calcule les points, qui demandent les pactes, qui demandent __etatML… en rond jusqu'à la limite de la pile
    var e = window.__idML ? {userId: window.__idML()} : window.__etatML ? window.__etatML() : null, pr = window.__profilML || {};
    if (!e || !e.userId) return null;
    var g = String(pr.genre||"").toLowerCase();
    return {id: e.userId, pseudo: String(pr.pseudo||"").slice(0,24), genre: !g ? "" : (/^s/.test(g) ? "soeur" : "frere")};
  }
  function etat(p){ // "encours" | "echoue" | "reussi" | "avenir"
    if (p.statut === "echoue") return "echoue";
    if (auj() > finDe(p)) return "reussi";
    if (auj() < p.debut) return "avenir";
    return "encours";
  }
  function membre(p, id){ return !!(p.membres && p.membres[id]); }
  function invite(p, id){ return !!(p.invites && p.invites[id]) && !membre(p, id); }

  // points des pactes, lus par le calcul des points de l'app
  window.__pactesPtsML = function(){
    var m = moi(), g = 0, pe = 0; if (!m) return {gain:0, perte:0};
    PACTES.forEach(function(p){ if (!membre(p, m.id)) return; var e = etat(p); if (e === "echoue") pe += PERTE; else if (e === "reussi") g += GAIN; });
    return {gain:g, perte:pe};
  };

  // pour le point du jour de l'IA : les pactes de l'élève (Sami, 25/11)
  window.__pacteTexteML = function(){
    var m = moi(); if (!m) return "";
    var L = PACTES.filter(function(p){ return membre(p, m.id); }).map(function(p){
      var e = etat(p), t = (p.suivi && p.suivi[m.id]) || {}, tenus = Object.keys(t).filter(function(k){ return t[k] === "tenu"; }).length;
      return "- « "+p.titre+" » ("+(+p.duree)+" jours, "+autres(p, m)+") : "+(e === "encours" ? "en cours, jour "+jourN(p)+", "+tenus+" jour"+(tenus>1?"s":"")+" marqué"+(tenus>1?"s":"")+" tenu" : e === "reussi" ? "tenu jusqu'au bout" : e === "echoue" ? "échoué"+(p.echec ? " ("+p.echec.pseudo+" a craqué)" : "") : "commence le "+p.debut);
    });
    return L.length ? "PACTES (défis choisis par l'élève)\n"+L.join("\n") : "";
  };
  window.__invitPactesML = function(){ var m = moi(); if (!m) return []; return PACTES.filter(function(p){ return invite(p, m.id) && etat(p) !== "echoue" && etat(p) !== "reussi"; }).map(function(p){ return {cle:"p:"+p.id, de:(p.createur||{}).pseudo||"", quoi:"le pacte « "+p.titre+" »"}; }); };
  // notifications (24/12) : invitations, pactes tenus, pactes craqués (par un autre ou par moi) ; null tant que rien n'est lu
  window.__notifsPactesML = function(){
    var m = moi(); if (!lu || !m) return null;
    return {invit: window.__invitPactesML(), finis: PACTES.filter(function(p){ var e = etat(p); return membre(p, m.id) && (e === "reussi" || e === "echoue" && p.echec); })
      .map(function(p){ var r = etat(p) === "reussi", f = depuis(finDe(p)); f.setDate(f.getDate()+1); return {id:p.id, titre:p.titre, reussi:r, moi:!r && p.echec.id === m.id, de:r ? "" : p.echec.pseudo, jour:r ? cle(f) : p.echec.date, points:r ? GAIN : PERTE}; })};
  };

  function lire(){
    if (!db) return Promise.resolve();
    return db.collection("pactes").get().then(function(snap){
      var docs = (snap && snap.docs) ? snap.docs : (Array.isArray(snap) ? snap : []);
      var m = moi(); if (!m) return;
      PACTES = docs.map(function(d){ var x = typeof d.data === "function" ? d.data() : (d.data && typeof d.data === "object" ? d.data : d); x = Object.assign({}, x||{});
        x.id = String(d.id || (d.ref && d.ref.id) || x.id || "").split("/").pop(); return x; })
        .filter(function(p){ return p.id && p.debut && (membre(p, m.id) || invite(p, m.id)); });
      lu = true;
      if (window.__rendTeteML) window.__rendTeteML();
      rend();
    }).catch(function(){});
  }
  function ecrit(p, champs){
    if (!db) return Promise.reject();
    champs.maj = new Date().toISOString();
    return db.collection("pactes").doc(p.id).update(champs).then(lire);
  }

  // ───── rendu dans le pointage ─────
  function zone(){
    var ej = document.getElementById("etatsJour"); if (!ej) return null;
    var z = document.getElementById("pactesJour");
    if (!z){ z = document.createElement("div"); z.id = "pactesJour"; ej.parentNode.insertBefore(z, ej.nextSibling); z.addEventListener("click", clic); z.addEventListener("input", saisie); }
    return z;
  }
  function autres(p, m){
    var n = Object.keys(p.membres||{}).filter(function(k){ return k !== m.id; }).map(function(k){ return p.membres[k].pseudo; });
    return n.length ? "avec "+n.join(", ") : "seul";
  }
  function rend(){
    var z = zone(), m = moi(); if (!z) return;
    if (!m){ z.innerHTML = ""; return; }
    var h = "";
    PACTES.filter(function(p){ return invite(p, m.id) && etat(p) !== "echoue" && etat(p) !== "reussi"; }).forEach(function(p){
      h += '<div class="pcL pcInv"><div class="pcN">Invitation · pacte</div><div class="pcT">'+esc(p.titre)+'</div>'+
        '<div class="pcS">'+esc((p.createur||{}).pseudo||"Un frère")+' t\'invite · '+(+p.duree)+' jours · un craquage et tout le groupe perd '+fmt(PERTE)+' points</div>'+
        '<div class="pcB"><button type="button" class="pcOui" data-a="rejoindre" data-p="'+esc(p.id)+'">Rejoindre</button><button type="button" class="pcNon" data-a="refuser" data-p="'+esc(p.id)+'">Refuser</button></div></div>';
    });
    PACTES.filter(function(p){ return membre(p, m.id); }).sort(function(a,b){ return a.debut < b.debut ? 1 : -1; }).forEach(function(p){
      var e = etat(p);
      if ((e === "reussi" || e === "echoue") && depuis(auj()) - depuis(e === "echoue" ? ((p.echec||{}).date || finDe(p)) : finDe(p)) > 7*864e5) return; // résultat visible 7 jours
      var t = (p.suivi && p.suivi[m.id] && p.suivi[m.id][auj()]) || null;
      h += '<div class="pcL" data-e="'+e+'"><div class="pcN">Pacte · '+(e === "encours" ? "jour "+jourN(p)+" sur "+(+p.duree) : e === "avenir" ? "commence le "+p.debut : e === "reussi" ? "tenu, +"+fmt(GAIN)+" points" : "échoué, −"+fmt(PERTE)+" points")+'</div>'+
        '<div class="pcT">'+esc(p.titre)+'</div><div class="pcS">'+esc(autres(p, m))+(e === "echoue" && p.echec ? ' · '+esc(p.echec.pseudo)+' a craqué' : '')+'</div>';
      if (e === "encours"){
        var c = confirme === p.id;
        h += '<div class="pcB"><button type="button" class="pcOui" data-a="tenu" data-p="'+esc(p.id)+'" aria-pressed="'+(t === "tenu")+'">Tenu</button>'+
          '<button type="button" class="pcNon" data-a="craque" data-p="'+esc(p.id)+'" aria-pressed="'+c+'">'+(c ? "Confirmer" : "Craqué")+'</button></div>'+
          (c ? '<div class="pcAv">Touche « Confirmer » : le pacte s\'arrête'+(Object.keys(p.membres||{}).length > 1 ? ' et tout le groupe perd ' : ' et tu perds ')+fmt(PERTE)+' points.</div>' : '');
      }
      h += '</div>';
    });
    h += formOuvert ? formulaire(m) : '<button type="button" class="pcNouv" data-a="ouvrir">+ Nouveau pacte</button>';
    z.innerHTML = h;
  }
  function fmt(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }

  // ───── nouveau pacte ─────
  var freres = [], choix = {}, brouillon = {titre:"", duree:""};
  function formulaire(m){
    var lst = freres.filter(function(x){ return x.id !== m.id && x.genre === m.genre; });
    return '<div class="pcL pcForm"><div class="pcN">Nouveau pacte</div>'+
      '<input type="text" id="pcTitre" maxlength="40" placeholder="Ton défi, ex : 30 jours sans sucre" value="'+esc(brouillon.titre)+'">'+
      '<label class="pcDur">Durée <input type="number" id="pcDuree" min="1" max="365" inputmode="numeric" placeholder="jours" value="'+esc(brouillon.duree)+'"> jours</label>'+
      '<div class="pcS">'+(m.genre === "soeur" ? "Inviter des sœurs" : "Inviter des frères")+' (facultatif) : un craquage et tout le groupe perd '+fmt(PERTE)+' points, tenu jusqu\'au bout et chacun gagne '+fmt(GAIN)+'.</div>'+
      '<div class="pcAmis">'+(lst.length ? lst.map(function(x){ return '<button type="button" data-a="ami" data-i="'+esc(x.id)+'" aria-pressed="'+(!!choix[x.id])+'">'+esc(x.pseudo)+'</button>'; }).join("") : '<span class="pcS">Personne d\'autre au classement pour l\'instant.</span>')+'</div>'+
      '<div class="pcB"><button type="button" class="pcOui" data-a="creer">Lancer le pacte</button><button type="button" class="pcNon pcGris" data-a="fermer">Annuler</button></div>'+
      '<div class="pcAv" id="pcMsg"></div></div>';
  }
  function chargeFreres(){
    if (!db) return Promise.resolve();
    return db.collection("classement").get().then(function(snap){
      var docs = (snap && snap.docs) ? snap.docs : [];
      freres = docs.map(function(d){ var x = typeof d.data === "function" ? d.data() : d; x = Object.assign({}, x||{}); x.id = String(d.id||x.id||"").split("/").pop(); return x; })
        .filter(function(x){ return x.id && x.pseudo; }).sort(function(a,b){ return String(a.pseudo).localeCompare(b.pseudo); });
    }).catch(function(){});
  }
  function saisie(ev){
    if (ev.target.id === "pcTitre") brouillon.titre = ev.target.value;
    if (ev.target.id === "pcDuree") brouillon.duree = ev.target.value;
  }
  function clic(ev){
    var b = ev.target.closest("button[data-a]"); if (!b) return;
    var a = b.dataset.a, m = moi(); if (!m) return;
    var p = PACTES.filter(function(x){ return x.id === b.dataset.p; })[0];
    if (a === "ouvrir"){ formOuvert = true; choix = {}; chargeFreres().then(rend); rend(); return; }
    if (a === "fermer"){ formOuvert = false; brouillon = {titre:"", duree:""}; rend(); return; }
    if (a === "ami"){ choix[b.dataset.i] = !choix[b.dataset.i]; b.setAttribute("aria-pressed", String(!!choix[b.dataset.i])); return; }
    if (a === "creer"){
      var t = String(brouillon.titre||"").trim(), d = Math.round(+brouillon.duree), msg = document.getElementById("pcMsg");
      if (!t){ msg.textContent = "Écris ton défi."; return; }
      if (!(d >= 1 && d <= 365)){ msg.textContent = "Indique une durée entre 1 et 365 jours."; return; }
      var inv = {}; freres.forEach(function(x){ if (choix[x.id]) inv[x.id] = x.pseudo; });
      var mb = {}; mb[m.id] = {pseudo: m.pseudo, rejoint: new Date().toISOString()};
      var id = "p_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,7);
      var doc = {titre: t.slice(0,40), duree: d, debut: auj(), genre: m.genre, createur: {id: m.id, pseudo: m.pseudo}, membres: mb, invites: inv, statut: "encours", suivi: {}, maj: new Date().toISOString()};
      b.disabled = true; msg.textContent = "Lancement…";
      db.collection("pactes").doc(id).set(doc).then(function(){ formOuvert = false; brouillon = {titre:"", duree:""}; return lire(); })
        .catch(function(){ b.disabled = false; msg.textContent = "Le pacte n'a pas pu être lancé. Réessaie."; });
      return;
    }
    if (!p) return;
    if (a === "rejoindre"){ ecritMembres(p, m, true); return; }
    if (a === "refuser"){ ecritMembres(p, m, false); return; }
    if (a === "tenu"){ var dj = ((p.suivi||{})[m.id]||{})[auj()] === "tenu", s = {}; s[m.id] = {}; s[m.id][auj()] = dj ? null : "tenu"; confirme = null; ecrit(p, {suivi: s}); return; }
    if (a === "craque"){
      if (confirme !== p.id){ confirme = p.id; rend(); return; }
      confirme = null; ecrit(p, {statut: "echoue", echec: {id: m.id, pseudo: m.pseudo, date: auj()}}); return;
    }
  }
  function ecritMembres(p, m, oui){
    var mb = {}, iv = {}; iv[m.id] = null; // null = retirer (runtime.js, fusion)
    if (oui) mb[m.id] = {pseudo: m.pseudo, rejoint: new Date().toISOString()};
    ecrit(p, {membres: mb, invites: iv});
  }

  function demarre(){
    zone(); rend();
    if (!window.claude || !window.claude.use) return;
    claude.use("db").then(function(d){ db = d; if (!db) return; setTimeout(lire, 2500); setInterval(lire, 60000); }).catch(function(){});
    // la zone revient si la page du pointage est redessinée
    setInterval(function(){ if (!document.getElementById("pactesJour")) rend(); }, 2000);
  }
  var n = 0; (function attend(){ if (document.getElementById("etatsJour") && window.__etatML) demarre(); else if (n++ < 80) setTimeout(attend, 250); })();
})();

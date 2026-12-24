/* Clans (Sami, 25/11) : n'importe quel élève crée un clan, le chef fixe la limite (50 au plus),
   invite des frères (ou des sœurs) du classement ; les invités acceptent ou refusent.
   Un clan se classe au total des points de ses membres. Frères et sœurs séparés.
   La discussion du clan viendra ensuite (chef qui modère, texte et photos).
   Données partagées : collection « clans » (un document par clan). */
(function(){
  var db = null, lu = false, CLANS = [], ouvert = null, form = null, MAXI = 50;
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); }
  function fmtK(n){ return window.__fmtKML ? window.__fmtKML(n) : String(n||0); }
  function lieu(n){ return n === 1 ? "1er" : n+"e"; }
  function nb(c){ return Object.keys(c.membres||{}).length; }

  function lire(){
    if (!db) return Promise.resolve([]);
    return db.collection("clans").get().then(function(snap){
      var docs = (snap && snap.docs) ? snap.docs : [];
      CLANS = docs.map(function(d){ var x = typeof d.data === "function" ? d.data() : (d.data && typeof d.data === "object" ? d.data : d); x = Object.assign({}, x||{});
        x.id = String(d.id || (d.ref && d.ref.id) || x.id || "").split("/").pop(); return x; }).filter(function(c){ return c.id && c.nom && nb(c); });
      lu = true;
      return CLANS;
    }).catch(function(){ return CLANS; });
  }
  function ecrit(c, champs){ champs.maj = new Date().toISOString(); return db.collection("clans").doc(c.id).update(champs); }
  function monClan(id){ return CLANS.filter(function(c){ return c.membres && c.membres[id]; })[0] || null; }
  // tag du clan devant le pseudo, ex : [LLN] (Sami, 25/11)
  function propre(t){ return String(t||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,4); }
  function tagH(c){ return c && c.tag ? '<span class="cnTg">['+esc(propre(c.tag))+']</span> ' : ''; }
  window.__invitClansML = function(){
    var e = window.__etatML ? window.__etatML() : null, pr = window.__profilML || {}; if (!e || !e.userId || monClan(e.userId)) return [];
    var g = /^s/i.test(String(pr.genre||"")) ? "soeur" : "frere";
    return CLANS.filter(function(c){ return c.genre === g && c.invites && c.invites[e.userId]; }).map(function(c){ return {cle:"c:"+c.id, de:(c.chef||{}).pseudo||"", quoi:"le clan "+(c.tag ? "["+propre(c.tag)+"] " : "")+c.nom}; });
  };
  // notifications (24/12) : invitations en attente, et ceux qui ont rejoint mon clan après moi ; null tant que rien n'est lu
  window.__notifsClansML = function(){
    var e = window.__etatML ? window.__etatML() : null; if (!lu || !e || !e.userId) return null;
    var c = monClan(e.userId), moi = c && c.membres[e.userId];
    return {invit: window.__invitClansML(), arrivees: !c ? [] : Object.keys(c.membres).filter(function(k){ var x = c.membres[k]; return k !== e.userId && x && x.depuis && moi.depuis && x.depuis > moi.depuis; })
      .map(function(k){ return {clan:c.id, id:k, pseudo:c.membres[k].pseudo, le:c.membres[k].depuis}; })};
  };
  window.__tagClanML = function(id){ var c = id ? monClan(id) : null; return c && c.tag ? propre(c.tag) : ""; };

  window.__rendClansML = function(box, L, me){
    if (!box) return;
    if (!me || !me.d || !me.d.genre){ box.innerHTML = '<p class="clVide">Indique si tu es un frère ou une sœur dans ton bilan du vendredi pour voir les clans.</p>'; return; }
    box.innerHTML = '<p class="clVide">Chargement…</p>';
    var go = function(){ lire().then(function(){ rend(box, L, me); }); };
    if (db) go(); else if (window.claude && claude.use) claude.use("db").then(function(d){ db = d; if (db) go(); else box.innerHTML = '<p class="clVide">Clans indisponibles ici.</p>'; });
  };

  function rend(box, L, me){
    var m = {id: me.id, pseudo: me.d.pseudo, genre: me.d.genre};
    var pts = {}; L.forEach(function(x){ pts[x.id] = +x.total||0; });
    var miens = CLANS.filter(function(c){ return c.genre === m.genre; });
    miens.forEach(function(c){ c._total = Object.keys(c.membres||{}).reduce(function(s,k){ return s + (pts[k]||0); }, 0); });
    miens.sort(function(a,b){ return b._total - a._total || String(a.nom).localeCompare(b.nom); });
    var place = 0; miens.forEach(function(c,i){ if (!i || c._total !== miens[i-1]._total) place = i+1; c._place = place; });
    var mc = monClan(m.id), h = "";

    // mon clan, ou les invitations et la création
    if (mc){
      var chef = mc.chef && mc.chef.id === m.id;
      h += '<div class="cnMoi"><div class="cnTag">Mon clan · '+lieu(mc._place)+' sur '+miens.length+'</div><div class="cnNom">'+tagH(mc)+esc(mc.nom)+'</div>'+
        '<div class="cnS">'+nb(mc)+' / '+(+mc.limite||MAXI)+' membres · <b>'+fmtK(mc._total)+'</b> points · chef : '+esc((mc.chef||{}).pseudo||"")+'</div>'+
        '<div class="cnMb">'+Object.keys(mc.membres).map(function(k){ return '<span class="cnP">'+esc(mc.membres[k].pseudo)+'<small>'+fmtK(pts[k]||0)+'</small>'+(chef && k !== m.id ? '<button type="button" data-a="exclure" data-i="'+esc(k)+'" aria-label="Exclure">×</button>' : '')+'</span>'; }).join("")+'</div>';
      if (chef){
        h += '<div class="cnAct"><button type="button" data-a="inviterF">Inviter</button><button type="button" data-a="limiteF">Limite : '+(+mc.limite||MAXI)+'</button><button type="button" data-a="tagF">Tag : '+(mc.tag ? '['+esc(propre(mc.tag))+']' : 'aucun')+'</button></div>';
        if (form === "tag") h += '<div class="cnForm"><label class="cnDur">Tag <input type="text" id="cnTagIn" maxlength="4" value="'+esc(propre(mc.tag))+'" style="text-transform:uppercase"> 2 à 4 lettres</label><div class="cnAct"><button type="button" class="cnOui" data-a="tag">Valider</button></div><div class="cnMsg" id="cnMsg"></div></div>';
        if (form === "inviter"){
          var dispo = L.filter(function(x){ return x.id !== m.id && !monClan(x.id) && !(mc.invites && mc.invites[x.id]); });
          h += '<div class="cnForm"><div class="cnS">Touche un '+(m.genre === "soeur" ? "sœur" : "frère")+' pour l\'inviter.</div><div class="cnAmis">'+
            (dispo.length ? dispo.map(function(x){ return '<button type="button" data-a="inviter" data-i="'+esc(x.id)+'" data-p="'+esc(x.pseudo)+'">'+esc(x.pseudo)+'</button>'; }).join("") : '<span class="cnS">Personne de libre pour l\'instant.</span>')+'</div>'+
            (Object.keys(mc.invites||{}).length ? '<div class="cnS">Invités en attente : '+Object.keys(mc.invites).map(function(k){ return esc(mc.invites[k]); }).join(", ")+'</div>' : '')+'</div>';
        }
        if (form === "limite") h += '<div class="cnForm"><label class="cnDur">Limite <input type="number" id="cnLim" min="'+Math.max(2,nb(mc))+'" max="'+MAXI+'" value="'+(+mc.limite||MAXI)+'"> membres</label><div class="cnAct"><button type="button" class="cnOui" data-a="limite">Valider</button></div></div>';
      }
      h += '<div class="cnAct cnBas"><button type="button" class="cnNon" data-a="quitter">'+(ouvert === "quitter" ? (chef && nb(mc) > 1 ? "Confirmer : le chef passe à "+esc(autre(mc, m.id).pseudo) : "Confirmer") : (chef && nb(mc) === 1 ? "Dissoudre le clan" : "Quitter le clan"))+'</button></div></div>';
    } else {
      CLANS.filter(function(c){ return c.genre === m.genre && c.invites && c.invites[m.id]; }).forEach(function(c){
        var plein = nb(c) >= (+c.limite||MAXI);
        h += '<div class="cnMoi cnInv"><div class="cnTag">Invitation</div><div class="cnNom">'+tagH(c)+esc(c.nom)+'</div><div class="cnS">'+esc((c.chef||{}).pseudo||"")+' t\'invite · '+nb(c)+' / '+(+c.limite||MAXI)+' membres'+(plein ? ' · complet' : '')+'</div>'+
          '<div class="cnAct"><button type="button" class="cnOui" data-a="rejoindre" data-c="'+esc(c.id)+'"'+(plein ? ' disabled' : '')+'>Rejoindre</button><button type="button" class="cnNon" data-a="refuser" data-c="'+esc(c.id)+'">Refuser</button></div></div>';
      });
      if (form === "creer") h += '<div class="cnMoi cnForm"><div class="cnTag">Nouveau clan</div><input type="text" id="cnNomIn" maxlength="24" placeholder="Nom du clan"><label class="cnDur">Tag <input type="text" id="cnTagIn" maxlength="4" placeholder="LLN" style="text-transform:uppercase"> 2 à 4 lettres, devant le pseudo</label><label class="cnDur">Limite <input type="number" id="cnLim" min="2" max="'+MAXI+'" value="10"> membres</label>'+
        '<div class="cnAct"><button type="button" class="cnOui" data-a="creer">Créer le clan</button><button type="button" class="cnNon cnGris" data-a="annuler">Annuler</button></div><div class="cnMsg" id="cnMsg"></div></div>';
      else h += '<button type="button" class="cnNouv" data-a="creerF">+ Créer un clan</button>';
    }

    // classement des clans
    h += '<p class="clSous">'+(m.genre === "soeur" ? "Clans des sœurs" : "Clans des frères")+' · '+miens.length+'</p>';
    h += miens.length ? '<div class="clListe">'+miens.map(function(c){
      var o = ouvert === c.id;
      return '<button type="button" class="cnLig'+(mc && mc.id === c.id ? ' moi' : '')+'" data-a="voir" data-c="'+esc(c.id)+'"><span class="clPl">'+c._place+'</span>'+
        '<span class="clTx"><span class="clPs">'+tagH(c)+esc(c.nom)+'</span><span class="cnS">'+nb(c)+' membre'+(nb(c) > 1 ? 's' : '')+' · chef : '+esc((c.chef||{}).pseudo||"")+'</span>'+
        (o ? '<span class="cnMb">'+Object.keys(c.membres).map(function(k){ return '<span class="cnP">'+esc(c.membres[k].pseudo)+'<small>'+fmtK(pts[k]||0)+'</small></span>'; }).join("")+'</span>' : '')+'</span>'+
        '<span class="clPt"><b>'+fmtK(c._total)+'</b><small>points</small></span></button>';
    }).join("")+'</div>' : '<p class="clVide">Aucun clan pour l\'instant.</p>';
    box.innerHTML = h; sigC = JSON.stringify([CLANS, L.map(function(x){ return [x.id, x.total]; })]);
    box.onclick = function(ev){ clic(ev, box, L, me, m, mc); };
  }
  // points et membres en direct, tant que l'élève ne remplit rien (21/12)
  var sigC = "";
  window.__majClansML = function(box, L, me){
    if (!db || !box || !me || !me.d || !me.d.genre || form) return;
    lire().then(function(){ if (form) return; var s = JSON.stringify([CLANS, L.map(function(x){ return [x.id, x.total]; })]); if (s === sigC) return; sigC = s; rend(box, L, me); });
  };
  function autre(c, id){ var k = Object.keys(c.membres||{}).filter(function(x){ return x !== id; })[0]; return k ? {id:k, pseudo:c.membres[k].pseudo} : {id:"", pseudo:""}; }
  function refait(box, L, me){ lire().then(function(){ rend(box, L, me); }); }

  function clic(ev, box, L, me, m, mc){
    var b = ev.target.closest("button[data-a]"); if (!b || b.disabled) return;
    var a = b.dataset.a, c = CLANS.filter(function(x){ return x.id === b.dataset.c; })[0];
    if (a === "voir"){ ouvert = ouvert === b.dataset.c ? null : b.dataset.c; rend(box, L, me); return; }
    if (a === "creerF"){ form = "creer"; rend(box, L, me); return; }
    if (a === "annuler"){ form = null; rend(box, L, me); return; }
    if (a === "inviterF"){ form = form === "inviter" ? null : "inviter"; rend(box, L, me); return; }
    if (a === "tagF"){ form = form === "tag" ? null : "tag"; rend(box, L, me); return; }
    if (a === "limiteF"){ form = form === "limite" ? null : "limite"; rend(box, L, me); return; }
    if (a === "creer"){
      var nom = String((document.getElementById("cnNomIn")||{}).value||"").trim(), lim = Math.round(+((document.getElementById("cnLim")||{}).value)), msg = document.getElementById("cnMsg");
      if (!nom){ msg.textContent = "Donne un nom à ton clan."; return; }
      if (CLANS.some(function(x){ return x.genre === m.genre && String(x.nom).toLowerCase() === nom.toLowerCase(); })){ msg.textContent = "Ce nom est déjà pris."; return; }
      if (!(lim >= 2 && lim <= MAXI)){ msg.textContent = "Limite entre 2 et "+MAXI+" membres."; return; }
      var tag = propre((document.getElementById("cnTagIn")||{}).value);
      if (tag.length < 2){ msg.textContent = "Choisis un tag de 2 à 4 lettres."; return; }
      if (CLANS.some(function(x){ return x.genre === m.genre && propre(x.tag) === tag; })){ msg.textContent = "Ce tag est déjà pris."; return; }
      var mb = {}; mb[m.id] = {pseudo: m.pseudo, depuis: new Date().toISOString()};
      var id = "c_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,7);
      b.disabled = true;
      db.collection("clans").doc(id).set({nom: nom.slice(0,24), tag: tag, genre: m.genre, chef: {id: m.id, pseudo: m.pseudo}, limite: lim, membres: mb, invites: {}, cree: new Date().toISOString(), maj: new Date().toISOString()})
        .then(function(){ form = null; refait(box, L, me); }).catch(function(){ b.disabled = false; msg.textContent = "Le clan n'a pas pu être créé. Réessaie."; });
      return;
    }
    if (a === "rejoindre" && c){
      if (monClan(m.id)) return;
      if (nb(c) >= (+c.limite||MAXI)) return;
      var mb2 = {}, iv = {}; iv[m.id] = null; mb2[m.id] = {pseudo: m.pseudo, depuis: new Date().toISOString()};
      ecrit(c, {membres: mb2, invites: iv}).then(function(){ refait(box, L, me); }); return;
    }
    if (a === "refuser" && c){ var iv2 = {}; iv2[m.id] = null; b.disabled = true; ecrit(c, {invites: iv2}).then(function(){ refait(box, L, me); }); return; }
    if (!mc) return;
    if (a === "inviter"){ var iv3 = {}; iv3[b.dataset.i] = b.dataset.p; ecrit(mc, {invites: iv3}).then(function(){ refait(box, L, me); }); return; }
    if (a === "exclure"){ var mb3 = {}; mb3[b.dataset.i] = null; ecrit(mc, {membres: mb3}).then(function(){ refait(box, L, me); }); return; }
    if (a === "tag"){ var tg = propre(document.getElementById("cnTagIn").value), ms = document.getElementById("cnMsg");
      if (tg.length < 2){ ms.textContent = "Choisis un tag de 2 à 4 lettres."; return; }
      if (CLANS.some(function(x){ return x.id !== mc.id && x.genre === m.genre && propre(x.tag) === tg; })){ ms.textContent = "Ce tag est déjà pris."; return; }
      form = null; ecrit(mc, {tag: tg}).then(function(){ refait(box, L, me); }); return; }
    if (a === "limite"){ var l = Math.round(+document.getElementById("cnLim").value); if (!(l >= Math.max(2, nb(mc)) && l <= MAXI)) return; form = null; ecrit(mc, {limite: l}).then(function(){ refait(box, L, me); }); return; }
    if (a === "quitter"){
      if (ouvert !== "quitter"){ ouvert = "quitter"; rend(box, L, me); return; }
      ouvert = null;
      var ote = {}; ote[m.id] = null; // null = retirer (runtime.js, fusion)
      if (nb(mc) <= 1){ db.collection("clans").doc(mc.id).delete().then(function(){ refait(box, L, me); }).catch(function(){ ecrit(mc, {membres: ote}).then(function(){ refait(box, L, me); }); }); return; }
      var ch = {membres: ote}; if (mc.chef && mc.chef.id === m.id){ var n = autre(mc, m.id); ch.chef = {id: n.id, pseudo: n.pseudo}; }
      ecrit(mc, ch).then(function(){ refait(box, L, me); }); return;
    }
  }
  if (window.claude && window.claude.use) claude.use("db").then(function(d){ db = d; if (db){ setTimeout(lire, 2000); setInterval(lire, 60000); } }).catch(function(){});
})();

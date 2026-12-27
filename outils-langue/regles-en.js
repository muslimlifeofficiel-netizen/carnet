// Règles de la version anglaise : ce qui ne se traduit pas mot à mot, et ce qui reste en français.
const fiche="La fiche et le mail restent en français : c'est Sami qui les lit.";
module.exports={
 messages:{
  "Session expirée":"Session expired","Pas de connexion":"No connection","interdit":"not allowed","hors ligne":"offline","photo":"photo",
  "Le genre ne se change pas. Écris à ton coach.":"This can't be changed. Message your coach.","L'IA est désactivée dans ton profil.":"The AI is turned off in your profile.",
  "type inconnu":"unknown type","jour invalide":"invalid day","photo invalide":"invalid photo","texte vide":"empty text","fiche invalide":"invalid report","ce n'est pas un PDF":"this isn't a PDF",
  "Assez de points pour aujourd'hui. Reviens demain.":"Enough summaries for today. Come back tomorrow.","Assez de photos lues pour aujourd'hui. Ajoute la suite à la main ou avec Décrire.":"Enough photos read for today. Add the rest by hand or with Describe.","Déjà fait ce mois-ci. Prochain le mois prochain.":"Already done this month. Next one next month.",
  "Adresse e-mail invalide.":"Invalid email address.","Aucun compte ne correspond à cette adresse.":"No account matches this address.","Connexion requise.":"Sign-in required.",
  "Trop d'essais. Réessaie dans 15 minutes, ou reçois un code par e-mail.":"Too many attempts. Try again in 15 minutes, or get a code by email.","8 caractères au moins.":"At least 8 characters.","72 caractères au plus.":"72 characters at most.","Ton mot de passe actuel n'est pas le bon.":"Your current password is wrong.",
  "chemin invalide":"invalid path","chemin de document invalide":"invalid document path","choisis frère ou sœur d'abord":"choose brother or sister first","chemin non autorisé":"path not allowed","document absent":"missing document",
  "Cette demande d'IA n'existe pas dans l'app.":"This AI request doesn't exist in the app.","L'IA n'a pas pu lire ton coaching. Réessaie plus tard.":"The AI couldn't read your coaching. Try again later.","Lecture toujours en cours. Reviens plus tard, le résultat t'attendra.":"Still reading. Come back later, the result will be waiting for you.",
  "Autorisation Bluetooth refusée.":"Bluetooth permission denied.","Active le Bluetooth du téléphone.":"Turn on your phone's Bluetooth.","Appareil introuvable.":"Device not found.","erreur":"error"},
 messagesMotifs:[["^Health Connect indisponible sur ce téléphone \\(statut (.*)\\)\\. Installe ou mets à jour Health Connect\\.$","Health Connect isn't available on this phone (status $1). Install or update Health Connect."],["^Le scanner ne s'est pas ouvert \\((.*)\\)\\. Tape les chiffres\\.$","The scanner didn't open ($1). Type the digits."],["^Recherche Bluetooth impossible \\(code (.*)\\)\\.$","Bluetooth search failed (code $1)."]],
 langue:'en',locale:'en-GB',
 // consignes de l'IA et données qui lui sont envoyées : gardées en français
 sautFonctions:{'index.html':['donneesParcours','texteBilan'],'corps/corps.js':['texteCorps'],'pacte/pacte.js':['__pacteTexteML'],'sport/sport.js':['__sportTexteML']},
 // « « », « » » » et « % » sont recollés au mot par la fabrique
 sautVars:{'index.html':['CONSIGNE_IA','CONSIGNE_FLUIDE','SYS','PROMPT'],'sport/sport.js':['LIB','MUSCLES','chips','JL','JOURS','INDEX'],'etendard/etendard.js':['ORDRE']},
 sautFichiers:['coaching/pdf/pdf.min.js','coaching/pdf/pdf.worker.min.js','coaching/lecture.js','prisme/anim.html','prisme/prisme.js','rangs/bas.js','saphir/saphir.js','effets/logos.js'],
 // dans envoi.js, seuls les messages affichés à l'élève sont traduits (fiche et mail : français, pour Sami)
 seulement:{'envoi/envoi.js':["Fiche envoyée à ton coach le","Enregistre d'abord ton bilan, puis ta fiche partira.","Le carnet n'est pas encore prêt. Réessaie dans un instant.","Réponds d'abord à la première question du bilan : frère ou sœur.","Envoi de ta fiche à ton coach… photos.","Envoi de ta fiche… image récap.","Envoi du mail…","C'est envoyé. Ton coach a reçu ta fiche.","Ta session a expiré. Reconnecte-toi, puis réessaie.","Pas de connexion pour l'instant. Réessaie dans un instant.","L'envoi n'est pas passé. Réessaie dans un instant.","Réponds à toutes les questions et ajoute tes photos pour enregistrer ton bilan.","Je suis","Un frère","Une sœur","Réessayer l'envoi","Envoyer cette fiche à mon coach"]},
 // textes identiques dans les deux langues, ou gardés exprès
 pareil:["Allahuma Bârik","Carnet de Suivi","Description","Notifications","Options","Dips","Bismillah"],
 garde:[/Carnet de Suivi v\d/,/^Réponds seulement par le mot/,/^Tu identifies les aliments/,/^(Règles :|- |Réponds |Repas décrit par|»\. Liste|Quels aliments vois)/,/^(Tutoie l|Bloc "|Blocs "|Tu lis le |Sans rien inventer|"objectifs|Fais un résumé pour|"infos"|Écris le résumé pour|"phrase"|"sante"|TEXTE DU PDF|BROUILLON|Voici toutes les infos|\} INFOS|INFOS DU COACHING|Coaching Premium d'un)/],
 // petits mots : seulement quand le texte du code est exactement celui-ci
 exact:{"aussi ":"also "," jour":" day"," jours":" days"," portion":" serving"," sur ":" of "," bilan":" review"," aliment":" food"," aliments":" foods"," membre":" member"," membres":" members"," membres.":" members."," exercice":" exercise"," exercices":" exercises"," vendredi":" Friday"," haut fait":" achievement"," élève":" student"," pièce":" piece"," lu":" read","encore ":"","avec ":"with "," au ":" to ","du ":"from ","le ":"on ","depuis ":"for "," séance":" workout"," série":" set"," : ":": "," ? ":"? "," ! ":"! "," : #":": #"," %":"%","inconnu":"unknown","aucune":"none"},
 // petits mots à l'intérieur d'un morceau de page (<span>jour…)
 morceau:{"jour":"day","jours":"days","moyenne":"average","membre":"member","membres":"members","semaine":"week","exercice":"exercise","portion":"serving","sur":"of","nouveau":"new","aucune":"none","objectif":"goal","grammes":"grams","le":"on","au-dessus":"above","proche":"","portion de":"serving of","mauvais":"bad","repas":"meal","aucun":"none","encore":"","pièce":"piece","série":"set","séance":"workout"},
 mois:["January","February","March","April","May","June","July","August","September","October","November","December"],
 // [fichier, texte français, texte anglais] ; le texte doit exister, sinon la fabrication s'arrête
 retouches:[
  ['index.html','<html>','<html lang="en">'],
  ['index.html','var MOIS  = ["janv","févr","mars","avr","mai","juin","juil","août","sept","oct","nov","déc"]','var MOIS  = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]'],
  ['index.html','var JOURS = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"]','var JOURS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"]'],
  ['index.html','["D","L","M","M","J","V","S"]','["S","M","T","W","T","F","S"]'],
  ['index.html','["L","M","M","J","V","S","D"]','["M","T","W","T","F","S","S"]'],
  ['calories/calories.js','["L", "M", "M", "J", "V", "S", "D"]','["M", "T", "W", "T", "F", "S", "S"]'],
  ['index.html','replace(/,0$/','replace(/\\.0$/','*'],
  // la fiche envoyée à Sami garde les questions du bilan en français
  ['index.html','bilanQ: BILAN,','bilanQ: BILAN_FR,'],
  // noms des rangs : le nom interne ne change pas, seul l'affichage
  ['index.html','  var PALIERS = [','  function nomRang(n){ return {Diamant:"Diamond",Saphir:"Sapphire",Prisme:"Prism"}[n] || n; }\n  var PALIERS = ['],
  ['index.html','titre:"Légende"','titre:"Legend"'],['index.html','lib:"1er jour"','lib:"1st day"'],
  ['index.html','g.nom.toUpperCase()','nomRang(g.nom).toUpperCase()'],['index.html','ech(g.grade.nom)','ech(nomRang(g.grade.nom))'],
  ['index.html',"g.suivant.nom+\".\"","nomRang(g.suivant.nom)+\".\""],['index.html','"Encore "+fmtN','"Another "+fmtN'],['index.html','pile.nom','nomRang(pile.nom)'],
  ['index.html',"'<div class=\"t\">'+p.nom","'<div class=\"t\">'+nomRang(p.nom)"],['index.html','"Nouveau grade : "+g.nom','"Nouveau grade : "+nomRang(g.nom)'],
  ['etendard/etendard.js','(o.nom||"")','({Diamant:"Diamond",Saphir:"Sapphire",Prisme:"Prism"}[o.nom]||o.nom||"")'],
  ['etendard/etendard.js','"Non classé"','"Unranked"'],
  // résumé du jour écrit en anglais par l'IA
  ['index.html','"Réponds uniquement en JSON, sans texte autour : {\\"apercu\\":\\"…\\",\\"resume\\":\\"…\\",\\"conseil\\":\\"…\\"}"\n  ].join("\\n");\n','"LANGUE : le brouillon est en anglais. Écris apercu, resume et conseil en anglais simple et naturel.",\n    "Réponds uniquement en JSON, sans texte autour : {\\"apercu\\":\\"…\\",\\"resume\\":\\"…\\",\\"conseil\\":\\"…\\"}"\n  ].join("\\n");\n','1'],
  ['index.html','/^Journée enregistrée/','/^Day saved/'],['index.html','/^Bilan enregistré/','/^Review saved/'],
  ['envoi/envoi.js','/^Bilan enregistré/','/^Review saved/'],
  ['aides/aides.js',"/^C'est envoyé|pas passé|connecte Gmail|Enregistre|première question/","/^Sent\\.|go through|Gmail|Save|first question/"],
  ['calories/calories.js','/Bientôt/','/Soon/'],
  ['index.html','/Bilan du vendredi/.test','/Bilan du vendredi|Friday review/.test','*'],
  ['index.html','("bluetooth" in navigator ? "oui" : "non")','("bluetooth" in navigator ? "yes" : "no")'],['index.html','allowsFeature("bluetooth") ? "oui" : "non")','allowsFeature("bluetooth") ? "yes" : "no")'],
  // résumé du coaching : phrases de l'IA en anglais, jours du planning en anglais ; le texte du coach reste le sien
  ['coaching/coaching.js','"sante":null,"sport":null,"nutrition":null}\';','"sante":null,"sport":null,"nutrition":null}\\nLANGUE : écris toutes les valeurs en anglais simple et naturel, même si le coaching est en français.\';'],
  ['coaching/coaching.js','return "<tr><th>"+esc(r[a])+"</th>','return "<tr><th>"+esc(({lundi:"Monday",mardi:"Tuesday",mercredi:"Wednesday",jeudi:"Thursday",vendredi:"Friday",samedi:"Saturday",dimanche:"Sunday"})[String(r[a]||"").trim().toLowerCase()]||r[a])+"</th>'],
  ['calories/calories.js','le nom de l\'aliment en français, simple, comme dans une table d\'aliments (« riz blanc cuit », « poulet rôti », « œuf dur »)','le nom de l\'aliment en anglais, simple, comme dans une table d\'aliments (« white rice, cooked », « roast chicken », « hard-boiled egg »)'],
  ['index.html','"j">J\'+','"j">D\'+','*'],['index.html','>Vendredi \'+','>Friday \'+','*'],
  ['index.html','(v?" · "+v:"")','(v?" · "+({bien:"good",moyen:"average",mal:"bad"}[v]||v):"")','*'],
  ['index.html','id="mVal">0</b><span>Hauts faits','id="mVal">0</b><span>Feats'],
  ['calories/calories.js',"' proche' + (dans > 1 ? \"s\" : \"\")","''"],
  ['calories/calories.js','"$1 $2"','"$1,$2"'],
  ['calories/calories.js',"' kcal · G '","' kcal · C '"],['calories/calories.js',"' · L '","' · F '"],['calories/calories.js',"' %</b>","'%</b>",'*'],['sport/sport.js',"' %</b>","'%</b>",'*'],
  // aliments : noms anglais affichés, noms français gardés pour la recherche et la photo
  ['calories/calories.js','return fetch("calories/ciqual.json?v=3").then(function (r) { return r.json(); }).then(function (j) {','return Promise.all([fetch("calories/ciqual.json?v=3").then(function (r) { return r.json(); }), fetch("calories/ciqual-en.json?v=1").then(function (r) { return r.json(); })]).then(function (d) {\n      var j = d[0], EN = d[1];'],
  ['calories/calories.js','nom: a[1], k: a[2]','nom: EN.noms[a[0]] || a[1], k: a[2]'],
  ['calories/calories.js','po: a[11] || null','po: a[11] ? a[11].map(function (x) { return [EN.unites[x[0]] || x[0], EN.unites[x[1]] || x[1]].concat(x.slice(2)); }) : null'],
  ['calories/calories.js','cle: sansAccent(a[1])','cle: sansAccent((EN.noms[a[0]] || "") + " | " + a[1])'],
  ['calories/calories.js','/\\bcru/','/\\b(cru|raw)/','*'],
  ['calories/calories.js','(de|du|des|la|le|les|au|aux|et|a|en|avec)$/','(de|du|des|la|le|les|au|aux|et|a|en|avec|of|the|and|with|an|in)$/'],
  ['calories/calories.js','\\bet\\b|\\bavec\\b/i','\\bet\\b|\\bavec\\b|\\band\\b|\\bwith\\b/i'],
  ['calories/calories.js',"(?:de\\s+|d['’]\\s*)?","(?:de\\s+|of\\s+|d['’]\\s*)?"],
  ['calories/calories.js','p.product_name_fr || p.product_name','p.product_name_en || p.product_name || p.product_name_fr'],
  ['calories/calories.js','product_name_fr,','product_name_fr,product_name_en,'],
  ['calories/calories.js','&langs=fr&','&langs=en&'],['calories/calories.js','&lc=fr&','&lc=en&'],
  // exercices : la donnée garde son nom français, l'écran montre l'anglais ; « bench press » et « développé couché » sont le même exercice
  ['sport/sport.js','function esc(s){return String(s==null?"":s)','var EXO=/*EXO*/{};function tr(s){return Object.prototype.hasOwnProperty.call(EXO,s)?EXO[s]:s}\nfunction brut(s){return String(s==null?"":s).replace(/[&<>"\']/g,function(c){return"&#"+c.charCodeAt(0)+";"})}\nfunction nomFr(s){var i=INDEX[norm(s)];return i?i.nom:s}\nvar QUOI={"Estimated 1RM":"1rm estim"+String.fromCharCode(233),"Max load":"char"+"ge max","Max time":"tem"+"ps max","Max distance":"distance max","Max reps":"reps max"};function quoiFr(q){return QUOI[q]||q.toLowerCase()}\nfunction esc(s){return String(s==null?"":tr(s))'],
  ['sport/sport.js','function norm(s){return ','var CANON=null;function norm(s){if(!CANON){CANON={};for(var k in EXO)CANON[norm0(EXO[k])]=norm0(k)}var n=norm0(s);return CANON[n]||n}\nfunction norm0(s){return '],
  ['sport/sport.js','JOURS[d.getDay()]+" "+dateC(c)','["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()]+" "+dateC(c)'],
  ['sport/sport.js','var MOIS=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."]','var MOIS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]'],
  ['sport/sport.js',"' ne ser'+(nv>1?\"ont\":\"a\")+' pas gardée'+(nv>1?\"s\":\"\")","' won\\'t be kept'"],
  ['sport/sport.js',"' non validée'+(nv>1?\"s\":\"\")+' : elle'+(nv>1?\"s\":\"\")","' not completed:'+(nv>1?' they':' it')"],
  // sport : ce qui est enregistré (noms, muscles, filtres) reste en français, seul l'affichage passe par tr()
  ['sport/sport.js','" tours"','" rounds"','*'],['sport/sport.js','" tour"','" round"','*'],['sport/sport.js','" tenues"','" held"','*'],['sport/sport.js','" tenue"','" held"','*'],['sport/sport.js','(c>1?"Tour "','(c>1?"Round "'],['sport/sport.js','["Effort","Repos"]','["Work","Rest"]'],['sport/sport.js','l:"Repos · "','l:"Rest · "','*'],['sport/sport.js','" série"+(n>1?"s":"")','(n>1?" sets":" set")'],['sport/sport.js','Suite":"Série "','Continued":"Set "'],
  ['sport/sport.js','m:"Tous",cbF:','m:"To"+"us",cbF:'],
  ['sport/sport.js','data-n="\'+esc(','data-n="\'+brut(','*'],['sport/sport.js','data-m="\'+esc(','data-m="\'+brut(','*'],['sport/sport.js','data-sug="\'+esc(','data-sug="\'+brut(','*'],
  ['sport/sport.js',"return'<option>'+m+'</option>'","return'<option value=\"'+brut(m)+'\">'+tr(m)+'</option>'"],
  ['sport/sport.js','inf.s.join(", ")','inf.s.map(tr).join(", ")'],
  ['sport/sport.js','manq.map(function(x){return x.nom})','manq.map(function(x){return tr(x.nom)})'],
  ['sport/sport.js','"Récup · "+r.nom','"Récup · "+tr(r.nom)'],
  ['sport/sport.js','dire("Exercice suivant : "+S.live.exos[nx].nom)','dire("Exercice suivant : "+tr(S.live.exos[nx].nom))'],
  ['sport/sport.js','dire(e.nom+','dire(tr(e.nom)+','*'],['sport/sport.js','dire(ne.nom+','dire(tr(ne.nom)+','*'],
  ['sport/sport.js','var nom=pick.q.trim().slice(0,60)','var nom=nomFr(pick.q.trim().slice(0,60))'],
  ['sport/sport.js','ex.nom=el.value','ex.nom=nomFr(el.value)','*'],['sport/sport.js','re.nom=el.value','re.nom=nomFr(el.value)'],
  ['sport/sport.js','r.quoi.toLowerCase()','quoiFr(r.quoi)','*'],
  ['sport/sport.js','return{nom:noms[k],g:','return{nom:tr(noms[k]),g:'],
  ['sport/sport.js','lab=e?e.nom+','lab=e?tr(e.nom)+'],['sport/sport.js','"Une série de « "+L.exos[i].nom','"Une série de « "+tr(L.exos[i].nom)'],['sport/sport.js','"Séance « "+r.nom','"Séance « "+tr(r.nom)'],['sport/sport.js','"Durée de la séance « "+L.nom','"Durée de la séance « "+tr(L.nom)'],
  ['sport/sport.js','"Record · "+e.nom','"Record · "+tr(e.nom)','*'],['sport/sport.js','"Touche encore pour retirer "+S.live.exos[i].nom','"Touche encore pour retirer "+tr(S.live.exos[i].nom)'],
  ['sport/sport.js','inp.value=c.dataset.sug','inp.value=tr(c.dataset.sug)'],
  ['sport/sport.js','esc([i.m,','esc([tr(i.m),','*'],['sport/sport.js','esc([inf&&inf.m,','esc([inf&&tr(inf.m),'],
  ['sport/sport.js','var q=norm(pick.q);','var q=norm0(pick.q),cherche=function(n){return norm0(tr(n))+" | "+norm0(n)};'],
  ['sport/sport.js','return!q||norm(n).indexOf(q)>=0||q.split(" ").every(function(w){return norm(n).indexOf(w)>=0})','return!q||cherche(n).indexOf(q)>=0||q.split(" ").every(function(w){return cherche(n).indexOf(w)>=0})'],
  ['sport/sport.js','return norm(n)===q})','return norm(n)===norm(pick.q)})'],
  // aides du bilan : retrouvées par le titre affiché
  ['aides/aides.js','"Mes bilans": "','"My reviews": "'],['aides/aides.js','"Le poids": "','"Weight": "'],['aides/aides.js','"Les photos": "','"The photos": "'],
  ['corps/corps.js','"atteint" : ""','"done" : ""'],
  ['corps/corps.js','l:"Âge métabolique", u:"ans"','l:"Âge métabolique", u:"yrs"'],
  ['pacte/pacte.js',': "seul"',': "solo"'],
  // messages du serveur et de l'app Android, affichés tels quels par l'app
  ['natif.js','(function(){\n  var N = window.CarnetNatif || null;','(function(){\n  var N = window.CarnetNatif || null;\n  var MSG = /*MSG*/{}, REG = /*REG*/[];\n  window.__msgML = function(t){ if (!t) return t; t = String(t); if (Object.prototype.hasOwnProperty.call(MSG, t)) return MSG[t]; for (var i = 0; i < REG.length; i++) if (new RegExp(REG[i][0]).test(t)) return t.replace(new RegExp(REG[i][0]), REG[i][1]); return t; };'],
  ['natif.js','window.__natifRetour = function(type, d){','window.__natifRetour = function(type, d){ if (d && d.erreur) d.erreur = window.__msgML(d.erreur);'],
  ['runtime.js','new Error(message || code)','new Error((window.__msgML ? window.__msgML(message) : message) || code)'],
  ['calories/calories.js','et.textContent = r.erreur','et.textContent = window.__msgML ? window.__msgML(r.erreur) : r.erreur'],
  ['confidentialite.html','<html lang="fr">','<html lang="en">'],
 ],
 images:{'bienvenue/':'bienvenue/en/','nouveautes/':'nouveautes/en/'},
 // participes : invariables en anglais (« 3 validés » -> « 3 completed », sans « s »)
 invariables:["added","logged","approved","checked in","completed","planned","read","close","declined","kept"],
 milliers:",",
 // même mot français, sens différent selon l'écran
 parFichier:{'coaching/coaching.js':{"non indiqué":"N/A"},'menu/menu.js':{"Taille":"Height"},'sport/sport.js':{"Série": "Set", "Vélo": "Bike", "Fractionné": "Intervals", "Footing": "Easy run", "Marche": "Walk", "Natation": "Swimming", "Demi-Cooper": "Half Cooper", "Sport loisir": "Leisure sport", "Course / marche": "Run / walk", "Durée (min)": "Duration (min)", "Toutes les (min)": "Every (min)", "Répétitions": "Repetitions", "Limite (min)": "Time cap (min)", "Effort (s)": "Work (s)", "Repos (s)": "Rest (s)", "Ou distance (m)": "Or distance (m)", "ex. 400": "e.g. 400", "facultatif": "optional", "Prévu :": "Planned:", "Limite :": "Time cap:", "C'est reparti ·": "Go again ·", "Mètres": "Meters", "Tes temps :": "Your times:", "Régler": "Set up", "Répétition finie": "Repetition done", "Arrêter": "Stop", "Répétitions tenues": "Repetitions held", "Minutes tenues": "Minutes held", "Note ton score": "Enter your score", "12 calories vélo": "12 calories bike", "Écris la durée": "Enter the duration", "Écris l'exercice": "Enter the exercise", "Fini": "Done", "Temps restant": "Time left", "Temps écoulé": "Time's up", "Allure :": "Pace:", "Meilleur temps": "Best time", "Tours": "Rounds", "Tenues": "Held", "tenues": "held", "J'ai fini": "I'm done", "+1 tour": "+1 round", "Montre :": "Watch:", "Montre indisponible": "Watch unavailable", "Ensuite :": "Next:", "· ensuite": "· next", "Quel sport ?": "Which sport?", "limite atteinte": "time cap reached", "nombre de tours": "rounds", "score tenu": "held", "Cours": "Run", "Vite": "Fast", "Lent": "Easy", "Effort": "Work", "Mobilité": "Mobility", "par côté": "per side", ", côté gauche": ", left side", ", côté droit": ", right side", "· changement toutes les": "· change every", "Exos tenus": "Exercises held", "exos tenus": "exercises held", "exo tenu": "exercise held", "Rounds tenus": "Rounds held", "rounds tenus": "rounds held", "Quand ?": "When?", "Distance (km)": "Distance (km)"}},
 // virgule décimale -> point (jamais dans la fiche de Sami)
 virgule:true
};

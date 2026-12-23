#!/usr/bin/env node
/* Fabrique une version traduite du Carnet à partir du français.
   node outils-langue/fabrique.js en            -> écrit les fichiers *.en.js, en.html…
   node outils-langue/fabrique.js en --verifie  -> n'écrit rien, échoue si un texte n'est pas traduit
   Le français n'est jamais modifié. Un nouveau texte sans traduction arrête la fabrication et s'affiche. */
const fs=require('fs'),P=require('path'),D=require('./decoupe'),acorn=require('acorn'),walk=require('acorn-walk');
const lg=process.argv[2]||'en',verifie=process.argv.includes('--verifie');
const RAC=P.join(__dirname,'../serveur/deploy/pb_public');
const R=require('./regles-'+lg),T=JSON.parse(fs.readFileSync(P.join(__dirname,lg+'.json')));
const EXO=JSON.parse(fs.readFileSync(P.join(__dirname,'exercices-'+lg+'.json')));
const manque=new Map(),erreurs=[];
const accents=/[éèêëàâçùûîïôœÉÈÊÀÂÇÙÛÎÔŒ«»]/,mots=/(^|[\s(·'’])(le|la|les|des|du|une?|ton|ta|tes|mon|ma|mes|et|pour|pas|par|au|aux|sur|dans|avec|sans|que|qui|est|sont|tu|je|ce|cette|aucune?|jours?|en|de|depuis|ici|rien|encore|plus|puis)(?=$|[\s,.!?)·])/i;
const technique=/[{};]\s*$|https?:|url\(|\.webp|\.css|\.js\?|^[.#\[\]"]|=$|^M-?\d|cubic-bezier|gl_|float |precision|^UklG|[A-Za-z0-9+\/]{60}/;
const cle=t=>t.replace(/\s+/g,' ').trim();
const fr=t=>!technique.test(t)&&(accents.test(t)||(mots.test(t)&&/\s/.test(t)));
function traduit(f,texte,estPage){
  const k=cle(texte),seul=R.seulement[f];
  if(seul&&!seul.includes(k))return null;
  if(R.pareil.includes(k))return null;
  if(R.parFichier&&R.parFichier[f]&&Object.prototype.hasOwnProperty.call(R.parFichier[f],k))return R.parFichier[f][k];
  if(Object.prototype.hasOwnProperty.call(T,k))return T[k];
  if(estPage&&Object.prototype.hasOwnProperty.call(R.morceau,k))return R.morceau[k];
  if(R.garde.some(g=>g.test(k)))return null;
  if(fr(k)){if(!manque.has(k))manque.set(k,f)}
  return null;
}
const ponct=s=>s.replace(/«[\s\u00a0\u202f]*/g,'“').replace(/[\s\u00a0\u202f]*»/g,'”').replace(/(\S)[ \u00a0\u202f]+([:!?])(?=\s|$|<)/g,'$1$2').replace(/(\d)[ \u00a0\u202f]%/g,'$1%').replace(/^[ \u00a0\u202f]%/,'%').replace(/“[ \u00a0\u202f]+$/,'“').replace(/^[ \u00a0\u202f]+”/,'”');
function valeur(f,v){
  if(Object.prototype.hasOwnProperty.call(R.exact,v)&&!R.seulement[f])return R.exact[v];
  const page=/[<>]/.test(v);let out='',i=0,ch=false;
  for(const m of D.morceaux(v)){const t=traduit(f,m.t,page);if(t==null)continue;let a=v.slice(i,m.d);out+=a+(page?t.replace(/"/g,'&quot;').replace(/^&quot; aria-label=&quot;/,'" aria-label="'):t);i=m.f;ch=true}
  return ch||/[«»]/.test(v)&&!R.seulement[f]?ponct(out+v.slice(i)):v;
}
function intervalles(f,src,html){ // fonctions et variables à ne pas toucher
  const L=[];const noms=[...(R.sautFonctions[f]||[]),...(R.sautVars[f]||[])];
  const un=(code,base)=>{let t;try{t=acorn.parse(code,{ecmaVersion:'latest',allowReturnOutsideFunction:true})}catch(e){return}
    walk.full(t,n=>{let nm=null;if(n.type==='FunctionDeclaration')nm=n.id&&n.id.name;if(n.type==='VariableDeclarator')nm=n.id.name;if(n.type==='AssignmentExpression'&&n.left.property)nm=n.left.property.name;
      if(nm&&(noms.includes(nm)||/^(CONSIGNE|REGLES|SYSTEME|PROMPT)/.test(nm)))L.push([base+n.start,base+n.end])})};
  if(!html)un(src,0);else for(const m of src.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(m[2].trim())un(m[2],m.index+m[0].indexOf('>')+1);
  return L;
}
function litteral(v,raw){const s=JSON.stringify(v).replace(/<\/(script)/gi,'<\\/$1').replace(/\u2028/g,'\\u2028');
  if(raw[0]==="'")return "'"+s.slice(1,-1).replace(/\\"/g,'"').replace(/'/g,"\\'")+"'";return s}
const fichiers=[];(function w(d,r){for(const e of fs.readdirSync(d,{withFileTypes:true})){if(e.isDirectory())w(P.join(d,e.name),r+e.name+'/');else if(/\.(js|html)$/.test(e.name)&&!/\.en\.|\.ar\.|^(en|ar)\.html$/.test(e.name)&&!['sw.js','langue.js'].includes(r+e.name))fichiers.push(r+e.name)}})(RAC,'');
const nomTrad=f=>f==='index.html'?lg+'.html':f.replace(/\.(js|html)$/,'.'+lg+'.$1');
const sorties={},vues=new Set();
for(const f of fichiers){
  if(R.sautFichiers.includes(f))continue;
  const html=/\.html$/.test(f);const orig=fs.readFileSync(P.join(RAC,f),'utf8');let src=orig;
  if(f==='index.html'){const m=/  var BILAN = (\[[\s\S]*?\n  \]);/.exec(src);if(!m)erreurs.push('BILAN introuvable');else src=src.replace(m[0],()=>m[0]+'\n  var CONSIGNE_BILAN_FR = '+m[1]+', BILAN_FR = CONSIGNE_BILAN_FR;')}
  R.retouches.forEach((r,ix)=>{if(r[0]!==f)return;const n=src.split(r[1]).length-1;if(n===0||(n>1&&r[3]!=='*'&&r[3]!=='1')){erreurs.push(f+' : retouche '+(n?'ambiguë ×'+n:'introuvable')+' : '+r[1].slice(0,70));return}
    if(r[3]==='1'){const p=src.lastIndexOf(r[1]);src=src.slice(0,p)+r[2]+src.slice(p+r[1].length)}else src=src.split(r[1]).join(r[2])});
  src=src.replace(/var (MOISL?)\s*=\s*\["janvier"[^\]]*\]/g,(m,n)=>'var '+n+'='+JSON.stringify(R.mois));
  const saut=intervalles(f,src,html),ed=[];
  D.fichier(src,html,x=>{
    if(x.type==='regex'||x.skip)return;if(saut.some(([a,b])=>x.s>=a&&x.e<=b))return;
    if(x.type==='html'){const t=traduit(f,x.v,true);if(t!=null)ed.push([x.s,x.e,ponct(t)]);return}
    if(technique.test(x.v)&&!/[<> ]/.test(x.v))return;
    const v=valeur(f,x.v);if(v===x.v)return;
    ed.push([x.s,x.e,x.type==='lit'?litteral(v,x.raw):v.replace(/\\/g,'\\\\').replace(/`/g,'\\`').replace(/\$\{/g,'\\${')]);
  });
  ed.sort((a,b)=>b[0]-a[0]);let out=src;for(const [a,b,t] of ed)out=out.slice(0,a)+t+out.slice(b);
  if(f!=='envoi/envoi.js'){out=out.split('"fr-FR"').join(JSON.stringify(R.locale));if(R.virgule)out=out.replace(/\.replace\("\.", ?","\)/g,'')}
  out=out.replace('var EXO=/*EXO*/{}',()=>'var EXO='+JSON.stringify(EXO));
  if(f!=='envoi/envoi.js'){
    out=out.replace(new RegExp('(["\'] ?(?:'+R.invariables.join('|')+')["\']) ?\\+ ?\\([^()]{1,30}> ?1 ?\\? ?"s" : ""\\)','g'),'$1').replace(new RegExp('(["\'] ?(?:'+R.invariables.join('|')+')["\']) ?\\+ ?\\([^()]{1,30}> ?1 ?\\? ?"s":""\\)','g'),'$1');
    out=out.replace(/(\(\?=\(\\d\{3\}\)\+\(\?!\\d\)\)\/g, ?)"."\)/g,(m,a)=>a+JSON.stringify(R.milliers)+')')}
  out=out.replace('/*MSG*/{}',()=>JSON.stringify(R.messages)).replace('/*REG*/[]',()=>JSON.stringify(R.messagesMotifs));
  for(const a in R.images||{})out=out.split('"'+a).join('"'+R.images[a]).split("'"+a).join("'"+R.images[a]);
  if(out!==orig)sorties[f]=out;
}
// les fichiers traduits s'appellent entre eux
const tr=Object.keys(sorties).filter(f=>f!=='index.html');
for(const f in sorties){let s=sorties[f];for(const g of tr)s=s.split(g+'?v=').join(nomTrad(g)+'?v=').split('"'+g+'"').join('"'+nomTrad(g)+'"').split('"/'+g+'"').join('"/'+nomTrad(g)+'"');
  if(/\.js$/.test(f))try{acorn.parse(s,{ecmaVersion:'latest',allowReturnOutsideFunction:true})}catch(e){erreurs.push(f+' : code cassé : '+e.message)}
  sorties[f]=s}
if(manque.size){console.log('\nTextes sans traduction ('+manque.size+') :');for(const [k,f] of manque)console.log('  ['+f+'] '+k)}
if(erreurs.length)console.log('\nErreurs :\n  '+erreurs.join('\n  '));
if(!verifie&&(!manque.size&&!erreurs.length||process.argv.includes('--force'))){for(const f in sorties)fs.writeFileSync(P.join(RAC,nomTrad(f)),sorties[f]);console.log(Object.keys(sorties).length+' fichiers écrits')}
process.exit(manque.size||erreurs.length?1:0);

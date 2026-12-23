// Découpe les textes visibles d'un fichier (JS ou HTML) ; sert à l'extraction et à la fabrication.
const A=require('acorn'),W=require('acorn-walk');
const NOPARENT=new Set(['getElementById','querySelector','querySelectorAll','closest','matches','addEventListener','removeEventListener','createElement','createElementNS','collection','doc','getItem','setItem','removeItem','add','remove','toggle','contains','setProperty','getPropertyValue','getContext','use','indexOf','split','getAttribute','removeAttribute','hasAttribute','$','lire','ecrire','lit','ecrit','api','require','test','match','addColorStop','createShader','getUniformLocation','getAttribLocation','getExtension','startsWith','endsWith','insertAdjacentHTML0','q','sur','fetch','padStart','err']);
const ATTR=/\b(placeholder|title|aria-label|alt)="([^"<>]*)/g;
// rend [{d,f,t}] : positions dans s (chaîne cuite) des morceaux de texte
function morceaux(s){
  const out=[];let i=0;const n=s.length;
  const pushT=(a,b)=>{const t=s.slice(a,b);const m=/^\s*([\s\S]*?)\s*$/.exec(t);if(!m[1])return;const d=a+t.indexOf(m[1]);if(/[A-Za-zÀ-ÿ]/.test(m[1].replace(/&[a-z#0-9]+;/gi,'')))out.push({d,f:d+m[1].length,t:m[1]})};
  const pushA=(a,b)=>{const t=s.slice(a,b);for(const m of t.matchAll(ATTR)){const v=m[2];if(!/[A-Za-zÀ-ÿ]/.test(v))continue;const d0=a+m.index+m[0].length-v.length;const w=v.trim();const d=d0+v.indexOf(w);out.push({d,f:d+w.length,t:w})}};
  const g=s.indexOf('>'),l=s.indexOf('<');
  // début au milieu d'une balise ?
  if(g>=0&&(l<0||g<l)&&/^[^<>]*["'=][^<>]*>|^>|^\s*(hidden|disabled|checked)?>/.test(s.slice(0,g+1))){
    // texte d'attribut resté ouvert : ' cm" ...>'
    const q=s.indexOf('"');if(q>0&&q<g&&/^[^=]*$/.test(s.slice(0,q)))pushT(0,q);
    pushA(0,g+1);i=g+1}
  while(i<n){const a=s.indexOf('<',i);if(a<0||!/^<[\/a-zA-Z!]/.test(s.slice(a,a+2))){if(a<0){pushT(i,n);break}
      let b=s.slice(a+1).search(/<[\/a-zA-Z!]/);if(b<0){pushT(i,n);break}b+=a+1;pushT(i,b);i=b;continue}
    if(a>i)pushT(i,a);
    let b=s.indexOf('>',a);if(b<0){pushA(a,n);break}
    pushA(a,b+1);i=b+1}
  return out;
}
function js(src,cb,base=0){
  let t;const o={ecmaVersion:'latest',allowReturnOutsideFunction:true,allowAwaitOutsideFunction:true};
  try{t=A.parse(src,o)}catch(e){t=A.parse(src,{...o,sourceType:'module'})}
  W.ancestor(t,{
    Literal(n,_,a){ if(n.regex){cb({type:'regex',s:n.start+base,e:n.end+base,v:n.raw});return} if(typeof n.value!=='string')return;
      const p=a[a.length-2];let skip=false;
      if(p){ if(p.type==='BinaryExpression'&&/^(===|!==|==|!=|in)$/.test(p.operator))skip=true;
        if(p.type==='MemberExpression'&&p.property===n)skip=true;
        if(p.type==='Property'&&p.key===n)skip=true;
        if(p.type==='SwitchCase')skip=true;
        if(p.type==='CallExpression'&&p.arguments.includes(n)){const c=p.callee,nm=c.name||(c.property&&c.property.name);if(NOPARENT.has(nm)||(nm==='setAttribute'&&!(p.arguments.indexOf(n)===1&&/^(aria-label|title|placeholder|alt)$/.test(p.arguments[0].value))))skip=true}}
      cb({type:'lit',s:n.start+base,e:n.end+base,v:n.value,raw:n.raw,skip}) },
    TemplateElement(n){cb({type:'tpl',s:n.start+base,e:n.end+base,v:n.value.cooked,raw:n.value.raw})}
  });
}
function fichier(src,html,cb){
  if(!html)return js(src,cb);
  let i=0;const re=/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>|<!--[\s\S]*?-->/gi;let m;
  const txt=(a,b)=>{for(const x of morceaux(src.slice(a,b)))cb({type:'html',s:x.d+a,e:x.f+a,v:x.t,raw:x.t})};
  while(m=re.exec(src)){txt(i,m.index);if(m[1]&&m[1].toLowerCase()==='script'&&m[3].trim()&&!/json/.test(m[2])){const o=m.index+m[0].indexOf('>')+1;js(m[3],cb,o)}i=re.lastIndex}
  txt(i,src.length);
}
module.exports={morceaux,fichier};

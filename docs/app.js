const W=512,H=288,MIN=40,$=id=>document.getElementById(id),ctx=$("vue").getContext("2d");
const PALIERS=[["Eau claire",null],["Palier 1",[.8,.15]],["Palier 2",[1.6,.35]],["Palier 3",[2.4,.6]]];
const modeles={},journal={},reperes={};
let liste=[],n=0,palier=0,cerveau="m4",brute=null,verite=null,vue=null,scan=null,version=0,file=Promise.resolve();
const image=src=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(Error("image illisible "+src));i.src=src});
function pixels(img,w,h){const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d",{willReadFrequently:true});
 x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);const d=x.getImageData(0,0,w,h).data,o=new Uint8Array(3*w*h);
 for(let i=0;i<w*h;i++)o.set(d.subarray(4*i,4*i+3),3*i);return o}
// taches connexes d'au moins MIN pixels
function taches(m){const vu=new Uint8Array(W*H),res=[];for(let s=0;s<W*H;s++){if(!m[s]||vu[s])continue;vu[s]=1;const t=[s];
 for(let k=0;k<t.length;k++){const x=t[k]%W,y=t[k]/W|0;for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){const a=x+dx,b=y+dy,i=b*W+a;
 if(a>=0&&a<W&&b>=0&&b<H&&m[i]&&!vu[i]){vu[i]=1;t.push(i)}}}if(t.length>=MIN)res.push(t)}return res}
function noter(pred){const objets=taches(verite);return{total:objets.length,
 trouves:objets.filter(o=>o.filter(i=>pred[i]).length>=o.length/4).length,
 fausses:taches(pred).filter(t=>!t.some(i=>verite[i])).length}}
function noterPilote(pts){const objets=taches(verite),touche=(o,[x,y])=>o.some(i=>Math.hypot(i%W-x,(i/W|0)-y)<=8);
 return{total:objets.length,trouves:objets.filter(o=>pts.some(p=>touche(o,p))).length,fausses:pts.filter(p=>!objets.some(o=>touche(o,p))).length}}
function predire(img){const t=Pipeline.tenseur(img.rgb,img.w,img.h);const tache=file.then(async()=>{const res={};
 for(const nom of ["m2","m4"]){const s=await modeles[nom].run({image:new ort.Tensor("float32",t.data,[1,3,H,W])});
 const m=new Uint8Array(W*H);for(let y=t.y0;y<t.y0+img.h;y++)for(let x=t.x0;x<t.x0+img.w;x++){const i=y*W+x;m[i]=s.logits.data[i]>=Math.log(.25)?1:0}res[nom]=m}return res});
 file=tache.catch(()=>{});return tache}
function dessiner(avance=1){if(!vue)return;const d=new ImageData(W,H),x0=(W-vue.w)>>1,y0=(H-vue.h)>>1,front=avance*W;
 for(let i=0;i<W*H;i++){const x=i%W,y=i/W|0,a=x-x0,b=y-y0;let c=[0,0,0];
  if(a>=0&&a<vue.w&&b>=0&&b<vue.h){const j=3*(b*vue.w+a);c=[vue.rgb[j],vue.rgb[j+1],vue.rgb[j+2]]}
  if(scan&&x<front){const p=scan[cerveau][i],v=verite&&verite[i];
   const t=verite?(p&&v?[61,220,151]:p?[255,77,157]:v?[255,209,102]:null):p?[255,77,157]:null;
   if(t)c=c.map((q,k)=>.3*q+.7*t[k])}
  d.data.set([...c,255],4*i)}
 ctx.putImageData(d,0,0);
 if(scan&&avance<1){ctx.fillStyle="#e9d58f";ctx.fillRect(front,0,3,H)}
 ctx.strokeStyle="#fff";ctx.lineWidth=2;if(verite)for(const[x,y]of reperes[n]||[]){ctx.beginPath();ctx.arc(x,y,9,0,7);ctx.stroke()}}
function actualiser(){version++;scan=null;if(!brute)return;
 vue={w:brute.w,h:brute.h,rgb:PALIERS[palier][1]?Pipeline.degrader(brute.rgb,brute.w,brute.h,...PALIERS[palier][1]):brute.rgb};
 $("eau").textContent=PALIERS[palier][0];$("bilan").textContent="";$("sonar").disabled=!(modeles.m2&&modeles.m4);dessiner()}
async function station(i){n=(i+liste.length)%liste.length;const moi=n,v=++version,s=liste[n];brute=vue=verite=scan=null;$("sonar").disabled=true;
 const[a,b]=await Promise.all([image(`data/${s.id}.png`),image(`data/${s.id}_mask.png`)]);if(v!==version||moi!==n)return;
 brute={rgb:pixels(a,W,H),w:W,h:H};const m=pixels(b,W,H);verite=new Uint8Array(W*H).map((_,k)=>m[3*k]>127);
 $("station").textContent=`Station ${n+1} sur ${liste.length}, ${s.domaine}`;actualiser()}
function commenter(){if(!verite){$("bilan").textContent="Caméra externe : pas d’annotation, donc pas de score.";return}
 const r=noter(scan[cerveau]);$("bilan").textContent=`${cerveau.toUpperCase()} trouve ${r.trouves} déchet(s) sur ${r.total}, avec ${r.fausses} fausse(s) alerte(s).`}
async function sonar(){const v=version,station_=n;$("sonar").disabled=true;$("bilan").textContent="Sonar en cours…";
 const res=await predire(vue);if(v!==version)return;scan=res;$("sonar").disabled=false;
 if(verite&&!journal[station_])journal[station_]={vous:noterPilote(reperes[station_]||[]),m2:noter(res.m2),m4:noter(res.m4)};
 commenter();rapport();
 if(matchMedia("(prefers-reduced-motion:reduce)").matches)return dessiner();
 const debut=performance.now();(function pas(t){if(v!==version)return;const a=Math.min(1,(t-debut)/1100);dessiner(a);if(a<1)requestAnimationFrame(pas)})(debut)}
function rapport(){const vus=Object.values(journal);$("resume").textContent=`${vus.length} station(s) explorée(s) sur ${liste.length}.`;
 $("lignes").innerHTML=[["vous","Vous"],["m2","M2"],["m4","M4"]].map(([k,nom])=>{const s=c=>vus.reduce((a,x)=>a+x[k][c],0);
 return`<tr><th>${nom}</th><td>${s("trouves")} sur ${s("total")}</td><td>${s("total")-s("trouves")}</td><td>${s("fausses")}</td></tr>`}).join("")}
$("vue").onclick=e=>{if(!verite||scan||journal[n])return;const r=$("vue").getBoundingClientRect(),p=[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];
 const l=reperes[n]||(reperes[n]=[]),k=l.findIndex(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<12);k<0?l.push(p):l.splice(k,1);dessiner()};
const presser=(boutons,actif)=>boutons.forEach(b=>b.setAttribute("aria-pressed",b===actif));
PALIERS.forEach(([nom],i)=>{const b=document.createElement("button");b.textContent=nom;b.setAttribute("aria-pressed",!i);
 b.onclick=()=>{palier=i;presser([...$("paliers").children],b);actualiser()};$("paliers").append(b)});
document.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{cerveau=b.dataset.m;presser(document.querySelectorAll("[data-m]"),b);if(scan){commenter();dessiner()}});
const erreur=e=>{$("etat").hidden=false;$("etat").textContent="Le robot est en panne : "+e.message+". Rechargez la page."};
$("sonar").onclick=()=>sonar().catch(erreur);
$("avant").onclick=()=>station(n-1).catch(erreur);$("apres").onclick=()=>station(n+1).catch(erreur);
$("voirRapport").onclick=()=>{rapport();$("rapport").hidden=false;$("rapport").scrollIntoView()};
$("fichier").onchange=async e=>{const f=e.target.files[0];if(!f)return;const url=URL.createObjectURL(f);try{const a=await image(url),k=Math.min(W/a.width,H/a.height),
 w=Math.max(1,Math.round(a.width*k)),h=Math.max(1,Math.round(a.height*k));verite=null;brute={rgb:Pipeline.clahe(pixels(a,w,h),w,h),w,h};
 $("station").textContent="Caméra externe";actualiser()}catch(x){erreur(x)}finally{URL.revokeObjectURL(url);e.target.value=""}};
(async()=>{ort.env.wasm.wasmPaths=window.ORT_BASE||"https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";ort.env.wasm.numThreads=1;
 liste=await(await fetch("data/index.json")).json();await station(0);
 for(const nom of["m2","m4"]){$("etat").textContent=`Chargement du cerveau ${nom.toUpperCase()}…`;modeles[nom]=await ort.InferenceSession.create(`models/${nom}.onnx`)}
 $("etat").hidden=true;$("sonar").disabled=!vue})().catch(erreur);

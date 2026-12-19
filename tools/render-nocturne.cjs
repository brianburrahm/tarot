'use strict';
const {spawnSync}=require('child_process'),fs=require('fs'),path=require('path');
const sourceDir=process.argv[2]||'originals';
const dest=process.argv[3]||'assets/decks';
const file=process.argv[4];
const editions=['nocturne'];
const files=file?[file]:fs.readdirSync(sourceDir).filter(f=>/\.jpg$/i.test(f));
function im(args,input){const r=spawnSync('magick',args,{input,maxBuffer:80*1024*1024});if(r.status!==0)throw Error(r.stderr.toString());return r.stdout}
const clamp=v=>Math.max(0,Math.min(1,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
function hsl(r,g,b){r/=255;g/=255;b/=255;let hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2,h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4;h*=60;}return [h,s,l];}
function rgb(h,s,l){h=(h+360)%360;s=clamp(s);l=clamp(l);let c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;let a=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return a.map(v=>Math.round(clamp(v+m)*255));}
function mix(a,b,w){return a.map((v,i)=>Math.round(lerp(v,b[i],w)))}
const nocturne=[
 [0,345,.90,.66],[12,16,.58,.90],[22,27,.48,.99],[37,39,.5,1.04],
 [50,45,.56,.96],[68,48,.55,.87],[99,100,.57,.62],[145,154,.58,.56],
 [180,216,.82,.48],[207,228,.82,.51],[245,254,.63,.55],[290,292,.72,.59],
 [332,339,.85,.65],[360,345,.90,.66]
];
function params(h){let i=1;while(i<nocturne.length-1&&h>nocturne[i][0])i++;const a=nocturne[i-1],b=nocturne[i],t=(h-a[0])/(b[0]-a[0]);return [(a[1]+(((b[1]-a[1]+540)%360)-180)*t+360)%360,lerp(a[2],b[2],t),lerp(a[3],b[3],t)];}
function nGrade(h,s,l){
 const [hh,ss,ll]=params(h),cool=h>116&&h<270;
 const w=smooth((s-(cool?.035:.09))/(cool?.12:.28))*smooth(l/.13);
 const neutral=rgb(l<.22?260:40,l<.22?.11:.18,clamp(Math.pow(l,.96)*1.015));
 const ink=rgb(hh,Math.min(.82,s*ss+.12),Math.min(.97,Math.pow(l,.99)*ll+.007));
 return mix(neutral,ink,w)
}
function gGrade(h,s,l){
 // Traditional aged-paper tonal ramp, with lightly hand-tinted inks.
 const v=clamp(Math.pow(l,.9)*.93+.035);
 const neutral=rgb(38,.20+.13*smooth(v),v);
 const red=h<12||h>335,gold=h>=35&&h<67,blue=h>170&&h<240;
 const w=smooth((s-.15)/.40)*smooth(l/.15)*(red?.62:gold?.27:blue?.15:.09);
 const ink=rgb(red?9:gold?42:blue?193:40,red?.45:gold?.42:.18,clamp(v*(red?.84:1)));
 return mix(neutral,ink,w)
}
function aGrade(r,g,b,l,s){
 // Inverted, split-toned ink: the original dark strokes become burnished gold.
 // Lower luminance is warmer bronze; near-paper highlights are velvet black.
 const y=(.27*r+.55*g+.18*b)/255;
 const t=clamp(Math.pow(1-y,1.7));
 const stops=[[0,[10,9,14]],[.17,[30,24,18]],[.4,[88,62,33]],[.68,[165,122,62]],[1,[237,207,143]]];
 let i=1;while(i<stops.length-1&&t>stops[i][0])i++;
 let a=stops[i-1],c=stops[i],w=(t-a[0])/(c[0]-a[0]);
 return a[1].map((k,j)=>Math.round(lerp(k,c[1][j],w)));
}
const frames={
 nocturne:{bg:'#0c0a13',rule:'#80623e',highlight:'#d1ac6e',shadow:'#554839'},
 grimoire:{bg:'#c2ab79',rule:'#665031',highlight:'#805d37',shadow:'#927b52'},
 aurum:{bg:'#09090c',rule:'#8e6a38',highlight:'#e6c68a',shadow:'#634d2b'}
};
function frameDrawing(W,H,f,border){
 let d=`stroke '${f.rule}' stroke-width 1.5 fill none roundrectangle 5,5 ${W-6},${H-6} 10,10 stroke '${f.shadow}' stroke-width 1 rectangle 13,13 ${W-14},${H-14} stroke '${f.rule}' rectangle ${border-5},${border-5} ${W-border+4},${H-border+4}`;
 for(const [x,y,sx,sy] of [[8,8,1,1],[W-9,8,-1,1],[8,H-9,1,-1],[W-9,H-9,-1,-1]]){
  const coords=(a,b)=>`${x+a*sx},${y+b*sy}`;
  const p=(a,b)=>coords(a,b);
  d+=` stroke '${f.highlight}' stroke-width 1.8 line ${p(1,0)} ${p(60,0)} line ${p(0,1)} ${p(0,60)} stroke-width 1.0 path 'M ${p(0,39)} Q ${p(26,36)} ${p(25,14)} Q ${p(35,6)} ${p(62,0)}' path 'M ${p(39,0)} Q ${p(36,26)} ${p(14,25)} Q ${p(6,35)} ${p(0,62)}' polygon ${p(15,10)} ${p(21,15)} ${p(15,20)} ${p(9,15)}`;
 }
 // tiny ornamental midpoint diamonds, away from card art.
 for(const y of [9,H-10]){d+=` stroke '${f.highlight}' stroke-width 1.0 fill '${f.bg}' polygon ${W/2-9},${y} ${W/2},${y-4} ${W/2+9},${y} ${W/2},${y+4}`;}
 return d;}
for(const fname of files){
 const src=path.join(sourceDir,fname);
 const [w,h]=im([src,'-auto-orient','-resize','540x930','-format','%w %h','info:']).toString().split(' ').map(Number);
 const original=im([src,'-auto-orient','-resize','540x930','-colorspace','sRGB','-alpha','off','-depth','8','RGB:-']);
 for(const edition of editions){
  const pixels=Buffer.alloc(original.length);
  for(let i=0;i<original.length;i+=3){const r=original[i],g=original[i+1],b=original[i+2];const [hh,s,l]=hsl(r,g,b);const q=edition==='nocturne'?nGrade(hh,s,l):edition==='grimoire'?gGrade(hh,s,l):aGrade(r,g,b,l,s);pixels[i]=q[0];pixels[i+1]=q[1];pixels[i+2]=q[2];}
  const f=frames[edition],border=34,W=w+2*border,H=h+2*border;
  const folder=fname.startsWith('RWS_')?'major':fname.startsWith('Wands')||fname==='Tarot_Nine_of_Wands.jpg'?'wands':fname.startsWith('Cups')?'cups':fname.startsWith('Swords')?'swords':fname.startsWith('Pents')?'pentacles':null;if(!folder)throw Error('Unrecognized card filename: '+fname);
  const outdir=path.join(dest,edition,folder);fs.mkdirSync(outdir,{recursive:true});
  const out=path.join(outdir,fname.replace(/\.jpg$/i,'.webp'));
  im(['-size',w+'x'+h,'-depth','8','RGB:-','-set','colorspace','sRGB','-bordercolor',f.bg,'-border',String(border),'-draw',frameDrawing(W,H,f,border),'-quality','84',out],pixels);
  console.log(edition,fname);
 }
}

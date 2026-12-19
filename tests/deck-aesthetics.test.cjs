const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync('index.html','utf8');
const cards=JSON.parse(html.match(/const deck=(\[.*?\]);/s)[1]);
class Thing{constructor(){this.children=[];this.dataset={};this.hidden=false;this.events={};this.attrs={};this.value='';this.src='';this.disabled=true}replaceChildren(){this.children=[]}append(x){this.children.push(x)}addEventListener(k,v){this.events[k]=v}setAttribute(k,v){this.attrs[k]=v}}
const selected=new Thing(),images=[],store=new Map(),root=new Thing();
const document={documentElement:root,querySelectorAll:query=>images.filter(i=>Object.hasOwn(i.attrs,'data-deck-art')),createElement:()=>new Thing()};
const ctx={window:{},document,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},Object,Map,WeakMap,Set,Boolean,encodeURIComponent};
vm.runInNewContext(fs.readFileSync('deck-aesthetics.js','utf8'),ctx);
const art=ctx.window.TarotDeckArt;art.setup(selected);assert.equal(selected.children.length,2);assert.equal(selected.value,'nocturne');assert.equal(cards.length,78);
for(const c of cards){const image=new Thing();images.push(image);art.bind(image,c);assert(fs.existsSync(image.src.replace(/^\.\//,'')),c.name+' '+image.src)}
assert.equal(new Set(images.map(i=>i.src)).size,78);
const innocent=new Thing();innocent.src='madame-portrait.webp';images.push(innocent);
selected.value='original';selected.events.change();assert.equal(art.selected,'original');assert.equal(store.get('tarot-deck-aesthetic'),'original');assert.equal(root.dataset.deckAesthetic,'original');assert.equal(innocent.src,'madame-portrait.webp');
cards.forEach((c,i)=>assert.equal(images[i].src,c.image));assert(images.find(i=>i.src.includes('Wands09.jpg')));
selected.value='nocturne';selected.events.change();assert.equal(art.selected,'nocturne');assert.equal(store.get('tarot-deck-aesthetic'),'nocturne');assert(images[0].src.startsWith('./assets/decks/nocturne/'));
const image=images[0];image.onerror();assert.equal(image.src,cards[0].image);image.onerror();assert(image.src.startsWith('https://commons.wikimedia.org'));image.onerror();assert.equal(image.hidden,true);
art.choose('original');assert.equal(image.hidden,false);assert.equal(image.src,cards[0].image);assert.equal(art.choose('unsupported'),false);
vm.runInNewContext(fs.readFileSync('deck-aesthetics.js','utf8'),ctx);assert.equal(ctx.window.TarotDeckArt.selected,'original');
console.log('PASS 78/78 unique assets; toggle refresh; persisted selection; recovery fallback; unrelated portrait unchanged; invalid selection rejected.');

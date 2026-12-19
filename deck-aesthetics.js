/* Card presentation only. Never changes card identities, order or reading state. */
(function(){
  'use strict';
  const storageKey='tarot-deck-aesthetic';
  const folderByGroup=Object.freeze({'Major Arcana':'major',Wands:'wands',Cups:'cups',Swords:'swords',Pentacles:'pentacles'});
  const originalSources=card=>{
    const file=card.name==='The Lovers'?'TheLovers.jpg':card.name==='Nine of Wands'?'Wands09.jpg':card.file;
    return [card.image,'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(file)+'?width=500'];
  };
  // New card styles can supply a different resolver for the same canonical cards.
  const editions=Object.freeze([
    {id:'original',family:'rws',label:'Original (RWS)',sources:originalSources},
    {id:'nocturne',family:'rws',label:'Nocturne',sources:card=>{
      const folder=folderByGroup[card.group],filename=card.file.replace(/\.(?:jpe?g|png|webp)$/i,'.webp');
      return folder?['./assets/decks/nocturne/'+folder+'/'+encodeURIComponent(filename),...originalSources(card)]:originalSources(card);
    }}
  ]);
  const byId=new Map(editions.map(edition=>[edition.id,edition]));
  let current='nocturne';
  try{const saved=localStorage.getItem(storageKey);if(byId.has(saved))current=saved;}catch{}
  const bindings=new WeakMap();
  let selector=null;
  function paint(image,card){
    const candidates=[...new Set(byId.get(current).sources(card))].filter(Boolean);
    let i=0;
    image.hidden=false;
    image.onerror=()=>{
      if(++i<candidates.length){image.src=candidates[i];}
      else{image.hidden=true;image.onerror=null;}
    };
    if(candidates.length)image.src=candidates[0];
  }
  function bind(image,card){
    bindings.set(image,card);
    image.setAttribute('data-deck-art','');
    paint(image,card);
  }
  function refresh(){
    document.querySelectorAll('img[data-deck-art]').forEach(image=>{
      const card=bindings.get(image);if(card)paint(image,card);
    });
  }
  function choose(id){
    if(!byId.has(id))return false;
    current=id;
    try{localStorage.setItem(storageKey,current);}catch{}
    if(selector)selector.value=current;
    document.documentElement.dataset.deckAesthetic=current;
    refresh();
    return true;
  }
  function setup(select){
    if(!select)return;
    selector=select;
    select.replaceChildren();
    for(const edition of editions){
      const option=document.createElement('option');
      option.value=edition.id;option.textContent=edition.label;select.append(option);
    }
    select.value=current;
    select.disabled=false;
    select.addEventListener('change',()=>choose(select.value));
    document.documentElement.dataset.deckAesthetic=current;
  }
  window.TarotDeckArt=Object.freeze({setup,bind,choose,get selected(){return current;}});
})();

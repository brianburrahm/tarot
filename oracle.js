// Public Worker base URL only. Never place a provider secret here.
const ORACLE_ENDPOINT = "https://tarot.brian-burrahm.workers.dev";
(() => {
  const el=id=>document.getElementById(id);
  let invite=sessionStorage.getItem("tarot-invite")||"";
  const fragment=new URLSearchParams(location.hash.slice(1));
  if(fragment.has("invite")){invite=fragment.get("invite");sessionStorage.setItem("tarot-invite",invite);historyReplace();}
  function historyReplace(){window.history.replaceState(null,"",location.pathname+location.search);}
  let recordingWarning=false,context=null,history=[],controller=null,epoch=0,pending=null;
  const status=msg=>el("readerStatus").textContent=msg;
  const lock=busy=>{if(busy&&activeDictation?.id==="readerInput")stopDictation(true);const mic=el("readerInputMic");if(mic)mic.disabled=busy||Boolean(pending);el("readerSend").disabled=busy||Boolean(pending)||activeDictation?.id==="readerInput";el("readerInput").disabled=busy;el("readerRetry").disabled=busy;syncRitual();updateNext()};

  // One audio player for the whole reading; replay reuses audio already generated.
  const player=new Audio();player.preload="none";
  let voiceEnabled=true;try{voiceEnabled=localStorage.getItem("tarot-voice")!=="off";}catch{}
  let voiceRequest=null,activeVoice=null,voiceEpoch=0;
  const voiceCache=new Map();
  const voiceBar=document.createElement("div");voiceBar.className="parlor-voice-controls";voiceBar.style.cssText="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:12px 0 16px";
  const voiceToggle=document.createElement("button");voiceToggle.type="button";voiceToggle.className="secondary";
  const voiceStatus=document.createElement("span");voiceStatus.style.cssText="font-size:12px;color:#c8b6c9;flex:1";voiceStatus.setAttribute("role","status");
  const voiceNote=document.createElement("small");voiceNote.style.cssText="display:block;flex-basis:100%;color:#b9acbd;font-size:11px";voiceNote.textContent="Voice playback sends the oracle's reply to ElevenLabs.";
  voiceBar.append(voiceToggle,voiceStatus,voiceNote);el("readerSpread").after(voiceBar);
  function toggleLabel(){voiceToggle.textContent=voiceEnabled?"♫ Voice on":"♫ Voice off";voiceToggle.setAttribute("aria-pressed",String(voiceEnabled));}
  function stopVoice(clearStatus=true){
    voiceEpoch++;voiceRequest?.abort();voiceRequest=null;player.pause();player.removeAttribute("src");player.load();
    if(activeVoice){activeVoice.textContent="▶ Listen";activeVoice.setAttribute("aria-label","Play oracle reply");activeVoice=null;}
    if(clearStatus)voiceStatus.textContent="";
  }
  function resetVoice(){stopVoice();for(const url of voiceCache.values())URL.revokeObjectURL(url);voiceCache.clear();}
  voiceToggle.onclick=()=>{voiceEnabled=!voiceEnabled;try{localStorage.setItem("tarot-voice",voiceEnabled?"on":"off")}catch{};toggleLabel();if(!voiceEnabled)stopVoice();voiceStatus.textContent=voiceEnabled?"Voice enabled for new replies.":"Autoplay off. Listen to any reply manually.";};toggleLabel();
  player.addEventListener("ended",()=>{if(!activeVoice)return;activeVoice.textContent="↻ Replay";activeVoice.setAttribute("aria-label","Replay oracle reply");activeVoice=null;voiceStatus.textContent="";});
  async function speak(text,grant,button,manual=false){
    if(!manual&&!voiceEnabled)return;
    if(activeDictation?.id==="readerInput"){if(!manual)return;stopDictation(true);}
    if(activeVoice===button){stopVoice();return;}
    stopVoice();const serial=voiceEpoch;activeVoice=button;button.textContent="■ Stop";button.setAttribute("aria-label","Stop oracle audio");
    const key=grant.signature;let url=voiceCache.get(key);
    try{
      if(!url){
        voiceStatus.textContent="Summoning Madame's voice…";const req=new AbortController();voiceRequest=req;
        const timer=setTimeout(()=>req.abort(),35000);
        try{
          const res=await fetch(ORACLE_ENDPOINT+"/api/speech",{method:"POST",headers:{"Content-Type":"application/json","X-Oracle-Invite":invite},body:JSON.stringify({text,expires:grant.expires,signature:grant.signature}),signal:req.signal});
          if(!res.ok){let msg="Voice unavailable (HTTP "+res.status+").";try{msg=(await res.json()).error||msg;}catch{}throw Error(msg);}
          const blob=await res.blob();if(serial!==voiceEpoch)return;
          if(!blob.size)throw Error("Empty audio reply.");
          url=URL.createObjectURL(blob);voiceCache.set(key,url);
          while(voiceCache.size>24){const oldest=voiceCache.keys().next().value;URL.revokeObjectURL(voiceCache.get(oldest));voiceCache.delete(oldest);}
        }finally{clearTimeout(timer);if(voiceRequest===req)voiceRequest=null;}
      }
      if(serial!==voiceEpoch)return;
      player.src=url;voiceStatus.textContent="Madame Sosostris is speaking…";
      await player.play();
    }catch(err){
      if(serial!==voiceEpoch)return;
      const blocked=err.name==="NotAllowedError";stopVoice(false);
      button.textContent=blocked?"▶ Play audio":"▶ Listen";
      voiceStatus.textContent=blocked?"Your browser blocked autoplay. Tap Play audio.":err.name==="AbortError"?"Voice request timed out. Tap Listen to retry.":(err.message||"Voice unavailable.");
    }
  }
  function attachVoice(out,text,grant){
    if(!grant){if(voiceEnabled)voiceStatus.textContent="Voice unavailable. Check the Worker deployment and ElevenLabs settings.";return;}
    const button=document.createElement("button");button.type="button";button.className="secondary";button.style.cssText="font-size:12px;margin-top:9px;padding:6px 10px;min-height:36px";button.textContent="▶ Listen";button.setAttribute("aria-label","Play oracle reply");
    button.onclick=()=>speak(text,grant,button,true);out.box.append(button);
    if(voiceEnabled)void speak(text,grant,button);
  }

  let activeChapter=null;
  // Render only a small, safe subset of Markdown using DOM text nodes.
  function inlineText(node,text){
    const pattern=/\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|_([^_\n]+)_/g;
    let cursor=0;for(const m of text.matchAll(pattern)){node.append(document.createTextNode(text.slice(cursor,m.index)));const part=document.createElement(m[1]?"b":"em");part.textContent=m[1]||m[2]||m[3];node.append(part);cursor=m.index+m[0].length;}node.append(document.createTextNode(text.slice(cursor)));
  }
  function format(body,text){
    const fragment=document.createDocumentFragment();
    for(const block of text.trim().split(/\n\s*\n/)){
      if(!block)continue;
      if(/^\s*[-*_]{3,}\s*$/.test(block)){fragment.append(document.createElement("hr"));continue;}
      const lines=block.split("\n");
      if(lines.every(line=>/^\s*[-*]\s+/.test(line))){const list=document.createElement("ul");for(const line of lines){const li=document.createElement("li");inlineText(li,line.replace(/^\s*[-*]\s+/,""));list.append(li);}fragment.append(list);continue;}
      const p=document.createElement("p");inlineText(p,block.replace(/^#{1,6}\s+/,""));fragment.append(p);
    }body.replaceChildren(fragment);
  }
  function message(role,text){
    const box=document.createElement("article");box.className="reader-message "+role;
    const name=document.createElement("div");name.className="reader-speaker";name.textContent=role==="user"?"You":"Madame Sosostris";
    const body=document.createElement("div");body.className="reader-text";if(role==="user")body.textContent=text;else format(body,text);box.append(name,body);(activeChapter||el("readerMessages")).prepend(box);return {box,body};
  }
  function chapter(cards){
    for(const previous of el("readerMessages").querySelectorAll(".reader-chapter")){previous.open=false;previous.classList.remove("current");}
    const i=cards.length-1,group=document.createElement("details");group.className="reader-chapter current";group.dataset.position=String(i+1);group.open=true;
    const heading=document.createElement("summary");heading.className="reader-position";
    const art=document.createElement("img");art.className="reader-card-thumb";art.alt="";art.loading="lazy";if(window.TarotDeckArt){window.TarotDeckArt.bind(art,deck[placed[i]])}else{art.src=deck[placed[i]].image;art.addEventListener("error",()=>art.hidden=true,{once:true});}
    const labels=document.createElement("span");labels.className="reader-position-labels";
    const title=document.createElement("span");title.className="reader-position-number";title.textContent="Card "+(i+1)+" of 10 · "+positions[i][0];
    const card=document.createElement("span");card.className="reader-card-title";card.textContent=cards[i].id;
    const meaning=document.createElement("span");meaning.className="reader-position-meaning";meaning.textContent=positions[i][1];
    labels.append(title,card,meaning);heading.append(art,labels);activeChapter=document.createElement("div");activeChapter.className="reader-chapter-messages";group.append(heading,activeChapter);el("readerMessages").prepend(group);
    const badge=el("readerProgress");if(badge)badge.textContent=(i+1)+" / 10 cards revealed";
  }
  function reset(){if(activeDictation?.id==="readerInput")stopDictation(true);if(el("readerInputDictStatus"))dictStatus("readerInput","");resetVoice();epoch++;controller?.abort();controller=null;context=null;history=[];pending=null;activeChapter=null;el("readerMessages").replaceChildren();if(el("readerProgress"))el("readerProgress").textContent="";el("readerForm").hidden=true;el("readerRetry").hidden=true;el("readerInput").value="";status("");lock(false);next.hidden=true;}
  async function stream(path,payload,onText,signal){
    let voiceGrant=null;
    if(!/^https:\/\/[^/]+/.test(ORACLE_ENDPOINT))throw Error("not-configured");
    if(!invite){invite=(window.prompt("Enter your private tarot invitation code")||"").trim();if(!invite)throw Error("invite-required");sessionStorage.setItem("tarot-invite",invite);}
    const r=await fetch(ORACLE_ENDPOINT.replace(/\/+$/,"")+path,{method:"POST",headers:{"Content-Type":"application/json","X-Oracle-Invite":invite},body:JSON.stringify(payload),signal});
    if(r.status===401){invite="";sessionStorage.removeItem("tarot-invite");throw Error("invite-required");}
    if(r.status===429)throw Error("rate-limit");
    if(!r.ok||!r.body)throw Error("request-failed");
    const reader=r.body.getReader(),decoder=new TextDecoder();let buffer="",done=false;
    try{
      while(true){const chunk=await reader.read();buffer+=decoder.decode(chunk.value||new Uint8Array(),{stream:!chunk.done});
        let i;while((i=buffer.indexOf("\n\n"))>=0){const frame=buffer.slice(0,i);buffer=buffer.slice(i+2);const raw=frame.split("\n").find(l=>l.startsWith("data: "));if(!raw)continue;const e=JSON.parse(raw.slice(6));if(e.type==="error")throw Error("stream-failed");if(e.type==="text")onText(e.text);if(e.type==="recording_warning")recordingWarning=true;if(e.type==="voice_grant")voiceGrant={expires:e.expires,signature:e.signature};if(e.type==="done")done=true;}
        if(chunk.done)break;
      }
      if(!done)throw Error("incomplete");return voiceGrant;
    }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  }
  async function run(kind){
    if(controller||!context)return;
    if(activeDictation?.id==="readerInput")stopDictation(true);if(el("readerInputDictStatus"))dictStatus("readerInput","");stopVoice();recordingWarning=false;const current=epoch, c=new AbortController();controller=c;lock(true);el("readerRetry").hidden=true;status("Madame Sosostris is considering your cards…");
    const out=message("assistant","");let full="";out.body.textContent="The cards are speaking…";
    const payload=kind==="read"?{...context,mode:"reveal"}:{...context,mode:kind==="reveal"?"reveal":"reply",messages:history};
    try{
      const voiceGrant=await stream(kind==="read"?"/api/read":"/api/chat",payload,t=>{if(current!==epoch)return;full+=t;format(out.body,full);},c.signal);
      if(current!==epoch)return;if(!full.trim())throw Error("empty");
      history.push({role:"assistant",content:full});pending=null;status(recordingWarning?"Private transcript was not saved.":"");el("readerForm").hidden=false;
      attachVoice(out,full,voiceGrant);
      trackPlay(kind==="read"?"tarot_oracle_complete":"tarot_oracle_reply");
    }catch(e){if(current!==epoch)return;out.box.remove();status(e.message==="rate-limit"?"Give the reader a moment, then try again.":e.message==="invite-required"?"A valid private invitation is required. Retry to enter your code.":e.message==="not-configured"?"Madame Sosostris is not connected just yet. Your cards are still here.":"The line to the other side has gone quiet. Your cards haven't moved. Try again?");el("readerRetry").hidden=false;}
    finally{if(current===epoch){controller=null;lock(false)}}
  }
  function start(){if(!placed.length||controller||pending||context?.cards.length===placed.length)return;const cards=placed.map((n,i)=>({id:deck[n].name,position:i+1}));if(!context){context={reading_id:crypto.randomUUID(),question:el("question").value.trim(),about_user:el("aboutUser").value.trim(),cards};pending="read";}else{context.cards=cards;history.push({role:"user",content:"[Next card revealed: "+cards.at(-1).id+".]"});pending="reveal";}chapter(cards);el("questionWrap").hidden=true;el("questionToggle").setAttribute("aria-expanded","false");el("finish").hidden=false;el("finish").scrollIntoView({behavior:"smooth",block:"start"});run(pending);}
  el("readerRetry").onclick=()=>{if(pending)run(pending)};
  el("readerForm").addEventListener("submit",e=>{e.preventDefault();if(activeDictation?.id==="readerInput"){stopDictation();return;}const input=el("readerInput");const value=input.value.trim();if(!value||controller||pending)return;
    if(history.length>=43 && placed.length<10 || history.length>=63){status("This reading has reached its conversation limit. Start a new reading whenever you're ready.");return;}
    history.push({role:"user",content:value});message("user",value);input.value="";pending="chat";run("chat");});
  const next=document.createElement("button");next.type="button";next.className="secondary";next.textContent="Reveal next card ✧";el("readerForm").after(next);next.id="readerNext";next.onclick=()=>{if(!controller&&!pending&&placed.length<10){el("board").scrollIntoView({behavior:"smooth",block:"center"});el("deckControl").click();}};const updateNext=()=>{next.hidden=!placed.length||placed.length>=10;next.disabled=Boolean(controller||pending);}; 
  window.tarotReader={start,reset,stopVoice,blocked:()=>Boolean(controller||pending)};updateNext();if(placed.length)start();
})();

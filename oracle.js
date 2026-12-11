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
  const lock=busy=>{el("readerSend").disabled=busy;el("readerInput").disabled=busy;el("readerRetry").disabled=busy;syncRitual();updateNext()};
  function message(role,text){
    const box=document.createElement("div");box.className="reader-message "+role;
    const name=document.createElement("strong");name.textContent=role==="user"?"You":"Madame Sosostris";
    const body=document.createElement("div");body.textContent=text;box.append(name,body);el("readerMessages").append(box);return {box,body};
  }
  function reset(){epoch++;controller?.abort();controller=null;context=null;history=[];pending=null;el("readerMessages").replaceChildren();el("readerForm").hidden=true;el("readerRetry").hidden=true;el("readerInput").value="";status("");lock(false);next.hidden=true;}
  async function stream(path,payload,onText,signal){
    if(!/^https:\/\/[^/]+/.test(ORACLE_ENDPOINT))throw Error("not-configured");
    if(!invite){invite=(window.prompt("Enter your private tarot invitation code")||"").trim();if(!invite)throw Error("invite-required");sessionStorage.setItem("tarot-invite",invite);}
    const r=await fetch(ORACLE_ENDPOINT.replace(/\/+$/,"")+path,{method:"POST",headers:{"Content-Type":"application/json","X-Oracle-Invite":invite},body:JSON.stringify(payload),signal});
    if(r.status===401){invite="";sessionStorage.removeItem("tarot-invite");throw Error("invite-required");}
    if(r.status===429)throw Error("rate-limit");
    if(!r.ok||!r.body)throw Error("request-failed");
    const reader=r.body.getReader(),decoder=new TextDecoder();let buffer="",done=false;
    try{
      while(true){const chunk=await reader.read();buffer+=decoder.decode(chunk.value||new Uint8Array(),{stream:!chunk.done});
        let i;while((i=buffer.indexOf("\n\n"))>=0){const frame=buffer.slice(0,i);buffer=buffer.slice(i+2);const raw=frame.split("\n").find(l=>l.startsWith("data: "));if(!raw)continue;const e=JSON.parse(raw.slice(6));if(e.type==="error")throw Error("stream-failed");if(e.type==="text")onText(e.text);if(e.type==="recording_warning")recordingWarning=true;if(e.type==="done")done=true;}
        if(chunk.done)break;
      }
      if(!done)throw Error("incomplete");
    }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  }
  async function run(kind){
    if(controller||!context)return;
    recordingWarning=false;const current=epoch, c=new AbortController();controller=c;lock(true);el("readerRetry").hidden=true;status("Madame Sosostris is considering your cards…");
    const out=message("assistant","");let full="";
    const payload=kind==="read"?{...context,mode:"reveal"}:{...context,mode:kind==="reveal"?"reveal":"reply",messages:history};
    try{
      await stream(kind==="read"?"/api/read":"/api/chat",payload,t=>{if(current!==epoch)return;full+=t;out.body.textContent=full;},c.signal);
      if(current!==epoch)return;if(!full.trim())throw Error("empty");
      history.push({role:"assistant",content:full});pending=null;status(recordingWarning?"Private transcript was not saved.":"");el("readerForm").hidden=false;
      trackPlay(kind==="read"?"tarot_oracle_complete":"tarot_oracle_reply");
    }catch(e){if(current!==epoch)return;out.box.remove();status(e.message==="rate-limit"?"Give the reader a moment, then try again.":e.message==="invite-required"?"A valid private invitation is required. Retry to enter your code.":e.message==="not-configured"?"Madame Sosostris is not connected just yet. Your cards are still here.":"The line to the other side has gone quiet. Your cards haven't moved. Try again?");el("readerRetry").hidden=false;}
    finally{if(current===epoch){controller=null;lock(false)}}
  }
  function start(){if(!placed.length||controller||pending||context?.cards.length===placed.length)return;const cards=placed.map((n,i)=>({id:deck[n].name,position:i+1}));if(!context){context={reading_id:crypto.randomUUID(),question:el("question").value.trim(),about_user:el("aboutUser").value.trim(),cards};pending="read";}else{context.cards=cards;history.push({role:"user",content:"[Next card revealed: "+cards.at(-1).id+".]"});pending="reveal";}const i=cards.length-1;const heading=document.createElement("div");heading.className="reader-position";heading.style.cssText="border-top:1px solid #8d6b63;padding:14px 0 8px;margin-top:16px";const title=document.createElement("strong");title.style.cssText="display:block;color:#e9cba0;font-size:16px";title.textContent="Card "+(i+1)+" of 10 · "+positions[i][0];const meaning=document.createElement("div");meaning.style.cssText="font-size:13px;color:#b9acbd;margin:4px 0";meaning.textContent=positions[i][1];const card=document.createElement("div");card.style.cssText="font:22px Georgia,serif;margin-top:8px";card.textContent=cards[i].id;heading.append(title,meaning,card);el("readerMessages").append(heading);el("questionWrap").hidden=true;el("questionToggle").setAttribute("aria-expanded","false");el("finish").hidden=false;el("finish").scrollIntoView({behavior:"smooth",block:"start"});run(pending);}
  el("readerRetry").onclick=()=>{if(pending)run(pending)};
  el("readerForm").addEventListener("submit",e=>{e.preventDefault();const input=el("readerInput");const value=input.value.trim();if(!value||controller||pending)return;
    if(history.length>=43 && placed.length<10 || history.length>=63){status("This reading has reached its conversation limit. Start a new reading whenever you're ready.");return;}
    history.push({role:"user",content:value});message("user",value);input.value="";pending="chat";run("chat");});
  const next=document.createElement("button");next.type="button";next.className="secondary";next.textContent="Reveal next card";el("readerForm").after(next);next.onclick=()=>{if(!controller&&!pending&&placed.length<10){el("board").scrollIntoView({behavior:"smooth",block:"center"});el("deckControl").click();}};const updateNext=()=>{next.hidden=!placed.length||placed.length>=10;next.disabled=Boolean(controller||pending);}; 
  window.tarotReader={start,reset,blocked:()=>Boolean(controller||pending)};updateNext();if(placed.length)start();
})();
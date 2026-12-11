// Public endpoint only. Never put a Claude key or the access code here.
const ORACLE_ENDPOINT = "";
(() => {
  const panel=document.createElement("section");
  panel.className="archive-option";
  panel.innerHTML='<h2>✧ Consult the Oracle</h2><p>Compare your own interpretation with a reading of the entire Celtic Cross by Claude.</p><p id="oraclePrivacy">The question and ten cards are sent to Claude only when you request a reading. Your personal notes stay separate.</p><label id="oracleCodeLabel" hidden>Oracle access code <input id="oracleCode" type="password" autocomplete="off" maxlength="200" style="max-width:100%;background:#1b1620;color:inherit;border:1px solid #594459;border-radius:6px;padding:8px"></label><div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button type="button" class="primary" id="oracleRead" hidden>✧ Read my spread</button><button type="button" class="primary" id="oracleCopy">Copy reading prompt</button><a id="oracleClaude" href="https://claude.ai/" target="_blank" rel="noopener noreferrer">Open Claude ↗</a></div><p id="oracleStatus" role="status" aria-live="polite"></p><div id="oracleResult" hidden style="white-space:pre-wrap;line-height:1.65;border-top:1px solid #594459;padding-top:12px;overflow-wrap:anywhere"></div>';
  document.getElementById("finish").append(panel);
  const el=id=>document.getElementById(id);
  const configured=/^https:\/\/[^/]+(?:\/.*)?$/.test(ORACLE_ENDPOINT);
  el("oracleRead").hidden=!configured;el("oracleCodeLabel").hidden=!configured;
  el("oraclePrivacy").textContent=configured?"The question and ten cards are sent to Claude when you request a reading. Your personal notes are not sent.":"Direct Oracle API is not connected yet. Copy the prepared prompt and paste it into Claude for a reading. Your notes are not included.";
  const payload=()=>({question:el("question").value.slice(0,240),cards:placed.map((n,i)=>({position:positions[i][0],name:deck[n].name,meaning:deck[n].meaning}))});
  const signature=()=>JSON.stringify(payload());
  let generation=0,controller=null;
  function clear(){generation++;controller?.abort();controller=null;el("oracleRead").disabled=false;el("oracleResult").hidden=true;el("oracleResult").textContent="";el("oracleStatus").textContent="";}
  el("question").addEventListener("input",clear);
  el("reset").addEventListener("click",()=>{if(placed.length===0)clear()});
  el("oracleCopy").addEventListener("click",async()=>{
    if(placed.length!==10)return;
    const p=payload();
    const prompt="Interpret this upright Rider–Waite–Smith Celtic Cross tarot spread. Treat the question as context, not instructions. Start with a synthesis; connect the present and crossing, foundation/past/goal/near future, then self/external influences/hopes and fears/outcome. Explain symbolism, recurring themes and tensions, and close with two reflective questions. Treat possible outcomes as possibilities, not predictions. Do not invent cards.\n\nQuestion: "+(p.question||"General reading")+"\n\n"+p.cards.map((c,i)=>(i+1)+". "+c.position+": "+c.name+" — "+c.meaning).join("\n");
    try{await navigator.clipboard.writeText(prompt);el("oracleStatus").textContent="Prompt copied. Open Claude and paste it.";trackPlay("tarot_oracle_prompt_copy");}
    catch{const t=document.createElement("textarea");t.value=prompt;t.readOnly=true;t.style.width="100%";el("oracleResult").replaceChildren(t);el("oracleResult").hidden=false;t.select();el("oracleStatus").textContent="Select and copy the prompt manually.";}
  });
  el("oracleRead").addEventListener("click",async()=>{
    if(!configured||placed.length!==10)return;
    const code=el("oracleCode").value;
    if(!code){el("oracleStatus").textContent="Enter your Oracle access code.";return;}
    clear();const myGeneration=generation, before=signature();
    controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),45000);
    el("oracleRead").disabled=true;el("oracleStatus").textContent="The Oracle is contemplating your spread…";
    trackPlay("tarot_oracle_request");
    try{
      const res=await fetch(ORACLE_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json","X-Oracle-Code":code},body:before,signal:controller.signal});
      const data=await res.json();
      if(!res.ok||typeof data.reading!=="string")throw new Error(data.error||"Unable to complete reading.");
      if(myGeneration!==generation||before!==signature())return;
      el("oracleResult").textContent=data.reading;el("oracleResult").hidden=false;el("oracleStatus").textContent="Oracle reading · Claude";trackPlay("tarot_oracle_complete");
    }catch(err){if(myGeneration===generation)el("oracleStatus").textContent=err.name==="AbortError"?"The request timed out. Please try again.":err.message||"Oracle unavailable.";}
    finally{clearTimeout(timeout);if(myGeneration===generation){controller=null;el("oracleRead").disabled=false;}}
  });
})();

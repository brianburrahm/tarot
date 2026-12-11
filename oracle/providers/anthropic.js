// Provider adapter: async iterable yielding text chunks, or throwing on failure.
export async function* stream(system,messages,env,signal){
  const max=Number(env.MAX_OUTPUT_TOKENS||1000);
  if(!Number.isInteger(max)||max<1||max>4000||!env.LLM_API_KEY)throw Error("provider configuration");
  const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"x-api-key":env.LLM_API_KEY,"anthropic-version":"2023-06-01","content-type":"application/json"},body:JSON.stringify({model:env.LLM_MODEL||"claude-sonnet-5-5",max_tokens:max,system,messages,stream:true}),signal});
  if(!res.ok||!res.body)throw Error("provider unavailable");
  const reader=res.body.getReader(),decoder=new TextDecoder();let buffer="",stopped=false;
  try{
    while(true){const part=await reader.read();buffer+=decoder.decode(part.value||new Uint8Array(),{stream:!part.done});let i;
      while((i=buffer.indexOf("\n"))>=0){const line=buffer.slice(0,i).trimEnd();buffer=buffer.slice(i+1);if(!line.startsWith("data:"))continue;const event=JSON.parse(line.slice(5).trim());if(event.type==="error")throw Error("provider stream");if(event.type==="content_block_delta"&&event.delta?.type==="text_delta")yield event.delta.text;if(event.type==="message_stop")stopped=true;}
      if(part.done)break;
    }
    if(!stopped)throw Error("incomplete provider stream");
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
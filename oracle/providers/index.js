import * as anthropic from "./anthropic.js";
const providers={anthropic};
export function stream(system,messages,env,signal){const provider=providers[env.LLM_PROVIDER||"anthropic"];if(!provider)throw Error("unknown provider");return provider.stream(system,messages,env,signal);}

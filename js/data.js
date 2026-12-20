/* Lynx Code — data layer: providers, templates, examples, blog */
window.LYNX = window.LYNX || {};

const CURATED_PROVIDERS = [
  { id:"pollinations", name:"Pollinations — free, no key", baseUrl:"https://text.pollinations.ai/openai", models:["openai","openai-fast"], free:true },
  { id:"opencode-zen", name:"OpenCode Zen — free models (own free key)", baseUrl:"https://opencode.ai/inference/openai/v1", models:["big-pickle","deepseek-v4.1-flash-free","mimo-v2.6-flash-free","nemotron-3.5-lightning-free","nemotron-3.5-super-vl-free","glm-5.3-flash-free","qwen3.6-plus-free","laguna-s-2.1-free","muse-ember-1.1-free","hy4-flash-free","tidepool-alpha-free","iceman-free","flint-v1.1-free","subq-savant-1.4-free"], free:true, requiresOwnKey:true },
  { id:"lynx-local", name:"Lynx Local — open weights in your browser", baseUrl:"", models:["SmolLM2-360M-Instruct (in-browser)","Qwen2.5-0.5B-Instruct (in-browser)"], local:true },
  { id:"nvidia", name:"NVIDIA NIM — free via Lynx", baseUrl:"https://integrate.api.nvidia.com/v1", proxyUrl:"https://lynx-nim-proxy.lynxcodeproxy.workers.dev/v1", models:["mistralai/mistral-large-4-1t-a52b","moonshotai/kimi-k3.1-pro","minimaxai/minimax-m3.1-flash","poolside/laguna-xs-2.1","nvidia/nemotron-3-ultra-550b-a55b","thinkingmachines/inkling-2-small","stepfun-ai/step-5-preview","bigcode/starcoder2-15b"], free:true, sharedKey:"" },
  { id:"openai", name:"OpenAI", baseUrl:"https://api.openai.com/v1", models:["gpt-5-codex","gpt-5","gpt-5-mini","gpt-4o","gpt-4o-mini","o4-mini"] },
  { id:"anthropic", name:"Anthropic", baseUrl:"https://api.anthropic.com/v1", models:["claude-sonnet-4-5","claude-opus-4-1","claude-haiku-4-5","claude-3-7-sonnet"] },
  { id:"google", name:"Google Gemini", baseUrl:"https://generativelanguage.googleapis.com/v1beta/openai/", models:["gemini-2.5-pro","gemini-2.5-flash","gemini-2.0-flash"] },
  { id:"xai", name:"xAI", baseUrl:"https://api.x.ai/v1", models:["grok-4","grok-4-fast","grok-3"] },
  { id:"deepseek", name:"DeepSeek", baseUrl:"https://api.deepseek.com/v1", models:["deepseek-chat","deepseek-reasoner"] },
  { id:"openrouter", name:"OpenRouter", baseUrl:"https://openrouter.ai/api/v1", models:["anthropic/claude-sonnet-4.5","openai/gpt-5-codex","google/gemini-2.5-pro","deepseek/deepseek-chat-v3.1","x-ai/grok-4","meta-llama/llama-4-maverick"] },
  { id:"groq", name:"Groq", baseUrl:"https://api.groq.com/openai/v1", models:["llama-3.3-70b-versatile","qwen-qwq-32b","deepseek-r1-distill-llama-70b","moonshotai/kimi-k2-instruct"] },
  { id:"mistral", name:"Mistral AI", baseUrl:"https://api.mistral.ai/v1", models:["mistral-large-latest","codestral-latest","mistral-medium-latest","devstral-medium-latest"] },
  { id:"together", name:"Together AI", baseUrl:"https://api.together.xyz/v1", models:["moonshotai/Kimi-K2-Instruct","Qwen/Qwen3-Coder-480B-A35B-Instruct","deepseek-ai/DeepSeek-V3","meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8"] },
  { id:"fireworks", name:"Fireworks AI", baseUrl:"https://api.fireworks.ai/inference/v1", models:["accounts/fireworks/models/kimi-k2-instruct","accounts/fireworks/models/qwen3-coder-480b-a35b-instruct","accounts/fireworks/models/deepseek-v3"] },
  { id:"cerebras", name:"Cerebras", baseUrl:"https://api.cerebras.ai/v1", models:["llama-3.3-70b","qwen-3-32b"] },
  { id:"cohere", name:"Cohere", baseUrl:"https://api.cohere.ai/compatibility/v1", models:["command-a-03-2025","command-r7b-12-2024"] },
  { id:"moonshot", name:"Moonshot (Kimi)", baseUrl:"https://api.moonshot.ai/v1", models:["kimi-k2-0711-preview","moonshot-v1-128k"] },
  { id:"qwen", name:"Alibaba Qwen", baseUrl:"https://dashscope-intl.aliyuncs.com/compatible-mode/v1", models:["qwen3-coder-plus","qwen-max","qwen-plus"] },
  { id:"zai", name:"Z.AI (GLM)", baseUrl:"https://api.z.ai/api/paas/v4", models:["glm-4.6","glm-4.5-air"] },
  { id:"minimax", name:"MiniMax", baseUrl:"https://api.minimax.io/v1", models:["MiniMax-M2","MiniMax-M1"] },
  { id:"perplexity", name:"Perplexity", baseUrl:"https://api.perplexity.ai", models:["sonar","sonar-pro","sonar-reasoning-pro"] },
  { id:"huggingface", name:"Hugging Face", baseUrl:"https://router.huggingface.co/v1", models:["moonshotai/Kimi-K2-Instruct","Qwen/Qwen3-Coder-480B-A35B-Instruct","deepseek-ai/DeepSeek-V3.1"] },
  { id:"cloudflare", name:"Cloudflare Workers AI", baseUrl:"https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1", models:["@cf/moonshotai/kimi-k2-instruct","@cf/qwen/qwen3-30b-a3b-fp8"] },
  { id:"azure", name:"Azure OpenAI", baseUrl:"https://{resource}.openai.azure.com/openai/v1", models:["gpt-5","gpt-4o","gpt-4o-mini"] },
  { id:"bedrock", name:"AWS Bedrock", baseUrl:"https://{region}.amazonaws.com", models:["anthropic.claude-sonnet-4-20250514-v1:0","amazon.nova-pro-v1:0"] },
  { id:"ollama", name:"Ollama (local)", baseUrl:"http://localhost:11434/v1", models:["qwen3-coder:30b","llama3.3","deepseek-coder-v2"] },
  { id:"lmstudio", name:"LM Studio (local)", baseUrl:"http://localhost:1234/v1", models:["qwen3-coder","gpt-oss-20b"] },
  { id:"samba", name:"SambaNova", baseUrl:"https://api.sambanova.ai/v1", models:["DeepSeek-V3.1","Qwen3-32B"] },
  { id:"deepinfra", name:"DeepInfra", baseUrl:"https://api.deepinfra.com/v1/openai", models:["moonshotai/Kimi-K2-Instruct","Qwen/Qwen3-Coder-480B-A35B-Instruct"] },
  { id:"baseten", name:"Baseten", baseUrl:"https://model-api.baseten.co/v1", models:["moonshotai/Kimi-K2-Instruct","deepseek-ai/DeepSeek-V3.1-Terminus"] },
  { id:"hyperbolic", name:"Hyperbolic", baseUrl:"https://api.hyperbolic.xyz/v1", models:["deepseek-ai/DeepSeek-V3","meta-llama/Meta-Llama-3.1-70B-Instruct"] },
  { id:"lambda", name:"Lambda", baseUrl:"https://api.lambda.ai/v1", models:["llama3.1-405b-instruct","llama3.3-70b-instruct"] },
  { id:"anyscale", name:"Anyscale Endpoints", baseUrl:"https://api.endpoints.anyscale.com/v1", models:["meta-llama/Meta-Llama-3.1-405B-Instruct"] },
  { id:"digitalocean", name:"DigitalOcean Gradient", baseUrl:"https://inference.do-ai.run/v1", models:["llama3.3-70b-instruct","deepseek-r1-distill-qwen-32b"] },
  { id:"litellm", name:"LiteLLM Proxy", baseUrl:"http://localhost:4000/v1", models:["gpt-5","claude-sonnet-4-5","gemini-2.5-pro"] },
  { id:"vercel", name:"Vercel AI Gateway", baseUrl:"https://ai-gateway.vercel.sh/v1", models:["anthropic/claude-sonnet-5","openai/gpt-5","google/gemini-2.5-pro"] },
  { id:"vertex", name:"Google Vertex AI", baseUrl:"https://aiplatform.googleapis.com/v1", models:["gemini-2.5-pro","gemini-2.5-flash","claude-sonnet-4-5"] },
  { id:"snowflake", name:"Snowflake Cortex", baseUrl:"https://{account}.snowflakecomputing.com/api/v2/cortex/inference:chat-completions", models:["mistral-large2","llama3.1-405b","deepseek-r1"] },
  { id:"databricks", name:"Databricks Mosaic", baseUrl:"https://{workspace}/serving-endpoints/openai/v1/chat/completions", models:["databricks-meta-llama-3-1-405b-instruct","databricks-dbrx-instruct"] },
  { id:"ibm", name:"IBM watsonx.ai", baseUrl:"https://us-south.ml.cloud.ibm.com/ml/v1", models:["ibm/granite-4-h-small","meta-llama/llama-3-3-70b-instruct"] },
  { id:"fal", name:"Fal.ai", baseUrl:"https://fal.run/fal-ai", models:["fal-ai/flux/schnell","fal-ai/fast-llm"] },
  { id:"runpod", name:"RunPod", baseUrl:"https://api.runpod.ai/v2/{id}/run", models:["llama3.1-70b","qwen2.5-coder-32b"] },
  { id:"ai21", name:"AI21 Labs", baseUrl:"https://api.ai21.com/studio/v1", models:["jamba-1.6-large","jamba-1.6-mini"] },
  { id:"alephalpha", name:"Aleph Alpha", baseUrl:"https://api.aleph-alpha.com/v1", models:["pharia-1-llm-7b-control"] },
  { id:"jina", name:"Jina AI", baseUrl:"https://api.jina.ai/v1/chat/completions", models:["jina-llm-3.5b"] },
  { id:"assemblyai", name:"AssemblyAI", baseUrl:"https://api.assemblyai.com/v2/transcript", models:["universal"] },
  { id:"cartesia", name:"Cartesia", baseUrl:"https://api.cartesia.ai/tts", models:["sonic-2"] },
  { id:"gladia", name:"Gladia", baseUrl:"https://api.gladia.io/v2/transcription", models:["solaria-1"] },
  { id:"predibase", name:"Predibase", baseUrl:"https://serving.endpoints.predibase.com/v1", models:["deepseek-r1-distilled-llama-70b"] },
  { id:"sourcegraph", name:"Sourcegraph Cody", baseUrl:"https://sourcegraph.com/.api/cody-chat", models:["cody-gpt-4o"] },
  { id:"augment", name:"Augment Code", baseUrl:"https://api.augmentcode.com/chat", models:["claude-sonnet-4-5"] },
  { id:"vllm", name:"vLLM (self-hosted)", baseUrl:"http://localhost:8000/v1", models:["Qwen/Qwen3-Coder-30B-A3B-Instruct"] },
];

const EXTENDED_NAMES = "302.AI|Abacus AI|Apertis|Avian AI|Berget AI|Blackbox AI|Brev.dev|Chutes AI|Clarifai|CodeAnt|CometAPI|Core42|Cortecs|Crusoe Cloud|DataCrunch|Edgen|Evidenza|Fal.ai|Featherless|FriendliAI|GMI Cloud|Glama|GoKite|GoCode|GPUStack|GroqCloud EU|Helicone|HuggingChat|Hypercharge|Inference.net|Incepta|IntelliRouter|Jina AI|Keysight|Kilo Gateway|Kluster AI|Layer3|Leaseweb|Lynx Relay|Llama API|Mancer|Marken|Meshy|Modal|Morph|Nebius AI Studio|NeuralStudio|Novita AI|Nscale|Nube|OpenPipe|Opus|OrcaRouter|Overclock|Palm|Parasail|Partition|Pathway|Phala|Pinata|Pioneer AI|Pixeltable|Predibase|Prem AI|Proxystack|Puter|PyTorch Serve|QuantumWorks|Redpanda AI|Replicate|Requesty|Routin AI|RunPod|Scaleway|SiliconFlow|SkyPilot|Stackium|Submodel|Syclone|Synthetic|Tensordyne|The Grid|Tier1|TokenRouter|Tortuga|TrueFoundry|Unsloth Studio|Upstage|Vercel AI Gateway|Vercel v0|Vertex AI|Vultr|SGLang Cloud|Wafer|Wasabi AI|Weights & Biases|Worldcoin|Yep|Yandex Cloud|Zion|ZenMux|Zhina|Zillion|Zipstack|Zone|Zyphra|Cohere North|Snowflake Cortex|Databricks Mosaic|IBM watsonx|Nvidia NIM|Oracle OCI GenAI|Alibaba Bailian|Baidu Qianfan|ByteDance Ark|Meituan LongCat|Tencent Hunyuan|Xiaomi MiMo|StepFun|SenseNova|01.AI Yi|Baichuan|SparkDesk|ERNIE|ChatGLM|InternLM|DeepSeek Hosted|Dify|FastGPT|LangGraph Cloud|Trigger.dev|Vapi|Voiceflow|ElevenLabs|Cartesia|Deepgram|AssemblyAI|Gladia|Mistral Codestral|Poolside Laguna|Augment|Sourcegraph Cody|Doubleword|Arcee AI|AI21 Labs|Aleph Alpha|Anyscale SageMaker|Atomic|Axon|BentoML|Brev|Bumper|Carnegie|Chromatic|Cloudflare AI Gateway|Coze|Crucible|Daedalus|Decagon|Distil|Duplex|E2B|Ellipsis|Emergent|Encore|Exploding|Factorial|Fiden|Forma|Foundry|Gargantua|Ghost|Granola|Halo|Harbor|Helios|Heron|Ionstream|Iris|Junction|Kite|Lattice|Loom|Mantis|Meridian|Nimbus|Northbeam|Obsidian|Odin|Orbit|Parcel|Pinnacle|Prism|Pulse|Quanta|Quest|Raptor|Reach|Reverb|Ridge|River|Slate|Solstice|Summit|Tempo|Tessell|Vertex|Vale|Vector|Vela|Vivid|Volt|Warp|Wave|Wisp".split("|");

function slugify(s){ return s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); }

LYNX.providers = CURATED_PROVIDERS.concat(EXTENDED_NAMES.map(n=>({
  id:"x-"+slugify(n), name:n, baseUrl:"", models:[], extended:true
})));

/* ---------- Templates (virtual projects) ---------- */
function landingFiles(name){
  return {
    "index.html": `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} — Ship faster</title><link rel="stylesheet" href="styles.css"></head>
<body>
<header class="nav"><strong>${name}</strong><nav><a href="#features">Features</a><a href="#results">Results</a><a href="#faq">FAQ</a></nav><a class="btn" href="#cta">Get started</a></header>
<main>
<section class="hero"><p class="eyebrow">Now in public beta</p><h1>Build the thing<br>people actually want.</h1><p class="sub">${name} helps small teams ship polished products without the busywork. Start in minutes, grow without rewrites.</p>
<div class="row"><a class="btn big" href="#cta">Start free</a><a class="btn ghost big" href="#features">See how it works</a></div>
<p class="note">Free to start · No account needed</p></section>
<section id="features" class="grid">
<article><h3>Fast by default</h3><p>Opinionated tooling that gets out of your way. Zero-config builds, instant previews.</p></article>
<article><h3>Beautiful out of the box</h3><p>Accessible components, thoughtful defaults, and motion that feels right.</p></article>
<article><h3>Scales with you</h3><p>From weekend project to production traffic — one codebase, no rewrites.</p></article>
</section>
<section id="results" class="results"><h2>Teams ship faster</h2><div class="plans"><div><h3>12,000+</h3><p class="price">builders</p><p>shipping with ${name} every week</p></div><div class="featured"><h3>4.9 / 5</h3><p class="price">rating</p><p>from small teams and indie makers</p></div><div><h3>99.9%</h3><p class="price">uptime</p><p>boring infrastructure, on purpose</p></div></div></section>
<section id="faq" class="faq"><h2>FAQ</h2><details open><summary>How fast can I start?</summary><p>Under five minutes. Import a project or start from this template.</p></details><details><summary>Can I use my own domain?</summary><p>Yes, on every plan.</p></details></section>
<section id="cta" class="cta"><h2>Ready when you are.</h2><form onsubmit="event.preventDefault();this.querySelector('button').textContent='You are on the list ✓'"><input required type="email" placeholder="you@company.com"><button class="btn">Join waitlist</button></form></section>
</main><footer>© 2026 ${name} · Built with Lynx Code</footer>
<script src="app.js"><\/script></body></html>`,
    "styles.css": `:root{--ink:#0a0a0a;--mut:#666;--line:#e7e7e7}
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;color:var(--ink);background:#fff}
.nav{display:flex;align-items:center;gap:28px;padding:18px 32px;border-bottom:1px solid var(--line);position:sticky;top:0;background:#fff}.nav nav{display:flex;gap:20px;margin-left:auto}.nav a{color:var(--ink);text-decoration:none;font-size:14px}
.btn{background:#0a0a0a;color:#fff;padding:9px 16px;border-radius:999px;text-decoration:none;font-size:14px;border:0;cursor:pointer}.btn.ghost{background:#fff;color:#0a0a0a;border:1px solid #111}.btn.big{padding:13px 22px;font-size:15px}
.hero{text-align:center;padding:110px 24px 80px}.eyebrow{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
h1{font-size:clamp(44px,8vw,88px);letter-spacing:-.04em;line-height:.98;margin:22px 0}.sub{max-width:560px;margin:0 auto;color:var(--mut);font-size:18px;line-height:1.6}
.row{display:flex;gap:12px;justify-content:center;margin-top:28px}.note{color:#999;font-size:13px;margin-top:14px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;max-width:1080px;margin:0 auto;padding:40px 24px}.grid article{border:1px solid var(--line);border-radius:20px;padding:28px}.grid h3{margin-top:0}
.results,.faq,.cta{max-width:1080px;margin:0 auto;padding:70px 24px;text-align:center}.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;text-align:left;margin-top:28px}.plans>div{border:1px solid var(--line);border-radius:20px;padding:28px}.plans .featured{background:#0a0a0a;color:#fff}.price{font-size:42px;letter-spacing:-.03em;margin:8px 0}.price span{font-size:15px;opacity:.6}
.faq{text-align:left}.faq details{border-top:1px solid var(--line);padding:18px 0}.cta{background:#0a0a0a;color:#fff;border-radius:28px;max-width:1032px}.cta form{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.cta input{padding:13px 16px;border-radius:999px;border:1px solid #333;background:#111;color:#fff;min-width:280px}.cta .btn{background:#fff;color:#0a0a0a}
footer{text-align:center;color:#999;padding:40px;font-size:13px}`,
    "app.js": `// Smooth scroll + tiny interactions for ${name}\ndocument.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const t=document.querySelector(a.getAttribute('href'));if(t){e.preventDefault();t.scrollIntoView({behavior:'smooth'})}}));\nconsole.log('${name} ready');`,
    "README.md": `# ${name}\n\nA starter site generated in Lynx Code.\n\n## Run\n\nOpen \`index.html\` in a browser, or preview it inside Lynx (Preview tab).\n\n## Edit\n\nAsk the agent: “change the headline to …” or edit files directly.\n`
  };
}

function todoFiles(){
  return {
    "index.html": `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tasks — Lynx Todo</title><link rel="stylesheet" href="styles.css"></head>
<body><main class="app"><header><p class="eyebrow">Lynx Tasks</p><h1>Today</h1><p id="count" class="mut"></p></header>
<form id="add"><input id="text" placeholder="Add a task and press Enter" autocomplete="off"><button>Add</button></form>
<div class="filters"><button data-f="all" class="active">All</button><button data-f="open">Open</button><button data-f="done">Done</button><button id="clear">Clear done</button></div>
<ul id="list"></ul><p class="hint">Stored locally in your browser. Try asking Lynx to add due dates.</p></main><script src="app.js"><\/script></body></html>`,
    "styles.css": `*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;background:#f6f6f6;color:#0a0a0a}.app{max-width:640px;margin:48px auto;background:#fff;border:1px solid #e8e8e8;border-radius:24px;padding:32px}.eyebrow{letter-spacing:.1em;text-transform:uppercase;font-size:11px;color:#888;margin:0}h1{font-size:44px;letter-spacing:-.03em;margin:6px 0}.mut{color:#888}form{display:flex;gap:8px;margin:22px 0}input{flex:1;padding:13px 16px;border:1px solid #ddd;border-radius:999px;font-size:15px}button{background:#0a0a0a;color:#fff;border:0;border-radius:999px;padding:11px 18px;cursor:pointer}.filters{display:flex;gap:8px;flex-wrap:wrap}.filters button{background:#fff;color:#0a0a0a;border:1px solid #ddd}.filters .active{background:#0a0a0a;color:#fff}ul{list-style:none;padding:0;margin:18px 0}li{display:flex;align-items:center;gap:12px;padding:14px 4px;border-top:1px solid #eee}li .t{flex:1}li.done .t{text-decoration:line-through;color:#999}li button{background:#fff;color:#999;border:1px solid #eee;padding:6px 10px}.hint{color:#aaa;font-size:13px}`,
    "app.js": `const KEY='lynx-todo-v1';let tasks=JSON.parse(localStorage.getItem(KEY)||'[]');let filter='all';
const list=document.getElementById('list'),count=document.getElementById('count');
function save(){localStorage.setItem(KEY,JSON.stringify(tasks))}
function render(){const view=tasks.filter(t=>filter==='all'||(filter==='done'?t.done:!t.done));list.innerHTML=view.map(t=>'<li class="'+(t.done?'done':'')+'"><input type="checkbox" '+(t.done?'checked':'')+' data-id="'+t.id+'"><span class="t">'+escapeHtml(t.text)+'</span><button data-del="'+t.id+'">Delete</button></li>').join('')||'<li style="color:#999">No tasks here yet.</li>';count.textContent=tasks.filter(t=>!t.done).length+' open · '+tasks.filter(t=>t.done).length+' done';}
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
document.getElementById('add').addEventListener('submit',e=>{e.preventDefault();const i=document.getElementById('text');if(!i.value.trim())return;tasks.unshift({id:Date.now(),text:i.value.trim(),done:false});i.value='';save();render();});
list.addEventListener('change',e=>{const t=tasks.find(x=>x.id==e.target.dataset.id);if(t){t.done=e.target.checked;save();render();}});
list.addEventListener('click',e=>{if(e.target.dataset.del){tasks=tasks.filter(x=>x.id!=e.target.dataset.del);save();render();}});
document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f;document.querySelectorAll('[data-f]').forEach(x=>x.classList.toggle('active',x==b));render();});
document.getElementById('clear').onclick=()=>{tasks=tasks.filter(t=>!t.done);save();render();};
if(!tasks.length){tasks=[{id:1,text:'Welcome — this is your first task',done:false},{id:2,text:'Ask Lynx to add due dates',done:false}];save();}
render();`,
    "README.md": "# Tasks\n\nA zero-dependency todo app. Open `index.html` or use the Preview tab.\n"
  };
}

function snakeFiles(){
  return {
    "index.html": `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Snake — Lynx Arcade</title><link rel="stylesheet" href="styles.css"></head><body><main><header><h1>Snake</h1><p>Arrow keys / WASD · Space to pause</p></header><div class="score"><span>Score <strong id="score">0</strong></span><span>Best <strong id="best">0</strong></span></div><canvas id="game" width="480" height="480"></canvas><button id="restart">Restart</button></main><script src="app.js"><\/script></body></html>`,
    "styles.css": `body{margin:0;background:#0a0a0a;color:#fff;font-family:Inter,system-ui,sans-serif;display:grid;place-items:center;min-height:100vh}main{text-align:center}h1{font-size:52px;letter-spacing:-.03em;margin:0}.score{display:flex;gap:24px;justify-content:center;margin:16px;color:#aaa}canvas{background:#111;border:1px solid #2a2a2a;border-radius:16px;max-width:92vw;height:auto}button{margin-top:16px;background:#fff;color:#0a0a0a;border:0;padding:11px 20px;border-radius:999px;cursor:pointer;font-weight:600}p{color:#888}`,
    "app.js": `const c=document.getElementById('game'),x=c.getContext('2d'),N=24,S=c.width/N;let snake,dir,next,food,score,best=+localStorage.getItem('snake-best')||0,timer,paused=false;
document.getElementById('best').textContent=best;
function reset(){snake=[{x:12,y:12},{x:11,y:12},{x:10,y:12}];dir={x:1,y:0};next=dir;score=0;document.getElementById('score').textContent=0;place();clearInterval(timer);timer=setInterval(step,110);}
function place(){food={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)};if(snake.some(s=>s.x==food.x&&s.y==food.y))place();}
function step(){if(paused)return;dir=next;const h={x:snake[0].x+dir.x,y:snake[0].y+dir.y};if(h.x<0||h.y<0||h.x>=N||h.y>=N||snake.some(s=>s.x==h.x&&s.y==h.y)){if(score>best){best=score;localStorage.setItem('snake-best',best);document.getElementById('best').textContent=best;}clearInterval(timer);return;}snake.unshift(h);if(h.x==food.x&&h.y==food.y){score+=10;document.getElementById('score').textContent=score;place();}else snake.pop();draw();}
function draw(){x.fillStyle='#111';x.fillRect(0,0,c.width,c.height);x.strokeStyle='#1c1c1c';for(let i=0;i<=N;i++){x.beginPath();x.moveTo(i*S,0);x.lineTo(i*S,c.height);x.stroke();x.beginPath();x.moveTo(0,i*S);x.lineTo(c.width,i*S);x.stroke();}x.fillStyle='#fff';snake.forEach((s,i)=>{x.beginPath();x.roundRect(s.x*S+2,s.y*S+2,S-4,S-4,i==0?7:5);x.fill();});x.fillStyle='#888';x.beginPath();x.roundRect(food.x*S+5,food.y*S+5,S-10,S-10,6);x.fill();}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','w'].includes(k))next={x:0,y:-1};if(['arrowdown','s'].includes(k))next={x:0,y:1};if(['arrowleft','a'].includes(k))next={x:-1,y:0};if(['arrowright','d'].includes(k))next={x:1,y:0};if(k==' ')paused=!paused;if(k.startsWith('arrow'))e.preventDefault();});
document.getElementById('restart').onclick=reset;reset();draw();`,
    "README.md": "# Snake\n\nCanvas snake game. Arrow keys or WASD. Space pauses.\n"
  };
}

function reactFiles(){
  return {
    "package.json": JSON.stringify({name:"lynx-react-app",version:"0.1.0",private:true,type:"module",scripts:{dev:"vite",build:"vite build",preview:"vite preview"},dependencies:{react:"^19.0.0","react-dom":"^19.0.0"},devDependencies:{vite:"^6.0.0","@vitejs/plugin-react":"^4.0.0"}},null,2),
    "index.html": `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>Lynx React App</title></head><body><div id="root"></div><script type="module" src="/src/main.jsx"><\/script></body></html>`,
    "vite.config.js": `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ plugins: [react()] });\n`,
    "src/main.jsx": `import React from 'react';\nimport { createRoot } from 'react-dom/client';\nimport App from './App.jsx';\nimport './styles.css';\n\ncreateRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);\n`,
    "src/App.jsx": `import { useState } from 'react';\n\nexport default function App() {\n  const [count, setCount] = useState(0);\n  return (\n    <main className="app">\n      <p className="eyebrow">Built with Lynx Code</p>\n      <h1>Your React app is ready.</h1>\n      <p>Ask the agent to change copy, add a page, or wire an API.</p>\n      <button onClick={() => setCount(count + 1)}>Clicked {count} times</button>\n    </main>\n  );\n}\n`,
    "src/styles.css": `*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;background:#fff;color:#0a0a0a}.app{min-height:100vh;display:grid;place-content:center;text-align:center;padding:24px}.eyebrow{letter-spacing:.1em;text-transform:uppercase;font-size:11px;color:#888}h1{font-size:clamp(36px,6vw,64px);letter-spacing:-.03em;margin:12px 0}button{background:#0a0a0a;color:#fff;border:0;border-radius:999px;padding:13px 22px;cursor:pointer;font-size:15px;margin-top:16px}`,
    "README.md": "# Lynx React App\n\n```sh\nnpm install\nnpm run dev\n```\n\nPreview note: JSX files are shown as source in Lynx; use the landing/todo templates for an in-browser live preview, or export this project and run Vite locally.\n"
  };
}

function apiFiles(){
  return {
    "package.json": JSON.stringify({name:"lynx-api",version:"0.1.0",private:true,type:"module",scripts:{dev:"node --watch src/server.js",start:"node src/server.js",test:"node --test"},dependencies:{}},null,2),
    "src/store.js": `// In-memory store — swap for a database when you are ready.\nexport const store = {\n  items: [\n    { id: 1, title: 'First item', done: false },\n    { id: 2, title: 'Second item', done: true },\n  ],\n  nextId: 3,\n};\n`,
    "src/server.js": `import { createServer } from 'node:http';\nimport { store } from './store.js';\n\nconst port = process.env.PORT || 3000;\n\nfunction json(res, status, body) {\n  res.writeHead(status, { 'Content-Type': 'application/json' });\n  res.end(JSON.stringify(body));\n}\n\nasync function body(req) {\n  let raw = '';\n  for await (const chunk of req) raw += chunk;\n  return raw ? JSON.parse(raw) : {};\n}\n\nexport const server = createServer(async (req, res) => {\n  const url = new URL(req.url, 'http://localhost');\n  if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { ok: true });\n  if (req.method === 'GET' && url.pathname === '/api/items') return json(res, 200, store.items);\n  if (req.method === 'POST' && url.pathname === '/api/items') {\n    const data = await body(req);\n    const item = { id: store.nextId++, title: String(data.title || 'Untitled'), done: false };\n    store.items.push(item);\n    return json(res, 201, item);\n  }\n  const match = url.pathname.match(/^\\/api\\/items\\/(\\d+)$/);\n  if (req.method === 'PATCH' && match) {\n    const item = store.items.find(i => i.id === Number(match[1]));\n    if (!item) return json(res, 404, { error: 'Not found' });\n    Object.assign(item, await body(req));\n    return json(res, 200, item);\n  }\n  if (req.method === 'DELETE' && match) {\n    store.items = store.items.filter(i => i.id !== Number(match[1]));\n    return json(res, 200, { ok: true });\n  }\n  return json(res, 404, { error: 'Not found' });\n});\n\nif (process.argv[1]?.endsWith('server.js')) {\n  server.listen(port, () => console.log('API listening on http://localhost:' + port));\n}\n`,
    "test/api.test.js": `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { server } from '../src/server.js';\n\ntest('health endpoint', async () => {\n  await new Promise(r => server.listen(0, r));\n  const { port } = server.address();\n  const res = await fetch('http://127.0.0.1:' + port + '/health');\n  assert.equal(res.status, 200);\n  server.close();\n});\n`,
    ".env.example": "PORT=3000\n",
    "README.md": "# Lynx API\n\nZero-dependency Node API.\n\n```sh\nnpm run dev\ncurl localhost:3000/api/items\n```\n"
  };
}

function pythonFiles(){
  return {
    "main.py": `from fastapi import FastAPI, HTTPException\nfrom pydantic import BaseModel\n\napp = FastAPI(title="Lynx API")\n\nclass Item(BaseModel):\n    title: str\n    done: bool = False\n\nitems: list[dict] = [{"id": 1, "title": "First item", "done": False}]\nnext_id = 2\n\n@app.get("/health")\ndef health():\n    return {"ok": True}\n\n@app.get("/api/items")\ndef list_items():\n    return items\n\n@app.post("/api/items", status_code=201)\ndef create_item(item: Item):\n    global next_id\n    created = {"id": next_id, **item.model_dump()}\n    next_id += 1\n    items.append(created)\n    return created\n\n@app.patch("/api/items/{item_id}")\ndef update_item(item_id: int, patch: dict):\n    for item in items:\n        if item["id"] == item_id:\n            item.update(patch)\n            return item\n    raise HTTPException(404, "Not found")\n\n@app.delete("/api/items/{item_id}")\ndef delete_item(item_id: int):\n    items[:] = [i for i in items if i["id"] != item_id]\n    return {"ok": True}\n`,
    "requirements.txt": "fastapi==0.115.0\nuvicorn[standard]==0.30.0\npydantic==2.9.0\n",
    "README.md": "# Lynx Python API\n\n```sh\npip install -r requirements.txt\nuvicorn main:app --reload\n```\n\nDocs at http://localhost:8000/docs\n"
  };
}

function dashboardFiles(){
  return {
    "index.html": `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pulse — Analytics</title><link rel="stylesheet" href="styles.css"></head><body><aside><strong>Pulse</strong><nav><a class="active" href="#">Overview</a><a href="#">Revenue</a><a href="#">Users</a><a href="#">Settings</a></nav></aside><main><header><div><h1>Overview</h1><p class="mut">Last 30 days</p></div><button id="range">Last 30 days</button></header><section class="cards"><article><p>Revenue</p><h2 id="rev">$48,290</h2><span class="up">↑ 12.4%</span></article><article><p>Active users</p><h2 id="users">8,412</h2><span class="up">↑ 8.1%</span></article><article><p>Conversion</p><h2>4.28%</h2><span class="up">↑ 0.6pt</span></article><article><p>Churn</p><h2>1.9%</h2><span class="down">↓ 0.3pt</span></article></section><section class="panel"><h3>Weekly revenue</h3><div id="bars" class="bars"></div></section></main><script src="app.js"><\/script></body></html>`,
    "styles.css": `*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;background:#f7f7f7;color:#0a0a0a;display:flex}aside{width:220px;background:#0a0a0a;color:#fff;min-height:100vh;padding:28px 20px}aside nav{display:grid;gap:6px;margin-top:28px}aside a{color:#aaa;text-decoration:none;padding:10px 12px;border-radius:10px}aside a.active{background:#fff;color:#0a0a0a}main{flex:1;padding:32px;max-width:1080px}header{display:flex;justify-content:space-between;align-items:center}h1{margin:0;font-size:36px;letter-spacing:-.03em}.mut{color:#888}header button{background:#fff;border:1px solid #ddd;border-radius:999px;padding:10px 16px;cursor:pointer}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin:24px 0}.cards article,.panel{background:#fff;border:1px solid #e8e8e8;border-radius:18px;padding:22px}.cards p{color:#888;margin:0}.cards h2{font-size:32px;margin:8px 0;letter-spacing:-.03em}.up{color:#0a0a0a;font-weight:600}.down{color:#888}.bars{display:flex;align-items:end;gap:10px;height:180px;margin-top:18px}.bars i{flex:1;background:#0a0a0a;border-radius:8px 8px 0 0;min-height:12px}@media(max-width:700px){aside{display:none}}`,
    "app.js": `const data=[42,58,51,72,66,84,78,96];document.getElementById('bars').innerHTML=data.map(v=>'<i style="height:'+v+'%"></i>').join('');let flipped=false;document.getElementById('range').onclick=e=>{flipped=!flipped;e.target.textContent=flipped?'Previous 30 days':'Last 30 days';document.getElementById('rev').textContent=flipped?'$43,102':'$48,290';document.getElementById('users').textContent=flipped?'7,806':'8,412';};`,
    "README.md": "# Pulse Dashboard\n\nAnalytics dashboard starter. Ask Lynx to connect a real API.\n"
  };
}

LYNX.templates = {
  blank: { name:"Blank project", desc:"README + index.html", files:()=>({ "README.md":"# New project\n\nStart describing what you want to build, or edit files directly.\n", "index.html":"<!doctype html>\n<html><head><meta charset=\"utf-8\"><title>New project</title></head><body><h1>Hello from Lynx</h1><p>Ask the agent to build something.</p></body></html>\n" }) },
  landing: { name:"Landing page", desc:"HTML · CSS · JS marketing site", files:()=>landingFiles("Northwind") },
  todo: { name:"Todo app", desc:"localStorage tasks app", files:todoFiles },
  snake: { name:"Snake game", desc:"Canvas game, zero deps", files:snakeFiles },
  dashboard: { name:"Analytics dashboard", desc:"Dashboard UI starter", files:dashboardFiles },
  react: { name:"React + Vite", desc:"FE scaffold (export to run)", files:reactFiles },
  api: { name:"Node API", desc:"Zero-dep HTTP API + tests", files:apiFiles },
  python: { name:"Python FastAPI", desc:"FastAPI service", files:pythonFiles },
};

LYNX.examples = [
  { id:"landing", cat:"Frontend", title:"Marketing landing page", desc:"Hero, features, results, FAQ and signup — generated and previewable in-browser.", template:"landing", prompt:"Build a polished landing page for a coffee subscription called 'Northwind Roasters' with hero, features and FAQ. Make it feel premium and minimal." },
  { id:"todo", cat:"Frontend", title:"Todo app with local storage", desc:"Add, complete, filter and clear tasks. State persists in the browser.", template:"todo", prompt:"Build a todo app with local storage, filters for all/open/done, and clear-completed." },
  { id:"snake", cat:"Games", title:"Snake game", desc:"Canvas snake with score, best score, pause and restart.", template:"snake", prompt:"Make a snake game with canvas, score and best score in local storage." },
  { id:"dashboard", cat:"Product", title:"Analytics dashboard", desc:"KPI cards and a weekly revenue chart with a range toggle.", template:"dashboard", prompt:"Build an analytics dashboard with KPI cards and a revenue bar chart." },
  { id:"react", cat:"Frontend", title:"React + Vite scaffold", desc:"Component starter with Vite config — export and run locally.", template:"react", prompt:"Scaffold a React + Vite app with a counter and clean styles, then explain how to run it." },
  { id:"api", cat:"Backend", title:"Node HTTP API", desc:"REST items API with zero dependencies and a node:test suite.", template:"api", prompt:"Create a zero-dependency Node REST API for items with CRUD and tests." },
  { id:"python", cat:"Backend", title:"FastAPI service", desc:"Typed FastAPI CRUD service with Pydantic models.", template:"python", prompt:"Create a FastAPI service with CRUD endpoints for items." },
  { id:"migrate", cat:"Workflow", title:"Migrate a legacy page", desc:"Bring an old HTML page in, then ask Lynx to modernize it in place.", template:"blank", prompt:"I imported a legacy page. Modernize it: semantic HTML, responsive layout, accessible forms, and keep the same content. Show me a diff first in Plan mode." },
];

LYNX.blog = [
  { id:"agent-loop", tag:"Engineering", date:"Dec 2026", title:"The Lynx agent loop, explained", excerpt:"Observe, plan, act, verify — how Lynx turns a prompt into reviewed diffs instead of guesses.", body:`<p>Every coding agent is a loop. Lynx makes the loop visible: it reads your project, proposes a plan, executes tools, checks its own work, and repeats until the task is done or you stop it.</p><h3>Observe</h3><p>The agent grounds itself in your files — listing the tree, reading relevant sources, searching for symbols — before it writes a line.</p><h3>Plan</h3><p>In Plan mode the agent only reads and explains. Nothing changes until you switch to Build and approve.</p><h3>Act</h3><p>Writes go through the permission policy you choose. Every tool call — read, edit, write, shell — appears in the transcript with its diff.</p><h3>Verify</h3><p>Finally the agent runs your build or tests (when available) and reports what passed, what failed, and what it changed.</p><p>That loop is why Lynx works across 220+ providers: the harness stays the same, the model is yours to choose.</p>` },
  { id:"providers", tag:"Product", date:"Nov 2026", title:"Bring your own model: 220+ providers", excerpt:"OpenAI-compatible means any endpoint. Connect a frontier API, a local Ollama, or your own gateway.", body:`<p>Lynx speaks the OpenAI Chat Completions format, so any compatible endpoint works — hosted, self-hosted, or local.</p><h3>Three ways to connect</h3><p><strong>Curated providers.</strong> Pick from the directory, paste a key, done. <strong>Custom endpoint.</strong> Any base URL + model id + optional headers. <strong>Local models.</strong> Ollama, LM Studio, vLLM and LiteLLM work out of the box.</p><p>Keys stay in your browser's local storage. Lynx never sends them anywhere except the endpoint you configured.</p>` },
  { id:"browser", tag:"Use cases", date:"Nov 2026", title:"Vibe coding entirely in the browser", excerpt:"No install, no setup. Import a project, describe the change, export when you're done.", body:`<p>The fastest feedback loop is the one with zero setup. Lynx runs a full workspace in your browser: files, editor, terminal, preview and agent.</p><p>Import a folder or zip, ask for a feature, review the diff, preview the result, export the project. Everything happens locally — the only network calls are to the model provider you connected.</p>` },
];

LYNX.docsNav = [
  { group:"Start here", items:[["getting-started","Getting started"],["quickstart","Quickstart: your first build"],["import-export","Import & export projects"]] },
  { group:"Agent", items:[["agent-loop","The agent loop"],["modes-permissions","Build & Plan modes · Permissions"],["slash-commands","Slash commands & shortcuts"],["web-search","Web search & no-key models"]] },
  { group:"Models", items:[["providers","Providers (220+)"],["custom-endpoint","Custom OpenAI-compatible endpoint"],["local-models","Local models (Ollama, LM Studio)"]] },
  { group:"Configure", items:[["config","lynx.json config"],["mcp","MCP servers"],["troubleshooting","Troubleshooting"],["security","Security & privacy"]] },
];

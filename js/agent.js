/* Lynx Code — agent core loop (OpenCode-style: observe → plan → act → verify)
   Real mode: OpenAI-compatible Chat Completions with tool calling (keyed, free-endpoint, or local server).
   Local mode: open-weight model running in-browser via Transformers.js. */
window.LYNX = window.LYNX || {};

const SYSTEM_PROMPT = `You are Lynx, an autonomous coding agent in the browser.
You work in a virtual project filesystem. Available tools: list_files, read_file, write_file, edit_file, grep_files, run_shell, delete_file, web_search, web_fetch.
Core loop: OBSERVE (list/read/grep before editing) → PLAN (state briefly what you will do) → ACT (make changes with tools) → VERIFY (run a check such as ls or npm run build when relevant) → SUMMARIZE (files changed, how to use it).
Use web_search for current/external facts (latest versions, docs, APIs) and web_fetch to read a specific page; cite sources (title + URL) in your answer when you use them.
Rules: Prefer editing existing files over creating duplicates. Keep code complete and runnable. Never invent file contents you have not read when editing. Be concise.`;

LYNX.TOOLS = [
  { type:"function", function:{ name:"list_files", description:"List files and folders in a directory.", parameters:{ type:"object", properties:{ path:{type:"string",description:"Directory path, empty for root"} }, required:[] } } },
  { type:"function", function:{ name:"read_file", description:"Read a file's contents.", parameters:{ type:"object", properties:{ path:{type:"string"} }, required:["path"] } } },
  { type:"function", function:{ name:"write_file", description:"Create or overwrite a file with complete contents.", parameters:{ type:"object", properties:{ path:{type:"string"}, content:{type:"string"} }, required:["path","content"] } } },
  { type:"function", function:{ name:"edit_file", description:"Replace an exact string in a file with new text.", parameters:{ type:"object", properties:{ path:{type:"string"}, old:{type:"string"}, new:{type:"string"} }, required:["path","old","new"] } } },
  { type:"function", function:{ name:"grep_files", description:"Search file contents for a pattern.", parameters:{ type:"object", properties:{ pattern:{type:"string"}, path:{type:"string"} }, required:["pattern"] } } },
  { type:"function", function:{ name:"run_shell", description:"Run a shell command in the project (ls, cat, npm run build, git status, grep…).", parameters:{ type:"object", properties:{ command:{type:"string"} }, required:["command"] } } },
  { type:"function", function:{ name:"delete_file", description:"Delete a file or folder.", parameters:{ type:"object", properties:{ path:{type:"string"} }, required:["path"] } } },
  { type:"function", function:{ name:"web_search", description:"Search the web for current/external information (docs, releases, news, APIs). Returns titles, URLs and snippets with sources.", parameters:{ type:"object", properties:{ query:{type:"string"} }, required:["query"] } } },
  { type:"function", function:{ name:"web_fetch", description:"Fetch and extract readable text from a URL.", parameters:{ type:"object", properties:{ url:{type:"string"} }, required:["url"] } } },
];

const READ_ONLY = new Set(["list_files","read_file","grep_files","web_search","web_fetch"]);
LYNX.isReadOnlyTool = (n)=>READ_ONLY.has(n);

LYNX.executeTool = function(vfs, shell, name, args, settings){
  args = args || {};
  try{
    switch(name){
      case "list_files": {
        const items = vfs.list(args.path||"");
        return items.length ? items.map(i=>i.dir?i.name+"/":i.name).join("\n") : "(empty directory)";
      }
      case "read_file": {
        const c = vfs.read(args.path);
        if(c==null) return "Error: file not found: "+args.path+"\nFiles: "+vfs.allFiles().slice(0,30).join(", ");
        return c.slice(0, 24000);
      }
      case "write_file": vfs.write(args.path, args.content ?? ""); return "Wrote "+LYNX.normPath(args.path)+" ("+String(args.content||"").length+" chars)";
      case "edit_file": {
        const c = vfs.read(args.path);
        if(c==null) return "Error: file not found: "+args.path;
        if(!c.includes(args.old)) return "Error: old text not found in "+args.path+" (be exact, include whitespace).";
        vfs.write(args.path, c.replace(args.old, args.new)); return "Edited "+LYNX.normPath(args.path);
      }
      case "grep_files": {
        const hits = vfs.grep(args.pattern||"", args.path||"");
        return hits.length ? hits.slice(0,60).map(h=>h.path+":"+h.line+": "+h.text).join("\n") : "(no matches)";
      }
      case "run_shell": {
        const r = shell.exec(args.command||""); return (r.out||[]).join("\n") || "(no output)";
      }
      case "delete_file": return vfs.remove(args.path) ? "Deleted "+args.path : "Error: not found: "+args.path;
      case "web_search": return LYNX.webSearch(args.query||"", settings||{}).then(r=>r.text).catch(e=>"Error: web search failed: "+e.message);
      case "web_fetch": return LYNX.webFetch(args.url||"").then(r=>r.text).catch(e=>"Error: web fetch failed: "+e.message);
      default: return "Error: unknown tool "+name;
    }
  }catch(e){ return "Error: "+e.message; }
};

/* ---------- Web search & fetch (keyless by default; optional Tavily/Brave key) ---------- */
LYNX.webSearch = async function(query, settings){
  settings = settings || {};
  const sources = [], blocks = [];
  const push = (title, url, snippet) => {
    if (!title && !snippet) return;
    url = url || "";
    if (url && sources.some(s => s.url === url)) return;
    sources.push({ title: title || url, url });
    blocks.push("### " + (title || url) + "\n" + url + "\n" + String(snippet || "").slice(0, 420));
  };
  const timeoutFetch = async (url, opts) => {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 12000);
    try { return await fetch(url, Object.assign({}, opts, { signal: ctl.signal })); }
    finally { clearTimeout(to); }
  };
  // Optional keyed providers first (best-quality results)
  if (settings.webSearchKey) {
    try {
      if (settings.webProvider === "brave") {
        const r = await timeoutFetch("https://api.search.brave.com/res/v1/web/search?q=" + encodeURIComponent(query) + "&count=6", { headers: { "X-Subscription-Token": settings.webSearchKey, "Accept": "application/json" } });
        const j = await r.json();
        ((j.web && j.web.results) || []).forEach(it => push(it.title, it.url, it.description));
      } else {
        const r = await timeoutFetch("https://api.tavily.com/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ api_key: settings.webSearchKey, query, max_results: 6, include_answer: true }) });
        const j = await r.json();
        if (j.answer) push("Summary", "", j.answer);
        (j.results || []).forEach(it => push(it.title, it.url, it.content));
      }
      if (blocks.length) return { text: blocks.join("\n\n").slice(0, 7000), sources };
    } catch (e) { /* fall through to keyless sources */ }
  }
  const enc = encodeURIComponent(query);
  // DuckDuckGo Instant Answer (CORS-enabled, keyless)
  try {
    const j = await (await timeoutFetch("https://api.duckduckgo.com/?q=" + enc + "&format=json&no_html=1&skip_disambig=1")).json();
    if (j.AbstractText) push(j.Heading || query, j.AbstractURL || "", j.AbstractText);
    ((j.RelatedTopics || []).slice(0, 4)).forEach(t => { if (t && t.Text) push(t.Text.split(" - ")[0].slice(0, 90), t.FirstURL || "", t.Text); });
  } catch (e) {}
  // Wikipedia (CORS-enabled via origin=*) — titles + intro extracts
  try {
    const o = await (await timeoutFetch("https://en.wikipedia.org/w/api.php?action=opensearch&search=" + enc + "&limit=5&namespace=0&format=json&origin=*")).json();
    const titles = o[1] || [], descs = o[2] || [], urls = o[3] || [];
    const exts = {};
    if (titles.length) {
      const ej = await (await timeoutFetch("https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=650&titles=" + encodeURIComponent(titles.slice(0, 2).join("|")) + "&format=json&origin=*")).json();
      const pages = (ej && ej.query && ej.query.pages) || {};
      Object.values(pages).forEach(p => { if (p && p.title) exts[p.title] = p.extract || ""; });
    }
    titles.forEach((t, i) => push(t, urls[i], exts[t] || descs[i] || ""));
  } catch (e) {}
  // GitHub repositories for code-flavoured queries (CORS-open API)
  if (/\b(github|repo|repository|npm|library|framework|sdk|api|react|node|python|rust|golang|llm|model)\b/i.test(query)) {
    try {
      const gj = await (await timeoutFetch("https://api.github.com/search/repositories?q=" + enc + "&per_page=4&sort=stars", { headers: { "Accept": "application/vnd.github+json" } })).json();
      (gj.items || []).forEach(r => push(r.full_name, r.html_url, (r.description || "") + (r.stargazers_count ? " ★" + r.stargazers_count : "")));
    } catch (e) {}
  }
  if (!blocks.length) return { text: "No results found for \"" + query + "\" from free sources (DuckDuckGo/Wikipedia/GitHub). Tip: add a Tavily or Brave API key in Settings for broader web search.", sources };
  return { text: blocks.join("\n\n").slice(0, 7000), sources };
};

LYNX.webFetch = async function(url){
  url = String(url || "").trim();
  if (!url) return { text: "Error: no URL given.", url };
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  const strip = html => String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
  try {
    const r = await fetch(url);
    if (r.ok) { const t = strip(await r.text()); if (t.length > 140) return { text: t.slice(0, 6000), url }; }
  } catch (e) { /* CORS or network — try reader proxy below */ }
  try {
    const r = await fetch("https://r.jina.ai/" + url);
    if (r.ok) { const t = (await r.text()).trim(); if (t) return { text: t.slice(0, 6000), url }; }
  } catch (e) {}
  return { text: "Could not fetch " + url + " from the browser (the site likely blocks cross-origin requests). Try a Tavily key in Settings, or paste the page text here.", url };
};

/* ---------- In-browser open-weight model (Transformers.js, no key, weights from HF hub) ---------- */
const LOCAL_MODELS = {
  smol: "onnx-community/SmolLM2-360M-Instruct-ONNX",
  qwen: "onnx-community/Qwen2.5-0.5B-Instruct"
};
let localPipePromise = null, localPipeKey = "";
async function loadLocalPipe(modelName, emit){
  const key = modelName;
  if (localPipePromise && localPipeKey === key) return localPipePromise;
  localPipeKey = key;
  localPipePromise = (async () => {
    emit({ type: "thought", text: "Loading in-browser open-weight model (one-time download, then cached)…" });
    const mod = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2/+esm");
    const device = (navigator.gpu ? "webgpu" : "wasm");
    let lastPct = -1;
    const progress = (e) => {
      if (e && e.status === "progress" && typeof e.progress === "number") {
        const pct = Math.floor(e.progress);
        if (pct - lastPct >= 10) { lastPct = pct; emit({ type: "thought", text: "Downloading model weights… " + pct + "%" }); }
      }
    };
    try {
      return await mod.pipeline("text-generation", modelName, { dtype: "q4", device, progress_callback: progress });
    } catch (e) {
      emit({ type: "thought", text: "WebGPU/q4 unavailable — falling back to WASM (slower)." });
      return await mod.pipeline("text-generation", modelName, { device: "wasm", progress_callback: progress });
    }
  })();
  return localPipePromise;
}
function extractToolJson(text){
  if (!text) return null;
  const start = text.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === "{") depth++;
    if (ch === "}") { depth--; if (depth === 0) { try { return JSON.parse(text.slice(start, i + 1)); } catch (e) { return null; } } }
  }
  return null;
}
/* Parse an OpenAI-style SSE stream (delta content + fragmented tool_calls) into a message. */
async function readStreamedMessage(res){
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", content = "";
  const toolsByIndex = {};
  const handleLine = (line) => {
    line = line.trim();
    if (!line || line === "data: [DONE]" || !line.startsWith("data:")) return;
    let j; try { j = JSON.parse(line.slice(5).trim()); } catch (e) { return; }
    const ch = (j.choices || [])[0]; if (!ch) return;
    const d = ch.delta || {};
    if (d.content) content += d.content;
    if (Array.isArray(d.tool_calls)) d.tool_calls.forEach(tc => {
      const idx = (tc.index != null ? tc.index : 0);
      const cur = toolsByIndex[idx] || (toolsByIndex[idx] = { id: "", type: "function", function: { name: "", arguments: "" } });
      if (tc.id) cur.id = tc.id;
      if (tc.function) {
        if (tc.function.name) cur.function.name += tc.function.name;
        if (tc.function.arguments) cur.function.arguments += tc.function.arguments;
      }
    });
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) { handleLine(buf.slice(0, nl)); buf = buf.slice(nl + 1); }
  }
  if (buf.trim()) handleLine(buf);
  const tool_calls = Object.keys(toolsByIndex).map(Number).sort((a, b) => a - b).map(k => toolsByIndex[k]).filter(t => t.function.name);
  return { role: "assistant", content: content || null, tool_calls };
}

LYNX.runLocalAgent = async function(opts){
  const { vfs, shell, settings, history, prompt, mode, signal, onEvent, requestPermission } = opts;
  const emit = onEvent;
  const modelName = /qwen/i.test(settings.model || "") ? LOCAL_MODELS.qwen : LOCAL_MODELS.smol;
  emit({ type: "thought", text: "Lynx Local — running " + modelName.split("/").pop() + " entirely in your browser (no API key, no server)." });
  const pipe = await loadLocalPipe(modelName, emit);
  const toolNames = LYNX.TOOLS.map(t => t.function.name);
  const messages = [
    { role: "system", content: SYSTEM_PROMPT + "\nMODE: " + (mode === "plan" ? "PLAN (read-only)" : "BUILD") + "\nYou are a small local model. When you need an action, reply with EXACTLY one JSON object and nothing else: {\"tool\":\"<toolname>\",\"args\":{...}}. Tool names: " + toolNames.join(", ") + ". When the task is done, answer in plain text." },
    ...history.slice(-8),
    { role: "user", content: prompt }
  ];
  for (let step = 0; step < 4; step++) {
    if (signal && signal.aborted) throw new Error("aborted");
    emit({ type: "thought", text: "Local model step " + (step + 1) + "/4 — generating…" });
    const out = await pipe(messages, { max_new_tokens: 650, temperature: 0.45, do_sample: true });
    const gen = out && out[0] ? out[0].generated_text : "";
    let text = "";
    if (Array.isArray(gen)) { const last = gen[gen.length - 1]; text = last && last.content ? last.content : ""; messages.push(last || { role: "assistant", content: "" }); }
    else text = String(gen || "");
    const call = extractToolJson(text);
    if (!call || !call.tool || !toolNames.includes(call.tool)) {
      if (text.trim()) emit({ type: "text", text: text.trim() });
      emit({ type: "done" });
      return;
    }
    const args = call.args || {};
    if (mode === "plan" && !READ_ONLY.has(call.tool)) {
      emit({ type: "tool-denied", tool: call.tool, args, note: "Plan mode" });
      messages.push({ role: "user", content: "Tool result: denied — Plan mode is read-only. Describe it in your plan instead." });
      continue;
    }
    if (!READ_ONLY.has(call.tool)) {
      const perm = await requestPermission({ name: call.tool, args });
      if (perm === "deny") {
        emit({ type: "tool-denied", tool: call.tool, args });
        messages.push({ role: "user", content: "Tool result: permission denied by user for " + call.tool + "(). Adapt or finish." });
        continue;
      }
    }
    emit({ type: "tool", tool: call.tool, args });
    const result = await LYNX.executeTool(vfs, shell, call.tool, args, settings);
    emit({ type: "tool-result", tool: call.tool, args, result: String(result) });
    if (["write_file", "edit_file", "delete_file"].includes(call.tool)) emit({ type: "files-changed" });
    messages.push({ role: "user", content: "Tool result (" + call.tool + "): " + String(result).slice(0, 5000) });
  }
  emit({ type: "text", text: "Local model stopped after 4 steps. For larger tasks, connect a free endpoint (Pollinations) or a frontier provider in Providers." });
  emit({ type: "done" });
};

/* Simple line diff (LCS) for display */
LYNX.makeDiff = function(oldText, newText, maxLines){
  maxLines = maxLines || 300;
  const a = String(oldText||"").split("\n"), b = String(newText||"").split("\n");
  if(oldText==null || oldText==="") return b.slice(0,maxLines).map(t=>({type:"add",text:t}));
  const m=a.length, n=b.length;
  if(m*n > 400000) return b.slice(0,maxLines).map(t=>({type:"add",text:t}));
  const dp = Array.from({length:m+1},()=>new Uint32Array(n+1));
  for(let i=m-1;i>=0;i--) for(let j=n-1;j>=0;j--) dp[i][j] = a[i]===b[j] ? dp[i+1][j+1]+1 : Math.max(dp[i+1][j], dp[i][j+1]);
  const out=[]; let i=0,j=0;
  while(i<m && j<n){
    if(a[i]===b[j]){ out.push({type:"ctx",text:a[i]}); i++; j++; }
    else if(dp[i+1][j]>=dp[i][j+1]){ out.push({type:"del",text:a[i]}); i++; }
    else { out.push({type:"add",text:b[j]}); j++; }
  }
  while(i<m) out.push({type:"del",text:a[i++]});
  while(j<n) out.push({type:"add",text:b[j++]});
  return out.slice(0,maxLines);
};

function sleep(ms, signal){ return new Promise((res,rej)=>{ const t=setTimeout(res,ms); if(signal){ signal.addEventListener && signal.addEventListener("abort",()=>{clearTimeout(t); rej(new Error("aborted"));},{once:true}); } }); }

/* ---------- Main agent loop ---------- */
LYNX.runAgent = async function(opts){
  const { vfs, shell, settings, history, prompt, mode, signal, onEvent, requestPermission } = opts;
  const maxSteps = Math.max(1, Math.min(30, settings.maxSteps||12));
  const emit = (e)=>onEvent(e);
  try{
    if(settings.localModel){
      await LYNX.runLocalAgent(opts);
      return;
    }
    if(!settings.baseUrl || !settings.model){
      emit({type:"text", text:"No model connected yet.\n\nOpen **Providers** (above the prompt) and pick:\n- **Pollinations — free, no key** (one click)\n- **Lynx Local** — open weights running in your browser\n- any of 250 providers with your key, a custom OpenAI-compatible endpoint, or a local Ollama/LM Studio server.\n\nThen send your prompt again."});
      emit({type:"done", error:true}); return;
    }

    /* ----- Real provider loop ----- */
    const nimProxy = settings.sharedNim && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    // Fallback to the hosted worker for connections saved before proxyUrl existed (stale settings)
    const NIM_WORKER_URL = "https://lynx-nim-proxy.lynxcodeproxy.workers.dev/v1";
    const nimProxyUrl = settings.sharedNim ? (settings.nimProxyUrl || NIM_WORKER_URL) : "";
    const base = (nimProxyUrl || (nimProxy ? (location.origin + "/api/nim") : settings.baseUrl)).replace(/\/+$/,"");
    const headers = { "Content-Type":"application/json" };
    if(!nimProxy && !nimProxyUrl && settings.apiKey) headers["Authorization"] = "Bearer "+settings.apiKey;
    if(settings.extraHeaders){ try{ Object.assign(headers, JSON.parse(settings.extraHeaders)); }catch(e){} }
    const messages = [{role:"system", content: SYSTEM_PROMPT + (mode==="plan" ? "\nMODE: PLAN — read-only. Do not write, edit, delete or run mutating commands. End with a concrete plan." : "\nMODE: BUILD — execute the task end-to-end with tools, then summarize.")}, ...history, {role:"user", content: prompt}];
    const tools = mode==="plan" ? LYNX.TOOLS.filter(t=>READ_ONLY.has(t.function.name)) : LYNX.TOOLS;
    for(let step=0; step<maxSteps; step++){
      if(signal && signal.aborted) throw new Error("aborted");
      emit({type:"thought", text:"Step "+(step+1)+"/"+maxSteps+" — asking "+settings.model+"…"});
      const payload = { model:settings.model, messages, tools, tool_choice:"auto", temperature: settings.temperature!=null?settings.temperature:0.2 };
      if(settings.sharedNim){ payload.stream = true; payload.max_tokens = 8192; }
      const init = { method:"POST", headers, signal, body: JSON.stringify(payload) };
      let res = await fetch(base+"/chat/completions", init);
      if((res.status===402 || res.status===429 || res.status===502 || res.status===503 || res.status===504 || res.status===524) && !(signal && signal.aborted)){
        const errText = await res.clone().text().catch(()=>"");
        const m = errText.match(/Retry after (\d+)s/i);
        const waitS = m ? Math.min(60, parseInt(m[1],10) + 2) : 20;
        emit({type:"thought", text:"Rate limit ("+res.status+") — free tiers throttle rapid steps. Retrying in "+waitS+"s… (or connect your own key for no waiting)"});
        await sleep(waitS*1000, signal);
        res = await fetch(base+"/chat/completions", init);
      }
      if(!res.ok){ const t=await res.text().catch(()=>""); throw new Error("Provider HTTP "+res.status+": "+t.slice(0,400)); }
      let msg;
      if(settings.sharedNim && res.body && res.body.getReader){
        msg = await readStreamedMessage(res);
      } else {
        const data = await res.json();
        msg = data.choices && data.choices[0] && data.choices[0].message;
      }
      if(!msg) throw new Error("Empty response from provider");
      messages.push(msg);
      if(msg.content) emit({type:"text", text: msg.content});
      const calls = msg.tool_calls||[];
      if(!calls.length){ emit({type:"done"}); return; }
      for(const call of calls){
        const name = call.function.name; let args={}; try{ args=JSON.parse(call.function.arguments||"{}"); }catch(e){}
        if(mode==="plan" && !READ_ONLY.has(name)){
          const denied="Denied: Plan mode is read-only. Describe this in the plan instead.";
          messages.push({role:"tool", tool_call_id:call.id, content:denied});
          emit({type:"tool-denied", tool:name, args, note:"Plan mode"});
          continue;
        }
        if(!READ_ONLY.has(name)){
          const perm = await requestPermission({name, args});
          if(perm==="deny"){ messages.push({role:"tool", tool_call_id:call.id, content:"Permission denied by user for "+name+". Continue without this action or ask."}); emit({type:"tool-denied", tool:name, args}); continue; }
        }
        emit({type:"tool", tool:name, args});
        const result = await LYNX.executeTool(vfs, shell, name, args, settings);
        emit({type:"tool-result", tool:name, args, result});
        if(["write_file","edit_file","delete_file"].includes(name)) emit({type:"files-changed"});
        messages.push({role:"tool", tool_call_id:call.id, content:String(result).slice(0,24000)});
      }
    }
    emit({type:"text", text:"Stopped: step limit ("+maxSteps+") reached. Send a follow-up to continue."});
    emit({type:"done"});
  }catch(err){
    if(err && err.name==="AbortError" || (err&&err.message==="aborted")){ emit({type:"text", text:"■ Stopped by user."}); emit({type:"done", aborted:true}); return; }
    emit({type:"error", message: err.message + (/Failed to fetch/i.test(err.message||"") && settings.sharedNim ? "\n\nThis looks like a stale direct-to-NVIDIA connection (CORS). Hard-refresh (Cmd+Shift+R), then reconnect NVIDIA NIM in Providers — it now routes via the Lynx proxy worker automatically." : "")});
    emit({type:"done", error:true});
  }
};

/* Test a provider connection (GET /models, fallback chat ping) */
LYNX.testProvider = async function(settings){
  const base=(settings.baseUrl||"").replace(/\/+$/,""); if(!base) throw new Error("Base URL required");
  const headers={}; if(settings.apiKey) headers["Authorization"]="Bearer "+settings.apiKey;
  if(settings.extraHeaders){ try{Object.assign(headers,JSON.parse(settings.extraHeaders));}catch(e){throw new Error("Extra headers must be JSON");} }
  const ctl=new AbortController(); const to=setTimeout(()=>ctl.abort(),12000);
  try{
    const res=await fetch(base+"/models",{headers,signal:ctl.signal});
    if(res.ok){ const j=await res.json().catch(()=>({})); const models=(j.data||[]).map(m=>m.id).slice(0,8); return {ok:true, detail:"Connected" + (models.length?(" · models: "+models.join(", ")):"")}; }
    const t=await res.text().catch(()=>"");
    return {ok:false, detail:"HTTP "+res.status+" "+t.slice(0,220)};
  }catch(e){
    if(e.name==="AbortError") return {ok:false, detail:"Timed out after 12s — check the endpoint allows browser (CORS) requests."};
    return {ok:false, detail:String(e.message||e)+". If this is a network/CORS error, the provider may block browser calls — try a CORS-friendly gateway or a local proxy (LiteLLM/Ollama)."};
  } finally { clearTimeout(to); }
};

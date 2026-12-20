/* Lynx Code — workspace (OpenCode-inspired UI, browser-native) */
(function(){
"use strict";
const $ = (s, r)=> (r||document).querySelector(s);
const $$ = (s, r)=> [...(r||document).querySelectorAll(s)];
const LS = LYNX.LS;
const store = new LYNX.VFS();
const shell = LYNX.makeShell(store);
let booted=false, running=false, abortCtrl=null;
let sessions=[], activeSessionId=null, openTabs=[], activeFile=null;
let expanded=new Set([""]), layout="chat", previewOpen=false, previewEntry="index.html", termHist=[], termHistIdx=-1;
let dirty=new Set(); let permState=null; let autoAllow=false;
let promptModalCb=null;
const settings = Object.assign({providerName:"", baseUrl:"", apiKey:"", model:"", permission:"ask", maxSteps:12, temperature:0.2, extraHeaders:"", webSearchKey:"", webProvider:"auto", localModel:false, freeProvider:false, sharedNim:false}, LS.get("lynx.ws.settings.v1", {}));
delete settings.demo; // legacy flag from older builds — demo agent removed
let projectName = LS.get("lynx.ws.projectName.v1", "my-project");

function saveSettings(){ LS.set("lynx.ws.settings.v1", settings); }
function saveProject(){ LS.set("lynx.ws.project.v1", store.toJSON()); LS.set("lynx.ws.projectName.v1", projectName); }
function saveSessions(){
  const trimmed = sessions.map(s=>({...s, messages:(s.messages||[]).slice(-120).map(m=>{
    const c={...m}; if(c.args && c.args.content) c.args={...c.args, content:c.args.content.slice(0,2000)+"…[truncated]"};
    if(c.result) c.result=String(c.result).slice(0,4000);
    if(c.diff) c.diff=c.diff.slice(0,80);
    return c;
  })}));
  LS.set("lynx.ws.sessions.v1", trimmed);
}
function loadAll(){
  const proj = LS.get("lynx.ws.project.v1", null);
  if(proj && proj.files && Object.keys(proj.files).length) store.loadJSON(proj);
  else store.loadJSON(LYNX.templates.landing.files());
  sessions = LS.get("lynx.ws.sessions.v1", []);
  if(!sessions.length) sessions=[newSessionObj()];
  activeSessionId = sessions[0].id;
  const st = LS.get("lynx.ws.ui.v1", {});
  layout = st.layout||"chat"; expanded = new Set(st.expanded||[""]);
  if(st.collapsed) document.body.classList.add("ws-collapsed");
  if(store.read("index.html")) { openTabs=["index.html"]; activeFile="index.html"; }
}
function newSessionObj(){ return { id:"s"+Date.now().toString(36)+Math.random().toString(36).slice(2,6), title:"New session", createdAt:Date.now(), mode:"build", messages:[] }; }
function curSession(){ return sessions.find(s=>s.id===activeSessionId) || sessions[0]; }
function toast(msg, ms){ if(window.toast) window.toast(msg, ms||3200); }
function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function debounce(fn,ms){ let t; return (...a)=>{clearTimeout(t); t=setTimeout(()=>fn(...a),ms);}; }
const saveProjectD = debounce(saveProject, 400);

/* ---------------- rendering: sessions ---------------- */
function renderSessions(){
  const list=$("#sessionList"); if(!list) return; list.innerHTML="";
  sessions.forEach(s=>{
    const b=document.createElement("div"); b.className="session-item"+(s.id===activeSessionId?" active":"");
    b.innerHTML='<button class="sess-main"><span class="sess-title">'+esc(s.title||"New session")+'</span><span class="sess-meta">'+esc(s.mode==="plan"?"plan":"build")+' · '+s.messages.length+' msgs</span></button><button class="sess-del" title="Delete session" aria-label="Delete session">×</button>';
    b.querySelector(".sess-main").onclick=()=>{ flushEditor(); activeSessionId=s.id; renderSessions(); renderTranscript(); updateHeader(); };
    b.querySelector(".sess-del").onclick=(e)=>{ e.stopPropagation(); if(sessions.length<=1){ toast("Keep at least one session"); return;} sessions=sessions.filter(x=>x.id!==s.id); if(activeSessionId===s.id) activeSessionId=sessions[0].id; saveSessions(); renderSessions(); renderTranscript(); updateHeader(); };
    list.appendChild(b);
  });
}

/* ---------------- rendering: file tree ---------------- */
function renderTree(){
  const tree=$("#fileTree"); if(!tree) return; tree.innerHTML="";
  function node(dir, depth){
    const wrap=document.createElement("div");
    vfsList(dir).forEach(item=>{
      const row=document.createElement("div");
      row.className="tree-row depth-"+Math.min(depth,6)+((!item.dir&&item.path===activeFile)?" active":"");
      row.style.paddingLeft=(8+depth*14)+"px";
      row.innerHTML='<span class="tree-ico">'+(item.dir?(expanded.has(item.path)?"▾":"▸"):'<i></i>')+'</span><span class="tree-name">'+esc(item.name)+(dirty.has(item.path)?' <em class="dirty-dot"></em>':'')+'</span>';
      row.onclick=()=>{
        if(item.dir){ expanded.has(item.path)?expanded.delete(item.path):expanded.add(item.path); persistUI(); renderTree(); }
        else openFile(item.path);
      };
      row.oncontextmenu=(e)=>{ e.preventDefault(); treeContext(item); };
      wrap.appendChild(row);
      if(item.dir && expanded.has(item.path)) wrap.appendChild(node(item.path, depth+1));
    });
    return wrap;
  }
  function vfsList(d){ return store.list(d); }
  tree.appendChild(node("",0));
  if(!store.allFiles().length) tree.innerHTML='<p class="tree-empty">Empty project.<br>Import files or pick a template.</p>';
  updateStatus();
}
function treeContext(item){
  const name=window.prompt((item.dir?"Folder: ":"File: ")+item.path+"\nType r=rename, d=delete, or cancel:", "r");
  if(!name) return;
  if(name==="d"){ if(confirm("Delete "+item.path+"?")){ store.remove(item.path); openTabs=openTabs.filter(t=>t!==item.path); if(activeFile===item.path) activeFile=openTabs[0]||null; afterFilesChange(); renderAll(); } }
  if(name==="r"){ const np=window.prompt("New path:", item.path); if(np && np!==item.path){ store.rename(item.path, np); openTabs=openTabs.map(t=>t===item.path?np:t); if(activeFile===item.path) activeFile=np; afterFilesChange(); renderAll(); } }
}

/* ---------------- editor ---------------- */
const TOOL_ICONS={list_files:"≣",read_file:"◐",write_file:"✎",edit_file:"✎",grep_files:"⌕",run_shell:"›_",delete_file:"✕",web_search:"◎",web_fetch:"↗"};
function openFile(path){
  flushEditor();
  if(store.read(path)==null){ toast("File not found: "+path); return; }
  if(!openTabs.includes(path)) openTabs.push(path);
  activeFile=path; renderTabs(); renderEditor(); renderTree();
  if(layout==="chat") setLayout("split");
}
function renderTabs(){
  const bar=$("#fileTabs"); if(!bar) return; bar.innerHTML="";
  openTabs.forEach(p=>{
    const t=document.createElement("div"); t.className="file-tab"+(p===activeFile?" active":"");
    t.innerHTML='<span>'+esc(p.split("/").pop())+(dirty.has(p)?' <em class="dirty-dot"></em>':'')+'</span><button aria-label="Close tab">×</button>';
    t.onclick=(e)=>{ if(e.target.tagName!=="BUTTON"){ flushEditor(); activeFile=p; renderTabs(); renderEditor(); renderTree(); } };
    t.querySelector("button").onclick=()=>{ flushEditor(); openTabs=openTabs.filter(x=>x!==p); dirty.delete(p); if(activeFile===p) activeFile=openTabs[openTabs.length-1]||null; renderTabs(); renderEditor(); renderTree(); };
    bar.appendChild(t);
  });
}
function highlight(code){
  let s=esc(code);
  s=s.replace(/(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)/g,'<span class="hl-c">$1</span>');
  s=s.replace(/(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g,'<span class="hl-s">$1</span>');
  s=s.replace(/\b(const|let|var|function|return|import|from|export|default|if|else|for|while|new|await|async|class|extends|try|catch|throw|switch|case|break|def|print|True|False|None|and|or|not|in|of|type|interface)\b/g,'<span class="hl-k">$1</span>');
  s=s.replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="hl-n">$1</span>');
  s=s.replace(/(&lt;\/?)([a-zA-Z][\w-]*)/g,'$1<span class="hl-t">$2</span>');
  return s+"\n";
}
function renderEditor(){
  const ta=$("#editor"), hl=$("#hlCode"), nums=$("#lineNums"), pathEl=$("#filePath"), empty=$("#codeEmpty"), wrap=$("#editorWrap");
  if(!ta) return;
  if(!activeFile){ empty.style.display="grid"; wrap.style.display="none"; pathEl.textContent="No file open"; return; }
  empty.style.display="none"; wrap.style.display="flex";
  const content = dirty.has(activeFile)&&ta.dataset.path===activeFile ? ta.value : (store.read(activeFile)||"");
  ta.dataset.path=activeFile;
  if(document.activeElement!==ta || ta.value!==content) ta.value=content;
  hl.innerHTML=highlight(content);
  const n=content.split("\n").length;
  nums.innerHTML=Array.from({length:n},(_,i)=>"<span>"+(i+1)+"</span>").join("");
  pathEl.textContent=activeFile+"  ·  "+content.split("\n").length+" lines";
  syncScroll();
}
function syncScroll(){ const ta=$("#editor"); if(!ta) return; const pre=$("#hlPre"), nums=$("#lineNums"); if(pre){pre.scrollTop=ta.scrollTop; pre.scrollLeft=ta.scrollLeft;} if(nums) nums.scrollTop=ta.scrollTop; }
function flushEditor(){
  const ta=$("#editor"); if(ta && ta.dataset.path && dirty.has(ta.dataset.path)){
    store.write(ta.dataset.path, ta.value); dirty.delete(ta.dataset.path); saveProjectD(); refreshPreviewSoon();
  }
}
function saveCurrent(){
  const ta=$("#editor"); if(!ta||!ta.dataset.path) return;
  store.write(ta.dataset.path, ta.value); dirty.delete(ta.dataset.path); saveProject(); renderTabs(); renderTree(); renderEditor(); refreshPreviewSoon(); toast("Saved "+ta.dataset.path);
}
function afterFilesChange(){ saveProjectD(); renderTree(); if(activeFile) renderEditor(); refreshPreviewSoon(); }

/* ---------------- preview ---------------- */
const refreshPreviewSoon = debounce(()=>{ if(previewOpen) renderPreview(); }, 500);
function renderPreview(){
  const fr=$("#previewFrame"); if(!fr) return;
  let entry=previewEntry;
  if(store.read(entry)==null){ const html=store.allFiles().find(f=>f.endsWith(".html")); entry=html||"index.html"; previewEntry=entry; }
  fr.srcdoc = LYNX.bundlePreview(store, entry);
  const sel=$("#previewEntrySel"); if(sel){ sel.innerHTML=store.allFiles().filter(f=>f.endsWith(".html")).map(f=>'<option value="'+esc(f)+'"'+(f===entry?" selected":"")+'>'+esc(f)+'</option>').join(""); }
  $("#previewPathLabel").textContent="Preview · "+entry;
}
function setPreview(open){
  previewOpen=open;
  $("#previewPanel").classList.toggle("open", open);
  $("#btnPreviewToggle").classList.toggle("active", open);
  if(open) renderPreview();
}

/* ---------------- transcript ---------------- */
function renderTranscript(){
  const tr=$("#transcript"); if(!tr) return; tr.innerHTML="";
  const s=curSession();
  if(!s.messages.length){ tr.appendChild(welcomeEl()); return; }
  s.messages.forEach(m=>tr.appendChild(messageEl(m)));
  scrollTranscript();
}
function welcomeEl(){
  const d=document.createElement("div"); d.className="welcome";
  d.innerHTML='<div class="welcome-logo" aria-hidden="true">'+logoSVG()+'</div><h2>What are we building?</h2><p>Describe it — Lynx will read, write, and verify in your project. No setup. Your files never leave this browser except to the model you connect.</p><div class="chips">'+
    [["Build a landing page for a coffee brand","Create a landing page"],["Make a snake game","Snake game"],["Build a todo app with local storage","Todo app"],["Create a Node REST API","Node API"],["Show me a plan to modernize this project","Plan mode"]].map(c=>'<button class="chip" data-prompt="'+esc(c[0])+'">'+c[1]+'</button>').join("")+
    '</div><p class="welcome-hint">'+((settings.localModel||settings.baseUrl)?('Connected to <strong>'+esc(settings.providerName)+'</strong> · '+esc(settings.model)):'<button class="linklike" id="welcomeConnect">Connect a model — free options, no key needed</button> · 250 providers, local servers, in-browser open weights')+' &nbsp;·&nbsp; <span class="kbd">⌘K</span> commands &nbsp;·&nbsp; <span class="kbd">⌘P</span> files &nbsp;·&nbsp; <span class="kbd">⌘`</span> terminal</p>';
  d.querySelectorAll(".chip").forEach(ch=>ch.onclick=()=>{ const inp=$("#promptInput"); inp.value=ch.dataset.prompt; autoGrow(inp); inp.focus(); });
  const wc=d.querySelector("#welcomeConnect"); if(wc) wc.onclick=()=>openProviders();
  return d;
}
function logoSVG(){ return '<svg width="56" height="56" aria-hidden="true"><use href="#lynx-icon"/></svg>'; }

function messageEl(m){
  const d=document.createElement("div");
  if(m.role==="user"){ d.className="msg user"; d.innerHTML='<div class="msg-head"><span class="avatar">You</span><span class="msg-time">'+esc(m.time||"")+'</span></div><div class="bubble">'+esc(m.content).replace(/\n/g,"<br>")+'</div>'; return d; }
  if(m.role==="thought"){ d.className="msg thought"; d.innerHTML='<span class="thought-dot"></span><span>'+esc(m.text)+'</span>'; return d; }
  if(m.role==="tool"){
    d.className="msg tool"+(m.status==="denied"?" denied":"");
    const argSummary = m.args ? (m.args.path || m.args.command || m.args.pattern || "") : "";
    d.innerHTML='<details class="tool-card" '+(m.status==="error"?"open":"")+'><summary><span class="tool-ico">'+(TOOL_ICONS[m.tool]||"•")+'</span><span class="tool-name">'+esc(m.tool)+'</span><span class="tool-arg">'+esc(argSummary)+'</span>'+(m.note?'<span class="tool-note">'+esc(m.note)+'</span>':'')+(m.status?'<span class="tool-status">'+esc(m.status)+'</span>':'')+'</summary><div class="tool-body">'+
      (m.diff?diffHtml(m.diff):"")+
      (m.result?'<pre class="tool-result">'+esc(m.result)+'</pre>':"")+
      (!m.diff&&!m.result?'<pre class="tool-result mut">…</pre>':"")+
      '</div></details>';
    return d;
  }
  // assistant
  d.className="msg assistant"; d.innerHTML='<div class="msg-head"><span class="avatar lynx-av">'+logoMini()+'</span><span class="msg-name">Lynx</span></div><div class="md">'+renderMd(m.content||"")+'</div>';
  return d;
}
function logoMini(){ return '<svg width="17" height="17" style="color:#0a0a0a" aria-hidden="true"><use href="#lynx-mark"/></svg>'; }
function diffHtml(lines){
  return '<div class="diff">'+lines.map(l=>'<div class="diff-line '+l.type+'"><span class="sign">'+(l.type==="add"?"+":l.type==="del"?"−":" ")+'</span><span>'+esc(l.text||" ")+'</span></div>').join("")+'</div>';
}
function renderMd(t){
  // small safe markdown: code blocks, inline code, bold, lists, headings
  let s=esc(t);
  s=s.replace(/```(\w*)\n([\s\S]*?)```/g,(m,lang,code)=>'<pre class="codeblock"><code>'+code+'</code></pre>');
  s=s.replace(/`([^`]+)`/g,'<code class="inline">$1</code>');
  s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  s=s.replace(/^### (.+)$/gm,'<h4>$1</h4>').replace(/^## (.+)$/gm,'<h3>$1</h3>');
  s=s.replace(/^- (.+)$/gm,'<div class="li">• $1</div>');
  s=s.split(/\n{2,}/).map(block=>{
    if(/^<(pre|h3|h4|div class="li")/.test(block.trim())) return block;
    return '<p>'+block.replace(/\n/g,"<br>")+'</p>';
  }).join("");
  s=s.replace(/(<div class="li">[\s\S]*?<\/div>)(\s*<div class="li">)/g,"$1$2");
  return s;
}
function scrollTranscript(){ const tr=$("#transcriptWrap"); if(tr) tr.scrollTop=tr.scrollHeight; }
function pushMsg(m){
  const s=curSession(); s.messages.push(m);
  if(m.role==="user" && s.title==="New session") s.title=m.content.slice(0,42);
  const tr=$("#transcript");
  if(tr){
    if(s.messages.length===1){ renderTranscript(); }
    else { const el=messageEl(m); el.classList.add("fresh"); tr.appendChild(el); }
  }
  saveSessions(); renderSessions(); updateStatus(); scrollTranscript();
  return m;
}
function updateLastTool(patch){
  const s=curSession();
  for(let i=s.messages.length-1;i>=0;i--){ if(s.messages[i].role==="tool"){ Object.assign(s.messages[i], patch(s.messages[i])); replaceMsgEl(i); break; } }
  saveSessions(); scrollTranscript();
}
function replaceMsgEl(idx){
  const s=curSession(); const tr=$("#transcript"); if(!tr) return;
  const nodes=[...tr.querySelectorAll(":scope > .msg")];
  if(nodes[idx]){ const el=messageEl(s.messages[idx]); el.classList.add("fresh"); nodes[idx].replaceWith(el); }
  else renderTranscript();
}

/* ---------------- agent send ---------------- */
function buildHistory(){
  const s=curSession(); const out=[];
  s.messages.slice(-14).forEach(m=>{
    if(m.role==="user") out.push({role:"user", content:m.content});
    else if(m.role==="assistant") out.push({role:"assistant", content:m.content});
  });
  return out; // current prompt is appended by runAgent as the last user turn
}
async function sendPrompt(raw){
  const prompt=(raw||"").trim(); if(!prompt||running) return;
  flushEditor();
  // slash commands
  if(prompt.startsWith("/")){
    const [cmdLine]=prompt.split("\n"); const cmd=cmdLine.slice(1).split(/\s+/)[0].toLowerCase();
    const handled=handleSlash(cmd, prompt);
    if(handled){ $("#promptInput").value=""; autoGrow($("#promptInput")); return; }
  }
  const s=curSession();
  const history=buildHistory();
  pushMsg({role:"user", content:prompt, time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})});
  $("#promptInput").value=""; autoGrow($("#promptInput"));
  setRunning(true);
  abortCtrl=new AbortController();
  const mode=s.mode||"build";
  const beforeSnap=new Map();
  const requestPermission=(tc)=>permissionRequest(tc);
  try{
    await LYNX.runAgent({
      vfs:store, shell, settings, history, prompt, mode, signal:abortCtrl.signal,
      requestPermission,
      onEvent:(e)=>{
        if(e.type==="thought") pushMsg({role:"thought", text:e.text});
        else if(e.type==="text"){
          const last=curSession().messages[curSession().messages.length-1];
          if(last && last.role==="assistant" && !last._closed){ last.content+= (last.content?"\n\n":"")+e.text; replaceMsgEl(curSession().messages.length-1); saveSessions(); }
          else { const m=pushMsg({role:"assistant", content:e.text}); }
          scrollTranscript();
        }
        else if(e.type==="tool"){
          const before = (e.args&&e.args.path) ? store.read(e.args.path) : null;
          if(e.args&&e.args.path) beforeSnap.set(e.args.path, before);
          const m=pushMsg({role:"tool", tool:e.tool, args:cleanArgs(e.args), note:e.note||"", status:"running"});
          m._before = before;
        }
        else if(e.type==="tool-result"){
          const s2=curSession();
          for(let i=s2.messages.length-1;i>=0;i--){
            const mm=s2.messages[i]; if(mm.role!=="tool") continue;
            mm.result=String(e.result||"").slice(0,6000); mm.status="done";
            const p=(e.args&&e.args.path)||mm.args.path;
            if(p && (mm.tool==="write_file"||mm.tool==="edit_file"||mm.tool==="delete_file")){
              const after=store.read(p);
              mm.diff=LYNX.makeDiff(mm._before==null?"":mm._before, after==null?"":after, 90);
              if(mm.tool==="write_file"&&mm._before==null) mm.diff=LYNX.makeDiff("", after||"", 90);
              mm._before=undefined;
            }
            replaceMsgEl(i); break;
          }
          saveSessions(); afterFilesChange();
        }
        else if(e.type==="tool-denied"){
          pushMsg({role:"tool", tool:e.tool, args:cleanArgs(e.args), status:"denied", note:"Permission denied"});
        }
        else if(e.type==="files-changed"){ afterFilesChange(); }
        else if(e.type==="error"){ pushMsg({role:"assistant", content:"⚠ "+e.message+"\n\nCheck: base URL, API key and model in Providers. Some providers block browser CORS — a local LiteLLM/Ollama proxy works well."}); }
        else if(e.type==="done"){ const msgs=curSession().messages; msgs.forEach(m=>m._closed=true); }
      }
    });
  }finally{
    setRunning(false); abortCtrl=null; saveSessions(); afterFilesChange(); renderAll();
    const inp=$("#promptInput"); if(inp) inp.focus();
  }
}
function cleanArgs(a){ if(!a) return {}; const c={...a}; if(c.content) c.content=c.content.slice(0,3000)+"\n…"; return c; }

function setRunning(on){
  running=on;
  const btn=$("#btnSendStop");
  if(btn){ btn.innerHTML= on?'<span class="stop-ico"></span> Stop':'Send ↑'; btn.classList.toggle("stopping", on); btn.setAttribute("aria-label", on?"Stop agent":"Send"); }
  $("#promptInput").closest(".prompt-box").classList.toggle("running", on);
}

function permissionRequest(tc){
  return new Promise((resolve)=>{
    const applyNow=()=>{
      if(settings.permission==="auto"||autoAllow){ resolve("once"); return true; }
      return false;
    };
    if(applyNow()) return;
    const bar=$("#permBar"); const txt=$("#permText");
    const path=tc.args.path||tc.args.command||tc.args.pattern||"";
    let preview="";
    if(tc.name==="write_file"&&(tc.args.content||"").length<4000) preview=tc.args.content.split("\n").slice(0,8).join("\n");
    if(tc.name==="edit_file") preview=(tc.args.old||"")+"\n→\n"+(tc.args.new||"");
    txt.innerHTML='<strong>Allow?</strong> <code>'+esc(tc.name)+'</code> '+esc(path)+(preview?'<pre>'+esc(preview.slice(0,900))+'</pre>':"");
    bar.classList.add("show");
    permState={resolve};
    const done=(v)=>{ bar.classList.remove("show"); permState=null; cleanup(); resolve(v); };
    const cleanup=()=>{ $("#permAllowOnce").onclick=$("#permAllowAlways").onclick=$("#permDeny").onclick=null; };
    $("#permAllowOnce").onclick=()=>done("once");
    $("#permAllowAlways").onclick=()=>{ autoAllow=true; toast("Auto-allow on for this session"); done("once"); };
    $("#permDeny").onclick=()=>done("deny");
    $("#permAllowOnce").focus();
  });
}

/* ---------------- slash commands ---------------- */
function handleSlash(cmd, full){
  const inp=$("#promptInput");
  const clear=()=>{ inp.value=""; };
  switch(cmd){
    case "help": pushMsg({role:"assistant", content:"**Commands**\n\n- `/connect` — connect a provider (220+)\n- `/model` — model picker\n- `/plan` `/build` — switch mode\n- `/new` — new session · `/clear` — clear transcript\n- `/export` — download project (.zip)\n- `/import` — import files/folder/zip\n- `/template` — start from a template\n- `/preview` — toggle preview · `/terminal` — toggle terminal\n- `/settings` — agent settings\n\nShortcuts: ⌘K palette · ⌘P files · ⌘` terminal · ⌘S save · ⌘B sidebar"}); clear(); return true;
    case "clear": curSession().messages=[]; saveSessions(); renderTranscript(); clear(); toast("Transcript cleared"); return true;
    case "new": newSession(); clear(); return true;
    case "plan": setMode("plan"); clear(); pushMsg({role:"thought",text:"Plan mode on — read-only. Lynx will propose, not write."}); return true;
    case "build": setMode("build"); clear(); pushMsg({role:"thought",text:"Build mode on — Lynx can edit files (with your permission policy)."}); return true;
    case "connect": case "model": case "models": openProviders(); clear(); return true;
    case "export": exportZip(); clear(); return true;
    case "import": $("#importFilesInput").click(); clear(); return true;
    case "template": case "templates": openTemplates(); clear(); return true;
    case "preview": setPreview(!previewOpen); clear(); return true;
    case "terminal": case "term": toggleTerminal(); clear(); return true;
    case "settings": openSettings(); clear(); return true;
    case "files": case "ls": pushMsg({role:"assistant", content:"**Files**\n\n"+(store.allFiles().map(f=>"- `"+f+"`").join("\n")||"_(empty)_")}); clear(); return true;
    case "search": {
      const q = (full.slice(1+cmd.length).trim()) || "latest AI coding tools";
      clear();
      pushMsg({role:"user", content:"/search "+q, time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})});
      (async()=>{
        setRunning(true);
        try{
          pushMsg({role:"tool", tool:"web_search", args:{query:q}, note:"Keyless web search"});
          const res = await LYNX.webSearch(q, settings);
          const msgs=curSession().messages;
          for(let i=msgs.length-1;i>=0;i--){ if(msgs[i].role==="tool"){ msgs[i].result=String(res.text).slice(0,6000); msgs[i].status="done"; replaceMsgEl(i); break; } }
          saveSessions();
          const list=res.sources.slice(0,6).map(s=>"- ["+(s.title||s.url)+"]("+(s.url||"")+")").join("\n");
          pushMsg({role:"assistant", content:"**Web results for “"+q+"”**\n\n"+(list||"No results from the free sources.")+"\n\nTip: ask normally (“search for … then build …”) and the agent can search mid-task too."});
        } finally { setRunning(false); }
      })();
      return true;
    }
    default: return false;
  }
}

/* ---------------- sessions / mode / layout ---------------- */
function newSession(){
  flushEditor();
  const s=newSessionObj(); sessions.unshift(s); activeSessionId=s.id;
  saveSessions(); renderSessions(); renderTranscript(); updateHeader();
  toast("New session");
}
function setMode(m){
  curSession().mode=m;
  $$(".mode-tab").forEach(b=>b.classList.toggle("active", b.dataset.mode===m));
  $("#promptInput").placeholder = m==="plan" ? "Plan mode — ask for a plan, Lynx won't write files…  (/ for commands)" : "Build anything…  (@ to reference a file, / for commands)";
  saveSessions();
}
function setLayout(l){
  layout=l; persistUI();
  document.body.dataset.wsLayout=l;
  const main=$("#wsMain"); if(main) main.dataset.layout=l;
  $$(".seg-btn").forEach(b=>b.classList.toggle("active", b.dataset.layout===l));
}
function persistUI(){ LS.set("lynx.ws.ui.v1",{layout,expanded:[...expanded],collapsed:document.body.classList.contains("ws-collapsed")}); }
function toggleSidebar(){
  if(window.innerWidth<=1020){ $("#wsSidebar").classList.toggle("open"); }
  else { document.body.classList.toggle("ws-collapsed"); persistUI(); }
}
function updateHeader(){
  const s=curSession(); setMode(s.mode||"build");
  $("#wsProjectName").textContent=projectName;
  const pn=$("#projectNameInput"); if(pn) pn.value=projectName;
  updateProviderUI();
}
function updateProviderUI(){
  const label = settings.localModel ? ("Lynx Local · "+settings.model) : (!settings.baseUrl && !settings.model) ? "No model connected" : (settings.providerName+" · "+settings.model);
  const el=$("#providerStatus"); if(el) el.innerHTML='<span class="dot"></span>'+esc(label);
  const sel=$("#modelSelect");
  if(sel){
    const models = (!settings.baseUrl && !settings.localModel) ? ["No model connected — tap to connect"] : [settings.model||settings.providerName, settings.providerName+" · change in Providers…"];
    sel.innerHTML=models.map(m=>'<option>'+esc(m)+'</option>').join("");
  }
  const st=$("#stProvider"); if(st) st.textContent=label;
  updateStatus();
}
function updateStatus(){
  const f=$("#stFiles"); if(f) f.textContent=store.allFiles().length+" files";
  const d=$("#stDirty"); if(d) d.textContent=dirty.size?dirty.size+" unsaved":"saved";
  const t=$("#stTokens");
  if(t){ const chars=curSession().messages.reduce((a,m)=>a+JSON.stringify(m).length,0); t.textContent="≈"+Math.round(chars/4)+" tokens"; }
}

/* ---------------- import / export ---------------- */
async function importFileList(fileList){
  const files=[...fileList]; if(!files.length) return;
  let added=0, skipped=0;
  for(const file of files){
    const rel = file.webkitRelativePath || file.name;
    try{
      if(/\.zip$/i.test(file.name)){
        const buf=await file.arrayBuffer(); const obj=await LYNX.unzip(buf);
        // strip single root folder if present
        const keys=Object.keys(obj); let root="";
        if(keys.length){ const first=keys[0].split("/")[0]; if(keys.every(k=>k.startsWith(first+"/"))) root=first+"/"; }
        for(const [p,c] of Object.entries(obj)){ store.write(root?p.slice(root.length):p, c); added++; }
        continue;
      }
      if(/\.json$/i.test(file.name)){
        const text=await file.text();
        try{ const j=JSON.parse(text); if(j.app==="lynx-code"&&j.files){ store.loadJSON(j); added+=Object.keys(j.files).length; continue; } }catch(e){}
        store.write(rel, text); added++; continue;
      }
      if(file.size>2_000_000){ skipped++; continue; }
      if(/^image\//.test(file.type)){ store.write(rel.replace(/\.[^.]+$/,"")+".svg", '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#0a0a0a"/><text x="1" y="9" font-size="7" fill="#fff">img</text></svg>'); added++; continue; }
      const text=await file.text(); store.write(rel, text); added++;
    }catch(e){ skipped++; console.warn(e); }
  }
  afterFilesChange(); renderAll();
  toast("Imported "+added+" file"+(added===1?"":"s")+(skipped?" · skipped "+skipped+" (too large/unsupported)":""));
  pushMsg({role:"thought", text:"Imported "+added+" files into the project."});
}
function exportZip(){
  const blob=LYNX.zipStore(store.toJSON().files);
  LYNX.downloadBlob(blob, (projectName||"lynx-project").replace(/[^\w-]+/g,"-")+".zip");
  toast("Exported project .zip");
}
function exportJSON(){
  const blob=new Blob([JSON.stringify(store.toJSON(),null,2)],{type:"application/json"});
  LYNX.downloadBlob(blob,(projectName||"lynx-project")+".lynx.json"); toast("Exported .lynx.json");
}
function walkEntry(entry, path, out){
  return new Promise((resolve)=>{
    if(entry.isFile) entry.file(f=>{ f.webkitRelativePath=path; out.push(f); resolve(); }, ()=>resolve());
    else if(entry.isDirectory){ const r=entry.createReader(); const read=()=>r.readEntries(es=>{ if(!es.length) resolve(); else { Promise.all(es.map(e=>walkEntry(e, path+"/"+e.name, out))).then(read); } },()=>resolve()); read(); }
    else resolve();
  });
}
async function importDrop(e){
  e.preventDefault(); $("#dropOverlay").classList.remove("show");
  const items=[...e.dataTransfer.items].filter(i=>i.kind==="file");
  const files=[];
  for(const it of items){ const en=it.webkitGetAsEntry&&it.webkitGetAsEntry(); if(en) await walkEntry(en, en.name, files); else { const f=it.getAsFile(); if(f) files.push(f);} }
  if(files.length) importFileList(files);
  else if(e.dataTransfer.files.length) importFileList(e.dataTransfer.files);
}

/* ---------------- terminal ---------------- */
function toggleTerminal(force){
  const d=$("#terminalDrawer"); const open=force!=null?force:!d.classList.contains("open");
  d.classList.toggle("open", open); $("#btnTerminalToggle").classList.toggle("active", open);
  if(open){ $("#termInput").focus(); termPrint("Lynx terminal — type `help`. Files are your virtual project."); }
}
function termPrint(text){
  const out=$("#termOut"); if(!out) return;
  const p=document.createElement("pre"); p.textContent=text; out.appendChild(p); out.scrollTop=out.scrollHeight;
}
function termSubmit(){
  const inp=$("#termInput"); const line=inp.value; inp.value=""; if(!line.trim()) return;
  termHist.unshift(line); termHistIdx=-1;
  termPrint("$ "+line);
  const r=shell.exec(line);
  if(r.clear){ $("#termOut").innerHTML=""; return; }
  termPrint((r.out||[]).join("\n"));
  afterFilesChange(); renderTree();
}

/* ---------------- modals: providers ---------------- */
let selectedProvider=null;
function renderProviders(q){
  const list=$("#provList"); if(!list) return;
  q=(q||"").toLowerCase();
  const all=LYNX.providers.filter(p=>!q||p.name.toLowerCase().includes(q)||p.id.includes(q));
  list.innerHTML = all.map(p=>{
    const logoSrc = p.id === "lynx-local" ? "assets/lynx-icon.svg" : "assets/providers/" + p.id + ".png";
    const freeTag = p.requiresOwnKey ? ' <span class="free-badge">FREE TIER · OWN KEY</span>' : p.free ? ' <span class="free-badge">FREE · NO KEY</span>' : (p.local ? ' <span class="free-badge">OPEN WEIGHTS · IN-BROWSER</span>' : "");
    const avatar = p.extended
      ? '<span class="prov-avatar">'+esc(initials(p.name))+'</span>'
      : '<span class="prov-avatar has-logo"><span class="prov-init">'+esc(initials(p.name))+'</span><img class="prov-logo" src="'+logoSrc+'" alt="'+esc(p.name)+' logo" loading="lazy" onerror="this.remove()"></span>';
    return '<button class="prov-row'+(selectedProvider&&selectedProvider.id===p.id?" sel":"")+'" data-id="'+p.id+'">'+avatar+'<span class="prov-meta"><strong>'+esc(p.name)+freeTag+'</strong><small>'+(p.models&&p.models.length?p.models.length+" featured models · "+esc(p.baseUrl||"runs locally, weights download once"):"Directory provider · bring your endpoint")+'</small></span><span class="prov-arrow">→</span></button>';
  }).join("") || '<p class="mut" style="padding:16px">No providers match. Use Custom endpoint below — any OpenAI-compatible URL works.</p>';
  if(all.length>0) list.innerHTML+='<p class="mut" style="padding:10px 16px">Showing all '+all.length+' providers — use search to filter.</p>';
  $$(".prov-row",list).forEach(b=>b.onclick=()=>selectProvider(b.dataset.id));
}
function initials(n){ return n.split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase(); }
function syncProviderFormState(){
  const note=$("#cfNoKeyNote"), api=$("#cfApiKey"), base=$("#cfBaseUrl"), hdr=$("#cfHeaders"), test=$("#btnTestProv");
  [api,base,hdr,test].forEach(el=>{ if(el) el.disabled=false; });
  if(!selectedProvider || selectedProvider.extended){ if(note) note.style.display="none"; return; }
  if(selectedProvider.local){
    if(base) base.value="";
    [api,base,hdr,test].forEach(el=>{ if(el) el.disabled=true; });
    if(note){ note.style.display=""; note.textContent="No API key needed — this open-weight model runs entirely in your browser (WebGPU/WASM). The first prompt downloads the weights once (~100–400 MB, then cached). Nothing leaves your machine."; }
  } else if(selectedProvider.sharedKey !== undefined){
    if(base) base.disabled=false;
    if(note){ note.style.display=""; note.textContent="Free via Lynx — requests route through Lynx's NVIDIA proxy, no API key needed. (Paste your own key above to use your own quota instead.)"; }
  } else if(selectedProvider.requiresOwnKey){
    if(base) base.disabled=false;
    if(note){ note.style.display=""; note.textContent="OpenCode Zen free tier — sign in at opencode.ai/console (free), create a key, paste it above. Every model here is $0 on the free tier (rate-limited); no card and no cost to you. Lynx uses the standard chat endpoint — if a model says it only works inside OpenCode, pick another free model or use OpenCode's own client for that one."; }
  } else if(selectedProvider.free){
    if(note){ note.style.display=""; note.textContent="Free endpoint — no API key required. (An optional Pollinations key raises rate limits; paste one above if you have it.)"; }
  } else if(note){ note.style.display="none"; }
}
function selectProvider(id){
  selectedProvider=LYNX.providers.find(p=>p.id===id);
  if(!selectedProvider) return;
  $("#cfProviderLabel").textContent=selectedProvider.name;
  const lg=$("#cfProviderLogo");
  if(lg){ if(selectedProvider.extended){ lg.style.display="none"; lg.removeAttribute("src"); } else { lg.style.display=""; lg.src=(selectedProvider.id==="lynx-local"?"assets/lynx-icon.svg":"assets/providers/"+selectedProvider.id+".png"); lg.onerror=()=>{ lg.style.display="none"; }; } }
  if(selectedProvider.baseUrl) $("#cfBaseUrl").value=selectedProvider.baseUrl;
  const dl=$("#cfModelList");
  if(selectedProvider.models&&selectedProvider.models.length){ dl.innerHTML=selectedProvider.models.map(m=>'<option value="'+esc(m)+'">').join(""); if(!$("#cfModel").value||!selectedProvider.models.includes($("#cfModel").value)) $("#cfModel").value=selectedProvider.models[0]; }
  syncProviderFormState();
  renderProviders($("#provSearch").value);
  if(selectedProvider.local) $("#btnConnectProv").focus(); else if(!selectedProvider.free) $("#cfApiKey").focus(); else $("#cfModel").focus();
}
function openProviders(){
  openModal("#providersModal");
  renderProviders($("#provSearch").value||"");
  $("#cfProviderLabel").textContent=(!settings.baseUrl && !settings.localModel)?"Not connected — pick a free or paid provider":settings.providerName;
  $("#cfBaseUrl").value=settings.baseUrl||(selectedProvider?selectedProvider.baseUrl:"https://api.openai.com/v1");
  $("#cfApiKey").value=settings.apiKey||"";
  $("#cfModel").value=settings.model||"";
  $("#cfHeaders").value=settings.extraHeaders||"";
  syncProviderFormState();
  $("#provTestOut").textContent="";
}
async function connectProvider(){
  const baseUrl=$("#cfBaseUrl").value.trim(), apiKey=$("#cfApiKey").value.trim(), model=$("#cfModel").value.trim(), headers=$("#cfHeaders").value.trim();
  const name=selectedProvider?selectedProvider.name:($("#cfProviderLabel").textContent||"Custom endpoint");
  // Lynx Local: open-weight model running in-browser — no key, no endpoint
  if(selectedProvider && selectedProvider.local){
    const m = model || (selectedProvider.models && selectedProvider.models[0]) || "SmolLM2-360M-Instruct (in-browser)";
    Object.assign(settings,{localModel:true, freeProvider:true, providerName:"Lynx Local", baseUrl:"", apiKey:"", model:m, extraHeaders:""});
    saveSettings(); autoAllow=false; updateProviderUI();
    closeModal("#providersModal");
    toast("Lynx Local connected — model weights download on first prompt");
    pushMsg({role:"thought", text:"Connected to Lynx Local (open weights in your browser) · "+m+". First prompt downloads the model once (~100–400 MB depending on model), then it runs fully offline."});
    return;
  }
  // NVIDIA NIM shared provider: no key needed (shared key via worker proxy / embedded fallback)
  if(selectedProvider && selectedProvider.sharedKey !== undefined){
    const m = model || (selectedProvider.models && selectedProvider.models[0]);
    if(!m){ toast("Pick a model first"); return; }
    Object.assign(settings,{localModel:false, freeProvider:true, sharedNim:true, nimProxyUrl:selectedProvider.proxyUrl||"", providerName:name, baseUrl:selectedProvider.baseUrl, apiKey:apiKey || selectedProvider.sharedKey, model:m, extraHeaders:""});
    saveSettings(); autoAllow=false; updateProviderUI();
    closeModal("#providersModal");
    toast("NVIDIA NIM connected — free via Lynx, no key needed");
    pushMsg({role:"thought", text:"Connected to NVIDIA NIM (free via Lynx proxy) · "+m+". Free NIM endpoints are queue-limited (Kimi K3.1 Pro is often overloaded; Mistral/MiniMax/Laguna are steadier)."});
    return;
  }
  if(!baseUrl||!model){ toast("Base URL and model are required"); return; }
  const out=$("#provTestOut"); out.textContent="Connecting…";
  const test=await LYNX.testProvider({baseUrl,apiKey,extraHeaders:headers});
  out.textContent=(test.ok?"✓ ":"⚠ ")+test.detail;
  // Save regardless if user proceeds — test may fail on CORS but endpoint may be fine server-side; warn only.
  Object.assign(settings,{localModel:false,sharedNim:false,freeProvider:!!(selectedProvider&&selectedProvider.free),providerName:name,baseUrl,apiKey,model,extraHeaders:headers});
  saveSettings(); autoAllow=false; updateProviderUI();
  toast(test.ok?"Connected to "+name:"Saved "+name+" (endpoint test had an issue — see modal)");
  if(document.querySelector("#welcomeConnect")) renderTranscript();
  setTimeout(()=>{ closeModal("#providersModal"); pushMsg({role:"thought", text:"Connected to "+name+" · "+model+". Send a prompt to run the real agent loop."}); }, test.ok?500:1600);
}
function disconnectProvider(){
  Object.assign(settings,{localModel:false,sharedNim:false,nimProxyUrl:"",freeProvider:false,providerName:"",baseUrl:"",apiKey:"",model:""});
  saveSettings(); updateProviderUI(); renderTranscript(); closeModal("#providersModal"); toast("Disconnected — no model connected");
}

/* ---------------- modals: templates / settings / palette ---------------- */
function openTemplates(){
  const g=$("#templateGrid"); if(!g) return;
  g.innerHTML=Object.entries(LYNX.templates).map(([k,t])=>'<button class="tpl-card" data-k="'+k+'"><strong>'+esc(t.name)+'</strong><span>'+esc(t.desc)+'</span><span class="tpl-open">Open in workspace →</span></button>').join("");
  $$(".tpl-card",g).forEach(b=>b.onclick=()=>{ applyTemplate(b.dataset.k); closeModal("#templatesModal"); });
  openModal("#templatesModal");
}
function applyTemplate(key){
  flushEditor();
  if(!confirm("Replace current project with the “"+LYNX.templates[key].name+"” template?")) return;
  store.loadJSON({files:LYNX.templates[key].files()}); shell.setCwd("");
  projectName=key==="blank"?"my-project":key+"-project";
  openTabs=[]; activeFile=null;
  if(store.read("index.html")){ openTabs=["index.html"]; activeFile="index.html"; }
  saveProject(); renderAll(); setPreview(true);
  toast("Template loaded: "+LYNX.templates[key].name);
}

/* command palette */
const PALETTE_ACTIONS=[
  ["New session","new"], ["Connect provider / model","connect"], ["Switch to Build mode","build"], ["Switch to Plan mode","plan"],
  ["Toggle preview","preview"], ["Toggle terminal","terminal"], ["Export project (.zip)","export"], ["Export project (.lynx.json)","exportJson"],
  ["Import files / folder / zip","import"], ["Templates","templates"], ["Settings","settings"], ["Keyboard shortcuts","shortcuts"], ["Go to docs","docs"], ["Go to home","home"],
];
function openPalette(prefill){
  openModal("#paletteModal");
  const inp=$("#paletteInput"); inp.value=prefill||""; renderPalette(inp.value); setTimeout(()=>inp.focus(),30);
}
function renderPalette(q){
  const list=$("#paletteList"); q=(q||"").toLowerCase();
  const fileHits=store.allFiles().filter(f=>f.toLowerCase().includes(q)).slice(0,12).map(f=>({label:"File · "+f, kind:"file", path:f}));
  const actHits=PALETTE_ACTIONS.filter(a=>a[0].toLowerCase().includes(q)).map(a=>({label:a[0], kind:"action", action:a[1]}));
  const items=[...actHits,...fileHits].slice(0,18);
  list.innerHTML=items.map((it,i)=>'<button class="pal-row'+(i===0?" sel":"")+'" data-i="'+i+'"><span>'+esc(it.label)+'</span><span class="pal-kind">'+it.kind+'</span></button>').join("")||'<p class="mut pal-empty">No matches</p>';
  list._items=items;
  $$(".pal-row",list).forEach(b=>b.onclick=()=>runPaletteItem(items[Number(b.dataset.i)]));
}
function runPaletteItem(it){
  closeModal("#paletteModal"); if(!it) return;
  if(it.kind==="file"){ openFile(it.path); setLayout("split"); return; }
  const a=it.action;
  if(a==="new") newSession(); else if(a==="connect") openProviders(); else if(a==="build") setMode("build");
  else if(a==="plan") setMode("plan"); else if(a==="preview") setPreview(!previewOpen); else if(a==="terminal") toggleTerminal();
  else if(a==="export") exportZip(); else if(a==="exportJson") exportJSON(); else if(a==="import") $("#importFilesInput").click();
  else if(a==="templates") openTemplates(); else if(a==="settings") openSettings(); else if(a==="shortcuts") openModal("#shortcutsModal");
  else if(a==="docs") location.hash="#/docs"; else if(a==="home") location.hash="#/";
}

/* settings */
function openSettings(){
  $("#setWebProvider").value=settings.webProvider||"auto";
  $("#setWebKey").value=settings.webSearchKey||"";
  $("#setPermission").value=settings.permission||"ask";
  $("#setMaxSteps").value=settings.maxSteps||12; $("#setMaxStepsVal").textContent=settings.maxSteps||12;
  $("#setTemp").value=settings.temperature!=null?settings.temperature:0.2; $("#setTempVal").textContent=(settings.temperature!=null?settings.temperature:0.2).toFixed(1);
  openModal("#settingsModal");
}
function saveSettingsModal(){
  settings.permission=$("#setPermission").value; settings.maxSteps=Number($("#setMaxSteps").value); settings.temperature=Number($("#setTemp").value);
  settings.webProvider=$("#setWebProvider").value; settings.webSearchKey=$("#setWebKey").value.trim();
  saveSettings(); autoAllow=settings.permission==="auto"; closeModal("#settingsModal"); toast("Settings saved");
}

/* generic prompt modal */
function askPrompt(title, label, initial, cb){
  $("#promptModalTitle").textContent=title; $("#promptModalLabel").textContent=label; $("#promptModalInput").value=initial||"";
  promptModalCb=cb; openModal("#promptModal"); setTimeout(()=>$("#promptModalInput").focus(),40);
}

/* modal helpers (shared with main.js) */
function openModal(sel){ const m=$(sel); if(m){ m.classList.add("show"); document.body.classList.add("modal-open"); } }
function closeModal(sel){ const m=typeof sel==="string"?$(sel):sel; if(m){ m.classList.remove("show"); if(!document.querySelector(".modal.show")) document.body.classList.remove("modal-open"); } }

/* ---------------- status / header ---------------- */
function renderAll(){ renderTree(); renderTabs(); renderEditor(); renderSessions(); updateHeader(); if(previewOpen) renderPreview(); }

/* ---------------- boot & bindings ---------------- */
function init(){
  if(booted) return; booted=true;
  loadAll();
  $("#projectNameInput").value=projectName;
  renderAll(); renderTranscript(); setLayout(layout); setMode(curSession().mode||"build"); updateProviderUI();

  // sessions
  $("#btnNewSession").onclick=newSession;
  // layout + toggles
  $$(".seg-btn").forEach(b=>b.onclick=()=>setLayout(b.dataset.layout));
  $("#btnPreviewToggle").onclick=()=>setPreview(!previewOpen);
  $("#btnTerminalToggle").onclick=()=>toggleTerminal();
  $("#btnClosePreview").onclick=()=>setPreview(false);
  $("#btnRefreshPreview").onclick=renderPreview;
  $$("[data-pw]").forEach(b=>b.onclick=()=>{ $$("[data-pw]").forEach(x=>x.classList.toggle("active",x===b)); const fr=$("#previewFrameWrap"); fr.style.maxWidth=b.dataset.pw==="mobile"?"390px":b.dataset.pw==="tablet"?"768px":"none"; });
  $("#previewEntrySel").onchange=(e)=>{ previewEntry=e.target.value; renderPreview(); };
  $("#btnSidebarToggle").onclick=toggleSidebar;
  const bc=$("#btnCollapseSidebar"); if(bc) bc.onclick=toggleSidebar;
  // files toolbar
  $("#btnNewFile").onclick=()=>askPrompt("New file","Path (e.g. src/app.js)","",v=>{ if(!v) return; store.write(v.trim(),""); openFile(LYNX.normPath(v.trim())); afterFilesChange(); renderAll(); });
  $("#btnNewFolder").onclick=()=>askPrompt("New folder","Folder path","",v=>{ if(!v) return; store.mkdir(v.trim()); expanded.add(LYNX.normPath(v.trim())); afterFilesChange(); renderTree(); });
  $("#btnImport").onclick=()=>$("#importFilesInput").click();
  $("#btnImportFolder").onclick=()=>$("#importDirInput").click();
  $("#btnExport").onclick=exportZip;
  $("#btnExportJson").onclick=exportJSON;
  $("#btnTemplates").onclick=openTemplates;
  $("#importFilesInput").onchange=(e)=>{ importFileList(e.target.files); e.target.value=""; };
  $("#importDirInput").onchange=(e)=>{ importFileList(e.target.files); e.target.value=""; };
  // drag & drop
  const ws=$("#view-app");
  ["dragenter","dragover"].forEach(ev=>ws.addEventListener(ev,e=>{ e.preventDefault(); $("#dropOverlay").classList.add("show"); }));
  ["dragleave","drop"].forEach(ev=>ws.addEventListener(ev,e=>{ if(ev==="drop") importDrop(e); else if(e.target===ws) $("#dropOverlay").classList.remove("show"); }));
  // editor
  const ta=$("#editor");
  ta.addEventListener("input",()=>{
    if(ta.dataset.path){ dirty.add(ta.dataset.path); renderTabs(); updateStatus(); const c=ta.value; $("#hlCode").innerHTML=highlight(c); const n=c.split("\n").length; $("#lineNums").innerHTML=Array.from({length:n},(_,i)=>"<span>"+(i+1)+"</span>").join(""); $("#filePath").textContent=ta.dataset.path+"  ·  "+n+" lines"; syncScroll(); }
  });
  ta.addEventListener("scroll", syncScroll);
  ta.addEventListener("keydown",(e)=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="s"){ e.preventDefault(); saveCurrent(); }
    if(e.key==="Tab"){ e.preventDefault(); const s=ta.selectionStart; ta.value=ta.value.slice(0,s)+"  "+ta.value.slice(ta.selectionEnd); ta.selectionStart=ta.selectionEnd=s+2; ta.dispatchEvent(new Event("input")); }
  });
  $("#btnSaveFile").onclick=saveCurrent;
  const bof=$("#btnOpenFirst"); if(bof) bof.onclick=()=>{ const f=store.read("README.md")!=null?"README.md":(store.allFiles()[0]||null); if(f) openFile(f); else toast("No files yet — import something or pick a template"); };
  // prompt
  const inp=$("#promptInput");
  inp.addEventListener("input",()=>autoGrow(inp));
  inp.addEventListener("keydown",(e)=>{
    if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); if(running){ abortCtrl&&abortCtrl.abort(); } else sendPrompt(inp.value); }
    if(e.key==="@"&&!e.shiftKey){ /* simple: open file palette */ setTimeout(()=>openPalette(""),50); }
  });
  $("#btnSendStop").onclick=()=>{ if(running){ abortCtrl&&abortCtrl.abort(); } else sendPrompt(inp.value); };
  $$(".mode-tab").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
  $("#modelSelect").onchange=(e)=>{ if(e.target.value.includes("change")||e.target.value.includes("No model")) openProviders(); };
  $("#providerStatus").onclick=openProviders;
  $("#btnConnectTop").onclick=openProviders;
  $("#btnAttach").onclick=()=>$("#importFilesInput").click();
  // Fire dictation (desktop builds only — button is CSS-hidden on web)
  {
    const fireBtn=$("#btnFire");
    let fireSess=null, fireOn=false, fireBase="";
    const setFireUI=(on)=>{ fireBtn.classList.toggle("listening", on); fireBtn.innerHTML = on ? '<span style="font-size:13px;font-weight:800">■</span>' : '<img src="assets/fire-logo.png" alt="" width="18" height="18" draggable="false">'; fireBtn.title = on ? "Stop Fire dictation" : "Fire dictation (desktop) — talk, Fire types"; };
    if(fireBtn) fireBtn.onclick=()=>{
      if(!document.body.classList.contains("packaged")){ toast("🔥 Fire dictation is a desktop-app feature — download Lynx for macOS/Windows/Linux to talk-to-type."); return; }
      if(!LYNX.fireSupported()){ toast("Fire needs the Lynx desktop app (local engine) — download it from the site."); return; }
      const inp=$("#promptInput");
      if(fireOn){ fireSess && fireSess.stop(); fireOn=false; setFireUI(false); return; }
      fireBase = inp.value ? inp.value.replace(/\s+$/,"") + " " : "";
      fireSess = LYNX.fireSession({
        onPartial:(t)=>{ inp.value = fireBase + LYNX.fireClean(t); autoGrow(inp); },
        onFinal:(t)=>{ fireBase = inp.value ? inp.value.replace(/\s+$/,"") + " " : ""; },
        onState:(st, err)=>{
          if(st==="error"){ fireOn=false; setFireUI(false); toast(err || "Fire stopped"); }
          if(st==="listening"){ fireOn=true; setFireUI(true); toast("🔥 Fire listening — talk…"); }
          if(st==="stopped"){ fireOn=false; setFireUI(false); inp.focus(); }
        }
      });
      fireSess.start();
    };
  }
  $("#mentionBtn").onclick=()=>{
    const files=store.allFiles().slice(0,8);
    inp.value+=" @"+(files[0]||"index.html")+" "; autoGrow(inp); inp.focus();
    toast(files.length?"Inserted @"+files[0]+" — type to change the path":"No files yet — import or create one first");
  };
  // terminal
  $("#termInput").addEventListener("keydown",(e)=>{
    if(e.key==="Enter") termSubmit();
    if(e.key==="ArrowUp"){ e.preventDefault(); termHistIdx=Math.min(termHistIdx+1,termHist.length-1); $("#termInput").value=termHist[termHistIdx]||""; }
    if(e.key==="ArrowDown"){ e.preventDefault(); termHistIdx=Math.max(termHistIdx-1,-1); $("#termInput").value=termHistIdx>=0?termHist[termHistIdx]:""; }
  });
  $("#btnCloseTerm").onclick=()=>toggleTerminal(false);
  // providers modal
  $("#provSearch").addEventListener("input",e=>renderProviders(e.target.value));
  $("#btnTestProv").onclick=async()=>{ const out=$("#provTestOut"); out.textContent="Testing…"; const r=await LYNX.testProvider({baseUrl:$("#cfBaseUrl").value.trim(),apiKey:$("#cfApiKey").value.trim(),extraHeaders:$("#cfHeaders").value.trim()}); out.textContent=(r.ok?"✓ ":"⚠ ")+r.detail; };
  $("#btnConnectProv").onclick=connectProvider;
  $("#btnDisconnectProv").onclick=disconnectProvider;
  $$("[data-ptab]").forEach(b=>b.onclick=()=>{ $$("[data-ptab]").forEach(x=>x.classList.toggle("active",x===b)); $("#provTabDirectory").style.display=b.dataset.ptab==="directory"?"":"none"; $("#provTabCustom").style.display=b.dataset.ptab==="custom"?"":"none"; if(b.dataset.ptab==="custom"){ $("#cfProviderLabel").textContent="Custom (OpenAI-compatible)"; selectedProvider=null; syncProviderFormState(); renderProviders($("#provSearch").value); } });
  // settings / templates / palette bindings in main init too — wire here
  $("#btnOpenSettings").onclick=openSettings;
  $("#btnSaveSettings").onclick=saveSettingsModal;
  $("#setMaxSteps").addEventListener("input",e=>$("#setMaxStepsVal").textContent=e.target.value);
  $("#setTemp").addEventListener("input",e=>$("#setTempVal").textContent=Number(e.target.value).toFixed(1));
  $("#btnClearData").onclick=()=>{ if(confirm("Clear all Lynx browser data (project, sessions, keys)?")){ ["lynx.ws.project.v1","lynx.ws.sessions.v1","lynx.ws.settings.v1","lynx.ws.ui.v1","lynx.ws.projectName.v1"].forEach(k=>localStorage.removeItem(k)); location.reload(); } };
  $("#paletteInput").addEventListener("input",e=>renderPalette(e.target.value));
  $("#paletteInput").addEventListener("keydown",(e)=>{
    const items=$("#paletteList")._items||[]; const rows=$$(".pal-row");
    let sel=rows.findIndex(r=>r.classList.contains("sel"));
    if(e.key==="ArrowDown"){ e.preventDefault(); sel=Math.min(sel+1,rows.length-1); }
    else if(e.key==="ArrowUp"){ e.preventDefault(); sel=Math.max(sel-1,0); }
    else if(e.key==="Enter"){ runPaletteItem(items[sel>=0?sel:0]); return; }
    else return;
    rows.forEach((r,i)=>r.classList.toggle("sel",i===sel));
  });
  // prompt modal
  $("#promptOk").onclick=()=>{ const v=$("#promptModalInput").value; closeModal("#promptModal"); if(promptModalCb) promptModalCb(v); };
  $("#promptModalInput").addEventListener("keydown",e=>{ if(e.key==="Enter") $("#promptOk").click(); });
  // project name
  $("#projectNameInput").addEventListener("change",e=>{ projectName=e.target.value.trim()||"my-project"; saveProject(); $("#wsProjectName").textContent=projectName; });
  // global keys (workspace)
  document.addEventListener("keydown",(e)=>{
    const appView=document.querySelector("#view-app");
    if(!appView || appView.hidden) return;
    const mod=e.metaKey||e.ctrlKey;
    if(mod&&e.key.toLowerCase()==="k"){ e.preventDefault(); openPalette(""); }
    else if(mod&&e.key.toLowerCase()==="p"){ e.preventDefault(); openPalette(""); }
    else if(mod&&(e.key==="`"||e.key==="~")){ e.preventDefault(); toggleTerminal(); const ti=$("#termInput"); if(ti) ti.focus(); }
    else if(mod&&e.key.toLowerCase()==="b"){ e.preventDefault(); toggleSidebar(); }
    else if(mod&&e.key.toLowerCase()==="s"&&document.activeElement!==ta){ e.preventDefault(); saveCurrent(); }
    else if(e.key==="Escape"){ $$(".modal.show").forEach(m=>m.classList.remove("show")); }
  });
  $$("[data-close-modal]").forEach(b=>b.onclick=()=>closeModal("#"+b.dataset.closeModal));
  $$(".modal-backdrop").forEach(b=>b.onclick=()=>closeModal(b.closest(".modal").id?"#"+b.closest(".modal").id:""));
}
function autoGrow(el){ el.style.height="auto"; el.style.height=Math.min(el.scrollHeight,180)+"px"; }

LYNX.ws = {
  enter(){
    init();
    document.body.classList.add("app-mode");
    renderAll(); renderTranscript();
    setTimeout(()=>{ const i=$("#promptInput"); if(i&&window.innerWidth>900) i.focus(); },80);
  },
  leave(){ flushEditor(); saveProject(); saveSessions(); document.body.classList.remove("app-mode"); },
  launchExample(ex){
    init();
    applyTemplateSilent(ex.template);
    const s=newSessionObj(); s.title=ex.title; s.mode="build"; sessions.unshift(s); activeSessionId=s.id;
    saveSessions(); renderAll(); renderTranscript();
    setTimeout(()=>{ sendPrompt(ex.prompt); }, 350);
  },
  applyTemplate(key){ init(); applyTemplateSilent(key); renderAll(); },
  openProviders, openTemplates, openPalette, setPrompt(t){ init(); const i=$("#promptInput"); if(i){ i.value=t; autoGrow(i); i.focus(); } }
};
function applyTemplateSilent(key){
  flushEditor();
  store.loadJSON({files:LYNX.templates[key].files()}); shell.setCwd("");
  projectName=key+"-project"; openTabs=[]; activeFile=null; dirty.clear();
  if(store.read("index.html")){ openTabs=["index.html"]; activeFile="index.html"; previewEntry="index.html"; }
  saveProject();
}
window.LYNX_openModal=openModal; window.LYNX_closeModal=closeModal;
document.addEventListener("DOMContentLoaded",()=>{ /* workspace inits lazily on first /app visit */ });
})();

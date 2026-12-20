/* Lynx Code — site router + landing interactions */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=(s)=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

window.toast=function(msg,ms){
  const wrap=$("#toasts"); const t=document.createElement("div"); t.className="toast"; t.textContent=msg;
  wrap.appendChild(t); setTimeout(()=>{ t.style.opacity="0"; t.style.transition="opacity .3s"; setTimeout(()=>t.remove(),320); }, ms||3200);
};
const pending={example:null, template:null};
let currentView="home";

/* ---------- router ---------- */
function parseRoute(){
  const h=(location.hash||"#/").replace(/^#\//,"").replace(/^\//,"");
  const parts=h.split("/").filter(Boolean);
  if(!parts.length) return {view:"home"};
  if(parts[0]==="app") return {view:"app"};
  if(parts[0]==="product") return {view:"product"};
  if(parts[0]==="examples") return {view:"examples"};
  if(parts[0]==="fire") return {view:"fire"};
  if(parts[0]==="docs") return {view:"docs", doc:parts[1]||"getting-started"};
  return {view:"home"};
}
function applyRoute(scrollTop=true){
  const r=parseRoute();
  // Desktop-only product: the workspace route exists only in packaged builds.
  if(!window.LYNX_PACKAGED && r.view==="app"){ location.hash="#/"; return; }
  if(window.LYNX_PACKAGED && r.view!=="app"){ location.hash="#/app"; return; }
  const wasApp=currentView==="app";
  $$(".view").forEach(v=>{ const on=v.dataset.view===r.view; v.hidden=!on; v.classList.toggle("active",on); });
  if(r.view!=="app" && wasApp && window.LYNX && LYNX.ws) LYNX.ws.leave();
  currentView=r.view;
  $("#mobileMenu").classList.remove("open");
  if(r.view==="app"){
    if(window.LYNX && LYNX.ws) LYNX.ws.enter();
    if(pending.example){ const ex=pending.example; pending.example=null; setTimeout(()=>LYNX.ws.launchExample(ex),80); }
    else if(pending.template){ const k=pending.template; pending.template=null; setTimeout(()=>LYNX.ws.applyTemplate(k),80); }
  } else if(r.view==="docs"){
    activateDoc(r.doc);
  }
  if(scrollTop) window.scrollTo({top:0});
  observeReveals();
}
window.addEventListener("hashchange",()=>applyRoute(true));

function gotoExample(ex){
  if(window.LYNX_PACKAGED){ pending.example=ex; applyRoute(false); }
  else { toast("Examples open in the desktop app — download Lynx to try them."); openModalById("downloadModal"); }
}
function gotoTemplate(key){
  if(window.LYNX_PACKAGED){ pending.template=key; applyRoute(false); }
  else { toast("Templates live in the desktop app — download Lynx to use them."); openModalById("downloadModal"); }
}

/* ---------- reveal ---------- */
let revealObs=null;
function observeReveals(){
  if(!("IntersectionObserver" in window)){ $$(".reveal").forEach(e=>e.classList.add("in")); return; }
  if(!revealObs) revealObs=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add("in"); revealObs.unobserve(e.target);} }),{threshold:.08});
  $$(".reveal:not(.in)").forEach(e=>revealObs.observe(e));
}

/* ---------- marquee ---------- */
function renderMarquee(){
  const featured=["openai","anthropic","google","xai","deepseek","openrouter","groq","mistral","together","fireworks","cerebras","cohere","moonshot","qwen","opencode-zen","huggingface","cloudflare","perplexity","ollama","pollinations"];
  const display={moonshot:"Kimi (Moonshot)", google:"Google Gemini", pollinations:"Pollinations · free"};
  const byId={}; LYNX.providers.forEach(p=>{ byId[p.id]=p; });
  const item=(id)=>{
    const p=byId[id]; if(!p) return "";
    const label=display[id]||p.name;
    return '<span class="mq-item"><img src="assets/providers/'+id+'.png" alt="'+esc(label)+' logo" onerror="this.remove()">'+esc(label)+"</span>";
  };
  const html=featured.map(item).join("");
  $("#providerMarquee").innerHTML=html+html;
}

/* ---------- hero demo cycler ---------- */
const DEMOS=[
  { counter:"01 / 03 — Frontend build", prompt:"Build a landing page for “Northwind Roasters” with hero, features and FAQ.",
    reply:"Writing a premium, minimal landing page — hero, features, FAQ accordion and a signup form. Then I’ll verify the build.",
    steps:[["≣","list_files","root"],["✎","write_file","index.html"],["✎","write_file","styles.css"],["›_","run_shell","npm run build"]] },
  { counter:"02 / 03 — Game build", prompt:"Make a snake game with score saved in local storage.",
    reply:"Canvas board, WASD + arrows, pause on Space. Best score persists locally — full reset and restart included.",
    steps:[["≣","list_files","root"],["✎","write_file","index.html"],["✎","write_file","app.js"],["›_","run_shell","ls"]] },
  { counter:"03 / 03 — Backend build", prompt:"Create a zero-dependency Node REST API for items with tests.",
    reply:"HTTP server, CRUD routes and a node:test suite. Export the .zip and run npm run dev — no dependencies to install.",
    steps:[["≣","list_files","root"],["✎","write_file","src/server.js"],["✎","write_file","test/api.test.js"],["›_","run_shell","npm test"]] },
];
let demoIdx=0, demoTimer=null;
function showDemo(i){
  demoIdx=i; const d=DEMOS[i];
  $("#demoPromptText").textContent=d.prompt;
  $("#demoReply").textContent=d.reply;
  $("#demoCounter").textContent=d.counter;
  $$(".demo-dot").forEach((b,j)=>b.classList.toggle("active",j===i));
  const wrap=$("#demoSteps");
  wrap.innerHTML=d.steps.map((s,j)=>'<div class="demo-step'+(j===0?" active":"")+'"><span class="ds-ico">'+s[0]+'</span><span>'+s[1]+'</span><em>'+esc(s[2])+'</em><b class="'+(j===0?"ds-run":"")+'">'+(j===0?"running":"queued")+'</b></div>').join("");
  const steps=$$(".demo-step",wrap);
  steps.forEach((el,j)=>{
    setTimeout(()=>{ steps.forEach((x,k)=>{ x.classList.toggle("active",k===j); x.classList.toggle("shown",k<=j); const b=x.querySelector("b"); if(b){ b.textContent=k<j?"done":k===j?"running":"queued"; b.className=k<j?"ds-done":k===j?"ds-run":""; } }); }, 500+j*950);
  });
}
function startDemoCycle(){
  clearInterval(demoTimer);
  demoTimer=setInterval(()=>{ if(currentView!=="home") return; showDemo((demoIdx+1)%DEMOS.length); },5200);
}

/* ---------- loop section ---------- */
const LOOP={
  observe:{ title:"Observe — ground in the real project", body:"Before writing a line, the agent lists your files, reads the relevant sources, and greps for symbols. No stale assumptions, no invented APIs.", tools:["list_files","read_file","grep_files"] },
  plan:{ title:"Plan — propose before you pay", body:"In Plan mode the agent is structurally read-only: it investigates, then ends with a concrete plan — files to touch, approach, risks. Approve it, flip to Build, and say “go ahead”.", tools:["Plan mode","no writes","diff preview"] },
  act:{ title:"Act — small, reviewable edits", body:"Writes and shell commands run as tools, one diff at a time. You approve each change (or auto-allow per session), so the agent can’t quietly rewrite your repo.", tools:["write_file","edit_file","run_shell","delete_file"] },
  verify:{ title:"Verify — prove it works", body:"Finally the agent checks its own work: builds, tests, or a preview pass — and reports what passed, what didn’t, and what changed. Honest summaries, every time.", tools:["npm run build","npm test","live preview"] },
};
function showLoop(key){
  $$(".loop-step").forEach(b=>b.classList.toggle("active",b.dataset.loopstep===key));
  const d=LOOP[key];
  $("#loopPanel").innerHTML="<h3>"+d.title+"</h3><p>"+d.body+'</p><div class="loop-tools">'+d.tools.map(t=>"<span>"+esc(t)+"</span>").join("")+"</div>";
}

/* ---------- builder tabs ---------- */
const BUILDERS={
  fullstack:{ title:"Full-stack developer", body:"Build production-ready applications with confidence — thoroughly designed artifacts, comprehensive verification, and diffs you can review like a pull request.", cta:["api","See the API example"], visual:["$ lynx run \"add billing webhooks\"","<span class=bv-dim>≣ read_file&nbsp;&nbsp;src/server.js</span>","✎ edit_file&nbsp;&nbsp;src/billing.js","›_ npm test&nbsp;&nbsp;<b>✓ 6 passed</b>"] },
  frontend:{ title:"Frontend developer", body:"Streamline UX development with browser-in-the-loop agents. HTML previews update as the agent edits, so design iterations are visual, not imagined.", cta:["landing","Open the landing example"], visual:["$ lynx run \"redesign the hero\"","✎ write_file&nbsp;index.html","✎ write_file&nbsp;styles.css","◉ preview&nbsp;&nbsp;<b>live</b> <span class=bv-dim>· desktop / mobile</span>"] },
  enterprise:{ title:"Enterprise developer", body:"Empower the next era of enterprise builders: custom OpenAI-compatible endpoints (Azure included), permission policies per project, and MCP-connected internal tools.", cta:["migrate","See the migration workflow"], visual:["provider&nbsp;&nbsp;azure-openai (your tenant)","policy&nbsp;&nbsp;&nbsp;&nbsp;ask-before-write","mcp&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;internal-docs ✓ connected"] },
  hobbyist:{ title:"Vibe coder", body:"No install, no setup, no key required to start. Import anything, describe the thing in your head, watch it appear — then export and ship it.", cta:["snake","Build a game in 30 seconds"], visual:["prompt&nbsp;&nbsp;\"make a snake game\"","✎ write_file&nbsp;app.js","›_ ls&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>✓ verified</b>","◉ preview&nbsp;&nbsp;<b>playable</b>"] },
};
function showBuilder(key){
  $$(".builder-tab").forEach(b=>b.classList.toggle("active",b.dataset.builder===key));
  const d=BUILDERS[key];
  $("#builderPanel").innerHTML='<div class="builder-text"><h3>'+d.title+'</h3><p>'+d.body+'</p><button class="btn btn-dark" id="builderCta">'+d.cta[1]+'</button></div><div class="builder-visual">'+d.visual.map(l=>"<span>"+l+"</span>").join("")+"</div>";
  const ex=LYNX.examples.find(e=>e.id===d.cta[0]);
  $("#builderCta").onclick=()=>{ if(ex) gotoExample(ex); else if(window.LYNX_PACKAGED) location.hash="#/app"; else openModalById("downloadModal"); };
}

/* ---------- examples ---------- */
function exampleCard(ex){
  let preview="";
  try{
    const files=LYNX.templates[ex.template].files();
    if(files["index.html"]){
      const v=new LYNX.VFS(files);
      preview='<iframe title="'+esc(ex.title)+' preview" loading="lazy" sandbox="allow-scripts allow-same-origin" srcdoc="'+esc(LYNX.bundlePreview(v,"index.html"))+'"></iframe>';
    } else preview='<div class="ex-fallback">&lt;/&gt;<br>'+esc(ex.template)+' project<br><span style="opacity:.6">opens in workspace → preview &amp; agent</span></div>';
  }catch(e){ preview='<div class="ex-fallback">Open in Lynx →</div>'; }
  return '<article class="example-card" data-cat="'+esc(ex.cat)+'"><div class="example-preview">'+preview+'</div><div class="example-body"><span class="example-cat">'+esc(ex.cat)+'</span><h3>'+esc(ex.title)+'</h3><p>'+esc(ex.desc)+'</p><button class="btn btn-outline btn-sm example-open" data-ex="'+ex.id+'">Open in Lynx →</button></div></article>';
}
function renderExamples(){
  const grid=$("#exampleGrid"); if(grid) grid.innerHTML=LYNX.examples.map(exampleCard).join("");
  const home=$("#homeExamples"); if(home) home.innerHTML=LYNX.examples.slice(0,4).map(exampleCard).join("");
  $$(".example-open").forEach(b=>b.onclick=()=>{ const ex=LYNX.examples.find(e=>e.id===b.dataset.ex); if(ex) gotoExample(ex); });
}
function setExampleFilter(f){
  $$(".filter-chip").forEach(c=>c.classList.toggle("active",c.dataset.filter===f));
  $$("#exampleGrid .example-card").forEach(card=>{ card.style.display=(f==="all"||card.dataset.cat===f)?"":"none"; });
}

/* ---------- blog ---------- */
function renderBlog(){
  const g=$("#blogGrid"); if(!g) return;
  g.innerHTML=LYNX.blog.map((b,i)=>'<button class="blog-card" data-blog="'+i+'"><span class="blog-thumb">'+esc(b.tag.toUpperCase())+' · LYNX</span><h3>'+esc(b.title)+'</h3><p>'+esc(b.excerpt)+'</p><span class="blog-meta"><span class="tag">'+esc(b.tag)+'</span><span>'+esc(b.date)+'</span><span>Read →</span></span></button>').join("");
  $$(".blog-card").forEach(c=>c.onclick=()=>{ const b=LYNX.blog[Number(c.dataset.blog)]; $("#blogTitle").textContent=b.title; $("#blogMeta").textContent=b.tag+" · "+b.date; $("#blogBody").innerHTML=b.body; openModalById("blogModal"); });
}

/* ---------- docs ---------- */
const DOC_FLAT=[];
LYNX.docsNav.forEach(g=>g.items.forEach(it=>DOC_FLAT.push({group:g.group,id:it[0],title:it[1]})));
function renderDocsNav(){
  const nav=$("#docsNav");
  nav.innerHTML=LYNX.docsNav.map(g=>'<div class="doc-group" data-group="'+esc(g.group)+'"><h5>'+esc(g.group)+'</h5>'+g.items.map(it=>'<a href="#/docs/'+it[0]+'" data-doclink="'+it[0]+'">'+esc(it[1])+'</a>').join("")+"</div>").join("");
}
function activateDoc(id){
  if(!DOC_FLAT.find(d=>d.id===id)) id="getting-started";
  $$(".doc-article").forEach(a=>{ a.hidden=a.dataset.doc!==id; });
  $$("[data-doclink]").forEach(a=>a.classList.toggle("active",a.dataset.doclink===id));
  const idx=DOC_FLAT.findIndex(d=>d.id===id); const cur=DOC_FLAT[idx];
  $("#docCrumb").textContent="Docs / "+cur.group+" / "+cur.title;
  document.title=cur.title+" — Lynx Code Docs";
  const prev=DOC_FLAT[idx-1], next=DOC_FLAT[idx+1];
  $("#docsPrevNext").innerHTML=(prev?'<a href="#/docs/'+prev.id+'"><small>← Previous</small><strong>'+esc(prev.title)+'</strong></a>':'<span></span>')+(next?'<a class="pn-next" href="#/docs/'+next.id+'"><small>Next →</small><strong>'+esc(next.title)+'</strong></a>':'<span></span>');
  window.scrollTo({top:0});
}
function docsSearch(q){
  q=(q||"").toLowerCase();
  $$("#docsNav .doc-group").forEach(g=>{
    let any=false;
    $$("a",g).forEach(a=>{ const show=!q||a.textContent.toLowerCase().includes(q); a.style.display=show?"":"none"; if(show) any=true; });
    g.style.display=any?"":"none";
  });
}

/* ---------- downloads ---------- */
function downloadAsset(kind){
  const bash=(args)=>"#!/usr/bin/env bash\n# Lynx Code installer ("+args+")\nset -e\necho \"Installing Lynx Code CLI for "+args+"…\"\nnpm install -g @lynx/cli || curl -fsSL https://lynx.code/install | bash\necho \"✓ Lynx installed. Run: lynx open  (launches the desktop workspace)\"\n";
  const ps="# Lynx Code installer (Windows)\nWrite-Host \"Installing Lynx Code CLI…\"\nnpm install -g @lynx/cli\nWrite-Host \"✓ Run: lynx pair\"\n";
  const cfg=JSON.stringify({"$schema":"https://lynx.code/config.json","model":"openrouter/moonshotai/kimi-k2-instruct","default_agent":"build","permissions":"ask","mcp":{"servers":{}}},null,2);
  if(kind==="config"){ LYNX.downloadBlob(new Blob([cfg],{type:"application/json"}),"lynx.json"); toast("Downloaded starter lynx.json"); return; }
  if(kind==="windows"){ LYNX.downloadBlob(new Blob([ps],{type:"text/plain"}),"lynx-install.ps1"); }
  else { LYNX.downloadBlob(new Blob([bash(kind||"mac")],{type:"text/plain"}),"lynx-install.sh"); }
  toast("Installer script downloaded — review it, then run it.");
}

/* ---------- modals (global) ---------- */
function openModalById(id){ const m=$("#"+id); if(m){ m.classList.add("show"); document.body.classList.add("modal-open"); } }
function closeModalById(id){ const m=$("#"+id); if(m){ m.classList.remove("show"); if(!document.querySelector(".modal.show")) document.body.classList.remove("modal-open"); } }
function bindModals(){
  $$("[data-close-modal]").forEach(b=>{ b.onclick=()=>closeModalById(b.dataset.closeModal); });
  $$(".modal-backdrop").forEach(b=>{ b.onclick=()=>{ const m=b.closest(".modal"); if(m) closeModalById(m.id); }; });
  $$(".js-open-shortcuts").forEach(b=>b.onclick=()=>openModalById("shortcutsModal"));
  $$(".js-goto-app").forEach(b=>b.onclick=()=>gotoTemplate(b.dataset.template||"landing"));
  $$(".js-download").forEach(b=>b.onclick=()=>openModalById("downloadModal"));
  $$("[data-dl]").forEach(b=>b.onclick=()=>{ downloadAsset(b.dataset.dl); closeModalById("downloadModal"); });
  $$("[data-copy]").forEach(b=>b.onclick=async()=>{
    const text=b.dataset.copy;
    try{ await navigator.clipboard.writeText(text); }
    catch(e){ const ta=document.createElement("textarea"); ta.value=text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
    const old=b.textContent; b.textContent="Copied ✓"; setTimeout(()=>b.textContent=old,1400); toast("Copied to clipboard");
  });
}

/* ---------- boot ---------- */
function renderDocLogos(){
  const g=$("#docProviderLogos"); if(!g) return;
  g.innerHTML=LYNX.providers.filter(p=>!p.extended).map(p=>'<span class="doc-logo-tile"><img src="'+(p.id==="lynx-local"?"assets/lynx-icon.svg":"assets/providers/"+p.id+".png")+'" alt="'+esc(p.name)+' logo" loading="lazy" onerror="this.parentNode.classList.add(\'no-logo\')"><small>'+esc(p.name)+'</small></span>').join("");
}
/* ---------- DOOM CODE mode toggle ---------- */
const DOOM_KEY = "lynx.doomMode.v1";
function applyDoomMode(on, announce){
  document.body.classList.toggle("doom-mode", on);
  try { localStorage.setItem(DOOM_KEY, on ? "1" : "0"); } catch(e){}
  const stateEl = $("#doomToggleState"), textEl = $("#doomToggleText"), btn = $("#doomToggle");
  if (stateEl) stateEl.textContent = on ? "ON" : "OFF";
  if (textEl) textEl.textContent = on ? "LYNX CODE" : "DOOM CODE";
  if (btn) { btn.setAttribute("aria-pressed", on ? "true" : "false"); btn.title = on ? "Switch back to Lynx Code" : "Switch to DOOM CODE mode"; }
  document.querySelectorAll(".brand-name").forEach(el => {
    el.innerHTML = on ? 'DOOM<em>CODE</em>' : 'Lynx<em>Code</em>';
  });
  document.querySelectorAll(".brand-mark svg").forEach(svg => {
    const use = svg.querySelector("use");
    if (use) use.setAttribute("href", on ? "#doom-mask" : "#lynx-icon");
  });
  document.title = on ? "DOOM CODE — Avengers: Doomsday mode" : "Lynx Code — The agent-first coding workspace in your browser";
  if (announce) toast(on ? "☠ DOOM CODE mode engaged. Fear nothing — code everything." : "Back to Lynx Code.");
}
function initDoomToggle(){
  let saved = null;
  try { saved = localStorage.getItem(DOOM_KEY); } catch(e){}
  if (saved === "1") applyDoomMode(true, false);
  const flip = () => applyDoomMode(!document.body.classList.contains("doom-mode"), true);
  const btn = $("#doomToggle");
  if (btn) btn.onclick = flip;
  $$(".js-doom-toggle").forEach(b => b.onclick = () => { $("#mobileMenu")?.classList.remove("open"); flip(); });
}

/* ---------- Fire page: ember canvas + live dictation demo ---------- */
function initFireEmbers(){
  const cv=$("#fireEmbers"); if(!cv) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduced) return;
  const ctx=cv.getContext("2d");
  let W=0,H=0,raf=null,parts=[];
  const resize=()=>{
    const r=cv.parentElement.getBoundingClientRect();
    W=cv.width=Math.max(320,Math.floor(r.width));
    H=cv.height=Math.max(320,Math.floor(r.height));
  };
  const spawn=(init)=>{
    const x=Math.random()*W;
    return { x, y: init?Math.random()*H:H+10, r:.8+Math.random()*2.2,
      vy:.35+Math.random()*1.1, vx:(Math.random()-.5)*.5, life:0, max:260+Math.random()*320,
      hue: 18+Math.random()*26, drift:Math.random()*Math.PI*2 };
  };
  const seed=()=>{ parts=[]; const n=Math.min(110, Math.floor(W/12)); for(let i=0;i<n;i++) parts.push(spawn(true)); };
  const tick=()=>{
    if(currentView!=="fire"){ raf=null; return; }
    ctx.clearRect(0,0,W,H);
    for(const p of parts){
      p.life++;
      p.drift+=0.02;
      p.x+=p.vx+Math.sin(p.drift)*0.35;
      p.y-=p.vy;
      const fade=Math.min(1,p.life/40)*Math.max(0,1-p.life/p.max);
      if(p.y<-12||p.life>p.max){ Object.assign(p, spawn(false)); continue; }
      const grad=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*4);
      grad.addColorStop(0,"hsla("+p.hue+",100%,"+(62+Math.sin(p.drift*3)*10)+"%,"+(0.85*fade)+")");
      grad.addColorStop(1,"hsla("+p.hue+",100%,50%,0)");
      ctx.fillStyle=grad;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r*4,0,Math.PI*2); ctx.fill();
    }
    raf=requestAnimationFrame(tick);
  };
  const start=()=>{ if(!raf){ resize(); seed(); raf=requestAnimationFrame(tick); } };
  new IntersectionObserver((es)=>{ (es[0].isIntersecting?start:()=>{ if(raf){cancelAnimationFrame(raf); raf=null;} })(); },{threshold:.05}).observe(cv);
  window.addEventListener("resize",()=>{ resize(); seed(); });
}

function initFirePage(){
  const micBtn=$("#fireMicBtn"); if(!micBtn) return;
  const tx=$("#fireTranscript"), hint=$("#fireHint"), wpmEl=$("#fireWpm"), modeEl=$("#fireModeLabel");
  let sess=null, listening=false, finalText="", startTs=0, interimText="";
  const render=()=>{
    const clean=LYNX.fireClean(finalText + interimText);
    tx.innerHTML = clean
      ? '<span class="fire-final">'+esc(clean)+'</span>'+(interimText?' <span class="fire-heard">'+esc(LYNX.fireClean(interimText))+'</span>':"")
      : '<span class="fire-empty">Press the flame and talk — your words land here, cleaned up like a prompt.</span>';
    if(listening && startTs){
      const mins=(Date.now()-startTs)/60000;
      const words=clean.split(/\s+/).filter(Boolean).length;
      wpmEl.textContent = words>2 ? Math.round(words/Math.max(mins,0.01))+" wpm" : "";
    } else wpmEl.textContent="";
  };
  const setUI=(on)=>{
    micBtn.classList.toggle("listening", on);
    micBtn.innerHTML = on ? '<span style="font-size:20px;font-weight:800;color:#ffb37a">■</span>' : '<img class="fire-mic-img" src="assets/fire-logo.png" alt="" draggable="false">';
    micBtn.setAttribute("aria-label", on ? "Stop Fire dictation" : "Start Fire dictation");
    hint.textContent = on ? "Listening… talk naturally. Click to stop." : "Hold nothing — just talk. Click to stop.";
  };
  modeEl.textContent = LYNX.fireMode()==="none" ? "Desktop app recommended" : LYNX.fireMode()==="desktop" ? "Desktop engine" : "Web Speech API";
  micBtn.onclick=()=>{
    if(listening){ sess && sess.stop(); listening=false; setUI(false); render(); return; }
    if(!LYNX.fireSupported()){
      toast("Speech recognition needs Chrome/Edge on the web — or use Fire in the Lynx desktop app.");
      hint.textContent = "Not supported in this browser — desktop app recommended.";
      return;
    }
    finalText=""; interimText=""; startTs=Date.now();
    sess=LYNX.fireSession({
      onPartial:(t)=>{ interimText=t; render(); },
      onFinal:(t)=>{ finalText=(finalText?finalText.replace(/\s+$/,"")+" ":"")+t; interimText=""; render(); },
      onState:(st,err)=>{
        if(st==="listening"){ listening=true; setUI(true); render(); }
        if(st==="stopped"){ listening=false; setUI(false); render(); }
        if(st==="error"){ listening=false; setUI(false); hint.textContent=err||"Dictation error."; render(); }
      }
    });
    sess.start();
  };
  const sendBtn=$("#fireSendBtn");
  if(sendBtn) sendBtn.onclick=()=>{
    const clean=LYNX.fireClean(finalText + interimText);
    if(!clean){ toast("Dictate something first — hit the flame and talk."); return; }
    if(window.LYNX && LYNX.ws && LYNX.ws.setPrompt){
      location.hash="#/app";
      setTimeout(()=>{ try{ LYNX.ws.setPrompt(clean); }catch(e){} }, 350);
      toast("Sent to the desktop workspace — press Send when ready.");
    }
  };
}

/* ---------- Liquid Glass: gooey nav blob (smooth-union merge, spring physics) ---------- */
function initLiquidNav(){
  const nav=document.querySelector(".main-nav");
  if(!nav || !document.querySelector("#lynx-goo")) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  nav.classList.add("liquid-active");
  nav.style.position="relative";
  const layer=document.createElement("div");
  layer.className="liquid-nav"; layer.setAttribute("aria-hidden","true");
  nav.insertBefore(layer, nav.firstChild);
  const mk=()=>{ const b=document.createElement("div"); b.className="liquid-blob"; layer.appendChild(b); return b; };
  const stay=mk(), neck=mk();
  const items=$$(".main-nav > .nav-link, .main-nav > .nav-item > .nav-link");
  let cur={x:0,w:0}, tgt=null, raf=null, lastT=performance.now();
  const apply=()=>{
    const {x,w}=cur;
    stay.style.left=x+"px"; stay.style.width=w+"px";
  };
  const step=(t)=>{
    const dt=Math.min(50, t-lastT)/16.666; lastT=t;
    if(!tgt){ raf=null; return; }
    const k=1-Math.pow(0.0001, dt/60); // critically-damped-ish smoothing
    const gap=tgt.x-cur.x, dw=tgt.w-cur.w;
    cur.x+=gap*k; cur.w+=dw*k;
    // neck stretches between previous rest and target while travelling (liquid merge)
    const midX=Math.min(cur.x,tgt.x), endX=Math.max(cur.x+cur.w,tgt.x+tgt.w);
    neck.style.left=midX+"px"; neck.style.width=Math.max(0,endX-midX)+"px";
    apply();
    if(Math.abs(gap)<0.6 && Math.abs(dw)<0.6){ cur={...tgt}; neck.style.width=tgt.w+"px"; neck.style.left=tgt.x+"px"; apply(); raf=null; return; }
    raf=requestAnimationFrame(step);
  };
  const go=(el)=>{
    if(!el) return;
    const nr=nav.getBoundingClientRect(), r=el.getBoundingClientRect();
    tgt={x:r.left-nr.left, w:r.width};
    stay.classList.add("on"); neck.classList.add("on");
    if(reduced){ cur={...tgt}; apply(); neck.style.left=tgt.x+"px"; neck.style.width=tgt.w+"px"; return; }
    if(!raf){ lastT=performance.now(); raf=requestAnimationFrame(step); }
  };
  const hide=()=>{ stay.classList.remove("on"); neck.classList.remove("on"); };
  items.forEach(el=>{
    el.addEventListener("mouseenter",()=>go(el));
    el.addEventListener("focus",()=>go(el));
    el.addEventListener("click",()=>go(el));
  });
  nav.addEventListener("mouseleave",hide);
  nav.addEventListener("focusout",(e)=>{ if(!nav.contains(e.relatedTarget)) hide(); });
  window.addEventListener("resize",()=>{ const a=items.find(el=>el.matches(":hover")); if(a) go(a); });
}

function boot(){
  if(window.LYNX_PACKAGED) document.body.classList.add("packaged");
  renderMarquee(); renderExamples(); renderBlog(); renderDocsNav(); renderDocLogos();
  showLoop("observe"); showBuilder("fullstack");
  showDemo(0); startDemoCycle();
  $$(".demo-dot").forEach(b=>b.onclick=()=>showDemo(Number(b.dataset.demo)));
  $$(".loop-step").forEach(b=>b.onclick=()=>showLoop(b.dataset.loopstep));
  $$(".builder-tab").forEach(b=>b.onclick=()=>showBuilder(b.dataset.builder));
  $$(".filter-chip").forEach(c=>c.onclick=()=>setExampleFilter(c.dataset.filter));
  $("#mobileMenuBtn").onclick=()=>{ const m=$("#mobileMenu"); const open=m.classList.toggle("open"); $("#mobileMenuBtn").setAttribute("aria-expanded",open); };
  const docsSearchEl=$("#docsSearch");
  if(docsSearchEl) docsSearchEl.addEventListener("input",e=>docsSearch(e.target.value));
  document.addEventListener("keydown",(e)=>{
    if(e.key==="/" && currentView==="docs" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){ e.preventDefault(); docsSearchEl && docsSearchEl.focus(); }
    if(e.key==="Escape"){ $$(".modal.show").forEach(m=>m.classList.remove("show")); document.body.classList.remove("modal-open"); }
  });
  const cfgBtn=$("#docDownloadConfig"); if(cfgBtn) cfgBtn.onclick=()=>downloadAsset("config");
  const news=$("#newsForm");
  if(news) news.addEventListener("submit",(e)=>{
    e.preventDefault();
    const email=$("#newsEmail").value.trim(); if(!email) return;
    const list=LYNX.LS.get("lynx.newsletter.v1",[]); list.push({email,at:new Date().toISOString()}); LYNX.LS.set("lynx.newsletter.v1",list);
    news.innerHTML='<span style="color:#fff;font-weight:600">✓ You’re on the list — welcome aboard.</span>';
    toast("Subscribed. Welcome to Lynx updates.");
  });
  $$("[data-goto-compare]").forEach(b=>b.onclick=(e)=>{
    e.preventDefault();
    $("#mobileMenu").classList.remove("open");
    const go=()=>{ const el=$("#compare"); if(el) window.scrollTo({top: el.getBoundingClientRect().top + window.scrollY - 84, behavior:"instant"}); };
    if(currentView!=="home"){ location.hash="#/"; setTimeout(go,150); } else go();
  });
  $$("[data-glassdemo]").forEach(b=>b.onclick=()=>{
    $$("[data-glassdemo]").forEach(x=>x.classList.toggle("on",x===b));
    const mode=b.dataset.glassdemo;
    const chat=$(".demo-chat"), code=$(".demo-code");
    if(mode==="live"){ if(chat) chat.style.display=""; if(code) code.style.display=""; }
    if(mode==="code"){ if(chat) chat.style.display="none"; if(code){ code.style.display=""; code.style.gridColumn="1 / -1"; } }
    if(mode==="preview"){ if(code) code.style.display="none"; if(chat){ chat.style.display=""; chat.style.gridColumn="1 / -1"; } }
    if(mode!=="code" && code) code.style.gridColumn="";
    if(mode!=="preview" && chat) chat.style.gridColumn="";
  });
  initFirePage(); initFireEmbers(); initDoomToggle();
  bindModals();
  initLiquidNav();
  applyRoute(false);
  observeReveals();
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot); else boot();
})();

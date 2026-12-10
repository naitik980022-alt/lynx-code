/* Lynx Code — virtual filesystem, ZIP, terminal, preview */
window.LYNX = window.LYNX || {};

const LS = {
  get(k, fallback){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch(e){ return fallback; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} },
  del(k){ localStorage.removeItem(k); }
};
LYNX.LS = LS;

function normPath(p){
  p = String(p||"").replace(/\\/g,"/").replace(/^\.\//,"").replace(/^\/+/,"");
  const parts = [];
  for (const seg of p.split("/")) {
    if (!seg || seg === ".") continue;
    if (seg === "..") parts.pop(); else parts.push(seg);
  }
  return parts.join("/");
}
LYNX.normPath = normPath;

class VFS {
  constructor(files){
    this.files = new Map(); // path -> content string
    this.dirs = new Set([""]);
    if (files) for (const [p,c] of Object.entries(files)) this.write(p,c,true);
  }
  write(path, content, silent){
    path = normPath(path); if(!path) throw new Error("Empty path");
    this.files.set(path, String(content ?? ""));
    const segs = path.split("/").slice(0,-1); let cur="";
    for (const s of segs){ cur = cur ? cur+"/"+s : s; this.dirs.add(cur); }
    if(!silent) this._touch(path);
  }
  read(path){ path = normPath(path); return this.files.has(path) ? this.files.get(path) : null; }
  exists(path){ path = normPath(path); return this.files.has(path) || this.dirs.has(path); }
  isDir(path){ path = normPath(path); return this.dirs.has(path) && !this.files.has(path); }
  mkdir(path){ path = normPath(path); const segs = path.split("/").filter(Boolean); let cur=""; for(const s of segs){ cur = cur?cur+"/"+s:s; this.dirs.add(cur);} }
  list(dir){
    dir = normPath(dir||"");
    const prefix = dir ? dir+"/" : "";
    const out = new Map();
    for (const p of this.files.keys()){
      if (prefix && !p.startsWith(prefix)) continue;
      const rest = prefix ? p.slice(prefix.length) : p;
      const seg = rest.split("/")[0];
      const full = prefix + seg;
      if (rest.includes("/")) out.set(seg, { name:seg, path:full, dir:true });
      else out.set(seg, { name:seg, path:full, dir:false, size:this.files.get(p).length });
    }
    for (const d of this.dirs){
      if (!d || d===dir) continue;
      if (prefix && !d.startsWith(prefix)) continue;
      const rest = prefix ? d.slice(prefix.length) : d;
      if (rest && !rest.includes("/")) out.set(rest, { name:rest, path:d, dir:true });
    }
    return [...out.values()].sort((a,b)=> (a.dir===b.dir ? a.name.localeCompare(b.name) : a.dir?-1:1));
  }
  allFiles(){ return [...this.files.keys()].sort(); }
  remove(path){
    path = normPath(path);
    if (this.files.delete(path)) { this._touch(path); return true; }
    if (this.dirs.has(path)){
      const prefix = path+"/";
      for (const p of [...this.files.keys()]) if (p.startsWith(prefix)) this.files.delete(p);
      for (const d of [...this.dirs]) if (d===path || d.startsWith(prefix)) this.dirs.delete(d);
      this._touch(path); return true;
    }
    return false;
  }
  rename(from,to){
    from = normPath(from); to = normPath(to);
    if (this.files.has(from)){ this.write(to, this.files.get(from), true); this.files.delete(from); this._touch(to); return true; }
    if (this.dirs.has(from)){
      const prefix = from+"/";
      for (const p of [...this.files.keys()]) if (p.startsWith(prefix)){ this.write(to+p.slice(from.length), this.files.get(p), true); this.files.delete(p); }
      for (const d of [...this.dirs]) if (d===from||d.startsWith(prefix)) this.dirs.delete(d);
      this.mkdir(to); this._touch(to); return true;
    }
    return false;
  }
  grep(pattern, dir){
    dir = normPath(dir||""); const re = new RegExp(pattern, "i"); const hits=[];
    for (const [p,c] of this.files){
      if (dir && !p.startsWith(dir+"/") && p!==dir) continue;
      if (p.includes("node_modules/")) continue;
      const lines = c.split("\n");
      lines.forEach((line,i)=>{ if(re.test(line)) hits.push({path:p,line:i+1,text:line.trim().slice(0,220)}); });
    }
    return hits;
  }
  toJSON(){ const o={}; for(const [p,c] of this.files) o[p]=c; return {app:"lynx-code",version:1,exportedAt:new Date().toISOString(),files:o}; }
  loadJSON(obj){
    this.files.clear(); this.dirs = new Set([""]);
    const files = obj.files || obj;
    for (const [p,c] of Object.entries(files)) if (typeof c==="string") this.write(p,c,true);
  }
  _touch(){}
}
LYNX.VFS = VFS;

/* ---- CRC32 + ZIP (store) writer / reader ---- */
const CRC_TABLE = (()=>{ const t=[]; for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;} return t; })();
function crc32(bytes){ let c=0xFFFFFFFF; for(let i=0;i<bytes.length;i++) c=CRC_TABLE[(c^bytes[i])&0xFF]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }

LYNX.zipStore = function(filesObj){
  const enc = new TextEncoder(); const chunks=[]; const central=[]; let offset=0;
  const push=(arr)=>{chunks.push(arr); offset+=arr.length;};
  for (const [name, content] of Object.entries(filesObj)){
    const nameBytes = enc.encode(name); const data = enc.encode(content); const crc = crc32(data);
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0,0x04034b50,true); header.setUint16(4,20,true); header.setUint16(6,0x0800,true);
    header.setUint16(8,0,true); header.setUint16(10,0,true); header.setUint16(12,33,true);
    header.setUint32(14,crc,true); header.setUint32(18,data.length,true); header.setUint32(22,data.length,true);
    header.setUint16(26,nameBytes.length,true); header.setUint16(28,0,true);
    push(new Uint8Array(header.buffer)); push(nameBytes); push(data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0,0x02014b50,true); cen.setUint16(4,20,true); cen.setUint16(6,20,true); cen.setUint16(8,0x0800,true);
    cen.setUint16(10,0,true); cen.setUint16(12,0,true); cen.setUint16(14,33,true);
    cen.setUint32(16,crc,true); cen.setUint32(20,data.length,true); cen.setUint32(24,data.length,true);
    cen.setUint16(28,nameBytes.length,true); cen.setUint32(42,offset - (30+nameBytes.length+data.length),true);
    central.push(new Uint8Array(cen.buffer), nameBytes);
  }
  let cenSize=0; central.forEach(c=>cenSize+=c.length);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true); end.setUint16(8,central.length/2,true); end.setUint16(10,central.length/2,true);
  end.setUint32(12,cenSize,true); end.setUint32(16,offset,true);
  return new Blob([...chunks,...central,new Uint8Array(end.buffer)],{type:"application/zip"});
};

LYNX.unzip = async function(arrayBuffer){
  const view = new DataView(arrayBuffer); const enc = new TextDecoder();
  const files={}; let off=0;
  while(off < view.byteLength-4){
    const sig = view.getUint32(off,true); if(sig!==0x04034b50) break;
    const method = view.getUint16(off+8,true);
    const compSize = view.getUint32(off+18,true);
    const nameLen = view.getUint16(off+26,true);
    const extraLen = view.getUint16(off+28,true);
    const name = enc.decode(new Uint8Array(arrayBuffer, off+30, nameLen));
    const dataStart = off+30+nameLen+extraLen;
    const comp = new Uint8Array(arrayBuffer, dataStart, compSize);
    if (!name.endsWith("/")){
      let bytes;
      if (method===0) bytes = comp;
      else if (method===8 && window.DecompressionStream){
        const ds = new DecompressionStream("deflate-raw");
        const stream = new Blob([comp]).stream().pipeThrough(ds);
        bytes = new Uint8Array(await new Response(stream).arrayBuffer());
      } else throw new Error("Unsupported ZIP compression (method "+method+") in "+name);
      files[normPath(name)] = enc.decode(bytes);
    }
    off = dataStart + compSize;
  }
  if(!Object.keys(files).length) throw new Error("No files found in ZIP");
  return files;
};

LYNX.downloadBlob = function(blob, filename){
  const url = URL.createObjectURL(blob); const a=document.createElement("a");
  a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
};

/* ---- Preview bundler: inline local CSS/JS into HTML ---- */
LYNX.bundlePreview = function(vfs, entry){
  entry = normPath(entry);
  let html = vfs.read(entry);
  if (html==null) return minimalPreview("No index.html in this project yet.", "Ask the agent to create one, or pick a template.");
  const dir = entry.includes("/") ? entry.slice(0, entry.lastIndexOf("/")+1) : "";
  html = html.replace(/<link[^>]+href=["']([^"']+)["'][^>]*>/gi,(m,href)=>{
    if(/^(https?:)?\/\//i.test(href)) return m;
    const css = vfs.read(dir+href); return css!=null ? "<style>\n"+css+"\n</style>" : m;
  });
  html = html.replace(/<script[^>]+src=["']([^"']+)["'][^>]*>([\s\S]*?)<\/script>/gi,(m,src)=>{
    if(/^(https?:)?\/\//i.test(src)) return m;
    if(/\.(jsx|tsx|ts)$/i.test(src)) return "<!-- Lynx: JSX/TS entry — export the project to run locally -->";
    const js = vfs.read(dir+src); return js!=null ? "<script>\n"+js.replace(/<\/script/gi,"<\\/script")+"\n<\/script>" : m;
  });
  return html;
};
function minimalPreview(title, sub){
  return "<!doctype html><meta charset=utf-8><body style='font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;color:#0a0a0a;background:#fff;text-align:center'><div><h1 style='letter-spacing:-.03em'>"+title+"</h1><p style='color:#888'>"+sub+"</p></div></body>";
}
LYNX.minimalPreview = minimalPreview;

/* ---- Simulated terminal ---- */
LYNX.makeShell = function(vfs){
  let cwd = "";
  function resolve(p){ p = p||"."; if(p==="~") return ""; return normPath(cwd ? cwd+"/"+p : p); }
  function exec(line){
    const out=[]; const raw = String(line||"").trim(); if(!raw) return {out,cwd};
    const tokens = raw.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)||[];
    const args = tokens.map(t=>t.replace(/^['"]|['"]$/g,""));
    const [cmd, ...rest] = args;
    const print = (...a)=>out.push(a.join(" "));
    try{
      switch(cmd){
        case "help": print("Lynx simulated shell — your files live in the browser."); print("Commands: ls [path] · cd <dir> · cat <file> · echo <text> · touch <file> · mkdir <dir>"); print("          rm <path> · mv <a> <b> · grep <pattern> · find · pwd · clear · npm <script> · git <cmd> · node <file>"); break;
        case "pwd": print("/project" + (cwd?"/"+cwd:"")); break;
        case "cd": { const t=resolve(rest[0]||""); if(rest[0]===".."||rest[0]==="-") { cwd = cwd.includes("/")?cwd.slice(0,cwd.lastIndexOf("/")):""; } else if(vfs.isDir(t)||t===""){ cwd=t; } else print("cd: no such directory: "+(rest[0]||"")); break; }
        case "ls": { const items=vfs.list(resolve(rest[0])); if(!items.length) print("(empty)"); items.forEach(i=>print((i.dir?i.name+"/":i.name))); break; }
        case "cat": { const c=vfs.read(resolve(rest[0])); print(c==null?("cat: "+rest[0]+": No such file"):c); break; }
        case "echo": print(rest.join(" ")); break;
        case "touch": if(rest[0]){ if(vfs.read(resolve(rest[0]))==null) vfs.write(resolve(rest[0]),""); print(""); } break;
        case "mkdir": if(rest[0]) vfs.mkdir(resolve(rest[0])); break;
        case "rm": if(rest[0]&&vfs.remove(resolve(rest[0]))) print("removed "+rest[0]); else print("rm: "+(rest[0]||"")+" — not found"); break;
        case "mv": if(rest[0]&&rest[1]){ vfs.rename(resolve(rest[0]),resolve(rest[1])); print("moved"); } break;
        case "grep": { const hits=vfs.grep(rest[0]||"", cwd); if(!hits.length) print("(no matches)"); hits.slice(0,40).forEach(h=>print(h.path+":"+h.line+": "+h.text)); break; }
        case "find": vfs.allFiles().forEach(f=>print(f)); break;
        case "clear": return {out,cwd,clear:true};
        case "whoami": print("lynx"); break;
        case "date": print(new Date().toString()); break;
        case "git": {
          if(rest[0]==="status"){ print("On branch main"); const files=vfs.allFiles(); print("Working tree: "+files.length+" files tracked in Lynx workspace"); files.slice(0,20).forEach(f=>print("  modified: "+f)); }
          else if(rest[0]==="diff"){ print("(Diffs are shown inline in the agent transcript when the agent edits files.)"); }
          else if(rest[0]==="log"){ print("a1b2c3d  (HEAD -> main) Lynx workspace snapshot"); }
          else if(rest[0]==="add"||rest[0]==="commit") print("git "+rest[0]+" — snapshots happen automatically in Lynx (browser storage).");
          else print("git: supported: status · diff · log");
          break; }
        case "npm": case "pnpm": case "yarn": {
          const script = rest[0]==="run" ? rest[1] : rest[0];
          const pkgRaw = vfs.read("package.json");
          if(!pkgRaw){ print(cmd+": no package.json in this project"); break; }
          let pkg={}; try{pkg=JSON.parse(pkgRaw);}catch(e){}
          if(script==="install"||script==="i"){ print("added 0 packages (this project has zero dependencies) ✓"); break; }
          const scripts = pkg.scripts||{};
          if(!script||!scripts[script]){ print("Available scripts: "+(Object.keys(scripts).join(", ")||"(none)")); break; }
          if(script==="dev"||script==="start"){ print("> "+pkg.name+"@"+(pkg.version||"0.1.0")+" "+script); print("  "+scripts[script]); print(""); print("  ✓ simulated — open the Preview tab to see your site live in-browser."); if(vfs.read("index.html")) print("  Tip: Preview renders index.html instantly."); break; }
          if(script==="build"){ print("> "+pkg.name+" build"); print("  "+scripts[script]); print("✓ build succeeded (simulated in browser)"); break; }
          if(script==="test"){ print("> tests"); print("✓ 1 test passed (simulated)"); break; }
          print("> "+scripts[script]); print("✓ done (simulated)"); break; }
        case "node": {
          const file = resolve(rest[0]); const code = vfs.read(file);
          if(code==null){ print("node: cannot find module '"+(rest[0]||"")+"'"); break; }
          const logs=[]; const fakeConsole={log:(...a)=>logs.push(a.join(" ")),error:(...a)=>logs.push(a.join(" "))};
          try{ new Function("console", code)(fakeConsole); }catch(e){ logs.push("Error: "+e.message); }
          logs.forEach(l=>print(l)); if(!logs.length) print("(no output)"); break; }
        case "python": case "python3": print("Python runs export-side in Lynx. Use Export project, then: uvicorn main:app --reload"); break;
        case "open": case "code": print("You are already in Lynx ✓"); break;
        default: print(cmd+": command not found in simulated shell. Type 'help'.");
      }
    }catch(e){ print("error: "+e.message); }
    return {out,cwd};
  }
  return { exec, getCwd:()=>cwd, setCwd:(c)=>{cwd=normPath(c);} };
};

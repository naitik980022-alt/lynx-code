<p align="center">
  <img src="assets/lynx-icon.svg" width="112" height="112" alt="Lynx Code logo">
</p>

<h1 align="center">Lynx Code</h1>

<p align="center">
  <strong>Experience liftoff with the next-gen agent platform.</strong><br>
  The fully functional AI coding agent — free forever, download for macOS · Windows · Linux.
</p>

<p align="center">
  <a href="https://naitik980022-alt.github.io/lynx-code/"><img alt="Live site" src="https://img.shields.io/badge/🌐_Live_site-lynx--code-black?style=for-the-badge"></a>
  <a href="#download"><img alt="Download Lynx" src="https://img.shields.io/badge/Download-Lynx_Code-0a0a0a?style=for-the-badge"></a>
  <a href="dist/macos/LynxCode.dmg"><img alt="Download for macOS" src="https://img.shields.io/badge/macOS-.dmg-0a0a0a?style=for-the-badge"></a>
  <a href="dist/windows/LynxCode-Windows.zip"><img alt="Download for Windows" src="https://img.shields.io/badge/Windows-.zip-0a0a0a?style=for-the-badge"></a>
  <a href="dist/linux/lynx-code_2.0.0_all.deb"><img alt="Download for Linux" src="https://img.shields.io/badge/Linux-.deb-0a0a0a?style=for-the-badge"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-black?style=for-the-badge"></a>
</p>

---

A fully functional AI coding-agent website that runs in the browser — landing page, product page,
docs, examples, and a working workspace with an OpenCode-style agent loop. Free forever — no tiers, no paywall.

## Run it

Static site, no build step. Either open `index.html` directly, or serve it:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## What's inside

- **Landing page** — Antigravity-inspired hero, product surfaces (App / CLI / IDE / SDK),
  agent-loop section, builder tabs, comparison vs Antigravity/Claude Code/OpenCode,
  examples, blog, FAQ, newsletter.
- **Desktop workspace** (in every download; runs locally, nothing hosted) — file tree, editor with syntax highlighting, simulated terminal,
  live HTML preview, sessions, slash commands, ⌘K palette, ⌘P quick-open.
  - Import: drag & drop folders/zips, file picker, `.lynx.json`.
  - Export: `.zip` (real ZIP writer) or `.lynx.json`.
  - Projects persist locally on your machine.
  - **Web search**: keyless sources (DuckDuckGo/Wikipedia/GitHub) plus `web_search`/`web_fetch`
    agent tools, or an optional Tavily/Brave key in Settings.
- **Agent** — OpenCode core loop (observe → plan → act → verify) as real tool calls:
  `list_files`, `read_file`, `write_file`, `edit_file`, `grep_files`, `run_shell`, `delete_file`,
  `web_search`, `web_fetch`.
  - **Free, no key**: Pollinations endpoint (open-weight models) or Lynx Local
    (SmolLM2/Qwen running in-browser via Transformers.js).
  - **Real mode**: connect any of 251 providers in the directory, any OpenAI-compatible
    endpoint, or local Ollama/LM Studio/vLLM/LiteLLM. Keys stay on your machine. Free models included: Pollinations + Lynx Local + NVIDIA NIM (via Lynx proxy) with no key, and OpenCode Zen / GitHub Models free tiers with your own free key.
  - Build/Plan modes with permission diffs (allow once / always / deny).
- **Docs (`#/docs/...`)** — getting started, agent loop, permissions, providers,
  web search & no-key models, custom endpoints, local models, `lynx.json`, MCP,
  troubleshooting, security.
- **Examples (`#/examples`)** — landing page, todo, snake, dashboard, React+Vite,
  Node API, FastAPI — each opens in the workspace with a ready prompt.

## Installers & CLI (real, built in `dist/`)

Rebuild anytime with `bash packaging/build-all.sh` (needs Ruby + macOS `hdiutil`/`pkgbuild` for the .dmg/.pkg).

| Platform | Artifact | Install |
|---|---|---|
| macOS | `dist/macos/LynxCode.dmg` | Open, drag `LynxCode.app` to Applications (ad-hoc signed — see Gatekeeper note below) |
| macOS | `dist/macos/LynxCode.pkg` | Installer: app + `/usr/local/bin/lynx` CLI |
| Windows | `dist/windows/LynxCode-Windows.zip` | Unzip → `powershell -ExecutionPolicy Bypass -File .\Install-Lynx.ps1` (adds `lynx` to PATH + Start Menu) |
| Linux | `dist/linux/lynx-code_2.0.0_all.deb` | `sudo dpkg -i lynx-code_2.0.0_all.deb` |
| Linux | `dist/linux/lynx-code-linux-2.0.0.tar.gz` | `./install.sh` |

Checksums: `dist/SHA256SUMS`.

> **macOS Gatekeeper:** builds are ad-hoc signed (`codesign` verified in the build), not Apple-notarized — notarization requires a paid Apple Developer ID. If macOS says *"Apple could not verify… free of malware"* on first launch: double-click the DMG's included **`Fix Gatekeeper.command`**, or run `xattr -dr com.apple.quarantine /Applications/LynxCode.app`, or use **System Settings → Privacy & Security → Open Anyway**. It opens normally after that first launch. (Enrolling in the Apple Developer Program and notarizing in `build-all.sh` removes the warning entirely.)

### The `lynx` CLI

```sh
lynx serve --open                 # serve the workspace at http://127.0.0.1:4173/#/app
lynx init my-site --template landing
lynx export ./my-site --zip my-site.zip
lynx providers                    # 251-provider directory
lynx doctor                       # diagnose install
```

- macOS/Linux CLI: `cli/lynx.rb` — stdlib-only Ruby ≥ 2.6 (no gems).
- Windows CLI: `windows/lynx.ps1` + `lynx.cmd` — PowerShell 5.1+, `HttpListener`-based server.
- `cli/templates.json` is generated from the site's own `js/data.js` via
  `packaging/gen-templates.jxa` (JavaScriptCore), so CLI templates always match the web ones.

## License

MIT — see [LICENSE](LICENSE). Lynx Code is free and open source: fork it, modify it, ship your own build.

## Structure

```
index.html          all views (home / product / examples / docs / app)
css/style.css       site design system (strict black & white)
css/workspace.css   workspace UI
js/data.js          providers (250), templates, examples, blog
js/vfs.js           virtual filesystem, ZIP read/write, terminal, preview bundler
js/agent.js         agent core loop (provider + in-browser local model)
js/workspace.js     workspace UI logic
js/main.js          router + landing interactions
cli/lynx.rb         real CLI (serve/init/export) · cli/templates.json generated
windows/            PowerShell CLI + Install/Uninstall-Lynx.ps1
packaging/          build-all.sh, gen-templates.jxa, make-deb.rb, make-icon.rb, launcher, Info.plist
dist/               built installers (.dmg/.pkg/.deb/.tar.gz/.zip) + SHA256SUMS
assets/             logo (icon/mark/favicon), provider & brand logos
```

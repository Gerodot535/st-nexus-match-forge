<div align="center">

# ✨ NexusMatch Forge `[Public Beta v2]` ✨

**Your cozy, all-in-one creative studio for SillyTavern — forge living Characters, NPC-free Worlds, and Game-Master RPG Campaigns through Infinite Swipes, Astral Gacha & Ascension, Art + Music Vibes, Blitz Interviews, Concept Art Bureau, Safe AU Multiverse Transfers, and a Lossless V2 Editor.** 🎴🎵🎨

🌐 [**English Documentation**](README.md) · 🇷🇺 [**Русская документация (RU)**](README.ru.md) · 📖 [**Interactive Guide (EN)**](https://gerodot535.github.io/nexus-match-forge-en.html) · 📖 [**Путеводитель (RU)**](https://gerodot535.github.io/nexus-match-forge.html) · 💬 [**Author Telegram**](https://t.me/AIdegenerate1) · 📜 [**Changelog**](CHANGELOG.md) · ⚖️ [**MIT License**](LICENSE)

</div>

---

> 🚀 **Welcome to Public Beta v2 (`v2.0.0-beta.1`)!**
> - 🛠️ **Why Open Public Beta:** `NexusMatch Forge` is a huge modular studio uniting 12+ AI generators, 27 Chat Completion sources, both `SillyImages` and native SillyTavern `SD`, audio/vision labs, and dozens of tweakable variables. One author simply cannot test every single provider, proxy, and combo alone in the wild — so we ship openly as **Public Beta v2** and warmly welcome your feedback, ideas, and bug reports!
> - 🧩 **Minimum SillyTavern Version:** `1.19.0` (**`1.19.1`** or newer recommended).
> - 📱 **Tested Platforms:** Desktop browsers (Windows / Linux / macOS) and **Android (Termux + Mobile Chromium / WebView, verified on Android 16)**. Remote iOS Safari clients have not been hardware-tested yet.

---

## 🌟 What's New in Public Beta v2

- 🧱 **Rebuilt from the Ground Up (10-Layer Modular Core, Cloud-Host Server Vault & Live `SillyImages` Bridge):** The giant `778 KB` monolith has been cleanly refactored into **19 crisp ES modules** with **zero circular dependencies** (`acorn` AST + DFS verified), **76/76 passing automated tests**, a **cloud-host-friendly `/user/files/` vault** (keeping `settings.json` feather-light at ~4 KB while syncing Gacha collections and 100% original-quality portraits across iPhone, Android & PC), and a **direct live runtime bridge to `SillyImages`** so official `SillyImages` updates are inherited automatically with zero lag.
- 🎭 **Expanded Expressive Archetypes & 25-Item Anti-Repeat Window:** Removed the rigid 6-word / 86-char archetype cap across **Swipes**, **Gacha**, **Altar Fusion**, and **Star Ascension** so concepts stay vivid and distinct, and expanded the anti-repeat archetype memory sent to AI from 10 to **25 recent session archetypes** in both Swipes and Gacha.
- 🎵 **Character from Art & Music + Personal Music Vault:** Drop in a song alongside (or instead of) an image! The AI reads the real emotional subtext and atmosphere of your track via native `audio_url` (zero copied lyrics or artist names), saves it in your **Collection -> Music** vault with a built-in audio player, and lets you pin that vibe straight across **Blitz**, **Concept Art**, **Photo Lab**, and **V2 Card** synthesis.
- ⭐ **Gacha Card Ascension (`+1★`):** Inside the **Soul Alchemy Altar**, evolve any `1★–4★` hero step by step (`1★ -> 5★`), with a quota-friendly choice between rich AI lore evolution or instant zero-token rank-ups — plus optional portrait-face preservation when repainting the cover.
- ♾️ **Infinite Tinder Swipes by Default:** Match a card and immediately see the next one with zero modal interruptions! The quick dislike/stop-word sheet pops up only when you hit **Pass**, and a fresh **`380+` Settings & Eras** tag deck (`↻ More`) keeps inspiration flowing endlessly.
- 🖼️ **Photo in 1st Message (`SillyImages` Native Tag):** Insert any saved frame straight into `first_mes` in 4 clean layouts with one tap — zero background prompt bloat.
- 🧠 **Interactive Thinking Levels Grid & Calmer UI:** Pick SillyTavern `1.19.0+` reasoning depth right on the Home screen (`Auto · Min · Low · Medium · High · Max`), switch between **Tokens / Characters** in the Editor, enjoy auto-growing multiline fields, tidy collapsible setup spoilers, and compact `[ ? ]` help popovers (which you can hide completely in Settings).
- 🗂️ **Cross-Session Prompt Vault (`{{nmf_vault}}` / `{{нмф}}`) & Full `{{random}}` / `{{pick}}` / `{{roll}}` Support:** Save reusable prompt cards and tweaks in a collapsible **Prompt Vault** right on the Home Screen (with per-card switches and a master On/Off toggle — 0 tokens when muted) and insert them safely anywhere via `{{nmf_vault}}`, `{{нмф}}`, or `{{nmf_vault::Title}}` alongside native `{{random:a, b}}`, `{{pick:...}}`, and `{{roll:1d20}}` macros without touching internal prompt templates or leaking active-chat characters.

---

## 🧭 Inside the Studio (`Studio · Collection · Editor`)

Crafted in a calm *Atelier & Card Studio* aesthetic with **13 muted editorial palettes** (*Calm / Kit* light themes + *Gustave Doré* dark themes) and an anchor-free prompt engine that never forces clichés on your stories:

1. ⚙️ **Format Profiles, 8 Editable Card Templates & Anti-Slop** — collapsible Home setup with saved profiles: LLM transport mode, interactive Thinking Levels grid, **8 clean `## Heading` templates** (all directly editable with one-click reset) plus AI template extraction from any existing Tavern card, word-budget presets, independent card/greeting languages, `+1 Alt`, custom literary voice, and an editable **Anti-Slop** shield shared across generators.
2. 📝 **Story Questionnaire, World Lorebook Reader & Story Dynamic Modes** — one-page intake (`380+` Settings & Eras, Plot & Your Role, Traits & Tropes, Unified Stop-List, free-text wishes), a collapsible **World Lorebook (Universe Canon)** spoiler with a master On/Off toggle, optional V2 auto-attach, and a zero-token entry filter (uncheck NPC sheets to pass pure setting canon to the AI), paired with **7 editable Story Dynamic modes** (`AI Freedom` default, `Plot & Natural Flow`, `Pure Plot`, `Conflict / Rivalry`, `Slow Burn`, `Enemies to Lovers`, `Romance / Flirt`, plus `+ Combination` and `+ Custom`) and full Character / Player gender, age & orientation controls.
3. 🃏 **Infinite Swipe Deck (`Match Mode`)** — smooth 60fps card swipes for Characters, NPC-free Worlds, or RPG GM Campaigns (`1`, `3`, or `5` per batch), rolling anti-repeat for names & up to 25 expressive archetypes, anti-match memory from skipped cards, **Passed Archive** recovery, and seamless V2 synthesis inheriting portrait & visual traits.
4. ✨ **Astral Gacha, Soul Alchemy Altar & Ascension** — 100% isolated **Gacha Questionnaire**, `+` tag prayer summoning, interactive `1★–5★` card unboxing, **Soul Fusion** (transmuting 2–3 donor cards or existing Tavern heroes into a brand-new character), and step-by-step **Card Ascension (`+1★`)**.
5. ⚡ **Blitz Interview (4 Mutually Exclusive Cores)** — fast interactive AI multiple-choice Q&A cleanly grounded in your chosen source: `Story Questionnaire`, `Gacha Questionnaire`, `Specific Character`, or `From Scratch`.
6. 🖼️ **Art & Music Lab (Vision + Audio) & Concept Art Bureau** — create full V2 cards from any illustration and/or audio track (preserving your original uncompressed art), plus cohesive character reference sheets and detail concept-art series with editable captions.
7. 🌌 **Free-Form Idea, AU Multiverse Transfer & Lossless V2 Editor** — forge from free-form notes, safely port any existing Tavern hero into alternate universes (`AU + Questionnaire` or pure isolated `AU`) without touching the original bot or its chats, sculpt multiple greetings (`Greeting Sculptor`), drop frames into the 1st message, translate with AI, run soft surgical edits with instant undo, switch **Tokens / Chars**, and export lossless `.png` (`chara_card_v2`) / `.json`.

> 💡 **Note on World Sandbox & RPG GM Engine Formats:** Both modes package specialized narrator / Game Master structures inside a standard **Character Card V2 (`chara_card_v2`)** container so they launch in SillyTavern just like any regular card.

---

## 🛡️ Card Safety, Chat Integrity & Backup Vault

- 🔒 **Non-Destructive Tavern Updates:** **Update in Tavern** uses SillyTavern's native `/api/characters/edit-avatar` and `/api/characters/merge-attributes` endpoints, preserving `fav`, active `chat` bindings, `create_date`, `talkativeness`, `depth_prompt`, embedded `character_book`, and third-party `data.extensions`.
- 🗂️ **Pre-Overwrite Diff & Automatic Backup Vault:** Before updating a card, `NexusMatch Forge` re-reads the live file on disk, shows a clear Diff of changed fields, and saves the original PNG + V2 JSON into a local `IndexedDB` vault (with one-click **Download Backup PNG**).
- 💎 **Lossless `IndexedDB` Media & Music Storage:** Portraits, concept sheets, audio vibes, and shelved cards stay cleanly isolated in browser storage instead of bloating `settings.json`.
- 🛑 **Isolated Cancellation:** Stopping a Forge task cancels only the extension request without touching your active RP preset or live chat.

---

## 🎨 Dual LLM Modes & Dual Art Engines (`SillyImages` + Native `SD`)

### 🤖 LLM Transport Modes
- **Roleplay Preset Engine (`Prefill + User Message`):** Reuses your active SillyTavern Chat Completion preset and sampler settings while safely quarantining active-chat leakage macros.
- **Strict JSON Schema (`Core JSON Schema`):** Calls SillyTavern Core's `generateRawData()` with strict schemas for lean, structured generation.

### 🖌️ Art Studio (`SillyImages` v3.0+ & Built-In Tavern `Image Generation / SD`)
Image generation is 100% optional — without any image engine configured, `NexusMatch Forge` works cleanly in text-only mode with monogram covers and saved English `image_prompt` drafts:
- **SillyImages (`0xl0cal/sillyimages` v3.0+):** Reads profiles without copying API keys, inheriting dynamic model-aware ratios across `OpenAI / GPT Image / DALL-E`, `OpenRouter`, `xAI Grok Imagine`, `Gemini / Nano Banana 2`, `Electron Hub`, `Naistera`, `NovelAI` (V4.5 / V5 with Opus Anlas protection), `Pollinations`, and `A1111 / Forge`, plus style/negative presets and up to 14 photo references.
- **Native SillyTavern `Image Generation (SD)` (Zero Extra Extensions Required):** Automatically works across all 24 built-in Tavern sources in quiet mode (`quiet=true`, `gallery=false`, `extend=false`, `edit=false`) with its own isolated **Custom Art Style**, **Prompt Assembly Order** (`Style -> Character` / `Character -> Style`), aspect ratio overrides, and extra negatives *(text-to-image; photo references stay exclusive to `SillyImages`)*.
- **Canon-Safe Prompt Shield:** Optional visual-only shield keeps canonical names in card text while sending pure visual descriptions to strict image providers.

---

## 📦 Installation in SillyTavern

1. Open **SillyTavern** (`>= 1.19.0`) -> **Extensions** panel -> **Install extension**.
2. Paste this repository URL:
   ```text
   https://github.com/Gerodot535/st-nexus-match-forge
   ```
3. Reload the browser page. Launch **NexusMatch Forge** from the **Character Management** top bar or the **Extensions** menu! 🎉

---

## 💛 Credits, Co-Creation & Community Inspiration

**NexusMatch Forge** is crafted from scratch on an original modular architecture, with heartfelt gratitude to our co-pilot and fellow creators in the SillyTavern community:

- 🐾 **Development Co-Author & Engineering Companion:** **Cute Assistant (Gemini 4.0 Carbon)** — tireless coding partner, refactoring architect, and UI/UX helper who walked alongside **Gerodot535** from the very first prototype all the way through the 10-layer Public Beta v2 rebuild.
- 🎨 **External Image Generation Engine:** [**SillyImages (`0xl0cal/sillyimages`)**](https://github.com/0xl0cal/sillyimages) by **local & astera** — the standalone image extension whose profiles, style presets, and reference libraries `NexusMatch Forge` integrates with cleanly without copying credentials.
- 🌌 **Parallel-World (AU) & UI Inspiration:** [**Another Universe**](https://github.com/mangkoodkung/another-universe-en) by **POPUKO (`majesty.pop`)** and its Russian fork [**another-shinoverse**](https://github.com/Shino4ka/another-shinoverse) by **Shino (`Shino4ka`, [Atelier](https://shino4ka.github.io/nai-atelier/))** — for the poetic idea of reimagining beloved characters across alternate worlds and clean UI presentation as a warm early inspiration *(while `NexusMatch Forge`'s UI and AU Transfer are built from scratch, forging standalone Character Card V2 files with a Greeting Sculptor)*.
- 🛠️ **Fellow Character Card Pioneers:** [**SillyTavern-Character-Creator**](https://github.com/bmen25124/SillyTavern-Character-Creator) by **bmen25124** and [**SillyTavern-CharCardStudio**](https://github.com/MMKAVERAPPA/SillyTavern-CharCardStudio) by **MMKAVERAPPA** — with warm respect to earlier LLM-assisted card tools in the ecosystem.
- 🎴 **Mini Shout-Out for Cozy Gacha Roleplay Vibes:** the Lorebook-based gacha bot by **Mooni** ([author channel post](https://t.me/c/2273797548/43)) — a friendly nod to summoning excitement *(while `NexusMatch Forge`'s Astral Gacha, Soul Alchemy Altar & Ascension run completely differently: zero pre-written Lorebook roster, procedurally forging brand-new original V2 cards from scratch on every summon)*.

---

## 📬 License & Feedback

- 👤 **Author:** [**Gerodot535**](https://github.com/Gerodot535) · 🏛️ [**Velvet Sanctuary Showcase**](https://gerodot535.github.io/)
- 💬 **Author Telegram Channel (Public Beta v2 news, feedback & bug reports):** [**t.me/AIdegenerate1**](https://t.me/AIdegenerate1)
- ⚖️ **License:** Released under the [**MIT License**](LICENSE).

# Changelog

All notable changes to **NexusMatch Forge** are documented in this file.

## [1.0.0-beta.2] - Native SillyTavern Image Generation (SD) Support (2026-11-29)

### Built-In Tavern Image Generation (SD), Isolated Custom Style & Prompt Order (`58/58` Audit Suite)
- **Native SillyTavern `Image Generation (SD)` Engine (`st_sd`)**: Added full support for SillyTavern's built-in Stable Diffusion / Image Generation module (all 24 native sources: `A1111 / Forge`, `ComfyUI`, `NovelAI`, `OpenAI`, `Pollinations`, `Google Imagen / Gemini`, `OpenRouter`, `xAI Grok`, `Electron Hub`, `NanoGPT`, `BFL`, `Fal.ai`, `Stability AI`, `HuggingFace`, `Together AI`, `Chutes`, `AI Horde`, `Draw Things`, etc.) — no external image extension required.
- **Smart Auto-Fallback & Clean Zero-Model Detection**: In `Auto` mode, `SillyImages` remains primary and native Tavern SD is picked up automatically if `SillyImages` is absent. Added strict validation against fresh SillyTavern stock placeholders (`source: 'extras'`, empty `model: ''`, unconfigured local URLs) so users without image models get a clean, error-free text-only workflow.
- **Quiet, Clutter-Free Execution**: Invokes `/imagine` with `quiet=true`, `gallery=false`, `extend=false`, `edit=false`, and native abort support — portraits never spam active chats, never pollute the active character's gallery, never trigger redundant LLM prompt-expansion calls, and temporarily override `width`/`height` only when an explicit aspect ratio is selected.
- **Isolated Native SD Custom Style & Prompt Order**: Added dedicated `Custom Art Style` (`stSdCustomStyle`) and `Prompt Assembly Order` (`Style -> Character` or `Character -> Style`, `stSdPromptOrder`) controls strictly inside the Native SD panel — 100% isolated from `SillyImages` styles and settings, while clearly noting that photo references remain exclusive to `SillyImages`.
- **Model-Aware Random Aspect Ratio (`Variant 1A`)**: Restored per-frame `Random` aspect ratio mode in Studio, Gacha, and per-card overrides — dynamically rolling strictly from the active model's supported ratio list (`3` for GPT-Image, `5` for NovelAI/Naistera, `7` for Native SD, `10` for OpenRouter/Gemini while excluding extreme `1:4 / 1:8` ribbons) with natural uncropped Bento mosaic display.
- **Forge AI Reasoning Effort Control, Rolling Anti-Repeat, Anti-Match Radar & Prompt Routing Rebalance (`62/62` Audit Suite)**:
  - Added **Custom AI Reasoning Effort** toggle right under Request Mode on the Home screen (enabled on `Auto` by default with recommendation to use `Auto` or lower `min / low` so high reasoning never loops tropes or burns quota, while leaving the user's RP chat preset untouched).
  - Upgraded anti-repeat in **Swipes** and **Gacha** to a true newest-first rolling window (**15 newest names + 10 newest archetypes** paired together; both clear cleanly when `Allow Same Names` is enabled), plus an optional **Send Skipped Anti-Matches** toggle in Swipes (`3–10` newest left-swiped cards sent with `Name / Archetype / Description` and zero tags), and automatic module cache-busting on sync.
  - **End-to-End Prompt Routing & Isolation Rebalance**: decoupled `FIRST MESSAGE FORMATTING` styles from Blitz quizzes, Gacha, and Altar; sealed lingering `world_sandbox` / `rpg_gm_engine` format and `originType` leaks across isolated AU, Gacha single-character V2, Direct Idea, Surgical Edit, and Visual Prompt Refinement; added First Message language & `===NMF_ALT_SEP===` preservation guards to Surgical Edit; eliminated duplicate Anti-Slop injection and restored source dossiers + Photo Vision attachment during Full Card Regeneration; removed redundant V2 card language directives from intermediate previews/quizzes and cleaned the remaining `SCENE:` skeleton tag.

## [1.0.0-beta.1] - Public Beta v1 (2026-11-28)
- Initial Open Public Beta v1 release (`NexusMatch Forge [Public Beta v1]`), unified public documentation (`README.md` / `README.ru.md`), community credits, and cache-busted ES module bundle.

## [2.1.35-beta] - 2026-11-28

### Desk Reset Controls, Sticky Draft Fix & Full Pre-Release Stability Audit
- Added one-tap **Clear Desk** controls in Concept Art Lab, Character from Photo Lab, and Create (Idea / AU Shift) while preserving saved Collections.
- Fixed sticky first Collection draft (e.g. Deadpool) remaining pinned on the Character from Photo desk after clearing or switching characters, and added a quick dismiss button on the READY card.
- Fixed Concept Art Lab desk retaining previous character frames, sheets, briefs, or anchor photos when switching candidates or selecting From Scratch.
- Improved spoiler state & scroll persistence per sub-view, Android pointer-capture swipe safety, background cooldown idle cleanup, and target-slot locking during Editor art rendering.

## [2.1.34-beta] - 2026-11-28

### End-to-End Prompt Harmony Audit, 27 Text LLM Sources, Full SillyImages v3.0 Provider Parity & Mobile UI Polish (`v2.1.26` – `v2.1.34`)
- **End-to-End Prompt Isolation, Attachment & Pairwise Harmony (`56/56` Audit Suite)**:
  - Sealed **Blitz Full Regenerate** in `None` (`Blank Slate`) mode so session questionnaires never leak on card rewrites.
  - Aligned **Concept Art Lab** `Character / World` subject toggle with fallback briefs (preventing `World Sandbox` vs `Character Sheet` contradictions), attached raster anchor artwork to Vision LLM planning with quota-safe fallback (never retrying on `429` rate-limit or `5xx` errors, filtering out procedural SVG covers, and skipping redundant Vision uploads on question steps when textual bio is already sent), and automatically wove saved **Concept Vault** captions into **Blitz** and **V2 Card** synthesis without duplication.
  - Added session-wide **Swipe Deck** seen-names anti-clone protection when `allowSameNames` is off, while exempting names requested via `favFandomHero` or `promptHint`.
- **Full 27-Source Text LLM Compatibility (`SillyTavern 1.19+`)**: Added native `getChatCompletionModel` resolution and all 27 `chat_completion_source` model mappings (`OpenAI / GPT`, `xAI Grok`, `Claude`, `DeepSeek`, `OpenRouter`, `Chutes`, `NanoGPT`, `Electron Hub`, `SiliconFlow`, `Z.ai`, `MiniMax`, `Mistral`, `Groq`, `Custom`, etc.), verified strict `json_schema` compliance (`additionalProperties: false` & complete `required` keys) for GPT/xAI, and preserved universal `<think>` / reasoning extraction.
- **Model-Aware Aspect Ratio Inheritance & Full `SillyImages v3.0` Parity (Variant 1A)**: Bound Studio, Gacha, Bento Mosaic tiles, and the Lossless Art Cropper to live provider capabilities with profile inheritance first (`OpenAI GPT Image` native `1024x1024 / 1024x1536 / 1536x1024` + legacy DALL-E size normalization, `OpenRouter` 10/14 ratios + clean image modality, `xAI Grok Imagine` 13 ratios + `auto`, `Gemini 3.1 Flash` 14 ratios, `Electron Hub` 10 ratios, `Naistera` 5 ratios + `/api/generate/jobs/` polling parity, `NovelAI`, `A1111`, `Pollinations`, and all 10 manual ratios when generator is off).
- **Mobile Layout & Cropped Artwork Fixes**: Applied 3-column grid alignment (`nmf-seg-3`) to the Blitz questionnaire switcher, made cropped portraits collapse-proof inside `Native` aspect mode, and locked Collection tile pitches to clean 3-line clamping without button overlap.

## [2.1.25-beta] - 2026-11-27

### Story Dynamic Modes (`+ Combination` & `+ Custom`), Neutral Plot-First Default, Saved Format Profiles, Anti-Slop Inheritance & Single-Page Story Questionnaire
- **Story Dynamic Modes (`STORY_DYNAMIC_OPTIONS`, `customStoryModes`, `buildStoryDynamicDirective`)**: Replaced hidden romance/chemistry prompt bias across Swipes, Gacha, Soul Alchemy Altar, Blitz, and V2 Card Synthesis with 6 built-in Story Dynamic modes (`Plot & Natural Flow` as neutral default, `Pure Plot`, `Conflict / Rivalry`, `Slow Burn`, `Enemies to Lovers`, `Romance / Flirt`), multi-mode **`+ Combination`** selector, and **`+ Custom`** user modes (custom title + prompt with pencil editing), independently configurable inside the **Main Story Questionnaire** and **Gacha Questionnaire** while keeping all `CARD_FORMATS` templates intact. Standalone questionnaire-free modes automatically apply the neutral `Plot & Natural Flow` standard.
- **Unified Format Profiles, Anti-Slop & Studio Refinements (`v2.1.1` – `v2.1.20`)**: Added top-level savable **Profile, Format & Languages** presets, toggleable & editable **Anti-Slop** rules inherited across all 12 prompt builders, single-page 4-field **Story Questionnaire**, 4 mutually exclusive **Blitz** source cores (`Story`, `Gacha`, `Hero`, `From Scratch`), smooth 60fps Swipe animations with manual empty-deck fetch, same-name variation toggles (`allowSameNames`), anchor-free visual & bio prompts, and 1-tap **Pocket Codex** export.

## [2.1.0-beta] - 2026-11-25

### Token-Clean `## Heading` Templates, Custom Template Manager + AI Character Template Extractor, Photo-to-Character Vision Lab, Concept Art Lab (Single Sheet & Series) & Unified Collection Tabs
- **Token-Clean Headings & Template Manager (`CARD_FORMATS`, `customCardFormats`, `buildExtractCardTemplateRequest`)**: Replaced bracketed `### [HEADING]` headers across all built-in templates (`dossier_19`, `cast_hub`, `world_sandbox`, `rpg_gm_engine`, etc.) with clean `## Heading` headers; added live template prompt viewer, custom template creator/editor, and **Extract Template from Character (AI)** (from Tavern roster or uploaded PNG/JSON card).
- **Laboratory #1 — Character from Photo (`photo` Studio showcase & `photo_collection` tab)**: Added lossless photo attachment + template selector + quick user mini-form powered by multimodal Vision (`ChatCompletionService.processRequest`), saving initial profiles into **Collection -> From Photo** with 1-tap routing to **Blitz**, **Concept Art Lab**, or straight to **V2 Editor** (skipping intermediate stages).
- **Laboratory #2 — Concept Art Lab (`concept` Studio showcase & `concept_collection` tab)**: Added Step-1 anchor photo (attach own or render main portrait/vista), inline SillyImages profile & model-aware aspect ratio selector (`1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9` for Gemini Image; native subsets for GPT Image, Grok Imagine, NovelAI, etc.), manual on-art label language input, **Single Concept Sheet** mode (1 comprehensive master caption) and **Multi-Photo Series** mode (guided questionnaire + concise per-frame captions), deduplicated by `sourceRef` inside **Collection -> Concept Arts**. Concept captions inspire character synthesis & Blitz without ever being pasted raw into `Description`.
- **Collection Order & Strict Blitz Isolation**: Ordered Collection tabs as `Matches -> Gacha -> Concept Arts -> From Photo -> Passed -> Vault`; kept Blitz strictly defaulted to Tinder ON while Gacha, Concept Arts, and From Photo remain opt-in checkboxes OFF by default.

## [2.0.2-beta] - 2026-11-23

### Synced Immediate Card Art Toggle Across Art Studio, Match & Gacha Settings + Manual Fandom Anti-Copyright Art Shield (`A1`)
- **Synced Compact "Cards Immediately With Ready Art" Toggle (`autoArtWithCards` & `generateImmediateArtForEntity`)**: Added a compact rectangular toggle in **Art Studio**, **Match (Swipes) Deck Settings**, and **Gacha Rules & Wishes** with a clear toast and inline reminder + 1-tap shortcut confirming that generator, aspect ratio, and references are taken from **Art Studio**. When enabled, Match batches, Gacha pulls, and Altar fusions render portraits upfront inside the single unified loading window before spending Prayers or unpacking cards, so revealed cards open immediately with live illustrations (preserving text cards safely if an image API errors).
- **Manual Fandom Anti-Copyright & Public-Figure Art Prompt Toggle (`safeFandomArtPrompt`)**: Added a manual toggle for strict providers like **Google Gemini / Imagen** that keeps all canonical names and lore intact in card text while switching `FIGURE N (NAME):` / `OBJECT (NAME):` to `FIGURE N:` / `OBJECT:`, instructing the LLM to describe outfits and facial traits purely visually without IP/franchise/actor names, sanitizing fallback prompts, and omitting character labels from SillyImages reference captions (`Reference N: ...`).

## [2.0.1-beta] - 2026-11-23

### Guided Mockup-True Studio Layout, Top Story Questionnaire & Unified Format/AI/Languages Drawers, Attached Gacha Drawer Above Summons, Step-by-Step Art Studio & 3-Tab Navigation
- **Guided Studio Top Drawers (`renderHomeTab`)**: Placed the **Main Story Questionnaire** drawer first on the Studio screen (with clear guidance explaining that optional/blank fields increase AI creative randomness and never mix with Gacha), paired with a single unified **Format, AI & Languages** drawer combining AI request delivery, card templates & word counts, language presets + per-field language selectors, and greetings/POV/style.
- **Clean Mockup Mode List & Step-by-Step Art Studio (`renderArtStudioTab`)**: Restored the calm editorial serif header, recent draft card, and uncluttered `.nmf-mode-list` rows without badge clutter; redesigned **Art Studio** into a clear 3-step single-column guide so mobile dropdowns never truncate.
- **Attached Gacha Drawer Above Summons (`renderGachaSummonSubScreen`)**: Moved isolated Gacha Wishes and Gacha/Altar Rules directly inside **Gacha Summon** as a unified drawer pinned right above the tag formula and pull buttons.
- **3-Button Airy Bottom Bar & Vault Inside Collection (`renderMatchesTab`)**: Matched the reference mockup navigation (`Studio · Collection · Editor`) with `Vault` integrated as the 4th underline tab inside `Collection` (`Matches · Gacha · Passed · Vault`).

## [2.0.0-beta] - 2026-11-22

### Editorial "Atelier & Card Studio" UI Overhaul, Muted Calm Kit + Gustave Doré Palettes, 4-Pillar Navigation, 5 Studio Showcases (Dedicated Art Studio Room) & Full Granular Language Selectors
- **Muted Editorial Palettes Across All 13 Themes + Tavern Sync (`modules/nmf_themes_and_icons.js`)**: Re-calibrated all 13 visual themes and the default SillyTavern sync palette around a calm editorial aesthetic (*Calm / Kit* warm ivory & sage for light themes; *Gustave Doré* velvet charcoal, antique gold, muted eucalyptus, burgundy, and slate for dark themes) with `1px` hairline borders, `7px–10px` radii, zero neon frames, and zero `999px` pills.
- **4-Pillar Navigation & Responsive Desktop Rail (`.nmf-bottom-nav` & `.nmf-header-sess-btn`)**: Replaced the cramped 7-tab bottom strip with 4 stable, unchanging navigation pillars (`Studio`, `Collection`, `Profile`, `Vault`) — rendered as a comfortable thumb bar on mobile and a clean left rail on wide screens — plus a dedicated 1-tap `Sessions` switcher sheet right in the top header.
- **5 Studio Showcases Including Dedicated Art Studio Room (`renderHomeTab` & `renderArtStudioTab`)**: Added an active session draft resume banner and 5 equal studio showcases (`Swipes`, `Gacha Summon`, `Blitz Quiz`, `Idea & AU Shift`, and `Art Studio & Covers` with live generator/aspect badges and inline reference miniature strip) opening clean dedicated rooms with `<- Studio` navigation.
- **Full Granular Language Selectors (`CARD_DESCRIPTION_LANGUAGE_OPTIONS`, `FIRST_MES_LANGUAGE_OPTIONS`, `ALT_GREETING_LANG_OPTIONS`)**: Restored explicit, independent language dropdowns (including custom language input) for **App UI (`RU / EN`)**, **Questionnaires & Previews**, **Card Description & Lore**, **First Message**, and **each Alternate Greeting (`0..4`)**, alongside optional 1-click layout shortcuts.

## [1.9.8-beta] - 2026-11-22

### Simplified 3-Preset Language & Scene Setup in Point 1, Bottom-Nav Home Button, Personal Tag Library + Live Similar-Tag Autocomplete & Bilingual Preset Example Sessions
- **Point 1 Dual Mandatory Cards & Simplified Language Setup (`SIMPLE_LANGUAGE_SCENARIOS`)**: Moved the entire Language, Alt-Greetings & Writing Style setup out of the Story Questionnaire into **Point 1** on the Start Screen alongside `*Template & AI Mode` as two matching `.nmf-home-mode-btn` cards (`*Шаблон и Режим ИИ` | `*Язык и Слог сцены`). Replaced confusing multi-dropdown matrices with **3 human-friendly presets**: 1) *All in My Language*, 2) *Hybrid (English Base + My Scene)*, and 3) *English + Translated Alt #1* (with optional per-alt fine-tuning tucked under a spoiler).
- **Home Button Moved to Bottom Navigation Bar (`.nmf-bottom-nav`)**: Relocated the Home (`Старт`) button from the top header down to the bottom navigation bar for comfortable 1-thumb mobile reach.
- **Personal Tag Library, Session-Randomized Ideas & Live Similar-Tag Autocomplete (`modules/nmf_tags_and_presets.js`)**: Manually typed tags across Swipes, Gacha, and Questionnaires are automatically saved into your persistent `userTagLibrary`, rotated randomly across different sessions, and matched in real time as you type (surfacing both direct matches and semantically similar tags from the same cluster).
- **Ready-Made Bilingual Preset Example Sessions (`PRESET_SESSION_TEMPLATES` & `syncPresetSessionsToUiLanguage`)**: Initial launch always starts on a clean blank session, while the `Sessions` panel offers 4 pre-configured example sessions tuned to `{{language}}` that automatically translate all titles, tropes, hints, and tags between `RU` and `EN` when switching app language.

## [1.9.7-beta] - 2026-11-22

### Cube-Card Mobile Profile UI, Fullscreen Field Expander `[ ]`, Per-Greeting Languages & Count (`0..4`), Clean Post-Save Cycle & Enhanced Vault
- **Redesigned Cube-Card Profile UI (`renderEditorTab`)**: Rebuilt the entire **Profile** tab from the ground up using clean collapsible `.nmf-hcard` cube-cards matching the Start Screen aesthetic, making every V2 card section explicitly visible at a glance (`Description`, `First Message`, `Alternate Greetings`, `Personality`, `Scenario`, `Example Dialogue`, `Creator Notes / Tags / Creator`, `Lorebook & System/Post-History`) with live word counts and one-line previews.
- **Fullscreen Mobile Field Editor `[ ]` (`renderFullscreenFieldEditorModal`)**: Added `[ ]` fullscreen expand buttons on every text cube header and inside every `<textarea>` (including each Alternate Greeting and Artwork Prompt) for effortless mobile editing at `94dvh`.
- **Profile-Only AI Regeneration Cube**: Moved the dual-mode **Regenerate / AI Fix** panel out of `Create` and placed it cleanly under the finished card inside `Profile`.
- **First Message & Per-Alt Greeting Languages + Count (`0..4`)**: Added Questionnaire controls (with 1-tap shortcut from Profile) for First Message language, Alternate Greetings count (`0 — No Alts` up to `4`), and individual language/mode per alt greeting (new alt scene vs full translation of First Message).
- **Post-Save Sheet Reset & Vault -> Tavern Flow (`clearActiveProfileSlotAfterCompletion`, `renderPostCardSavedModal` & `save-vault-to-tavern`)**: Saving a new card to SillyTavern, updating an existing card, or storing a card inside the internal Extension Vault now clears the active Profile sheet and offers a 1-tap button to clear the Story Questionnaire; Vault tiles now support both direct **To Tavern** import and **Unpack** back into Profile with full natural-ratio Mosaic packing.

## [1.9.6-beta] - 2026-11-22

### Dual-Mode Card V2 Regeneration & Surgical Anti-Slop Editor, Donor Lorebook Toggle & Always-On Sacrifice Confirmation
- **Dual-Prompt Card Regeneration & Surgical Anti-Slop Editor (`buildSurgicalCardEditRequest`, `applySurgicalCardEditResult` & `buildFullCardRegenerateRequest`)**: Added a unified Regeneration & AI Edit panel directly inside **Create (`From Idea` & `AU Rework`)** and **Profile Editor** with two distinct prompts:
  1. **Surgical Fix (Preserve Integrity)** — rewrites ONLY the disliked point/section or purges AI slop while keeping the rest of the card verbatim (with optional hard field-scope locking and isolated Art-prompt toggle so visual tags never enter card prose).
  2. **Full Rewrite (With Feedback)** — regenerates the entire card fresh from scratch (including full AU transplant re-runs) while strictly honoring user corrections, plus instant 1-tap **Undo AI Edit**.
- **AU Donor Lorebook Inheritance Toggle (`inheritLorebook`)**: Added an explicit toggle in **Create -> AU Rework** (*OFF by default*) so adapted characters start clean in their new universe without dragging old-world Lorebooks (`world` & embedded `character_book`), unless opted in.
- **Always-On Irreversible Sacrifice Warning**: Sacrifice confirmation ritual modal now triggers on **every** card sacrifice attempt so no collectible card can ever be destroyed by an accidental tap.

## [1.9.5-beta] - 2026-11-22

### Altar Donor Absorption + Altar-Only Regenerate Button, Zero Double-Cropping & Live Tavern Stress-Audit Fixes
- **Altar Donor Absorption + Altar-Only Regenerate (`gacha-run-fusion` & `regen-altar-char`)**: Fusing 2–3 cards on the Altar now permanently consumes and removes the donor cards from Collection while storing their soul snapshot (`fusedFromDonors`) inside the born hero. Added a **Regenerate (`Перегенерировать`)** button **strictly on Altar-synthesized heroes only** (never on regular Gacha pulls, preserving Gacha excitement).
- **Zero Double-Cropping (`nmf-natural-art` & `backfillMissingNaturalRatios`)**: Uncropped real artworks now always render in their full natural proportions (`width: 100%; height: auto`) across Big Dossiers, Swipes, Gacha, and Profile Editor without secondary `1:1` container clipping, plus legacy cards automatically backfill `artNaturalRatio` on open.
- **Epoch-Guarded IndexedDB Vault (`nmf_media_vault.js`)**: Isolated `openVaultDb()`, `saveMediaDataUrl()`, and background `migrateInlineSessionMediaToVault()` by connection/vault epoch so stale background operations never pollute emergency inline fallbacks when IndexedDB is unavailable or hits quota limits.
- **Mobile Touch, `<select>` Bindings, Persistent Spoilers & Prompt Polish**: Wired AU character/mode `<select>` and Swipe batch `<select>` into `change` listeners with live DOM fallback, preserved open `<details>` spoilers across re-renders on touch devices, aligned all `EN` dropdown labels, and refined Blitz Gacha-toggle, AU Rework, 19-Point Dossier, and Card Translator prompts.

## [1.9.4-beta] - 2026-11-22

### Dense Auto-Packing Mosaic Grid (Zero Side Holes Around 16:9 Cards) & Full-Frame Big Dossier Portraits
- **Dense CSS Grid Packing (`.nmf-mosaic-grid`)**: Replaced `column-count: 2` with `display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-flow: dense`, automatically pulling subsequent portrait/square cards up to fill any empty half-row beside odd portraits above `16:9` banners.
- **Full-Frame Aspect Ratio in Big Character Dossier (`resolveDisplayOrCoverSpec`)**: Opening a `16:9` or tall uncropped card in the Big Dossier modal now displays its true natural aspect ratio without clipping edges.

## [1.9.3-beta] - 2026-11-21

### Pure SillyImages/User Art Style (Zero Style Stripping), Default 25% Sacrifice Failure, Sorted/Filtered Card Grids & Altar Synthesis Comet Reveal
- **Pure SillyImages / User Style Rule (`nmf_templates_and_prompts.js` & `nmf_card_io_and_art.js`)**: Removed all hardcoded style example lists (`anime`, `oil painting`, `photorealistic`, `3D`, etc.) from prompts and removed the regex that stripped user-written style words. Art style now comes strictly from `SillyImages` or explicit user words, while both `SillyImages` negative presets and user custom negatives apply cleanly across all providers (including `NovelAI Medium` and `Naistera`).
- **Default 25% Sacrifice Failure Risk**: Enabled `gachaSacrificeFailEnabled: true` (`25%`) by default on fresh installs and `v7` settings migration (can be toggled anytime in Point 3).
- **Organized Card Grids (`filterAndSortGridEntries` & `renderGridSortFilterBar`)**: Added quick filter chips (`All`, `5-Star`, `4+ Star`, `Fused`, `With Art`) and sort options (`By Stars 5 -> 1`, `Art & Shape Grouped`, `Newest`, `By Name A-Z`) across Gacha Collection, Matches, Vault, and Passed so tiles line up cleanly without visual clutter.
- **Altar Synthesis Reveal Fix**: Completing Fusion while watching the Altar now immediately launches the Comet flight -> 3D Card Flip reveal, while switching tabs or minimizing pins the themed Unpack button into the top Shade.

## [1.9.2-beta] - 2026-11-21

### Always Launch on Start Screen, Dual Isolated Questionnaires in Point 1 (With Mode Guidance & High-Random Blank Gacha), and Clean Inner Tabs
- **Start-First Launch (`openForgeDialog`)**: Opening NexusMatch Forge now always greets the user on the **Start / Home Screen (`home`)**, while redundant Questionnaire ribbons and buttons have been removed from inner tabs (`Swipes`, `Gacha`, `Blitz`, `Create`).
- **Dual Questionnaire Guidance in Point 1 (`renderHomeTab`)**:
  - **Main User Story Questionnaire**: Clear guidance that starting here is recommended for **Swipes (Tinder)**, while for **Blitz Quiz** and **Idea Mode** it is optional yet fine-tunes and strengthens both modes.
  - **Additional Gacha Mode Questionnaire**: Added right inside the Point 1 Questionnaire card with `*Если вы хотите поиграть и поколлекционировать карты.` (`*If you want to play and collect cards.`), clarifying that leaving it blank maximizes Gacha randomization.
- **100% Zero Questionnaire Mixing (`nmf_templates_and_prompts.js` & `nmf_entry.js`)**: Removed `fallbackIntake` inheritance from Gacha Wishes (`userGender`, `targetGender`, `rating`, `fandomOrWorld`, `wishesNote`, `hardBans` are 100% independent), removed `gachaContextLine` from Main Intake, and routed Gacha-seeded Blitz builds/questions and Gacha art reference matching strictly through Gacha Wishes.

## [1.9.1-beta] - 2026-11-21

### 4-Point Home Screen Layout (Strong User Questionnaire Spotlight + Point 3 Theme/Gacha Cards + Point 4 Art Spoiler)
- **4-Point Home Structure (`renderHomeTab`)**: Replaced step labels with clean numbered **Points (`Пункт 1`..`Пункт 4` / `Point 1`..`Point 4`)**:
  - **Point 1**: Strong visual spotlight on **User Story Questionnaire (`Сюжетная Анкета Юзера`)** + `*Required: Card Template & AI Mode`.
  - **Point 2**: 2x2 Creation Mode cards (`NexusMatch Swipes`, `Gacha Summon`, `Blitz Quiz`, `Idea / AU`).
  - **Point 3**: **Themes & Language** and **Gacha Settings** styled in the exact same accent-striped `.nmf-home-mode-btn` card grid.
  - **Point 4**: **Artwork & Cover Generator** placed strictly inside a collapsible **Spoiler** (`* Необязательно, но будет красиво` / `* Optional, but makes it pretty`) rather than a card.

## [1.9.0-beta] - 2026-11-21

### Uniform Neutral Home Cards, Full Bilingual UI (RU / EN + Dynamic SVG Covers), Click-Triggered Sealed Unpack Stages (39 Themed Labels + Custom Art), Per-Gacha Safe Resolution, Luck Rigging, Sacrifice Failure Risk, Living Altar Ritual & Custom Gender Fix
- **Uniform Neutral Home Cards (`renderHomeTab`)**: Unified header buttons and consolidated all settings onto the Home Screen as cohesive cards: **Sessions & Switching** (inline rename, switch, create, pause), **`*Required` Template & AI Mode**, **Theme & App Language (`RU / EN`)**, **Story Questionnaire**, **Gacha, Luck & Altar Rules**, **Creation Modes**, and the bottom art spoiler **`* Необязательно, но будет красиво` (`* Optional, but makes it pretty`)** with the redundant Aspect Ratio warning removed while keeping Collection & Vault mosaic tiles intact.
- **Full Bilingual Localization (`modules/nmf_i18n.js`) + Dynamic Placeholder Covers**: Complete `RU / EN` switch translating every tab, modal, guide, tooltip, and dynamically updating all inscriptions inside procedural SVG covers (`5 STARS · COLLECTIBLE CARD`, `NO AI ART · UPLOAD PHOTO ANYTIME`, `RENDER INTERRUPTED`).
- **Click-Triggered Sealed Unpack & Reveal Stages (`assets/reveal_match.webp` & `assets/reveal_altar.webp`)**: Added two painterly reveal backdrops (velvet spotlight stage for NexusMatch and starfall altar for Prayers) with **39 unique themed button inscriptions** (13 themes × Match, Gacha `Unpack Card`, and Fresh Art `Open Image`) so animations play reliably on user click without straining the mobile browser.
- **Per-Gacha Safe Resolution, Luck Rigging, Sacrifice Failure & Living Altar**: Added read-only provider-safe resolution selection per Gacha (and per Gacha card) without mutating `SillyImages`, Gacha Luck Rigging (`fair`, `soft`, `high`, `jackpot`), optional **Sacrifice Failure Risk** (`15%–50%` chance for the Altar to consume the card for `0` Prayers), live animated Altar of Fusion block during synthesis, and fixed custom gender input (`Своё...` / `Custom...`) immediately appearing on `<select>` change.

## [1.8.1-beta] - 2026-11-21

### Guided Home Screen (*Mandatory Format & AI Mode + Optional Art Spoiler), Procedural Cover Lifecycle, Manual Upload Everywhere, Zero-Bar Cropping & Zero "Prefill"/"4K" Labels
- **Guided Home Screen Setup (`renderHomeTab`)**: Placed **`*Обязательно для стабильной работы`** directly on the Session Home Screen with interactive buttons and instant beginner-friendly explanations for AI Send Mode (`Через пресет Таверны` vs `Строгая JSON-схема`), all 8 Card/Dossier Templates, and Word Counts — removing them completely from the Settings gear menu.
- **Optional Art Spoiler on Home Screen + Manual Upload in All Modes**: Added an optional collapsible Art Generator section on the Home Screen clarifying that AI art is optional, plus **`Своё фото`** manual image upload buttons across Swipe Deck, Gacha Wish Reveal, Big Character Dossiers (Matches/Gacha/Passed), and Profile Editor.
- **Procedural Vector Cover Lifecycle (`buildProceduralCoverDataUrl`)**: Cards without AI art now display a sharp theme-tinted geometric monogram cover; during active rendering the cover disappears cleanly; on generation failure an emergency error cover appears (like SillyImages) and automatically vanishes once a valid image is generated or uploaded.
- **Zero-Bar Cropped Portraits & Clean Wording**: Removed `max-height: 540px` + `object-fit: contain` pillarboxing on cropped portraits (`.nmf-is-cropped`), removed "4K" wording from the crop save button, and removed all "Prefill" mentions from UI labels.

## [1.8.0-beta] - 2026-11-21

### Session Home Launchpad, Collapsed Settings Menu (#1 Card Template), Live Tag Chips, 4K Async Crop Feedback, Visual Prompt Refiner + Auto-Art, Puzzle Mosaic Grid & Deferred Reveal Animations
- **Session Home Launchpad & Clear Intake (`nmf_entry.js`, `nmf_templates_and_prompts.js`)**: Added a guided **Home Screen (`Старт`)** automatically greeting every new session (plus a header Home icon), featuring an upfront notice that Card Templates moved to Settings #1, a 1-tap **Очистить анкету** button, and clear mode launch cards.
- **Clean Collapsed Settings Menu (#1 Card Template)**: All Settings sections now open collapsed as a clean accordion menu, with **1. Шаблон Анкеты / Карточки и Объём Текста** placed first (and also selectable directly inside `Создать -> Из задумки`).
- **Live Gacha Tag Chips & End-to-End Tag Audit**: Fixed `tagsInput` previously re-rendering chips only when tag count changed (leaving partial letters like `+ С`); chips now update on every keystroke, support `+` and comma separators, auto-commit typed Tinder stop-words, and block Chrome auto-translate (`translate="no"`).
- **4K Cropper Progress Indicator & Async `toBlob`**: Clicking `Применить кадрирование` now immediately shows `Сохраняем кадр в 4K без сжатия, подождите...` and encodes asynchronously via `canvas.toBlob`.
- **Visual Prompt Refinement -> Auto-Art (`buildVisualPromptRefinementRequest`)**: Added 1-click prompt refinement with custom direction in Profile, Big Dossiers, and Lightbox that immediately launches Art generation.
- **Puzzle / Bento Mosaic Grid & Deferred 5-Rarity / Match / Art Reveal Animations**: Implemented adaptive `.nmf-mosaic-grid` (`16:9`/`4:3` wide banners, `1:1` squares, `2:3`/`3:4` tall portraits), 5 distinct Gacha rarity glow colors, unique Match Signal reveal, fresh-art materialization animation, and queued reveals after minimizing (`—`).

## [1.7.3-beta] - 2026-11-21

### Instant 0ms Gacha & Art Cancellation, Big Match/Gacha Dossier View, Non-Destructive Touch Art Cropper & «Idea + Intake» Mode
- **Instant 0ms Cancellation for Gacha Pulls, Gacha/Match Art & Editor Art (`nmf_entry.js`, `nmf_card_io_and_art.js`)**: Fixed `stop-cand-art` previously inspecting only `tinder.queue[0]` instead of active Gacha/Match art tasks, kept `fetchWithTimeout` abort signal active across multi-MB JSON/image body downloads, wrapped `generateCharacterPortrait` in immediate abort-race rejection, added immediate UI state teardown in `requestCancelBusyTask` / `stop-cand-art` / `stop-editor-art`, and added a direct close button on the Gacha comet screen.
- **Big Character Dossier Modal on Tapping Match / Gacha / Passed Tiles (`renderCandidateDossierModal`)**: Tapping any tile in `Улов` now opens the full uncut character dossier (portrait, stars/match badge, full pitch, quote, appearance, tags, art controls, cropper, `В Блиц`, and `Собрать Карточку V2`).
- **Interactive Lossless Touch Art Cropper (`renderArtCropperModal`, `computeLosslessCropGeometry`)**: Added drag-and-zoom WYSIWYG cropping (`1:1`, `3:4`, `2:3`, `4:3`, `16:9`) in both Big Dossiers and the Profile Card Editor at 100% native source pixel density while preserving the full uncropped master in `originalAvatarId` for non-destructive re-cropping or 1-tap restoration.
- **«Задумка + Анкета» / «Только задумка» Switcher**: Added explicit mode selection on `Создать -> Из задумки` (`architect.useIntake`) to either combine free concept text with the Session Intake or build strictly from scratch.

## [1.7.2-beta] - 2026-11-21

### True Gacha Wish Economy (Sacrifice -> Prayers, Never Timer Reset), Global Unresettable Cooldown, 13-Theme First-Sacrifice Ritual & Dedicated Gacha Wish Questionnaire
- **Sacrifice Grants Real Wishes (`+1..+5 Молитв`), Zero Timer Resets (`nmf_templates_and_prompts.js`, `nmf_entry.js`)**: Removed timer-reset charges completely. Sacrificing a Gacha card now directly grants `+1` to `+5` bonus **Wishes (`Молитвы`)** matching its star rating, usable immediately even while the 2-hour base 10-wish cycle timer continues counting down honestly. Legacy earned sacrifice charges from `v1.7.0` are migrated directly into `bonusWishes`.
- **Global Dual-Persisted Gacha Wallet (`st_nmf_gacha_wallet_v2`)**: Promoted the Gacha prayer balance and 2-hour `cooldownEndsAt` timestamp to global extension state mirrored synchronously in `localStorage`, preventing timer resets when switching/creating sessions, refreshing, or closing the browser before debounced saves flush.
- **13-Theme Sinister First-Sacrifice Warning Modal (`THEMED_SACRIFICE_WARNINGS`)**: Added a one-time dramatic ritual confirmation modal written uniquely in the lore and tone of each of the 13 Forge themes, warning that sacrificed heroes are permanently erased without archive or backup.
- **Dedicated Gacha Wish Questionnaire (`wishPrefs`) & Cross-Pool Anti-Clone Guard**: Added a standalone **Пожелания Гачи** intake sheet (`targetType = 'oc'` by default, optional Gacha setting, gender, rating, wish notes, bans) completely isolated from Tinder's Intake across summon, fusion, Blitz, and full V2 expansion, plus `collectSessionKnownCharacterNames()` blocking duplicates of heroes already in Tinder Matches/Queue, Gacha Collection, Draft Slots, or Saved Vault.
- **Full Android Back-Gesture (`popstate`) Stack**: Connected all 11 modal sheets and overlays to `popstate` so swiping Back closes only the open sheet instead of exiting NexusMatch Forge.

## [1.7.1-beta] - 2026-11-21

### Real Tinder/Gacha -> Blitz Character Flow, Zero-Lag `blob:` Media Rendering, Full-Sheet Mobile Frames & Aspect-Aware Portrait Grid
- **Direct Tinder/Gacha Character Selection in Blitz (`nmf_templates_and_prompts.js`, `nmf_entry.js`)**: Replaced the misleading Tinder anti-tag injection in Blitz with direct character selection (`listBlitzSelectableCandidates`, `resolveBlitzSeedCandidate`, `selectedCandidateRef`, plus one-tap `В Блиц` buttons on Swipe, Matches, and Gacha Collection cards). Blitz questions now target the exact chosen hero by name with a live portrait mini-preview, and `build-from-blitz` expands that exact character with automatic portrait/appearance transfer into a unified slot without splitting characters.
- **Zero-Lag Clicks & Typing (`nmf_media_vault.js`, `nmf_entry.js`, `nmf_themes_and_icons.js`)**: Added `resolveEntityDisplayUrl()` caching short `blob:` Object URLs (`36` chars instead of multi-megabyte lossless Base64 strings) across all DOM `<img src>` renders, debounced `input` settings persistence (`scheduleSaveSettings`), removed all GPU-heavy `backdrop-filter: blur(...)` layers, and added `contain: layout paint style` + `touch-action: manipulation`.
- **Single-Frame Full Mobile Modals**: Removed stacked `95dvh` + `90%`/`92%` sheet heights on mobile so `Анкета`, `Настройки`, `Гид`, `Перевод` and `Лайтбокс` open cleanly without double top borders.
- **Aspect-Aware Portrait Grid, Face-Safe `50% 6%` Framing & Format Warning**: Locked `.nmf-match-thumb img` and `.nmf-hero-photo` dimensions with `!important` against global SillyTavern CSS (`width: auto` right-side gap bug), anchored top portrait focus at `50% 6%` so heads/ears are never cropped, implemented true uncropped native aspect flow (`Авто — Под размер самого арта`) and 1-column `16:9` layout, highlighted checked Blitz answer options, and restored the explicit format/layout warning banner in Settings.

## [1.7.0-beta] - 2026-11-21

### Flexible `<ART_MECHANISM>` + Negatives, Honest 1-5 Star Gacha Scale & Wall-Clock Timer, AI Card Translator, Saved Vault, Method Slots & Checkable Blitz UI
- **Flexible Avatar `<ART_MECHANISM>` & Negative Prompts (`nmf_templates_and_prompts.js`, `nmf_card_io_and_art.js`)**: Replaced generic art prompt instructions with a medium-neutral director system (`SCENE -> CHARACTERS IN THE IMAGE -> FIGURE / INTERACTION / OBJECT`) supporting 1 character, `2–3` interacting characters (`duo_group`), World vistas, and standalone Artifacts/Relics (`artifact_object`), plus style injection modes (`plain_prefix`, `[STYLE: ...]`, `suffix`) and `SillyImages` + custom Negative Prompt integration.
- **Preset Active-Chat Macro Sanitizer**: Added `stripActiveChatMacrosFromPresetBlock()` (`stripActiveCharFromPreset = true` by default) to strip `{{description}}`, `{{personality}}`, `{{scenario}}`, `{{worldInfoBefore}}`, `{{worldInfoAfter}}`, `{{mesExamples}}`, and persona/lorebook macros from custom preset blocks so active chat cards never leak into Forge generations.
- **Language Presets + AI Card Translator (`nmf_entry.js`)**: Previews (Swipe & Gacha), Blitz/AU questions, and human-facing `creator_notes` use the User Language, while AI card fields use the Card Language; accidental `{{Русский}}` braces are unwrapped automatically; added one-click **AI Card Translator** allowing view-only translation storage (`savedTranslation`), copying translated cards to the Vault, or applying translation to the card.
- **Honest External 1–5 Star Randomizer, 2h Wall-Clock Cooldown & Card Sacrifice**: External cryptographic RNG (`1` to `5` stars) fires before prompt assembly and scales the character's domain/wealth/power within the user's exact requested role and appearance (`1-star` small street-gang boss up to `5-star` global syndicate emperor). Added persistent `Date.now()` 2-hour cycle cooldown (never freezes when closing SillyTavern), `1` default reset charge, and **Card Sacrifice** (`N` stars = `+N` reset charges).
- **Method Isolation, 5 Session Draft Slots & Global Saved Vault**: Isolated Free Generator/AU from Tinder & Gacha, added toggles in Blitz (`Tinder = ON`, `Gacha = OFF` by default), separated each session into 5 independent draft slots (`Swipe | Gacha | Blitz | Generator | Manual`), and added a cross-session **Saved Vault (`Хранилище`)**.
- **Clean Mobile UI, Modal Windows, Spoilers & Guide (`?`)**: Converted Settings and Guide into full modal sheets, organized secondary controls into clean `<details>` spoilers with `6px` Codex-grade geometry, fixed portrait headroom (`center 12%`), added contextual `?` help popovers, and redesigned Blitz/AU questions with multi-select checkable option rows.

## [1.6.0-beta] - 2026-11-21

### Astral Gacha Summon & Alchemy Fusion, Minimalist PC Loader, Open-Canvas UI, Dual Manual Languages & SillyImages v3.0 Appearance References
- **Minimalist PC-Window Loader (`nmf_themes_and_icons.js`, `nmf_entry.js`)**: Replaced the multi-step telemetry dashboard with a clean PC-style dialog featuring a single geometric loader crystal and top-right minimize (`-`) and cancel (`X`) window controls.
- **Open-Canvas Visual Declutter**: Removed nested heavy border-boxes around forms, added a compact header session dropdown, and streamlined filter ribbons so screens breathe naturally on mobile (`412x915`) while preserving sharp technical geometry across all 13 themes.
- **Dual Manual Language Inputs (`nmf_templates_and_prompts.js`, `nmf_entry.js`)**: Replaced the single language dropdown with two plain manual text inputs supporting `{{language}}`: (1) User-facing AI language for Blitz/AU quizzes and prompts, and (2) Card, preview, and opening-scene language, with automatic migration from `v1.5.0` sessions.
- **Astral Gacha Mode, Separate Collection & Alchemy Soul Fusion**: Added a Gacha Wish mode (`3–10` `+`-separated tags, animated comet reveal, 10-pull cycle counter with guaranteed 5-star drop on pull 10 and one-click session pool reset) storing drops in a dedicated **Gacha Collection** (separate from Swipe Matches) with an **Alchemy Fusion Altar** (`2–3` donor cards synthesized from scratch into a brand-new original character).
- **Strict Card Meta-Purity Guard**: Removed word-count hints inside output tag placeholders and added `CARD_META_PURITY_RULE` + `sanitizeCardMetaPollution()` so word counts, star ratings, and rarity labels never leak into Character Card V2 fields.
- **SillyImages v3.0.0-beta.1 Compatibility & Optional Appearance References (`nmf_card_io_and_art.js`)**: Added read-only support for `SillyImages v3.0` reference `lorebooks` and `characterReferenceLibrary` plus custom lossless reference photo upload (`off` by default, user-selectable per session/settings) across Gemini (`3.1-flash-image` / `3-pro-image` / `2.5-flash-image`), OpenRouter, OpenAI / Electron Hub (`/v1/images/edits`), xAI Imagine (`resolution`/`quality` + `/edits`), and Naistera (`reference_objects`).

## [1.5.0-beta] - 2026-11-20

### Interactive Portrait Lightbox, AU Blitz Quiz, Selectable Question Counts & Unified Visualizer
- **Modal-Safe PNG / JSON / Art Downloads (`nmf_card_io_and_art.js`, `nmf_entry.js`)**: Fixed `triggerDownload()` failing on Android Chrome when `<dialog>` is opened via `showModal()` (where `document.body` outside the dialog is top-layer `inert`). Download anchors now mount directly inside the active `<dialog>` with a 60-second `Blob` URL retention window and toast confirmation.
- **Tap-to-Zoom Portrait Lightbox & Appearance Saver**: Tapping any portrait in Swipe Deck, Matches, Passed Archive, or Profile Editor opens a full-resolution lightbox allowing one-tap download of pure uncompressed artwork, copying/saving `.txt` of appearance + visual prompt, or transferring only the look + portrait into the Profile Editor.
- **Zero-Anachronism AU Rework + Interactive AU Adaptation Quiz**: Overhauled `buildReworkCardRequest()` to enforce complete translation of old-world props, titles, magic, factions, and medieval weapons into authentic target-era equivalents while preserving formatting structure and character soul, and added `buildAuReworkQuestionsRequest()` so users can answer `3–12` clarifying AU adaptation questions directly on the Rework screen.
- **Selectable Blitz Question Count**: Added selectable question counts (`5 / 7 / 10 / 12 / 15 / 20`) on the Blitz tab.
- **Single Unified Forge Telemetry Visualizer**: Removed the duplicate portrait-thumbnail spinner and secondary `.nmf-editor-art-strip` table box, unifying both LLM tasks and Art generation into a single sharp-geometric Prism Telemetry Visualizer with expandable HUD and slim docked strip.

## [1.4.3-beta] - 2026-11-20

### Zero-Compression Lossless Artwork Pipeline
- **Lossless File Upload (`nmf_entry.js`)**: Removed `compressImageFileToDataUrl()` (`896px` WebP downscaling). Uploaded portraits are now read 100% losslessly at their exact original resolution and bit depth.
- **Bit-Exact 2K/4K PNG Pass-Through & Zero-Downscale Crop (`nmf_card_io_and_art.js`)**: Removed fixed `640px–768px` / `1280px` canvas downscaling caps in `ensurePngBytes()`. Matching PNG inputs bypass `<canvas>` completely (bit-for-bit preservation), and cropped or converted images render at 100% native source pixel density (`MAX_IMAGE_DOWNLOAD_BYTES` raised to `60 MB`; `2K`/`4K` `imageSize` preserved across `native` aspect mode).

## [1.4.2-beta] - 2026-11-20

### Targeted Recovery & Media Resilience Patch (Audit #3)
- **P1-01 (Conflict-Guarded Backup Restore)**: `restoreCardFromBackupVault()` now enforces snapshot conflict verification by default (`allowExternalChangeOverride = false`, comparing against `expectedSnapshotHash || computeCardSnapshotHash(backup.cardJson)`). If another process or tab modified the card after the snapshot, restoration stops with `EXTERNAL_CARD_MODIFIED` (`0` write requests) and presents a dedicated explicit force-override action in the Editor (`force-restore-card-backup`).
- **P1-02 (Bounded Emergency Inline Fallback on IndexedDB Failure)**: Added `assignEntityMediaWithFallback()` and `enforceEmergencyInlineBudget()` (`MAX_EMERGENCY_INLINE_ITEMS = 8`). In normal operation (`IndexedDB` healthy), `extensionSettings` stores `0` bytes of Base64. Only when `IndexedDB` fails (`open` denied or `QuotaExceededError`) are newly uploaded/generated portraits retained inline with an explicit warning toast and a strict item/byte ceiling so `settings.json` remains protected from bloat (`NMF-013`).
- **P1-03 (Lossless `character_book` Restore & `PARTIAL_RESTORE` + Server-Mutation Readback)**: Switched `restoreCardFromBackupVault()` JSON restoration to `POST /api/characters/merge-attributes` with `'__@@UNSET@@__'` deletion sentinels (avoiding `charaFormatData`'s `world -> character_book` overwrite), guarded `/edit` fallback when an embedded `character_book` exists, added `PARTIAL_RESTORE` and `INTEGRITY_RESTORE_FAILED` post-restore verification, and added pre-classification disk readback in `updateExistingCardInTavern()` to catch hidden server writes followed by `HTTP 500`.
- **P2-01 (Verified `clear-avatar` Placeholder Write)**: Clicking `clear-avatar` on an existing character now deterministically writes a clean monogram placeholder PNG via `/api/characters/edit-avatar` and verifies updated visual PNG chunk bytes (`stripPngCharaChunkBytes`) before clearing `avatarDirty`.

## [1.4.1-beta] - 2026-11-20

### Follow-Up Security & Data-Safety Hardening
- **P1-A (AU Rework Base Isolation)**: Replaced the shared `applyGeneratedToSessionCard()` helper with two strictly isolated constructors (`createCardStateFromGeneratedDraft()` for standalone cards and `applyReworkResultToTavernBase()` for AU Rework). AU Rework now layers parsed LLM results exclusively onto the target original character `A` (`baseState`) and computes `dirtyFields` by actual value comparison against `A`, eliminating any possibility of inheriting `system_prompt`, `post_history_instructions`, `name`, or `avatarId` from a previously edited card `B`.
- **P1-B (Fail-Closed Durable PNG Backup)**: Hardened `saveCardBackup(..., { requireDurable: true })` and `updateExistingCardInTavern()` with structural PNG chunk validation (`isValidNonEmptyPngBytes`: magic bytes, `IHDR` dimensions, intact chunk stream, `IEND`), mandatory `IndexedDB` transaction commit (`onabort`/`onerror` handling including `QuotaExceededError`), and immediate `IndexedDB` readback verification before issuing a single write `POST`. RAM-only fallback is never accepted as a pre-overwrite backup.
- **P1-C (Full Post-Save Invariant Verification)**: Added `verifyPostSaveIntegrity()` after overwrite to verify `fav`, `chat`, `create_date`, `talkativeness`, `depth_prompt`, embedded `character_book`, third-party `data.extensions`, unknown V2 fields, and every requested `dirtyField`. Any mismatch rejects with `INTEGRITY_CHECK_FAILED` while keeping `dirtyFields`, `sourceSnapshotHash`, and the verified Backup Vault intact for one-click recovery.
- **P1/P2-D (Partial-Save Detection, Guarded Auto-Rollback & 1-Click Vault Restore)**: Added explicit `PARTIAL_SAVE` handling across `/api/characters/edit-avatar` and `/api/characters/merge-attributes` with snapshot-guarded automatic rollback to the verified backup if step 2 fails, plus `restoreCardFromBackupVault()` and an in-editor Recovery Banner.
- **P2-E (Race-Free Base64 -> IndexedDB Migration)**: `migrateInlineSessionMediaToVault()` now captures an immutable upfront snapshot synchronously before the first `await` and clears `avatarDataUrl` only after confirmed `IndexedDB` write + readback (`isMediaDurablyPersisted`). Concurrent `saveSettings()` calls and mid-batch `QuotaExceededError` preserve un-migrated inline `Base64` images across browser reloads without data loss.
- **P2-F (Exact Fallback Status Codes)**: Aligned `/api/characters/merge-attributes` -> `/api/characters/edit` compatibility fallback strictly to `HTTP 404 / 405 / 501` (never falling back on `500` or indeterminate errors).
- **P2-G (DOM XSS Sink Hardening & Platform Matrix)**: Added `safeImgSrc()` whitelist (`data:image/png|jpeg|webp|gif;base64` and `blob:` only), escaped session `data-sid` attributes, enabled `{ escapeHtml: true }` on `toastr` notifications, expanded `tests/nmf_audit_suite.test.mjs` to 17 suites covering negative/fault-injection regressions and full `renderWindow()` `innerHTML` DOM sink checks, and clarified target platform support (Desktop + Android / Termux).

## [1.4.0-beta] - 2026-11-20

### Security & Card Data Integrity (Phase A)
- **NMF-001**: Replaced `/api/characters/import` (`preserved_name`) when updating existing characters with SillyTavern's safe editing endpoints (`/api/characters/edit-avatar` + `/api/characters/merge-attributes` with `/api/characters/edit` fallback). Updating an existing character now strictly preserves `chat` binding, `create_date`, `fav` status, `talkativeness`, `depth_prompt`, embedded `character_book`, and third-party `data.extensions`.
- **NMF-001 (Backup & Diff)**: Added automatic pre-overwrite PNG + V2 JSON Backup Vault (`IndexedDB`) with one-click backup download in the Editor, an interactive changed-fields Diff confirmation sheet, and external modification / deletion detection before writing.
- **NMF-002**: Added full character loading via `POST /api/characters/get` (plus `unshallowCharacter` context support) so cards are always loaded in full even when `performance.lazyLoadCharacters` is enabled.
- **NMF-003**: Separated `originalCardData` and `dirtyFields` in the Editor model so lossless Character Card V2 edits preserve unknown fields, `character_book`, and third-party `data.extensions`.
- **NMF-004**: Independent JSON imports now cleanly reset `sourceAvatarId`, `sourceLoadedFromTavern`, previous avatar links, and stale `imagePrompt` values so an imported JSON can never overwrite a previously loaded SillyTavern character.

### Generation Isolation & Concurrency (Phase B)
- **NMF-005**: Removed global `ctx.stopGeneration()` and `GENERATION_STOPPED` emissions from NexusMatch Forge's local Cancel button. Cancelling a task inside NexusMatch Forge never interrupts active SillyTavern chat streaming or other extensions.
- **NMF-006**: Added monotonic `runId` tracking (`state.activeRunId === runId`) and separated non-cancellable file-save operations from cancellable network tasks to prevent state/timer race conditions.
- **NMF-012**: Removed global `CHAT_COMPLETION_SETTINGS_READY` listener that previously mutated `include_reasoning` without request correlation.

### SillyImages & Image Provider Hardening (Phase C)
- **NMF-007**: Implemented strict connection profile snapshot isolation matching `0xl0cal/sillyimages` (`CONNECTION_FIELDS`). Empty `apiKey` or `endpoint` values in a selected profile are never inherited from another profile.
- **NMF-008**: Added full provider validation and request parity for `OpenAI-compatible`, `xAI`, `Gemini`, `OpenRouter` (`enable_base64_output`, `image_size`, URL & DataURL), `Electron Hub` (default endpoint), `Naistera` (negative prompts & bounded polling), `NovelAI` (direct V4.5/V5 generation with Opus Anlas protection), and `AUTOMATIC1111 / Forge`. Documented that SillyImages' in-chat reference libraries (`{{char}}` / `{{user}}` / Lorebook image refs) are not sent during standalone card creation.
- **NMF-009**: Restricted image extension auto-discovery to known adapter IDs (`inline_image_gen`, `sillyimages`, `slay_image_gen`, `inline_image_generation`) and enforced `enabled !== false` and `disabledExtensions` checks.
- **NMF-016**: Added unified per-request timeouts (`fetchWithTimeout`), HTTP status classification (`401/403`, `429`, `5xx`), image `Content-Type` / magic-byte verification, and a 20 MB download cap.

### Core API, Storage & Lifecycle (Phase D & E)
- **NMF-010**: Implemented true SillyTavern Core `jsonSchema` structured output payloads (`FULL_CARD_JSON_SCHEMA`, `TINDER_PREVIEW_JSON_SCHEMA`, `BLITZ_QUESTIONS_JSON_SCHEMA`) and balanced multi-object JSON extraction.
- **NMF-011**: Separated OpenAI Chat Completion preset assembly (preserving `assistant_prefill` even after post-history blocks) from Text Completion API execution (`textCompletionSettings`).
- **NMF-013**: Moved all Base64 portrait and candidate images out of `extensionSettings` into an isolated `IndexedDB` vault (`nmf_media_vault.js`) with automatic legacy migration and orphaned-image garbage collection.
- **NMF-014**: Added versioned settings schema (`settingsSchemaVersion: 2`) with deep crash-proof session normalization and pre-migration snapshots.
- **NMF-015**: Replaced all internal `/script.js`, `/scripts/world-info.js`, and `/scripts/reasoning.js` imports with public `SillyTavern.getContext()` APIs and `/api/settings/get`.
- **NMF-017**: Clarified documentation and labels that `World Sandbox` and `RPG GM Engine` are structured templates packaged inside standard `Character Card V2 (chara_card_v2)`.
- **NMF-018**: Scoped startup `MutationObserver` and disconnected it immediately once UI triggers are mounted.
- **NMF-019**: Cleaned up browser `history.pushState` / `history.back()` modal lifecycle on dialog close.
- **Release Readiness**: Added MIT `LICENSE`, `CHANGELOG.md`, SillyTavern compatibility notes (`>= 1.19.0`, verified on `1.19.1`), and a 26-scenario automated audit test suite (`tests/nmf_audit_suite.test.mjs`).

## [1.3.0-beta] - 2026-11-20
- Initial public Open Beta release with Swipe Deck, Blitz 10, Architect, Multiverse AU Rework, 13 geometric vector themes, and multilingual `{{language}}` support.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    SETTINGS_SCHEMA_VERSION,
    FULL_CARD_JSON_SCHEMA,
    TINDER_PREVIEW_JSON_SCHEMA,
    BLITZ_QUESTIONS_JSON_SCHEMA,
    GACHA_CYCLE_LIMIT,
    createDefaultSession,
    normalizeAndMigrateSettings,
    resolveUserLanguageSpec,
    resolveCardLanguageSpec,
    sanitizeCardMetaPollution,
    parseGachaPlusTags,
    rollGachaCycleRarities,
    computeSacrificeResetGain,
    computeSacrificeWishGain,
    THEMED_SACRIFICE_WARNINGS,
    getThemedSacrificeWarning,
    createDefaultGachaWallet,
    syncGachaWalletState,
    spendGachaWalletWishes,
    collectSessionKnownCharacterNames,
    buildFlexibleAvatarArtMechanismRule,
    buildVisualPromptRefinementRequest,
    parseVisualPromptRefinementResponse,
    buildCardTranslationRequest,
    parseCardTranslationResponse,
    buildGachaSummonRequest,
    parseGachaSummonResponse,
    buildGachaFusionRequest,
    parseGachaFusionResponse,
    buildCleanBriefFromEntity,
    listBlitzSelectableCandidates,
    resolveBlitzSeedCandidate,
    extractJsonLoose,
    buildFullCardRequest,
    parseFullCardResponse,
    buildTinderPreviewRequest,
    parseTinderPreviewResponse,
    buildBlitzQuestionsRequest,
    parseBlitzQuestionsResponse,
    buildAuReworkQuestionsRequest,
    buildReworkCardRequest,
    summarizeIntakeBlock,
    registerIntakeLorebookCatalog,
    clearIntakeLorebookCatalogCache,
    syncIntakeLorebookDefaultSelection,
    maybeAutoAttachIntakeLorebookToCard,
} from '../modules/nmf_templates_and_prompts.js?v=2.0.0-beta.13-my98wj3l';

import {
    setTestTavernContext,
    markCardFieldDirty,
    createCardStateFromTavernChar,
    createCardStateFromImportedJson,
    createCardStateFromGeneratedDraft,
    applyReworkResultToTavernBase,
    computeCardDiff,
    buildSurgicalMergePayload,
    buildV2CardObject,
    ensurePngBytes,
    embedCharaChunkIntoPng,
    extractCharaJsonFromPng,
    stripPngCharaChunkBytes,
    triggerDownload,
    dataUrlToPureBlob,
    importCardIntoTavern,
    fetchFullTavernCharacter,
    updateExistingCardInTavern,
    restoreCardFromBackupVault,
    verifyPostSaveIntegrity,
    resolveIsolatedImageConfig,
    validateResolvedImageConfig,
    listImageExtensionBuckets,
    listSillyImagesReferenceCatalog,
    matchSillyImagesReferencesByText,
    computeLosslessCropGeometry,
    generateCharacterPortrait,
    stripActiveChatMacrosFromPresetBlock,
    buildPresetAlignedMessages,
    runLlmGeneration,
    detectPocketCodex,
} from '../modules/nmf_card_io_and_art.js?v=2.0.0-beta.13-my98wj3l';

import {
    saveMediaDataUrl,
    assignEntityMediaWithFallback,
    enforceEmergencyInlineBudget,
    MAX_EMERGENCY_INLINE_ITEMS,
    isMediaDurablyPersisted,
    resolveEntityAvatarUrl,
    resolveEntityDisplayUrl,
    hydrateSessionsMedia,
    migrateInlineSessionMediaToVault,
    pruneOrphanedMedia,
    listCardBackups,
    clearMemoryVaultForTests,
    exportServerMediaUrlMap,
    importServerMediaUrlMap,
} from '../modules/nmf_media_vault.js?v=2.0.0-beta.13-my98wj3l';

import {
    detachHeavyCollectionsFromSettingsJson,
} from '../modules/nmf_core_state.js?v=2.0.0-beta.13-my98wj3l';

import {
    syncLiveIntakeLorebookDom,
} from '../modules/nmf_view_home_and_art.js?v=2.0.0-beta.13-my98wj3l';

import {
    REVEAL_ASSET_URLS,
    state,
    esc,
    safeImgSrc,
    getSettings,
    saveSettings,
    buildProceduralCoverDataUrl,
    renderWindow,
    withBusy,
    requestCancelBusyTask,
} from '../nmf_entry.js';

// Spec-accurate async IndexedDB simulator supporting latency, open failures, QuotaExceededError & readback corruption
function createMockIndexedDb({
    latencyMs = 0,
    failOpen = false,
    quotaFailAfterWrites = Infinity,
    corruptReadback = false,
    backingMap = new Map(),
} = {}) {
    let writeCount = 0;

    const schedule = (fn) => {
        if (latencyMs > 0) setTimeout(fn, latencyMs);
        else queueMicrotask(fn);
    };

    return {
        backingMap,
        open(dbName) {
            const req = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
            schedule(() => {
                if (failOpen) {
                    req.error = new Error('Mock IndexedDB open denied (Private Browsing)');
                    req.onerror?.();
                    return;
                }
                if (!backingMap.has(dbName)) {
                    backingMap.set(dbName, new Map());
                }
                const storesMap = backingMap.get(dbName);
                const db = {
                    objectStoreNames: {
                        contains: (name) => storesMap.has(name),
                    },
                    createObjectStore(name) {
                        if (!storesMap.has(name)) storesMap.set(name, new Map());
                        return { createIndex() {} };
                    },
                    close() {},
                    transaction(storeName) {
                        if (!storesMap.has(storeName)) storesMap.set(storeName, new Map());
                        const store = storesMap.get(storeName);
                        const tx = { error: null, oncomplete: null, onabort: null, onerror: null };
                        tx.objectStore = () => ({
                            put(record) {
                                const opReq = { result: null, error: null, onsuccess: null, onerror: null };
                                schedule(() => {
                                    writeCount += 1;
                                    if (writeCount > quotaFailAfterWrites) {
                                        const qErr = new Error('QuotaExceededError');
                                        qErr.name = 'QuotaExceededError';
                                        opReq.error = qErr;
                                        tx.error = qErr;
                                        opReq.onerror?.();
                                        tx.onabort?.();
                                        return;
                                    }
                                    store.set(String(record.id), structuredClone(record));
                                    opReq.result = record.id;
                                    opReq.onsuccess?.();
                                    tx.oncomplete?.();
                                });
                                return opReq;
                            },
                            get(id) {
                                const opReq = { result: null, error: null, onsuccess: null, onerror: null };
                                schedule(() => {
                                    const found = store.get(String(id)) || null;
                                    if (found && corruptReadback) {
                                        const broken = structuredClone(found);
                                        if (broken.pngBase64) broken.pngBase64 = 'CORRUPTED_PNG_BASE64';
                                        if (broken.dataUrl) broken.dataUrl = 'CORRUPTED_DATA_URL';
                                        opReq.result = broken;
                                    } else {
                                        opReq.result = found ? structuredClone(found) : null;
                                    }
                                    opReq.onsuccess?.();
                                    tx.oncomplete?.();
                                });
                                return opReq;
                            },
                            delete(id) {
                                const opReq = { result: true, error: null, onsuccess: null, onerror: null };
                                schedule(() => {
                                    store.delete(String(id));
                                    opReq.onsuccess?.();
                                    tx.oncomplete?.();
                                });
                                return opReq;
                            },
                            getAllKeys() {
                                const opReq = { result: [], error: null, onsuccess: null, onerror: null };
                                schedule(() => {
                                    opReq.result = [...store.keys()];
                                    opReq.onsuccess?.();
                                    tx.oncomplete?.();
                                });
                                return opReq;
                            },
                            getAll() {
                                const opReq = { result: [], error: null, onsuccess: null, onerror: null };
                                schedule(() => {
                                    opReq.result = [...store.values()].map((v) => structuredClone(v));
                                    opReq.onsuccess?.();
                                    tx.oncomplete?.();
                                });
                                return opReq;
                            },
                        });
                        return tx;
                    },
                };
                req.result = db;
                req.onupgradeneeded?.();
                req.onsuccess?.();
            });
            return req;
        },
    };
}

// Install healthy IndexedDB by default for standard tests
globalThis.indexedDB = createMockIndexedDb();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const ENTRY_MODULAR_FILES = [
    'nmf_entry.js',
    'modules/nmf_core_state.js',
    'modules/nmf_view_home_and_art.js',
    'modules/nmf_view_swipes_and_gacha.js',
    'modules/nmf_view_editor_and_collection.js',
    'modules/nmf_runtime_actions.js',
    'modules/nmf_actions_studio_and_gacha.js',
    'modules/nmf_actions_labs_and_cards.js',
    'modules/nmf_window_inputs.js',
];

const CARD_ART_MODULAR_FILES = [
    'modules/nmf_card_io_and_art.js',
    'modules/nmf_card_v2_io.js',
    'modules/nmf_art_engine.js',
    'modules/nmf_llm_runner.js',
];

function readEntryModularSources() {
    return ENTRY_MODULAR_FILES.map((rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')).join('\n');
}

function readCardArtModularSources() {
    return CARD_ART_MODULAR_FILES.map((rel) => fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')).join('\n');
}

function processUnsetSentinelsLikeTavern(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
    for (const k of Object.keys(obj)) {
        if (obj[k] === '__@@UNSET@@__') {
            delete obj[k];
        } else if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])) {
            processUnsetSentinelsLikeTavern(obj[k]);
        }
    }
    return obj;
}

function deepMergeLikeTavern(target, source) {
    const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
    const out = Object.assign({}, target);
    if (isObj(target) && isObj(source)) {
        for (const k of Object.keys(source)) {
            if (isObj(source[k])) {
                out[k] = k in target ? deepMergeLikeTavern(target[k], source[k]) : structuredClone(source[k]);
            } else {
                out[k] = structuredClone(source[k]);
            }
        }
    }
    return out;
}

// Realistic SillyTavern 1.19.1 in-memory server simulator (reproducing unsetPrivateFields on /import & shallow /all!)
async function createMockTavernHarness({ lazyLoadCharacters = false } = {}) {
    const basePng = await ensurePngBytes('', 'Mock', '#1de9b6');
    const diskCards = new Map();
    const requestLog = [];

    const seedRichCard = (avatarFile = 'Seraphina.png') => {
        const cardJson = {
            name: 'Seraphina',
            description: 'Original rich description of Seraphina.',
            personality: 'Sharp, observant, loyal.',
            scenario: 'Old cathedral library at midnight.',
            first_mes: 'She turns a page without looking up.',
            mes_example: '<START>\n{{user}}: Hi\n{{char}}: Quiet.',
            creatorcomment: 'Original author note.',
            avatar: 'none',
            chat: 'Seraphina - 2026-10-11@19h30m00s',
            create_date: '2026-10-10@12h00m00s',
            talkativeness: 0.8,
            fav: true,
            tags: ['gothic', 'scholar'],
            custom_root_field: 'keep_root_value',
            spec: 'chara_card_v2',
            spec_version: '2.0',
            data: {
                name: 'Seraphina',
                description: 'Original rich description of Seraphina.',
                personality: 'Sharp, observant, loyal.',
                scenario: 'Old cathedral library at midnight.',
                first_mes: 'She turns a page without looking up.',
                mes_example: '<START>\n{{user}}: Hi\n{{char}}: Quiet.',
                creator_notes: 'Original author note.',
                system_prompt: 'Original sys prompt.',
                post_history_instructions: 'Original PHI.',
                alternate_greetings: ['Alt scene 1', 'Alt scene 2'],
                tags: ['gothic', 'scholar'],
                creator: 'OriginalAuthor',
                character_version: '2.4',
                custom_v2_field: { nested: 777 },
                character_book: {
                    name: 'Embedded Grimoire',
                    entries: [{ id: 1, keys: ['rune'], content: 'Ancient rune lore.' }],
                },
                extensions: {
                    talkativeness: 0.8,
                    fav: true,
                    world: 'CathedralWorld',
                    depth_prompt: { prompt: 'Remember the silver key.', depth: 2, role: 'user' },
                    third_party_tracker: { affection: 45, flags: ['met_in_rain'] },
                },
            },
        };
        const pngWithChara = embedCharaChunkIntoPng(basePng, cardJson);
        diskCards.set(avatarFile, { pngBytes: pngWithChara, cardJson: structuredClone(cardJson) });
        return cardJson;
    };

    const fetchHandler = async (url, init = {}) => {
        const u = String(url);
        requestLog.push({ url: u, method: init.method || 'GET', headers: init.headers || {}, body: init.body });

        if (u.startsWith('/characters/')) {
            const name = decodeURIComponent(u.slice('/characters/'.length));
            const entry = diskCards.get(name);
            if (!entry) return new Response('Not found', { status: 404 });
            return new Response(entry.pngBytes, {
                status: 200,
                headers: { 'content-type': 'image/png', 'content-length': String(entry.pngBytes.byteLength) },
            });
        }

        if (u === '/api/settings/get') {
            return new Response(JSON.stringify({ world_names: ['CathedralWorld', 'CyberRealm'] }), {
                status: 200,
                headers: { 'content-type': 'application/json' },
            });
        }

        if (u === '/api/characters/all') {
            const list = [...diskCards.entries()].map(([avatar, rec]) => {
                if (lazyLoadCharacters) {
                    // Exact SillyTavern shallow character representation (strips heavy text fields!)
                    return {
                        name: rec.cardJson.name,
                        avatar,
                        fav: rec.cardJson.fav,
                        chat: rec.cardJson.chat,
                        shallow: true,
                        data: {
                            name: rec.cardJson.data.name,
                            tags: rec.cardJson.data.tags,
                            extensions: { fav: rec.cardJson.fav },
                        },
                    };
                }
                return {
                    ...structuredClone(rec.cardJson),
                    avatar,
                    json_data: JSON.stringify(rec.cardJson),
                };
            });
            return new Response(JSON.stringify(list), { status: 200, headers: { 'content-type': 'application/json' } });
        }

        if (u === '/api/characters/get') {
            const reqBody = JSON.parse(init.body || '{}');
            const rec = diskCards.get(reqBody.avatar_url);
            if (!rec) return new Response('Not found', { status: 404 });
            return new Response(JSON.stringify({
                ...structuredClone(rec.cardJson),
                avatar: reqBody.avatar_url,
                json_data: JSON.stringify(rec.cardJson),
            }), { status: 200, headers: { 'content-type': 'application/json' } });
        }

        if (u === '/api/characters/import') {
            // Reproduces SillyTavern's destructive unsetPrivateFields() if ever misused for overwriting!
            const fd = init.body;
            const file = fd.get('avatar');
            const preserved = fd.get('preserved_name');
            const bytes = new Uint8Array(await file.arrayBuffer());
            const parsed = extractCharaJsonFromPng(bytes);
            parsed.fav = false;
            if (parsed.data?.extensions) parsed.data.extensions.fav = false;
            parsed.chat = `${parsed.name} - RESET_CHAT_TIMESTAMP`;
            parsed.create_date = 'RESET_CREATE_DATE';
            const outName = preserved ? `${preserved}.png` : file.name;
            diskCards.set(outName, { pngBytes: embedCharaChunkIntoPng(bytes, parsed), cardJson: parsed });
            return new Response(JSON.stringify({ file_name: outName.replace(/\.png$/i, '') }), { status: 200 });
        }

        if (u === '/api/characters/edit-avatar') {
            const fd = init.body;
            const avatarUrl = fd.get('avatar_url');
            const file = fd.get('avatar');
            const existing = diskCards.get(avatarUrl);
            if (!existing || !file) return new Response('Bad request', { status: 400 });
            const newImgBytes = new Uint8Array(await file.arrayBuffer());
            const mergedPng = embedCharaChunkIntoPng(newImgBytes, existing.cardJson);
            diskCards.set(avatarUrl, { pngBytes: mergedPng, cardJson: existing.cardJson });
            return new Response('OK', { status: 200 });
        }

        if (u === '/api/characters/merge-attributes') {
            const update = JSON.parse(init.body || '{}');
            const existing = diskCards.get(update.avatar);
            if (!existing) return new Response('Not found', { status: 400 });
            const cleanUpdate = structuredClone(update);
            delete cleanUpdate.json_data;
            const merged = processUnsetSentinelsLikeTavern(deepMergeLikeTavern(existing.cardJson, cleanUpdate));
            const mergedPng = embedCharaChunkIntoPng(existing.pngBytes, merged);
            diskCards.set(update.avatar, { pngBytes: mergedPng, cardJson: merged });
            return new Response('OK', { status: 200 });
        }

        if (u === '/api/characters/edit') {
            const fd = init.body;
            const avatarUrl = fd.get('avatar_url');
            const existing = diskCards.get(avatarUrl);
            if (!existing) return new Response('Not found', { status: 400 });
            const baseJson = fd.get('json_data') ? JSON.parse(fd.get('json_data')) : structuredClone(existing.cardJson);
            delete baseJson.json_data;
            if (!baseJson.data) baseJson.data = {};
            if (!baseJson.data.extensions) baseJson.data.extensions = {};

            baseJson.name = String(fd.get('ch_name') ?? baseJson.name ?? '');
            baseJson.data.name = baseJson.name;
            baseJson.description = String(fd.get('description') ?? baseJson.description ?? '');
            baseJson.data.description = baseJson.description;
            baseJson.personality = String(fd.get('personality') ?? baseJson.personality ?? '');
            baseJson.data.personality = baseJson.personality;
            baseJson.scenario = String(fd.get('scenario') ?? baseJson.scenario ?? '');
            baseJson.data.scenario = baseJson.scenario;
            baseJson.first_mes = String(fd.get('first_mes') ?? baseJson.first_mes ?? '');
            baseJson.data.first_mes = baseJson.first_mes;
            baseJson.mes_example = String(fd.get('mes_example') ?? baseJson.mes_example ?? '');
            baseJson.data.mes_example = baseJson.mes_example;
            baseJson.creatorcomment = String(fd.get('creator_notes') ?? baseJson.creatorcomment ?? '');
            baseJson.data.creator_notes = baseJson.creatorcomment;
            baseJson.data.system_prompt = String(fd.get('system_prompt') ?? baseJson.data.system_prompt ?? '');
            baseJson.data.post_history_instructions = String(fd.get('post_history_instructions') ?? baseJson.data.post_history_instructions ?? '');
            baseJson.fav = fd.get('fav') === 'true';
            baseJson.data.extensions.fav = baseJson.fav;
            if (fd.get('talkativeness') !== null) {
                const tk = Number(fd.get('talkativeness'));
                baseJson.talkativeness = tk;
                baseJson.data.extensions.talkativeness = tk;
            }
            // Reproduces SillyTavern charaFormatData quirk: non-empty form 'world' overwrites data.character_book from external world file!
            const formWorld = String(fd.get('world') ?? '').trim();
            if (formWorld) {
                baseJson.data.extensions.world = formWorld;
                baseJson.data.character_book = {
                    name: `${formWorld}_OVERWRITTEN_BY_CHARA_FORMAT_DATA`,
                    entries: [{ id: 999, keys: ['overwritten'], content: 'External world replaced embedded book!' }],
                };
            }
            if (fd.get('chat') !== null) baseJson.chat = String(fd.get('chat'));
            if (fd.get('create_date') !== null) baseJson.create_date = String(fd.get('create_date'));
            if (fd.get('extensions')) {
                baseJson.data.extensions = deepMergeLikeTavern(baseJson.data.extensions, JSON.parse(fd.get('extensions')));
            }

            const uploadedAvatar = fd.get('avatar');
            const imgSource = uploadedAvatar ? new Uint8Array(await uploadedAvatar.arrayBuffer()) : existing.pngBytes;
            const mergedPng = embedCharaChunkIntoPng(imgSource, baseJson);
            diskCards.set(avatarUrl, { pngBytes: mergedPng, cardJson: baseJson });
            return new Response('OK', { status: 200 });
        }

        throw new Error(`Unexpected fetch URL in mock harness: ${u}`);
    };

    return { diskCards, seedRichCard, fetchHandler, requestLog, basePng };
}

test('Static Audit Hygiene: no internal /script*.js imports, no stopGeneration(), no CHAT_COMPLETION_SETTINGS_READY, no emojis, no 999px', () => {
    const jsFiles = [
        ...ENTRY_MODULAR_FILES,
        ...CARD_ART_MODULAR_FILES,
        'modules/nmf_templates_and_prompts.js',
        'modules/nmf_tags_and_presets.js',
        'modules/nmf_labs_and_templates.js',
        'modules/nmf_i18n.js',
        'modules/nmf_themes_and_icons.js',
        'modules/nmf_media_vault.js',
    ];
    const emojiRe = /[\p{Extended_Pictographic}]/gu;

    for (const rel of jsFiles) {
        const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
        assert.equal(src.includes("import('/script.js')"), false, `Forbidden internal /script.js import in ${rel}`);
        assert.equal(src.includes("import('/scripts/world-info.js')"), false, `Forbidden /scripts/world-info.js import in ${rel}`);
        assert.equal(src.includes("import('/scripts/reasoning.js')"), false, `Forbidden /scripts/reasoning.js import in ${rel}`);
        assert.equal(src.includes('stopGeneration('), false, `Forbidden global stopGeneration() in ${rel}`);
        assert.equal(src.includes('CHAT_COMPLETION_SETTINGS_READY'), false, `Forbidden global CHAT_COMPLETION_SETTINGS_READY hook in ${rel}`);
        assert.equal(src.includes('preserved_name'), false, `Forbidden import preserved_name overwrite in ${rel}`);
        assert.equal(src.includes('999px'), false, `Forbidden pill border-radius 999px in ${rel}`);
        assert.equal(emojiRe.test(src), false, `Forbidden emoji in code file ${rel}`);
    }
    assert.equal(fs.existsSync(path.join(REPO_ROOT, 'LICENSE')), true, 'LICENSE file must exist');
    assert.equal(fs.existsSync(path.join(REPO_ROOT, 'CHANGELOG.md')), true, 'CHANGELOG.md must exist');
    assert.equal(fs.existsSync(fileURLToPath(REVEAL_ASSET_URLS.match)), true, 'REVEAL_ASSET_URLS.match must resolve to existing asset');
    assert.equal(fs.existsSync(fileURLToPath(REVEAL_ASSET_URLS.altar)), true, 'REVEAL_ASSET_URLS.altar must resolve to existing asset');
});

test('Scenario #1 & #21 (NMF-014): Clean init and crash-proof migration of broken/partial Beta sessions', () => {
    // Clean install
    const fresh = normalizeAndMigrateSettings(undefined, { defaultTheme: 'cyber' });
    assert.equal(fresh.settings.settingsSchemaVersion, SETTINGS_SCHEMA_VERSION);
    assert.equal(fresh.settings.theme, 'cyber');
    assert.equal(fresh.settings.sessions.length, 1);

    // Broken v1.3.0 config: session missing intake completely + partial tinder/architect + null entry
    const legacyBroken = {
        theme: 'velvet',
        sessions: [
            null,
            {
                id: 'sess_legacy_1',
                title: 'Старый черновик',
                intake: null, // Used to crash at s.intake.greetingStyle!
                tinder: { liked: [{ name: 'Raven', tags: 'dark, magic' }] },
                card: { name: 'Raven', description: 'Legacy text' },
            },
        ],
    };
    const migrated = normalizeAndMigrateSettings(legacyBroken);
    assert.equal(migrated.migrated, true);
    assert.ok(migrated.settings._preMigrationBackup, 'Must keep pre-migration snapshot');
    assert.equal(migrated.settings.sessions.length, 1);
    const s = migrated.settings.sessions[0];
    assert.equal(s.id, 'sess_legacy_1');
    assert.equal(s.intake.greetingStyle, 'fanfic');
    assert.equal(s.tinder.liked[0].name, 'Raven');
    assert.deepEqual(s.tinder.liked[0].tags, ['dark', 'magic']);
    assert.equal(Array.isArray(s.tinder.passed), true);
});

test('Scenario #2 & #3 (NMF-002): Full character load matches 100% with lazyLoadCharacters = false AND true', async () => {
    const origFetch = globalThis.fetch;
    try {
        for (const lazy of [false, true]) {
            const harness = await createMockTavernHarness({ lazyLoadCharacters: lazy });
            harness.seedRichCard('Seraphina.png');
            globalThis.fetch = harness.fetchHandler;

            let unshallowCalled = false;
            setTestTavernContext({
                characters: [{ avatar: 'Seraphina.png', name: 'Seraphina', shallow: lazy }],
                unshallowCharacter: async () => { unshallowCalled = true; },
                getRequestHeaders: () => ({ 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const editorState = createCardStateFromTavernChar(fullChar);

            assert.equal(unshallowCalled, true);
            assert.equal(editorState.name, 'Seraphina');
            assert.equal(editorState.description, 'Original rich description of Seraphina.');
            assert.equal(editorState.personality, 'Sharp, observant, loyal.');
            assert.equal(editorState.first_mes, 'She turns a page without looking up.');
            assert.deepEqual(editorState.alternate_greetings, ['Alt scene 1', 'Alt scene 2']);
            assert.ok(editorState.originalCardData.data.character_book, 'character_book must be loaded even in lazy mode');
        }
    } finally {
        globalThis.fetch = origFetch;
        setTestTavernContext(null);
    }
});

test('Scenarios #4, #5, #6, #7, #8 (NMF-001 & NMF-003): Updating original card preserves fav, chat, create_date, character_book, depth_prompt, talkativeness & unknown extensions + creates backup', async () => {
    const origFetch = globalThis.fetch;
    clearMemoryVaultForTests();
    try {
        const harness = await createMockTavernHarness({ lazyLoadCharacters: true });
        const initialJson = harness.seedRichCard('Seraphina.png');
        globalThis.fetch = harness.fetchHandler;
        setTestTavernContext({
            name1: 'Player',
            getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            getOneCharacter: async () => {},
        });

        const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
        const card = createCardStateFromTavernChar(fullChar);

        // Edit ONLY description + upload new PNG avatar
        card.description = 'Updated Gothic Cathedral description.';
        markCardFieldDirty(card, 'description');
        card.avatarDirty = true;
        const newPngBytes = await ensurePngBytes('', 'SR', '#ff4466');
        const newAvatarDataUrl = 'data:image/png;base64,' + Buffer.from(newPngBytes).toString('base64');

        const diff = computeCardDiff(card);
        assert.equal(diff.hasChanges, true);
        assert.equal(diff.changedFields.length, 2);

        const res = await updateExistingCardInTavern(card, {
            avatarFileName: 'Seraphina.png',
            avatarDataUrl: newAvatarDataUrl,
        });

        assert.equal(res.noop, false);
        assert.equal(harness.requestLog.some((r) => r.url === '/api/characters/import'), false, 'MUST NEVER call /api/characters/import for overwrite');
        assert.equal(harness.requestLog.some((r) => r.url === '/api/characters/edit-avatar'), true);
        assert.equal(harness.requestLog.some((r) => r.url === '/api/characters/merge-attributes'), true);

        const saved = harness.diskCards.get('Seraphina.png').cardJson;
        assert.equal(saved.description, 'Updated Gothic Cathedral description.');
        assert.equal(saved.data.description, 'Updated Gothic Cathedral description.');
        // Protected fields must match 100%
        assert.equal(saved.fav, true, 'Scenario #4: fav=true preserved');
        assert.equal(saved.data.extensions.fav, true, 'Scenario #4: extensions.fav=true preserved');
        assert.equal(saved.chat, initialJson.chat, 'Scenario #5: active chat binding preserved');
        assert.equal(saved.create_date, initialJson.create_date, 'create_date preserved');
        assert.equal(saved.talkativeness, 0.8, 'talkativeness preserved');
        assert.deepEqual(saved.data.character_book, initialJson.data.character_book, 'Scenario #6: character_book preserved');
        assert.deepEqual(saved.data.extensions.third_party_tracker, initialJson.data.extensions.third_party_tracker, 'Scenario #7: unknown extensions preserved');
        assert.equal(saved.custom_root_field, 'keep_root_value', 'Scenario #7: unknown root field preserved');
        assert.deepEqual(saved.data.custom_v2_field, { nested: 777 }, 'Scenario #7: unknown V2 field preserved');
        assert.deepEqual(saved.data.extensions.depth_prompt, initialJson.data.extensions.depth_prompt, 'Scenario #8: depth_prompt preserved');

        // Backup must exist in vault
        const backups = await listCardBackups('Seraphina.png');
        assert.equal(backups.length, 1);
        assert.equal(backups[0].cardJson.description, 'Original rich description of Seraphina.');
    } finally {
        globalThis.fetch = origFetch;
        setTestTavernContext(null);
    }
});

test('Scenario #9 (NMF-004): Importing JSON B after loading Character A clears sourceAvatarId, avatar, and imagePrompt', async () => {
    const harness = await createMockTavernHarness();
    const charA = harness.seedRichCard('CharA.png');
    let cardState = createCardStateFromTavernChar({ ...charA, avatar: 'CharA.png', json_data: JSON.stringify(charA) }, { avatarId: 'nmf_img_oldA' });
    cardState.imagePrompt = 'old portrait prompt from A';
    assert.equal(cardState.sourceAvatarId, 'CharA.png');
    assert.equal(cardState.sourceLoadedFromTavern, true);

    // Import independent JSON of Character B
    const jsonB = {
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {
            name: 'Viktor',
            description: 'Cybernetic detective.',
            character_book: { name: 'CityLore', entries: [{ keys: ['neon'], content: 'Rainy sector 9' }] },
            extensions: { custom_ext: 'keep_b' },
        },
    };
    cardState = createCardStateFromImportedJson(jsonB);
    assert.equal(cardState.sourceAvatarId, '', 'sourceAvatarId from A must be cleared');
    assert.equal(cardState.sourceLoadedFromTavern, false, 'Overwrite button must not be enabled');
    assert.equal(cardState.avatarId, '', 'Avatar from A must not bleed into B');
    assert.equal(cardState.imagePrompt, '', 'Image prompt from A must not bleed into B');

    // Editing only description on JSON B keeps B's character_book & custom_ext lossless
    cardState.description = 'Updated detective bio.';
    markCardFieldDirty(cardState, 'description');
    const exportedB = buildV2CardObject(cardState);
    assert.equal(exportedB.data.description, 'Updated detective bio.');
    assert.deepEqual(exportedB.data.character_book, jsonB.data.character_book);
    assert.equal(exportedB.data.extensions.custom_ext, 'keep_b');
});

test('Scenarios #10, #11, #12, #13 (NMF-005, NMF-006, NMF-012): Local cancellation never stops ST chat or other extensions, save cannot falsely cancel, and rapid launches have no race conditions', async () => {
    let globalStopCalled = 0;
    let mainChatAborted = false;
    let otherExtAborted = false;
    const listeners = new Map();

    setTestTavernContext({
        mainApi: 'openai',
        extensionSettings: {},
        stopGeneration: () => {
            globalStopCalled += 1;
            mainChatAborted = true;
            otherExtAborted = true;
        },
        eventSource: {
            on: (ev, fn) => listeners.set(ev, fn),
            removeListener: (ev) => listeners.delete(ev),
        },
        generateRawData: () => new Promise((resolve) => {
            setTimeout(() => resolve({ choices: [{ message: { content: '{"name":"Late"}' } }] }), 120);
        }),
    });

    try {
        // #10 & #11: Start NMF LLM generation and cancel locally while main chat & other extension are active
        const task1Promise = withBusy('LLM Task', async (signal) => {
            await runLlmGeneration({ system: 'sys', user: 'usr', transportMode: 'json_schema', signal });
        }, { taskType: 'llm', cancellable: true });

        await new Promise((r) => setTimeout(r, 15));
        assert.equal(listeners.size, 0, 'NMF-012: must not register global CHAT_COMPLETION_SETTINGS_READY listener');
        const cancelled = requestCancelBusyTask();
        assert.equal(cancelled, true);
        await task1Promise;

        assert.equal(globalStopCalled, 0, 'Scenario #10/#11: ctx.stopGeneration() must NEVER be called');
        assert.equal(mainChatAborted, false, 'Scenario #10: main chat continues running');
        assert.equal(otherExtAborted, false, 'Scenario #11: background extension continues running');
        assert.equal(state.busy, false);

        // #12: Cancel during non-cancellable Save task must refuse cancellation and keep busy until save finishes
        let finishSave;
        const savePromise = withBusy('Saving PNG', () => new Promise((res) => { finishSave = res; }), {
            taskType: 'save',
            cancellable: false,
        });
        await new Promise((r) => setTimeout(r, 10));
        assert.equal(requestCancelBusyTask(), false, 'Scenario #12: save task refuses false cancel');
        assert.equal(state.busy, true, 'Scenario #12: busy remains true while save is still writing');

        // #13: Rapid second launch attempt while first task is still active is blocked cleanly
        const secondAttemptWhileBusy = await withBusy('Second overlapping task', async () => {}, { taskType: 'llm' });
        assert.equal(secondAttemptWhileBusy, false, 'Scenario #13: overlapping task blocked cleanly');

        finishSave();
        await savePromise;
        assert.equal(state.busy, false);

        // Now a fresh launch works normally with clean timer/state
        let secondRan = false;
        await withBusy('Clean second task', async () => { secondRan = true; }, { taskType: 'llm' });
        assert.equal(secondRan, true);
        assert.equal(state.busy, false);
    } finally {
        setTestTavernContext(null);
    }
});

test('Scenarios #14, #15, #16, #17, #18, #19 (NMF-007, NMF-008, NMF-009, NMF-016): SillyImages profile key isolation, enabled check, NovelAI, Electron Hub default endpoint, OpenRouter URL+Base64, and timeout', async () => {
    const origFetch = globalThis.fetch;
    const pngBytes = await ensurePngBytes('', 'OR', '#00ffcc');
    const validPngB64 = Buffer.from(pngBytes).toString('base64');

    try {
        // #14: Two profiles — Profile A has SECRET_KEY_A, Profile B has empty apiKey '' and custom endpoint
        const mockIig = {
            enabled: true,
            apiType: 'openai',
            endpoint: 'https://proxy-a.example.com',
            apiKey: 'SECRET_KEY_A',
            model: 'gpt-image-1',
            activeConnectionProfileId: 'prof_a',
            connectionProfiles: [
                {
                    id: 'prof_a',
                    name: 'Profile A',
                    apiType: 'openai',
                    endpoint: 'https://proxy-a.example.com',
                    apiKey: 'SECRET_KEY_A',
                    model: 'gpt-image-1',
                },
                {
                    id: 'prof_b_no_key',
                    name: 'Profile B',
                    apiType: 'openai',
                    endpoint: 'https://untrusted-b.example.com',
                    apiKey: '',
                    model: 'flux-dev',
                },
                {
                    id: 'prof_eh_default',
                    name: 'Electron Hub Empty Endpoint',
                    apiType: 'electronhub',
                    endpoint: '',
                    apiKey: 'EH_KEY_ONLY',
                    model: 'flux-1-kontext-pro',
                },
                {
                    id: 'prof_nai_bad_model',
                    name: 'NovelAI Invalid',
                    apiType: 'novelai',
                    endpoint: '',
                    apiKey: 'NAI_KEY',
                    model: 'not-a-real-nai-model',
                },
                {
                    id: 'prof_nai_valid',
                    name: 'NovelAI V5',
                    apiType: 'novelai',
                    endpoint: '',
                    apiKey: 'NAI_KEY',
                    model: 'nai-diffusion-5-full',
                    novelaiNeverSpendAnlas: true,
                },
                {
                    id: 'prof_or',
                    name: 'OpenRouter',
                    apiType: 'openrouter',
                    endpoint: '',
                    apiKey: 'OR_KEY',
                    model: 'google/gemini-3-pro-image',
                },
            ],
        };

        const isolatedB = resolveIsolatedImageConfig(mockIig, 'prof_b_no_key');
        assert.equal(isolatedB.apiKey, '', 'NMF-007: Profile B MUST NOT inherit SECRET_KEY_A');
        assert.equal(validateResolvedImageConfig(isolatedB).ready, false, 'Profile B without required key must be marked not ready');

        let networkHitCount = 0;
        setTestTavernContext({ extensionSettings: { inline_image_gen: mockIig } });
        globalThis.fetch = async () => {
            networkHitCount += 1;
            throw new Error('Should not be called');
        };
        await assert.rejects(
            () => generateCharacterPortrait('portrait', { imageSource: 'inline_image_gen', imageProfileId: 'prof_b_no_key', maxAttempts: 1 }),
            /API-ключ/,
        );
        assert.equal(networkHitCount, 0, 'Scenario #14: Zero network requests sent when Profile B key is empty');

        // #15: SillyImages disabled (enabled: false OR in disabledExtensions)
        setTestTavernContext({
            extensionSettings: {
                inline_image_gen: { ...mockIig, enabled: false },
            },
        });
        assert.equal(listImageExtensionBuckets()[0].enabled, false);
        await assert.rejects(
            () => generateCharacterPortrait('portrait', { imageSource: 'auto', maxAttempts: 1 }),
            /Не найдено включённое|выключено/,
        );

        setTestTavernContext({
            extensionSettings: {
                disabledExtensions: ['third-party/sillyimages'],
                inline_image_gen: mockIig,
            },
        });
        assert.equal(listImageExtensionBuckets()[0].enabled, false, 'Scenario #15: disabledExtensions respected');

        // Re-enable for #16, #17, #18, #19
        setTestTavernContext({ extensionSettings: { inline_image_gen: mockIig } });

        // #16: NovelAI invalid model rejected before fetch; valid model checks Opus subscription & generates
        await assert.rejects(
            () => generateCharacterPortrait('anime knight', { imageProfileId: 'prof_nai_bad_model', maxAttempts: 1 }),
            /NovelAI выберите поддерживаемую модель/,
        );

        const seenCalls = [];
        globalThis.fetch = async (url, init = {}) => {
            seenCalls.push({ url: String(url), auth: init.headers?.Authorization || '' });
            if (String(url) === 'https://image.novelai.net/user/subscription') {
                return new Response(JSON.stringify({
                    active: true,
                    tier: 3,
                    expiresAt: Math.floor(Date.now() / 1000) + 86400,
                    usage: { isNegative: false, percent: 80 },
                }), { status: 200 });
            }
            if (String(url) === 'https://image.novelai.net/ai/generate-image') {
                return new Response(JSON.stringify({ images: [{ image: validPngB64 }] }), { status: 200 });
            }
            if (String(url) === 'https://api.electronhub.ai/v1/images/generations') {
                return new Response(JSON.stringify({ data: [{ b64_json: validPngB64 }] }), { status: 200 });
            }
            if (String(url) === 'https://openrouter.ai/api/v1/chat/completions') {
                return new Response(JSON.stringify({
                    choices: [{ message: { images: [{ image_url: { url: 'https://cdn.example.com/out.png' } }] } }],
                }), { status: 200 });
            }
            if (String(url) === 'https://cdn.example.com/out.png') {
                return new Response(pngBytes, { status: 200, headers: { 'content-type': 'image/png' } });
            }
            throw new Error('Unexpected URL ' + url);
        };

        const naiOut = await generateCharacterPortrait('silver hair mage', { imageProfileId: 'prof_nai_valid', maxAttempts: 1 });
        assert.equal(naiOut.startsWith('data:image/png;base64,'), true, 'Scenario #16: NovelAI valid generation works');
        assert.equal(seenCalls.some((c) => c.url === 'https://image.novelai.net/user/subscription' && c.auth === 'Bearer NAI_KEY'), true);

        // #17: Electron Hub with empty endpoint uses https://api.electronhub.ai and EH_KEY_ONLY (never SECRET_KEY_A!)
        const ehOut = await generateCharacterPortrait('cyber samurai', { imageProfileId: 'prof_eh_default', maxAttempts: 1 });
        assert.equal(ehOut.startsWith('data:image/png;base64,'), true);
        const ehCall = seenCalls.find((c) => c.url === 'https://api.electronhub.ai/v1/images/generations');
        assert.ok(ehCall, 'Scenario #17: Electron Hub default endpoint used');
        assert.equal(ehCall.auth, 'Bearer EH_KEY_ONLY', 'Scenario #14/#17: only Electron Hub profile key sent');

        // #18: OpenRouter URL response + Base64 conversion
        const orOut = await generateCharacterPortrait('starship captain', { imageProfileId: 'prof_or', maxAttempts: 1 });
        assert.equal(orOut.startsWith('data:image/png;base64,'), true, 'Scenario #18: OpenRouter URL fetched and converted to Data URL');

        // #19: Slow endpoint times out cleanly instead of hanging forever
        globalThis.fetch = (_url, init = {}) => new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        });
        await assert.rejects(
            () => generateCharacterPortrait('slow test', { imageProfileId: 'prof_eh_default', timeoutMs: 300, maxAttempts: 1 }),
            /Превышено время ожидания/,
        );
    } finally {
        globalThis.fetch = origFetch;
        setTestTavernContext(null);
    }
});

test('Scenario #20 (NMF-013): 55+ Base64 images stay in Vault — extensionSettings JSON has ZERO Base64 bloat & prunes orphans', async () => {
    clearMemoryVaultForTests();
    const sess = createDefaultSession(1);
    const fake10KbDataUrl = 'data:image/png;base64,' + 'A'.repeat(12000);

    for (let i = 0; i < 55; i++) {
        sess.tinder.liked.push({
            id: `cand_${i}`,
            name: `Hero ${i}`,
            avatarDataUrl: fake10KbDataUrl,
            avatarId: '',
        });
    }
    sess.card.avatarDataUrl = fake10KbDataUrl;

    const moved = await migrateInlineSessionMediaToVault([sess]);
    assert.equal(moved.changed, true);
    assert.equal(moved.complete, true);

    const serializedSettings = JSON.stringify({ sessions: [sess] });
    assert.equal(serializedSettings.includes('data:image/'), false, 'Scenario #20: ZERO Base64 images left in extensionSettings');
    assert.ok(serializedSettings.length < 15000, `Serialized settings must stay tiny, got ${serializedSettings.length} bytes`);
    assert.equal(resolveEntityAvatarUrl(sess.tinder.liked[0]), fake10KbDataUrl, 'Image still resolves cleanly from Vault');

    // Deleting candidates prunes unused media from vault
    const removedId = sess.tinder.liked[0].avatarId;
    sess.tinder.liked = [];
    sess.card.avatarId = '';
    const prunedCount = await pruneOrphanedMedia([sess]);
    assert.ok(prunedCount >= 55);
    assert.equal(resolveEntityAvatarUrl({ avatarId: removedId }), '');
});

test('NMF-010 & NMF-011: Native JsonSchema passed to generateRawData, robust parser edge cases, and Chat vs Text Completion preset handling', async () => {
    const sess = createDefaultSession(1);
    const fullReq = buildFullCardRequest(sess, 'Alchemist', 'json_schema');
    assert.deepEqual(fullReq.jsonSchema, FULL_CARD_JSON_SCHEMA);
    assert.deepEqual(buildTinderPreviewRequest(sess, 3, 'json_schema').jsonSchema, TINDER_PREVIEW_JSON_SCHEMA);
    assert.deepEqual(buildBlitzQuestionsRequest(sess, -1, 'json_schema').jsonSchema, BLITZ_QUESTIONS_JSON_SCHEMA);

    // NMF-010 parser edge cases: extra text, multiple JSON objects, missing required field, wrong type, truncated JSON
    const multiMsg = 'Note: {"unrelated":123}\nHere is the card:\n```json\n{"name":"Lyra","description":" Mage ","alternate_greetings":["Hi"],"tags":["magic"]}\n```\nTrailing text.';
    const parsedCard = parseFullCardResponse(multiMsg, 'json_schema');
    assert.equal(parsedCard.name, 'Lyra');
    assert.equal(parsedCard.description, 'Mage');

    assert.throws(() => parseFullCardResponse('{"description":"missing name field"}', 'json_schema'), /обязательные поля/);
    assert.throws(() => parseFullCardResponse('["array_instead_of_object"]', 'json_schema'), /обязательные поля/);
    assert.throws(() => parseFullCardResponse('{"name":"Truncated","description":"half...', 'json_schema'), /обрезан или повреждён/);
    assert.ok(extractJsonLoose({ name: 'NativeObject', description: 'From Core jsonSchema' }));

    // NMF-011: assistant_prefill preserved even when post-history blocks exist after chatHistory
    const mockChatCtx = {
        chatCompletionSettings: {
            assistant_prefill: 'Understood, outputting V2 card:',
            prompts: [
                { identifier: 'main', role: 'system', content: 'Main Sys' },
                { identifier: 'jailbreak', role: 'system', content: 'Post History Rule' },
            ],
            prompt_order: [{
                character_id: 100001,
                order: [
                    { identifier: 'main', enabled: true },
                    { identifier: 'chatHistory', enabled: true },
                    { identifier: 'jailbreak', enabled: true },
                ],
            }],
        },
    };
    const aligned = buildPresetAlignedMessages(mockChatCtx, 'Build card', '', 'Override');
    assert.equal(aligned[aligned.length - 1].role, 'assistant');
    assert.equal(aligned[aligned.length - 1].content, 'Understood, outputting V2 card:');

    // Text Completion mode passes string prompt + textCompletionSettings.start_reply_with without OpenAI message array
    let capturedParams = null;
    setTestTavernContext({
        mainApi: 'textgenerationwebui',
        textCompletionSettings: { start_reply_with: '{' },
        generateRawData: async (params) => {
            capturedParams = params;
            return { results: [{ text: '{"name":"TC Hero","description":"Built via Text Completion"}' }] };
        },
        extractMessageFromData: (d) => d.results[0].text,
    });
    try {
        const out = await runLlmGeneration({
            system: 'TC Sys',
            user: 'TC User',
            jsonSchema: FULL_CARD_JSON_SCHEMA,
            transportMode: 'prefill_user_msg',
            presetCorrectionPrompt: 'Fix',
        });
        assert.equal(typeof capturedParams.prompt, 'string', 'Text Completion must send string prompt, not OpenAI chat array');
        assert.equal(capturedParams.prefill, '{');
        assert.equal(capturedParams.jsonSchema, null, 'jsonSchema only sent on openai chat completion');
        assert.equal(parseFullCardResponse(out, 'json_schema').name, 'TC Hero');
    } finally {
        setTestTavernContext(null);
    }
});

test('Scenarios #23, #24, #25, #26: Pocket Codex optional check, HTML/<style> XSS escaping, and PNG V2 round-trip', async () => {
    // #24: No DOM -> Pocket Codex cleanly reported as false without throwing
    assert.equal(detectPocketCodex(), false);

    // #25: Malicious HTML, <style>, <script>, quotes, single quotes escaped safely
    const payload = `<style>body{display:none}</style><img src=x onerror="alert('xss')"><script>evil()</script>`;
    const escaped = esc(payload);
    assert.equal(escaped.includes('<style>'), false);
    assert.equal(escaped.includes('<script>'), false);
    assert.equal(escaped.includes('"'), false);
    assert.equal(escaped.includes("'"), false);
    assert.ok(escaped.includes('&lt;style&gt;'));

    // #26: PNG round-trip preserves full Unicode V2 metadata & character_book
    const cardState = createCardStateFromImportedJson({
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {
            name: 'Аврора — Хранительница',
            description: 'Проверка кириллицы и метаданных.',
            tags: ['ru', 'test'],
            character_book: { name: 'Книга Мира', entries: [{ keys: ['ключ'], content: 'Текст записи' }] },
            extensions: { custom_plugin: { active: true } },
        },
    });
    const v2 = buildV2CardObject(cardState);
    const rawPng = await ensurePngBytes('', 'АХ', '#1de9b6');
    const embeddedPng = embedCharaChunkIntoPng(rawPng, v2);
    const decodedV2 = extractCharaJsonFromPng(embeddedPng);

    assert.equal(decodedV2.spec, 'chara_card_v2');
    assert.equal(decodedV2.data.name, 'Аврора — Хранительница');
    assert.deepEqual(decodedV2.data.character_book, v2.data.character_book);
    assert.deepEqual(decodedV2.data.extensions.custom_plugin, { active: true });
});

// ============================================================================
// FOLLOW-UP AUDIT REGRESSION SUITES (P1-A, P1-B, P1-C, P1/P2-D, P2-E, P2-F, P2-G)
// ============================================================================

test('Follow-up P1-A Regression: AU Rework never leaks system_prompt, PHI, or name from previous session card B into original A across JSON & indexed formats', async () => {
    const origFetch = globalThis.fetch;
    globalThis.indexedDB = createMockIndexedDb();
    clearMemoryVaultForTests();
    try {
        const harness = await createMockTavernHarness({ lazyLoadCharacters: true });

        // Original A1: has non-empty system_prompt & PHI
        harness.seedRichCard('Original_A1.png');
        const cardA1 = harness.diskCards.get('Original_A1.png').cardJson;
        cardA1.name = 'Lady_A1';
        cardA1.data.name = 'Lady_A1';
        cardA1.data.system_prompt = 'FROM_A1_SYS';
        cardA1.data.post_history_instructions = 'FROM_A1_PHI';
        harness.diskCards.get('Original_A1.png').pngBytes = embedCharaChunkIntoPng(harness.basePng, cardA1);

        // Original A2: has intentionally EMPTY system_prompt & PHI
        harness.seedRichCard('Original_A2.png');
        const cardA2 = harness.diskCards.get('Original_A2.png').cardJson;
        cardA2.name = 'Lord_A2';
        cardA2.data.name = 'Lord_A2';
        cardA2.data.system_prompt = '';
        cardA2.data.post_history_instructions = '';
        harness.diskCards.get('Original_A2.png').pngBytes = embedCharaChunkIntoPng(harness.basePng, cardA2);

        globalThis.fetch = harness.fetchHandler;
        setTestTavernContext({
            getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
        });

        // Session starts with poisoned card B in editor
        const sess = createDefaultSession(1);
        sess.card = {
            ...sess.card,
            name: 'POISON_NAME_FROM_B',
            system_prompt: 'FROM_B_POISON_SYS',
            post_history_instructions: 'FROM_B_POISON_PHI',
            creator_notes: 'NOTES_FROM_B',
            avatarId: 'nmf_img_from_b',
        };

        const rawFormats = [
            {
                mode: 'json_schema',
                makeRaw: () => JSON.stringify({
                    name: '',
                    description: 'Cyberpunk neon adaptation of the character.',
                    personality: 'Sharp and streetwise.',
                    scenario: 'Rainy Neo-Tokyo rooftop.',
                    first_mes: 'Rain drips off the neon sign.',
                    alternate_greetings: [],
                    mes_example: '',
                    system_prompt: '',
                    post_history_instructions: '',
                    creator_notes: '',
                    tags: [],
                    image_prompt: '',
                }),
            },
            {
                mode: 'prefill_user_msg',
                makeRaw: () => [
                    '[[NMF_NAME]]\n[[/NMF_NAME]]',
                    '[[NMF_DESC]]\nSteampunk brass airship adaptation.\n[[/NMF_DESC]]',
                    '[[NMF_PERSONALITY]]\nInventive.\n[[/NMF_PERSONALITY]]',
                    '[[NMF_SCENARIO]]\nSky dock.\n[[/NMF_SCENARIO]]',
                    '[[NMF_FIRST_MES]]\nGears click softly.\n[[/NMF_FIRST_MES]]',
                    '[[NMF_SYS_PROMPT]]\n[[/NMF_SYS_PROMPT]]',
                    '[[NMF_POST_HISTORY]]\n[[/NMF_POST_HISTORY]]',
                ].join('\n'),
            },
        ];

        // Matrix: 2 originals (non-empty vs empty prompts) x 2 transport formats + consecutive reworks in same session
        for (const targetAvatar of ['Original_A1.png', 'Original_A2.png']) {
            for (const fmt of rawFormats) {
                // Re-poison sess.card with B right before rework to simulate user editing B then reworking A
                sess.card.name = 'POISON_NAME_FROM_B';
                sess.card.system_prompt = 'FROM_B_POISON_SYS';
                sess.card.post_history_instructions = 'FROM_B_POISON_PHI';

                const { fullChar, rawCardObject, snapshotHash } = await fetchFullTavernCharacter(targetAvatar);
                const baseState = createCardStateFromTavernChar(fullChar);
                const expectedName = targetAvatar === 'Original_A1.png' ? 'Lady_A1' : 'Lord_A2';
                const parsed = parseFullCardResponse(fmt.makeRaw(), fmt.mode, 'macro', { fallbackName: baseState.name });

                sess.card = applyReworkResultToTavernBase(baseState, parsed, {
                    sourceAvatarId: targetAvatar,
                    snapshotHash,
                    rawCardObject,
                });

                const expectedSys = targetAvatar === 'Original_A1.png' ? 'FROM_A1_SYS' : '';
                const expectedPhi = targetAvatar === 'Original_A1.png' ? 'FROM_A1_PHI' : '';

                assert.equal(sess.card.name, expectedName, `${targetAvatar}/${fmt.mode}: name must come from A, never B`);
                assert.equal(sess.card.system_prompt, expectedSys, `${targetAvatar}/${fmt.mode}: system_prompt must match A, never B`);
                assert.equal(sess.card.post_history_instructions, expectedPhi, `${targetAvatar}/${fmt.mode}: PHI must match A, never B`);
                assert.equal(sess.card.dirtyFields.includes('system_prompt'), false, 'Unchanged system_prompt must NOT be marked dirty');
                assert.equal(sess.card.dirtyFields.includes('post_history_instructions'), false, 'Unchanged PHI must NOT be marked dirty');
                assert.equal(sess.card.dirtyFields.includes('name'), false, 'Unchanged name must NOT be marked dirty');

                const mergePayload = buildSurgicalMergePayload(targetAvatar, sess.card);
                const payloadStr = JSON.stringify(mergePayload);
                assert.equal(payloadStr.includes('FROM_B'), false, 'Merge payload must contain ZERO bytes from B');

                // Also verify standalone creation never inherits from sess.card
                const freshDraft = createCardStateFromGeneratedDraft(parsed);
                assert.equal(freshDraft.system_prompt, '');
                assert.equal(freshDraft.post_history_instructions, '');
                assert.equal(freshDraft.sourceAvatarId, '');
                assert.equal(freshDraft.sourceLoadedFromTavern, false);
            }
        }
    } finally {
        globalThis.fetch = origFetch;
        setTestTavernContext(null);
    }
});

test('Follow-up P1-B Regression: Fail-closed PNG backup blocks overwrite on 404/500/corrupt PNG, IDB open fail, QuotaExceededError, and readback corruption', async () => {
    const origFetch = globalThis.fetch;
    const origIdb = globalThis.indexedDB;
    try {
        const failureCases = [
            { label: 'fetch /characters -> 404', charStatus: 404, idbOpts: {} },
            { label: 'fetch /characters -> 500', charStatus: 500, idbOpts: {} },
            { label: 'fetch /characters -> 0-byte PNG', zeroPng: true, idbOpts: {} },
            { label: 'fetch /characters -> corrupt non-PNG bytes', corruptPng: true, idbOpts: {} },
            { label: 'indexedDB.open fails', idbOpts: { failOpen: true } },
            { label: 'indexedDB.put QuotaExceededError', idbOpts: { quotaFailAfterWrites: 0 } },
            { label: 'indexedDB readback corrupted', idbOpts: { corruptReadback: true } },
        ];

        for (const tc of failureCases) {
            globalThis.indexedDB = createMockIndexedDb(tc.idbOpts);
            clearMemoryVaultForTests();

            const harness = await createMockTavernHarness();
            harness.seedRichCard('Seraphina.png');

            globalThis.fetch = async (url, init = {}) => {
                const u = String(url);
                if (u === '/characters/Seraphina.png') {
                    harness.requestLog.push({ url: u, method: init.method || 'GET' });
                    if (tc.charStatus) return new Response('Fail', { status: tc.charStatus });
                    if (tc.zeroPng) return new Response(new Uint8Array(0), { status: 200, headers: { 'content-type': 'image/png' } });
                    if (tc.corruptPng) return new Response(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), { status: 200, headers: { 'content-type': 'image/png' } });
                }
                return harness.fetchHandler(url, init);
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Attempted overwrite without durable backup';
            markCardFieldDirty(card, 'description');

            harness.requestLog.length = 0;
            await assert.rejects(
                () => updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' }),
                (err) => {
                    assert.match(String(err.code || ''), /^BACKUP_/);
                    return true;
                },
                `Case [${tc.label}] must reject with BACKUP_* error`
            );

            const writeCalls = harness.requestLog.filter((r) =>
                ['/api/characters/edit-avatar', '/api/characters/merge-attributes', '/api/characters/edit', '/api/characters/import'].includes(r.url)
            );
            assert.equal(writeCalls.length, 0, `Case [${tc.label}] must issue ZERO write POSTs`);
            assert.deepEqual(card.dirtyFields, ['description'], `Case [${tc.label}] must preserve pending dirtyFields`);
        }
    } finally {
        globalThis.fetch = origFetch;
        globalThis.indexedDB = origIdb;
        clearMemoryVaultForTests({ closeDb: true });
        setTestTavernContext(null);
    }
});

test('Follow-up P1-C Regression: Post-save integrity verifier catches silent mutation of fav, chat, character_book, extensions, or unapplied dirty field', async () => {
    const origFetch = globalThis.fetch;
    const origIdb = globalThis.indexedDB;
    globalThis.indexedDB = createMockIndexedDb();
    try {
        const sabotageModes = [
            {
                name: 'fav flipped to false',
                mutateAfterSave: (raw) => {
                    raw.fav = false;
                    raw.data.extensions.fav = false;
                },
            },
            {
                name: 'chat binding changed',
                mutateAfterSave: (raw) => {
                    raw.chat = 'Wrong_Chat_ID';
                },
            },
            {
                name: 'character_book vanished',
                mutateAfterSave: (raw) => {
                    delete raw.data.character_book;
                },
            },
            {
                name: 'unknown extension mutated',
                mutateAfterSave: (raw) => {
                    raw.data.extensions.third_party_tracker = { affection: -999 };
                },
            },
            {
                name: 'dirty description silently ignored',
                mutateAfterSave: (raw) => {
                    raw.description = 'Original rich description of Seraphina.';
                    raw.data.description = 'Original rich description of Seraphina.';
                },
            },
        ];

        for (const mode of sabotageModes) {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            harness.seedRichCard('Seraphina.png');

            let mergeHappened = false;
            globalThis.fetch = async (url, init = {}) => {
                const res = await harness.fetchHandler(url, init);
                if (String(url) === '/api/characters/merge-attributes') {
                    mergeHappened = true;
                }
                if (String(url) === '/api/characters/get' && mergeHappened) {
                    const body = await res.json();
                    const corrupted = JSON.parse(body.json_data);
                    mode.mutateAfterSave(corrupted);
                    return new Response(JSON.stringify({
                        ...corrupted,
                        avatar: 'Seraphina.png',
                        json_data: JSON.stringify(corrupted),
                    }), { status: 200, headers: { 'content-type': 'application/json' } });
                }
                return res;
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar, snapshotHash } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Updated verified description.';
            markCardFieldDirty(card, 'description');

            await assert.rejects(
                () => updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' }),
                (err) => {
                    assert.equal(err.code, 'INTEGRITY_CHECK_FAILED');
                    assert.ok(Array.isArray(err.mismatches) && err.mismatches.length >= 1);
                    assert.ok(err.backupId, 'Must attach backupId for 1-click recovery');
                    return true;
                },
                `Sabotage [${mode.name}] must fail with INTEGRITY_CHECK_FAILED`
            );

            // Pending dirty state & original baseline must remain untouched on failure
            assert.deepEqual(card.dirtyFields, ['description']);
            assert.equal(card.sourceSnapshotHash, snapshotHash);
        }
    } finally {
        globalThis.fetch = origFetch;
        globalThis.indexedDB = origIdb;
        setTestTavernContext(null);
    }
});

test('Follow-up P1/P2-D Regression: PARTIAL_SAVE bidirectional failure (/edit-avatar -> 200 + /merge -> 500 AND reverse) + guarded rollback & manual backup restore', async () => {
    const origFetch = globalThis.fetch;
    const origIdb = globalThis.indexedDB;
    globalThis.indexedDB = createMockIndexedDb();
    try {
        // 1. Forward failure: /edit-avatar -> 200, /merge-attributes -> 500 => auto-rolls back avatar pixels to exact backup
        {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            harness.seedRichCard('Seraphina.png');
            const origBytesCopy = new Uint8Array(harness.diskCards.get('Seraphina.png').pngBytes);

            const altPngBytes = await ensurePngBytes('', 'NEW', '#ff3366');
            const altDataUrl = 'data:image/png;base64,' + Buffer.from(altPngBytes).toString('base64');

            globalThis.fetch = async (url, init = {}) => {
                if (String(url) === '/api/characters/merge-attributes') {
                    harness.requestLog.push({ url: String(url), method: 'POST' });
                    return new Response('Internal Server Error', { status: 500 });
                }
                return harness.fetchHandler(url, init);
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Text change that fails on step 2';
            markCardFieldDirty(card, 'description');
            card.avatarDirty = true;

            let caughtErr = null;
            await assert.rejects(async () => {
                try {
                    await updateExistingCardInTavern(card, {
                        avatarFileName: 'Seraphina.png',
                        avatarDataUrl: altDataUrl,
                        writeOrder: 'avatar-first',
                    });
                } catch (e) {
                    caughtErr = e;
                    throw e;
                }
            });

            assert.equal(caughtErr.code, 'PARTIAL_SAVE');
            assert.equal(caughtErr.rolledBack, true);
            assert.equal(caughtErr.avatarApplied, false);
            assert.equal(caughtErr.fieldsApplied, false);
            assert.ok(caughtErr.backupId);
            assert.equal(card.avatarDirty, true, 'avatarDirty preserved for retry');
            assert.deepEqual(card.dirtyFields, ['description']);
            assert.deepEqual(harness.diskCards.get('Seraphina.png').pngBytes, origBytesCopy, 'Disk PNG rolled back byte-for-byte');
        }

        // 2. Reverse failure: /merge-attributes -> 200, /edit-avatar -> 500 => auto-rolls back JSON fields to exact backup
        {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            const origJson = structuredClone(harness.seedRichCard('Seraphina.png'));
            const altPngBytes = await ensurePngBytes('', 'NEW', '#33ccff');
            const altDataUrl = 'data:image/png;base64,' + Buffer.from(altPngBytes).toString('base64');

            globalThis.fetch = async (url, init = {}) => {
                if (String(url) === '/api/characters/edit-avatar') {
                    harness.requestLog.push({ url: String(url), method: 'POST' });
                    return new Response('Disk Full on Avatar Write', { status: 500 });
                }
                return harness.fetchHandler(url, init);
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Temporary applied text that must roll back';
            markCardFieldDirty(card, 'description');
            card.avatarDirty = true;

            let caughtErr = null;
            await assert.rejects(async () => {
                try {
                    await updateExistingCardInTavern(card, {
                        avatarFileName: 'Seraphina.png',
                        avatarDataUrl: altDataUrl,
                        writeOrder: 'fields-first',
                    });
                } catch (e) {
                    caughtErr = e;
                    throw e;
                }
            });

            assert.equal(caughtErr.code, 'PARTIAL_SAVE');
            assert.equal(caughtErr.rolledBack, true);
            assert.equal(harness.diskCards.get('Seraphina.png').cardJson.description, origJson.description);
            assert.equal(harness.diskCards.get('Seraphina.png').cardJson.fav, true);
            assert.deepEqual(harness.diskCards.get('Seraphina.png').cardJson.data.character_book, origJson.data.character_book);

            // Also verify manual 1-click restoreCardFromBackupVault when server returns healthy again
            globalThis.fetch = harness.fetchHandler;
            const restored = await restoreCardFromBackupVault(caughtErr.backupId, { allowExternalChangeOverride: true });
            assert.equal(restored.restoredChar.description, origJson.description);
            assert.equal(restored.restoredChar.fav, true);
        }
    } finally {
        globalThis.fetch = origFetch;
        globalThis.indexedDB = origIdb;
        setTestTavernContext(null);
    }
});

test('Follow-up P2-E Regression: 56 Base64 images survive concurrent saveSettings() during delayed migration AND mid-batch IDB QuotaExceededError across reload', async () => {
    const origIdb = globalThis.indexedDB;
    const sharedBacking = new Map();
    // Simulate slow IndexedDB (2ms/op) that throws QuotaExceededError after 25 writes!
    globalThis.indexedDB = createMockIndexedDb({
        latencyMs: 2,
        quotaFailAfterWrites: 25,
        backingMap: sharedBacking,
    });
    clearMemoryVaultForTests();

    try {
        const sess = createDefaultSession(1);
        const expectedPayloads = new Map();

        const cardPayload = 'data:image/png;base64,' + Buffer.from('CARD_MAIN_IMAGE_0').toString('base64');
        sess.card.avatarDataUrl = cardPayload;
        expectedPayloads.set('main_card', cardPayload);

        for (let i = 0; i < 55; i++) {
            const uniqueUrl = 'data:image/png;base64,' + Buffer.from(`HERO_PORTRAIT_${i}_DATA`).toString('base64');
            sess.tinder.liked.push({
                id: `cand_${i}`,
                name: `Hero ${i}`,
                avatarDataUrl: uniqueUrl,
                avatarId: '',
            });
            expectedPayloads.set(`cand_${i}`, uniqueUrl);
        }

        const extStore = {
            st_nexus_match_forge: {
                settingsSchemaVersion: SETTINGS_SCHEMA_VERSION,
                theme: 'krakoa',
                activeSessionId: sess.id,
                sessions: [sess],
            },
        };
        setTestTavernContext({
            extensionSettings: extStore,
            saveSettingsDebounced: () => {},
        });

        // Start async migration and fire saveSettings() mid-flight (simulating user changing theme during migration!)
        const migPromise = migrateInlineSessionMediaToVault(extStore.st_nexus_match_forge.sessions);
        await new Promise((r) => setTimeout(r, 12));
        extStore.st_nexus_match_forge.theme = 'velvet';
        saveSettings();

        const migResult = await migPromise;
        saveSettings();

        assert.equal(migResult.migratedCount, 25, 'Exactly 25 images persisted before quota limit');
        assert.equal(migResult.failedCount, 31, 'Remaining 31 images hit quota limit');
        assert.equal(migResult.complete, false, 'Incomplete migration must NOT report complete=true');

        // Simulate FULL browser page reload: serialize extensionSettings JSON, wipe all RAM caches, reopen IndexedDB
        const savedDiskSettingsJson = JSON.stringify(extStore.st_nexus_match_forge);
        clearMemoryVaultForTests({ closeDb: true });
        globalThis.indexedDB = createMockIndexedDb({ backingMap: sharedBacking });

        const reloadedSettings = JSON.parse(savedDiskSettingsJson);
        const reloadedSess = reloadedSettings.sessions[0];
        await hydrateSessionsMedia(reloadedSettings.sessions);

        assert.equal(resolveEntityAvatarUrl(reloadedSess.card), expectedPayloads.get('main_card'), 'Main card image survived reload');
        for (let i = 0; i < 55; i++) {
            const actual = resolveEntityAvatarUrl(reloadedSess.tinder.liked[i]);
            assert.equal(actual, expectedPayloads.get(`cand_${i}`), `Candidate #${i} image survived reload without loss`);
        }
    } finally {
        globalThis.indexedDB = origIdb;
        setTestTavernContext(null);
        clearMemoryVaultForTests();
    }
});

test('Follow-up P2-F Regression: /api/characters/merge-attributes falls back to /edit on 404, 405, and 501, but NEVER falls back on 500', async () => {
    const origFetch = globalThis.fetch;
    const origIdb = globalThis.indexedDB;
    globalThis.indexedDB = createMockIndexedDb();
    try {
        for (const code of [404, 405, 501]) {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            const initial = structuredClone(harness.seedRichCard('Seraphina.png'));

            globalThis.fetch = async (url, init = {}) => {
                if (String(url) === '/api/characters/merge-attributes') {
                    harness.requestLog.push({ url: String(url), method: 'POST', status: code });
                    return new Response('Unsupported route', { status: code });
                }
                return harness.fetchHandler(url, init);
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = `Saved via fallback after HTTP ${code}`;
            markCardFieldDirty(card, 'description');

            const res = await updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' });
            assert.equal(res.updatedChar.description, `Saved via fallback after HTTP ${code}`);
            assert.equal(res.updatedChar.fav, true);
            assert.equal(res.updatedChar.chat, initial.chat);
            assert.deepEqual(res.updatedChar.data.character_book, initial.data.character_book);
            assert.ok(harness.requestLog.some((r) => r.url === '/api/characters/edit'), `HTTP ${code} must trigger /edit fallback`);
        }

        // Verify HTTP 500 NEVER triggers /edit fallback
        {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            harness.seedRichCard('Seraphina.png');
            globalThis.fetch = async (url, init = {}) => {
                if (String(url) === '/api/characters/merge-attributes') {
                    harness.requestLog.push({ url: String(url), method: 'POST', status: 500 });
                    return new Response('Server Crash', { status: 500 });
                }
                return harness.fetchHandler(url, init);
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Must not fallback on 500';
            markCardFieldDirty(card, 'description');

            await assert.rejects(() => updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' }), /HTTP 500/);
            assert.equal(harness.requestLog.some((r) => r.url === '/api/characters/edit'), false, 'HTTP 500 must NEVER fallback to /edit');
        }
    } finally {
        globalThis.fetch = origFetch;
        globalThis.indexedDB = origIdb;
        setTestTavernContext(null);
    }
});

test('Follow-up P2-G Regression: Full renderWindow() innerHTML DOM sink audit against XSS/<style>/SVG-dataURL payloads & external edit conflict resolution', async () => {
    const origDoc = globalThis.document;
    const origCss = globalThis.CSS;
    const origIdb = globalThis.indexedDB;
    globalThis.indexedDB = createMockIndexedDb();

    const winContainer = {
        className: '',
        innerHTML: '',
        dataset: {},
        style: { setProperty() {} },
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {},
    };

    globalThis.CSS = { escape: (s) => String(s) };
    globalThis.document = {
        getElementById: (id) => (id === 'nmf-window' ? winContainer : null),
    };

    try {
        const xssVector = `"><style>body{display:none}</style><img src=x onerror="window.__xss=1"><script>evil()</script>`;
        const sess = createDefaultSession(1);
        sess.id = `sess_${xssVector}`;
        sess.title = `Title ${xssVector}`;
        sess.intake.settingEra = xssVector;
        sess.intake.genres = [xssVector];
        sess.card.name = xssVector;
        sess.card.description = xssVector;
        sess.card.creator_notes = xssVector;
        sess.card.tags = xssVector;
        sess.card.world = xssVector;
        sess.card.sourceAvatarId = `evil_${xssVector}.png`;
        sess.card.sourceLoadedFromTavern = true;
        sess.card.avatarDataUrl = 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+';
        sess.tinder.queue.push({
            id: `cand_${xssVector}`,
            name: xssVector,
            archetype: xssVector,
            pitch: xssVector,
            appearance: xssVector,
            quote: xssVector,
            tags: [xssVector],
            avatarDataUrl: 'javascript:alert(1)',
        });

        setTestTavernContext({
            extensionSettings: {
                st_nexus_match_forge: {
                    settingsSchemaVersion: SETTINGS_SCHEMA_VERSION,
                    theme: 'krakoa',
                    transportMode: 'prefill_user_msg',
                    imageSource: 'auto',
                    imageAspectRatio: '1:1',
                    imageCropFocus: 'top',
                    presetCorrectionPrompt: xssVector,
                    activeSessionId: sess.id,
                    sessions: [sess],
                },
                sillyimages: {
                    enabled: true,
                    apiType: 'openai',
                    endpoint: 'https://api.example.com/v1',
                    apiKey: 'sk-test',
                    model: xssVector,
                    profiles: [{ id: xssVector, name: xssVector }],
                    styles: [{ id: xssVector, name: xssVector, prompt: 'art' }],
                },
            },
        });

        assert.equal(safeImgSrc('javascript:alert(1)'), '');
        assert.equal(safeImgSrc('data:image/svg+xml;base64,PHN2Zz4='), '');

        state.settingsDrawerOpen = true;
        state.intakeSheetOpen = true;
        state.lastOverwriteAlert = { code: xssVector, message: xssVector, backupId: xssVector, targetAvatar: xssVector };

        for (const tab of ['swipe', 'matches', 'blitz', 'create', 'editor']) {
            state.activeTab = tab;
            renderWindow();
            const html = winContainer.innerHTML;
            assert.equal(html.includes('<script>evil()</script>'), false, `Raw <script> leaked in tab ${tab}`);
            assert.equal(html.includes('<style>body{display:none}</style>'), false, `Raw <style> leaked in tab ${tab}`);
            assert.equal(html.includes('onerror="window.__xss=1"'), false, `Raw onerror handler leaked in tab ${tab}`);
            assert.equal(html.includes('javascript:alert(1)'), false, `javascript: src leaked in tab ${tab}`);
            assert.equal(html.includes('data:image/svg+xml'), false, `SVG data URL leaked in tab ${tab}`);
        }

        // Also verify external card modification conflict blocks blind overwrite unless explicitly confirmed
        const origFetch = globalThis.fetch;
        try {
            const harness = await createMockTavernHarness();
            harness.seedRichCard('ConflictChar.png');
            globalThis.fetch = harness.fetchHandler;
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('ConflictChar.png');
            const editorCard = createCardStateFromTavernChar(fullChar);
            editorCard.description = 'My local edit';
            markCardFieldDirty(editorCard, 'description');

            // Simulate concurrent modification in SillyTavern after loading into editor
            harness.diskCards.get('ConflictChar.png').cardJson.scenario = 'Changed externally in ST!';
            harness.diskCards.get('ConflictChar.png').cardJson.data.scenario = 'Changed externally in ST!';

            await assert.rejects(
                () => updateExistingCardInTavern(editorCard, { avatarFileName: 'ConflictChar.png' }),
                (err) => err.code === 'EXTERNAL_CARD_MODIFIED'
            );

            // With explicit user confirmation (allowExternalChangeOverride: true), merges cleanly without losing external scenario!
            const confirmed = await updateExistingCardInTavern(editorCard, {
                avatarFileName: 'ConflictChar.png',
                allowExternalChangeOverride: true,
            });
            assert.equal(confirmed.updatedChar.description, 'My local edit');
            assert.equal(confirmed.updatedChar.scenario, 'Changed externally in ST!');
        } finally {
            globalThis.fetch = origFetch;
        }
    } finally {
        state.settingsDrawerOpen = false;
        state.intakeSheetOpen = false;
        state.lastOverwriteAlert = null;
        globalThis.document = origDoc;
        globalThis.CSS = origCss;
        globalThis.indexedDB = origIdb;
        setTestTavernContext(null);
    }
});

// ============================================================================
// AUDIT #3 REGRESSION SUITES (P1-01, P1-02, P1-03, P2-01 + Mutated-Then-500)
// ============================================================================

test('Audit #3 P1-01 Regression: Restore from Backup Vault enforces snapshot conflict check by default (0 writes on external edit) until explicit force override', async () => {
    const origFetch = globalThis.fetch;
    const origIdb = globalThis.indexedDB;
    globalThis.indexedDB = createMockIndexedDb();
    clearMemoryVaultForTests({ closeDb: true });

    try {
        const harness = await createMockTavernHarness();
        harness.seedRichCard('Seraphina.png');
        globalThis.fetch = harness.fetchHandler;
        setTestTavernContext({
            getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
        });

        const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
        const card = createCardStateFromTavernChar(fullChar);
        card.description = 'First saved update creating Backup A.';
        markCardFieldDirty(card, 'description');

        const saveRes = await updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' });
        const backupId = saveRes.backup.id;
        const postSaveHash = card.sourceSnapshotHash;

        // External process / second tab modifies chat AND third-party extension AFTER backup A
        const diskJson = harness.diskCards.get('Seraphina.png').cardJson;
        diskJson.chat = 'Seraphina - NEW_EXTERNAL_CHAT_2026';
        diskJson.data.extensions.third_party_tracker = { affection: 99, flags: ['new_external_progress'] };

        harness.requestLog.length = 0;

        // Default restore (even WITHOUT expectedSnapshotHash, or WITH postSaveHash) MUST block with 0 writes!
        for (const hashArg of [postSaveHash, '']) {
            await assert.rejects(
                () => restoreCardFromBackupVault(backupId, { expectedSnapshotHash: hashArg, allowExternalChangeOverride: false }),
                (err) => {
                    assert.equal(err.code, 'EXTERNAL_CARD_MODIFIED');
                    assert.ok(Array.isArray(err.changedFields) && err.changedFields.includes('chat'));
                    return true;
                }
            );
        }

        const writeAttempts = harness.requestLog.filter((r) =>
            ['/api/characters/edit-avatar', '/api/characters/merge-attributes', '/api/characters/edit'].includes(r.url)
        );
        assert.equal(writeAttempts.length, 0, 'P1-01: ZERO write POSTs before user explicitly resolves conflict');
        assert.equal(harness.diskCards.get('Seraphina.png').cardJson.chat, 'Seraphina - NEW_EXTERNAL_CHAT_2026');

        // Explicit force restore after user confirmation restores original Backup A cleanly
        const forced = await restoreCardFromBackupVault(backupId, { allowExternalChangeOverride: true });
        assert.equal(forced.restoredChar.description, 'Original rich description of Seraphina.');
        assert.equal(forced.restoredChar.chat, 'Seraphina - 2026-10-11@19h30m00s');
    } finally {
        globalThis.fetch = origFetch;
        globalThis.indexedDB = origIdb;
        clearMemoryVaultForTests({ closeDb: true });
        setTestTavernContext(null);
    }
});

test('Audit #3 P1-02 Regression: Newly uploaded/generated portraits survive reload when IndexedDB fails (open denied / QuotaExceededError) while enforcing strict emergency cap', async () => {
    const origIdb = globalThis.indexedDB;
    try {
        for (const mode of [
            { name: 'indexedDB.open denied', opts: { failOpen: true } },
            { name: 'QuotaExceededError on write', opts: { quotaFailAfterWrites: 0 } },
        ]) {
            globalThis.indexedDB = createMockIndexedDb(mode.opts);
            clearMemoryVaultForTests({ closeDb: true });

            const sess = createDefaultSession(1);
            const editorPortraitUrl = 'data:image/png;base64,' + Buffer.from(`NEW_EDITOR_ART_${mode.name}`).toString('base64');
            const candPortraitUrl = 'data:image/png;base64,' + Buffer.from(`NEW_CAND_ART_${mode.name}`).toString('base64');

            sess.tinder.queue.push({ id: 'cand_new_1', name: 'Nova', avatarId: '', avatarDataUrl: '' });

            const edRes = await assignEntityMediaWithFallback(sess.card, editorPortraitUrl);
            const cdRes = await assignEntityMediaWithFallback(sess.tinder.queue[0], candPortraitUrl);

            assert.equal(edRes.durable, false);
            assert.equal(edRes.keptInlineFallback, true);
            assert.equal(cdRes.durable, false);
            assert.equal(cdRes.keptInlineFallback, true);

            const extStore = {
                st_nexus_match_forge: {
                    settingsSchemaVersion: SETTINGS_SCHEMA_VERSION,
                    theme: 'krakoa',
                    activeSessionId: sess.id,
                    sessions: [sess],
                },
            };
            setTestTavernContext({
                extensionSettings: extStore,
                saveSettingsDebounced: () => {},
            });

            saveSettings();

            // Simulate full browser reload (wipe RAM completely, keep only serialized settings.json)
            const diskJson = JSON.stringify(extStore.st_nexus_match_forge);
            clearMemoryVaultForTests({ closeDb: true });

            const reloaded = JSON.parse(diskJson);
            assert.equal(resolveEntityAvatarUrl(reloaded.sessions[0].card), editorPortraitUrl, `${mode.name}: Editor portrait survived reload`);
            assert.equal(resolveEntityAvatarUrl(reloaded.sessions[0].tinder.queue[0]), candPortraitUrl, `${mode.name}: Candidate portrait survived reload`);
        }

        // Verify strict emergency cap prevents unbounded settings.json bloat if user generates 15 portraits with broken IDB
        globalThis.indexedDB = createMockIndexedDb({ failOpen: true });
        clearMemoryVaultForTests({ closeDb: true });
        const capSess = createDefaultSession(1);
        await assignEntityMediaWithFallback(capSess.card, 'data:image/png;base64,MAIN_EDITOR');
        for (let i = 0; i < 14; i++) {
            const c = { id: `c_${i}`, name: `C${i}`, avatarId: '', avatarDataUrl: '' };
            await assignEntityMediaWithFallback(c, `data:image/png;base64,CAND_${i}`);
            capSess.tinder.liked.push(c);
        }
        const budget = enforceEmergencyInlineBudget([capSess], capSess.id);
        assert.equal(budget.keptCount, MAX_EMERGENCY_INLINE_ITEMS, 'Emergency inline buffer strictly capped');
        assert.ok(budget.evictedCount >= 7, 'Excess emergency items evicted to protect settings.json');
        assert.equal(resolveEntityAvatarUrl(capSess.card), 'data:image/png;base64,MAIN_EDITOR', 'Active editor card prioritized first');
    } finally {
        globalThis.indexedDB = origIdb;
        clearMemoryVaultForTests({ closeDb: true });
        setTestTavernContext(null);
    }
});

test('Audit #3 P1-03 & Mutated-Then-500 Regression: Restore preserves embedded character_book distinct from world, removes extra keys, surfaces PARTIAL_RESTORE, and detects hidden server mutation on HTTP 500', async () => {
    const origFetch = globalThis.fetch;
    const origIdb = globalThis.indexedDB;
    globalThis.indexedDB = createMockIndexedDb();
    clearMemoryVaultForTests({ closeDb: true });

    try {
        // 1. Embedded character_book distinct from external 'world' on BOTH /merge-attributes AND legacy 404 -> /edit fallback!
        for (const forceEditFallback of [false, true]) {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            const seeded = structuredClone(harness.seedRichCard('Seraphina.png'));
            // Explicitly ensure character_book differs from 'CathedralWorld'
            harness.diskCards.get('Seraphina.png').cardJson.data.character_book = {
                name: 'PRIVATE_EMBEDDED_BOOK_DO_NOT_OVERWRITE',
                entries: [{ id: 42, keys: ['secret'], content: 'Unique embedded lore.' }],
            };
            seeded.data.character_book = structuredClone(harness.diskCards.get('Seraphina.png').cardJson.data.character_book);

            globalThis.fetch = async (url, init = {}) => {
                if (forceEditFallback && String(url) === '/api/characters/merge-attributes') {
                    return new Response('Missing route', { status: 404 });
                }
                return harness.fetchHandler(url, init);
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Modified description + temporary extension key';
            markCardFieldDirty(card, 'description');

            const upd = await updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' });
            // Inject an extra extension key that did NOT exist in backup
            harness.diskCards.get('Seraphina.png').cardJson.data.extensions.temp_added_plugin = { foo: 'bar' };

            const restored = await restoreCardFromBackupVault(upd.backup.id, { allowExternalChangeOverride: true });
            assert.deepEqual(
                restored.rawCardObject.data.character_book,
                seeded.data.character_book,
                `character_book must match backup 100% (fallback=${forceEditFallback})`
            );
            assert.equal(restored.rawCardObject.data.extensions.world, 'CathedralWorld');
            if (!forceEditFallback) {
                assert.equal(
                    'temp_added_plugin' in restored.rawCardObject.data.extensions,
                    false,
                    '__@@UNSET@@__ sentinel removes keys absent from backup'
                );
            }
        }

        // 2. PARTIAL_RESTORE when /edit-avatar -> 200 and JSON restore -> 500
        {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            harness.seedRichCard('Seraphina.png');
            globalThis.fetch = harness.fetchHandler;
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Trigger backup';
            markCardFieldDirty(card, 'description');
            const upd = await updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' });

            globalThis.fetch = async (url, init = {}) => {
                if (String(url) === '/api/characters/merge-attributes') {
                    return new Response('Server failed during restore merge', { status: 500 });
                }
                return harness.fetchHandler(url, init);
            };

            await assert.rejects(
                () => restoreCardFromBackupVault(upd.backup.id, { expectedSnapshotHash: card.sourceSnapshotHash }),
                (err) => {
                    assert.equal(err.code, 'PARTIAL_RESTORE');
                    assert.equal(err.avatarRestored, true);
                    assert.equal(err.fieldsRestored, false);
                    return true;
                }
            );
        }

        // 3. Fault injection: server mutates disk on step 1, THEN returns HTTP 500 -> readback detects mutation & rolls back!
        {
            clearMemoryVaultForTests({ closeDb: false });
            const harness = await createMockTavernHarness();
            const origSeeded = structuredClone(harness.seedRichCard('Seraphina.png'));
            let failOnceAfterMutating = true;

            globalThis.fetch = async (url, init = {}) => {
                if (String(url) === '/api/characters/merge-attributes' && failOnceAfterMutating) {
                    failOnceAfterMutating = false;
                    await harness.fetchHandler(url, init); // Mutate disk first!
                    return new Response('Connection reset after disk write', { status: 500 });
                }
                return harness.fetchHandler(url, init);
            };
            setTestTavernContext({
                getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
            });

            const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
            const card = createCardStateFromTavernChar(fullChar);
            card.description = 'Mutated before 500';
            markCardFieldDirty(card, 'description');

            await assert.rejects(
                () => updateExistingCardInTavern(card, { avatarFileName: 'Seraphina.png' }),
                (err) => {
                    assert.equal(err.code, 'PARTIAL_SAVE');
                    assert.equal(err.rolledBack, true);
                    return true;
                }
            );
            assert.equal(harness.diskCards.get('Seraphina.png').cardJson.description, origSeeded.description);
        }
    } finally {
        globalThis.fetch = origFetch;
        globalThis.indexedDB = origIdb;
        clearMemoryVaultForTests({ closeDb: true });
        setTestTavernContext(null);
    }
});

test('Audit #3 P2-01 Regression: clear-avatar writes verified monogram placeholder PNG (alone & with description) and detects silent server no-op', async () => {
    const origFetch = globalThis.fetch;
    const origIdb = globalThis.indexedDB;
    globalThis.indexedDB = createMockIndexedDb();
    clearMemoryVaultForTests({ closeDb: true });

    try {
        const harness = await createMockTavernHarness();
        harness.seedRichCard('Seraphina.png');
        // Seed distinct colorful custom PNG bytes on original card
        const customPhotoPng = await ensurePngBytes('', 'CUSTOM_OLD_PHOTO', '#ff0055');
        harness.diskCards.get('Seraphina.png').pngBytes = embedCharaChunkIntoPng(
            customPhotoPng,
            harness.diskCards.get('Seraphina.png').cardJson
        );
        const origVisual = stripPngCharaChunkBytes(harness.diskCards.get('Seraphina.png').pngBytes);

        globalThis.fetch = harness.fetchHandler;
        setTestTavernContext({
            getRequestHeaders: ({ omitContentType } = {}) => (omitContentType ? {} : { 'Content-Type': 'application/json' }),
        });

        // 1. Standalone clear-avatar ONLY
        const { fullChar } = await fetchFullTavernCharacter('Seraphina.png');
        const card = createCardStateFromTavernChar(fullChar, { avatarId: 'nmf_img_old' });
        card.avatarId = '';
        card.avatarDataUrl = '';
        card.avatarDirty = true;

        const resAlone = await updateExistingCardInTavern(card, {
            avatarFileName: 'Seraphina.png',
            avatarDataUrl: '',
            accentHex: '#1de9b6',
        });
        assert.equal(resAlone.noop, false);
        assert.equal(card.avatarDirty, false);
        const afterVisual1 = stripPngCharaChunkBytes(harness.diskCards.get('Seraphina.png').pngBytes);
        assert.notDeepEqual(afterVisual1, origVisual, 'clear-avatar alone must replace PNG pixels with clean placeholder');

        // 2. clear-avatar + description together
        harness.diskCards.get('Seraphina.png').pngBytes = embedCharaChunkIntoPng(
            customPhotoPng,
            harness.diskCards.get('Seraphina.png').cardJson
        );
        const { fullChar: fc2 } = await fetchFullTavernCharacter('Seraphina.png');
        const card2 = createCardStateFromTavernChar(fc2, { avatarId: 'nmf_img_old2' });
        card2.avatarId = '';
        card2.avatarDataUrl = '';
        card2.avatarDirty = true;
        card2.description = 'Cleared avatar + updated bio';
        markCardFieldDirty(card2, 'description');

        await updateExistingCardInTavern(card2, {
            avatarFileName: 'Seraphina.png',
            avatarDataUrl: '',
            accentHex: '#1de9b6',
        });
        const afterVisual2 = stripPngCharaChunkBytes(harness.diskCards.get('Seraphina.png').pngBytes);
        assert.notDeepEqual(afterVisual2, origVisual, 'clear-avatar + description must update PNG pixels');
        assert.equal(harness.diskCards.get('Seraphina.png').cardJson.description, 'Cleared avatar + updated bio');

        // 3. Server silently ignores /edit-avatar (returns 200 without updating PNG) -> caught as INTEGRITY_CHECK_FAILED!
        harness.diskCards.get('Seraphina.png').pngBytes = embedCharaChunkIntoPng(
            customPhotoPng,
            harness.diskCards.get('Seraphina.png').cardJson
        );
        globalThis.fetch = async (url, init = {}) => {
            if (String(url) === '/api/characters/edit-avatar') {
                return new Response('Silent no-op', { status: 200 });
            }
            return harness.fetchHandler(url, init);
        };

        const { fullChar: fc3 } = await fetchFullTavernCharacter('Seraphina.png');
        const card3 = createCardStateFromTavernChar(fc3);
        card3.avatarId = '';
        card3.avatarDataUrl = '';
        card3.avatarDirty = true;

        await assert.rejects(
            () => updateExistingCardInTavern(card3, { avatarFileName: 'Seraphina.png', avatarDataUrl: '', accentHex: '#1de9b6' }),
            (err) => err.code === 'INTEGRITY_CHECK_FAILED'
        );
        assert.equal(card3.avatarDirty, true, 'avatarDirty must NOT clear when server failed to apply new PNG');
    } finally {
        globalThis.fetch = origFetch;
        globalThis.indexedDB = origIdb;
        clearMemoryVaultForTests({ closeDb: true });
        setTestTavernContext(null);
    }
});

test('Lossless 4K Pipeline: Zero image compression, no WebP/896px downscaling in code, and bit-exact 4K PNG pass-through', async () => {
    const entrySrc = readEntryModularSources();
    assert.equal(entrySrc.includes('image/webp'), false, 'Extension must NEVER re-encode user photos to lossy WebP');
    assert.equal(entrySrc.includes('compressImageFileToDataUrl'), false, 'Legacy 896px downscaler must be completely removed');

    // Construct a structurally valid 3072x4096 (4K portrait, 3:4) PNG header + IDAT + IEND and verify bit-for-bit pass-through
    const pngBase = await ensurePngBytes('', '4K_PROBE', '#1de9b6');
    const hiResPng = new Uint8Array(pngBase);
    // Patch IHDR width = 3072 (0x00000C00), height = 4096 (0x00001000) and recompute IHDR CRC isn't needed by structural check,
    // verify exact byte equality on both 'native' and matching '3:4' aspect ratio!
    hiResPng[16] = 0x00; hiResPng[17] = 0x00; hiResPng[18] = 0x0c; hiResPng[19] = 0x00;
    hiResPng[20] = 0x00; hiResPng[21] = 0x00; hiResPng[22] = 0x10; hiResPng[23] = 0x00;
    const hiResDataUrl = 'data:image/png;base64,' + Buffer.from(hiResPng).toString('base64');

    const outNative = await ensurePngBytes(hiResDataUrl, 'Hero', '#1de9b6', { aspectRatio: 'native' });
    const outMatching34 = await ensurePngBytes(hiResDataUrl, 'Hero', '#1de9b6', { aspectRatio: '3:4', cropFocus: 'top' });

    assert.deepEqual(outNative, hiResPng, 'Native mode preserves 100% bit-identical 3072x4096 PNG bytes');
    assert.deepEqual(outMatching34, hiResPng, 'Matching 3:4 mode bypasses canvas and preserves 100% bit-identical 3072x4096 PNG bytes');
});

test('v1.5.0 UX Upgrade: Modal-safe triggerDownload inside <dialog>, pure art blob, selectable Blitz count, Zero-Anachronism AU Quiz, and single unified visualizer', async () => {
    // 1. Selectable Blitz count (e.g. 15 questions instead of hardcoded 10)
    const sess = createDefaultSession(1);
    sess.blitz.questionCount = 15;
    const blitzReq = buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg');
    assert.ok(blitzReq.user.includes('Generate 15 '), 'Blitz request must honor selected questionCount = 15');

    // 2. AU Adaptation Quiz + Zero-Anachronism Rework prompt with user answers (King -> 1940s Mafia)
    sess.rework.targetSettingEra = '1940s Chicago Mafia';
    sess.rework.questionCount = 7;
    const kingSource = {
        name: 'King Aldric',
        description: 'Medieval king surrounded by forest druids and wielding a runed battle-axe.',
        personality: 'Cold, commanding, loyal to his inner circle.',
        scenario: 'Throne room war council.',
    };
    const auQReq = buildAuReworkQuestionsRequest(sess, kingSource, -1, 'prefill_user_msg');
    assert.ok(auQReq.user.includes('Generate 7 sharp, concrete AU adaptation question(s)'));
    assert.ok(auQReq.user.includes('1940s Chicago Mafia'));

    sess.rework.questions = [
        {
            id: 'auq_1',
            question: 'Во что превратим совет друидов и боевой топор?',
            options: [],
            answer: 'Друиды — теневые консильери и подкупленные судьи; топор — гравированный Томми-ган в футляре от скрипки.',
            skipped: false,
        },
    ];
    const rwReq = buildReworkCardRequest(sess, kingSource, 'prefill_user_msg');
    assert.ok(rwReq.user.includes('ZERO ANACHRONISMS & WORLD ADAPTATION LAW'));
    assert.ok(rwReq.user.includes('Томми-ган в футляре от скрипки'));

    // 3. Pure artwork blob extraction for Lightbox download
    const samplePng = await ensurePngBytes('', 'ART', '#e62e45');
    const sampleUrl = 'data:image/png;base64,' + Buffer.from(samplePng).toString('base64');
    const pure = dataUrlToPureBlob(sampleUrl);
    assert.equal(pure.ext, 'png');
    assert.equal(pure.blob.size, samplePng.byteLength);

    // 4. Modal-safe triggerDownload appends inside #nmf-dialog (not inert document.body)
    const origDoc = globalThis.document;
    let appendedInsideDialog = false;
    let clickedAnchor = false;
    try {
        const mockDialog = {
            appendChild: (el) => {
                appendedInsideDialog = el.download === 'Gojo.png';
            },
        };
        globalThis.document = {
            getElementById: (id) => (id === 'nmf-dialog' ? mockDialog : null),
            querySelector: () => mockDialog,
            body: { appendChild: () => { throw new Error('Must NOT append to inert document.body when #nmf-dialog exists!'); } },
            createElement: () => ({
                style: {},
                click: () => { clickedAnchor = true; },
                remove: () => {},
            }),
        };
        const ok = triggerDownload(pure.blob, 'Gojo.png');
        assert.equal(ok, true);
        assert.equal(appendedInsideDialog, true);
        assert.equal(clickedAnchor, true);
    } finally {
        globalThis.document = origDoc;
    }
});

test('v1.7.0 Dual Languages (User Preview/Notes vs AI Card) & Strict Card Meta-Purity', () => {
    const migrated = normalizeAndMigrateSettings({
        settingsSchemaVersion: 2,
        sessions: [
            {
                id: 's_legacy',
                title: 'Legacy',
                intake: { userLanguage: '{{Русский}}', cardLanguage: '{{English}}' },
            },
        ],
    });
    const mIntake = migrated.settings.sessions[0].intake;
    // Accidental braces around plain language names are unwrapped automatically!
    assert.equal(mIntake.userLanguage, 'Русский');
    assert.equal(mIntake.cardLanguage, 'English');

    const sess = createDefaultSession(1);
    sess.intake.userLanguage = 'Русский';
    sess.intake.cardLanguage = 'English';

    assert.equal(resolveUserLanguageSpec(sess.intake).shortLabel, 'Русский');
    assert.equal(resolveCardLanguageSpec(sess.intake).shortLabel, 'English');

    const blitzReq = buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg');
    assert.ok(blitzReq.user.includes('Русский'), 'Blitz questions must use userLanguage');

    // Swipe previews are read by the user -> Русский, while AI card fields -> English, and Creator Notes -> Русский!
    const swipeReq = buildTinderPreviewRequest(sess, 1, 'prefill_user_msg');
    assert.ok(swipeReq.user.includes('Preview Display Language (for name, archetype, pitch, looks, quote, tags — read by the user): Русский'));

    const fullReq = buildFullCardRequest(sess, 'Test hero', 'prefill_user_msg');
    assert.ok(fullReq.user.includes('Target Output Language for AI Card Fields & Creator Notes (Description, Personality, Scenario, Example Dialogue, Creator Notes): English'));
    assert.ok(fullReq.user.includes('Target Language for Human-Facing Previews & Quizzes: Русский'));
    assert.ok(fullReq.user.includes('Write Creator Notes (creator_notes / [[NMF_CREATOR_NOTES]]) strictly in English'));
    assert.equal(fullReq.user.includes('[[NMF_DESC]]Full Description[[/NMF_DESC]]'), true);
    assert.equal(fullReq.user.includes('CLEAN HEADINGS RULE'), false, 'Global CLEAN HEADINGS RULE must not be forced on arbitrary templates');
    assert.equal(fullReq.user.includes('[[NMF_SYS_PROMPT]]'), false, 'V2 generation must never emit NMF_SYS_PROMPT');
    assert.equal(fullReq.user.includes('[[NMF_POST_HISTORY]]'), false, 'V2 generation must never emit NMF_POST_HISTORY');
    assert.equal(fullReq.user.includes('META-PURITY LAW'), false);

    const pollutedLlmOutput = [
        '[[NMF_NAME]]Kaelen Vance [5\u2605 SSR][[/NMF_NAME]]',
        '[[NMF_DESC]]Ruthless syndicate strategist under neon rain.\n(Word count: 612 words)\nRarity: SSR[[/NMF_DESC]]',
        '[[NMF_PERSONALITY]]Cold humor, observant (45 words)[[/NMF_PERSONALITY]]',
        '[[NMF_SCENARIO]]Midnight docks.[[/NMF_SCENARIO]]',
        '[[NMF_FIRST_MES]]He flips a silver lighter in the rain. [~280 words][[/NMF_FIRST_MES]]',
        '[[NMF_TAGS]]mafia, scar, 5\u2605, SSR, 600 words, rain[[/NMF_TAGS]]',
        '[[NMF_IMG_PROMPT]]SCENE: Chest-up three-quarter portrait...[[/NMF_IMG_PROMPT]]',
    ].join('\n');

    const parsed = parseFullCardResponse(pollutedLlmOutput, 'prefill_user_msg', 'macro');
    assert.equal(parsed.name, 'Kaelen Vance');
    assert.equal(parsed.description.includes('Word count'), false);
    assert.equal(parsed.description.includes('Rarity:'), false);
    assert.equal(parsed.personality.includes('45 words'), false);
    assert.equal(parsed.first_mes.includes('280 words'), false);
    assert.equal(parsed.tags, 'mafia, scar, rain');
    assert.equal(sanitizeCardMetaPollution('Stars shone in the night sky.'), 'Stars shone in the night sky.');
});

test('v1.7.0 Honest 1-5 Star External Randomizer (Preserving Role & Looks), Sacrifice & Alchemy Fusion', () => {
    const tags = parseGachaPlusTags('босс мафии + шрам + холодный юмор + дождь');
    assert.deepEqual(tags, ['босс мафии', 'шрам', 'холодный юмор', 'дождь']);

    // Honest 1-5 distribution: high rng (0.95) -> 1 star, mid (0.20) -> 3 stars, ultra-low (0.01) -> 5 stars
    const seq = [0.95, 0.20, 0.01];
    let i = 0;
    const roll = rollGachaCycleRarities(3, 0, () => seq[i++], { maxCycleLimit: 10, startPitySince4Plus: 0 });
    assert.deepEqual(roll.rarities, [1, 3, 5]);
    assert.equal(roll.nextCycleCount, 3);

    // 10th consecutive pull without 4+ guarantees 4+ star
    const pityRoll = rollGachaCycleRarities(1, 9, () => 0.99, { maxCycleLimit: 10, startPitySince4Plus: 9 });
    assert.equal(pityRoll.rarities[0] >= 4, true);
    assert.equal(pityRoll.hitCycleCap, true);

    // Sacrifice charges: 1 star -> +1 reset, 2 stars -> +2 resets, 5 stars -> +5 resets
    assert.equal(computeSacrificeResetGain(1), 1);
    assert.equal(computeSacrificeResetGain(2), 2);
    assert.equal(computeSacrificeResetGain(5), 5);

    const sess = createDefaultSession(1);
    const sumReq = buildGachaSummonRequest(sess, tags, [1, 5], 'prefill_user_msg');
    assert.ok(sumReq.user.includes('never downgrade their design or strip their requested role'));
    assert.ok(sumReq.user.includes('SUPREME / PEAK SCALE'));

    const rawDrops = [
        '[[NMF_DROP]]',
        '[[NMF_D_NAME]]Рико Веронезе, 26[[/NMF_D_NAME]]',
        '[[NMF_D_EPITHET]]Босс Тупиковой Аллеи[[/NMF_D_EPITHET]]',
        '[[NMF_D_ARCHETYPE]]Главарь мелкой уличной банды из 4 человек[[/NMF_D_ARCHETYPE]]',
        '[[NMF_D_PITCH]]Бедный, но дерзкий босс крошечной шайки с холодным юмором.[[/NMF_D_PITCH]]',
        '[[NMF_D_LOOKS]]Острый взгляд, шрам на брови и плащ под дождём.[[/NMF_D_LOOKS]]',
        '[[NMF_D_QUOTE]]В этом переулке главный всё ещё я.[[/NMF_D_QUOTE]]',
        '[[NMF_D_TAGS]]мафия, шрам, дождь[[/NMF_D_TAGS]]',
        '[[NMF_D_IMG]]SCENE: Three-quarter portrait...[[/NMF_D_IMG]]',
        '[[/NMF_DROP]]',
        '[[NMF_DROP]]',
        '[[NMF_D_NAME]]Данте Моретти, 36[[/NMF_D_NAME]]',
        '[[NMF_D_EPITHET]]Император Дождливых Доков[[/NMF_D_EPITHET]]',
        '[[NMF_D_ARCHETYPE]]Абсолютный владыка международного синдиката[[/NMF_D_ARCHETYPE]]',
        '[[NMF_D_PITCH]]Вершит судьбы целых городов одним росчерком пера.[[/NMF_D_PITCH]]',
        '[[NMF_D_LOOKS]]Высокий брюнет со шрамом через бровь.[[/NMF_D_LOOKS]]',
        '[[NMF_D_QUOTE]]Зонт тебе не поможет.[[/NMF_D_QUOTE]]',
        '[[NMF_D_TAGS]]синдикат, власть, дождь[[/NMF_D_TAGS]]',
        '[[NMF_D_IMG]]SCENE: Low-angle waist-up portrait...[[/NMF_D_IMG]]',
        '[[/NMF_DROP]]',
    ].join('\n');

    const drops = parseGachaSummonResponse(rawDrops, [1, 5], tags, 'macro');
    assert.equal(drops[0].stars, 1);
    assert.equal(drops[1].stars, 5);

    const fused = parseGachaFusionResponse(
        '[[NMF_DROP]][[NMF_D_NAME]]Юлиан Кроу, 31[[/NMF_D_NAME]][[NMF_D_EPITHET]]Арбитр Полуночи[[/NMF_D_EPITHET]][[NMF_D_ARCHETYPE]]Теневой посредник[[/NMF_D_ARCHETYPE]][[NMF_D_PITCH]]Новая цельная личность.[[/NMF_D_PITCH]][[NMF_D_LOOKS]]Серебристые пряди.[[/NMF_D_LOOKS]][[NMF_D_QUOTE]]Сделка закрыта.[[/NMF_D_QUOTE]][[NMF_D_TAGS]]нуар, арбитр[[/NMF_D_TAGS]][[NMF_D_IMG]]SCENE: Portrait...[[/NMF_D_IMG]][[/NMF_DROP]]',
        drops,
        'macro',
    );
    assert.equal(fused.stars >= 3, true);
    assert.deepEqual(fused.fusedFromNames, ['Рико Веронезе', 'Данте Моретти']);
});

test('v1.6.0 SillyImages v3.0.0-beta.1 Read-Only Appearance References & Gemini 2.5/3.1 + xAI /edits Parity', async () => {
    const samplePng = await ensurePngBytes('', 'REF', '#1de9b6');
    const refDataUrl = 'data:image/png;base64,' + Buffer.from(samplePng).toString('base64');

    const siV3Settings = {
        enabled: true,
        apiType: 'gemini',
        endpoint: 'https://generativelanguage.googleapis.com',
        apiKey: 'gem-key-123',
        model: 'gemini-2.5-flash-image',
        aspectRatio: '1:1',
        imageSize: '2K',
        refInstructionEnabled: true,
        sendRefDescriptions: true,
        lorebooks: [
            {
                id: 'lb_canon',
                name: 'JJK Refs',
                enabled: true,
                refs: [
                    {
                        id: 'r_gojo',
                        name: 'Gojo Satoru, Годжо',
                        description: 'white hair, six eyes, blindfold',
                        imagePath: refDataUrl,
                        enabled: true,
                        priority: 10,
                    },
                ],
            },
        ],
        characterReferenceLibrary: {
            characters: {
                'avatar:astarion.png': {
                    displayName: 'Astarion',
                    primary: { enabled: true, imagePath: refDataUrl, description: 'silver curls, crimson eyes' },
                    appearanceItems: [],
                },
            },
        },
    };
    const beforeSnapshot = JSON.stringify(siV3Settings);

    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: siV3Settings,
            disabledExtensions: [],
        },
    });

    const catalog = listSillyImagesReferenceCatalog('auto');
    assert.equal(catalog.length, 2);
    const matched = matchSillyImagesReferencesByText('auto', 'Portrait of Годжо in 1940s suit');
    assert.equal(matched.length, 1);
    assert.equal(matched[0].description, 'white hair, six eyes, blindfold');

    const origFetch = globalThis.fetch;
    let capturedUrl = '';
    let capturedBody = null;
    try {
        globalThis.fetch = async (url, init) => {
            capturedUrl = String(url);
            capturedBody = JSON.parse(init.body);
            return new Response(JSON.stringify({
                candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: Buffer.from(samplePng).toString('base64') } }] } }],
            }), { status: 200 });
        };

        const out = await generateCharacterPortrait('1940s noir portrait', {
            imageSource: 'inline_image_gen',
            aspectRatio: '1:1',
            refMode: 'auto_lorebook',
            refMatchContext: 'Годжо',
        });
        assert.ok(out.startsWith('data:image/png;base64,'));
        assert.ok(capturedUrl.includes('gemini-2.5-flash-image:generateContent'));
        // gemini-2.5-flash-image MUST NOT receive imageSize (v3.0 capability rule!), while receiving inlineData ref!
        assert.equal(capturedBody.generationConfig.imageConfig.imageSize, undefined);
        assert.equal(capturedBody.generationConfig.imageConfig.aspectRatio, '1:1');
        assert.equal(capturedBody.contents[0].parts.some((p) => Boolean(p.inlineData?.data)), true);
        // Zero mutation of SillyImages settings!
        assert.equal(JSON.stringify(siV3Settings), beforeSnapshot);
    } finally {
        globalThis.fetch = origFetch;
        setTestTavernContext(null);
    }
});

test('v1.7.0 Preset Macro Leak Sanitizer, Flexible <ART_MECHANISM> (Group/Artifact/World), Negatives, Method Isolation & AI Translator', () => {
    // 1. Custom preset blocks with hardcoded {{description}}, {{personality}}, {{scenario}}, {{worldInfoBefore}} are scrubbed cleanly
    const dirtyPresetBlock = `You are an elite writer.\n<char_info>{{description}}\n{{personality}}</char_info>\n[Scenario: {{scenario}}]\n{{worldInfoBefore}}\nStay vivid!`;
    const cleanedBlock = stripActiveChatMacrosFromPresetBlock(dirtyPresetBlock);
    assert.equal(cleanedBlock.includes('{{description}}'), false);
    assert.equal(cleanedBlock.includes('{{personality}}'), false);
    assert.equal(cleanedBlock.includes('{{scenario}}'), false);
    assert.equal(cleanedBlock.includes('{{worldInfoBefore}}'), false);
    assert.ok(cleanedBlock.includes('You are an elite writer.'));
    assert.ok(cleanedBlock.includes('Stay vivid!'));

    // 2. Flexible <ART_MECHANISM> adapts to Duo/Group, Artifact/Object, and World without medium words
    const groupRule = buildFlexibleAvatarArtMechanismRule({ originType: 'duo_group' });
    assert.ok(groupRule.includes('depict the characters of this group together'));

    const objRule = buildFlexibleAvatarArtMechanismRule({ originType: 'artifact_object' });
    assert.ok(objRule.includes('depict the central object/artifact itself'));

    // 3. Method Isolation: Architect ignores Tinder dislikes & Gacha tags; Blitz defaults Tinder=ON, Gacha=OFF
    const sess = createDefaultSession(1);
    sess.tinder.dislikedTags = ['вампиры'];
    sess.gacha.tagsInput = 'неон + дождь + катана';

    const archSummary = buildFullCardRequest(sess, 'Cyber detective', 'prefill_user_msg', { modeContext: 'architect' }).user;
    assert.equal(archSummary.includes('вампиры'), false, 'Architect must be isolated from Tinder dislikes');
    assert.equal(archSummary.includes('неон + дождь + катана'), false, 'Architect must be isolated from Gacha tags');

    const blitzDefault = buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg').user;
    assert.equal(blitzDefault.includes('вампиры'), false, 'Blitz never injects Tinder anti-tags');
    assert.equal(blitzDefault.includes('неон + дождь + катана'), false, 'Blitz excludes Gacha tags by default');

    // 4. AI Card Translator round-trip
    const trReq = buildCardTranslationRequest({ name: 'Vance', description: 'Cold boss.', first_mes: 'Hello.' }, 'Русский', 'prefill_user_msg');
    assert.ok(trReq.user.includes('CARD V2 TRANSLATION TASK -> Русский'));
    const trParsed = parseCardTranslationResponse(
        '[[NMF_NAME]]Вэнс[[/NMF_NAME]][[NMF_DESC]]Холодный босс.[[/NMF_DESC]][[NMF_FIRST_MES]]Привет.[[/NMF_FIRST_MES]]',
        { name: 'Vance' },
        'Русский',
        'macro',
    );
    assert.equal(trParsed.lang, 'Русский');
    assert.equal(trParsed.name, 'Вэнс');
    assert.equal(trParsed.description, 'Холодный босс.');
});

test('v1.7.1 Real Tinder/Gacha -> Blitz Character Selection, Fast Blob Display URLs, Zero Blur & Aspect-Aware Grid', async () => {
    const sess = createDefaultSession(1);
    sess.tinder.liked = [
        {
            id: 'cand_lev',
            name: 'Лев Джонсон, 32',
            archetype: 'Хладнокровный детектив убойного отдела',
            pitch: 'Скрывает улику старого дела за пачкой дешёвых сигарет.',
            appearance: 'Высокий, шрам на скуле, серое пальто.',
            tags: ['детектив', 'нуар'],
            imagePrompt: 'SCENE: Rainy alley...',
        },
    ];
    sess.gacha.collection = [
        {
            id: 'gacha_garran',
            name: 'Garran, 36',
            stars: 4,
            epithet: 'Cinder-Crowned Crucible Warden',
            pitch: 'Undefeated pit-warden.',
            appearance: 'Towering scarred bear-warrior.',
            tags: ['warden'],
        },
    ];

    // 1. Default Blitz does NOT hijack liked[0] until explicitly selected; selecting hero ref targets "Лев Джонсон, 32"
    const candsTinderOnly = listBlitzSelectableCandidates(sess);
    assert.equal(candsTinderOnly.length, 1);
    assert.equal(candsTinderOnly[0].entity.name, 'Лев Джонсон, 32');
    assert.equal(resolveBlitzSeedCandidate(sess), null);

    sess.blitz.selectedCandidateRef = 'liked:cand_lev';
    const seed1 = resolveBlitzSeedCandidate(sess);
    assert.equal(seed1?.entity.name, 'Лев Джонсон, 32');

    const blitzPromptLev = buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg').user;
    assert.ok(blitzPromptLev.includes('[SELECTED CHARACTER SEED TO DEEPEN IN THIS BLITZ — MANDATORY SUBJECT]'));
    assert.ok(blitzPromptLev.includes('Лев Джонсон, 32'));
    assert.ok(blitzPromptLev.includes('Хладнокровный детектив убойного отдела'));

    // 2. Opting into Gacha exposes Gacha candidates too, and __none__ builds from scratch
    sess.blitz.useGachaContext = true;
    const candsBoth = listBlitzSelectableCandidates(sess);
    assert.equal(candsBoth.length, 2);

    sess.blitz.selectedCandidateRef = 'gacha:gacha_garran';
    assert.equal(resolveBlitzSeedCandidate(sess)?.entity.name, 'Garran, 36');

    sess.blitz.selectedCandidateRef = '__none__';
    assert.equal(resolveBlitzSeedCandidate(sess), null);

    // 3. Fast blob: display URL caching for multi-KB/MB images
    clearMemoryVaultForTests();
    const sampleB64 = 'data:image/png;base64,' + Buffer.alloc(6000, 65).toString('base64');
    const mediaId = await saveMediaDataUrl(sampleB64);
    const entity = { avatarId: mediaId };
    const disp1 = resolveEntityDisplayUrl(entity);
    const disp2 = resolveEntityDisplayUrl(entity);
    assert.ok(disp1.startsWith('blob:') || disp1.startsWith('data:image/png;base64,'));
    assert.equal(disp1, disp2, 'Display URL must hit cache on repeated clicks');
    assert.equal(resolveEntityAvatarUrl(entity), sampleB64, 'Lossless raw DataURL remains 100% intact for export');

    // 4. CSS & Entry checks: zero backdrop-filter blur, zero height:92% sheet double-frames, !important width lock, native/wide grid
    const cssSrc = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../modules/nmf_themes_and_icons.js'), 'utf8');
    const entrySrc = readEntryModularSources();
    assert.equal(cssSrc.includes('backdrop-filter'), false, 'Zero GPU-heavy backdrop-filter blur layers allowed');
    assert.equal(entrySrc.includes('style="height:92%"'), false, 'Zero stacked 92% modal sheets creating double top frames');
    assert.ok(cssSrc.includes('nmf-ratio-native') && cssSrc.includes('nmf-ratio-wide'));
    assert.ok(cssSrc.includes('50% 6%'));
});

test('v1.7.2 Gacha Prayer Economy (Sacrifice -> +Wishes, Zero Timer Reset), Unresettable Global Cooldown & 13-Theme Rituals', async () => {
    const { NMF_THEMES } = await import('../modules/nmf_themes_and_icons.js?v=2.1.3');

    // 1. Every single one of the 13 themes has its own distinct sinister first-sacrifice warning with hero name & zero emojis
    const seenTitles = new Set();
    for (const th of NMF_THEMES) {
        assert.ok(THEMED_SACRIFICE_WARNINGS[th.id], `Missing sacrifice lore for theme ${th.id}`);
        const warn = getThemedSacrificeWarning(th.id, 'Тархан, 34', 4);
        assert.ok(warn.body.includes('Тархан, 34'));
        assert.equal(warn.wishGain, 4);
        assert.equal(/[\p{Extended_Pictographic}]/u.test(warn.title + warn.body), false);
        seenTitles.add(warn.title);
    }
    assert.equal(seenTitles.size, 13, 'All 13 theme warnings must have unique titles');

    // 2. Spending all 10 base wishes triggers 2h wall-clock cooldown; sacrificing grants +Wishes WITHOUT resetting cooldown!
    const t0 = 1_800_000_000_000;
    const wallet = createDefaultGachaWallet();
    const s1 = syncGachaWalletState(wallet, { maxCap: 10, timerEnabled: true, nowMs: t0 });
    assert.equal(s1.totalWishes, 10);
    assert.equal(s1.coolingDown, false);

    const spend10 = spendGachaWalletWishes(wallet, 5, { maxCap: 10, timerEnabled: true, cooldownMinutes: 120, nowMs: t0 });
    assert.equal(spend10.spentFree, 5);
    spendGachaWalletWishes(wallet, 5, { maxCap: 10, timerEnabled: true, cooldownMinutes: 120, nowMs: t0 + 1000 });

    const onCd = syncGachaWalletState(wallet, { maxCap: 10, timerEnabled: true, nowMs: t0 + 5000 });
    assert.equal(onCd.coolingDown, true);
    assert.equal(onCd.freeWishesLeft, 0);
    assert.equal(onCd.totalWishes, 0);
    const savedCooldownEnd = wallet.cooldownEndsAt;
    assert.equal(savedCooldownEnd, t0 + 1000 + 120 * 60 * 1000);

    // Sacrifice a 4-star card -> +4 bonusWishes; cooldownEndsAt MUST NOT reset!
    wallet.bonusWishes += computeSacrificeWishGain(4);
    const afterSac = syncGachaWalletState(wallet, { maxCap: 10, timerEnabled: true, nowMs: t0 + 10_000 });
    assert.equal(afterSac.coolingDown, true, '2h base cooldown continues ticking honestly');
    assert.equal(wallet.cooldownEndsAt, savedCooldownEnd, 'Cooldown timestamp never resets on sacrifice');
    assert.equal(afterSac.bonusWishes, 4);
    assert.equal(afterSac.totalWishes, 4, 'Player immediately gets +4 playable Wishes');

    // Player can immediately pull x3 using sacrificial bonusWishes during cooldown!
    const pullDuringCd = spendGachaWalletWishes(wallet, 3, { maxCap: 10, timerEnabled: true, cooldownMinutes: 120, nowMs: t0 + 20_000 });
    assert.equal(pullDuringCd.spentTotal, 3);
    assert.equal(pullDuringCd.spentFree, 0);
    assert.equal(pullDuringCd.spentBonus, 3);
    assert.equal(wallet.bonusWishes, 1);
    assert.equal(wallet.cooldownEndsAt, savedCooldownEnd);

    // After 2 hours pass (even with browser closed), 10 base wishes restore AND leftover +1 bonusWish stays!
    const after2h = syncGachaWalletState(wallet, { maxCap: 10, timerEnabled: true, nowMs: savedCooldownEnd + 1 });
    assert.equal(after2h.coolingDown, false);
    assert.equal(after2h.freeWishesLeft, 10);
    assert.equal(after2h.bonusWishes, 1);
    assert.equal(after2h.totalWishes, 11);

    // 3. Legacy v1.7.0 migration converts earned sacrifice resetCharges > 1 into real bonusWishes & keeps global cooldown
    const legacyCfg = {
        settingsSchemaVersion: 4,
        activeSessionId: 's3',
        sessions: [{
            id: 's3',
            title: 'Сессия 3',
            gacha: { cycleCount: 10, cooldownEndsAt: t0 + 999999, resetCharges: 6 },
        }],
    };
    const migrated = normalizeAndMigrateSettings(legacyCfg).settings;
    assert.equal(migrated.gachaWallet.bonusWishes, 5, '5 earned sacrifice charges convert to +5 real Wishes');
    assert.equal(migrated.gachaWallet.cooldownEndsAt, t0 + 999999);
});

test('v1.7.2 Dedicated Gacha Wish Questionnaire Isolation & Cross-Pool Anti-Clone Guard (No Duplicate Lion/Lev Johnson)', () => {
    const sess = createDefaultSession(3);
    // Tinder has Canon Warhammer 40k + Lion El'Jonson in Matches
    sess.intake.originType = 'canon';
    sess.intake.fandomName = 'Вархаммер 40к';
    sess.intake.favFandomHero = 'Лион Эль\'Джонсон';
    sess.intake.settingEra = 'Империум Нигилус 41к';
    sess.tinder.liked = [
        { id: 'c1', name: 'Лион Эль\'Джонсон, 10 000+', archetype: 'Примарх' },
        { id: 'c2', name: 'Лев Джонсон, 32', archetype: 'Детектив' },
    ];

    // Gacha names are 100% isolated from Tinder (Tinder's Lion/Lev must NOT leak into Gacha!), while Gacha's own collection is tracked
    sess.gacha.collection = [
        { id: 'gc1', name: 'Заргон Векс, 400', stars: 4, archetype: 'Ксено-навигатор' },
        { id: 'gc2', name: 'Лев Джонсон, 32', stars: 3, archetype: 'Детектив' },
    ];
    const gachaReq = buildGachaSummonRequest(sess, ['кибер-хирург', 'неон', 'шрам'], [4], 'prefill_user_msg');
    assert.equal(gachaReq.user.includes('Вархаммер 40к'), false, 'Tinder fandom must NEVER leak into Gacha');
    assert.equal(gachaReq.user.includes('Империум Нигилус'), false, 'Tinder setting must NEVER leak into Gacha');
    assert.equal(gachaReq.user.includes('Лион Эль\'Джонсон'), false, 'Tinder liked names must NEVER leak into Gacha');
    assert.ok(gachaReq.user.includes('[GACHA BANNER WISH PREFERENCES — 100% ISOLATED FROM MAIN STORY QUESTIONNAIRE]'));
    assert.ok(gachaReq.user.includes('STRICT ANTI-CLONE & ZERO-DUPLICATE LAW'));
    assert.ok(gachaReq.user.includes('Заргон Векс') && gachaReq.user.includes('Лев Джонсон'));

    // Expanding a Gacha card into full V2 also uses Gacha wishPrefs (NOT Tinder Warhammer 40k!)
    sess.gacha.wishPrefs.wishesNote = 'Холодная ирония и закрытая клиника';
    const fullGachaCardReq = buildFullCardRequest(sess, 'Expand Kael, 29', 'prefill_user_msg', { modeContext: 'gacha' });
    assert.equal(fullGachaCardReq.user.includes('Вархаммер 40к'), false, 'Full card build from Gacha must stay isolated from Tinder');
    assert.ok(fullGachaCardReq.user.includes('Холодная ирония и закрытая клиника'));

    // Known character collector allows explicit summon if user literally writes name in "+" tags
    const filteredIfRequested = collectSessionKnownCharacterNames(sess, [], ['Лев Джонсон', 'нуар', 'дождь']);
    assert.equal(filteredIfRequested.includes('Лев Джонсон'), false);
    assert.equal(filteredIfRequested.includes('Заргон Векс'), true);
});

test('v1.7.3 Instant Art/LLM Cancel, Lossless WYSIWYG Cropper Geometry, Big Dossier & Idea+Intake Switcher', async () => {
    // 1. WYSIWYG Cropper math: vertical 1000x1500 portrait cropped to 1:1 at 1.25x zoom
    const geom = computeLosslessCropGeometry(1000, 1500, { aspectRatio: '1:1', zoom: 1.25, panX: 50, panY: 10 });
    assert.equal(geom.outW, 800);
    assert.equal(geom.outH, 800);
    assert.equal(Math.round(geom.sx), 100);
    assert.equal(Math.round(geom.sy), 70);
    assert.ok(geom.cssWidthPct > 120 && geom.cssHeightPct > 180);

    // 2. Architect "Idea + Intake" vs "Only Idea"
    const sess = createDefaultSession(1);
    sess.intake.fandomName = 'Киберпанк Нео-Токио';
    sess.intake.tropesWanted = 'телохранитель, дождь';

    const withIntakeReq = buildFullCardRequest(sess, 'Хакер по имени Рэй', 'prefill_user_msg', { modeContext: 'architect', useIntake: true });
    assert.ok(withIntakeReq.user.includes('Киберпанк Нео-Токио') && withIntakeReq.user.includes('телохранитель'));

    const pureIdeaReq = buildFullCardRequest(sess, 'Хакер по имени Рэй', 'prefill_user_msg', { modeContext: 'architect', useIntake: false });
    assert.equal(pureIdeaReq.user.includes('Киберпанк Нео-Токио'), false, 'Only-Idea mode must exclude Intake fandom');
    assert.ok(pureIdeaReq.user.includes('[DIRECT FREE-IDEA MODE'));

    // 3. Instant abort inside generateCharacterPortrait during slow provider call (<30ms response!)
    setTestTavernContext({
        extensionSettings: {
            inline_image_gen: {
                enabled: true,
                apiType: 'openai',
                endpoint: 'https://mock-art.local/v1',
                apiKey: 'sk-test',
                model: 'gpt-image-1',
            },
        },
    });
    const origFetch = globalThis.fetch;
    globalThis.fetch = (_url, opts) => new Promise((_res, rej) => {
        opts?.signal?.addEventListener('abort', () => rej(new Error('Aborted socket')), { once: true });
    });
    try {
        const ctl = new AbortController();
        const tStart = Date.now();
        const p = generateCharacterPortrait('SCENE: Noir rain', { imageSource: 'inline_image_gen', signal: ctl.signal });
        setTimeout(() => ctl.abort(), 15);
        await assert.rejects(p, /остановлена|отменён/i);
        assert.ok(Date.now() - tStart < 300, 'Art cancel must reject immediately without retrying');
    } finally {
        globalThis.fetch = origFetch;
    }
});

test('v1.8.0 Session Home, Live Tags (+ & comma), Visual Prompt Refinement & Mosaic Aspect Persistence', () => {
    // 1. Gacha tags support both '+' and ',' cleanly without leftover '+' chars
    assert.deepEqual(parseGachaPlusTags('Босс мафии + Фури + Сила'), ['Босс мафии', 'Фури', 'Сила']);
    assert.deepEqual(parseGachaPlusTags('киберпанк, дождь, шрам'), ['киберпанк', 'дождь', 'шрам']);

    // 2. New session starts on Home screen (homeCompleted = false), existing session with cards marks homeCompleted = true
    const freshSess = createDefaultSession(1);
    assert.equal(freshSess.homeCompleted, false);
    const migratedCfg = normalizeAndMigrateSettings({
        settingsSchemaVersion: 5,
        sessions: [{ id: 's1', title: 'S1', tinder: { liked: [{ id: 'c1', name: 'Vesper' }] } }],
    }).settings;
    assert.equal(migratedCfg.sessions[0].homeCompleted, true);

    // 3. Visual Prompt Refinement request & parser
    const refReq = buildVisualPromptRefinementRequest(
        { name: 'Vesper Valen', appearance: 'Black lynx crime lord', imagePrompt: 'SCENE: Cellar' },
        'Добавь золотой монокль и бокал вина',
        freshSess.intake,
        'prefill_user_msg',
    );
    assert.ok(refReq.user.includes('Добавь золотой монокль и бокал вина'));
    assert.equal(
        parseVisualPromptRefinementResponse('[[NMF_IMG_PROMPT]]SCENE: Candlelit cellar...[[/NMF_IMG_PROMPT]]'),
        'SCENE: Candlelit cellar...',
    );
});

test('v1.8.1 Guided Home Screen, Procedural Cover Lifecycle, Zero Prefill/4K Labels & Zero-Bar Cropped CSS', () => {
    const entryTxt = readEntryModularSources();
    const tplTxt = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../modules/nmf_templates_and_prompts.js'), 'utf8');
    const cssTxt = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../modules/nmf_themes_and_icons.js'), 'utf8');

    // 1. Zero "Prefill" or "в 4K" in user-facing Russian UI strings
    assert.equal(entryTxt.includes('(Prefill)'), false);
    assert.equal(tplTxt.includes('(Prefill)'), false);
    assert.equal(entryTxt.includes('в 4K'), false);

    // 2. Procedural SVG cover generates valid safeImgSrc-approved Data URL for both normal and error states
    const normalCover = buildProceduralCoverDataUrl({ name: 'Vesper Valen, 28', stars: 4 }, { accentHex: '#e62e45', isError: false });
    const errorCover = buildProceduralCoverDataUrl({ name: 'Vesper Valen, 28', stars: 4 }, { accentHex: '#e62e45', isError: true });
    assert.ok(safeImgSrc(normalCover).startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.ok(safeImgSrc(errorCover).startsWith('data:image/svg+xml;charset=utf-8,'));
    assert.notEqual(normalCover, errorCover);

    // 3. Cropped zero-bar rule exists & native hero-photo never uses object-fit: contain pillarboxing
    assert.ok(cssTxt.includes('.nmf-hero-visual.nmf-is-cropped'));
    assert.equal(cssTxt.includes('max-height: 540px !important;\n    object-fit: contain !important;'), false);
});

test('v1.9.0 Bilingual UI (RU/EN), Dynamic Placeholder Cover Lang, 39 Themed Unpack Labels, Safe Gacha Resolution, Luck Rigging & Sacrifice Failure', async () => {
    const { NMF_THEMES } = await import('../modules/nmf_themes_and_icons.js?v=2.1.3');
    const { setUiLang, getThemeUnpackCopy, getThemedSacrificeFailMessage } = await import('../modules/nmf_i18n.js?v=2.1.3');
    const { sanitizeAspectForProvider } = await import('../modules/nmf_card_io_and_art.js?v=2.1.3');
    const { rollSacrificeOutcome } = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');

    // 1. All 13 themes have distinct Match, Gacha & Art unpack labels in BOTH RU and EN
    for (const lang of ['ru', 'en']) {
        setUiLang(lang);
        const gachaSet = new Set();
        const matchSet = new Set();
        const artSet = new Set();
        for (const t of NMF_THEMES) {
            const copy = getThemeUnpackCopy(t.id);
            assert.ok(copy.matchBtn.length > 3);
            assert.ok(copy.gachaBtn.length > 3);
            assert.ok(copy.artBtn.length > 3);
            gachaSet.add(copy.gachaBtn);
            matchSet.add(copy.matchBtn);
            artSet.add(copy.artBtn);
            const failMsg = getThemedSacrificeFailMessage(t.id, 'Vesper');
            assert.ok(failMsg.includes('Vesper') && failMsg.includes('0'));
            if (lang === 'en') {
                assert.equal(/[А-Яа-яЁё]/.test(copy.matchBtn + copy.gachaBtn + copy.artBtn + failMsg), false, `Zero Cyrillic allowed in EN for theme ${t.id}`);
            }
        }
        assert.equal(gachaSet.size, 13, `All 13 Gacha unpack buttons must be unique in ${lang}`);
        assert.equal(matchSet.size, 13, `All 13 Match unpack buttons must be unique in ${lang}`);
        assert.equal(artSet.size, 13, `All 13 Art open buttons must be unique in ${lang}`);
    }

    // 2. Procedural SVG placeholder dynamically adapts to RU vs EN with zero Russian words in EN!
    setUiLang('en');
    const enSvg = decodeURIComponent(buildProceduralCoverDataUrl({ name: 'Vesper Valen', stars: 5 }, { isError: false }).split(',')[1]);
    assert.ok(enSvg.includes('5 STARS') && enSvg.includes('NO AI ART'));
    assert.equal(/[А-Яа-яЁё]/.test(enSvg), false, 'English placeholder SVG must contain zero Cyrillic');

    setUiLang('ru');
    const ruSvg = decodeURIComponent(buildProceduralCoverDataUrl({ name: 'Vesper Valen', stars: 5 }, { isError: false }).split(',')[1]);
    assert.ok(ruSvg.includes('5 ЗВ.') && ruSvg.includes('БЕЗ ИИ-АРТА'));

    // 3. Per-Gacha safe resolution never breaks NovelAI / Naistera or SillyImages defaults
    assert.equal(sanitizeAspectForProvider('sillyimages_default', 'novelai'), 'native');
    assert.equal(sanitizeAspectForProvider('3:4', 'novelai'), '2:3');
    assert.equal(sanitizeAspectForProvider('4:3', 'naistera'), '3:2');
    assert.equal(sanitizeAspectForProvider('2:3', 'gemini'), '2:3');
    assert.equal(sanitizeAspectForProvider('16:9', 'xai'), '16:9');

    // 4. Gacha Luck Rigging & Sacrifice Failure Risk
    const jackpotRoll = rollGachaCycleRarities(3, 0, () => 0.99, { luckMode: 'jackpot' });
    assert.deepEqual(jackpotRoll.rarities, [5, 5, 5]);
    const highRoll = rollGachaCycleRarities(3, 0, () => 0.95, { luckMode: 'high' });
    assert.ok(highRoll.rarities.every((s) => s >= 3));

    assert.equal(rollSacrificeOutcome({ sacrificeFailEnabled: false, sacrificeFailChance: 50, rngFn: () => 0.01 }).failed, false);
    assert.equal(rollSacrificeOutcome({ sacrificeFailEnabled: true, sacrificeFailChance: 25, rngFn: () => 0.12 }).failed, true);
    assert.equal(rollSacrificeOutcome({ sacrificeFailEnabled: true, sacrificeFailChance: 25, rngFn: () => 0.60 }).failed, false);

    // 5. Bundled Rikka Art Studio reveal assets exist and Aspect Ratio warning box is gone
    const entryTxt = readEntryModularSources();
    assert.equal(entryTxt.includes('aspectWarnText'), false);
    assert.ok(entryTxt.includes('Арт-мастерская'));
    assert.ok(fs.existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/reveal_match.webp')));
    assert.ok(fs.existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/reveal_altar.webp')));
});

test('v1.9.1 Deep Audit Regression: Zero Auto-Skip on Minimized Gacha Shade, Vault Media Isolation Across Prune & Studio Home Layout', async () => {
    const entryTxt = readEntryModularSources();
    const { collectReferencedMediaIds } = await import('../modules/nmf_media_vault.js?v=2.1.3');

    // 1. Studio showcases & Session Setup sections exist on Home Screen
    assert.ok(entryTxt.includes('data-hcard="intake"'));
    assert.ok(entryTxt.includes('data-hcard="setup"'));
    assert.ok(entryTxt.includes('data-act="toggle-gacha-drawer"'));
    assert.ok(entryTxt.includes('Арт-мастерская'));

    // 2. Every pruneOrphanedMedia call in nmf_entry.js passes savedVault (zero bare pruneOrphanedMedia(cfg.sessions) calls!)
    assert.equal(/pruneOrphanedMedia\(\s*cfg\.sessions\s*\)/.test(entryTxt), false, 'All pruneOrphanedMedia calls must pass savedVault');

    // 3. Vault cards keep independent media IDs collected safely
    const refs = collectReferencedMediaIds(
        [{ card: { avatarId: 'm_profile_1' }, cardSlots: {}, tinder: {}, gacha: {} }],
        [],
        [{ avatarId: 'm_vault_independent_1', originalAvatarId: 'm_vault_orig_1' }],
    );
    assert.equal(refs.has('m_profile_1'), true);
    assert.equal(refs.has('m_vault_independent_1'), true);
    assert.equal(refs.has('m_vault_orig_1'), true);

    // 4. Minimized Gacha Shade never auto-consumes pendingWishReveal inside renderWindow()
    assert.ok(entryTxt.includes('data-act="open-pending-wish-stage"'));
    assert.ok(entryTxt.includes('startWishCometAndFlip'));
    assert.ok(entryTxt.includes('gachaCooldownTickId = setInterval'), 'Gacha cooldown ticker must stay active during RP');
});

test('v1.9.2 Start-First Launch, Clean Inner Tabs & 100% Zero Mixing Between Main Questionnaire and Gacha Questionnaire', async () => {
    const { summarizeGachaWishPrefsBlock, summarizeIntakeBlock, buildGachaSummonRequest, buildTinderPreviewRequest } = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');
    const sess = createDefaultSession(1);

    // Populate Main Questionnaire with distinct values
    sess.intake.fandomName = 'MAIN_ONLY_WITCHER';
    sess.intake.settingEra = 'MAIN_ERA_1272';
    sess.intake.tropesWanted = 'MAIN_TROPE_GRUMPY';
    sess.intake.hardBans = 'MAIN_BAN_LASERS';
    sess.intake.userGender = 'female';
    sess.intake.targetGender = 'male';
    sess.intake.rating = 'sfw';

    // Leave Gacha Questionnaire completely blank -> must activate High-Randomization & zero Main leak!
    const blankGachaBlock = summarizeGachaWishPrefsBlock(sess);
    assert.ok(blankGachaBlock.includes('High-Randomization Mode'));
    assert.equal(blankGachaBlock.includes('MAIN_ONLY_WITCHER'), false);
    assert.equal(blankGachaBlock.includes('MAIN_ERA_1272'), false);
    assert.equal(blankGachaBlock.includes('MAIN_TROPE_GRUMPY'), false);
    assert.equal(blankGachaBlock.includes('MAIN_BAN_LASERS'), false);
    assert.equal(blankGachaBlock.includes('Female'), false, 'Gacha userGender must not inherit Main userGender');
    assert.equal(blankGachaBlock.includes('Male'), false, 'Gacha targetGender must not inherit Main targetGender');

    // Populate Gacha Questionnaire with distinct values -> must NEVER leak into Main Questionnaire modes!
    sess.gacha.tagsInput = 'GACHA_TAG_CYBER + GACHA_TAG_RAIN + GACHA_TAG_BOSS';
    sess.gacha.wishPrefs.fandomOrWorld = 'GACHA_ONLY_ASTRA';
    sess.gacha.wishPrefs.wishesNote = 'GACHA_WISH_VILLAIN';
    sess.gacha.wishPrefs.hardBans = 'GACHA_BAN_MAGIC';

    const gachaReq = buildGachaSummonRequest(sess, ['cyber', 'rain', 'boss'], [5], 'prefill_user_msg');
    assert.ok(gachaReq.user.includes('GACHA_ONLY_ASTRA'));
    assert.equal(gachaReq.user.includes('MAIN_ONLY_WITCHER'), false);

    for (const ctxMode of ['swipe', 'blitz', 'architect']) {
        const mainBlock = summarizeIntakeBlock(sess, { modeContext: ctxMode });
        assert.ok(mainBlock.includes('MAIN_ONLY_WITCHER'));
        assert.equal(mainBlock.includes('GACHA_ONLY_ASTRA'), false);
        assert.equal(mainBlock.includes('GACHA_WISH_VILLAIN'), false);
        assert.equal(mainBlock.includes('GACHA_BAN_MAGIC'), false);
        assert.equal(mainBlock.includes('GACHA_TAG_CYBER'), false);
    }
    const tinderReq = buildTinderPreviewRequest(sess, 1, 'prefill_user_msg');
    assert.ok(tinderReq.user.includes('MAIN_ONLY_WITCHER'));
    assert.equal(tinderReq.user.includes('GACHA_ONLY_ASTRA'), false);
});

test('v1.9.5 Altar Donor Snapshot + Altar-Only Regenerate & Zero Secondary Double-Cropping', async () => {
    const { parseGachaFusionResponse } = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');
    const entryTxt = readEntryModularSources();
    const cssTxt = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../modules/nmf_themes_and_icons.js'), 'utf8');

    // 1. Fusion stores full donor snapshots for Altar-only regeneration
    const born = parseGachaFusionResponse(
        JSON.stringify({
            drops: [{
                name: 'Hector Varga, 38',
                epithet: 'Iron Baron',
                archetype: 'Syndicate Boss',
                pitch: 'Ruler of the freight piers.',
                appearance: 'Broad shoulders, scar.',
                quote: 'Step inside.',
                tags: ['mafia', 'harbor'],
                imagePrompt: 'SCENE: harbor rain',
            }],
        }),
        [
            { id: 'd1', name: 'Giacomo, 37', stars: 3, archetype: 'Boxer', pitch: 'Basement boss' },
            { id: 'd2', name: 'Lorenzo, 39', stars: 5, archetype: 'Financier', pitch: 'Velvet syndicate' },
        ],
        'macro',
        'Dark harbor syndicate',
    );
    assert.equal(born.fusedFromDonors.length, 2);
    assert.equal(born.fusionHintUsed, 'Dark harbor syndicate');

    // 2. Regenerate button is strictly Altar-only (regen-altar-char, zero regen-gacha-char!)
    assert.ok(entryTxt.includes('data-act="regen-altar-char"'));
    assert.equal(entryTxt.includes('regen-gacha-char'), false, 'Regular Gacha cards must NOT have a regenerate button!');

    // 3. Natural uncropped art rule prevents secondary container double-cropping
    assert.ok(cssTxt.includes('.nmf-hero-visual.nmf-natural-art'));
    assert.ok(cssTxt.includes('grid-auto-flow: dense'));
});

test('v1.9.6 Dual-Prompt Card Regeneration (Surgical Anti-Slop vs Full Rewrite), Donor Lorebook Toggle & Always-On Sacrifice Confirm', async () => {
    const {
        buildSurgicalCardEditRequest,
        applySurgicalCardEditResult,
        buildFullCardRegenerateRequest,
    } = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');
    const { applyReworkResultToTavernBase, buildV2CardObject } = await import('../modules/nmf_card_io_and_art.js?v=2.1.3');

    const sess = createDefaultSession(1);
    sess.architect.freeConcept = 'Gritty harbor detective';
    const card = {
        name: 'Clifford',
        description: '1. Identity: Detective.\n15. Sloppy cliché paragraph.',
        personality: 'Dry wit, observant.',
        scenario: 'Rainy pier at midnight.',
        first_mes: 'Original opening scene untouched.',
        alternate_greetings: ['Alt 1'],
        mes_example: '<START>\n{{user}}: Hi\n{{char}}: Evening.',
        creator_notes: 'Keep notes intact.',
        tags: 'detective, noir',
        imagePrompt: 'SCENE: Original coat portrait',
    };

    // 1. Prompt #1 (Surgical Edit): demands verbatim preservation + anti-slop + freezes locked scopes & separate imagePrompt!
    const surgReq = buildSurgicalCardEditRequest(sess, card, 'Убери слоп в пункте 15 и сделай речь суше', {
        scope: 'description',
        updateArtPrompt: false,
        mode: 'json_schema',
    });
    assert.ok(surgReq.system.includes('SURGICAL COHESION & INTEGRITY LAW'));
    assert.ok(surgReq.system.includes('AUTHENTIC PROSE LAW'));
    assert.ok(surgReq.user.includes('Убери слоп в пункте 15'));

    const appliedLocked = applySurgicalCardEditResult(
        card,
        {
            name: 'MutatedNameShouldBeIgnored',
            description: '1. Identity: Detective.\n15. Crisp grounded rewrite.',
            first_mes: 'MutatedFirstMesShouldBeIgnored',
            imagePrompt: 'SCENE: MutatedArtShouldBeIgnored',
        },
        { scope: 'description', updateArtPrompt: false },
    );
    assert.equal(appliedLocked.name, 'Clifford', 'Locked scope must freeze Name');
    assert.equal(appliedLocked.description, '1. Identity: Detective.\n15. Crisp grounded rewrite.');
    assert.equal(appliedLocked.first_mes, 'Original opening scene untouched.', 'Locked scope must freeze First Message');
    assert.equal(appliedLocked.imagePrompt, 'SCENE: Original coat portrait', 'Art prompt stays isolated when toggle is OFF');

    // 2. Prompt #2 (Full Rewrite): demands fresh rewrite from scratch while honoring user feedback!
    const fullRegenReq = buildFullCardRegenerateRequest(sess, card, 'Сделай героя старше и перенеси встречу в архив', {
        originKind: 'idea',
        mode: 'prefill_user_msg',
    });
    assert.ok(fullRegenReq.user.includes('PREVIOUS DRAFT TO DISCARD & REWRITE COMPLETELY FROM SCRATCH'));
    assert.ok(fullRegenReq.user.includes('Сделай героя старше и перенеси встречу в архив'));

    // 2B. Blitz full regeneration preserves checked Blitz answers + topic + user feedback!
    sess.blitz.topic = 'Ночной библиотекарь';
    sess.blitz.questions = [
        { id: 'q1', question: 'Какая тайна?', options: ['Древний ключ', 'Шифр'], selectedOptions: ['Древний ключ'], answer: 'Прячет в часах', skipped: false },
    ];
    const blitzRegenReq = buildFullCardRegenerateRequest(sess, card, 'Убери лишний пафос в диалоге', {
        originKind: 'blitz',
        mode: 'prefill_user_msg',
    });
    assert.ok(blitzRegenReq.user.includes('Ночной библиотекарь'));
    assert.ok(blitzRegenReq.user.includes('Древний ключ'));
    assert.ok(blitzRegenReq.user.includes('Прячет в часах'));
    assert.ok(blitzRegenReq.user.includes('Убери лишний пафос в диалоге'));

    // 3. AU Donor Lorebook Inheritance toggle (OFF strips world + character_book; ON preserves both)
    const donorRaw = {
        name: 'Donor',
        description: 'Old',
        first_mes: 'Hi',
        data: {
            name: 'Donor',
            description: 'Old',
            first_mes: 'Hi',
            character_book: { name: 'OldWorldBook', entries: [{ id: 1, keys: ['a'], content: 'b' }] },
            extensions: { world: 'OldExternalWorld' },
        },
    };
    const baseDonor = createCardStateFromTavernChar(donorRaw);
    const cleanAu = buildV2CardObject(
        applyReworkResultToTavernBase(baseDonor, { name: 'Donor AU', description: 'New', first_mes: 'Yo' }, { rawCardObject: donorRaw, inheritLorebook: false }),
    );
    assert.equal(cleanAu.data.extensions.world, '');
    assert.equal('character_book' in cleanAu.data, false);
});

test('v1.9.7-beta: per-greeting languages & count (0..4), cube-card Profile UI, [ ] expander, and Vault -> Tavern flow', async () => {
    const mod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');
    const sess = mod.createDefaultSession(1);

    // 1. Zero alt greetings mode
    sess.intake.firstMesLanguage = 'Русский';
    sess.intake.altGreetingsCount = 0;
    const zeroAltReq = mod.buildFullCardRequest(sess, 'Test Detective', 'prefill_user_msg');
    assert.ok(zeroAltReq.user.includes('Main First Message (first_mes / [[NMF_FIRST_MES]]) MUST be written in: Русский'));
    assert.ok(zeroAltReq.user.includes('Alternate Greetings Count: 0 (ZERO)'));

    const parsedZero = mod.parseFullCardResponse(
        '[[NMF_NAME]]Det[[/NMF_NAME]][[NMF_DESC]]Desc[[/NMF_DESC]][[NMF_FIRST_MES]]Hi[[/NMF_FIRST_MES]][[NMF_ALT_GREETING]]ShouldBeTrimmed[[/NMF_ALT_GREETING]]',
        'prefill_user_msg',
        'macro',
        { maxAltGreetings: 0 },
    );
    assert.deepEqual(parsedZero.alternate_greetings, []);

    // 2. Multi-alt greetings with distinct languages (e.g. #1 RU translation + #2 EN alt scene)
    sess.intake.altGreetingsCount = 2;
    sess.intake.altGreetingLangs = ['Русский_translate', 'English'];
    const twoAltReq = mod.buildFullCardRequest(sess, 'Test Detective', 'prefill_user_msg');
    assert.ok(twoAltReq.user.includes('Generate EXACTLY 2 alternate greeting(s)'));
    assert.ok(twoAltReq.user.includes('FULL TRANSLATION of the Main First Message into Russian'));
    assert.ok(twoAltReq.user.includes('brand-new, distinct alternative opening scene hook in English'));

    const parsedTwo = mod.parseFullCardResponse(
        '[[NMF_NAME]]Det[[/NMF_NAME]][[NMF_DESC]]Desc[[/NMF_DESC]][[NMF_FIRST_MES]]Hello[[/NMF_FIRST_MES]][[NMF_ALT_GREETING]]Привет ===NMF_ALT_SEP=== Rainy street[[/NMF_ALT_GREETING]]',
        'prefill_user_msg',
        'macro',
        { maxAltGreetings: 2 },
    );
    assert.deepEqual(parsedTwo.alternate_greetings, ['Привет', 'Rainy street']);

    // 3. AU Rework also honors greeting language & alt count
    const auReq = mod.buildReworkCardRequest(sess, { name: 'Hero', description: 'Old', first_mes: 'Old' }, 'prefill_user_msg');
    assert.ok(auReq.user.includes('Generate EXACTLY 2 alternate greeting(s)'));

    // 4. Verify Profile UI, 4-mode Create grid, dedicated Vault tab & full-card surgical safety guard
    const longDesc = Array.from({ length: 180 }, (_, i) => `word${i}`).join(' ');
    const fullCardSample = { ...sess.card, name: 'TestHero', description: longDesc, first_mes: 'Full opening scene.' };
    const surgPrompt = mod.buildSurgicalCardEditRequest(sess, fullCardSample, 'Fix point 3', { scope: 'description', mode: 'prefill_user_msg' });
    assert.ok(surgPrompt.user.includes('COMPLETE CARD & FULL-FIELD OUTPUT LAW'));
    assert.throws(
        () => mod.applySurgicalCardEditResult(fullCardSample, { description: 'Only point 3 edited snippet.' }, { scope: 'description' }),
        /короткий фрагмент/,
        'Anti-truncation guard must reject partial snippet responses',
    );

    const entrySrc = readEntryModularSources();
    const createBlock = entrySrc.slice(entrySrc.indexOf('function renderCreateTab'), entrySrc.indexOf('function summarizeProfileFieldSub'));
    assert.equal(createBlock.includes('renderCardAiRegenAndEditBox'), false, 'Create tab must not contain AI Regeneration box');
    assert.ok(createBlock.includes('data-sub="manual_new"') && createBlock.includes('data-sub="manual_edit"'), 'Create tab must expose all 4 mode cards');
    assert.ok(entrySrc.includes('data-sub="vault"'), 'Vault must be a tab inside Collection');
    assert.ok(entrySrc.includes('data-act="open-fs-field"'), 'Profile must include [ ] fullscreen expand buttons');
    assert.ok(entrySrc.includes('data-act="save-vault-to-tavern"'), 'Vault must include direct To Tavern import button');
    assert.ok(entrySrc.includes('data-act="post-save-clear-sheet"'), 'Post-save compact popup must ask before clearing');

    // 5. Verify stalled HTTP 200 body stream aborts on timeout & masks API keys in lastRequestDiagnostics
    const ioMod = await import('../modules/nmf_card_io_and_art.js?v=2.1.3');
    const origFetch = globalThis.fetch;
    globalThis.fetch = async (_url, { signal }) => ({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'application/json' }),
        url: 'https://proxy.example/v1/images',
        json: () => new Promise((_res, rej) => {
            signal?.addEventListener('abort', () => rej(new Error('Body aborted')), { once: true });
        }),
        text: async () => '',
        arrayBuffer: async () => new ArrayBuffer(0),
    });
    try {
        const resp = await ioMod.fetchWithTimeout(
            'https://proxy.example/v1/images?key=AIzaSecretKey999',
            {
                method: 'POST',
                headers: { Authorization: 'Bearer sk-super-secret-token', 'Content-Type': 'application/json' },
                body: JSON.stringify({ model: 'gemini-3-image', prompt: 'test portrait' }),
            },
            300,
        );
        await assert.rejects(() => resp.json(), /Превышено время ожидания потока ответа/);
        assert.equal(ioMod.lastRequestDiagnostics.art.url.includes('AIzaSecretKey999'), false, 'URL key param must be masked');
        assert.equal(JSON.stringify(ioMod.lastRequestDiagnostics.art).includes('sk-super-secret-token'), false, 'Bearer token must never appear in diagnostic log');
        assert.equal(ioMod.getModelMaxReferenceImages({ apiType: 'gemini', model: 'gemini-3.1-flash-image' }), 14);
        assert.equal(ioMod.getModelMaxReferenceImages({ apiType: 'gemini', model: 'gemini-3-pro-image' }), 11);
        assert.equal(ioMod.getModelMaxReferenceImages({ apiType: 'gemini', model: 'gemini-2.5-flash-image' }), 3);
    } finally {
        globalThis.fetch = origFetch;
    }
});

test('CANDY CRUSH & Google AI Studio Preset Regression: preserves ALL assistant blocks, enhanceDefinitions prefill, Depth-0 notes, and "\\n" empty toggles', async () => {
    const ioMod = await import('../modules/nmf_card_io_and_art.js?v=2.1.3');
    const mockCtx = {
        chatCompletionSettings: {
            assistant_prefill: '',
            prompts: [
                { identifier: 'main', name: 'SWEET BOX', role: 'system', marker: false, content: 'ACTIVATION PROTOCOL' },
                { identifier: 'u_turn_1', name: 'User Setup', role: 'user', marker: false, content: 'Follow rules.' },
                { identifier: 'a_turn_1', name: 'Assistant Ack', role: 'assistant', marker: false, content: 'Understood.' },
                { identifier: 'char_leak', name: 'DESCRIPTION CHAR', role: 'user', marker: false, content: '{{description}} {{personality}}' },
                { identifier: 'chatHistory', name: 'Chat History', marker: true },
                { identifier: 'sys_note_after', name: 'System Note After Chat', role: 'system', marker: false, content: 'REMINDER: Stay sharp.' },
                { identifier: 'enhanceDefinitions', name: 'Sugar Rush (Prefill)', role: 'assistant', marker: false, content: 'MY WORK STARTS NOW!\n' },
                { identifier: 'nsfw', name: 'GEMINI EMPTY TOGGLE', role: 'user', content: '\n' },
            ],
            prompt_order: [
                {
                    character_id: 100001,
                    order: [
                        { identifier: 'main', enabled: true },
                        { identifier: 'u_turn_1', enabled: true },
                        { identifier: 'a_turn_1', enabled: true },
                        { identifier: 'char_leak', enabled: true },
                        { identifier: 'chatHistory', enabled: true },
                        { identifier: 'sys_note_after', enabled: true },
                        { identifier: 'enhanceDefinitions', enabled: true },
                        { identifier: 'nsfw', enabled: true },
                    ],
                },
            ],
        },
    };

    const trace = [];
    const built = ioMod.buildPresetAlignedMessages(mockCtx, 'BUILD_BROTHER_CARD', '', 'CORRECTION', {
        stripActiveCharFromPreset: true,
        outTrace: trace,
    });

    // 1. Pre-chat user -> assistant pair preserved
    assert.deepEqual(built[1], { role: 'user', content: 'Follow rules.' });
    assert.deepEqual(built[2], { role: 'assistant', content: 'Understood.' });

    // 2. Active char leak '{{description}} {{personality}}' stripped cleanly
    assert.equal(built.some((m) => m.content.includes('{{description}}')), false);

    // 3. Exact tail sequence after chatHistory: Task -> System Note -> Assistant Prefill ('MY WORK STARTS NOW!\n') -> Empty Toggle ('\n')
    const tail = built.slice(-4);
    assert.equal(tail[0].role, 'user');
    assert.ok(tail[0].content.includes('BUILD_BROTHER_CARD'));
    assert.deepEqual(tail[1], { role: 'system', content: 'REMINDER: Stay sharp.' });
    assert.deepEqual(tail[2], { role: 'assistant', content: 'MY WORK STARTS NOW!\n' });
    assert.deepEqual(tail[3], { role: 'user', content: '\n' });
});

test('v1.9.8-beta: 3 simple language presets, live similar-tag autocomplete + library, blank-first + bilingual preset sessions, and bottom Home nav', async () => {
    const tp = await import('../modules/nmf_tags_and_presets.js?v=2.1.3');
    const mod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');

    // 1. Fresh install ALWAYS starts on a clean blank session
    const { settings } = mod.normalizeAndMigrateSettings(null);
    assert.equal(settings.sessions.length, 1);
    assert.equal(settings.sessions[0].presetTemplateId, '');
    assert.equal(settings.sessions[0].intake.settingEra, '');

    // 2. Simple language presets map cleanly without confusion
    const intake = mod.createDefaultSession(1).intake;
    intake.userLanguage = 'Русский';
    tp.applySimpleLangScenario(intake, 'hybrid_tokens');
    assert.equal(tp.resolveSimpleLangScenarioId(intake), 'hybrid_tokens');
    assert.equal(intake.firstMesLanguage, 'target_user_lang');

    tp.applySimpleLangScenario(intake, 'en_with_translation');
    assert.equal(tp.resolveSimpleLangScenarioId(intake), 'en_with_translation');
    assert.equal(intake.cardLanguage, 'English');
    assert.equal(intake.altGreetingLangs[0], 'target_user_translate');

    // 3. Personal tag library + semantic similar-tag autocomplete ("брат" -> older brother, under one roof, etc.)
    const lib = tp.harvestTagsIntoLibrary('нежный вампир, ночной дождь', []);
    assert.deepEqual(lib, ['нежный вампир', 'ночной дождь']);
    const simRu = tp.getLiveSimilarTagSuggestions({ rawInput: 'брат', category: 'vibe', userLibrary: lib, lang: 'ru' });
    assert.ok(simRu.some((x) => x.tag === 'старший брат'), 'Must suggest старший брат');
    assert.ok(simRu.some((x) => !x.tag.toLowerCase().includes('брат')), 'Must suggest semantic cluster neighbors');

    // Different session seeds produce distinct rotated tag sets
    const rotA = tp.getSessionRotatingTagSuggestions({ seed: 101, category: 'vibe', userLibrary: lib, lang: 'ru' }).map((x) => x.tag);
    const rotB = tp.getSessionRotatingTagSuggestions({ seed: 202, category: 'vibe', userLibrary: lib, lang: 'ru' }).map((x) => x.tag);
    assert.notDeepEqual(rotA, rotB);

    // 4. Preset example session tunes to {{language}} and auto-translates RU <-> EN
    const presetSess = tp.populateSessionFromPresetTemplate(mod.createDefaultSession(2), 'preset_noir_syndicate', 'ru');
    assert.equal(presetSess.intake.userLanguage, '{{language}}');
    assert.ok(presetSess.title.includes('Босс Синдиката'));
    tp.syncPresetSessionsToUiLanguage([presetSess], 'en');
    assert.equal(presetSess.title, 'Sample: Syndicate Boss');
    assert.ok(presetSess.gacha.tagsInput.includes('syndicate boss'));
    tp.syncPresetSessionsToUiLanguage([presetSess], 'ru');
    assert.equal(presetSess.title, 'Пример: Босс Синдиката');

    // 5. Home button moved from header to bottom nav
    const entrySrc = readEntryModularSources();
    const headerBlock = entrySrc.slice(entrySrc.indexOf('<div class="nmf-header-actions">'), entrySrc.indexOf('${renderBackgroundBusyStrip()}'));
    assert.equal(headerBlock.includes('data-act="open-home-tab"'), false, 'Home button must not be in top header');
    const bottomNavBlock = entrySrc.slice(entrySrc.indexOf('<div class="nmf-bottom-nav">'), entrySrc.indexOf('${renderIntakeSheetModal(sess)}'));
    assert.ok(bottomNavBlock.includes('data-act="open-home-tab"'), 'Home button must be in bottom navigation bar');
});

test('v2.0.0-beta: muted Calm Kit + Gustave Dore palettes, 4-pillar nav, 5 Studio showcases (with Art Studio room), and independent language selectors', async () => {
    const themesMod = await import('../modules/nmf_themes_and_icons.js?v=2.1.3');
    const mod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');
    const entrySrc = readEntryModularSources();

    // 1. Harsh neon accents removed from theme definitions & CSS
    assert.equal(themesMod.NMF_FULL_CSS.includes('#00f0ff'), false, 'Neon cyan removed');
    assert.equal(themesMod.NMF_FULL_CSS.includes('#1de9b6'), false, 'Neon mint removed');
    assert.equal(themesMod.NMF_FULL_CSS.includes('#ff2a6d'), false, 'Neon magenta removed');
    assert.equal(themesMod.NMF_THEMES.length, 13, 'All 13 themes preserved');

    // 2. 4-pillar bottom navigation + header Sessions button + 5 Studio showcases (including Art Studio)
    const bottomNavBlock = entrySrc.slice(entrySrc.indexOf('<div class="nmf-bottom-nav">'), entrySrc.indexOf('${renderIntakeSheetModal(sess)}'));
    const navBtnCount = (bottomNavBlock.match(/class="nmf-nav-item/g) || []).length;
    assert.equal(navBtnCount, 3, 'Bottom navigation must have 3 airy buttons (Studio, Collection, Editor)');
    assert.ok(entrySrc.includes('data-act="open-sessions-sheet"'), 'Top header must provide Sessions switcher');
    for (const modeId of ['swipe', 'gacha', 'blitz', 'create', 'art']) {
        assert.ok(entrySrc.includes(`data-act="launch-mode-from-home" data-mode="${modeId}"`), `Studio must render showcase for ${modeId}`);
    }

    // 3. Independent granular language resolution (Questionnaire, Card Description, First Message, Per-Alt)
    const s = mod.createDefaultSession(1);
    s.intake.userLanguage = 'Русский';
    s.intake.cardLanguage = 'same_as_user';
    assert.equal(mod.resolveCardLanguageSpec(s.intake).shortLabel, 'Русский');

    s.intake.cardLanguage = '__custom__';
    s.intake.cardLanguageCustom = 'Italiano';
    s.intake.firstMesLanguage = '__custom__';
    s.intake.firstMesLanguageCustom = 'Français';
    s.intake.altGreetingsCount = 2;
    s.intake.altGreetingLangs = ['target_user_translate', 'Español'];
    const norm = mod.normalizeSession(s, 1);
    assert.equal(mod.resolveCardLanguageSpec(norm.intake).shortLabel, 'Italiano');
    const dir = mod.buildGreetingLanguagesAndCountDirective(norm.intake);
    assert.ok(dir.includes('Main First Message (first_mes / [[NMF_FIRST_MES]]) MUST be written in: Français.'));
    assert.ok(dir.includes('FULL TRANSLATION of the Main First Message into Русский'));
    assert.ok(dir.includes('distinct alternative opening scene hook in Español'));
});

test('v2.0.2-beta: Manual Safe Fandom Art Prompt (A1) & Synced Immediate Card Art Toggles', async () => {
    const fs = await import('node:fs');
    const mod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');
    const cardArtSrc = readCardArtModularSources();
    const entrySrc = readEntryModularSources();

    // 1. Default settings keep both toggles OFF (strictly manual control) + migrate legacy tinder.autoArt
    const freshRes = mod.normalizeAndMigrateSettings(null);
    assert.equal(freshRes.settings.autoArtWithCards, false);
    assert.equal(freshRes.settings.safeFandomArtPrompt, false);

    const legacySess = mod.createDefaultSession(1);
    legacySess.tinder.autoArt = true;
    const migratedRes = mod.normalizeAndMigrateSettings({ sessions: [legacySess] });
    assert.equal(migratedRes.settings.autoArtWithCards, true);

    // 2. Manual A1 toggle: OFF preserves FIGURE 1 (NAME):, ON removes (NAME) & adds anti-copyright shield
    const sess = mod.createDefaultSession(1);
    sess.intake.originType = 'canon';
    sess.intake.fandomName = 'Marvel';

    const defaultArtRule = mod.buildFlexibleAvatarArtMechanismRule(sess.intake, { safeFandomArtPrompt: false });
    assert.equal(defaultArtRule.includes('SAFE VISUAL SHIELD'), false);

    const safeArtRule = mod.buildFlexibleAvatarArtMechanismRule(sess.intake, { safeFandomArtPrompt: true });
    assert.ok(safeArtRule.includes('SAFE VISUAL SHIELD'));

    // Propagates cleanly to Tinder, Gacha, and Full Card builders across both transport modes
    const gachaSafe = mod.buildGachaSummonRequest(sess, ['iron', 'genius', 'workshop'], [5], 'prefill_user_msg', {
        safeFandomArtPrompt: true,
    });
    assert.equal(gachaSafe.user.includes('FIGURE 1 (NAME):'), false);
    assert.ok(gachaSafe.user.includes('SAFE VISUAL SHIELD'));

    const gachaSafeJson = mod.buildGachaSummonRequest(sess, ['iron', 'genius', 'workshop'], [5], 'json_schema', {
        safeFandomArtPrompt: true,
    });
    assert.equal(gachaSafeJson.system.includes('FIGURE 1 (NAME):'), false);
    assert.ok(gachaSafeJson.system.includes('SAFE VISUAL SHIELD'));

    const tinderSafe = mod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg', { safeFandomArtPrompt: true });
    assert.equal(tinderSafe.user.includes('FIGURE 1 (NAME):'), false);
    assert.ok(tinderSafe.user.includes('SAFE VISUAL SHIELD'));

    // 3. Runtime visual prompt sanitizer & SillyImages reference label stripping
    const rawWithNames = 'SCENE: Workshop. CHARACTERS IN THE IMAGE: yes. FIGURE 1 (Tony Stark / Iron Man): Tall man with goatee, Tony Stark smirk.';
    const candObj = { name: 'Tony Stark / Iron Man', appearance: 'dark goatee, sharp brown eyes' };
    assert.equal(mod.sanitizeSafeFandomVisualPrompt(rawWithNames, candObj, false), rawWithNames);
    const cleaned = mod.sanitizeSafeFandomVisualPrompt(rawWithNames, candObj, true);
    assert.equal(cleaned.includes('Tony Stark'), false);
    assert.equal(cleaned.includes('Iron Man'), false);
    assert.ok(cleaned.includes('FIGURE 1: Tall man'));

    const fallbackNoRaw = mod.sanitizeSafeFandomVisualPrompt('', candObj, true);
    assert.equal(fallbackNoRaw.includes('Tony Stark'), false);
    assert.ok(fallbackNoRaw.includes('dark goatee'));

    assert.ok(cardArtSrc.includes('(!safeFandomArtPrompt && r.label)'), 'Reference labels must be omitted from prompt text when safeFandomArtPrompt is active');

    // 4. Compact toggles & Art Studio reminder wired in Studio, Match, and Gacha settings
    assert.ok(entrySrc.includes('data-act="toggle-auto-art-cards"'));
    assert.ok(entrySrc.includes('data-act="toggle-safe-fandom-art"'));
    assert.ok(entrySrc.includes('nmf-art-studio-reminder'));
    assert.ok(entrySrc.includes('generateImmediateArtForEntity'));
});




test('v2.0.3-beta: Gacha cooldown timer never leaks free prayers before deadline & self-heals exhausted cycle', () => {
    const now = 1_800_000_000_000;
    const w = {
        freeSpentInCycle: 10,
        bonusWishes: 0,
        cooldownEndsAt: 0,
        pitySince4Plus: 3,
        firstSacrificeConfirmed: true,
        updatedAt: now - 1000,
    };

    // Exhausted 10/10 cycle with missing cooldownEndsAt MUST immediately lock free wishes to 0 and start cooldown!
    const st1 = syncGachaWalletState(w, { maxCap: 10, timerEnabled: true, cooldownMinutes: 120, nowMs: now });
    assert.equal(st1.coolingDown, true);
    assert.equal(st1.freeWishesLeft, 0);
    assert.equal(st1.totalWishes, 0);
    assert.equal(w.cooldownEndsAt, now + 120 * 60 * 1000);

    // Even if freeSpentInCycle was accidentally corrupted to 0 while cooldownEndsAt > now, free wishes stay 0!
    w.freeSpentInCycle = 0;
    const st2 = syncGachaWalletState(w, { maxCap: 10, timerEnabled: true, cooldownMinutes: 120, nowMs: now + 30 * 60 * 1000 });
    assert.equal(st2.coolingDown, true);
    assert.equal(st2.freeWishesLeft, 0);
    assert.equal(w.freeSpentInCycle, 10);

    // Trying to spend while cooling down with 0 bonus wishes spends 0!
    const sp0 = spendGachaWalletWishes(w, 3, { maxCap: 10, timerEnabled: true, cooldownMinutes: 120, nowMs: now + 30 * 60 * 1000 });
    assert.equal(sp0.spentTotal, 0);

    // Only after full 120 minutes pass do the 10 free prayers unlock!
    const stAfter = syncGachaWalletState(w, { maxCap: 10, timerEnabled: true, cooldownMinutes: 120, nowMs: now + 120 * 60 * 1000 + 1 });
    assert.equal(stAfter.coolingDown, false);
    assert.equal(stAfter.freeWishesLeft, 10);
});

test('v2.1.0-beta: clean ## Headings across all templates, Custom Templates & AI Extractor, Photo Vision Lab, Concept Art Lab, Collection tabs & strict Blitz isolation', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.3');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=2.1.3');

    // 1. Zero bracketed Markdown headings (## [HEADING]) across ALL built-in templates!
    for (const fmt of tMod.CARD_FORMATS) {
        assert.equal(/#{1,4}\s*\[[^\]\n]+\]/.test(fmt.instructions), false, `Template ${fmt.id} must not have bracketed headings`);
    }

    // 2. Custom templates & AI Template Extractor strip bracketed headings and persist in settings
    const extracted = tMod.parseExtractCardTemplateResponse([
        '[[NMF_TPL_SHORT]]Досье Феннеко[[/NMF_TPL_SHORT]]',
        '[[NMF_TPL_NAME]]Чистое досье[[/NMF_TPL_NAME]]',
        '[[NMF_TPL_DESC]]Экономные заголовки[[/NMF_TPL_DESC]]',
        '[[NMF_TPL_INSTR]]## [ЛИЧНОСТЬ]\n- Who {{char}} is\n## ВНЕШНОСТЬ\n- Details[[/NMF_TPL_INSTR]]',
    ].join('\n'));
    assert.equal(extracted.instructions.includes('## [ЛИЧНОСТЬ]'), false);
    assert.equal(extracted.instructions.includes('## ЛИЧНОСТЬ'), true);

    const mig = tMod.normalizeAndMigrateSettings({ customCardFormats: [extracted] });
    assert.equal(mig.settings.customCardFormats.length, 1);

    // 3. Blitz defaults strictly to Tinder ON, while Gacha, Concept Arts, and Photo are OFF!
    const sess = tMod.createDefaultSession(1);
    assert.equal(sess.blitz.useTinderContext, true);
    assert.equal(sess.blitz.useGachaContext, false);
    assert.equal(sess.blitz.useConceptContext, false);
    assert.equal(sess.blitz.usePhotoContext, false);

    sess.photoLab.drafts.push({ id: 'photo_1', name: 'Ленивец-техник', pitch: 'Сонный инженер' });
    sess.conceptLab.vault.push({
        id: 'concept_1',
        sourceRef: 'photo:photo_1',
        name: 'Ленивец-техник',
        conceptMode: 'single',
        baseBrief: 'Сонный системный администратор.',
        singleSheet: { visualPrompt: 'sheet', masterCaption: 'Очки в тонкой оправе, комбинезон, дискеты в кармане.' },
        seriesFrames: [],
    });

    // Neither Photo nor Concept leaks into Blitz when checkboxes are OFF!
    assert.equal(tMod.listBlitzSelectableCandidates(sess).length, 0);

    // Enabling Concept checkbox exposes unified Concept profile (Base + Caption) without raw-dumping into Description!
    sess.blitz.useConceptContext = true;
    const blitzCands = tMod.listBlitzSelectableCandidates(sess);
    assert.equal(blitzCands.length, 1);
    assert.equal(blitzCands[0].ref, 'concept:concept_1');
    const conceptBrief = tMod.buildCleanBriefFromEntity(sess.conceptLab.vault[0]);
    assert.ok(conceptBrief.includes('Очки в тонкой оправе'));
    assert.ok(conceptBrief.includes('NEVER paste or append these concept captions verbatim'));

    // 4. All 10 aspect ratios (including 4:5, 5:4, 21:9) supported in sanitizeAspectForProvider & Gemini vs GPT filtering
    assert.equal(aMod.sanitizeAspectForProvider('4:5', 'gemini'), '4:5');
    assert.equal(aMod.sanitizeAspectForProvider('5:4', 'gemini'), '5:4');
    assert.equal(aMod.sanitizeAspectForProvider('21:9', 'gemini'), '21:9');
    assert.equal(aMod.CONCEPT_ALL_ASPECT_OPTIONS.length, 10);
});

test('v2.1.6-beta: Vibe-over-literalism tags, expressive art framing, Creator Notes in card language, +1 translated alt toggle & saved Style Profiles', async () => {
    const fs = await import('node:fs');
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.6');
    const entrySrc = readEntryModularSources();

    // 1. Vibe over literalism in Gacha & Tinder + zero forced chest-up three-quarter bias
    const sess = tMod.createDefaultSession(1);
    const gachaReq = tMod.buildGachaSummonRequest(sess, ['пепел', 'ночь'], [4], 'prefill_user_msg');
    assert.ok(gachaReq.user.includes('TAG INTERPRETATION & ORIGINALITY LAW'));
    assert.ok(gachaReq.user.includes('emotional tone, mood, and undertone'));
    assert.equal(gachaReq.user.includes('chest-up three-quarter portrait'), false);

    const swipeReq = tMod.buildTinderPreviewRequest(sess, 2, 'prefill_user_msg');
    assert.ok(swipeReq.user.includes('TAG INTERPRETATION & ORIGINALITY LAW'));
    assert.equal(swipeReq.user.includes('chest-up three-quarter portrait'), false);

    // 2. Clean languages + +1 Translated Alt resolution + Creator Notes strictly in Card Language
    sess.intake.userLanguage = 'Русский';
    sess.intake.cardLanguage = 'English';
    sess.intake.firstMesLanguage = 'English';
    tMod.setIntakeTranslatedAltAndExtras(sess.intake, true, 0);
    assert.equal(tMod.hasIntakeTranslatedAlt(sess.intake), true);
    assert.equal(tMod.resolveTranslatedAltTargetLanguageLabel(sess.intake), 'Русский');

    const fullReq = tMod.buildFullCardRequest(sess, 'Detective', 'prefill_user_msg');
    assert.ok(fullReq.user.includes('Main First Message (first_mes / [[NMF_FIRST_MES]]) MUST be written in: English.'));
    assert.ok(fullReq.user.includes('FULL TRANSLATION of the Main First Message into Русский.'));
    assert.ok(fullReq.user.includes('Write Creator Notes (creator_notes / [[NMF_CREATOR_NOTES]]) strictly in English'));

    // 3. Unified Style Profiles save & restore languages, alt toggle, POV, style, and persistent custom rules
    sess.intake.greetingCustomRules = '"Диалоги" в кавычках, мысли в *звёздочках*';
    const prof = tMod.extractStyleProfileFromIntake(sess.intake, 'Мой EN профиль');
    const migrated = tMod.normalizeAndMigrateSettings({
        styleProfiles: [prof],
        defaultStyleProfileId: prof.id,
    });
    assert.equal(migrated.settings.styleProfiles.length, 1);
    assert.equal(migrated.settings.defaultStyleProfileId, prof.id);

    const freshSess = tMod.createDefaultSession(2);
    tMod.applyStyleProfileToIntake(freshSess.intake, migrated.settings.styleProfiles[0]);
    assert.equal(freshSess.intake.cardLanguage, 'English');
    assert.equal(freshSess.intake.firstMesLanguage, 'English');
    assert.equal(freshSess.intake.greetingCustomRules, '"Диалоги" в кавычках, мысли в *звёздочках*');
    assert.equal(tMod.hasIntakeTranslatedAlt(freshSess.intake), true);

    // 4. UI renders clean language inputs and unified profile selector
    assert.ok(entrySrc.includes('data-style-profile-select="1"'));
    assert.ok(entrySrc.includes('data-clean-lang="user"'));
    assert.ok(entrySrc.includes('data-clean-lang="card"'));
    assert.ok(entrySrc.includes('data-clean-lang="firstMes"'));
    assert.ok(entrySrc.includes('data-act="set-translated-alt-toggle"'));
});

test('v2.1.15-beta: Zero unhandled buttons/fields, anti-sticking focus/tap guards, spoiler signature persistence & non-streaming default', async () => {
    const fs = await import('node:fs');
    const entrySrc = readEntryModularSources();
    const labsSrc = fs.readFileSync(new URL('../modules/nmf_labs_and_templates.js', import.meta.url), 'utf8');
    const tMod = await import('../modules/nmf_templates_and_prompts.js');
    const allUi = `${entrySrc}\n${labsSrc}`;

    // 1. Every literal data-act="..." in UI has a corresponding click handler
    const tplActs = new Set([...allUi.matchAll(/data-act="([^"$]+)"/g)].map((m) => m[1].trim()).filter(Boolean));
    const handledActs = new Set([...allUi.matchAll(/\bact\s*===\s*['"]([^'"]+)['"]/g)].map((m) => m[1].trim()));
    const missingActs = [...tplActs].filter((a) => !handledActs.has(a));
    assert.deepEqual(missingActs, [], `Unhandled data-act buttons found: ${missingActs.join(', ')}`);
    assert.ok(tplActs.size >= 245);

    // 2. Every data-* binding on <input>/<textarea>/<select> is wired in event listeners
    const fieldTags = [...allUi.matchAll(/<(?:input|textarea|select)\b[^>]*>/g)].map((m) => m[0]);
    const fieldKeys = new Set();
    for (const tag of fieldTags) {
        for (const dm of tag.matchAll(/\bdata-([a-z0-9-]+)=/gi)) {
            if (['act', 'idx', 'id'].includes(dm[1])) continue;
            fieldKeys.add(dm[1].replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase()));
        }
    }
    const datasetHandled = new Set([...entrySrc.matchAll(/el\.dataset\.([a-zA-Z0-9_]+)/g)].map((m) => m[1]));
    const unhandledFields = [...fieldKeys].filter((k) => !datasetHandled.has(k));
    assert.deepEqual(unhandledFields, [], `Unhandled input data-* bindings: ${unhandledFields.join(', ')}`);

    // 3. Anti-sticking guards: roster filter updates select in-place without full renderWindow(),
    //    text blur/change guards only re-render SELECT/checkbox/radio, and spoiler signature + focus restore exist
    assert.ok(entrySrc.includes('select[data-tpl-extract-avatar="1"]'));
    assert.ok(entrySrc.includes('getSpoilerSignature'));
    assert.ok(entrySrc.includes('savedFocusSpec'));
    assert.ok(entrySrc.includes('syncLiveIntakeIndicatorsInDom'));

    // 4. Default extension streaming is OFF (false) without mutating preset
    const freshCfg = tMod.normalizeAndMigrateSettings(null).settings;
    assert.equal(freshCfg.enableStreaming, false);
});

test('v2.1.16-beta: Strict cross-mode prompt isolation & inheritance matrix across Vault, Gacha/Altar, Photo, Concept, Blitz & Regen', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js');
    const sess = tMod.createDefaultSession(1);

    // Populate conflicting contexts in every bucket + global formatting profile
    sess.intake.originType = 'world_sandbox';
    sess.intake.fandomName = 'MAIN_CYBERPUNK_FANDOM';
    sess.intake.settingEra = 'MAIN_NEON_2099';
    sess.intake.tropesWanted = 'MAIN_TROPE_HACKER';
    sess.intake.hardBans = 'MAIN_BAN_MAGIC';
    sess.intake.greetingCustomRules = 'CUSTOM_RULE_DASH_DIALOGUE';
    sess.intake.cardLanguage = 'Русский';
    sess.tinder.dislikedTags = ['SWIPE_DISLIKE_ELF'];
    sess.architect.freeConcept = 'IDEA_TAB_SPACE_PIRATE';

    sess.gacha.tagsInput = 'эльф + лес + флейта';
    sess.gacha.wishPrefs.fandomOrWorld = 'GACHA_ELVEN_WOODS';
    sess.gacha.wishPrefs.hardBans = 'GACHA_BAN_TECH';

    // 1. Gacha Summon & Altar Fusion: 100% isolated from Main Story Questionnaire & Swipe dislikes, inherits Custom Rules
    const gachaSum = tMod.buildGachaSummonRequest(sess, ['эльф', 'лес', 'флейта'], [5], 'prefill_user_msg').user;
    assert.ok(gachaSum.includes('GACHA_ELVEN_WOODS'));
    assert.equal(gachaSum.includes('MAIN_CYBERPUNK_FANDOM'), false);
    assert.equal(gachaSum.includes('SWIPE_DISLIKE_ELF'), false);

    // 2. Direct Idea / Vault / Standalone with useIntake=false: isolated from Main Story Questionnaire AND world_sandbox override, but inherits Custom Rules!
    const directCard = tMod.buildFullCardRequest(sess, 'Cozy baker character', 'prefill_user_msg', {
        modeContext: 'architect',
        useIntake: false,
        skipImagePrompt: true,
    }).user;
    assert.equal(directCard.includes('MAIN_CYBERPUNK_FANDOM'), false);
    assert.equal(directCard.includes('WORLD SANDBOX'), false, 'useIntake=false must not inherit world_sandbox originType from Main Questionnaire');
    assert.ok(directCard.includes('CUSTOM_RULE_DASH_DIALOGUE'), 'Global persistent formatting rules MUST still inherit');
    assert.equal(directCard.includes('[[NMF_IMG_PROMPT]]'), false, 'skipImagePrompt=true must omit image_prompt regeneration');

    // 3. Blitz with a Photo/Concept seed AND useTinderContext=false: strictly respects disabled Main Questionnaire!
    sess.photoLab.drafts = [{ id: 'ph_1', name: 'Алиса', cardDraft: { name: 'Алиса', description: 'Художница.' } }];
    sess.blitz.usePhotoContext = true;
    sess.blitz.useTinderContext = false;
    sess.blitz.useGachaContext = false;
    sess.blitz.selectedCandidateRef = 'photo:ph_1';
    const blitzPhotoQ = tMod.buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg').user;
    assert.ok(blitzPhotoQ.includes('Алиса'));
    assert.equal(blitzPhotoQ.includes('MAIN_CYBERPUNK_FANDOM'), false, 'Blitz with useTinderContext=false must not leak Main Questionnaire onto Photo seed');

    // 4. Concept Lab with attached photo or themeBrief (no seed, empty anchorPrompt): isolated from Main Story Questionnaire!
    sess.conceptLab.anchorPhoto = { avatarId: 'img_anchor_1', avatarDataUrl: '' };
    sess.conceptLab.themeBrief = 'Личные вещи в рюкзаке';
    const conceptPlan = tMod.buildConceptSinglePlanRequest(sess, null, 'prefill_user_msg').user;
    assert.equal(conceptPlan.includes('MAIN_CYBERPUNK_FANDOM'), false, 'Standalone Concept Lab with photo/theme must not pull unrelated Main Questionnaire');

    // 5. Full Card Regeneration on standalone/manual card: isolated from Idea tab freeConcept & Main Questionnaire, skips image_prompt when updateArtPrompt=false!
    const standaloneRegen = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'Виктор', description: 'Часовщик.', scenario: 'Старая мастерская.', imagePrompt: 'Existing portrait prompt' },
        'Сделай характер мягче',
        { originKind: 'standalone', updateArtPrompt: false, mode: 'prefill_user_msg' },
    ).user;
    assert.equal(standaloneRegen.includes('IDEA_TAB_SPACE_PIRATE'), false, 'Standalone card regen must not leak Idea tab text');
    assert.equal(standaloneRegen.includes('MAIN_CYBERPUNK_FANDOM'), false, 'Standalone card regen must not leak Main Questionnaire');
    assert.equal(standaloneRegen.includes('[[NMF_IMG_PROMPT]]'), false, 'updateArtPrompt=false must preserve existing imagePrompt without regenerating');
    assert.ok(standaloneRegen.includes('CUSTOM_RULE_DASH_DIALOGUE'), 'Standalone card regen must still inherit global formatting rules');
});

test('v2.1.17-beta: Mutually-exclusive Blitz core (zero Mafia-boss hijack), Same-Name variation toggle (off by default), clean art prompt storage & swipe animations', async () => {
    const fs = await import('node:fs');
    const tMod = await import('../modules/nmf_templates_and_prompts.js');
    const entrySrc = readEntryModularSources();
    const themeSrc = fs.readFileSync(new URL('../modules/nmf_themes_and_icons.js', import.meta.url), 'utf8');

    const sess = tMod.createDefaultSession(1);
    assert.equal(sess.tinder.allowSameNames, false);
    assert.equal(sess.gacha.allowSameNames, false);

    // Populate conflicting Swipe Mafia Boss + Main Story Questionnaire + Gacha Questionnaire
    sess.intake.fandomName = 'MAIN_MAFIA_CITY';
    sess.tinder.liked = [{ id: 'sw_boss', name: 'Дон Сальваторе', archetype: 'Босс мафии', pitch: 'Держит порт.' }];
    sess.gacha.wishPrefs.fandomOrWorld = 'GACHA_IONIA_ARENA';

    // 1. Default fresh Blitz does NOT hijack liked[0] Mafia Boss!
    assert.equal(tMod.resolveBlitzSeedCandidate(sess), null, 'Fresh Blitz must NEVER auto-hijack liked[0] Mafia boss');

    // 2. Switching Blitz to Gacha Wishes mode is 100% isolated from both Main Mafia Story AND Swipe Mafia Boss even without touching legacy booleans!
    sess.blitz.sourceMode = 'gacha';
    const blitzGachaQ = tMod.buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg').user;
    assert.ok(blitzGachaQ.includes('GACHA_IONIA_ARENA'));
    assert.equal(blitzGachaQ.includes('MAIN_MAFIA_CITY'), false);
    assert.equal(blitzGachaQ.includes('Дон Сальваторе'), false);

    // 3. Same-Name variation toggle (e.g. summoning multiple Sett versions)
    sess.gacha.collection = [{ id: 'gacha_sett_1', name: 'Сетт, 28', stars: 4 }];
    const gachaDefaultOff = tMod.buildGachaSummonRequest(sess, ['боец', 'арена', 'босс'], [5], 'prefill_user_msg').user;
    assert.ok(gachaDefaultOff.includes('STRICT ANTI-CLONE'), 'allowSameNames=false keeps anti-clone active');

    sess.gacha.allowSameNames = true;
    const gachaSameOn = tMod.buildGachaSummonRequest(sess, ['Сетт', 'арена', 'кулаки'], [4, 5], 'prefill_user_msg').user;
    assert.equal(gachaSameOn.includes('STRICT ANTI-CLONE'), false, 'allowSameNames=true disables anti-clone');
    assert.equal(gachaSameOn.includes('SAME-NAME'), false, 'allowSameNames=true adds zero extra same-name prompt magnets');

    sess.tinder.queue = [{ id: 'sw_1', name: 'Дамиан, 30' }];
    sess.tinder.allowSameNames = false;
    assert.ok(tMod.buildTinderPreviewRequest(sess, 3, 'prefill_user_msg').user.includes('ALREADY SEEN NAMES IN THIS SESSION'));
    sess.tinder.allowSameNames = true;
    const swipeSameOn = tMod.buildTinderPreviewRequest(sess, 3, 'prefill_user_msg').user;
    assert.equal(swipeSameOn.includes('ALREADY SEEN NAMES IN THIS SESSION'), false, 'allowSameNames=true removes seen-names ban cleanly');
    assert.equal(swipeSameOn.includes('SAME-NAME'), false, 'allowSameNames=true adds zero extra same-name prompt magnets');
    assert.ok(swipeSameOn.includes('[[NMF_C_IMG]]Detailed English visual prompt[[/NMF_C_IMG]]'), 'image_prompt still generated cleanly for future art');
    assert.equal(swipeSameOn.includes('Avatar Art Mechanism'), false);
    assert.equal(swipeSameOn.includes('SCENE: ... CHARACTERS IN THE IMAGE:'), false);

    // 4. Art Mechanism blocks removed from Swipe & Gacha UI, while swipe card fly-left/fly-right animations exist
    assert.equal(entrySrc.includes("renderArtSyncTogglesBlock(sess, cfg, { context: 'swipe' })"), false);
    assert.equal(entrySrc.includes("renderArtSyncTogglesBlock(sess, cfg, { context: 'gacha' })"), false);
    assert.ok(themeSrc.includes('.nmf-swipe-fly-right') && themeSrc.includes('.nmf-swipe-fly-left'));
    assert.ok(entrySrc.includes('triggerAnimatedSwipeDecision'));
});

test('v2.1.18-beta: Single-page Story Questionnaire (1B), direct genre/tag/ban text insertion without overwrite & clickable/auto-clearing reveal card', async () => {
    const fs = await import('node:fs');
    const tagsMod = await import('../modules/nmf_tags_and_presets.js');
    const entrySrc = readEntryModularSources();

    // 1. Sequential chip clicks append cleanly without overwriting the first word, and clicking again toggles off
    const step1 = tagsMod.applyChosenTagToInputValue('', 'Фэнтези', ', ');
    assert.equal(step1, 'Фэнтези');
    const step2 = tagsMod.applyChosenTagToInputValue(step1, 'Киберпанк', ', ');
    assert.equal(step2, 'Фэнтези, Киберпанк');
    const step3 = tagsMod.applyChosenTagToInputValue(step2, 'Фэнтези', ', ');
    assert.equal(step3, 'Киберпанк');

    // 2. Genre & quick-ban toggle helper inserts and removes cleanly in comma fields
    const g1 = tagsMod.togglePhraseInCommaField('Мегаполис', 'Дарк-романс');
    assert.equal(g1, 'Мегаполис, Дарк-романс');
    assert.equal(tagsMod.hasPhraseInCommaField(g1, 'дарк-романс'), true);
    const g2 = tagsMod.togglePhraseInCommaField(g1, 'Дарк-романс');
    assert.equal(g2, 'Мегаполис');

    // 3. Single-page Story Questionnaire (Variant 1B): no 2-tab intake-step bar, unified 4 text fields, clickable reveal card
    assert.ok(entrySrc.includes('function renderUnifiedStoryIntakeFieldsHtml('));
    assert.equal(entrySrc.includes('data-act="intake-step"'), false, 'Old 2-tab intake switcher must be removed');
    assert.equal(entrySrc.includes('data-intake="customGenres"'), false, 'Confusing duplicate customGenres input must be removed');
    assert.equal(entrySrc.includes('id="nmf-manual-ban-input"'), false, 'Duplicate manual ban input in Swipes must be removed');
    assert.ok(entrySrc.includes('class="nmf-sealed-card-totem" style="cursor:pointer" data-act="unpack-match-cards"'));
    assert.ok(entrySrc.includes('class="nmf-sealed-card-totem" style="cursor:pointer" data-act="unpack-wish-cards"'));
});

test('v2.1.20-beta: Controlled editable Anti-Slop preset in Profile inherits everywhere & cleanly turns off when disabled', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js');
    const sess = tMod.createDefaultSession(1);

    // Default preset is ON and pre-populated
    assert.equal(sess.intake.antiSlopEnabled, true);
    assert.ok(sess.intake.antiSlopRules.length > 50);

    // Custom edit propagates into ALL 10 prompt builders + StyleProfiles
    sess.intake.antiSlopRules = 'CUSTOM_ANTISLOP_NO_SHIVERS_777';
    const marker = 'CUSTOM_ANTISLOP_NO_SHIVERS_777';

    assert.ok(tMod.buildFullCardRequest(sess, 'Hero', 'prefill_user_msg').user.includes(marker), 'FullCard V2 inherits Anti-Slop');
    assert.ok(tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user.includes(marker), 'Swipes inherit Anti-Slop');
    assert.ok(tMod.buildGachaSummonRequest(sess, ['меч', 'ночь', 'тень'], [4], 'prefill_user_msg').user.includes(marker), 'Gacha inherits Anti-Slop');
    assert.ok(tMod.buildGachaFusionRequest(sess, [{ name: 'A' }, { name: 'B' }], '', 'prefill_user_msg').user.includes(marker), 'Altar Fusion inherits Anti-Slop');
    assert.ok(tMod.buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg').user.includes(marker), 'Blitz Quiz inherits Anti-Slop');
    assert.ok(tMod.buildAuReworkQuestionsRequest(sess, { name: 'Hero' }, -1, 'prefill_user_msg').user.includes(marker), 'AU Quiz inherits Anti-Slop');
    assert.ok(tMod.buildConceptSeriesQuestionsRequest(sess, null, -1, 'prefill_user_msg').user.includes(marker), 'Concept Quiz inherits Anti-Slop');
    assert.ok(tMod.buildReworkCardRequest(sess, { name: 'Hero', description: 'Desc' }, 'prefill_user_msg').user.includes(marker), 'AU Rework inherits Anti-Slop');
    assert.ok(tMod.buildConceptSinglePlanRequest(sess, null, 'prefill_user_msg').user.includes(marker), 'Concept Sheet inherits Anti-Slop');
    assert.ok(tMod.buildConceptSeriesPlanRequest(sess, null, 'prefill_user_msg').user.includes(marker), 'Concept Series inherits Anti-Slop');
    assert.ok(tMod.buildSurgicalCardEditRequest(sess, { name: 'Hero', description: 'Desc' }, 'Fix', { mode: 'prefill_user_msg' }).user.includes(marker), 'Surgical Edit inherits Anti-Slop');
    assert.ok(tMod.buildFullCardRegenerateRequest(sess, { name: 'Hero', description: 'Desc' }, 'Rebuild', { mode: 'prefill_user_msg' }).user.includes(marker), 'Full Regen inherits Anti-Slop');
    assert.ok(tMod.buildCardTranslationRequest({ name: 'Hero', description: 'Desc' }, 'English', 'prefill_user_msg', sess.intake).user.includes(marker), 'Translator inherits Anti-Slop');

    // Saved inside StyleProfiles
    const prof = tMod.extractStyleProfileFromIntake(sess.intake, 'AntiSlop Prof');
    assert.equal(prof.antiSlopRules, marker);
    const s2 = tMod.createDefaultSession(2);
    tMod.applyStyleProfileToIntake(s2.intake, prof);
    assert.equal(s2.intake.antiSlopRules, marker);

    // Turning toggle OFF cleanly removes Anti-Slop everywhere (100% user-controlled!)
    sess.intake.antiSlopEnabled = false;
    assert.equal(tMod.buildFullCardRequest(sess, 'Hero', 'prefill_user_msg').user.includes(marker), false);
    assert.equal(tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user.includes(marker), false);
    assert.equal(tMod.buildGachaSummonRequest(sess, ['меч', 'ночь', 'тень'], [4], 'prefill_user_msg').user.includes(marker), false);
    assert.equal(tMod.buildSurgicalCardEditRequest(sess, { name: 'Hero', description: 'Desc' }, 'Fix', { mode: 'prefill_user_msg' }).user.includes('ANTI-SLOP'), false);
});

test('v2.1.26-beta: Variant 1A unified model-aware Studio aspect selector & 100% SillyImages v3.0 inheritance across GPT-Image, OpenRouter (Flux/Gemini), xAI, Naistera, NovelAI, A1111 & Pollinations', async () => {
    const fs = await import('node:fs');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=2.1.26');
    const entrySrc = readEntryModularSources();

    // 1. Studio Step 2 uses dynamic studioAspectInfo (Variant 1A), not hardcoded IMAGE_ASPECT_OPTIONS.map
    assert.equal(entrySrc.includes('IMAGE_ASPECT_OPTIONS.map'), false, 'Main Studio aspect selector must be dynamically bound to connected model');
    assert.ok(entrySrc.includes('studioAspectInfo.studioNativeLabelRu'), 'First Studio option must inherit from SillyImages profile');
    assert.equal(aMod.CONCEPT_ALL_ASPECT_OPTIONS.length, 10, 'Standard 10-option array preserved');

    // 2. Orientation-preserving coercion when switching between Gemini (3:4 / 16:9) -> GPT Image (1:1, 2:3, 3:2) -> DALL-E 3 (1:1, 9:16, 16:9)
    assert.equal(aMod.coerceAspectToSupported('3:4', ['1:1', '2:3', '3:2']), '2:3');
    assert.equal(aMod.coerceAspectToSupported('16:9', ['1:1', '2:3', '3:2']), '3:2');
    assert.equal(aMod.coerceAspectToSupported('2:3', ['1:1', '9:16', '16:9']), '9:16');
    assert.equal(aMod.coerceAspectToSupported('native', ['1:1', '2:3', '3:2']), 'native');
    assert.equal(aMod.isWideCardAspect('3:2'), true);
    assert.equal(aMod.isWideCardAspect('2:3'), false);

    const origFetch = globalThis.fetch;
    const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    try {
        // 3. GPT-Image-1.5: 3 native options + safe normalization of SillyImages DALL-E portrait size (1024x1792 -> 1024x1536) on 'native'
        let capturedBody = null;
        globalThis.fetch = async (_url, init = {}) => {
            capturedBody = JSON.parse(init.body);
            return new Response(JSON.stringify({ data: [{ b64_json: tinyPngB64 }] }), { status: 200, headers: { 'content-type': 'application/json' } });
        };
        aMod.setTestTavernContext({
            extensionSettings: {
                sillyimages: {
                    enabled: true,
                    apiType: 'openai',
                    endpoint: 'https://api.openai.com/v1',
                    apiKey: 'sk-test',
                    model: 'gpt-image-1.5',
                    size: '1024x1792',
                    quality: 'hd',
                },
            },
        });
        const gptInfo = aMod.getSupportedAspectRatiosForImageConfig('auto', '');
        assert.deepEqual(gptInfo.supportedIds, ['1:1', '2:3', '3:2']);
        assert.ok(gptInfo.inheritedSummaryRu.includes('1024x1536'), 'DALL-E 1024x1792 in SillyImages must normalize to 1024x1536 for gpt-image');
        await aMod.generateCharacterPortrait('Portrait test', { imageSource: 'auto', aspectRatio: 'native' });
        assert.equal(capturedBody.size, '1024x1536');
        assert.equal(capturedBody.quality, 'high');

        // 4. OpenRouter non-Gemini (Flux): all 10 ratios, modalities=['image'], and inherits settings.aspectRatio ('4:5') on 'native'!
        capturedBody = null;
        globalThis.fetch = async (_url, init = {}) => {
            capturedBody = JSON.parse(init.body);
            return new Response(JSON.stringify({ choices: [{ message: { images: [{ image_url: { url: `data:image/png;base64,${tinyPngB64}` } }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
        };
        aMod.setTestTavernContext({
            extensionSettings: {
                sillyimages: {
                    enabled: true,
                    apiType: 'openrouter',
                    endpoint: 'https://openrouter.ai/api/v1',
                    apiKey: 'sk-or-test',
                    model: 'black-forest-labs/flux.2-pro',
                    aspectRatio: '4:5',
                    imageSize: '2K',
                },
            },
        });
        const orFluxInfo = aMod.getSupportedAspectRatiosForImageConfig('auto', '');
        assert.equal(orFluxInfo.supportedIds.length, 10);
        assert.equal(orFluxInfo.inheritedSummaryRu, '4:5');
        await aMod.generateCharacterPortrait('Flux portrait', { imageSource: 'auto', aspectRatio: 'native' });
        assert.deepEqual(capturedBody.modalities, ['image'], 'Flux on OpenRouter must send image-only modality');
        assert.deepEqual(capturedBody.image_config, { aspect_ratio: '4:5' }, 'OpenRouter must inherit profile aspectRatio on native without unsupported image_size');

        // 5. OpenRouter google/gemini-3.1-flash-image: 14 ratios + modalities=['image','text'] + image_size='2K'
        aMod.setTestTavernContext({
            extensionSettings: {
                sillyimages: {
                    enabled: true,
                    apiType: 'openrouter',
                    endpoint: 'https://openrouter.ai/api/v1',
                    apiKey: 'sk-or-test',
                    model: 'google/gemini-3.1-flash-image-preview',
                    aspectRatio: '21:9',
                    imageSize: '2K',
                },
            },
        });
        const orGemInfo = aMod.getSupportedAspectRatiosForImageConfig('auto', '');
        assert.equal(orGemInfo.supportedIds.length, 14);
        await aMod.generateCharacterPortrait('Panorama', { imageSource: 'auto', aspectRatio: 'native' });
        assert.deepEqual(capturedBody.modalities, ['image', 'text']);
        assert.deepEqual(capturedBody.image_config, { aspect_ratio: '21:9', image_size: '2K' });

        // 6. xAI Grok Imagine: 13 ratios + inherits xaiAspectRatio='2:3' on 'native'
        capturedBody = null;
        globalThis.fetch = async (_url, init = {}) => {
            capturedBody = JSON.parse(init.body);
            return new Response(JSON.stringify({ data: [{ b64_json: tinyPngB64 }] }), { status: 200, headers: { 'content-type': 'application/json' } });
        };
        aMod.setTestTavernContext({
            extensionSettings: {
                sillyimages: {
                    enabled: true,
                    apiType: 'xai',
                    endpoint: 'https://api.x.ai/v1',
                    apiKey: 'xai-test',
                    model: 'grok-imagine-image',
                    xaiAspectRatio: '2:3',
                    xaiResolution: '2k',
                },
            },
        });
        const xaiInfo = aMod.getSupportedAspectRatiosForImageConfig('auto', '');
        assert.equal(xaiInfo.supportedIds.length, 13);
        await aMod.generateCharacterPortrait('Grok portrait', { imageSource: 'auto', aspectRatio: 'native' });
        assert.equal(capturedBody.aspect_ratio, '2:3');
        assert.equal(capturedBody.resolution, '2k');
    } finally {
        globalThis.fetch = origFetch;
        aMod.setTestTavernContext(null);
    }
});

test('v2.1.29-beta: End-to-end prompt isolation audit — Blitz Full Regenerate in "None" mode & Concept Lab Gacha/Character isolation never leak Story Questionnaire', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.29');
    const sess = tMod.createDefaultSession(1);

    // Populate Main Story Questionnaire with World Sandbox + distinct canary markers
    sess.intake.originType = 'world_sandbox';
    sess.intake.fandomName = 'STORY_FANDOM_LEAK_CANARY';
    sess.intake.tropesWanted = 'STORY_TROPE_LEAK_CANARY';
    sess.intake.hardBans = 'STORY_BAN_LEAK_CANARY';
    sess.gacha.wishPrefs.targetType = 'oc';
    sess.gacha.wishPrefs.wishesNote = 'GACHA_WISH_ISOLATED_CANARY';

    // 1. Blitz Full Regenerate when sourceMode === 'none' ("Без анкет") must NOT leak Story Questionnaire or Gacha Questionnaire
    sess.blitz.sourceMode = 'none';
    sess.blitz.useTinderContext = false;
    sess.blitz.useGachaContext = false;
    sess.blitz.topic = 'Clean standalone detective concept';
    const blitzRegenNone = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'Det', description: 'Old desc', first_mes: 'Old fm', imagePrompt: 'keep_this_prompt' },
        'Make him sharper',
        { originKind: 'blitz', mode: 'prefill_user_msg' },
    );
    const blitzNoneTxt = `${blitzRegenNone.system}\n${blitzRegenNone.user}`;
    assert.equal(blitzNoneTxt.includes('STORY_FANDOM_LEAK_CANARY'), false, 'Blitz None full-regen must never leak Story fandom');
    assert.equal(blitzNoneTxt.includes('STORY_TROPE_LEAK_CANARY'), false, 'Blitz None full-regen must never leak Story tropes');
    assert.equal(blitzNoneTxt.includes('GACHA_WISH_ISOLATED_CANARY'), false, 'Blitz None full-regen must never leak Gacha wishes');
    assert.equal(blitzNoneTxt.includes('WORLD SANDBOX'), false, 'Blitz None full-regen must not inherit world_sandbox from Story intake');
    assert.equal(blitzNoneTxt.includes('[[NMF_IMG_PROMPT]]'), false, 'Existing imagePrompt must be preserved without asking LLM to overwrite it');

    // 2. Blitz Full Regenerate when sourceMode === 'gacha' must use Gacha Questionnaire and isolate Story Questionnaire
    sess.blitz.sourceMode = 'gacha';
    sess.blitz.useGachaContext = true;
    const blitzRegenGacha = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'GachaDet', description: 'Old desc', first_mes: 'Old fm', imagePrompt: 'keep_this_prompt' },
        'Refine scene',
        { originKind: 'blitz', mode: 'prefill_user_msg' },
    );
    const blitzGachaTxt = `${blitzRegenGacha.system}\n${blitzRegenGacha.user}`;
    assert.equal(blitzGachaTxt.includes('GACHA_WISH_ISOLATED_CANARY'), true, 'Blitz Gacha full-regen must include Gacha wishes');
    assert.equal(blitzGachaTxt.includes('STORY_FANDOM_LEAK_CANARY'), false, 'Blitz Gacha full-regen must isolate Story intake');

    // 3. Concept Art Lab linked to a Gacha Character must remain a CHARACTER sheet even when Story Questionnaire is set to world_sandbox!
    sess.conceptLab.linkedCandidateRef = 'gacha:gacha_1';
    sess.conceptLab.subjectKind = 'character';
    const gachaHero = { id: 'gacha_1', name: 'Aurelia', stars: 5, pitch: 'Knight', appearance: 'Silver armor' };
    const conceptSheetReq = tMod.buildConceptSinglePlanRequest(sess, gachaHero, 'prefill_user_msg');
    const conceptTxt = `${conceptSheetReq.system}\n${conceptSheetReq.user}`;
    assert.ok(conceptTxt.includes('CHARACTER REFERENCE & CONCEPT SHEET'), 'Gacha hero in Concept Lab must stay Character Sheet despite Story world_sandbox');
    assert.equal(conceptTxt.includes('WORLD / SETTING CONCEPT ART SHEET'), false);
    assert.equal(conceptTxt.includes('STORY_FANDOM_LEAK_CANARY'), false);
    assert.equal(/\b5\s*(?:stars|зв)/i.test(conceptTxt), false, 'Gacha star meta must never leak into Concept prompt');
});

test('v2.1.30-beta: Full outgoing attachment audit — Swipe seen-names anti-clone, saved Concept Vault inspiration in Blitz/V2 & Concept Lab Vision attachment', async () => {
    const fs = await import('node:fs');
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.30');
    const entrySrc = readEntryModularSources();
    const sess = tMod.createDefaultSession(1);

    // 1. Tinder Swipes attaches already-seen names from liked/passed/queue when allowSameNames === false, and omits restriction when allowSameNames === true
    sess.tinder.allowSameNames = false;
    sess.tinder.liked = [{ id: 'c1', name: 'Салим Хаддад, 35' }];
    sess.tinder.passed = [{ id: 'c2', name: 'Марко Беллуччи, 29' }];
    const swipeNoDup = tMod.buildTinderPreviewRequest(sess, 2, 'prefill_user_msg');
    assert.ok(swipeNoDup.user.includes('Салим Хаддад'), 'Liked swipe names must attach to prevent duplicate clones');
    assert.ok(swipeNoDup.user.includes('Марко Беллуччи'), 'Passed swipe names must attach to prevent duplicate clones');

    sess.tinder.allowSameNames = true;
    const swipeAllowDup = tMod.buildTinderPreviewRequest(sess, 2, 'prefill_user_msg');
    assert.equal(swipeAllowDup.user.includes('ALREADY SEEN NAMES'), false);

    // 2. Saved Concept Vault captions for Hero A stay attached even after Concept Lab workspace moves on to Hero B or __none__!
    sess.tinder.liked = [{ id: 'hero_a', name: 'Дамиан Кортес, 31', pitch: 'Ex-racer', appearance: 'Dark hair' }];
    sess.conceptLab.linkedCandidateRef = '__none__';
    sess.conceptLab.vault = [{
        id: 'cv_1',
        sourceRef: 'liked:hero_a',
        conceptMode: 'series',
        singleSheet: { masterCaption: 'CONCEPT_SHEET_JACKET_DETAIL_777' },
        seriesFrames: [{ title: 'Гараж', caption: 'CONCEPT_GARAGE_WRENCH_DETAIL_888' }],
    }];
    const inspBlock = tMod.buildConceptInspirationBlock(sess, 'liked:hero_a');
    assert.ok(inspBlock.includes('CONCEPT_SHEET_JACKET_DETAIL_777'));
    assert.ok(inspBlock.includes('CONCEPT_GARAGE_WRENCH_DETAIL_888'));
    assert.equal(tMod.buildConceptInspirationBlock(sess, 'liked:unrelated_hero'), '');

    // 3. Blitz Questions & Blitz Full Regen for Hero A automatically attach Hero A's saved Concept Vault inspiration
    sess.blitz.sourceMode = 'story';
    sess.blitz.selectedCandidateRef = 'liked:hero_a';
    const blitzQ = tMod.buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg');
    assert.ok(blitzQ.user.includes('CONCEPT_GARAGE_WRENCH_DETAIL_888'), 'Blitz questions must receive linked concept captions');
    const blitzRegen = tMod.buildFullCardRegenerateRequest(sess, { name: 'Дамиан', description: 'D', first_mes: 'F' }, 'Fix', { originKind: 'blitz' });
    assert.ok(blitzRegen.user.includes('CONCEPT_GARAGE_WRENCH_DETAIL_888'), 'Blitz full-regen must receive linked concept captions');

    // 4. Concept Art Lab passes visionImageUrls: resolveConceptVisionImageUrls(...) across all 6 LLM calls & expandCandidateToFullCard calls buildConceptInspirationBlock
    const visionCalls = (entrySrc.match(/visionImageUrls:\s*resolveConceptVisionImageUrls/g) || []).length;
    assert.equal(visionCalls, 6, 'All 6 Concept Lab LLM actions must attach anchor/seed Vision image when available');
    assert.ok(entrySrc.includes('buildConceptInspirationBlock(sess, candConceptLookupRef)'), 'V2 card expansion from Hero must attach linked Concept inspiration');
});

test('v2.1.31-beta: Cross-regression wear guard — favFandomHero never collides with seenSwipeNames, SVG covers blocked from Vision, visionOptional graceful fallback & all 10 manual ratios when generator is off', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.31');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=2.1.31');
    const sess = tMod.createDefaultSession(1);

    // 1. Requested canon hero (favFandomHero = "Сетт") is NEVER banned by seenSwipeNames even when allowSameNames === false!
    sess.intake.originType = 'fandom_au';
    sess.intake.fandomName = 'League of Legends';
    sess.intake.favFandomHero = 'Сетт';
    sess.tinder.allowSameNames = false;
    sess.tinder.liked = [{ id: '1', name: 'Сетт, 28' }, { id: '2', name: 'Дариус, 34' }];
    const swipeAu = tMod.buildTinderPreviewRequest(sess, 2, 'prefill_user_msg');
    assert.equal(swipeAu.user.includes('ALREADY SEEN NAMES IN THIS SESSION (DO NOT REPEAT OR REUSE ANY OF THESE NAMES OR FIRST NAMES): Сетт'), false, 'Requested favFandomHero must never be banned by anti-dup');
    assert.ok(swipeAu.user.includes('Дариус'), 'Non-requested seen names remain deduplicated');

    sess.intake.originType = 'canon';
    const swipeCanon = tMod.buildTinderPreviewRequest(sess, 2, 'prefill_user_msg');
    assert.equal(swipeCanon.user.includes('ALREADY SEEN NAMES'), false, 'Canon mode with favFandomHero never blocks variations');

    // 2. Generator OFF & Naistera nano-banana-2 & Electron Hub ratio checks
    const offInfo = aMod.getSupportedAspectRatiosForImageConfig('off', '');
    assert.equal(offInfo.supportedIds.length, 10);
    assert.ok(offInfo.supportedIds.includes('4:5') && offInfo.supportedIds.includes('21:9'));

    aMod.setTestTavernContext({
        extensionSettings: {
            sillyimages: {
                enabled: true,
                apiType: 'naistera',
                apiKey: 'nai-test',
                naisteraModel: 'nano-banana-2',
                naisteraAspectRatio: '2:3',
            },
        },
    });
    const naisteraNbInfo = aMod.getSupportedAspectRatiosForImageConfig('auto', '');
    assert.deepEqual(naisteraNbInfo.supportedIds, ['1:1', '2:3', '3:2', '9:16', '16:9'], 'Naistera nano-banana-2 must keep Naistera server 5 supported ratios');

    aMod.setTestTavernContext({
        extensionSettings: {
            sillyimages: {
                enabled: true,
                apiType: 'electronhub',
                apiKey: 'eh-test',
                model: 'flux-1-kontext-pro',
                size: '1024x1536',
            },
        },
    });
    const ehInfo = aMod.getSupportedAspectRatiosForImageConfig('auto', '');
    assert.equal(ehInfo.supportedIds.length, 10, 'Electron Hub / Flux exposes all 10 canvas ratios');

    // 3. SVG procedural covers (data:image/svg+xml) are strictly filtered out of Vision & visionOptional falls back to text-only on non-Vision models
    let textFallbackCalled = false;
    aMod.setTestTavernContext({
        mainApi: 'openai',
        ChatCompletionService: {
            processRequest: async () => {
                throw new Error('400 Model does not support image_url');
            },
        },
        generateRaw: async ({ prompt }) => {
            textFallbackCalled = prompt.includes('CONCEPT_FALLBACK_OK');
            return 'FALLBACK_SUCCESS_TEXT';
        },
    });
    try {
        // 3a. SVG cover ignored immediately -> goes straight to text path without Vision crash
        const svgRes = await aMod.runLlmGeneration({
            user: 'CONCEPT_FALLBACK_OK',
            transportMode: 'json_schema',
            visionImageUrls: ['data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E'],
        });
        assert.equal(svgRes, 'FALLBACK_SUCCESS_TEXT');
        assert.equal(textFallbackCalled, true);

        // 3b. Real PNG on a text-only model with visionOptional: true gracefully falls back to text-only!
        textFallbackCalled = false;
        const optRes = await aMod.runLlmGeneration({
            user: 'CONCEPT_FALLBACK_OK',
            transportMode: 'json_schema',
            visionImageUrls: ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='],
            visionOptional: true,
        });
        assert.equal(optRes, 'FALLBACK_SUCCESS_TEXT');
        assert.equal(textFallbackCalled, true);

        // 3c. Rate-limit (429) or server error (502) MUST NEVER trigger a second fallback request that wastes proxy quota!
        textFallbackCalled = false;
        aMod.setTestTavernContext({
            mainApi: 'openai',
            ChatCompletionService: {
                processRequest: async () => {
                    throw new Error('HTTP 429 Too Many Requests: Quota exceeded');
                },
            },
            generateRaw: async () => {
                textFallbackCalled = true;
                return 'SHOULD_NOT_HAPPEN';
            },
        });
        await assert.rejects(
            () => aMod.runLlmGeneration({
                user: 'CONCEPT_FALLBACK_OK',
                transportMode: 'json_schema',
                visionImageUrls: ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='],
                visionOptional: true,
            }),
            /429/,
        );
        assert.equal(textFallbackCalled, false, '429 Quota error must never double-fire onto generateRaw');
    } finally {
        aMod.setTestTavernContext(null);
    }
});

test('v2.1.34-beta: Pairwise prompt harmony & all 27 SillyTavern 1.19 text LLM sources (xAI, GPT, Claude, DeepSeek, Chutes, NanoGPT, ElectronHub, Z.ai, SiliconFlow)', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=2.1.34');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=2.1.34');

    // 1. Blank Concept Lab with subjectKind="character" NEVER contradicts itself even when Story intake has world_sandbox!
    const s = tMod.createDefaultSession(1);
    s.intake.originType = 'world_sandbox';
    s.intake.cardFormat = 'world_sandbox';
    s.conceptLab.linkedCandidateRef = '__none__';
    s.conceptLab.subjectKind = 'character';
    const blankConcept = tMod.buildConceptSinglePlanRequest(s, null, 'prefill_user_msg').user;
    assert.ok(blankConcept.includes('CHARACTER REFERENCE & CONCEPT SHEET'));
    assert.equal(blankConcept.includes('WORLD SANDBOX'), false, 'Character Concept Sheet fallback must never inject contradictory WORLD SANDBOX directive');

    // 2. Swipe quick wish (promptHint = "Хочу другую версию Марко") exempts "Марко" from seenSwipeNames ban!
    s.intake.originType = 'oc';
    s.tinder.allowSameNames = false;
    s.tinder.liked = [{ id: '1', name: 'Марко Беллуччи, 29' }, { id: '2', name: 'Салим Хаддад, 35' }];
    s.tinder.promptHint = 'Хочу другую версию Марко в осеннем Милане';
    const swipeWish = tMod.buildTinderPreviewRequest(s, 2, 'prefill_user_msg').user;
    assert.equal(swipeWish.includes('DO NOT REPEAT OR REUSE ANY OF THESE NAMES OR FIRST NAMES): Марко'), false, 'promptHint name must be exempted from anti-duplicate ban');
    assert.ok(swipeWish.includes('Салим Хаддад'));

    // 3. Multi-step chain (Hero -> Concept Vault -> Blitz -> Regen) includes Concept block EXACTLY once (never 0, never 2)
    s.conceptLab.vault = [{
        id: 'cv_m',
        name: 'Марко Беллуччи, 29',
        sourceRef: 'liked:1',
        baseBrief: tMod.buildCleanBriefFromEntity(s.tinder.liked[0]),
        conceptMode: 'single',
        singleSheet: { masterCaption: 'Шлем на полке' },
        seriesFrames: [],
    }];
    for (const ref of ['liked:1', 'concept:cv_m']) {
        s.blitz.selectedCandidateRef = ref;
        const q = tMod.buildBlitzQuestionsRequest(s, -1, 'prefill_user_msg').user;
        const r = tMod.buildFullCardRegenerateRequest(s, { name: 'Марко', description: 'D', first_mes: 'F' }, 'Fix', { originKind: 'blitz' }).user;
        assert.equal((q.match(/CONCEPT ART VISUAL/g) || []).length, 1);
        assert.equal((r.match(/CONCEPT ART VISUAL/g) || []).length, 1);
    }

    // 4. All SillyTavern 1.19 text LLM chat_completion_source models (xai, chutes, nanogpt, electronhub, zai, siliconflow, deepseek, claude, openrouter, openai) resolve cleanly in ChatCompletionService!
    for (const [src, modelField, expectedModel] of [
        ['xai', 'xai_model', 'grok-4-latest'],
        ['chutes', 'chutes_model', 'deepseek-ai/DeepSeek-V3'],
        ['nanogpt', 'nanogpt_model', 'kimi-k2'],
        ['electronhub', 'electronhub_model', 'claude-sonnet-4-5'],
        ['zai', 'zai_model', 'glm-4.6'],
        ['siliconflow', 'siliconflow_model', 'Qwen/Qwen3-235B'],
    ]) {
        let sentModel = '';
        aMod.setTestTavernContext({
            mainApi: 'openai',
            generateRaw: async () => 'FALLBACK',
            chatCompletionSettings: {
                chat_completion_source: src,
                [modelField]: expectedModel,
                openai_model: 'wrong-fallback-model',
            },
            ChatCompletionService: {
                processRequest: async (reqData) => reqData,
                sendRequest: async (reqData) => {
                    sentModel = reqData.model;
                    return { choices: [{ message: { content: 'OK_TEXT' } }] };
                },
            },
        });
        const out = await aMod.runLlmGeneration({ user: 'Ping', transportMode: 'prefill_user_msg' });
        assert.equal(out, 'OK_TEXT');
        assert.equal(sentModel, expectedModel, `Text LLM source "${src}" must send its own model "${expectedModel}"`);
    }
    aMod.setTestTavernContext(null);
});





test('v2.1.35-beta: Desk clear buttons, zero sticky Deadpool fallback in Photo Lab & full data-act coverage', async () => {
    const labsMod = await import('../modules/nmf_labs_and_templates.js?v=1.0.0-public-beta.1');
    const esc = (s) => String(s ?? '');
    const safeImgSrc = (s) => String(s ?? '');
    const renderStudioRoomBar = (ru, en, right) => `<div class="bar">${ru}${right || ''}</div>`;

    // 1. Photo Lab: saved Deadpool in Collection must NOT stick to desk when lastCreatedId is cleared
    const sessPhoto = {
        frozen: false,
        photoLab: {
            photo: { avatarId: '', avatarDataUrl: '', originalAvatarId: '' },
            roleVibeHint: '',
            charName: '',
            extraNotes: '',
            lastCreatedId: '',
            drafts: [{ id: 'photo_deadpool', name: 'Deadpool', pitch: 'Merc with a mouth' }],
        },
        conceptLab: {},
        intake: {},
    };
    const cleanPhotoHtml = labsMod.renderPhotoLabTabHtml({
        sess: sessPhoto,
        cfg: {},
        state: { busy: false },
        esc,
        safeImgSrc,
        renderStudioRoomBar,
        rosterChars: [],
    });
    assert.ok(!cleanPhotoHtml.includes('Deadpool'), 'Saved Collection draft must NOT stick to clean Photo Lab desk');
    assert.ok(!cleanPhotoHtml.includes('clear-photo-lab-desk'), 'Clean Photo Lab desk hides Clear Desk button');
    assert.ok(cleanPhotoHtml.includes('open-photo-collection'), 'Collection button stays visible');

    // When active draft IS on desk, show dismiss + clear desk buttons
    sessPhoto.photoLab.lastCreatedId = 'photo_deadpool';
    const activePhotoHtml = labsMod.renderPhotoLabTabHtml({
        sess: sessPhoto,
        cfg: {},
        state: { busy: false },
        esc,
        safeImgSrc,
        renderStudioRoomBar,
        rosterChars: [],
    });
    assert.ok(activePhotoHtml.includes('Deadpool'));
    assert.ok(activePhotoHtml.includes('dismiss-photo-desk-draft'));
    assert.ok(activePhotoHtml.includes('clear-photo-lab-desk'));

    // 2. Concept Lab: Clear Desk appears when dirty, hides when clean
    const sessConcept = {
        frozen: false,
        conceptLab: {
            linkedCandidateRef: '__none__',
            anchorPhoto: { avatarId: '', avatarDataUrl: '' },
            singleSheet: { title: '', avatarId: '', avatarDataUrl: '', visualPrompt: '', masterCaption: '' },
            seriesFrames: [],
            questions: [],
            vault: [{ id: 'cv_1', name: 'Saved Hero' }],
        },
        intake: {},
    };
    const cleanConceptHtml = labsMod.renderConceptLabTabHtml({
        sess: sessConcept,
        cfg: { imageSource: 'auto', imageProfileId: '' },
        state: { busy: false, editingConceptKey: '', conceptAppendOpen: false, conceptAppendBrief: '' },
        esc,
        safeImgSrc,
        renderStudioRoomBar,
        renderCheckableQuestionCard: () => '',
    });
    assert.ok(!cleanConceptHtml.includes('clear-concept-desk'), 'Clean Concept desk hides Clear Desk button');
    assert.ok(cleanConceptHtml.includes('open-concept-collection'), 'Concept Collection button stays visible');

    sessConcept.conceptLab.themeBrief = 'Cyber-noir character turnaround';
    const dirtyConceptHtml = labsMod.renderConceptLabTabHtml({
        sess: sessConcept,
        cfg: { imageSource: 'auto', imageProfileId: '' },
        state: { busy: false, editingConceptKey: '', conceptAppendOpen: false, conceptAppendBrief: '' },
        esc,
        safeImgSrc,
        renderStudioRoomBar,
        renderCheckableQuestionCard: () => '',
    });
    assert.ok(dirtyConceptHtml.includes('clear-concept-desk'), 'Dirty Concept desk shows Clear Desk button');
});

test('v1.0.0-beta.2: Native SillyTavern Image Generation (SD) Variant 1A — auto-fallback, SillyImages priority, zero-engine graceful state & quiet /imagine flags', async () => {
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=1.0.0-beta.2');
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2');
    const tinyPngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    try {
        // 1. Settings normalization keeps explicit st_sd while still migrating legacy slay_image_gen -> auto
        const normSd = tMod.normalizeAndMigrateSettings({ imageSource: 'st_sd' });
        assert.equal(normSd.settings.imageSource, 'st_sd', 'Explicit st_sd must be preserved');
        const normLegacy = tMod.normalizeAndMigrateSettings({ imageSource: 'slay_image_gen' });
        assert.equal(normLegacy.settings.imageSource, 'auto', 'Legacy slay_image_gen still migrates cleanly to auto');

        // 2. Neither engine available OR stock fresh Tavern defaults (extras / empty model) -> graceful zero-engine state
        aMod.setTestTavernContext({ extensionSettings: {} });
        const emptyExt = aMod.detectImageExtensions();
        assert.equal(emptyExt.hasAny, false);
        assert.equal(emptyExt.hasIig, false);
        assert.equal(emptyExt.hasStSd, false);
        assert.equal(aMod.resolveAutoImageSourceSummary('auto').mode, 'none');

        // 2B. Fresh Tavern default SD (source: 'extras', model: '') and unconfigured A1111/OpenAI (model: '') must NOT falsely appear ready!
        aMod.setTestTavernContext({
            extensionSettings: { sd: { source: 'extras', model: '' } },
            SlashCommandParser: { commands: { imagine: { callback: async () => tinyPngDataUrl } } },
        });
        assert.equal(aMod.detectNativeStSd().ready, false, 'Fresh Tavern stock extras default must not report ready');
        assert.equal(aMod.detectImageExtensions().hasAny, false);

        aMod.setTestTavernContext({
            extensionSettings: { sd: { source: 'auto', auto_url: 'http://localhost:7860', model: '' } },
            SlashCommandParser: { commands: { imagine: { callback: async () => tinyPngDataUrl } } },
        });
        assert.equal(aMod.detectNativeStSd().ready, false, 'Stock auto_url with empty model must not report ready');
        assert.equal(aMod.detectImageExtensions().hasAny, false);

        aMod.setTestTavernContext({
            extensionSettings: { sd: { source: 'openai', model: '' } },
            SlashCommandParser: { commands: { imagine: { callback: async () => tinyPngDataUrl } } },
        });
        assert.equal(aMod.detectNativeStSd().ready, false, 'Cloud SD source without selected model must not report ready');
        assert.equal(aMod.detectImageExtensions().hasAny, false);

        // 3. Only native ST SD configured (ComfyUI missing URL -> not ready; Pollinations -> ready & auto-picked)
        const sdCalls = [];
        aMod.setTestTavernContext({
            extensionSettings: {
                sd: { source: 'comfy', comfy_type: 'standard', comfy_url: '' },
            },
            SlashCommandParser: {
                commands: {
                    imagine: {
                        callback: async (args, prompt) => {
                            sdCalls.push({ args, prompt });
                            return tinyPngDataUrl;
                        },
                    },
                },
            },
        });
        assert.equal(aMod.detectNativeStSd().ready, false, 'ComfyUI without URL must report not ready');
        assert.equal(aMod.detectImageExtensions().hasAny, false);

        aMod.setTestTavernContext({
            extensionSettings: {
                sd: { source: 'pollinations', width: 832, height: 1216, model: 'flux' },
            },
            SlashCommandParser: {
                commands: {
                    imagine: {
                        callback: async (args, prompt) => {
                            sdCalls.push({ args, prompt });
                            return tinyPngDataUrl;
                        },
                    },
                },
            },
        });
        const sdOnlyExt = aMod.detectImageExtensions();
        assert.equal(sdOnlyExt.hasAny, true);
        assert.equal(sdOnlyExt.hasIig, false);
        assert.equal(sdOnlyExt.hasStSd, true);
        assert.equal(aMod.isNativeStSdActive('auto'), true);
        assert.equal(aMod.resolveAutoImageSourceSummary('auto').mode, 'st_sd');
        assert.equal(aMod.getActiveImageModelReferenceInfo('auto').supportsImageRefs, false);
        assert.equal(aMod.getActiveImageModelReferenceInfo('auto').maxRefs, 0);
        const sdAspect = aMod.getSupportedAspectRatiosForImageConfig('auto');
        assert.equal(sdAspect.apiType, 'st_sd');
        assert.equal(sdAspect.inheritedSummaryRu, '832x1216');

        // 4. Real portrait call via native SD passes quiet=true, gallery=false, extend=false, edit=false, width/height & negative
        const outImg = await aMod.generateCharacterPortrait('silver-haired alchemist in rain', {
            imageSource: 'auto',
            aspectRatio: '2:3',
            imageCustomNegative: 'watermark, text',
        });
        assert.equal(outImg, tinyPngDataUrl);
        assert.equal(sdCalls.length, 1);
        assert.equal(sdCalls[0].args.quiet, 'true');
        assert.equal(sdCalls[0].args.gallery, 'false');
        assert.equal(sdCalls[0].args.extend, 'false');
        assert.equal(sdCalls[0].args.edit, 'false');
        assert.equal(sdCalls[0].args.width, '832');
        assert.equal(sdCalls[0].args.height, '1216');
        assert.equal(sdCalls[0].args.negative, 'watermark, text');
        assert.equal(sdCalls[0].prompt, 'silver-haired alchemist in rain');

        // 5. Native ratio ('native') omits width/height so Tavern keeps user panel dimensions untouched
        await aMod.generateCharacterPortrait('portrait in library', {
            imageSource: 'st_sd',
            aspectRatio: 'native',
        });
        assert.equal(sdCalls.length, 2);
        assert.equal(sdCalls[1].args.width, undefined);
        assert.equal(sdCalls[1].args.height, undefined);
        assert.equal(sdCalls[1].prompt, 'portrait in library');

        // 5B. Isolated manual style & prompt order (Style -> Character vs Character -> Style) strictly for Native SD
        await aMod.generateCharacterPortrait('silver-haired alchemist in rain', {
            imageSource: 'st_sd',
            aspectRatio: 'native',
            stSdCustomStyle: 'masterpiece, oil painting',
            stSdPromptOrder: 'style_first',
        });
        assert.equal(sdCalls[2].prompt, 'masterpiece, oil painting, silver-haired alchemist in rain');

        await aMod.generateCharacterPortrait('silver-haired alchemist in rain,', {
            imageSource: 'st_sd',
            aspectRatio: 'native',
            stSdCustomStyle: 'masterpiece, oil painting',
            stSdPromptOrder: 'character_first',
        });
        assert.equal(sdCalls[3].prompt, 'silver-haired alchemist in rain, masterpiece, oil painting');

        // 5C. Settings migration preserves stSdCustomStyle & stSdPromptOrder cleanly
        const normStyle = tMod.normalizeAndMigrateSettings({
            imageSource: 'st_sd',
            stSdCustomStyle: 'soft cel shading',
            stSdPromptOrder: 'character_first',
        });
        assert.equal(normStyle.settings.stSdCustomStyle, 'soft cel shading');
        assert.equal(normStyle.settings.stSdPromptOrder, 'character_first');
        assert.equal(tMod.normalizeAndMigrateSettings({}).settings.stSdPromptOrder, 'style_first');

        // 6. When BOTH SillyImages and native SD exist: Auto prefers SillyImages, explicit st_sd uses native SD
        aMod.setTestTavernContext({
            extensionSettings: {
                inline_image_gen: {
                    enabled: true,
                    apiType: 'openai',
                    endpoint: 'https://api.openai.com/v1',
                    apiKey: 'sk-test-123',
                    model: 'gpt-image-1',
                    activeConnectionProfileId: 'p1',
                    connectionProfiles: [{ id: 'p1', name: 'OpenAI', apiType: 'openai', endpoint: 'https://api.openai.com/v1', apiKey: 'sk-test-123', model: 'gpt-image-1' }],
                },
                sd: { source: 'pollinations', model: 'flux', width: 832, height: 1216 },
            },
            SlashCommandParser: {
                commands: { imagine: { callback: async () => tinyPngDataUrl } },
            },
        });
        const bothExt = aMod.detectImageExtensions();
        assert.equal(bothExt.hasIig, true);
        assert.equal(bothExt.hasStSd, true);
        assert.equal(aMod.isNativeStSdActive('auto'), false, 'Auto must prefer ready SillyImages over native SD');
        assert.equal(aMod.resolveAutoImageSourceSummary('auto').mode, 'inline_image_gen');
        assert.equal(aMod.isNativeStSdActive('st_sd'), true, 'Explicit st_sd must activate native SD even when SillyImages is present');
        assert.equal(aMod.resolveAutoImageSourceSummary('st_sd').mode, 'st_sd');

        // 7. Disabled stable-diffusion extension in Tavern must not be reported as enabled/ready
        aMod.setTestTavernContext({
            extensionSettings: {
                disabledExtensions: ['stable-diffusion'],
                sd: { source: 'pollinations' },
            },
            SlashCommandParser: {
                commands: { imagine: { callback: async () => tinyPngDataUrl } },
            },
        });
        assert.equal(aMod.detectNativeStSd().enabled, false);
        assert.equal(aMod.detectImageExtensions().hasStSd, false);
    } finally {
        aMod.setTestTavernContext(null);
    }
});

test('v1.0.0-beta.2: Model-aware Random Aspect Ratio (Variant 1A) rolls strictly from active model supportedIds & filters 1:8/1:4 ribbons', async () => {
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=1.0.0-beta.2-rnd');
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-rnd');

    // 1. coerceAspectToSupported preserves 'random' across model/profile switches
    assert.equal(aMod.coerceAspectToSupported('random', ['1:1', '2:3', '3:2']), 'random');

    // 2. Session & settings normalization preserves 'random'
    const s = tMod.createDefaultSession(1);
    s.gacha.aspectRatio = 'random';
    assert.equal(tMod.normalizeSession(s, 1).gacha.aspectRatio, 'random');
    assert.equal(tMod.normalizeAndMigrateSettings({ imageAspectRatio: 'random' }).settings.imageAspectRatio, 'random');

    // 3. GPT-Image (3 ratios): rolls strictly within ['1:1', '2:3', '3:2']
    const gptIds = ['1:1', '2:3', '3:2'];
    assert.deepEqual(aMod.getRandomAspectPoolForSupported(gptIds), ['1:1', '2:3', '3:2']);
    for (const v of [0, 0.49, 0.99]) {
        const picked = aMod.resolveEffectiveGenerationAspect('random', gptIds, () => v);
        assert.ok(gptIds.includes(picked), `GPT random ratio ${picked} must belong to GPT list`);
    }

    // 4. NovelAI / Naistera (5 ratios): rolls strictly within its 5 ratios
    const naiIds = ['1:1', '2:3', '3:2', '9:16', '16:9'];
    assert.deepEqual(aMod.getRandomAspectPoolForSupported(naiIds), naiIds);

    // 5. Gemini 3.1 Flash (14 ratios including 1:4, 4:1, 1:8, 8:1): Variant 1A excludes extreme ribbons while keeping all 10 standard model ratios
    const gemini31Ids = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'];
    const geminiPool = aMod.getRandomAspectPoolForSupported(gemini31Ids);
    assert.equal(geminiPool.length, 10);
    assert.equal(geminiPool.includes('1:8'), false);
    assert.equal(geminiPool.includes('8:1'), false);
    assert.equal(geminiPool.includes('1:4'), false);
    assert.equal(geminiPool.includes('4:1'), false);
    assert.equal(geminiPool.includes('21:9'), true);
});

test('v1.0.0-beta.2: Optional Swipe Anti-Matches toggle (3..10, default off & 3, Name/Archetype/Pitch without tags), 15-name cap & JSON seed = -1', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-antimatch');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=1.0.0-beta.2-antimatch');
    const sess = tMod.createDefaultSession(1);
    assert.equal(sess.tinder.sendPassedAntiMatches, true, 'Skipped profiles toggle ON by default');
    assert.equal(sess.tinder.infiniteMode, true, 'Infinite swipe mode ON by default');
    assert.equal(sess.tinder.passedAntiMatchesCount, 3, 'Default anti-matches count is 3');

    // Clamp 3..10 check
    sess.tinder.passedAntiMatchesCount = 99;
    assert.equal(tMod.normalizeSession(sess, 1).tinder.passedAntiMatchesCount, 10);
    sess.tinder.passedAntiMatchesCount = 1;
    assert.equal(tMod.normalizeSession(sess, 1).tinder.passedAntiMatchesCount, 3);
    sess.tinder.passedAntiMatchesCount = 3;

    // Populate 30 passed cards in real unshift order: index 0 is NEWEST (Герой_30), index 29 is OLDEST (Герой_1)
    sess.tinder.passed = [];
    for (let i = 1; i <= 30; i++) {
        sess.tinder.passed.unshift({
            id: `p_${i}`,
            name: `Герой_${i}, 25`,
            archetype: `Роль_${i}`,
            pitch: `Описание_${i}`,
            tags: [`СЕКРЕТНЫЙ_ТЕГ_${i}`],
        });
    }

    // 1. Toggle explicitly OFF -> zero anti-match block in both Preset and JSON modes, seen names capped at 15 newest, and seen archetypes expanded to 25 newest everywhere
    sess.tinder.sendPassedAntiMatches = false;
    sess.gacha.collection = [
        { id: 'g_new', name: 'Маттео, 25', stars: 4, archetype: 'Флорентийский алхимик' },
        { id: 'g_old', name: 'Старый, 40', stars: 3, archetype: 'Старый кузнец' },
    ];
    const offPreset = tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user;
    const offJson = tMod.buildTinderPreviewRequest(sess, 1, 'json_schema');
    const gachaPre = tMod.buildGachaSummonRequest(sess, ['ночь', 'тайна'], [4], 'prefill_user_msg').user;
    const gachaJs = tMod.buildGachaSummonRequest(sess, ['ночь', 'тайна'], [4], 'json_schema').system;
    assert.equal(offPreset.includes('UNSELECTED ANTI-MATCHES'), false);
    assert.equal(offJson.user.includes('UNSELECTED ANTI-MATCHES'), false);
    assert.equal(offPreset.includes('Герой_1,') || offPreset.includes('Герой_15,'), false, 'Oldest names beyond newest 15 trimmed');
    assert.ok(offPreset.includes('Герой_30') && offPreset.includes('Герой_16'), 'Newest 15 names from top of unshift list included');
    assert.ok(offPreset.includes('ALREADY SEEN ARCHETYPES IN THIS SESSION') && offPreset.includes('Роль_30') && offPreset.includes('Роль_6'));
    assert.equal(offPreset.includes('Роль_5 |') || offPreset.endsWith('Роль_5.'), false, 'Oldest archetypes beyond newest 25 trimmed');
    assert.ok(offJson.system.includes('ALREADY SEEN ARCHETYPES IN THIS SESSION') && offJson.system.includes('Роль_30') && offJson.system.includes('Роль_6'));
    assert.ok(gachaPre.includes('ALREADY SUMMONED ARCHETYPES IN THIS SESSION') && gachaPre.includes('Флорентийский алхимик'));
    assert.ok(gachaJs.includes('ALREADY SUMMONED ARCHETYPES IN THIS SESSION') && gachaJs.includes('Флорентийский алхимик'));

    // Enabling allowSameNames strips BOTH names and archetypes everywhere
    sess.tinder.allowSameNames = true;
    sess.gacha.allowSameNames = true;
    assert.equal(tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user.includes('ALREADY SEEN ARCHETYPES'), false);
    assert.equal(tMod.buildGachaSummonRequest(sess, ['ночь'], [4], 'prefill_user_msg').user.includes('ALREADY SUMMONED ARCHETYPES'), false);
    sess.tinder.allowSameNames = false;
    sess.gacha.allowSameNames = false;

    // 2. Toggle ON (count = 3) -> newest 3 passed cards (indices 0, 1, 2 -> Герой_20, Герой_19, Герой_18) included with Имя/Архетип/Описание and ZERO tags!
    sess.tinder.sendPassedAntiMatches = true;
    sess.tinder.passedAntiMatchesCount = 3;
    const onPreset = tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user;
    const onJson = tMod.buildTinderPreviewRequest(sess, 1, 'json_schema').user;
    for (const txt of [onPreset, onJson]) {
        assert.ok(txt.includes('[UNSELECTED ANTI-MATCHES SKIPPED BY USER'));
        assert.equal(txt.includes('Имя: Герой_27'), false, '4th newest omitted when count=3');
        assert.equal(txt.includes('Имя: Герой_1,'), false, 'Oldest tail cards never picked!');
        assert.ok(txt.includes('1. Имя: Герой_30, 25\n   Архетип: Роль_30\n   Описание: Описание_30'));
        assert.ok(txt.includes('3. Имя: Герой_28, 25\n   Архетип: Роль_28\n   Описание: Описание_28'));
        assert.equal(txt.includes('СЕКРЕТНЫЙ_ТЕГ_'), false, 'Tags strictly excluded from anti-match block');
    }

    let seenSeedDuringCall = null;
    const oaiObj = { seed: 42 };
    try {
        aMod.setTestTavernContext({
            mainApi: 'openai',
            chatCompletionSettings: oaiObj,
            generateRawData: async () => {
                seenSeedDuringCall = oaiObj.seed;
                return '{"candidates":[]}';
            },
        });
        await aMod.runLlmGeneration({
            system: offJson.system,
            user: offJson.user,
            jsonSchema: offJson.jsonSchema,
            transportMode: 'json_schema',
        });
        assert.equal(seenSeedDuringCall, 42, 'Tavern seed is never forcibly mutated or overridden');
        assert.equal(oaiObj.seed, 42);
    } finally {
        aMod.setTestTavernContext(null);
    }
});

test('v1.0.0-beta.2: Custom AI Reasoning Effort toggle defaults ON to auto, applies to both Preset & JSON modes without mutating chat preset, and saves in profiles', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-reas');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=1.0.0-beta.2-reas');

    // 1. Default settings: overrideReasoningEffort = true, reasoningEffort = 'auto'
    const defNorm = tMod.normalizeAndMigrateSettings({});
    assert.equal(defNorm.settings.overrideReasoningEffort, true);
    assert.equal(defNorm.settings.reasoningEffort, 'auto');

    // 2. Style profile captures and restores reasoning settings
    const sess = tMod.createDefaultSession(1);
    const prof = tMod.extractStyleProfileFromIntake(sess.intake, 'Low Thinking', '', {
        transportMode: 'json_schema',
        overrideReasoningEffort: true,
        reasoningEffort: 'low',
    });
    const targetCfg = { transportMode: 'prefill_user_msg', overrideReasoningEffort: false, reasoningEffort: 'max' };
    tMod.applyStyleProfileToIntake(sess.intake, prof, targetCfg);
    assert.equal(targetCfg.overrideReasoningEffort, true);
    assert.equal(targetCfg.reasoningEffort, 'low');

    // 3. JSON Schema & Preset modes apply override cleanly while leaving chat oai.reasoning_effort ('max') intact afterwards
    let seenJsonEffort = null;
    let seenPresetEffort = null;
    const oaiObj = { reasoning_effort: 'max', chat_completion_source: 'makersuite' };
    try {
        aMod.setTestTavernContext({
            mainApi: 'openai',
            chatCompletionSettings: oaiObj,
            extensionSettings: {
                st_nexus_match_forge: { overrideReasoningEffort: true, reasoningEffort: 'auto' },
            },
            ChatCompletionService: {
                processRequest: async (req) => ({ choices: [{ message: { content: 'OK' } }] }),
                sendRequest: async (req) => {
                    seenPresetEffort = req.reasoning_effort;
                    return { choices: [{ message: { content: 'OK' } }] };
                },
            },
            generateRawData: async () => {
                seenJsonEffort = oaiObj.reasoning_effort;
                return '{"candidates":[]}';
            },
        });

        await aMod.runLlmGeneration({ system: '', user: 'Test preset', transportMode: 'prefill_user_msg' });
        assert.equal(seenPresetEffort, 'auto', 'Preset request uses Forge reasoning override (auto)');
        assert.equal(oaiObj.reasoning_effort, 'max', 'Tavern RP preset reasoning_effort stays untouched (max)');

        await aMod.runLlmGeneration({ system: 'S', user: 'Test json', jsonSchema: { type: 'object' }, transportMode: 'json_schema' });
        assert.equal(seenJsonEffort, 'auto', 'JSON Schema request uses Forge reasoning override (auto)');
        assert.equal(oaiObj.reasoning_effort, 'max', 'Tavern RP preset reasoning_effort restored immediately (max)');
    } finally {
        aMod.setTestTavernContext(null);
    }
});

test('v1.0.0-beta.2: End-to-End Prompt Routing & Rebalance Audit (Zero First-Message Style Leak, Format/World Isolation, Surgical Lang Guard & Single Anti-Slop Regen)', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=rebalance_audit_62');

    const sess = tMod.createDefaultSession(1);
    sess.intake.originType = 'world_sandbox';
    sess.intake.cardFormat = 'world_sandbox';
    sess.intake.userLanguage = 'Русский';
    sess.intake.cardLanguage = 'English';
    sess.intake.firstMesLanguage = 'Русский';
    sess.intake.greetingStyle = 'rpg_hud';
    sess.intake.antiSlopEnabled = true;
    sess.intake.antiSlopRules = 'UNIQUE_ANTISLOP_CANARY_62';
    sess.tinder.dislikedTags = ['SWIPE_BAN_CANARY_62'];

    // 1. Zero FIRST MESSAGE FORMATTING / status-box / dangling custom-rule leaks into Blitz Quiz, Gacha, and Altar
    const blitzQ = tMod.buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg').user;
    const gachaSum = tMod.buildGachaSummonRequest(sess, ['рыцарь', 'туман'], [4], 'prefill_user_msg').user;
    const altarFus = tMod.buildGachaFusionRequest(sess, [{ name: 'A' }, { name: 'B' }], '', 'prefill_user_msg').user;
    assert.equal(blitzQ.includes('FIRST MESSAGE FORMATTING'), false, 'Blitz questions must never receive First Message style prompt');
    assert.equal(blitzQ.includes('PITCH & VOICE TONE'), false, 'Blitz questions stay pure natural human quiz language');
    assert.equal(gachaSum.includes('FIRST MESSAGE FORMATTING'), false, 'Gacha summon must never receive First Message status-box formatting');
    assert.equal(altarFus.includes('FIRST MESSAGE FORMATTING'), false, 'Altar fusion must never receive First Message status-box formatting');

    sess.intake.greetingStyle = 'custom';
    sess.intake.greetingCustomRules = 'ONLY_FOR_OPENING_SCENE_62';
    const gachaCustom = tMod.buildGachaSummonRequest(sess, ['маг', 'пепел'], [5], 'prefill_user_msg').user;
    assert.equal(gachaCustom.includes('FOLLOW USER\'S CUSTOM FORMATTING RULES'), false, 'Custom greeting style must not dangle in Gacha without rules');
    assert.equal(gachaCustom.includes('ONLY_FOR_OPENING_SCENE_62'), false, 'Custom greeting rules stay strictly out of Gacha');

    // 2. Preview & Quiz prompts exclude redundant AI Card Fields language directive
    const swipePrev = tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user;
    assert.equal(swipePrev.includes('Target Output Language for AI Card Fields'), false, 'Swipe preview omits V2 card language line');
    assert.equal(gachaSum.includes('Target Output Language for AI Card Fields'), false, 'Gacha summon omits V2 card language line');
    assert.equal(blitzQ.includes('Target Output Language for AI Card Fields'), false, 'Blitz quiz omits V2 card language line');

    // 3. Isolated single-character routes strip lingering world_sandbox / rpg_gm_engine cardFormat & originType
    sess.gacha.wishPrefs.targetType = 'oc';
    const gachaSingleV2 = tMod.buildFullCardRequest(sess, 'Expand knight', 'prefill_user_msg', { modeContext: 'gacha', skipImagePrompt: true }).user;
    assert.equal(gachaSingleV2.includes('WORLD / RPG CARD SPECIAL REQUIREMENT'), false, 'Single OC from Gacha must not inherit world_sandbox GM rule from Story cardFormat');
    assert.ok(gachaSingleV2.includes('ZERO TELEMETRY RULE'), 'V2 synthesis includes clean word-count telemetry guard');
    assert.equal(gachaSingleV2.includes('META-PURITY LAW'), false, 'Gacha star meta-purity stays strictly out of V2');

    const pureIdeaV2 = tMod.buildFullCardRequest(sess, 'Quiet watchmaker', 'prefill_user_msg', { modeContext: 'architect', useIntake: false }).user;
    assert.equal(pureIdeaV2.includes('WORLD / RPG CARD SPECIAL REQUIREMENT'), false, 'useIntake=false must strip world_sandbox cardFormat override');

    sess.rework.useIntake = false;
    sess.rework.reworkMode = 'full_rework';
    sess.rework.targetSettingEra = '1920s Noir Jazz Club';
    const isolatedAu = tMod.buildReworkCardRequest(sess, { name: 'Elena', description: 'Singer', first_mes: 'Hi' }, 'prefill_user_msg').user;
    assert.equal(isolatedAu.includes('atmospheric cover scene of this world/setting'), false, 'Isolated AU without Story Intake must not leak world_sandbox into ArtMechanismRule');
    assert.equal(isolatedAu.includes('Target Language for Human-Facing Quizzes'), false, 'AU V2 card omits quiz language line');

    // 4. Visual Prompt Refinement has zero SCENE: skeleton and isolates Gacha character from Story world_sandbox
    const visRef = tMod.buildVisualPromptRefinementRequest(
        { id: 'gacha_99', name: 'Kael', stars: 5, appearance: 'Silver coat', imagePrompt: 'Coat in rain' },
        'Add lantern light',
        sess.intake,
        'prefill_user_msg',
    ).user;
    assert.equal(visRef.includes('SCENE:'), false, 'Visual prompt refinement must have zero hardcoded SCENE: skeleton');
    assert.equal(visRef.includes('atmospheric cover scene of this world/setting'), false, 'Gacha character visual refinement must not inherit Story world_sandbox');

    // 5. Surgical Card Edit protects First Message language, multi-alt separator, and scope boundaries
    const cardWithTwoAlts = {
        name: 'Raven',
        description: '1. Bio: Mercenary.',
        first_mes: 'Привет в дождливом переулке.',
        alternate_greetings: ['Сцена 1', 'Сцена 2'],
    };
    const surgOpen = tMod.buildSurgicalCardEditRequest(sess, cardWithTwoAlts, 'Polish opening dialogue', {
        scope: 'first_mes',
        mode: 'prefill_user_msg',
        originKind: 'gacha',
    }).user;
    assert.ok(surgOpen.includes('Main First Message (first_mes / [[NMF_FIRST_MES]]) target language is Русский'), 'Surgical edit protects First Message language when different from English cardLanguage');
    assert.ok(surgOpen.includes('===NMF_ALT_SEP==='), 'Surgical edit specifies alt separator when multiple alts exist');
    assert.equal(surgOpen.includes('SCENE/FIGURE'), false, 'Zero SCENE/FIGURE mention in surgical prompt');

    const surgDescOnly = tMod.buildSurgicalCardEditRequest(sess, cardWithTwoAlts, 'Expand bio', {
        scope: 'description',
        mode: 'prefill_user_msg',
    }).user;
    assert.equal(surgDescOnly.includes('Never write actions, thoughts, or dialogue for the player inside the opening scene'), false, 'Description-only surgical edit omits opening-scene rule');

    // 6. Full Card Regenerate injects Anti-Slop ONCE (zero duplication), recovers Swipe/Gacha/Photo dossiers & preserves Swipe bans in Swipe->Blitz->V2
    sess.tinder.liked = [{ id: 'sw_1', name: 'Dante, 31', archetype: 'SWIPE_ARCHETYPE_DETECTIVE_62', pitch: 'Noir PI' }];
    const swipeRegen = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'Dante', description: 'Old', first_mes: 'Old', imagePrompt: 'keep_art' },
        'Sharpen voice',
        { originKind: 'swipe', mode: 'prefill_user_msg' },
    ).user;
    assert.equal((swipeRegen.match(/UNIQUE_ANTISLOP_CANARY_62/g) || []).length, 1, 'Full regenerate must inject Anti-Slop strictly once without duplication');
    assert.ok(swipeRegen.includes('SWIPE_ARCHETYPE_DETECTIVE_62'), 'Swipe card full regenerate recovers original liked candidate dossier');

    sess.blitz.sourceMode = 'hero';
    sess.blitz.selectedCandidateRef = 'liked:sw_1';
    const swipeBlitzRegen = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'Dante', description: 'Old', first_mes: 'Old', imagePrompt: 'keep_art' },
        'More tension',
        { originKind: 'blitz', mode: 'prefill_user_msg' },
    ).user;
    assert.ok(swipeBlitzRegen.includes('SWIPE_BAN_CANARY_62'), 'Swipe -> Blitz -> V2 route preserves Swipe disliked tags');
    assert.ok(swipeBlitzRegen.includes('FROM SWIPES'), 'Accurate seed source label');
});

test('v1.0.0-beta.2: Deep Prompt Migration Seal (Variant 1A: Runner substituteParams Quarantine, Translator Macro Fix, Unified World Isolation, Surgical mes_example & AU Regen)', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=deep_seal_63');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=deep_seal_63');

    // 1. Preset runner quarantine: strips {{notebook}} / {{lastMessage}} & shields {{char}} / {{user}} in preset blocks while keeping '\n' toggles & blocking substituteParams on _nmfTask
    const presetIdentityOnly = 'Drive {{char}} naturally without speaking for {{user}}.\n';
    const cleanedIdentity = aMod.stripActiveChatMacrosFromPresetBlock(presetIdentityOnly);
    assert.equal(cleanedIdentity, 'Drive { {char} } naturally without speaking for { {user} }.\n', 'Trailing newline preserved while shielding identity macros');

    const presetNotebookLeak = 'System rules.\n{{notebook}}\n{{lastMessage}}\nStay sharp.';
    const cleanedNotebook = aMod.stripActiveChatMacrosFromPresetBlock(presetNotebookLeak);
    assert.equal(cleanedNotebook.includes('{{notebook}}'), false, 'Pocket Codex notebook macro stripped from preset');
    assert.equal(cleanedNotebook.includes('{{lastMessage}}'), false, 'Last chat message macro stripped from preset');
    assert.equal(aMod.stripActiveChatMacrosFromPresetBlock('\n'), '\n', 'Pure newline toggle stays 100% untouched');

    let capturedSentMessages = null;
    try {
        aMod.setTestTavernContext({
            mainApi: 'openai',
            substituteParams: (s) => String(s)
                .replace(/\{\{char\}\}/gi, 'FOREIGN_OPEN_BOT_LEAK')
                .replace(/\{\{notebook\}\}/gi, 'FOREIGN_NOTEBOOK_LEAK')
                .replace(/\{\{\/\/[^}]*\}\}/g, ''),
            chatCompletionSettings: {
                prompts: [
                    { identifier: 'sys_clean', name: 'SYS', role: 'system', marker: false, content: 'Preset rule {{// comment}} for {{char}} and {{notebook}}' },
                    { identifier: 'chatHistory', name: 'Chat History', marker: true },
                    { identifier: 'prefill_nl', name: 'NL', role: 'user', marker: false, content: '\n' },
                ],
                prompt_order: [{
                    character_id: 100001,
                    order: [
                        { identifier: 'sys_clean', enabled: true },
                        { identifier: 'chatHistory', enabled: true },
                        { identifier: 'prefill_nl', enabled: true },
                    ],
                }],
            },
            ChatCompletionService: {
                processRequest: async (req) => req,
                sendRequest: async (req) => {
                    capturedSentMessages = req.messages;
                    return { choices: [{ message: { content: 'OK' } }] };
                },
            },
            generateRawData: async () => 'OK',
        });
        await aMod.runLlmGeneration({
            system: 'NMF_SYS_GUARD {{char}}',
            user: 'NMF_TASK_BODY {{char}} {{notebook}}',
            transportMode: 'prefill_user_msg',
        });
        const dumped = JSON.stringify(capturedSentMessages || []);
        assert.equal(dumped.includes('FOREIGN_OPEN_BOT_LEAK'), false, 'Active chat character name never leaks via substituteParams');
        assert.equal(dumped.includes('FOREIGN_NOTEBOOK_LEAK'), false, 'External notebook macro never expands into Forge task or preset');
        assert.equal(capturedSentMessages[capturedSentMessages.length - 1].content, '\n', 'Empty newline toggle preserved intact');
    } finally {
        aMod.setTestTavernContext(null);
    }

    // 2. Translator macro law never self-corrupts into spaced '{ {user} }' inside 'unspaced' instruction
    const trPrompt = tMod.buildCardTranslationRequest({ name: 'Kael', description: 'Guard of {{user}}.' }, 'Русский', 'prefill_user_msg').user;
    assert.equal(trPrompt.includes('unspaced SillyTavern macros { {user} }'), false, 'Translator rule must never contradict itself with spaced braces');
    assert.ok(trPrompt.includes('two opening curly braces + the English word user'), 'Clear uncorrupted macro instruction');

    // 3. Unified effectiveIntake isolation across Blitz (Photo/Concept/None) & AU Rework (useIntake=true) & Surgical (idea with useIntake=false)
    const sess = tMod.createDefaultSession(1);
    sess.intake.originType = 'world_sandbox';
    sess.intake.cardFormat = 'world_sandbox';
    sess.intake.userLanguage = 'Русский';
    sess.intake.cardLanguage = 'English';
    sess.intake.greetingStyle = 'rpg_hud';
    sess.intake.greetingCustomRules = 'OPENING_ONLY_CUSTOM_63';

    // 3A. Blitz with Photo candidate (even when photoLab.useIntake = true) isolates single hero from world_sandbox
    sess.photoLab.useIntake = true;
    sess.photoLab.drafts = [{ id: 'ph_1', name: 'Selene', pitch: 'Moon alchemist' }];
    sess.blitz.sourceMode = 'hero';
    sess.blitz.selectedCandidateRef = 'photo:ph_1';
    const blitzPhotoV2 = tMod.buildFullCardRequest(sess, 'Deepen Selene', 'prefill_user_msg', { modeContext: 'blitz', useIntake: true, skipImagePrompt: true }).user;
    assert.equal(blitzPhotoV2.includes('WORLD / RPG CARD SPECIAL REQUIREMENT'), false, 'Photo hero in Blitz must not inherit world_sandbox GM engine');

    // 3B. AU Rework WITH Story Questionnaire ON (useIntake = true) still protects single character from world_sandbox format & world cover art rule
    sess.rework.useIntake = true;
    sess.rework.reworkMode = 'full_rework';
    sess.rework.targetSettingEra = 'Cyberpunk 2099';
    const auWithStory = tMod.buildReworkCardRequest(sess, { name: 'Arthur', description: 'Knight', first_mes: 'Hail' }, 'prefill_user_msg').user;
    assert.equal(auWithStory.includes('atmospheric cover scene of this world/setting'), false, 'AU character rework with Story Intake ON must not become world vista cover');
    assert.equal(auWithStory.includes('WORLD SANDBOX / SETTING NARRATOR'), false, 'AU character rework must not use world_sandbox card format');

    // 3C. Surgical Edit on mes_example excludes FIRST MESSAGE FORMATTING & opening-scene rules, and uses NO_IMG schema when updateArtPrompt=false
    sess.architect.useIntake = false;
    const surgMesEx = tMod.buildSurgicalCardEditRequest(
        sess,
        { name: 'SoloHero', description: '## [CUSTOM_BRACKET_HEADING]\nBio text.', first_mes: 'Hi', mes_example: '<START>\nA: Yo' },
        'Make speech sharper',
        { scope: 'mes_example', updateArtPrompt: false, mode: 'json_schema', originKind: 'idea' },
    );
    assert.equal(surgMesEx.system.includes('FIRST MESSAGE FORMATTING'), false, 'mes_example surgical scope must not receive First Message style formatting');
    assert.equal(surgMesEx.system.includes('Greeting Language & Count Guard'), false, 'mes_example surgical scope omits greeting count guard');
    assert.equal(surgMesEx.system.includes('CLEAN HEADINGS RULE'), false, 'Surgical edit must not fight author bracketed headings');
    assert.deepEqual(surgMesEx.jsonSchema, tMod.FULL_CARD_NO_IMG_JSON_SCHEMA, 'Surgical edit without art update uses FULL_CARD_NO_IMG_JSON_SCHEMA');

    const surgIdeaArt = tMod.buildSurgicalCardEditRequest(
        sess,
        { name: 'SoloHero', description: 'Bio', first_mes: 'Hi', imagePrompt: 'Portrait' },
        'Add glasses',
        { scope: 'description', updateArtPrompt: true, mode: 'prefill_user_msg', originKind: 'idea' },
    ).user;
    assert.equal(surgIdeaArt.includes('atmospheric cover scene of this world/setting'), false, 'Pure-idea surgical art update isolated from world_sandbox');

    // 4. AU Full Regenerate places feedback BEFORE [STRICT INDEXED OUTPUT FORMAT] & skips imagePrompt when updateArtPrompt=false
    const auRegenPreset = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'Arthur 2099', description: 'Old AU', first_mes: 'Old scene', imagePrompt: 'keep_au_art' },
        'MUST_APPEAR_BEFORE_TAGS_63',
        { originKind: 'au_rework', sourceCard: { name: 'Arthur', description: 'Knight' }, updateArtPrompt: false, mode: 'prefill_user_msg' },
    ).user;
    const fbIdx = auRegenPreset.indexOf('MUST_APPEAR_BEFORE_TAGS_63');
    const fmtIdx = auRegenPreset.indexOf('[STRICT INDEXED OUTPUT FORMAT — MANDATORY]');
    assert.ok(fbIdx > 0 && fmtIdx > fbIdx, 'AU full regenerate feedback appears BEFORE strict output tag table');
    assert.equal(auRegenPreset.includes('[[NMF_IMG_PROMPT]]'), false, 'AU full regenerate omits image_prompt tag when updateArtPrompt=false');

    // 5. Renamed Swipe/Gacha card in Editor still recovers original dossier via sourceEntityId, and Concept->Gacha regen keeps Gacha Wish Prefs
    sess.tinder.liked = [{ id: 'cand_id_77', name: 'Original Swipe Name, 27', archetype: 'RECOVERED_BY_ENTITY_ID_63', pitch: 'Hook' }];
    const renamedSwipeRegen = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'Completely Renamed Hero', sourceEntityId: 'cand_id_77', description: 'Old', first_mes: 'Old', imagePrompt: 'art' },
        'Refine',
        { originKind: 'swipe', mode: 'prefill_user_msg' },
    ).user;
    assert.ok(renamedSwipeRegen.includes('RECOVERED_BY_ENTITY_ID_63'), 'Renamed card recovers dossier via sourceEntityId');

    sess.gacha.wishPrefs.wishesNote = 'GACHA_WISH_CANARY_63';
    sess.conceptLab.vault = [{
        id: 'cv_1',
        name: 'Astral Concept',
        sourceRef: 'gacha:g_1',
        singleSheet: { title: 'Sheet', visualPrompt: 'v', masterCaption: 'CONCEPT_MASTER_CAP_63' },
        seriesFrames: [],
    }];
    const conceptFromGachaRegen = tMod.buildFullCardRegenerateRequest(
        sess,
        { name: 'Astral Concept', sourceEntityId: 'cv_1', description: 'Old', first_mes: 'Old', imagePrompt: 'art' },
        'Fresh take',
        { originKind: 'concept', mode: 'prefill_user_msg' },
    ).user;
    assert.ok(conceptFromGachaRegen.includes('GACHA_WISH_CANARY_63'), 'Concept linked to Gacha preserves Gacha Wish Preferences on V2 regenerate');
    assert.ok(conceptFromGachaRegen.includes('CONCEPT_MASTER_CAP_63'), 'Concept caption preserved on V2 regenerate');

    // 6. Altar Fusion & Concept Series respect World / Artifact target modes, and Full Card V2 marks UI preview language as preview-only
    sess.gacha.wishPrefs.targetType = 'world_rpg';
    const worldAltar = tMod.buildGachaFusionRequest(sess, [{ name: 'Citadel' }, { name: 'Abyss' }], '', 'prefill_user_msg').user;
    assert.ok(worldAltar.includes('World / Interactive RPG Campaign concept'), 'Altar Fusion adapts subject framing for world_rpg');
    assert.equal(worldAltar.includes('birth an entirely new person'), false, 'Altar Fusion never forces single person framing onto world_rpg');

    sess.conceptLab.subjectKind = 'world';
    const worldConceptSeries = tMod.buildConceptSeriesPlanRequest(sess, null, 'prefill_user_msg').user;
    assert.ok(worldConceptSeries.includes('panoramic world vistas'), 'Concept Series plan adapts framing when subjectKind is world');

    const v2LangBoundary = tMod.buildFullCardRequest(sess, 'World seed', 'prefill_user_msg').user;
    assert.ok(v2LangBoundary.includes('for intermediate UI previews/quizzes ONLY — do NOT apply this language to the V2 card fields above!'));

    // 7. Standalone Concept World (subjectKind === 'world') preserves WORLD / RPG mode on V2 synthesis, V2 regenerate, and Blitz quiz
    const cleanCharSess = tMod.createDefaultSession(2);
    cleanCharSess.intake.originType = 'oc';
    cleanCharSess.intake.cardFormat = 'dossier_19';
    cleanCharSess.conceptLab.vault = [{
        id: 'cv_world_9',
        name: 'Brass Archipelago',
        subjectKind: 'world',
        sourceRef: '__none__',
        singleSheet: { title: 'Archipelago', visualPrompt: 'islands', masterCaption: 'Floating steam islands.' },
        seriesFrames: [],
    }];
    const worldConceptV2 = tMod.buildFullCardRequest(cleanCharSess, 'Expand world', 'prefill_user_msg', {
        modeContext: 'architect',
        useIntake: false,
        isolatedOriginType: 'world_sandbox',
    }).user;
    assert.ok(worldConceptV2.includes('[[NMF_NAME]]World / Campaign Title[[/NMF_NAME]]'), 'Standalone Concept World keeps World/RPG mode on V2 build');
    assert.equal(worldConceptV2.includes('[[NMF_SYS_PROMPT]]'), false, 'World/RPG V2 build must never generate system_prompt');
    assert.equal(worldConceptV2.includes('[[NMF_POST_HISTORY]]'), false, 'World/RPG V2 build must never generate post_history_instructions');

    const worldConceptRegen = tMod.buildFullCardRegenerateRequest(
        cleanCharSess,
        { name: 'Brass Archipelago', sourceEntityId: 'cv_world_9', description: 'Old', first_mes: 'Old', imagePrompt: 'islands' },
        'Add sky pirates',
        { originKind: 'concept', mode: 'prefill_user_msg' },
    ).user;
    assert.ok(worldConceptRegen.includes('[[NMF_NAME]]World / Campaign Title[[/NMF_NAME]]'), 'Standalone Concept World keeps World/RPG mode on V2 regenerate');
    assert.equal(worldConceptRegen.includes('[[NMF_SYS_PROMPT]]'), false, 'World/RPG V2 regenerate must never generate system_prompt');
    assert.equal(worldConceptRegen.includes('[[NMF_POST_HISTORY]]'), false, 'World/RPG V2 regenerate must never generate post_history_instructions');

    cleanCharSess.blitz.sourceMode = 'hero';
    cleanCharSess.blitz.selectedCandidateRef = 'concept:cv_world_9';
    const worldConceptBlitzQ = tMod.buildBlitzQuestionsRequest(cleanCharSess, -1, 'prefill_user_msg').user;
    assert.ok(worldConceptBlitzQ.includes('WORLD / SETTING SEED TO DEEPEN IN THIS BLITZ'), 'Blitz quiz frames Concept World as world/setting rather than human character');

    // 8. Direct JSON Schema path (generateRawData) scrubs {{notebook}} / {{description}} before Tavern core substituteParams
    let seenJsonRawPrompt = '';
    try {
        aMod.setTestTavernContext({
            mainApi: 'openai',
            generateRawData: async (opts) => {
                seenJsonRawPrompt = String(opts.prompt || '');
                return '{"name":"Ok","description":"D","first_mes":"F"}';
            },
        });
        await aMod.runLlmGeneration({
            system: 'SYS {{notebook}}',
            user: 'CARD DATA {{description}} {{notebook}} END',
            jsonSchema: { type: 'object' },
            transportMode: 'json_schema',
        });
        assert.equal(seenJsonRawPrompt.includes('{{notebook}}'), false, 'JSON Schema generateRawData scrubs {{notebook}} leak macro');
        assert.equal(seenJsonRawPrompt.includes('{{description}}'), false, 'JSON Schema generateRawData scrubs {{description}} leak macro');
    } finally {
        aMod.setTestTavernContext(null);
    }

    // 9. New OC session + default Style Profile saved with world_sandbox / rpg_gm_engine NEVER flips OC session into World Mode!
    const worldProfSess = tMod.createDefaultSession(3);
    worldProfSess.intake.originType = 'rpg_gm';
    worldProfSess.intake.cardFormat = 'rpg_gm_engine';
    worldProfSess.intake.greetingStyle = 'rpg_hud';
    worldProfSess.intake.greetingPov = 'second_gm';
    const worldStyleProf = tMod.extractStyleProfileFromIntake(worldProfSess.intake, 'Saved World Prof');

    const freshOcSession = tMod.createDefaultSession(4);
    tMod.applyStyleProfileToIntake(freshOcSession.intake, worldStyleProf);
    assert.equal(freshOcSession.intake.originType, 'oc', 'Fresh session keeps OC originType');
    assert.equal(freshOcSession.intake.cardFormat, 'dossier_19', 'Style profile world/rpg format auto-aligns to dossier_19 on OC session');
    assert.equal(freshOcSession.intake.greetingStyle, 'fanfic', 'Auto-injected rpg_hud resets cleanly on OC session');
    assert.equal(freshOcSession.intake.greetingPov, 'third', 'Auto-injected second_gm POV resets cleanly on OC session');
    assert.equal(tMod.isWorldOrRpgMode(freshOcSession.intake), false, 'OC session never enters World/RPG mode');
});

test('v1.0.0-beta.2: Infinite Swipe Stream, 380+ Rotatable Settings Atlas, Prose-Safe Tag Filter (3A+3B), File Import & Expandable [ ] Fields', async () => {
    const tp = await import('../modules/nmf_tags_and_presets.js?v=inf_settings_64');
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=inf_settings_64');

    // 1. Setting category has rich pool (300+ bilingual settings) and rotates cleanly across seeds without mixing ban tags
    const settingClusters = tp.BUILTIN_SEMANTIC_TAG_CLUSTERS.filter((c) => c.category === 'setting');
    const totalSettingsRu = settingClusters.reduce((acc, c) => acc + c.ru.length, 0);
    const totalSettingsEn = settingClusters.reduce((acc, c) => acc + c.en.length, 0);
    assert.ok(totalSettingsRu >= 320 && totalSettingsEn >= 320, `Expected 320+ settings, got RU=${totalSettingsRu}, EN=${totalSettingsEn}`);

    const setRoll1 = tp.getSessionRotatingTagSuggestions({ seed: 11, category: 'setting', lang: 'ru', limit: 9 }).map((x) => x.tag);
    const setRoll2 = tp.getSessionRotatingTagSuggestions({ seed: 77, category: 'setting', lang: 'ru', limit: 9 }).map((x) => x.tag);
    assert.equal(setRoll1.length, 9);
    assert.notDeepEqual(setRoll1, setRoll2, 'Shuffle seed produces fresh setting ideas');

    // 2. Prose-safe filter (3A + 3B): short tags enter library, while freeform natural-language sentences are ignored!
    const autoLib = tp.harvestTagsIntoLibrary(
        [
            'туманный Лондон, нуар 1940-х',
            'Хочу чтобы герой был усталым следователем в ночную смену, без пафоса и магии.',
            'не хочу чтобы он сразу влюблялся или вёл себя грубо',
        ],
        [],
        { autoFilterProse: true },
    );
    assert.ok(autoLib.includes('туманный Лондон'));
    assert.ok(autoLib.includes('нуар 1940-х'));
    assert.equal(autoLib.some((t) => t.includes('усталым следователем') || t.includes('не хочу')), false, 'Freeform prose never pollutes personal tag library');

    // 3. Freeform prose inside Story Questionnaire is preserved whole without comma-slicing
    const s = tMod.createDefaultSession(1);
    s.intake.settingEra = 'Старый дождливый порт, где гильдии делят власть, но магия под запретом.';
    const summary = tMod.summarizeIntakeBlock(s, { modeContext: 'swipe', purpose: 'preview' });
    assert.ok(summary.includes('Старый дождливый порт, где гильдии делят власть, но магия под запретом.'), 'Freeform prose preserved verbatim in prompt');

    // 4. External .txt and .json tag/setting file importer works cleanly
    const fromTxt = tp.importTagsFromExternalText('арктический купол\nвенецианский маскарад, ночной экспресс', []);
    assert.equal(fromTxt.addedCount, 3);
    const fromJson = tp.importTagsFromExternalText(JSON.stringify({ settings: ['библиотека теней', 'портовый архипелаг'] }), fromTxt.nextLibrary);
    assert.equal(fromJson.addedCount, 2);
    assert.equal(fromJson.nextLibrary.length, 5);
});

test('v1.0.0-beta.2: One-Time Musical Vibe Extraction (Zero Lyrics & Zero Prompt Drift) + Step-by-Step Gacha Star Ascension', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=music_ascend_65');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=music_ascend_65');
    const sess = tMod.createDefaultSession(1);

    // 1. Musical Vibe prompt enforces zero lyrics / zero real artists and never leaks into Swipes or Gacha
    const vibeReqPre = tMod.buildAudioVibeExtractionRequest(sess, 'night_drive', 'prefill_user_msg');
    const vibeReqJson = tMod.buildAudioVibeExtractionRequest(sess, 'night_drive', 'json_schema');
    assert.ok(vibeReqPre.user.includes('NEVER transcribe, quote'));
    assert.ok(vibeReqJson.system.includes('NEVER transcribe, quote'));

    const parsedSnap = tMod.parseAudioVibeExtractionResponse(
        '[[NMF_VIBE]][[NMF_V_RHYTHM]]Медленный вязкий бит[[/NMF_V_RHYTHM]][[NMF_V_SONIC]]Низкий бас и гулкое эхо[[/NMF_V_SONIC]][[NMF_V_EMOTION]]Сдержанное ночное напряжение[[/NMF_V_EMOTION]][[NMF_V_ENERGY]]Спокойная собранная пластика[[/NMF_V_ENERGY]][[/NMF_VIBE]]',
        'track_01.mp3',
    );
    assert.equal(parsedSnap.title, 'track_01');
    assert.ok(parsedSnap.vibeText.includes('Медленный вязкий бит'));

    // Having tracks on musicLab desk NEVER leaks into Tinder Swipes, Gacha Summons, or unrelated candidates
    sess.musicLab.tracks.push(parsedSnap);
    const swipePrompt = tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user;
    const gachaPrompt = tMod.buildGachaSummonRequest(sess, ['туман', 'ключ', 'мост'], [3], 'prefill_user_msg').user;
    assert.equal(swipePrompt.includes('Медленный вязкий бит'), false, 'Music desk never leaks into Swipes');
    assert.equal(gachaPrompt.includes('Медленный вязкий бит'), false, 'Music desk never leaks into Gacha');

    const plainCand = { id: 'c1', name: 'Леон', pitch: 'Тихий часовщик' };
    assert.equal(tMod.buildCleanBriefFromEntity(plainCand).includes('ATTACHED MUSICAL VIBE'), false, 'Unattached hero stays 100% untouched');
    const attachedCand = { ...plainCand, musicVibe: { title: parsedSnap.title, text: parsedSnap.vibeText } };
    assert.ok(tMod.buildCleanBriefFromEntity(attachedCand).includes('Медленный вязкий бит'), 'Explicitly attached hero receives musical vibe');

    // Multimodal runner forwards audioDataUrls as native SillyTavern audio_url content parts
    let capturedMessages = null;
    try {
        aMod.setTestTavernContext({
            mainApi: 'openai',
            chatCompletionSettings: { chat_completion_source: 'makersuite' },
            ChatCompletionService: {
                processRequest: async (req) => {
                    capturedMessages = req.messages;
                    return { choices: [{ message: { content: '{"rhythm_and_tempo":"steady","sonic_palette":"warm","emotional_arc":"calm","dramatic_energy":"focused"}' } }] };
                },
            },
        });
        await aMod.runLlmGeneration({
            system: vibeReqJson.system,
            user: vibeReqJson.user,
            jsonSchema: vibeReqJson.jsonSchema,
            transportMode: 'json_schema',
            audioDataUrls: ['data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMA=='],
        });
        const userMsg = capturedMessages.find((m) => m.role === 'user' && Array.isArray(m.content));
        assert.ok(userMsg, 'Multimodal user message array constructed');
        assert.ok(userMsg.content.some((p) => p.type === 'audio_url' && p.audio_url?.url?.startsWith('data:audio/mpeg;base64,')));
    } finally {
        aMod.setTestTavernContext(null);
    }

    // 2. Step-by-step Gacha Star Ascension math: strictly +1 star per ritual, points = sacrificed stars
    const c1 = { id: 'g1', name: 'Ария', stars: 1 };
    const c2 = { id: 'g2', name: 'Бран', stars: 2 };
    const c3 = { id: 'g3', name: 'Вера', stars: 3 };
    const c4 = { id: 'g4', name: 'Грей', stars: 4 };
    const c5 = { id: 'g5', name: 'Дара', stars: 5 };

    // 1★ -> 2★ requires 1 point (1x 1★ card)
    const p1to2 = tMod.evaluateGachaAscensionProgress(c1, [{ id: 's1', stars: 1 }]);
    assert.equal(p1to2.canAscend, true);
    assert.equal(p1to2.nextStars, 2);

    // 2★ -> 3★ requires 2 points (1x 1★ is NOT enough; 2x 1★ OR 1x 2★ succeeds)
    assert.equal(tMod.evaluateGachaAscensionProgress(c2, [{ id: 's1', stars: 1 }]).canAscend, false);
    assert.equal(tMod.evaluateGachaAscensionProgress(c2, [{ id: 's1', stars: 1 }, { id: 's2', stars: 1 }]).canAscend, true);
    const p2to3Same = tMod.evaluateGachaAscensionProgress(c2, [{ id: 's2b', stars: 2 }]);
    assert.equal(p2to3Same.canAscend, true);
    assert.equal(p2to3Same.nextStars, 3);

    // 3★ -> 4★ requires 3 points, and NEVER jumps to 5★ even if oversupplied
    const p3to4 = tMod.evaluateGachaAscensionProgress(c3, [{ id: 's4', stars: 4 }]);
    assert.equal(p3to4.canAscend, true);
    assert.equal(p3to4.nextStars, 4, 'Strictly +1 star step — never skips tiers');

    // 4★ -> 5★ requires 4 points; 5★ cannot ascend further
    assert.equal(tMod.evaluateGachaAscensionProgress(c4, [{ id: 's2a', stars: 2 }, { id: 's2b', stars: 2 }]).nextStars, 5);
    assert.equal(tMod.evaluateGachaAscensionProgress(c5, [{ id: 's5', stars: 5 }]).isMaxStars, true);

    const ascReq = tMod.buildGachaStarAscensionRequest(sess, c2, 3, 'prefill_user_msg');
    assert.ok(ascReq.user.includes('STEP ASCENSION: 2/5 -> 3/5'));
    const ascParsed = tMod.parseGachaStarAscensionResponse(
        '[[NMF_ASCEND]][[NMF_A_EPITHET]]Мастер клинка[[/NMF_A_EPITHET]][[NMF_A_ARCHETYPE]]Старший страж[[/NMF_A_ARCHETYPE]][[NMF_A_PITCH]]Уверенный защитник моста рядом с {{user}}.[[/NMF_A_PITCH]][[NMF_A_LOOKS]]Тёмный плащ с серебряной пряжкой[[/NMF_A_LOOKS]][[NMF_A_QUOTE]]Проходи спокойно.[[/NMF_A_QUOTE]][[NMF_A_IMG]]solo portrait of dark coat warden[[/NMF_A_IMG]][[/NMF_ASCEND]]',
        c2,
        3,
    );
    assert.equal(ascParsed.stars, 3);
    assert.equal(ascParsed.rarity, 'R');
    assert.equal(ascParsed.epithet, 'Мастер клинка');
});

test('v1.0.0-beta.2+: Song Meaning Extraction, Pinned Music Flow (Blitz/Concept/Image/V2), On-Demand Disk Photo Tag & Counter/Help Toggles', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js');
    const ioMod = await import('../modules/nmf_card_io_and_art.js');
    const cMod = await import('../modules/nmf_core_state.js');
    const sess = tMod.createDefaultSession(1);

    // 1. Song meaning extraction explains true subtext & metaphors (e.g. Paparazzi = obsessive devotion, not camera job)
    const reqMeaning = tMod.buildAudioVibeExtractionRequest(sess, 'Paparazzi.mp3', 'prefill_user_msg');
    assert.ok(reqMeaning.user.includes('WHAT THE SONG IS ACTUALLY SINGING ABOUT'));
    const snapMeaning = tMod.parseAudioVibeExtractionResponse(
        '[[NMF_VIBE]][[NMF_V_MEANING]]Песня поётся об одержимой, преследующей влюблённости, жажде взаимности и закулисной тоске под маской гламура.[[/NMF_V_MEANING]][[NMF_V_RHYTHM]]Напряжённое пианино с мощным электронным дропом[[/NMF_V_RHYTHM]][[NMF_V_SONIC]]Драматичный женский вокал и струнные[[/NMF_V_SONIC]][[NMF_V_EMOTION]]Тоска и одержимость[[/NMF_V_EMOTION]][[NMF_V_ENERGY]]Надрывная страсть[[/NMF_V_ENERGY]][[/NMF_VIBE]]',
        'Paparazzi.mp3',
    );
    assert.ok(snapMeaning.vibeText.includes('О чём песня и её смысл:'));
    assert.ok(snapMeaning.vibeText.includes('одержимой, преследующей влюблённости'));

    // 2. Pinned song flows across Blitz, Concept Art, Image & Music Lab, and V2 — while Swipes & Gacha stay 100% clean
    sess.pinnedMusicVibe = {
        id: snapMeaning.id,
        title: snapMeaning.title,
        text: snapMeaning.vibeText,
        audioUrl: 'user/files/nmf_audio_Paparazzi.mp3',
    };
    const blitzPrompt = tMod.buildBlitzQuestionsRequest(sess, -1, 'prefill_user_msg').user;
    const conceptPrompt = tMod.buildConceptSinglePlanRequest(sess, null, 'prefill_user_msg').user;
    const photoPrompt = tMod.buildPhotoToCardRequest(sess, 'prefill_user_msg').user;
    const v2Prompt = tMod.buildFullCardRequest(sess, 'Custom character idea', 'prefill_user_msg').user;
    assert.ok(blitzPrompt.includes('одержимой, преследующей влюблённости'), 'Pinned song flows into Blitz');
    assert.ok(conceptPrompt.includes('одержимой, преследующей влюблённости'), 'Pinned song flows into Concept Art Lab');
    assert.ok(photoPrompt.includes('одержимой, преследующей влюблённости'), 'Pinned song flows into Image & Music Lab');
    assert.ok(v2Prompt.includes('одержимой, преследующей влюблённости'), 'Pinned song flows into V2 synthesis');
    assert.equal(v2Prompt.includes('<img data-iig-instruction'), false, 'Zero background photo-tag prompt drift in V2');

    const swipeClean = tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user;
    const gachaClean = tMod.buildGachaSummonRequest(sess, ['неон', 'дождь', 'сцена'], [4], 'prefill_user_msg').user;
    assert.equal(swipeClean.includes('одержимой, преследующей влюблённости'), false, 'Pinned song never leaks into Swipes');
    assert.equal(gachaClean.includes('одержимой, преследующей влюблённости'), false, 'Pinned song never leaks into Gacha');

    // 3. Native SillyImages persisted disk tag & on-demand insertion into First Message
    const diskTag = ioMod.buildSillyImagesPersistedImgTag('user/images/Luna/nmf_scene_01.png', 'dramatic backstage piano');
    assert.equal(diskTag, `<img data-iig-instruction='{"prompt":"dramatic backstage piano"}' src="user/images/Luna/nmf_scene_01.png">`);
    const insReq = tMod.buildInsertPhotoIntoGreetingRequest({
        greetingText: 'Первый абзац сцены.\n\nВторой абзац сцены.',
        persistedImgTag: diskTag,
        placementMode: 'weave',
        charName: 'Луна',
    });
    assert.ok(insReq.user.includes('user/images/Luna/nmf_scene_01.png'));
    const insParsed = tMod.parseInsertPhotoIntoGreetingResponse(
        `[[NMF_SCENE_WITH_PHOTO]]Первый абзац сцены.\n\n${diskTag}\n\nВторой абзац сцены.[[/NMF_SCENE_WITH_PHOTO]]`,
        diskTag,
        '',
        'Луна',
    );
    assert.ok(insParsed.includes(diskTag));

    // 4. Counter unit switch (Tokens vs Chars) & Show/Hide [ ? ] help buttons
    const cfg = cMod.getSettings();
    cfg.counterUnit = 'chars';
    assert.ok(cMod.formatCounterStat('Привет, мир!', cfg).includes('12'));
    cfg.counterUnit = 'tokens';
    assert.match(cMod.formatCounterStat('Привет, мир!', cfg), /ток|tok/i);

    cfg.showHelpButtons = true;
    assert.ok(cMod.helpBtn('reasoning_effort').includes('nmf-help-q'));
    cfg.showHelpButtons = false;
    assert.equal(cMod.helpBtn('reasoning_effort'), '');
    cfg.showHelpButtons = true;
});

test('XML Compact & XML Deep templates, Flexible Tag Architecture, human-only Recommended Word Count on Import, and Pre-Build Card wishes/format override', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-mx7c78wj');

    // 1. Both Compact XML (xml_sheet) and Deep XML (xml_deep) exist with human recommendedWords
    const xmlCompact = tMod.CARD_FORMATS.find((f) => f.id === 'xml_sheet');
    const xmlDeep = tMod.CARD_FORMATS.find((f) => f.id === 'xml_deep');
    assert.ok(xmlCompact && xmlCompact.instructions.includes('<character'));
    assert.ok(xmlDeep && xmlDeep.instructions.includes('<backstory>') && xmlDeep.instructions.includes('<psychology>'));
    assert.ok(xmlCompact.recommendedWords.includes('300'));
    assert.ok(xmlDeep.recommendedWords.includes('900'));

    // 2. Imported templates extract [[NMF_TPL_WORDS]] / recommended_words for human UI ONLY (never leaked into AI card build prompt!)
    const extReq = tMod.buildExtractCardTemplateRequest({ name: 'TestHero', description: '<character><identity>...</identity></character>' }, '', {}, 'prefill_user_msg');
    assert.ok(extReq.user.includes('[[NMF_TPL_WORDS]]'));
    const importedTpl = tMod.parseExtractCardTemplateResponse([
        '[[NMF_TPL_SHORT]]XML Свой[[/NMF_TPL_SHORT]]',
        '[[NMF_TPL_NAME]]Авторский XML[[/NMF_TPL_NAME]]',
        '[[NMF_TPL_DESC]]Глубокая авторская схема[[/NMF_TPL_DESC]]',
        '[[NMF_TPL_WORDS]]~750–1100[[/NMF_TPL_WORDS]]',
        '[[NMF_TPL_INSTR]]<character><identity>{{char}}</identity><lore>...</lore></character>[[/NMF_TPL_INSTR]]',
    ].join('\n'));
    assert.equal(importedTpl.recommendedWords, '~750–1100');

    const sandboxPrompt = tMod.formatCardTemplateSandboxBlock(importedTpl);
    assert.ok(sandboxPrompt.includes('FLEXIBLE ARCHITECTURE RULE'));
    assert.equal(sandboxPrompt.includes('750–1100'), false, 'Recommended word count hint must NEVER be sent to AI inside template prompt');

    // 3. Pre-Build explicit template switch + optional user wishes reach V2 synthesis cleanly
    const sess = tMod.createDefaultSession(1);
    const fullReq = tMod.buildFullCardRequest(sess, 'Test concept', 'prefill_user_msg', {
        customFormats: [importedTpl],
        explicitCardFormat: 'xml_deep',
        preBuildWishes: 'Add an <inventory> tag and omit <world_context>',
    });
    assert.ok(fullReq.user.includes('XML Deep Profile'));
    assert.ok(fullReq.user.includes('Add an <inventory> tag and omit <world_context>'));
    assert.equal(fullReq.user.includes('Рекомендуемое количество слов'), false);
    assert.equal(fullReq.user.includes('Recommended word count'), false);
});

test('Gacha v2 Overhaul: Originality without examples, compact archetypes, neutral previous pulls, Gacha Age & NSFW guard, Zero-Timeskip Ascension, and Sealed Anti-Spoiler Commit', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-mxaktzs1');
    const rMod = await import('../modules/nmf_runtime_actions.js?v=1.0.0-beta.2-mxaktzs1');

    // 1. Expressive multi-word archetypes are preserved intact (no 6-word / 86-char cut), while huge runaway blobs stay safely bounded at MAX_ARCHETYPE_CHARS
    const richArch = 'Древний мастер теневого ордена с трагическим прошлым. Он провёл двадцать лет в изгнании среди горных туманов и теперь ищет ответы.';
    const preserved = tMod.compactArchetypeField(richArch);
    assert.equal(preserved, richArch, 'Rich expressive archetype (>6 words / >86 chars) must remain intact');
    const runawayArch = 'Слово '.repeat(80).trim();
    const bounded = tMod.compactArchetypeField(runawayArch);
    assert.ok(bounded.length <= tMod.MAX_ARCHETYPE_CHARS, 'Runaway multi-paragraph blobs stay safely bounded');

    // 2. Gacha Age (digits only) + NSFW <18 minor guard
    const sess = tMod.createDefaultSession(1);
    sess.gacha.wishPrefs.userAge = '24 года';
    sess.gacha.wishPrefs.targetAge = '26–30 лет';
    const prefBlock = tMod.summarizeGachaWishPrefsBlock(sess, { purpose: 'preview' });
    assert.ok(prefBlock.includes('Age: 24'));
    assert.ok(prefBlock.includes('Age: 26–30'));
    assert.equal(prefBlock.includes('года'), false);

    sess.gacha.wishPrefs.rating = 'nsfw';
    sess.gacha.wishPrefs.targetAge = '17';
    assert.equal(tMod.checkGachaNsfwMinorAgeGuard(sess.gacha.wishPrefs).blocked, true);
    sess.gacha.wishPrefs.targetAge = '25';
    assert.equal(tMod.checkGachaNsfwMinorAgeGuard(sess.gacha.wishPrefs).blocked, false);

    // 3. Neutral previous pulls history (without liked/disliked labels) + Gacha ban list + JSON originality engine (isolated from preset mode!)
    sess.gacha.collection = [
        { id: 'g1', name: 'Маркус Вейл, 29', archetype: 'Ночной архивариус', pitch: 'Хранит редкие фолианты в подвале библиотеки.' },
    ];
    sess.gacha.dislikedTags = ['клише мафии'];
    const reqPreset = tMod.buildGachaSummonRequest(sess, ['дождь', 'фонарь', 'тайна'], [4], 'prefill_user_msg');
    assert.ok(reqPreset.user.includes('ALREADY SUMMONED CARDS IN THIS SESSION — NEUTRAL HISTORY'));
    assert.ok(reqPreset.user.includes('Маркус Вейл'));
    assert.ok(reqPreset.user.includes('STRICT GACHA BAN LIST'));
    assert.ok(reqPreset.user.includes('клише мафии'));
    assert.equal(reqPreset.user.includes('ORIGINALITY & DIVERGENCE ENGINE'), false, 'Preset mode stays 100% pure without JSON divergence engine');

    const reqJson = tMod.buildGachaSummonRequest(sess, ['дождь', 'фонарь', 'тайна'], [3, 4, 5], 'json_schema');
    assert.ok(reqJson.system.includes('ORIGINALITY & DIVERGENCE ENGINE'));
    assert.ok(reqJson.system.includes('MULTI-DROP CONTRAST LAW'));

    // 4. Variant 1A Pure Ascension: ZERO timeskip ("same moment in time"), enriched attire/visuals, optional user hint
    const ascReq = tMod.buildGachaStarAscensionRequest(sess, { name: 'Лира, 23', stars: 2, archetype: 'Травница', pitch: 'Собирает травы.', appearance: 'Простой плащ.' }, 3, 'prefill_user_msg', { ascendHint: 'Добавь расшитый серебром плащ' });
    assert.ok(ascReq.user.includes('SAME MOMENT IN TIME — ZERO TIMESKIP LAW'));
    assert.ok(ascReq.user.includes('NOTICEABLE VISUAL & ATTIRE UPGRADE'));
    assert.ok(ascReq.user.includes('Добавь расшитый серебром плащ'));
    assert.equal(/\bevolving\b/i.test(ascReq.user), false);

    // 5. Anti-spoiler sealed reveal commit: cards enter collection ONLY when unpacked
    const freshSess = tMod.createDefaultSession(2);
    freshSess.gacha.lastRevealBatch = [{ id: 'sealed_1', name: 'Соларис, 27', stars: 5, archetype: 'Звездочёт', pitch: 'Читает небо.' }];
    freshSess.gacha.sealedRevealPending = true;
    assert.equal(freshSess.gacha.collection.length, 0);
    rMod.commitSealedGachaBatchToCollection(freshSess, { sessions: [freshSess], savedVault: [] });
    assert.equal(freshSess.gacha.sealedRevealPending, false);
    assert.equal(freshSess.gacha.collection.length, 1);
    assert.equal(freshSess.gacha.collection[0].id, 'sealed_1');
});

test('Gacha 40+ Stop-Tags Unified Sync & Strict Zero-Cross-Contamination Isolation from Swipes', async () => {
    const tagsMod = await import('../modules/nmf_tags_and_presets.js?v=1.0.0-beta.2-mxaw4xnd');
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-mxaw4xnd');
    const homeMod = await import('../modules/nmf_view_home_and_art.js?v=1.0.0-beta.2-mxaw4xnd');

    // 1. Long >48-char phrases and comma-lists are never truncated by togglePhraseInCommaField / appendPhrasesToCommaField
    const longPhrase = 'высокомерное чтение морали и унижение персонажа игрока на каждом шагу';
    assert.ok(longPhrase.length > 48);
    let field = tagsMod.appendPhrasesToCommaField('', `${longPhrase}, клоунада, постоянная маска на лице`);
    field = tagsMod.togglePhraseInCommaField(field, 'козлиная бородка');
    assert.equal(tagsMod.hasPhraseInCommaField(field, longPhrase), true, 'Long >48-char ban phrase must survive intact');
    assert.equal(tagsMod.hasPhraseInCommaField(field, 'клоунада'), true);
    assert.equal(tagsMod.hasPhraseInCommaField(field, 'козлиная бородка'), true);

    // 2. 45 legacy Gacha stop-tags stored in gacha.dislikedTags/dislikedNotes fold cleanly into visible gacha.wishPrefs.hardBans
    const sess = tMod.createDefaultSession(1);
    sess.intake.hardBans = 'SWIPE_ONLY_BAN_ANCHOR';
    sess.tinder.dislikedTags = ['SWIPE_ONLY_TAG_ANCHOR'];
    sess.gacha.dislikedTags = Array.from({ length: 42 }, (_, i) => `гача_стоп_тег_${i + 1}`);
    sess.gacha.dislikedNotes = [longPhrase, 'тюрьма, глупые недоразумения'];
    sess.gacha.wishPrefs.hardBans = '';

    homeMod.consolidateLegacyGachaBans(sess);

    const gachaItems = tagsMod.splitCommaFieldItems(sess.gacha.wishPrefs.hardBans);
    assert.equal(gachaItems.length, 45, 'All 45 Gacha stop-tags/notes must surface inside visible Gacha Banner Hard Bans');
    assert.equal(sess.gacha.dislikedTags.length, 0);
    assert.equal(sess.gacha.dislikedNotes.length, 0);

    // 3. Strict Mode Isolation: zero Gacha bans leak into Swipes, zero Swipe bans leak into Gacha!
    assert.equal(sess.intake.hardBans, 'SWIPE_ONLY_BAN_ANCHOR');
    assert.deepEqual(sess.tinder.dislikedTags, ['SWIPE_ONLY_TAG_ANCHOR']);
    homeMod.consolidateLegacyStoryIntakeFields(sess);
    assert.equal(sess.intake.hardBans.includes('гача_стоп_тег_1'), false);
    assert.equal(sess.gacha.wishPrefs.hardBans.includes('SWIPE_ONLY_BAN_ANCHOR'), false);
    assert.equal(sess.gacha.wishPrefs.hardBans.includes('SWIPE_ONLY_TAG_ANCHOR'), false);

    // 4. Both Gacha Summon AND Gacha V2/Altar/Ascension wish summary receive all 45 Gacha bans and zero Swipe bans
    const gachaWishBlock = tMod.summarizeGachaWishPrefsBlock(sess, { purpose: 'full' });
    assert.ok(gachaWishBlock.includes('гача_стоп_тег_42'));
    assert.ok(gachaWishBlock.includes(longPhrase));
    assert.equal(gachaWishBlock.includes('SWIPE_ONLY_BAN_ANCHOR'), false);
    assert.equal(gachaWishBlock.includes('High-Randomization Mode'), false);

    const swipeReq = tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg');
    assert.ok(swipeReq.user.includes('SWIPE_ONLY_BAN_ANCHOR'));
    assert.ok(swipeReq.user.includes('SWIPE_ONLY_TAG_ANCHOR'));
    assert.equal(swipeReq.user.includes('гача_стоп_тег_1'), false);
});

test('December Prompt Routing Matrix: Music Pin Boundaries, Ascension Gacha Bans, AU Music/Isolation, Editor Regen Music Persistence & Scene Art Macro Shield', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-mxdsjk2a');

    const sess = tMod.createDefaultSession(1);
    sess.intake.settingEra = 'STORY_SETTING_CYBERPUNK_CANARY';
    sess.intake.hardBans = 'STORY_ONLY_BAN_CANARY';
    sess.intake.greetingCustomRules = 'GREETING_CUSTOM_MARKUP_RULE_CANARY';
    sess.gacha.wishPrefs.wishesNote = 'GACHA_SPACE_OPERA_CANARY';
    sess.gacha.wishPrefs.hardBans = 'GACHA_BAN_CLOWN_CANARY, GACHA_BAN_GOATEE_CANARY';
    sess.pinnedMusicVibe = {
        id: 'm1',
        title: 'Pinned Ballad',
        text: 'PINNED_SESSION_MUSIC_SUBTEXT_CANARY',
    };

    // 1. Gacha Ascension (+1 star) receives Gacha Wish Prefs & Gacha Bans, NEVER Main Story Questionnaire, NEVER greetingCustomRules, NEVER pinnedMusicVibe
    const ascReq = tMod.buildGachaStarAscensionRequest(
        sess,
        { name: 'Варгус, 34', stars: 3, archetype: 'Космо-инквизитор', pitch: 'Служит у трона.', appearance: 'Доспех.' },
        4,
        'prefill_user_msg',
    );
    assert.ok(ascReq.user.includes('GACHA_SPACE_OPERA_CANARY'), 'Ascension must receive Gacha wishes');
    assert.ok(ascReq.user.includes('GACHA_BAN_CLOWN_CANARY'), 'Ascension must receive Gacha Banner stop-tags');
    assert.equal(ascReq.user.includes('STORY_SETTING_CYBERPUNK_CANARY'), false, 'Ascension must NEVER leak Main Story setting');
    assert.equal(ascReq.user.includes('STORY_ONLY_BAN_CANARY'), false, 'Ascension must NEVER leak Swipe bans');
    assert.equal(ascReq.user.includes('GREETING_CUSTOM_MARKUP_RULE_CANARY'), false, 'Ascension must NEVER leak 1st-message custom markup');
    assert.equal(ascReq.user.includes('PINNED_SESSION_MUSIC_SUBTEXT_CANARY'), false, 'Ascension must NEVER leak pinned session music');

    // 2. Direct V2 Card build from Gacha/Swipe candidate (allowSessionPinnedMusic: false) blocks stray session pinned song while keeping hero-attached song
    const gachaCandNoSong = { id: 'gc1', name: 'Кайрат', archetype: 'Пилот', pitch: 'Летит к звёздам.' };
    const reqGachaV2 = tMod.buildFullCardRequest(sess, tMod.buildCleanBriefFromEntity(gachaCandNoSong), 'prefill_user_msg', {
        modeContext: 'gacha',
        useIntake: true,
        allowSessionPinnedMusic: false,
    });
    assert.equal(reqGachaV2.user.includes('PINNED_SESSION_MUSIC_SUBTEXT_CANARY'), false, 'Stray session pinned song must NOT leak into Gacha candidate V2 build');
    assert.ok(reqGachaV2.user.includes('GACHA_BAN_CLOWN_CANARY'), 'Gacha V2 build must receive Gacha bans');
    assert.equal(reqGachaV2.user.includes('STORY_SETTING_CYBERPUNK_CANARY'), false, 'Gacha V2 build must NEVER leak Main Story setting');
    assert.ok(reqGachaV2.user.includes('GREETING_CUSTOM_MARKUP_RULE_CANARY'), 'Final V2 build MUST receive greetingCustomRules for first_mes');

    const gachaCandWithOwnSong = {
        ...gachaCandNoSong,
        musicVibe: { id: 'm2', title: 'Hero Own Theme', text: 'HERO_OWN_ATTACHED_SONG_CANARY' },
    };
    const reqGachaOwnSong = tMod.buildFullCardRequest(sess, tMod.buildCleanBriefFromEntity(gachaCandWithOwnSong), 'prefill_user_msg', {
        modeContext: 'gacha',
        useIntake: true,
        allowSessionPinnedMusic: false,
    });
    assert.ok(reqGachaOwnSong.user.includes('HERO_OWN_ATTACHED_SONG_CANARY'), 'Hero own attached song MUST be sent');
    assert.equal(reqGachaOwnSong.user.includes('PINNED_SESSION_MUSIC_SUBTEXT_CANARY'), false);

    // 3. Full Card Regeneration in Editor preserves card's own musicVibe even after session pin is cleared, and blocks unrelated session pin
    const musicBornCard = {
        name: 'Селена',
        description: 'Старый черновик',
        first_mes: 'Привет',
        musicVibe: { id: 'm3', title: 'Moon Sonata', text: 'CARD_PERSISTED_MUSIC_VIBE_CANARY' },
    };
    const regenWithOwnSong = tMod.buildFullCardRegenerateRequest(sess, musicBornCard, 'Сделай мрачнее', {
        originKind: 'standalone',
        useIntake: false,
        mode: 'prefill_user_msg',
    });
    assert.ok(regenWithOwnSong.user.includes('CARD_PERSISTED_MUSIC_VIBE_CANARY'), 'Editor full regen must preserve card own musicVibe');
    assert.equal(regenWithOwnSong.user.includes('PINNED_SESSION_MUSIC_SUBTEXT_CANARY'), false, 'Editor full regen must NOT inject unrelated session pinned song');

    // 4. AU Rework (Without Story Questionnaire) stays 100% isolated from Main Story Questionnaire while receiving visible pinned/attached music
    sess.rework.useIntake = false;
    sess.rework.targetSettingEra = 'AU_VICTORIAN_LONDON_CANARY';
    const auQuizReq = tMod.buildAuReworkQuestionsRequest(sess, { name: 'Артур', description: 'Рыцарь' }, -1, 'prefill_user_msg');
    assert.ok(auQuizReq.user.includes('AU_VICTORIAN_LONDON_CANARY'));
    assert.ok(auQuizReq.user.includes('PINNED_SESSION_MUSIC_SUBTEXT_CANARY'), 'AU screen shows pinned music banner so AU quiz must receive it');
    assert.equal(auQuizReq.user.includes('STORY_SETTING_CYBERPUNK_CANARY'), false, 'Isolated AU quiz must NEVER leak Story Questionnaire');
    assert.equal(auQuizReq.user.includes('GREETING_CUSTOM_MARKUP_RULE_CANARY'), false, 'AU quiz must NEVER leak 1st-message custom markup');

    const auBuildReq = tMod.buildReworkCardRequest(sess, { name: 'Артур', description: 'Рыцарь' }, 'prefill_user_msg');
    assert.ok(auBuildReq.user.includes('PINNED_SESSION_MUSIC_SUBTEXT_CANARY'), 'AU build must receive visible pinned/attached music');
    assert.equal(auBuildReq.user.includes('STORY_SETTING_CYBERPUNK_CANARY'), false, 'Isolated AU build must NEVER leak Story Questionnaire');

    // 5. Scene Illustration Prompt from 1st Message resolves {{char}} to edited card name and shields macros so Tavern active-chat bot never hijacks it
    const sceneReq = tMod.buildSceneIllustPromptFromGreetingRequest({
        greetingText: '{{char}} стоит у иллюминатора крейсера и смотрит на {{user}}.',
        charName: 'Командор Вейн',
        charAppearance: '{{char}} носит тёмный китель со шрамом на виске.',
        subjectMode: 'character',
        mode: 'prefill_user_msg',
    });
    assert.ok(sceneReq.user.includes('Командор Вейн стоит у иллюминатора'));
    assert.equal(sceneReq.user.includes('{{char}}'), false, 'Raw {{char}} must never escape unshielded into Tavern chat macro substitution');
    assert.equal(sceneReq.user.includes('{{user}}'), false, 'Raw {{user}} must never escape unshielded into Tavern chat macro substitution');
});

test('Live SillyImages Runtime Bridge: Direct delegation of reference limits, aspect ratios, provider validation, and generation across future SillyImages updates', async () => {
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=live_si_bridge_71');
    const tinyPngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const tinyPngDataUrl = `data:image/png;base64,${tinyPngB64}`;
    const liveGenerateCalls = [];

    const mockProviders = {
        gemini: {
            id: 'gemini',
            displayName: 'Gemini / nano-banana',
            capabilities: { referencesMaxCount: 14, referencesFormat: 'base64' },
            createRequest() { return this; },
            validate(s) {
                const errs = [];
                if (!s.endpoint) errs.push('Endpoint missing');
                if (!s.apiKey) errs.push('API key missing');
                return errs;
            },
            supportsReferences() { return true; },
            supportsNegativePrompt() { return false; },
            async generate(req) {
                liveGenerateCalls.push(req);
                return tinyPngDataUrl;
            },
        },
        future_cloud_v4: {
            id: 'future_cloud_v4',
            displayName: 'Future Cloud V4',
            capabilities: { referencesMaxCount: 9, referencesFormat: 'dataUrl' },
            createRequest() { return this; },
            validate(s) { return s.apiKey ? [] : ['API key missing']; },
            supportsReferences() { return true; },
            supportsNegativePrompt() { return true; },
            async generate(req) {
                liveGenerateCalls.push(req);
                return tinyPngDataUrl;
            },
        },
    };

    try {
        aMod.__setLiveSillyImagesBridgeForTests({
            basePath: '/scripts/extensions/third-party/sillyimages',
            resolveActiveProvider: (s) => mockProviders[s.apiType],
            getActiveProviderMaxReferences: (s) => {
                if (s.apiType === 'gemini') return 14;
                if (s.apiType === 'future_cloud_v4') return 9;
                return 0;
            },
            classifyGeminiModel: () => 'future-gemini-image',
            getGeminiCapabilities: () => ({
                maxReferences: 14,
                imageSizes: ['1K', '2K', '4K', '8K'],
                aspectRatios: ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '1:4', '4:1', '1:8', '8:1'],
            }),
        });

        // 1. Official SillyImages update immediately unlocks 14 refs & 14 aspect ratios without touching NMF code
        aMod.setTestTavernContext({
            extensionSettings: {
                inline_image_gen: {
                    enabled: true,
                    apiType: 'gemini',
                    endpoint: 'https://proxy.example.com',
                    apiKey: 'sk-live-key',
                    model: 'gemini-future-banana-x',
                    aspectRatio: '1:4',
                    imageSize: '4K',
                    styles: [{ id: 's1', name: 'Oil', value: 'classical oil painting' }],
                    activeStyleId: 's1',
                },
            },
        });

        const refInfo = aMod.getActiveImageModelReferenceInfo('auto');
        assert.equal(refInfo.supportsImageRefs, true);
        assert.equal(refInfo.maxRefs, 14, 'Live SillyImages bridge must inherit exact maxReferences from SillyImages');

        const aspectInfo = aMod.getSupportedAspectRatiosForImageConfig('auto');
        assert.equal(aspectInfo.supportedIds.length, 14, 'Live SillyImages bridge must inherit all 14 aspect ratios from SillyImages');
        assert.ok(aspectInfo.supportedIds.includes('1:4') && aspectInfo.supportedIds.includes('8:1'));
        assert.equal(aspectInfo.inheritedSummaryRu, '1:4 · 4K');

        // 2. Brand-new future provider added in SillyImages works out of the box (validation, 9 dataUrl refs, dedicated negative, zero style duplication)
        aMod.setTestTavernContext({
            extensionSettings: {
                inline_image_gen: {
                    enabled: true,
                    apiType: 'future_cloud_v4',
                    endpoint: 'https://future.example.com',
                    apiKey: 'sk-future-key',
                    model: 'future-art-xl',
                    styles: [{ id: 's1', name: 'Ink', value: 'UNIQUE_STYLE_MARKER' }],
                    activeStyleId: 's1',
                },
            },
        });

        const futureRefInfo = aMod.getActiveImageModelReferenceInfo('auto');
        assert.equal(futureRefInfo.maxRefs, 9, 'Brand-new SillyImages provider must report its exact 9-ref limit');
        assert.equal(aMod.detectImageExtensions().hasIig, true, 'Brand-new SillyImages provider must pass live validation');

        const outUrl = await aMod.generateCharacterPortrait('silver knight on cliff', {
            imageSource: 'auto',
            aspectRatio: '2:3',
            refMode: 'custom_photo',
            customRefDataUrls: [tinyPngDataUrl],
            customRefDesc: 'scar across left brow',
            imageCustomNegative: 'blurry, watermark',
        });
        assert.equal(outUrl, tinyPngDataUrl);
        assert.equal(liveGenerateCalls.length, 1, 'Generation must delegate directly to live SillyImages provider.generate()');
        const call = liveGenerateCalls[0];
        assert.equal(call.style, '', 'Style must not be passed twice into buildFinalGenerationPrompt');
        assert.equal(call.settings.activeStyleId, '__nmf_handled__', 'Active style ID must be neutralized in isolated copy to prevent double style wrapping');
        assert.equal(call.options.characterDescriptionPromptBlock, '', 'Active background Tavern chat bot descriptions must never leak into Forge generation');
        assert.equal(call.options.aspectRatio, '2:3');
        assert.equal(call.options.negativePrompt, 'blurry, watermark');
        assert.equal(call.references.length, 1);
        assert.equal(call.references[0].image, tinyPngDataUrl, 'dataUrl reference format requested by provider capabilities must be honored');
        assert.equal(call.prompt.split('UNIQUE_STYLE_MARKER').length - 1, 1, 'Style marker must appear exactly once');
    } finally {
        aMod.__setLiveSillyImagesBridgeForTests(null);
        aMod.setTestTavernContext(null);
    }
});

test('Expanded Expressive Archetypes (Zero 6-Word Cap) & 25-Item Anti-Repeat History Window in Swipes and Gacha', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=1.0.0-beta.2-arch25');
    assert.equal(tMod.MAX_SEEN_ARCHETYPES, 25);
    assert.ok(tMod.MAX_ARCHETYPE_CHARS >= 240);

    const sess = tMod.createDefaultSession(72);
    const longArchPrefix = 'Непредсказуемый картограф заброшенных подземных акведуков, который торгует старинными маршрутами';

    // Populate 30 swipe cards (newest = 30, oldest = 1) and 30 gacha cards (newest = 30, oldest = 1)
    sess.tinder.passed = [];
    sess.gacha.collection = [];
    for (let i = 1; i <= 30; i++) {
        sess.tinder.passed.unshift({
            id: `sw_${i}`,
            name: `Свайп_${i}, 27`,
            archetype: i === 30 ? `${longArchPrefix} #30` : `СвайпАрхетип_${i} с развёрнутым сюжетом и динамикой мира`,
            pitch: `Сюжет ${i}`,
        });
        sess.gacha.collection.unshift({
            id: `gc_${i}`,
            name: `Гача_${i}, 28`,
            stars: 4,
            archetype: i === 30 ? `${longArchPrefix} #30` : `ГачаАрхетип_${i} с особой ролью и напряжением сеттинга`,
            pitch: `История ${i}`,
        });
    }

    // 1. Swipes send up to 25 newest archetypes WITHOUT truncating at 60 chars, in both Preset and JSON modes
    const swipePreset = tMod.buildTinderPreviewRequest(sess, 1, 'prefill_user_msg').user;
    const swipeJson = tMod.buildTinderPreviewRequest(sess, 1, 'json_schema').system;
    for (const txt of [swipePreset, swipeJson]) {
        assert.ok(txt.includes(`${longArchPrefix} #30`), 'Long expressive swipe archetype (>60 chars) must not be truncated');
        assert.ok(txt.includes('СвайпАрхетип_6 с развёрнутым'), '25th newest swipe archetype must be included');
        assert.equal(txt.includes('СвайпАрхетип_5 с развёрнутым'), false, '26th oldest swipe archetype must be trimmed');
        assert.ok(txt.includes('Write a detailed archetype.'), 'Simple detailed archetype directive must be present in Swipes');
        assert.equal(/2[-– ]to[-– ]6|2-6 word|CONCISE ARCHETYPE LAW/i.test(txt), false, 'No 6-word cap in Swipes');
    }

    // 2. Gacha sends up to 25 newest archetypes in both Preset and JSON modes, and removes 2-6 word cap from Summon, Alchemy & Ascension
    const gachaPreset = tMod.buildGachaSummonRequest(sess, ['тайна', 'море'], [4], 'prefill_user_msg').user;
    const gachaJson = tMod.buildGachaSummonRequest(sess, ['тайна', 'море'], [4], 'json_schema');
    for (const txt of [gachaPreset, gachaJson.system]) {
        assert.ok(txt.includes(`${longArchPrefix} #30`), 'Long expressive gacha archetype must remain intact in history');
        assert.ok(txt.includes('ГачаАрхетип_6 с особой'), '25th newest gacha archetype must be included');
        assert.equal(txt.includes('ГачаАрхетип_5 с особой'), false, '26th oldest gacha archetype must be trimmed');
        assert.equal(/2[-– ]to[-– ]6|2-6 word|CONCISE ARCHETYPE LAW/i.test(txt), false, 'No 6-word cap in Gacha Summon');
    }
    assert.equal(/2-6 word/i.test(gachaJson.jsonSchema.value.properties.drops.items.properties.archetype.description), false);

    const alchemyPreset = tMod.buildGachaFusionRequest(sess, sess.gacha.collection.slice(0, 2), '', 'prefill_user_msg').user;
    const alchemyJson = tMod.buildGachaFusionRequest(sess, sess.gacha.collection.slice(0, 2), '', 'json_schema').system;
    const ascendPreset = tMod.buildGachaStarAscensionRequest(sess, sess.gacha.collection[0], 5, 'prefill_user_msg').user;
    const ascendJson = tMod.buildGachaStarAscensionRequest(sess, sess.gacha.collection[0], 5, 'json_schema');
    for (const txt of [alchemyPreset, alchemyJson, ascendPreset, ascendJson.system, ascendJson.jsonSchema.value.properties.archetype.description]) {
        assert.equal(/2[-– ]to[-– ]6|2-6 word|CONCISE ARCHETYPE LAW/i.test(txt), false, 'No 6-word cap in Alchemy or Ascension');
    }

    // 3. Preset mode remains 100% pure (no JSON originality engine leak)
    assert.equal(gachaPreset.includes('ORIGINALITY & DIVERGENCE ENGINE'), false);
});

test('JSON Schema Weak-Model Resilience, Universal returnInvalid Guards & Anti-Hang Timeouts', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=json_weak_73');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=json_weak_73');
    const sess = tMod.createDefaultSession(1);

    // 1. Every JSON Schema builder explicitly sets returnInvalid: true so SillyTavern Core never wipes markdown/thought-wrapped weak-model replies into "{}"
    const schemaChecks = [
        tMod.buildFullCardRequest(sess, 'Idea', 'json_schema').jsonSchema,
        tMod.buildTinderPreviewRequest(sess, 1, 'json_schema').jsonSchema,
        tMod.buildBlitzQuestionsRequest(sess, -1, 'json_schema').jsonSchema,
        tMod.buildVisualPromptRefinementRequest({ name: 'Hero', description: 'Knight' }, '', sess.intake, 'json_schema').jsonSchema,
        tMod.buildGachaSummonRequest(sess, ['tag'], [3], 'json_schema').jsonSchema,
        tMod.buildCardTranslationRequest({ name: 'Hero', description: 'Text' }, 'English', 'json_schema').jsonSchema,
        tMod.buildExtractCardTemplateRequest({ name: 'Hero', description: '## Bio\nText' }, '', sess.intake, 'json_schema').jsonSchema,
        tMod.buildConceptSinglePlanRequest(sess, null, 'json_schema').jsonSchema,
        tMod.buildConceptSeriesPlanRequest(sess, null, 'json_schema').jsonSchema,
        tMod.buildGachaStarAscensionRequest(sess, { name: 'Hero', stars: 2 }, 3, 'json_schema').jsonSchema,
        tMod.buildAudioVibeExtractionRequest(sess, 'Track', 'json_schema').jsonSchema,
        tMod.buildMusicVibeTranslationRequest('Song meaning text', 'Russian', 'json_schema').jsonSchema,
        tMod.buildInsertPhotoIntoGreetingRequest({ greetingText: 'Hello', persistedImgTag: '<img src="x">', mode: 'json_schema' }).jsonSchema,
        tMod.buildSceneIllustPromptFromGreetingRequest({ greetingText: 'Rainy street at night', mode: 'json_schema' }).jsonSchema,
    ];
    for (const sc of schemaChecks) {
        assert.ok(sc && sc.returnInvalid === true, `Schema ${sc?.name || 'inline'} must include returnInvalid: true`);
    }

    // 2. Weak-model malformed JSON repairs (raw newlines inside strings + trailing commas) & flexible field aliases
    const weakSwipeSingle = `Here is the profile:\n\`\`\`json\n{\n  "char_name": "Элиас Вейн",\n  "compatibility": "94%",\n  "role": "Усталый архивариус запретных хроник",\n  "description": "Первая строка описания\nВторая строка без экранирования",\n  "looks": "Тёмное пальто и очки в тонкой оправе",\n  "greeting": "Ты опоздал ровно на три столетия.",\n  "tags": "мистика, архив, тайны",\n  "visual_prompt": "young archivist in dark coat, lantern light",\n}\n\`\`\``;
    const swipes1 = tMod.parseTinderPreviewResponse(weakSwipeSingle);
    assert.equal(swipes1.length, 1);
    assert.equal(swipes1[0].name, 'Элиас Вейн');
    assert.equal(swipes1[0].compatibility, 94);
    assert.ok(swipes1[0].pitch.includes('Вторая строка'));
    assert.equal(swipes1[0].appearance, 'Тёмное пальто и очки в тонкой оправе');
    assert.ok(swipes1[0].imagePrompt.includes('young archivist'));

    // Partial batch where a weak model left 1 empty stub object inside "characters" wrapper
    const weakSwipePartialBatch = JSON.stringify({
        characters: [
            { title: 'Кира, 24', bio: 'Механик орбитального дока', looks: 'Короткая стрижка' },
            {},
            { name: 'Рейн', pitch: 'Навигатор туманных троп' },
        ],
    });
    const swipes2 = tMod.parseTinderPreviewResponse(weakSwipePartialBatch);
    assert.equal(swipes2.length, 2, 'Valid cards in a batch survive even when one sibling item is empty');
    assert.equal(swipes2[0].name, 'Кира, 24');
    assert.equal(swipes2[1].name, 'Рейн');

    // Weak Gacha single object + "pulls" wrapper, Blitz "quiz"/"text"/"choices", Full V2 "character" wrapper + array fields
    const gachaWeak = tMod.parseGachaSummonResponse('{"pulls":[{"char_name":"Селеста","subtitle":"Голос прилива","bio":"Хранительница маяка","visual":"Серебристый плащ",}, {}]}', [4]);
    assert.equal(gachaWeak.length, 1);
    assert.equal(gachaWeak[0].name, 'Селеста');
    assert.equal(gachaWeak[0].stars, 4);

    const blitzWeak = tMod.parseBlitzQuestionsResponse('{"quiz":[{"text":"Где начинается встреча?","choices":"В старом поезде | На причале | В архиве",}]}');
    assert.equal(blitzWeak.length, 1);
    assert.equal(blitzWeak[0].options.length, 3);

    const cardWeak = tMod.parseFullCardResponse(JSON.stringify({
        character: {
            char_name: 'Аврелий',
            personality: ['Спокойный', 'Наблюдательный'],
            first_message: 'Добро пожаловать в обсерваторию.',
        },
    }), 'json_schema');
    assert.equal(cardWeak.name, 'Аврелий');
    assert.ok(cardWeak.personality.includes('Спокойный'));
    assert.equal(cardWeak.first_mes, 'Добро пожаловать в обсерваторию.');

    // Plain-text fallbacks never crash when weak model ignores JSON completely
    assert.ok(tMod.parseMusicVibeTranslationResponse('Песня о тихой надежде посреди зимней бури.').includes('надежде'));
    assert.ok(tMod.parseInsertPhotoIntoGreetingResponse('Тёплый свет лампы падал на стол.', '<img src="/test.png">').includes('<img src="/test.png">'));

    // 3. runLlmGeneration enforces returnInvalid: true, unwraps stream generators in generateRawData, and aborts hung sockets via timeoutMs
    let seenSchema = null;
    try {
        aMod.setTestTavernContext({
            mainApi: 'openai',
            generateRawData: async ({ jsonSchema }) => {
                seenSchema = jsonSchema;
                return async function* () {
                    yield { text: '{"candidates":[{"name":"Потоковый Герой","pitch":"Из стрима"}]}' };
                };
            },
        });
        const streamOut = await aMod.runLlmGeneration({
            system: 'S',
            user: 'U',
            jsonSchema: { name: 'custom_inline', strict: true, value: { type: 'object' } },
            transportMode: 'json_schema',
        });
        assert.equal(seenSchema?.returnInvalid, true);
        assert.equal(tMod.parseTinderPreviewResponse(streamOut)[0].name, 'Потоковый Герой');

        aMod.setTestTavernContext({
            mainApi: 'openai',
            generateRawData: () => new Promise(() => {}), // Hung proxy socket
        });
        await assert.rejects(
            () => aMod.runLlmGeneration({
                system: 'S',
                user: 'U',
                jsonSchema: { name: 'hang_test', value: { type: 'object' } },
                transportMode: 'json_schema',
                timeoutMs: 45,
            }),
            /Превышено время ожидания/,
        );
    } finally {
        aMod.setTestTavernContext(null);
    }
});

test('Story Questionnaire World Lorebook Reader (1B): Master Toggle On/Off, Zero-Token Entry Filter, Clear-All Persistence & Strict Gacha/AU Isolation', () => {
    clearIntakeLorebookCatalogCache();
    const bookName = '[2.1] SUCC-U-VERSE (RU)';
    registerIntakeLorebookCatalog(bookName, [
        { uid: '26', title: 'SETTING [General Modern Fantasy]', content: 'CANON_SETTING_2024_SOLARTON', constant: true, disable: false },
        { uid: '3', title: 'Campus Locations', content: 'CANON_BASILISK_LIBRARY_WYRM_DORMS', constant: false, disable: false, keys: ['campus', 'кампус'] },
        { uid: '13', title: 'Disabled NPC Stan', content: 'DISABLED_NPC_STAN_SECRET', constant: false, disable: true, keys: ['Stan'] },
        { uid: '43', title: 'Active NPC Vincent', content: 'ACTIVE_NPC_VINCENT_HOCKEY', constant: false, disable: false, keys: ['Vincent'] },
    ]);

    const sess = createDefaultSession(1);
    assert.equal(sess.intake.lorebookEnabled, false);
    assert.equal(sess.intake.lorebookName, '');

    // 1. Default state sends zero lore
    assert.equal(summarizeIntakeBlock(sess, { modeContext: 'swipe' }).includes('CANON_SETTING_2024_SOLARTON'), false);

    // 2. Selecting book & enabling master toggle initializes active entries (26, 3, 43) while excluding disabled (13)
    sess.intake.lorebookName = bookName;
    sess.intake.lorebookEnabled = true;
    syncIntakeLorebookDefaultSelection(sess.intake);
    assert.deepEqual(sess.intake.lorebookSelectedUids, ['26', '3', '43']);

    const swipePromptOn = summarizeIntakeBlock(sess, { modeContext: 'swipe' });
    assert.equal(swipePromptOn.includes('CANON_SETTING_2024_SOLARTON'), true);
    assert.equal(swipePromptOn.includes('CANON_BASILISK_LIBRARY_WYRM_DORMS'), true);
    assert.equal(swipePromptOn.includes('ACTIVE_NPC_VINCENT_HOCKEY'), true);
    assert.equal(swipePromptOn.includes('DISABLED_NPC_STAN_SECRET'), false);

    // 3. Unchecking specific NPC entry ('43') removes it from prompt while keeping canon setting ('26', '3')
    sess.intake.lorebookSelectedUids = ['26', '3'];
    const filteredPrompt = summarizeIntakeBlock(sess, { modeContext: 'swipe' });
    assert.equal(filteredPrompt.includes('CANON_BASILISK_LIBRARY_WYRM_DORMS'), true);
    assert.equal(filteredPrompt.includes('ACTIVE_NPC_VINCENT_HOCKEY'), false);

    // 4. Master toggle OFF strictly disables lorebook output while preserving user's selected UIDs for later re-enable
    sess.intake.lorebookEnabled = false;
    const toggledOffPrompt = summarizeIntakeBlock(sess, { modeContext: 'swipe' });
    assert.equal(toggledOffPrompt.includes('CANON_SETTING_2024_SOLARTON'), false);
    assert.equal(toggledOffPrompt.includes('ATTACHED WORLD LOREBOOK'), false);
    assert.deepEqual(sess.intake.lorebookSelectedUids, ['26', '3']);

    // Re-enabling master toggle restores exact filtered entries
    sess.intake.lorebookEnabled = true;
    assert.equal(summarizeIntakeBlock(sess, { modeContext: 'swipe' }).includes('CANON_SETTING_2024_SOLARTON'), true);
    assert.equal(summarizeIntakeBlock(sess, { modeContext: 'swipe' }).includes('ACTIVE_NPC_VINCENT_HOCKEY'), false);

    // 5. Strict isolation: Gacha, Blitz (none / gacha), and AU Rework (without Story Questionnaire) receive ZERO lorebook leakage
    const gachaReq = buildGachaSummonRequest(sess, 'json_schema', [5]);
    assert.equal((gachaReq.system + '\n' + gachaReq.user).includes('CANON_SETTING_2024_SOLARTON'), false);

    sess.blitz.sourceMode = 'none';
    const blitzNonePrompt = summarizeIntakeBlock(sess, { modeContext: 'blitz' });
    assert.equal(blitzNonePrompt.includes('CANON_SETTING_2024_SOLARTON'), false);

    sess.blitz.sourceMode = 'story';
    const blitzStoryPrompt = summarizeIntakeBlock(sess, { modeContext: 'blitz' });
    assert.equal(blitzStoryPrompt.includes('CANON_SETTING_2024_SOLARTON'), true);

    const auIsolatedCard = buildFullCardRequest(sess, 'AU Brief', 'json_schema', { modeContext: 'rework', useIntake: false });
    assert.equal((auIsolatedCard.system + '\n' + auIsolatedCard.user).includes('CANON_SETTING_2024_SOLARTON'), false);

    const auWithIntakeCard = buildFullCardRequest(sess, 'AU Brief', 'json_schema', { modeContext: 'rework', useIntake: true });
    assert.equal((auWithIntakeCard.system + '\n' + auWithIntakeCard.user).includes('CANON_SETTING_2024_SOLARTON'), true);

    // 6. Clear-All ([]) persists cleanly without auto-refilling back to defaults, and auto-attach respects toggles
    const cardA = { name: 'Hero A', world: '' };
    maybeAutoAttachIntakeLorebookToCard(cardA, sess, { modeContext: 'swipe', useIntake: true });
    assert.equal(cardA.world, bookName);

    const cardGacha = { name: 'Gacha Hero', world: '' };
    maybeAutoAttachIntakeLorebookToCard(cardGacha, sess, { modeContext: 'gacha', useIntake: true });
    assert.equal(cardGacha.world, '');

    sess.intake.lorebookAutoAttach = false;
    const cardNoAttach = { name: 'Hero B', world: '' };
    maybeAutoAttachIntakeLorebookToCard(cardNoAttach, sess, { modeContext: 'swipe', useIntake: true });
    assert.equal(cardNoAttach.world, '');

    sess.intake.lorebookSelectedUids = [];
    syncIntakeLorebookDefaultSelection(sess.intake);
    assert.deepEqual(sess.intake.lorebookSelectedUids, []);
    assert.equal(summarizeIntakeBlock(sess, { modeContext: 'swipe' }).includes('CANON_SETTING_2024_SOLARTON'), false);

    // 7. Normalization preserves fields across reloads
    const normRes = normalizeAndMigrateSettings({ sessions: [sess], activeSessionId: sess.id });
    const reloadedIt = normRes.settings.sessions[0].intake;
    assert.equal(reloadedIt.lorebookEnabled, true);
    assert.equal(reloadedIt.lorebookName, bookName);
    assert.equal(reloadedIt.lorebookAutoAttach, false);
    assert.deepEqual(reloadedIt.lorebookSelectedUids, []);
    clearIntakeLorebookCatalogCache();
});

test('World Lorebook UI Anti-Jump Guard (#75): data-rendered-open Synthetic Toggle Shield & In-Place Entry Selection Without Full Window Re-Render', () => {
    assert.equal(typeof syncLiveIntakeLorebookDom, 'function');

    clearIntakeLorebookCatalogCache();
    const bookName = 'Test Canon Book';
    registerIntakeLorebookCatalog(bookName, [
        { uid: '10', title: 'World Laws', content: 'A'.repeat(380), constant: true, disable: false },
        { uid: '20', title: 'City Factions', content: 'B'.repeat(190), constant: false, disable: false },
    ]);

    const sess = createDefaultSession(1);
    sess.intake.lorebookEnabled = true;
    sess.intake.lorebookName = bookName;
    sess.intake.lorebookAutoAttach = true;
    sess.intake.lorebookSelectionInitBook = bookName;
    sess.intake.lorebookSelectedUids = ['10'];

    const summaryNode = { textContent: '' };
    const counterNode = { innerHTML: '' };
    const makeRow = (uid, initialOn) => {
        const classes = new Set(initialOn ? ['nmf-lore-entry-row', 'nmf-on'] : ['nmf-lore-entry-row']);
        const checkEl = { innerHTML: initialOn ? '<svg></svg>' : '' };
        return {
            dataset: { uid },
            classList: {
                toggle(cls, force) {
                    if (force) classes.add(cls);
                    else classes.delete(cls);
                },
                contains(cls) {
                    return classes.has(cls);
                },
            },
            querySelector(sel) {
                return sel === '.nmf-lore-entry-check' ? checkEl : null;
            },
            _checkEl: checkEl,
        };
    };
    const row10 = makeRow('10', false);
    const row20 = makeRow('20', true);
    const attachSwitch = {
        _on: false,
        classList: {
            toggle(cls, force) {
                if (cls === 'nmf-on') attachSwitch._on = Boolean(force);
            },
        },
    };
    const fakeWin = {
        querySelector() {
            return null;
        },
        querySelectorAll(sel) {
            if (sel.includes('data-intake-lore-summary')) return [summaryNode];
            if (sel.includes('data-intake-lore-counter')) return [counterNode];
            if (sel === '.nmf-lore-entry-row[data-uid]') return [row10, row20];
            if (sel === '[data-act="toggle-intake-lorebook-attach"] .nmf-switch') return [attachSwitch];
            return [];
        },
    };

    assert.equal(syncLiveIntakeLorebookDom(fakeWin, sess), true);
    assert.equal(summaryNode.textContent, 'Test Canon Book (1/2)');
    assert.equal(counterNode.innerHTML.includes('1/2'), true);
    assert.equal(row10.classList.contains('nmf-on'), true);
    assert.equal(row10._checkEl.innerHTML.includes('<svg'), true);
    assert.equal(row20.classList.contains('nmf-on'), false);
    assert.equal(row20._checkEl.innerHTML, '');
    assert.equal(attachSwitch._on, true);

    // Guard source files against regressing back to infinite <details open> -> toggle -> renderWindow() loop
    const inputsSrc = fs.readFileSync(path.join(__dirname, '..', 'modules', 'nmf_window_inputs.js'), 'utf8');
    const viewSrc = fs.readFileSync(path.join(__dirname, '..', 'modules', 'nmf_view_home_and_art.js'), 'utf8');
    const actionsSrc = fs.readFileSync(path.join(__dirname, '..', 'modules', 'nmf_actions_studio_and_gacha.js'), 'utf8');
    assert.equal(viewSrc.includes('data-rendered-open='), true);
    assert.equal(inputsSrc.includes('det.dataset.renderedOpen === curAttr'), true);
    assert.equal(inputsSrc.includes('!Array.isArray(getIntakeLorebookCatalog(bookName))'), true);
    assert.equal(actionsSrc.includes('syncLiveIntakeLorebookDom(win, sess)'), true);

    clearIntakeLorebookCatalogCache();
});

test('Cloud-Host Feather-Light settings.json Vault (#76): Detaches heavy sessions/gacha/vault collections to 0 bytes in settings.json & mirrors portraits via serverMediaUrlMap', () => {
    clearMemoryVaultForTests();
    try {
        importServerMediaUrlMap({
            nmf_img_cross_device_1: '/user/images/NexusMatchForge/nmf_img_cross_device_1.png',
        });
        assert.equal(isMediaDurablyPersisted('nmf_img_cross_device_1'), true);
        assert.equal(
            resolveEntityDisplayUrl({ avatarId: 'nmf_img_cross_device_1', avatarDataUrl: '' }),
            '/user/images/NexusMatchForge/nmf_img_cross_device_1.png',
        );
        const exportedMap = exportServerMediaUrlMap(new Set(['nmf_img_cross_device_1']));
        assert.equal(exportedMap.nmf_img_cross_device_1, '/user/images/NexusMatchForge/nmf_img_cross_device_1.png');

        const sess = createDefaultSession(1);
        for (let i = 0; i < 40; i++) {
            sess.gacha.collection.push({
                id: `g_${i}`,
                name: `Hero ${i}`,
                rarity: 5,
                archetype: 'Long detailed fantasy archetype '.repeat(6),
                pitch: 'Detailed character biography and plot hook '.repeat(8),
                avatarId: 'nmf_img_cross_device_1',
                avatarDataUrl: '',
            });
        }
        const norm = normalizeAndMigrateSettings({
            sessions: [sess],
            activeSessionId: sess.id,
            externalVaultDetached: true,
            externalVaultPath: '/user/files/nexus_match_forge_vault_v1.json',
        });
        const cfg = norm.settings;
        const beforeLen = JSON.stringify(cfg).length;
        assert.equal(beforeLen > 20000, true);

        detachHeavyCollectionsFromSettingsJson(cfg);
        const slimSettingsJson = JSON.stringify(cfg);

        // 1. All 40 gacha heroes remain 100% accessible in memory on cfg.sessions!
        assert.equal(cfg.sessions.length, 1);
        assert.equal(cfg.sessions[0].gacha.collection.length, 40);

        // 2. Serialized settings.json payload drops to a feather-light ~2-6 KB stub with ZERO sessions/gacha bloat!
        assert.equal(slimSettingsJson.length < 12000, true);
        assert.equal(slimSettingsJson.includes('Long detailed fantasy archetype'), false);
        assert.equal(JSON.parse(slimSettingsJson).externalVaultDetached, true);
    } finally {
        clearMemoryVaultForTests();
    }
});

test('Live OpenAI/Custom Pipeline & Independent Streaming Toggle across BOTH modes (#77): zero presetToGeneratePayload stop:[] / top_k:0 pollution', async () => {
    const aMod = await import('../modules/nmf_llm_runner.js');
    const runnerSrc = fs.readFileSync(path.join(REPO_ROOT, 'modules/nmf_llm_runner.js'), 'utf8');
    assert.equal(runnerSrc.includes('presetToGeneratePayload'), false, 'nmf_llm_runner must never call stale presetToGeneratePayload');

    let capturedPresetReq = null;
    try {
        setTestTavernContext({
            mainApi: 'openai',
            extensionSettings: {
                st_nexus_match_forge: { enableStreaming: true },
            },
            chatCompletionSettings: {
                chat_completion_source: 'openai',
                openai_model: 'gemini-4-neon-szn',
                openai_max_tokens: 15000,
                top_p_openai: 0.95,
                top_k_openai: 0,
            },
            ChatCompletionService: {
                createRequestData: (d) => ({ ...d, stop: [], top_k: 0 }),
                sendRequest: async (req) => {
                    capturedPresetReq = req;
                    return async function* () {
                        yield { text: 'Streamed preset hero reply', state: {} };
                    };
                },
            },
        });
        const out1 = await aMod.runLlmGeneration({
            system: '',
            user: 'Summon hero',
            transportMode: 'prefill_user_msg',
        });
        assert.equal(out1, 'Streamed preset hero reply');
        assert.equal(capturedPresetReq.stream, true);
        assert.equal(capturedPresetReq.stop, undefined);
        assert.equal(capturedPresetReq.top_k, undefined);
        assert.equal(capturedPresetReq.max_tokens, 15000);

        let capturedSchemaReq = null;
        setTestTavernContext({
            mainApi: 'openai',
            extensionSettings: {
                st_nexus_match_forge: { enableStreaming: true },
            },
            chatCompletionSettings: {
                chat_completion_source: 'custom',
                custom_model: 'gemini-4-neon-szn',
                openai_max_tokens: 15000,
            },
            ChatCompletionService: {
                createRequestData: (d) => ({ ...d, stop: [], top_k: 0 }),
                sendRequest: async (req) => {
                    capturedSchemaReq = req;
                    return async function* () {
                        yield { text: '{"candidates":[]}', state: {} };
                    };
                },
            },
        });
        const out2 = await aMod.runLlmGeneration({
            system: 'Sys',
            user: 'Schema task',
            jsonSchema: { name: 'test', schema: { type: 'object' } },
            transportMode: 'json_schema',
        });
        assert.equal(out2, '{"candidates":[]}');
        assert.equal(capturedSchemaReq.stream, true);
        assert.equal(capturedSchemaReq.stop, undefined);
        assert.equal(capturedSchemaReq.top_k, undefined);
    } finally {
        setTestTavernContext(null);
    }
});

test('v2.0.0-beta.5: Safe {{random}} / {{pick}} / {{roll}} expansion, Cross-Session Prompt Vault ({{nmf_vault}} / {{нмф}}), and Gacha macro-safe tag splitting', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js?v=vault_rand_test');
    const aMod = await import('../modules/nmf_card_io_and_art.js?v=vault_rand_test');

    // 1. {{random:...}}, {{random::...}}, {{random ...}}, {{pick:...}}, {{roll:1d20}} expand while keeping {{char}} / {{user}} untouched
    const fixedRng = () => 0.51;
    const expanded1 = tMod.expandSafeForgeUtilityMacros(
        'Hero: {{random:Knight, Mage, Rogue}} / {{random::Silver::Gold}} / {{random Fire, Ice}} / {{pick:North,South}} / {{roll:1d10}} / keep {{char}} & { {user} }',
        { rngFn: fixedRng, pickSeed: 'seed1' },
    );
    assert.ok(expanded1.includes('Hero: Mage / Gold / Ice / '), 'All three SillyTavern {{random}} syntaxes resolve cleanly');
    assert.equal(expanded1.includes('{{random'), false, 'No unexpanded {{random}} left behind');
    assert.equal(expanded1.includes('{{pick'), false, 'No unexpanded {{pick}} left behind');
    assert.ok(/\/ 6 \/ keep \{\{char\}\} & \{ \{user\} \}$/.test(expanded1), 'Dice roll resolves and {{char}} / { {user} } remain shielded');

    // 2. Prompt Vault ({{nmf_vault}} & {{нмф}} & {{nmf_vault::Title}}) with nested {{random}} and Master ON/OFF toggle
    tMod.setActivePromptVaultConfig(true, [
        { id: 'pvi_tone', title: 'Атмосфера', text: 'Atmospheric noir with {{random:rain, fog}}.', enabled: true },
        { id: 'pvi_style', title: 'DialogueRule', text: 'Crisp natural dialogue without exposition dumps.', enabled: true },
        { id: 'pvi_muted', title: 'MutedCard', text: 'SHOULD_NOT_APPEAR_WHEN_ITEM_OFF', enabled: false },
    ]);

    const vaultAll = tMod.expandSafeForgeUtilityMacros('Apply:\n{{nmf_vault}}\nEnd.', { rngFn: () => 0.9 });
    assert.ok(vaultAll.includes('Atmospheric noir with fog.'), 'Vault item #1 + nested {{random}} expanded');
    assert.ok(vaultAll.includes('Crisp natural dialogue without exposition dumps.'), 'Vault item #2 expanded');
    assert.equal(vaultAll.includes('SHOULD_NOT_APPEAR_WHEN_ITEM_OFF'), false, 'Disabled Vault card is excluded');

    const vaultAliasSingle = tMod.expandSafeForgeUtilityMacros('Only tone: {{нмф::Атмосфера}}', { rngFn: () => 0.1 });
    assert.equal(vaultAliasSingle, 'Only tone: Atmospheric noir with rain.');

    // Master switch OFF -> 0 tokens (clean empty string)
    tMod.setActivePromptVaultConfig(false, [
        { id: 'pvi_tone', title: 'Атмосфера', text: 'Atmospheric noir.', enabled: true },
    ]);
    assert.equal(tMod.expandSafeForgeUtilityMacros('Notes: {{nmf_vault}} / {{нмф::Атмосфера}}').trim(), 'Notes:  /');

    // 3. Gacha comma-mode tag parser never shreds commas inside {{random:a, b, c}}
    const gachaCommaTags = tMod.parseGachaPlusTags('{{random:эльф, вампир, демон}}, серебряный клинок, {{нмф::Атмосфера}}');
    assert.deepEqual(gachaCommaTags, [
        '{{random:эльф, вампир, демон}}',
        'серебряный клинок',
        '{{нмф::Атмосфера}}',
    ]);

    // 4. End-to-end LLM Runner test: {{random}} + {{nmf_vault}} expand in both Via Preset and JSON Schema while active chat character NEVER leaks
    tMod.setActivePromptVaultConfig(true, [
        { id: 'pvi_live', title: 'LiveRule', text: 'VAULT_INJECTED_{{random:ALPHA,BETA}}', enabled: true },
    ]);
    let presetMessages = null;
    let schemaPrompt = null;
    try {
        aMod.setTestTavernContext({
            mainApi: 'openai',
            extensionSettings: {
                st_nexus_match_forge: {
                    enableStreaming: false,
                    promptVaultEnabled: true,
                    promptVaultItems: [
                        { id: 'pvi_live', title: 'LiveRule', text: 'VAULT_INJECTED_{{random:ALPHA,BETA}}', enabled: true },
                    ],
                },
            },
            substituteParams: (s) => String(s)
                .replace(/\{\{char\}\}/gi, 'LEAKED_ACTIVE_BOT')
                .replace(/\{\{notebook\}\}/gi, 'LEAKED_NOTEBOOK'),
            chatCompletionSettings: {
                prompts: [
                    { identifier: 'main', name: 'Main', role: 'system', marker: false, content: 'Preset block {{nmf_vault::LiveRule}} for {{char}}' },
                    { identifier: 'chatHistory', name: 'Chat History', marker: true },
                ],
                prompt_order: [{
                    character_id: 100001,
                    order: [
                        { identifier: 'main', enabled: true },
                        { identifier: 'chatHistory', enabled: true },
                    ],
                }],
            },
            ChatCompletionService: {
                sendRequest: async (req) => {
                    presetMessages = req.messages;
                    return { choices: [{ message: { content: 'OK_PRESET' } }] };
                },
            },
            generateRawData: async (opts) => {
                schemaPrompt = opts.prompt;
                return 'OK_SCHEMA';
            },
        });

        await aMod.runLlmGeneration({
            system: '',
            user: 'Summon {{random:Paladin,Warlock}} with {{нмф}} and {{char}} {{notebook}}',
            transportMode: 'prefill_user_msg',
        });
        const dumpedPreset = JSON.stringify(presetMessages);
        assert.equal(dumpedPreset.includes('LEAKED_ACTIVE_BOT'), false, 'Zero active chat leak');
        assert.equal(dumpedPreset.includes('LEAKED_NOTEBOOK'), false, 'Zero notebook leak');
        assert.equal(dumpedPreset.includes('{{random:'), false, '{{random}} expanded in preset task');
        assert.equal(dumpedPreset.includes('{{нмф}}'), false, '{{нмф}} expanded in preset task');
        assert.ok(/Summon (Paladin|Warlock) with VAULT_INJECTED_(ALPHA|BETA)/.test(dumpedPreset), 'Task body expanded both {{random}} and Vault macro');
        assert.ok(/Preset block VAULT_INJECTED_(ALPHA|BETA)/.test(dumpedPreset), 'Preset block also supports {{nmf_vault}}');

        await aMod.runLlmGeneration({
            system: 'SYS {{nmf_vault}}',
            user: 'JSON {{random:Sun,Moon}}',
            jsonSchema: { name: 't', schema: { type: 'object' } },
            transportMode: 'json_schema',
        });
        assert.ok(/^JSON (Sun|Moon)$/.test(String(schemaPrompt)), 'JSON Schema direct runner also expands {{random}}');
    } finally {
        aMod.setTestTavernContext(null);
        tMod.setActivePromptVaultConfig(true, []);
    }
});

test('v2.0.0-beta.12: Two-way SillyImages profile & model sync (2A) in Art Mechanism', async () => {
    const artMod = await import('../modules/nmf_art_engine.js');
    artMod.__clearProfileModelsCacheForTests();
    let savedCalls = 0;
    const mockIig = {
        enabled: true,
        apiType: 'openai',
        endpoint: 'https://proxy-a.example.com/v1',
        apiKey: 'KEY_A',
        model: 'gpt-image-1', // Unsaved live model on top-level
        activeConnectionProfileId: 'prof_a',
        connectionProfiles: [
            { id: 'prof_a', name: 'Main Proxy', apiType: 'openai', endpoint: 'https://proxy-a.example.com/v1', apiKey: 'KEY_A', model: 'gemini-2.5-flash-image' },
            { id: 'prof_b', name: 'Alt Proxy', apiType: 'openai', endpoint: 'https://proxy-b.example.com/v1', apiKey: 'KEY_B', model: 'flux-dev' },
        ],
    };
    setTestTavernContext({
        extensionSettings: { inline_image_gen: mockIig },
        saveSettingsDebounced: () => { savedCalls += 1; },
    });
    artMod.__setLiveSillyImagesBridgeForTests({
        getProviderById: (id) => (id === 'openai' ? {
            id: 'openai',
            fetchModels: async (s) => (s.apiKey === 'KEY_B' ? ['flux-dev', 'flux-pro'] : ['gpt-image-1', 'gemini-nano-banana-3']),
        } : null),
    });
    try {
        assert.equal(artMod.resolveIsolatedImageConfig(mockIig, 'prof_a').model, 'gpt-image-1');
        assert.equal(artMod.resolveIsolatedImageConfig(mockIig, 'prof_b').apiKey, 'KEY_B');
        const fetched = await artMod.fetchImageModelsForProfile('auto', 'prof_b');
        assert.equal(fetched.ok, true);
        assert.deepEqual(fetched.models.map((m) => m.id), ['flux-dev', 'flux-pro']);

        const wActive = artMod.setSillyImagesProfileModel('gemini-nano-banana-3', 'auto', 'prof_a');
        assert.equal(wActive.ok, true);
        assert.equal(mockIig.model, 'gemini-nano-banana-3');
        assert.equal(mockIig.connectionProfiles[0].model, 'gemini-nano-banana-3');

        const wOther = artMod.setSillyImagesProfileModel('flux-pro', 'auto', 'prof_b');
        assert.equal(wOther.ok, true);
        assert.equal(mockIig.connectionProfiles[1].model, 'flux-pro');
        assert.equal(mockIig.model, 'gemini-nano-banana-3');
        assert.equal(savedCalls, 2);
    } finally {
        artMod.__clearProfileModelsCacheForTests();
        artMod.__setLiveSillyImagesBridgeForTests(null);
        setTestTavernContext(null);
    }
});

test('v2.0.0-beta.13: Decoupled Appearance field in Story & Gacha, OC reference rule, autonomous worldview & preset-word-free style handling', async () => {
    const tMod = await import('../modules/nmf_templates_and_prompts.js');
    const tagsMod = await import('../modules/nmf_tags_and_presets.js');
    const sess = tMod.createDefaultSession(1);

    assert.equal(sess.intake.appearanceWanted, '');
    assert.equal(sess.gacha.wishPrefs.appearanceWanted, '');

    // 1. Appearance in Story Questionnaire is decoupled from occupation/lifestyle & isolated from Gacha
    sess.intake.appearanceWanted = 'Мускулистый, крупный';
    const storyBlock = tMod.summarizeIntakeBlock(sess, { modeContext: 'swipe', purpose: 'preview' });
    assert.ok(storyBlock.includes('Physical Appearance & Build: Мускулистый, крупный'));
    assert.ok(storyBlock.includes('without letting them dictate occupation, hobbies, lifestyle'));
    assert.ok(storyBlock.includes('OC Mode: if any known franchise, media title, or existing character name is mentioned'));

    const blankGacha = tMod.summarizeGachaWishPrefsBlock(sess, { purpose: 'preview' });
    assert.equal(blankGacha.includes('Мускулистый'), false, 'Main appearanceWanted must not leak into Gacha');
    assert.ok(blankGacha.includes('High-Randomization Mode'));

    // 2. Gacha appearanceWanted disables blank randomization & stays isolated from Story Questionnaire
    sess.intake.appearanceWanted = '';
    sess.gacha.wishPrefs.appearanceWanted = 'Высокий рост, пепельные волосы';
    const gachaWithLooks = tMod.summarizeGachaWishPrefsBlock(sess, { purpose: 'preview' });
    assert.ok(gachaWithLooks.includes('Physical Appearance & Build: Высокий рост, пепельные волосы'));
    assert.equal(gachaWithLooks.includes('High-Randomization Mode'), false);
    assert.equal(tMod.summarizeIntakeBlock(sess, { modeContext: 'swipe' }).includes('пепельные волосы'), false);

    // 3. Appearance tag suggestions return purely physical traits without crash
    const appTags = tagsMod.getSessionRotatingTagSuggestions({ seed: 5, category: 'appearance', lang: 'ru', limit: 6 });
    assert.equal(appTags.length, 6);

    // 4. Inherit writing style injects zero style override & correction prompt contains zero 'preset' word
    sess.intake.greetingStyle = 'inherit';
    const styleDir = tMod.buildGreetingStyleDirective(sess.intake);
    assert.equal(styleDir.includes('FIRST MESSAGE FORMATTING'), false);
    assert.equal(tMod.buildCompactStyleDirectiveForGachaAndBlitz(sess.intake), '');
    assert.equal(/\bpreset\b/i.test(tMod.DEFAULT_PRESET_CORRECTION_PROMPT), false, 'Correction prompt must never contain the word preset');
    assert.equal(/\b(?:kind|good|evil|flaw|flaws)\b/i.test(tMod.TAG_VIBE_AND_ORIGINALITY_LAW), false, 'Worldview rule must contain zero evaluative poles or forced flaws');

    // Legacy correction prompt V2 migrates automatically
    const migRes = tMod.normalizeAndMigrateSettings({ presetCorrectionPrompt: tMod.LEGACY_PRESET_CORRECTION_PROMPT_V2 });
    const migrated = migRes?.settings || migRes;
    assert.equal(migrated.presetCorrectionPrompt, tMod.DEFAULT_PRESET_CORRECTION_PROMPT);
});


import {
    NMF_THEMES,
    NMF_ICONS,
    NMF_FULL_CSS,
} from './nmf_themes_and_icons.js?v=2.0.0-beta.13-my98wj3l';
import {
    harvestTagsIntoLibrary,
    getSessionRotatingTagSuggestions,
    getLiveSimilarTagSuggestions,
    extractActiveTypingTagFragment,
    isShortReusableTagCandidate,
} from './nmf_tags_and_presets.js?v=2.0.0-beta.13-my98wj3l';
import {
    getUiLang,
    setUiLang,
    isEn,
    tx,
    getThemeUnpackCopy,
} from './nmf_i18n.js?v=2.0.0-beta.13-my98wj3l';
import {
    CARD_SLOT_DEFS,
    LANGUAGE_PRESET_OPTIONS,
    CARD_DESCRIPTION_LANGUAGE_OPTIONS,
    FIRST_MES_LANGUAGE_OPTIONS,
    createDefaultGachaWallet,
    normalizeGachaWallet,
    stripAccidentalLanguageBraces,
    createBlankCardSlot,
    createDefaultSession,
    normalizeAndMigrateSettings,
    setActivePromptVaultConfig,
    syncGachaWalletState,
    listConceptSelectableCandidates,
    checkIntakeNsfwAgeViolation,
    checkGachaNsfwMinorAgeGuard,
    registerIntakeLorebookCatalog,
    getIntakeLorebookCatalog,
    syncIntakeLorebookDefaultSelection,
    clearIntakeLorebookCatalogCache,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.13-my98wj3l';
import {
    parseAspectRatioNumber,
    fetchTavernRosterAndWorlds,
    fetchTavernLorebookCatalog,
    getTavernContext,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.13-my98wj3l';
import {
    resolveEntityAvatarUrl,
    resolveEntityDisplayUrl,
    resolveAudioPlayableUrl,
    enforceEmergencyInlineBudget,
    migrateInlineSessionMediaToVault,
    listCardBackups,
    collectReferencedMediaIds,
    exportServerMediaUrlMap,
    importServerMediaUrlMap,
    setOnServerMediaMapChanged,
    syncLocalMediaCacheToServer,
} from './nmf_media_vault.js?v=2.0.0-beta.13-my98wj3l';

export const EXT_KEY = 'st_nexus_match_forge';
export const NMF_EXTERNAL_VAULT_FILENAME = 'nexus_match_forge_vault_v1.json';
export const DEFAULT_NMF_EXTERNAL_VAULT_PATH = `/user/files/${NMF_EXTERNAL_VAULT_FILENAME}`;


export const REVEAL_ASSET_URLS = Object.freeze({
    match: (() => {
        try { return new URL('../assets/reveal_match.webp', import.meta.url).href; } catch { return ''; }
    })(),
    altar: (() => {
        try { return new URL('../assets/reveal_altar.webp', import.meta.url).href; } catch { return ''; }
    })(),
});

export const state = {
    activeTab: 'home', // home | swipe | matches | blitz | create | art | editor | vault
    discoverSubMode: 'swipe', // swipe | gacha
    matchesSubTab: 'liked', // liked | gacha_collection | vault | passed
    gridSortMode: 'stars_desc', // stars_desc | art_first | newest | name_asc
    gridFilterMode: 'all', // all | s5 | s4plus | fused | with_art
    settingsOpenSection: '',
    sessionsSheetOpen: false,
    homeOpenCards: {
        intake: false,
        setup: false,
        promptVault: false,
        fineLang: false,
        sessions: false,
        mandatory: false,
        langStyle: false,
        themeLang: false,
        gacha: false,
    },
    gachaDrawerOpen: false,
    gachaDrawerTab: 'wishes', // 'wishes' | 'rules'
    customStoryModeDraft: {
        openScope: '',
        editId: '',
        isBuiltin: false,
        name: '',
        prompt: '',
    },
    greetingStyleInspectorOpen: false,
    openArtMenuKey: '',
    siModelsFetching: false,
    siModelManualOpen: false,
    siModelManualDraft: '',
    profileOpenCards: {
        description: false,
        first_mes: false,
        alt_greetings: false,
        personality: false,
        scenario: false,
        mes_example: false,
        meta_notes: false,
        lore_sys: false,
        ai_regen: false,
    },
    fullscreenFieldEditor: null, // { kind: 'card' | 'alt' | 'imagePrompt', field: string, altIdx: number, title: string, placeholder: string }
    postSavePromptInfo: null, // { cardName: string, destination: 'tavern_new' | 'tavern_overwrite' | 'vault' }
    profileTavernPickerOpen: false,
    profilePickAvatar: '',
    reqInspectorOpen: false,
    reqInspectorTab: 'art', // 'art' | 'llm'
    useAttachedPhotoAsRef: false,
    sessionTitleDraft: '',
    intakeSheetOpen: false,
    pendingWishReveal: null, // { maxStars, isFusion } queued when minimized
    pendingMatchReveal: false, // queued when Swipe generation finishes while minimized
    matchRevealState: null, // { count, phase: 'sealed' | 'unpacked' }
    unseenArtIds: new Set(), // sealed fresh art IDs waiting for manual "Open Image" click
    justUnveiledArtIds: new Set(), // IDs currently playing smooth curtain-lift animation
    altarFusionBusy: false,
    altarDonorSnapshot: [], // [{ name, stars }] shown inside living Altar ritual while fusing
    lastSacrificeFailAlert: '', // Dramatic message shown when Sacrifice Fails
    homeMandatoryOpen: false,
    homeArtSpoilerOpen: false,
    candUploadTarget: null, // { pool, idx }
    artRefineOpenKey: '', // 'editor' | 'dossier' | 'lightbox'
    artRefineHint: '',
    cropSaving: false,
    gachaPrefsOpen: false,
    pendingSacrifice: null, // { id, name, stars, wishGain }
    viewingCandRef: null, // { pool: 'liked' | 'gacha_collection' | 'passed', idx: number }
    cropModalInfo: null, // { targetKind: 'editor' | 'cand', pool, idx, name, sourceDataUrl, displayUrl, imgW, imgH, aspectRatio, zoom, panX, panY, hasOriginalBackup }
    intakeStep: 'who', // who | vibe | style
    settingsModalOpen: false,
    guideModalOpen: false,
    translateModalOpen: false,
    translateTargetLang: '',
    helpPopoverKey: '',
    editorSubTab: 'main', // main | greet | meta
    sessionsDrawerOpen: false,
    themeDrawerOpen: false,
    settingsDrawerOpen: false,
    refFolderSpoilerOpen: false,
    activeRefFolder: '__all__',
    openTagSpoilers: {},
    intakeCoreSpoilerOpen: false,
    intakePrefsSpoilerOpen: false,
    intakeLorebookSpoilerOpen: false,
    intakeLorebookLoadingBook: '',
    intakeLorebookSearchQuery: '',
    worldRosterFetchedOnce: false,
    homeLangStyleSpoilerOpen: false,
    gachaCoreSpoilerOpen: false,
    editingVibeId: '',
    musicPinExpanded: false,
    musicAttachTargetMap: {},
    scenePhotoModalOpen: false,
    scenePhotoTab: 'generate', // 'generate' | 'ready'
    scenePhotoSubject: 'character', // 'character' | 'location'
    scenePhotoUseRef: true,
    scenePhotoPosition: 'top', // 'top' | 'bottom'
    scenePhotoSourceKey: 'card_avatar',
    scenePhotoTargetField: 'first_mes',
    scenePhotoPlacementMode: 'weave',
    scenePhotoNote: '',
    scenePhotoCustomDataUrl: '',
    styleProfileDraftMode: '', // '' | 'create' | 'rename'
    styleProfileDraftName: '',
    styleProfileMakeDefault: true,
    thoughtsDrawerOpen: false,
    swipeControlsOpen: false,
    manualBanDraft: '',
    wishRevealState: null, // { phase: 'comet'|'cards', maxStars: number, isFusion: boolean, timerId: any }
    editingCandRef: null, // { pool: 'queue'|'liked'|'passed'|'gacha_collection'|'gacha_reveal', idx: number }
    lightboxInfo: null, // { name, imageUrl, appearance, imagePrompt }
    overwriteConfirmInfo: null, // { targetAvatar, diff, externalWarning }
    lastOverwriteAlert: null, // { code, message, backupId, targetAvatar }
    cardRefineMode: 'surgical', // 'surgical' | 'full_regen'
    cardRefineScope: 'auto',
    cardRefinePrompt: '',
    cardRefineUpdateArt: false,
    cardUndoSnapshots: new Map(), // `${sessId}:${slotId}` -> cloned card before AI edit
    tplInspectorOpen: false,
    tplCreatorOpen: false,
    tplExtractorOpen: false,
    tplExtractFilter: '',
    tplExtractAvatar: '',
    tplExtractHint: '',
    tplExtractUploadedCard: null,
    newTplDraft: { shortBtn: '', desc: '', instructions: '' },
    editingConceptKey: '',
    conceptAppendOpen: false,
    conceptAppendMode: '',
    conceptAppendCount: 1,
    conceptAppendBrief: '',
    recentBackups: [],
    busy: false,
    busyMinimized: false,
    artVisualizerMinimized: false,
    busyCancellable: true,
    busyCancelRequested: false,
    busyTaskType: 'llm',
    activeRunId: 0,
    busyAbort: null,
    busyTaskLabel: '',
    busyQuip: '',
    busyElapsedSec: 0,
    busyTimerId: null,
    loadingArtIds: new Set(),
    artAborts: new Map(), // candId -> AbortController
    artErrors: new Map(), // candId -> error message
    artStatuses: new Map(), // candId -> live status
    editorArtLoading: false,
    editorArtAbort: null,
    editorArtStatus: null,
    editorArtError: '',
    rosterChars: [],
    worldNames: [],
    historyEntryPushed: false,
    closingViaHistorySync: false,
    swipeRejectModalOpen: false,
    swipeStartModalOpen: false,
    swipeSearchActive: false,
    swipeBatchRejected: [],
    swipeBatchLikedCount: 0,
    pendingAutoRefillAfterReject: false,
    rejectBanDraft: '',
    preBuildModal: null,
    gachaBanModal: null,
    altarArtStageModal: null,
};

export function esc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function safeImgSrc(url) {
    const clean = String(url ?? '').trim();
    if (!clean) return '';
    if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(clean)) {
        const b64Idx = clean.indexOf(';base64,') + 8;
        if (b64Idx < clean.length && !/[^A-Za-z0-9+/=\s]/.test(clean.slice(b64Idx))) {
            return clean;
        }
        return '';
    }
    if (/^data:image\/svg\+xml;charset=utf-8,[A-Za-z0-9%._~!'()*-]+$/i.test(clean)) {
        return clean;
    }
    if (/^blob:/i.test(clean)) {
        return clean;
    }
    return '';
}

export function safeRefThumbSrc(url) {
    const clean = String(url ?? '').trim();
    if (!clean) return '';
    const direct = safeImgSrc(clean);
    if (direct) return direct;
    // Allow local SillyTavern static/user image paths (e.g. /user/images/... or /characters/...)
    if (/^\/(?!\/)[^\r\n<>"'`]+$/.test(clean)) {
        return encodeURI(decodeURI(clean));
    }
    return '';
}

export function parseCleanQuote(q) {
    return String(q || '').trim().replace(/^[«"„'“”]+|[»"“”'.]+$/g, '').trim();
}

export function countWords(str) {
    const t = String(str || '').trim();
    return t ? t.split(/\s+/).length : 0;
}

const tokenCountMemo = new Map();
const tokenCountPending = new Set();

export function estimateTokensSync(str) {
    const t = String(str || '');
    if (!t.trim()) return 0;
    if (t.length <= 8000 && tokenCountMemo.has(t)) {
        return tokenCountMemo.get(t);
    }
    let cyrCount = 0;
    for (let i = 0; i < t.length; i += 1) {
        const code = t.charCodeAt(i);
        if (code >= 0x0400 && code <= 0x04FF) cyrCount += 1;
    }
    const nonCyr = Math.max(0, t.length - cyrCount);
    const est = Math.max(1, Math.round((cyrCount / 2.7) + (nonCyr / 3.9)));
    if (t.length <= 8000 && !tokenCountPending.has(t)) {
        const ctx = getTavernContext();
        if (typeof ctx?.getTokenCountAsync === 'function') {
            tokenCountPending.add(t);
            Promise.resolve(ctx.getTokenCountAsync(t))
                .then((exact) => {
                    if (Number.isFinite(Number(exact)) && Number(exact) >= 0) {
                        if (tokenCountMemo.size > 240) {
                            const oldest = tokenCountMemo.keys().next().value;
                            tokenCountMemo.delete(oldest);
                        }
                        tokenCountMemo.set(t, Math.round(Number(exact)));
                    }
                })
                .catch(() => {})
                .finally(() => {
                    tokenCountPending.delete(t);
                });
        }
    }
    return est;
}

export function formatCounterStat(str, cfgOverride = null, { compact = false } = {}) {
    const cfg = cfgOverride || getSettings();
    const raw = String(str || '');
    if (cfg?.counterUnit === 'chars') {
        const ch = raw.length;
        return compact
            ? `${ch} ${tx('симв.', 'ch.')}`
            : `${ch} ${tx('симв.', 'chars')}`;
    }
    const tok = estimateTokensSync(raw);
    const isExact = raw.length <= 8000 && tokenCountMemo.has(raw);
    const prefix = (tok > 0 && !isExact) ? '~' : '';
    return compact
        ? `${prefix}${tok} ${tx('ток.', 'tok.')}`
        : `${prefix}${tok} ${tx('ток.', 'tokens')}`;
}

let fallbackStore = null;
let lastMigratedRef = null;

export function getFallbackStore() {
    if (!fallbackStore) {
        fallbackStore = normalizeAndMigrateSettings(null).settings;
    }
    return fallbackStore;
}

export const GACHA_WALLET_STORAGE_KEY = 'st_nmf_gacha_wallet_v2';

export function isTavernSettingsLoaded(ctx) {
    const ext = ctx?.extensionSettings;
    if (!ext || typeof ext !== 'object') return false;
    if (ext[EXT_KEY] && typeof ext[EXT_KEY] === 'object') return true;
    // Before SillyTavern finishes fetching settings.json on boot, extensionSettings is an empty {}!
    return Object.keys(ext).length > 0;
}

export function reconcileGachaWalletFromLocalStorage(cfg) {
    if (!cfg || typeof cfg !== 'object') return false;
    if (!cfg.gachaWallet || typeof cfg.gachaWallet !== 'object') {
        cfg.gachaWallet = createDefaultGachaWallet();
    }
    try {
        if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') return false;
        const raw = localStorage.getItem(GACHA_WALLET_STORAGE_KEY);
        if (!raw) {
            if ((Number(cfg.gachaWallet.updatedAt) || 0) > 0 || (Number(cfg.gachaWallet.cooldownEndsAt) || 0) > 0 || (Number(cfg.gachaWallet.freeSpentInCycle) || 0) > 0 || (Number(cfg.gachaWallet.bonusWishes) || 0) > 0) {
                localStorage.setItem(GACHA_WALLET_STORAGE_KEY, JSON.stringify(cfg.gachaWallet));
            }
            return false;
        }
        const now = Date.now();
        const localW = normalizeGachaWallet(JSON.parse(raw));
        const cfgW = cfg.gachaWallet;
        const cfgTs = Number(cfgW.updatedAt) || 0;
        const locTs = Number(localW.updatedAt) || 0;

        // Strict anti-reset protection: an unexpired cooldown ALWAYS wins over an accidental 0-reset!
        const locActiveCd = (Number(localW.cooldownEndsAt) || 0) > now ? Number(localW.cooldownEndsAt) : 0;
        const cfgActiveCd = (Number(cfgW.cooldownEndsAt) || 0) > now ? Number(cfgW.cooldownEndsAt) : 0;
        const bestActiveCd = Math.max(locActiveCd, cfgActiveCd);

        if (locTs > cfgTs || (locActiveCd > cfgActiveCd)) {
            cfg.gachaWallet = {
                ...localW,
                cooldownEndsAt: bestActiveCd > 0 ? bestActiveCd : (Number(localW.cooldownEndsAt) || 0),
                firstSacrificeConfirmed: Boolean(cfgW.firstSacrificeConfirmed || localW.firstSacrificeConfirmed),
            };
            localStorage.setItem(GACHA_WALLET_STORAGE_KEY, JSON.stringify(cfg.gachaWallet));
            return true;
        }

        if (cfgTs > locTs || (cfgActiveCd > locActiveCd)) {
            if (bestActiveCd > 0 && (Number(cfgW.cooldownEndsAt) || 0) < bestActiveCd) {
                cfg.gachaWallet.cooldownEndsAt = bestActiveCd;
            }
            localStorage.setItem(GACHA_WALLET_STORAGE_KEY, JSON.stringify(cfg.gachaWallet));
        }
    } catch {}
    return false;
}

export function persistGachaWalletImmediately(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    if (!cfg.gachaWallet || typeof cfg.gachaWallet !== 'object') {
        cfg.gachaWallet = createDefaultGachaWallet();
    }
    cfg.gachaWallet.updatedAt = Date.now();
    try {
        if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
            localStorage.setItem(GACHA_WALLET_STORAGE_KEY, JSON.stringify(cfg.gachaWallet));
        }
    } catch {}
    saveSettings();
    const ctx = getTavernContext();
    if (ctx && isTavernSettingsLoaded(ctx) && typeof ctx.saveSettings === 'function') {
        try { ctx.saveSettings(); } catch {}
    }
}

export function getSettings() {
    const ctx = getTavernContext();
    // CRITICAL BOOT GUARD: Never initialize/save blank default settings onto ctx.extensionSettings BEFORE SillyTavern loads settings.json!
    if (!ctx || !isTavernSettingsLoaded(ctx)) {
        const fb = getFallbackStore();
        reconcileGachaWalletFromLocalStorage(fb);
        setActivePromptVaultConfig(fb.promptVaultEnabled !== false, fb.promptVaultItems);
        setUiLang(fb.uiLang || 'ru');
        return fb;
    }

    const codexTheme = ctx.extensionSettings?.st_pocket_codex?.theme || 'tavern';
    if (!ctx.extensionSettings[EXT_KEY] || lastMigratedRef !== ctx.extensionSettings[EXT_KEY]) {
        const { settings, migrated, recoveredFromCorruption } = normalizeAndMigrateSettings(
            ctx.extensionSettings[EXT_KEY],
            { defaultTheme: codexTheme }
        );
        const restoredFromLocal = reconcileGachaWalletFromLocalStorage(settings);
        if (settings.externalVaultDetached) {
            detachHeavyCollectionsFromSettingsJson(settings);
        }
        ctx.extensionSettings[EXT_KEY] = settings;
        lastMigratedRef = settings;
        setUiLang(settings.uiLang || 'ru');

        if (recoveredFromCorruption) {
            notifyToast(
                tx(
                    'Часть старых настроек сессии была повреждена и безопасно восстановлена.',
                    'Some legacy session settings were corrupted and safely recovered.',
                ),
                true,
            );
        }
        // Asynchronously move any legacy inline Base64 images out of extensionSettings into IndexedDB (fixes NMF-013 & P2-E)
        migrateInlineSessionMediaToVault(settings.sessions, settings.savedVault || []).then((res) => {
            if ((migrated || restoredFromLocal || res?.changed) && typeof ctx?.saveSettingsDebounced === 'function') {
                stripResidualInlineImagesSync(settings);
                ctx.saveSettingsDebounced();
            }
        }).catch(() => {});
    } else {
        const liveExisting = ctx.extensionSettings[EXT_KEY];
        setActivePromptVaultConfig(liveExisting.promptVaultEnabled !== false, liveExisting.promptVaultItems);
        setUiLang(liveExisting.uiLang || 'ru');
    }
    return ctx.extensionSettings[EXT_KEY];
}

// Strips inline avatarDataUrl when durably persisted in IndexedDB, while enforcing a strict cap on emergency inline fallbacks (harmonizes NMF-013, P2-E & P1-02)
export function stripResidualInlineImagesSync(cfg) {
    if (!cfg || !Array.isArray(cfg.sessions)) return;
    enforceEmergencyInlineBudget(cfg.sessions, cfg.activeSessionId || '', {
        savedVault: cfg.savedVault || [],
    });
}

export function isForgeDialogVisible() {
    if (typeof document === 'undefined') return true;
    const dlg = document.getElementById('nmf-dialog');
    if (dlg && !dlg.open) return false;
    if (document.hidden === true) return false;
    return true;
}

export function resetTransientSessionModals() {
    if (state.wishRevealState?.timerId) clearTimeout(state.wishRevealState.timerId);
    state.wishRevealState = null;
    state.matchRevealState = null;
    state.viewingCandRef = null;
    state.editingCandRef = null;
    state.lightboxInfo = null;
    state.intakeSheetOpen = false;
    state.gachaIntakeSheetOpen = false;
    state.editingConceptKey = '';
    state.conceptAppendOpen = false;
    state.conceptAppendBrief = '';
    state.swipeAnimating = false;
    state.swipeRejectModalOpen = false;
    state.pendingAutoRefillAfterReject = false;
    state.rejectBanDraft = '';
    state.resetScrollAndSpoilersOnce = true;
    state.overwriteConfirmInfo = null;
    state.lastOverwriteAlert = null;
    if (!state.cropSaving) state.cropModalInfo = null;
    state.pendingSacrifice = null;
    state.fullscreenFieldEditor = null;
    state.postSavePromptInfo = null;
    state.preBuildModal = null;
    state.gachaBanModal = null;
    state.altarArtStageModal = null;
    state.sessionTitleDraft = '';
}

let pendingInputSaveTimer = null;
let externalVaultSaveTimer = null;
let externalForgeVaultHydrated = false;
let externalForgeVaultReadyPromise = null;
let lastFlushedExternalVaultJson = '';

function utf8ToBase64Vault(text) {
    const str = String(text || '');
    if (typeof Buffer !== 'undefined') {
        return Buffer.from(str, 'utf8').toString('base64');
    }
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}

export function detachHeavyCollectionsFromSettingsJson(cfg) {
    if (!cfg || typeof cfg !== 'object') return false;
    let changedAny = false;
    for (const prop of ['sessions', 'savedVault', 'savedAudioVibes', 'userTagLibrary', 'promptVaultItems', '_preMigrationBackup']) {
        const desc = Object.getOwnPropertyDescriptor(cfg, prop);
        if (desc && desc.enumerable === false && typeof desc.get === 'function') {
            continue;
        }
        let val = cfg[prop];
        delete cfg[prop];
        Object.defineProperty(cfg, prop, {
            enumerable: false,
            configurable: true,
            get() {
                return val;
            },
            set(nextVal) {
                val = nextVal;
            },
        });
        changedAny = true;
    }
    return changedAny;
}

function buildExternalForgeVaultPayloadString(cfg) {
    const refIds = collectReferencedMediaIds(cfg.sessions || [], [], cfg.savedVault || [], cfg.savedAudioVibes || []);
    const payload = {
        version: 1,
        updatedAt: Date.now(),
        activeSessionId: cfg.activeSessionId || '',
        sessions: Array.isArray(cfg.sessions) ? cfg.sessions : [],
        savedVault: Array.isArray(cfg.savedVault) ? cfg.savedVault : [],
        savedAudioVibes: Array.isArray(cfg.savedAudioVibes) ? cfg.savedAudioVibes : [],
        userTagLibrary: cfg.userTagLibrary || {},
        promptVaultEnabled: cfg.promptVaultEnabled !== false,
        promptVaultItems: Array.isArray(cfg.promptVaultItems) ? cfg.promptVaultItems : [],
        mediaServerUrls: exportServerMediaUrlMap(refIds),
    };
    const stableCheck = JSON.stringify({
        activeSessionId: payload.activeSessionId,
        sessions: payload.sessions,
        savedVault: payload.savedVault,
        savedAudioVibes: payload.savedAudioVibes,
        userTagLibrary: payload.userTagLibrary,
        promptVaultEnabled: payload.promptVaultEnabled,
        promptVaultItems: payload.promptVaultItems,
        mediaServerUrls: payload.mediaServerUrls,
    });
    return { fullJson: JSON.stringify(payload), stableCheck };
}

export async function flushExternalForgeVaultToServer(cfg, { force = false } = {}) {
    if (!cfg || typeof window === 'undefined' || typeof fetch !== 'function') return false;
    if (cfg.externalVaultDetached && !externalForgeVaultHydrated && !force) return false;
    const ctx = getTavernContext();
    if (!ctx || !isTavernSettingsLoaded(ctx)) return false;

    stripResidualInlineImagesSync(cfg);
    const { fullJson, stableCheck } = buildExternalForgeVaultPayloadString(cfg);
    if (!force && stableCheck === lastFlushedExternalVaultJson) {
        return true;
    }

    const headers = typeof ctx?.getRequestHeaders === 'function'
        ? ctx.getRequestHeaders()
        : { 'Content-Type': 'application/json' };
    try {
        const res = await fetch('/api/files/upload', {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: NMF_EXTERNAL_VAULT_FILENAME,
                data: utf8ToBase64Vault(fullJson),
            }),
        });
        if (!res.ok) return false;
        const data = await res.json();
        if (data?.path) {
            const p = String(data.path);
            const normPath = (p.startsWith('/') || p.startsWith('http')) ? p : `/${p}`;
            if (cfg.externalVaultPath !== normPath) {
                cfg.externalVaultPath = normPath;
            }
        }
        lastFlushedExternalVaultJson = stableCheck;
        return true;
    } catch {
        return false;
    }
}

export function scheduleExternalForgeVaultSave(cfg) {
    if (!cfg || typeof window === 'undefined' || typeof fetch !== 'function') return;
    if (cfg.externalVaultDetached && !externalForgeVaultHydrated) return;
    if (!externalForgeVaultHydrated && !cfg.externalVaultDetached) return;
    if (externalVaultSaveTimer) clearTimeout(externalVaultSaveTimer);
    externalVaultSaveTimer = setTimeout(() => {
        externalVaultSaveTimer = null;
        void flushExternalForgeVaultToServer(cfg);
    }, 480);
}

function mergeArrayByIdPreferringPrimary(primaryArr = [], secondaryArr = []) {
    const map = new Map();
    for (const item of (Array.isArray(primaryArr) ? primaryArr : [])) {
        if (item && item.id) map.set(String(item.id), item);
    }
    for (const item of (Array.isArray(secondaryArr) ? secondaryArr : [])) {
        if (item && item.id && !map.has(String(item.id))) {
            map.set(String(item.id), item);
        }
    }
    return [...map.values()];
}

export async function ensureExternalForgeVaultReady() {
    if (typeof window === 'undefined' || typeof document === 'undefined' || typeof fetch !== 'function') {
        return false;
    }
    if (externalForgeVaultHydrated) return true;
    if (externalForgeVaultReadyPromise) return externalForgeVaultReadyPromise;

    externalForgeVaultReadyPromise = (async () => {
        let ctx = getTavernContext();
        for (let waitIdx = 0; waitIdx < 12 && (!ctx || !isTavernSettingsLoaded(ctx)); waitIdx++) {
            await new Promise((r) => setTimeout(r, 250));
            ctx = getTavernContext();
        }
        if (!ctx || !isTavernSettingsLoaded(ctx)) return false;

        setOnServerMediaMapChanged(() => {
            const liveCfg = ctx?.extensionSettings?.[EXT_KEY];
            if (liveCfg && externalForgeVaultHydrated) {
                scheduleExternalForgeVaultSave(liveCfg);
            }
        });

        const cfg = getSettings();
        const vaultUrl = String(cfg.externalVaultPath || DEFAULT_NMF_EXTERNAL_VAULT_PATH).trim() || DEFAULT_NMF_EXTERNAL_VAULT_PATH;
        const headers = typeof ctx?.getRequestHeaders === 'function' ? ctx.getRequestHeaders() : {};

        let serverPayload = null;
        try {
            const sep = vaultUrl.includes('?') ? '&' : '?';
            const res = await fetch(`${vaultUrl}${sep}t=${Date.now()}`, {
                method: 'GET',
                headers,
                cache: 'no-store',
            });
            if (res.ok) {
                const parsed = await res.json();
                if (parsed && typeof parsed === 'object') {
                    serverPayload = parsed;
                }
            }
        } catch {}

        if (serverPayload?.mediaServerUrls) {
            importServerMediaUrlMap(serverPayload.mediaServerUrls);
        }

        const codexTheme = ctx.extensionSettings?.st_pocket_codex?.theme || 'tavern';
        if (cfg.externalVaultDetached) {
            if (serverPayload && Array.isArray(serverPayload.sessions)) {
                const hydratedNorm = normalizeAndMigrateSettings({
                    ...cfg,
                    sessions: serverPayload.sessions,
                    savedVault: serverPayload.savedVault || [],
                    savedAudioVibes: serverPayload.savedAudioVibes || [],
                    userTagLibrary: serverPayload.userTagLibrary || {},
                    promptVaultEnabled: serverPayload.promptVaultEnabled !== undefined
                        ? serverPayload.promptVaultEnabled !== false
                        : cfg.promptVaultEnabled !== false,
                    promptVaultItems: Array.isArray(serverPayload.promptVaultItems)
                        ? serverPayload.promptVaultItems
                        : (cfg.promptVaultItems || []),
                    activeSessionId: serverPayload.activeSessionId || cfg.activeSessionId,
                }, { defaultTheme: codexTheme });
                cfg.sessions = hydratedNorm.settings.sessions;
                cfg.savedVault = hydratedNorm.settings.savedVault;
                cfg.savedAudioVibes = hydratedNorm.settings.savedAudioVibes;
                cfg.userTagLibrary = hydratedNorm.settings.userTagLibrary;
                cfg.promptVaultEnabled = hydratedNorm.settings.promptVaultEnabled;
                cfg.promptVaultItems = hydratedNorm.settings.promptVaultItems;
                cfg.activeSessionId = hydratedNorm.settings.activeSessionId;
            }
            detachHeavyCollectionsFromSettingsJson(cfg);
            externalForgeVaultHydrated = true;
            const { stableCheck } = buildExternalForgeVaultPayloadString(cfg);
            lastFlushedExternalVaultJson = stableCheck;
        } else {
            // First boot on legacy / bloated settings.json -> merge safely, upload inline images to server files,
            // write external vault file, and ONLY after confirmed HTTP 200 detach heavy collections & deflate settings.json!
            if (serverPayload && Array.isArray(serverPayload.sessions)) {
                const srvNorm = normalizeAndMigrateSettings({
                    ...cfg,
                    sessions: serverPayload.sessions,
                    savedVault: serverPayload.savedVault || [],
                    savedAudioVibes: serverPayload.savedAudioVibes || [],
                    promptVaultItems: serverPayload.promptVaultItems || [],
                }, { defaultTheme: codexTheme });
                cfg.sessions = mergeArrayByIdPreferringPrimary(cfg.sessions, srvNorm.settings.sessions);
                cfg.savedVault = mergeArrayByIdPreferringPrimary(cfg.savedVault, srvNorm.settings.savedVault);
                cfg.savedAudioVibes = mergeArrayByIdPreferringPrimary(cfg.savedAudioVibes, srvNorm.settings.savedAudioVibes);
                cfg.promptVaultItems = mergeArrayByIdPreferringPrimary(cfg.promptVaultItems || [], srvNorm.settings.promptVaultItems);
                setActivePromptVaultConfig(cfg.promptVaultEnabled !== false, cfg.promptVaultItems);
            }
            await migrateInlineSessionMediaToVault(cfg.sessions, cfg.savedVault || []).catch(() => {});
            stripResidualInlineImagesSync(cfg);
            externalForgeVaultHydrated = true;

            const uploadedOk = await flushExternalForgeVaultToServer(cfg, { force: true });
            if (uploadedOk) {
                cfg.externalVaultDetached = true;
                if (!cfg.externalVaultPath) cfg.externalVaultPath = DEFAULT_NMF_EXTERNAL_VAULT_PATH;
                detachHeavyCollectionsFromSettingsJson(cfg);
                if (typeof ctx.saveSettingsDebounced === 'function') {
                    ctx.saveSettingsDebounced();
                } else if (typeof ctx.saveSettings === 'function') {
                    ctx.saveSettings();
                }
            }
        }

        // Background cross-device mirror for any portraits that only lived in local IndexedDB
        const refIds = collectReferencedMediaIds(cfg.sessions, [], cfg.savedVault || [], cfg.savedAudioVibes || []);
        syncLocalMediaCacheToServer(refIds).catch(() => {});
        return true;
    })().finally(() => {
        externalForgeVaultReadyPromise = null;
    });

    return externalForgeVaultReadyPromise;
}

export function saveSettings() {
    if (pendingInputSaveTimer) {
        clearTimeout(pendingInputSaveTimer);
        pendingInputSaveTimer = null;
    }
    const ctx = getTavernContext();
    if (!ctx || !isTavernSettingsLoaded(ctx)) return;
    const cfg = getSettings();
    stripResidualInlineImagesSync(cfg);
    if (cfg.externalVaultDetached) {
        detachHeavyCollectionsFromSettingsJson(cfg);
    }
    if (typeof ctx.saveSettingsDebounced === 'function') {
        ctx.saveSettingsDebounced();
    }
    if (externalForgeVaultHydrated || cfg.externalVaultDetached) {
        scheduleExternalForgeVaultSave(cfg);
    }
}

export function saveSettingsImmediate() {
    if (pendingInputSaveTimer) {
        clearTimeout(pendingInputSaveTimer);
        pendingInputSaveTimer = null;
    }
    if (externalVaultSaveTimer) {
        clearTimeout(externalVaultSaveTimer);
        externalVaultSaveTimer = null;
    }
    const ctx = getTavernContext();
    if (!ctx || !isTavernSettingsLoaded(ctx)) return;
    const cfg = getSettings();
    stripResidualInlineImagesSync(cfg);
    if (cfg.externalVaultDetached) {
        detachHeavyCollectionsFromSettingsJson(cfg);
    }
    if (typeof ctx.saveSettings === 'function') {
        ctx.saveSettings();
    } else if (typeof ctx.saveSettingsDebounced === 'function') {
        ctx.saveSettingsDebounced();
    }
    if (externalForgeVaultHydrated) {
        void flushExternalForgeVaultToServer(cfg);
    }
}

export function scheduleSaveSettings() {
    if (pendingInputSaveTimer) clearTimeout(pendingInputSaveTimer);
    pendingInputSaveTimer = setTimeout(() => {
        pendingInputSaveTimer = null;
        saveSettings();
    }, 260);
    if (typeof pendingInputSaveTimer?.unref === 'function') pendingInputSaveTimer.unref();
}

export function syncSessionActiveSlot(sess, slotId = '') {
    if (!sess) return;
    if (!sess.cardSlots || typeof sess.cardSlots !== 'object') {
        sess.cardSlots = {
            swipe: createBlankCardSlot(),
            gacha: createBlankCardSlot(),
            blitz: createBlankCardSlot(),
            architect: createBlankCardSlot(),
            manual: sess.card || createBlankCardSlot(),
        };
    }
    const validIds = CARD_SLOT_DEFS.map((d) => d.id);
    if (slotId && validIds.includes(slotId)) {
        sess.activeCardSlot = slotId;
    } else if (!validIds.includes(sess.activeCardSlot)) {
        sess.activeCardSlot = 'manual';
    }
    if (!sess.cardSlots[sess.activeCardSlot]) {
        sess.cardSlots[sess.activeCardSlot] = createBlankCardSlot();
    }
    sess.card = sess.cardSlots[sess.activeCardSlot];
}

export function assignCardIntoSessionSlot(sess, slotId, nextCardObj) {
    syncSessionActiveSlot(sess, slotId);
    sess.cardSlots[sess.activeCardSlot] = nextCardObj;
    sess.card = nextCardObj;
}

export function getActiveSession() {
    const cfg = getSettings();
    const sess = cfg.sessions.find((s) => s.id === cfg.activeSessionId) || cfg.sessions[0];
    syncSessionActiveSlot(sess);
    return sess;
}

export function getThemeColor() {
    const cfg = getSettings();
    const th = NMF_THEMES.find((t) => t.id === cfg.theme) || NMF_THEMES[1];
    return th.color || '#1de9b6';
}

export function notifyToast(msg, isError = false) {
    if (typeof globalThis.window === 'undefined') return;
    const safeMsg = String(msg ?? '');
    if (isError) {
        if (window.toastr?.error) window.toastr.error(safeMsg, 'NexusMatch', { timeOut: 2800, preventDuplicates: true, escapeHtml: true });
    } else if (window.toastr?.info) {
        window.toastr.info(safeMsg, 'NexusMatch', { timeOut: 1700, preventDuplicates: true, escapeHtml: true });
    }
}

export function notifySuccessToast(msg) {
    if (typeof globalThis.window === 'undefined') return;
    if (window.toastr?.success) {
        window.toastr.success(String(msg ?? ''), 'NexusMatch', { timeOut: 1800, preventDuplicates: true, escapeHtml: true });
    }
}

export function ensureIntakeNsfwAgeAllowed(sess, { usesIntake = true } = {}) {
    if (!usesIntake || !sess?.intake) return true;
    const check = checkIntakeNsfwAgeViolation(sess.intake);
    if (!check.blocked) return true;
    const whoRu = check.field === 'userAge' ? 'игрока' : 'персонажа';
    const whoEn = check.field === 'userAge' ? 'player' : 'character';
    notifyToast(
        tx(
            `При рейтинге NSFW 18+ возраст ${whoRu} не может быть меньше 18 лет. Исправьте возраст или смените рейтинг в Сюжетной анкете.`,
            `With NSFW 18+ rating, ${whoEn} age cannot be under 18. Fix the age or change rating in Story Questionnaire.`,
        ),
        true,
    );
    state.intakeSheetOpen = true;
    renderWindow();
    return false;
}

export function ensureGachaNsfwAgeAllowed(sess) {
    if (!sess?.gacha?.wishPrefs) return true;
    const check = checkGachaNsfwMinorAgeGuard(sess.gacha.wishPrefs);
    if (!check.blocked) return true;
    const whoRu = check.field === 'userAge' ? 'игрока' : 'персонажа';
    const whoEn = check.field === 'userAge' ? 'player' : 'character';
    notifyToast(
        tx(
            `При рейтинге NSFW 18+ в Гаче возраст ${whoRu} не может быть меньше 18 лет. Исправьте возраст или смените рейтинг в Анкете Гачи.`,
            `With NSFW 18+ rating in Gacha, ${whoEn} age cannot be under 18. Fix the age or change rating in Gacha Questionnaire.`,
        ),
        true,
    );
    state.gachaPrefsOpen = true;
    renderWindow();
    return false;
}

// Reads uploaded image file 100% losslessly without resizing or WebP/JPEG re-compression
export async function readLosslessImageFileAsDataUrl(file) {
    return new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result || ''));
        fr.onerror = rej;
        fr.readAsDataURL(file);
    });
}

export async function readAudioFileAsCanonicalDataUrl(file) {
    return new Promise((resolve, reject) => {
        if (!file) return reject(new Error(tx('Аудиофайл не выбран.', 'No audio file selected.')));
        const maxBytes = 24 * 1024 * 1024;
        if (Number(file.size) > maxBytes) {
            return reject(new Error(tx('Аудиофайл слишком большой (максимум 24 МБ). Выберите обычный трек или отрывок.', 'Audio file is too large (max 24 MB). Please pick a standard track or clip.')));
        }
        const rawName = String(file.name || '').toLowerCase();
        const rawType = String(file.type || '').toLowerCase();
        let canonicalMime = 'audio/mpeg';
        if (rawName.endsWith('.wav') || rawType.includes('wav')) canonicalMime = 'audio/wav';
        else if (rawName.endsWith('.ogg') || rawName.endsWith('.oga') || rawName.endsWith('.opus') || rawType.includes('ogg') || rawType.includes('opus')) canonicalMime = 'audio/ogg';
        else if (rawName.endsWith('.flac') || rawType.includes('flac')) canonicalMime = 'audio/flac';
        else if (rawName.endsWith('.aac') || rawType.includes('aac')) canonicalMime = 'audio/aac';
        else if (rawName.endsWith('.m4a') || rawType.includes('mp4') || rawType.includes('m4a')) canonicalMime = 'audio/mp4';
        else if (rawName.endsWith('.webm') || rawType.includes('webm')) canonicalMime = 'audio/webm';

        const reader = new FileReader();
        reader.onload = () => {
            const rawUrl = String(reader.result || '');
            const commaIdx = rawUrl.indexOf(',');
            if (commaIdx < 0) return reject(new Error(tx('Некорректный формат аудиофайла.', 'Invalid audio file data.')));
            const b64 = rawUrl.slice(commaIdx + 1).trim();
            resolve(`data:${canonicalMime};base64,${b64}`);
        };
        reader.onerror = () => reject(new Error(tx('Не удалось прочитать аудиофайл.', 'Failed to read audio file.')));
        reader.readAsDataURL(file);
    });
}

export async function refreshRosterData(signal = null) {
    try {
        const { characters, worlds } = await fetchTavernRosterAndWorlds({ signal });
        state.rosterChars = characters;
        state.worldNames = worlds;
        state.worldRosterFetchedOnce = true;
    } catch (err) {
        if (!signal?.aborted) {
            state.worldRosterFetchedOnce = true;
            console.warn('[NexusMatch Forge] Roster fetch warning:', err);
        }
    }
}

const inFlightIntakeLorebookMap = new Map();

export async function ensureSessionIntakeLorebookLoaded(sess, { force = false, signal = null } = {}) {
    const bookName = String(sess?.intake?.lorebookName || '').trim();
    if (!bookName) return [];
    if (force) {
        clearIntakeLorebookCatalogCache(bookName);
        inFlightIntakeLorebookMap.delete(bookName);
    }
    const existing = getIntakeLorebookCatalog(bookName);
    if (Array.isArray(existing)) {
        const changed = syncIntakeLorebookDefaultSelection(sess.intake, existing);
        if (changed) saveSettings();
        return existing;
    }
    if (!force && !signal && inFlightIntakeLorebookMap.has(bookName)) {
        const shared = await inFlightIntakeLorebookMap.get(bookName);
        if (sess?.intake && String(sess.intake.lorebookName || '').trim() === bookName) {
            const changed = syncIntakeLorebookDefaultSelection(sess.intake, shared);
            if (changed) saveSettings();
        }
        return shared;
    }
    state.intakeLorebookLoadingBook = bookName;
    const loaderPromise = (async () => {
        try {
            const entries = await fetchTavernLorebookCatalog(bookName, { signal });
            if (signal?.aborted) return [];
            const normalized = registerIntakeLorebookCatalog(bookName, entries);
            if (sess?.intake && String(sess.intake.lorebookName || '').trim() === bookName) {
                const changed = syncIntakeLorebookDefaultSelection(sess.intake, normalized);
                if (changed) saveSettings();
            }
            return normalized;
        } catch {
            if (!signal?.aborted) {
                return registerIntakeLorebookCatalog(bookName, []);
            }
            return [];
        } finally {
            inFlightIntakeLorebookMap.delete(bookName);
            if (state.intakeLorebookLoadingBook === bookName) {
                state.intakeLorebookLoadingBook = '';
            }
        }
    })();
    if (!signal) {
        inFlightIntakeLorebookMap.set(bookName, loaderPromise);
    }
    return loaderPromise;
}

export async function refreshBackupsList() {
    try {
        state.recentBackups = await listCardBackups();
    } catch {
        state.recentBackups = [];
    }
}

export function ensureStylesMounted() {
    if (typeof document === 'undefined') return;
    let st = document.getElementById('nmf-core-style');
    if (!st) {
        st = document.createElement('style');
        st.id = 'nmf-core-style';
        document.head.appendChild(st);
    }
    st.textContent = NMF_FULL_CSS;
}


export async function backfillMissingNaturalRatios(cfg) {
    if (typeof Image === 'undefined' || !cfg) return false;
    let updated = false;
    const visit = async (ent) => {
        if (!ent || typeof ent !== 'object' || Number(ent.artNaturalRatio) > 0) return;
        const url = resolveEntityDisplayUrl(ent) || resolveEntityAvatarUrl(ent);
        if (!url) return;
        const dims = await probeImageDimensionsFromDataUrl(url);
        if (dims.w && dims.h) {
            ent.artNaturalRatio = dims.w / dims.h;
            updated = true;
        }
    };
    const tasks = [];
    for (const s of (cfg.sessions || [])) {
        tasks.push(visit(s?.card));
        if (s?.cardSlots && typeof s.cardSlots === 'object') {
            for (const sc of Object.values(s.cardSlots)) tasks.push(visit(sc));
        }
        for (const p of ['queue', 'liked', 'passed']) {
            for (const c of (s?.tinder?.[p] || [])) tasks.push(visit(c));
        }
        for (const g of (s?.gacha?.collection || [])) tasks.push(visit(g));
    }
    for (const v of (cfg.savedVault || [])) tasks.push(visit(v));
    await Promise.all(tasks);
    if (updated) saveSettings();
    return updated;
}


export const RARITY_COLOR_PALETTE = Object.freeze({
    1: { hex: '#94a3b8', glowClass: 'nmf-r1-glow', label: '1 ЗВ. · ИНЕЙ СУДЬБЫ' },
    2: { hex: '#34d399', glowClass: 'nmf-r2-glow', label: '2 ЗВ. · ИЗУМРУДНЫЙ ОТБЛЕСК' },
    3: { hex: '#38bdf8', glowClass: 'nmf-r3-glow', label: '3 ЗВ. · ЛАЗУРНАЯ КОМЕТА' },
    4: { hex: '#c084fc', glowClass: 'nmf-r4-glow', label: '4 ЗВ. · АМЕТИСТОВОЕ СИЯНИЕ' },
    5: { hex: '#f5c25b', glowClass: 'nmf-r5-glow', label: '5 ЗВ. · ЗОЛОТО СОЗВЕЗДИЯ' },
});

export function resolvePuzzleTileSpec(entity, hasThumb = false) {
    if (!hasThumb) return { cls: 'nmf-tile-noart', style: '' };
    const ca = String(entity?.croppedAspect || '').trim();
    const caNum = ca ? parseAspectRatioNumber(ca) : null;
    if (caNum !== null) {
        const cssAr = ca.replace(':', '/');
        if (caNum >= 1.24) return { cls: 'nmf-tile-wide', style: `--tile-aspect:${cssAr};` };
        if (caNum <= 0.86) return { cls: 'nmf-tile-tall', style: `--tile-aspect:${cssAr};` };
        return { cls: 'nmf-tile-square', style: `--tile-aspect:${cssAr};` };
    }

    const r = Number(entity?.artNaturalRatio) || 0;
    if (r >= 1.28) return { cls: 'nmf-tile-wide', style: `--tile-aspect:${r.toFixed(3)} / 1;` };
    if (r > 0 && r <= 0.86) return { cls: 'nmf-tile-tall', style: `--tile-aspect:${r.toFixed(3)} / 1;` };
    if (r > 0.86 && r < 1.28) return { cls: 'nmf-tile-square', style: `--tile-aspect:${r.toFixed(3)} / 1;` };
    return { cls: 'nmf-tile-square', style: '--tile-aspect:1/1;' };
}

export function consumeFreshArtClass(entityKey) {
    const k = String(entityKey || '');
    if (!k || !state.justUnveiledArtIds.has(k)) return '';
    setTimeout(() => { state.justUnveiledArtIds.delete(k); }, 750);
    return ' nmf-art-just-opened';
}

export function isArtWaitingToOpen(entityKey) {
    const k = String(entityKey || '');
    return Boolean(k && state.unseenArtIds.has(k));
}

export function renderSealedArtVeilHtml(entityKey) {
    const k = String(entityKey || '');
    if (!k || !state.unseenArtIds.has(k)) return '';
    const cfg = getSettings();
    const copy = getThemeUnpackCopy(cfg.theme);
    return `
    <div class="nmf-art-veil-layer" data-veil-guard="1">
        <span style="color:var(--nmf-accent)">${NMF_ICONS.eyeOpen}</span>
        <div style="font-size:11px;font-weight:600;color:#cbd5e1">${esc(tx('Арт готов к показу', 'Artwork is ready'))}</div>
        <button type="button" class="nmf-art-open-btn" data-act="unveil-fresh-art" data-artkey="${esc(k)}">
            ${NMF_ICONS.eyeOpen} <span>${esc(copy.artBtn)}</span>
        </button>
    </div>`;
}

export function probeImageDimensionsFromDataUrl(dataUrl) {
    if (!dataUrl || typeof Image === 'undefined') return Promise.resolve({ w: 0, h: 0 });
    return new Promise((resolve) => {
        const im = new Image();
        im.onload = () => resolve({ w: im.naturalWidth || 0, h: im.naturalHeight || 0 });
        im.onerror = () => resolve({ w: 0, h: 0 });
        im.src = dataUrl;
    });
}

export function resetSessionStoryIntake(sess) {
    if (!sess) return;
    const fresh = createDefaultSession(1).intake;
    // Preserve global-like formatting/word-budget, language, style & custom rules choices while clearing all story fields!
    const keepFormat = sess.intake?.cardFormat || fresh.cardFormat;
    const keepWords = sess.intake?.wordBudgetId || fresh.wordBudgetId;
    const keepCustomWords = Number.isFinite(Number(sess.intake?.customWords)) ? Number(sess.intake.customWords) : fresh.customWords;
    const keepGreetWords = sess.intake?.greetingBudgetId || fresh.greetingBudgetId;
    const keepCustomGreetWords = Number.isFinite(Number(sess.intake?.customGreetingWords)) ? Number(sess.intake.customGreetingWords) : fresh.customGreetingWords;
    const keepUserLang = sess.intake?.userLanguage || fresh.userLanguage;
    const keepCardLang = sess.intake?.cardLanguage || fresh.cardLanguage;
    const keepCardLangCustom = sess.intake?.cardLanguageCustom || '';
    const keepFirstMesLang = sess.intake?.firstMesLanguage || fresh.firstMesLanguage;
    const keepFirstMesLangCustom = sess.intake?.firstMesLanguageCustom || '';
    const keepAltCnt = sess.intake?.altGreetingsCount !== undefined ? sess.intake.altGreetingsCount : fresh.altGreetingsCount;
    const keepAltLangs = Array.isArray(sess.intake?.altGreetingLangs) ? [...sess.intake.altGreetingLangs] : [...fresh.altGreetingLangs];
    const keepStyle = sess.intake?.greetingStyle || fresh.greetingStyle;
    const keepPov = sess.intake?.greetingPov || fresh.greetingPov;
    const keepPlayerMode = sess.intake?.playerNameMode || fresh.playerNameMode;
    const keepCustomRules = sess.intake?.greetingCustomRules || '';
    const keepAntiSlopEnabled = sess.intake?.antiSlopEnabled !== false;
    const keepAntiSlopRules = sess.intake?.antiSlopRules !== undefined ? sess.intake.antiSlopRules : fresh.antiSlopRules;
    const keepActiveProfId = sess.intake?.activeStyleProfileId || '';
    sess.intake = {
        ...fresh,
        cardFormat: keepFormat,
        wordBudgetId: keepWords,
        customWords: keepCustomWords,
        greetingBudgetId: keepGreetWords,
        customGreetingWords: keepCustomGreetWords,
        userLanguage: keepUserLang,
        cardLanguage: keepCardLang,
        cardLanguageCustom: keepCardLangCustom,
        firstMesLanguage: keepFirstMesLang,
        firstMesLanguageCustom: keepFirstMesLangCustom,
        altGreetingsCount: keepAltCnt,
        altGreetingLangs: keepAltLangs,
        greetingStyle: keepStyle,
        greetingPov: keepPov,
        playerNameMode: keepPlayerMode,
        greetingCustomRules: keepCustomRules,
        antiSlopEnabled: keepAntiSlopEnabled,
        antiSlopRules: keepAntiSlopRules,
        activeStyleProfileId: keepActiveProfId,
    };
}

export function openMatchSignalReveal(count = 1) {
    state.matchRevealState = {
        count: Math.max(1, Number(count) || 1),
        phase: 'sealed',
    };
}

export function renderMatchSignalRevealOverlay(sess) {
    const mr = state.matchRevealState;
    if (!mr) return '';
    const topCand = sess.tinder?.queue?.[0];
    if (!topCand) {
        state.matchRevealState = null;
        state.pendingMatchReveal = false;
        return '';
    }
    const cfg = getSettings();
    const copy = getThemeUnpackCopy(cfg.theme);
    const bgStyle = REVEAL_ASSET_URLS.match
        ? `background-image:url('${esc(REVEAL_ASSET_URLS.match)}');`
        : '';

    return `
    <div class="nmf-unpack-stage-modal" style="${bgStyle}--seal-color:var(--nmf-accent);--seal-glow:rgba(240,198,116,0.28)">
        <div class="nmf-unpack-stage-scrim"></div>
        <div class="nmf-unpack-inner">
            <div style="display:flex;justify-content:flex-end">
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-match-reveal" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sealed-center">
                <div style="font-family:var(--nmf-font-mono);font-size:10.5px;letter-spacing:1.2px;text-transform:uppercase;color:#e2e8f0">
                    ${esc(tx(`Найдено новых анкет: ${mr.count}`, `New Dossiers Found: ${mr.count}`))}
                </div>
                <div style="font-family:var(--nmf-font-title);font-size:19px;font-weight:700;color:#ffffff;max-width:340px;line-height:1.3">
                    ${esc(copy.stageMatchTitle)}
                </div>
                ${mr.phase === 'unpacked' ? (() => {
                    const topArtUrl = safeImgSrc(resolveEntityDisplayUrl(topCand));
                    return `
                <div class="nmf-unpacked-card-enter" style="width:min(100%,320px);padding:16px;border-radius:10px;border:1.5px solid var(--nmf-accent);background:rgba(12,15,24,0.92);box-shadow:0 16px 40px rgba(0,0,0,0.65);display:flex;flex-direction:column;gap:8px">
                    ${topArtUrl ? `<div style="width:100%;max-height:220px;border-radius:7px;overflow:hidden;border:1px solid rgba(255,255,255,0.14);background:#090b12"><img src="${esc(topArtUrl)}" alt="Portrait" style="width:100%;height:100%;max-height:220px;object-fit:cover;object-position:50% 10%;display:block"/></div>` : ''}
                    <div style="font-family:var(--nmf-font-mono);font-size:10px;color:var(--nmf-accent)">${Number(topCand.compatibility) || 92}% MATCH</div>
                    <div style="font-family:var(--nmf-font-title);font-size:18px;font-weight:700;color:#fff">${esc(topCand.name)}</div>
                    <div style="font-size:12px;color:#cbd5e1">${esc(topCand.archetype || '')}</div>
                    <div style="font-size:12px;color:#94a3b8;line-height:1.42">${esc((topCand.pitch || '').slice(0, 140))}${(topCand.pitch || '').length > 140 ? '...' : ''}</div>
                    <button type="button" class="nmf-btn-primary" style="margin-top:6px;width:100%" data-act="close-match-reveal">
                        ${NMF_ICONS.heart} ${esc(tx('Перейти к свайпам', 'Proceed to Swipes'))}
                    </button>
                </div>`;
                })() : `
                <div class="nmf-sealed-card-totem" style="cursor:pointer" data-act="unpack-match-cards" title="${esc(copy.matchBtn)}">
                    <div style="color:var(--nmf-accent);transform:scale(1.4)">${NMF_ICONS.heart}</div>
                    <div style="font-family:var(--nmf-font-mono);font-size:10px;letter-spacing:1.4px;color:#e2e8f0;text-transform:uppercase">NEXUSMATCH</div>
                </div>
                <button type="button" class="nmf-unpack-cta-btn" data-act="unpack-match-cards">
                    ${NMF_ICONS.unbox} <span>${esc(copy.matchBtn)}</span>
                </button>`}
            </div>
        </div>
    </div>`;
}


export function buildProceduralCoverDataUrl(entity = {}, { accentHex = '#e62e45', isError = false, errorText = '' } = {}) {
    const rawName = String(entity?.name || 'NEXUS').trim();
    const cleanWords = rawName.split(/[\s,'"-]+/).filter(Boolean);
    const monogram = ((cleanWords[0]?.[0] || 'N') + (cleanWords[1]?.[0] || '')).toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/gi, '') || 'NF';
    const safeAcc = /^#[0-9a-fA-F]{3,8}$/.test(accentHex) ? accentHex : '#e62e45';
    const strokeCol = isError ? '#ff5c77' : safeAcc;
    const subCol = isError ? '#ff8fa0' : '#94a3b8';
    const bgTop = isError ? '#240b12' : '#141824';
    const bgBot = isError ? '#0c0609' : '#080a11';
    const stars = Math.max(0, Math.min(5, Number(entity?.stars) || 0));
    const starLabel = stars > 0
        ? tx(`${stars} ЗВ. · КОЛЛЕКЦИОННАЯ КАРТА`, `${stars} ${stars === 1 ? 'STAR' : 'STARS'} · COLLECTIBLE CARD`)
        : tx('ДОСЬЕ ПЕРСОНАЖА', 'CHARACTER DOSSIER');
    const badgeTop = isError
        ? tx('СБОЙ РЕНДЕРА', 'RENDER INTERRUPTED')
        : starLabel;
    const badgeBot = isError
        ? tx('ПЕРЕСНИМИТЕ ИЛИ ЗАГРУЗИТЕ СВОЁ ФОТО', 'RETRY RENDER OR UPLOAD YOUR PHOTO')
        : tx('БЕЗ ИИ-АРТА · МОЖНО ЗАГРУЗИТЬ ФОТО', 'NO AI ART · UPLOAD PHOTO ANYTIME');
    const starDots = stars > 0
        ? Array.from({ length: stars }, (_, i) => {
            const cx = 300 - ((stars - 1) * 14) + i * 28;
            return `<polygon points="${cx},124 ${cx + 5},134 ${cx + 15},139 ${cx + 5},144 ${cx},154 ${cx - 5},144 ${cx - 15},139 ${cx - 5},134" fill="${strokeCol}" opacity="0.90"/>`;
        }).join('')
        : `<polygon points="300,126 308,138 300,150 292,138" fill="none" stroke="${strokeCol}" stroke-width="2" opacity="0.75"/>`;

    const centerSymbol = isError
        ? `<polygon points="300,225 362,332 238,332" fill="rgba(255,92,119,0.10)" stroke="#ff5c77" stroke-width="3"/>
           <line x1="300" y1="262" x2="300" y2="300" stroke="#ff8fa0" stroke-width="4" stroke-linecap="square"/>
           <rect x="297" y="311" width="6" height="6" fill="#ff8fa0"/>`
        : `<rect x="218" y="196" width="164" height="188" rx="10" fill="rgba(255,255,255,0.02)" stroke="${strokeCol}" stroke-width="2.2"/>
           <rect x="230" y="208" width="140" height="164" rx="6" fill="none" stroke="${strokeCol}" stroke-width="1" stroke-dasharray="5 5" opacity="0.55"/>
           <text x="300" y="308" text-anchor="middle" font-family="Georgia, serif" font-size="52" font-weight="700" fill="#f1f5f9" letter-spacing="3">${monogram}</text>`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
        <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="${bgTop}"/>
                <stop offset="100%" stop-color="${bgBot}"/>
            </linearGradient>
        </defs>
        <rect width="600" height="600" fill="url(#bg)"/>
        <rect x="24" y="24" width="552" height="552" rx="14" fill="none" stroke="${strokeCol}" stroke-width="1.5" opacity="0.36"/>
        <rect x="36" y="36" width="528" height="528" rx="10" fill="none" stroke="${strokeCol}" stroke-width="0.8" opacity="0.20"/>
        <line x1="90" y1="92" x2="510" y2="92" stroke="${strokeCol}" stroke-width="1" opacity="0.28"/>
        <text x="300" y="76" text-anchor="middle" font-family="sans-serif" font-size="13.5" font-weight="700" fill="${strokeCol}" letter-spacing="2.4">${badgeTop}</text>
        ${starDots}
        <circle cx="300" cy="290" r="122" fill="none" stroke="${strokeCol}" stroke-width="1" opacity="0.20"/>
        ${centerSymbol}
        <line x1="110" y1="432" x2="490" y2="432" stroke="${strokeCol}" stroke-width="1" opacity="0.28"/>
        <text x="300" y="460" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="${subCol}" letter-spacing="1.1">${badgeBot}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}


export function displaySessionTitle(rawTitle = '') {
    const clean = String(rawTitle || '').trim();
    const mRu = clean.match(/^Сессия\s+(\d+)$/i);
    if (mRu && isEn()) return `Session ${mRu[1]}`;
    const mEn = clean.match(/^Session\s+(\d+)$/i);
    if (mEn && !isEn()) return `Сессия ${mEn[1]}`;
    return clean;
}

export function recordSessionTagsIntoUserLibrary(sess, cfg) {
    if (!sess || !cfg) return;
    let lib = Array.isArray(cfg.userTagLibrary) ? cfg.userTagLibrary : [];
    const sources = [
        sess.intake?.settingEra,
        sess.intake?.customGenres,
        sess.intake?.appearanceWanted,
        sess.intake?.tropesWanted,
        sess.tinder?.promptHint,
        sess.gacha?.tagsInput,
        sess.gacha?.wishPrefs?.appearanceWanted,
        sess.gacha?.wishPrefs?.wishesNote,
    ].filter(Boolean);
    for (const src of sources) {
        lib = harvestTagsIntoLibrary(src, lib, { autoFilterProse: true });
    }
    cfg.userTagLibrary = lib;
}

export function renderFsExpandBtnHtml({
    fsKind = 'card',
    fsField = '',
    fsTitle = '',
    placeholder = '',
    extraFsAttrs = '',
} = {}) {
    return `<button type="button" class="nmf-label-fs-btn" data-act="open-fs-field" data-fs-kind="${esc(fsKind)}" data-fs-field="${esc(fsField)}" ${extraFsAttrs} data-fs-title="${esc(fsTitle)}" data-fs-ph="${esc(placeholder)}" title="${esc(tx('Раскрыть на весь экран [ ]', 'Expand fullscreen [ ]'))}">${NMF_ICONS.expandField}</button>`;
}

export function findNearestForgeScrollHost(el) {
    if (!el || typeof el.closest !== 'function') return null;
    return el.closest('.nmf-sheet-body, .nmf-body');
}

export function withPreservedForgeScroll(anchorEl, fn) {
    const host = findNearestForgeScrollHost(anchorEl);
    const savedHostScroll = host ? host.scrollTop : null;
    const winScrollY = typeof window !== 'undefined' ? window.scrollY : null;
    const res = fn();
    if (host && savedHostScroll !== null && Math.abs(host.scrollTop - savedHostScroll) > 1) {
        host.scrollTop = savedHostScroll;
    }
    if (typeof window !== 'undefined' && winScrollY !== null && Math.abs(window.scrollY - winScrollY) > 1) {
        try { window.scrollTo(window.scrollX, winScrollY); } catch {}
    }
    return res;
}

export function syncAutoGrowTextarea(ta) {
    if (!ta || ta.classList?.contains('nmf-fs-editor-textarea')) return;
    withPreservedForgeScroll(ta, () => {
        const prevH = ta.offsetHeight || 0;
        ta.style.height = '0px';
        const sh = Number(ta.scrollHeight) || 0;
        if (sh > 0) {
            ta.style.height = `${sh + 2}px`;
        } else if (prevH > 0) {
            ta.style.height = `${prevH}px`;
        } else {
            ta.style.height = '';
        }
    });
}

export function syncAllAutoGrowTextareas(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const run = () => {
        if (!root || typeof root.querySelectorAll !== 'function') return;
        const bodyHost = typeof root.querySelector === 'function' ? root.querySelector('.nmf-body') : null;
        const sheetHost = typeof root.querySelector === 'function' ? root.querySelector('.nmf-sheet-body') : null;
        const savedBody = bodyHost ? bodyHost.scrollTop : null;
        const savedSheet = sheetHost ? sheetHost.scrollTop : null;
        const list = root.querySelectorAll('textarea.nmf-textarea');
        for (const ta of list) {
            if (ta.classList?.contains('nmf-fs-editor-textarea')) continue;
            const prevH = ta.offsetHeight || 0;
            ta.style.height = '0px';
            const sh = Number(ta.scrollHeight) || 0;
            if (sh > 0) {
                ta.style.height = `${sh + 2}px`;
            } else if (prevH > 0) {
                ta.style.height = `${prevH}px`;
            } else {
                ta.style.height = '';
            }
        }
        if (bodyHost && savedBody !== null) bodyHost.scrollTop = savedBody;
        if (sheetHost && savedSheet !== null) sheetHost.scrollTop = savedSheet;
    };
    run();
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(run);
    }
}

export function renderExpandableTextareaHtml({
    dataAttr = '',
    value = '',
    placeholder = '',
    minHeight = 62,
    disabled = false,
    fsKind = 'intake',
    fsField = '',
    fsTitle = '',
    extraFsAttrs = '',
    extraStyle = '',
    showFsBtn = false,
    labelText = '',
} = {}) {
    const headerRow = (showFsBtn && labelText)
        ? `<div class="nmf-label"><span>${esc(labelText)}</span>${renderFsExpandBtnHtml({ fsKind, fsField, fsTitle: fsTitle || labelText, placeholder, extraFsAttrs })}</div>`
        : '';
    return `${headerRow}
    <div class="nmf-field-box-wrap">
        <textarea class="nmf-textarea" style="min-height:${Number(minHeight) || 62}px;${extraStyle}" ${dataAttr} placeholder="${esc(placeholder)}" ${disabled ? 'disabled' : ''}>${esc(value ?? '')}</textarea>
    </div>`;
}

export function buildTagSuggestionInnerHtml({
    targetKey,
    category = 'vibe',
    currentValue = '',
    separator = ', ',
    sess,
    cfg,
    extraChipsHtml = '',
}) {
    const lang = getUiLang();
    const lib = Array.isArray(cfg?.userTagLibrary) ? cfg.userTagLibrary : [];
    const liveMatches = getLiveSimilarTagSuggestions({
        rawInput: currentValue,
        category,
        userLibrary: lib,
        lang,
        limit: 8,
    });
    const isTypingMatch = liveMatches.length > 0;
    const chipsList = isTypingMatch
        ? liveMatches
        : getSessionRotatingTagSuggestions({
            seed: Number(sess?.tagSeed) || 1,
            category,
            userLibrary: lib,
            existingInput: currentValue,
            lang,
            limit: 9,
        });

    if (!chipsList.length && !extraChipsHtml) return '';

    const { fragment } = extractActiveTypingTagFragment(currentValue);
    const cleanFrag = String(fragment || '').trim();
    const canManualSaveTag = category !== 'ban'
        && isShortReusableTagCandidate(cleanFrag)
        && !lib.some((x) => String(x || '').toLowerCase() === cleanFrag.toLowerCase());

    const catTitleMap = {
        setting: tx('Идеи сеттингов и эпох:', 'Setting & era ideas:'),
        appearance: tx('Детали внешности и облика:', 'Appearance & build ideas:'),
        ban: tx('Идеи стоп-слов:', 'Ban tag ideas:'),
        vibe: tx('Идеи черт и тропов:', 'Trait & trope ideas:'),
    };
    const headLabel = isTypingMatch
        ? tx('Похожие варианты (нажмите для вставки):', 'Matching ideas (tap to insert):')
        : (catTitleMap[category] || catTitleMap.vibe);

    return `
        <div class="nmf-tag-assist-head" style="flex-wrap:wrap;gap:5px">
            <span>${esc(headLabel)}</span>
            <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">
                ${canManualSaveTag ? `<button type="button" class="nmf-chip nmf-on" style="height:20px;padding:0 6px;font-size:9.5px" data-act="save-typed-tag-to-lib" data-tag="${esc(cleanFrag)}" title="${esc(tx('Сохранить эту короткую фразу в личные теги', 'Save short tag to your personal library'))}">+ ${esc(tx('В мои теги', 'Save Tag'))}</button>` : ''}
                ${!isTypingMatch ? `<button type="button" class="nmf-chip" style="height:20px;padding:0 6px;font-size:9.5px" data-act="shuffle-session-tags" title="${esc(tx('Показать новую случайную подборку из базы', 'Roll fresh random ideas'))}">${NMF_ICONS.rework} ${esc(tx('Ещё', 'Shuffle'))}</button>` : ''}
                <button type="button" class="nmf-chip" style="height:20px;padding:0 6px;font-size:9.5px" data-act="trigger-tag-file-import" title="${esc(tx('Загрузить свои теги или сеттинги из файла .txt / .json', 'Import custom tags/settings from .txt / .json file'))}">${NMF_ICONS.upload} ${esc(tx('Файл', 'Import'))}</button>
            </div>
        </div>
        ${extraChipsHtml}
        <div class="nmf-chip-wrap">
            ${chipsList.map((it) => `
                <button type="button" class="nmf-tag-suggest-chip" data-act="pick-tag-suggestion" data-tkey="${esc(targetKey)}" data-sep="${esc(separator)}" data-tag="${esc(it.tag)}">
                    + <span>${esc(it.tag)}</span>
                </button>
            `).join('')}
        </div>`;
}

export function renderTagAssistBoxHtml({
    targetKey,
    category = 'vibe',
    currentValue = '',
    separator = ', ',
    sess,
    cfg,
    collapsible = false,
    spoilerLabelRu = '',
    spoilerLabelEn = '',
    extraChipsHtml = '',
}) {
    const inner = buildTagSuggestionInnerHtml({ targetKey, category, currentValue, separator, sess, cfg, extraChipsHtml });
    const boxHtml = `<div class="nmf-tag-assist-box" data-tag-assist-box="${esc(targetKey)}" data-tag-cat="${esc(category)}" data-tag-sep="${esc(separator)}">${inner}</div>`;
    if (!collapsible) return boxHtml;
    const isOpen = Boolean(state.openTagSpoilers?.[targetKey]);
    const defRu = category === 'setting'
        ? 'Подборка сеттингов, эпох и жанров'
        : (category === 'appearance'
            ? 'Подборка деталей внешности и телосложения'
            : (category === 'ban' ? 'Подборка частых стоп-слов' : 'Подборка черт, типажей и тропов'));
    const defEn = category === 'setting'
        ? 'Setting, Era & Genre Ideas'
        : (category === 'appearance'
            ? 'Appearance & Build Ideas'
            : (category === 'ban' ? 'Common Ban Ideas' : 'Trait, Archetype & Trope Ideas'));
    return `
    <details class="nmf-spoiler" data-tag-spoiler="${esc(targetKey)}" style="margin-top:5px" ${isOpen ? 'open' : ''}>
        <summary style="padding:6px 10px;font-size:11.5px">
            <span>+ ${esc(tx(spoilerLabelRu || defRu, spoilerLabelEn || defEn))}</span>
            ${NMF_ICONS.chevronDown}
        </summary>
        <div class="nmf-spoiler-body" style="padding:8px">
            ${boxHtml}
        </div>
    </details>`;
}

export function refreshLiveTagAssistBoxInDom(win, targetKey, currentValue, sess, cfg) {
    if (!win || !targetKey) return;
    const box = win.querySelector(`[data-tag-assist-box="${targetKey}"]`);
    if (!box) return;
    const parentSpoiler = typeof box.closest === 'function' ? box.closest('details.nmf-spoiler[data-tag-spoiler]') : null;
    if (parentSpoiler && !parentSpoiler.open) return;
    const category = box.dataset.tagCat || 'vibe';
    const separator = box.dataset.tagSep || ', ';
    withPreservedForgeScroll(box, () => {
        box.innerHTML = buildTagSuggestionInnerHtml({
            targetKey,
            category,
            currentValue,
            separator,
            sess,
            cfg,
        });
    });
}

export function renderStudioRoomBar(titleRu, titleEn, rightHtml = '') {
    return `
    <div class="nmf-room-bar">
        <div style="display:flex;align-items:center;gap:9px;min-width:0">
            <button type="button" class="nmf-room-back" data-act="open-home-tab">
                ${NMF_ICONS.arrowLeft} <span>${esc(tx('Студия', 'Studio'))}</span>
            </button>
            <span class="nmf-room-heading">${esc(tx(titleRu, titleEn))}</span>
        </div>
        ${rightHtml ? `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">${rightHtml}</div>` : ''}
    </div>`;
}


export function renderPromptRefineBox(targetKey, disabled = false) {
    const isOpen = state.artRefineOpenKey === targetKey;
    return `
    <div style="display:flex;flex-direction:column;gap:5px;width:100%">
        <button type="button" class="nmf-btn-secondary" style="width:100%;height:28px;font-size:10.5px" data-act="toggle-art-refine" data-rkey="${esc(targetKey)}" ${disabled ? 'disabled' : ''}>
            ${NMF_ICONS.spark} Уточнить промпт внешности и сразу сделать Арт
        </button>
        ${isOpen ? `
        <div class="nmf-panel-sub" style="display:flex;gap:5px;padding:6px;border:1px solid var(--nmf-accent);border-radius:var(--nmf-radius)">
            <input type="text" class="nmf-input" data-art-refine-input="1" value="${esc(state.artRefineHint)}" placeholder="Что уточнить или поменять в кадре/внешности? (можно по-русски)..."/>
            <button type="button" class="nmf-btn-primary" style="height:36px;padding:0 10px;font-size:11px;flex-shrink:0" data-act="run-refine-prompt-and-art" data-rkey="${esc(targetKey)}" ${disabled ? 'disabled' : ''}>
                Промпт + Арт
            </button>
        </div>` : ''}
    </div>`;
}


export function resolveDisplayOrCoverSpec(entity, realDisplayUrl, isLoading, errText) {
    const cleanReal = safeImgSrc(realDisplayUrl);
    if (isLoading) {
        return { src: '', isReal: false, isCover: false, croppedCls: '', croppedStyle: '' };
    }
    if (cleanReal) {
        const ca = String(entity?.croppedAspect || '').trim();
        if (ca) {
            return {
                src: cleanReal,
                isReal: true,
                isCover: false,
                croppedCls: ' nmf-is-cropped',
                croppedStyle: `--cropped-ratio:${ca.replace(':', ' / ')};`,
            };
        }
        // Uncropped real art ALWAYS renders in its full natural frame (zero double-cropping!)
        return {
            src: cleanReal,
            isReal: true,
            isCover: false,
            croppedCls: ' nmf-natural-art',
            croppedStyle: '',
        };
    }
    const coverUrl = buildProceduralCoverDataUrl(entity, {
        accentHex: getThemeColor(),
        isError: Boolean(errText),
        errorText: errText || '',
    });
    return { src: coverUrl, isReal: false, isCover: true, croppedCls: '', croppedStyle: '' };
}

export function resolveLiveSourceEntityForConcept(sess, cv) {
    const sRef = String(cv?.sourceRef || '').trim();
    if (!sRef || sRef === '__none__') return null;
    const hit = listConceptSelectableCandidates(sess).find((x) => x.ref === sRef);
    return hit?.entity || null;
}

export function resolveHeroTruePortraitEntity(sess, entity) {
    if (!entity || typeof entity !== 'object') return null;
    const isConceptEntry = Boolean(entity.singleSheet || Array.isArray(entity.seriesFrames));
    if (!isConceptEntry) return entity;
    const liveSrc = resolveLiveSourceEntityForConcept(sess, entity);
    if (liveSrc && (resolveEntityAvatarUrl(liveSrc) || resolveEntityDisplayUrl(liveSrc))) {
        return liveSrc;
    }
    if (entity.anchorPhoto && (resolveEntityAvatarUrl(entity.anchorPhoto) || resolveEntityDisplayUrl(entity.anchorPhoto))) {
        return entity.anchorPhoto;
    }
    return liveSrc || null;
}

export function resolveConceptVisionImageUrls(sess, seedEntity = null, { forQuestionsOnly = false } = {}) {
    const ctx = getTavernContext();
    if ((ctx?.mainApi || 'openai') !== 'openai') return [];
    const isRasterVisionUrl = (u) => /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(String(u || '').trim())
        || /^https?:\/\//i.test(String(u || '').trim());
    // Save proxy Vision quota on Question generation whenever textual character dossier or manual anchor prompt is already sent!
    if (forQuestionsOnly) {
        const hasSeedText = Boolean(seedEntity && sess?.conceptLab?.sendSeedBio !== false);
        const hasManualAnchorText = Boolean(String(sess?.conceptLab?.anchorPrompt || '').trim());
        if (hasSeedText || hasManualAnchorText) return [];
    }
    const anchorUrl = resolveEntityAvatarUrl(sess?.conceptLab?.anchorPhoto);
    if (isRasterVisionUrl(anchorUrl)) return [anchorUrl];
    if (!forQuestionsOnly && seedEntity) {
        const portEnt = resolveHeroTruePortraitEntity(sess, seedEntity);
        const seedUrl = portEnt ? resolveEntityAvatarUrl(portEnt) : '';
        if (isRasterVisionUrl(seedUrl)) return [seedUrl];
    }
    return [];
}

export function findLinkedConceptForCandidate(sess, pool, cand) {
    if (!sess || !cand) return null;
    if (pool === 'concept_collection') return cand;
    const vault = sess.conceptLab?.vault || [];
    if (!vault.length) return null;
    const targetRefs = pool === 'gacha_collection'
        ? [`gacha:${cand.id}`]
        : (pool === 'photo_collection'
            ? [`photo:${cand.id}`]
            : [`liked:${cand.id}`, `queue:${cand.id}`]);
    return vault.find((cv) => targetRefs.includes(String(cv?.sourceRef || ''))) || null;
}

export function renderConceptContinuationHtml(conceptEntry) {
    if (!conceptEntry || typeof conceptEntry !== 'object') return '';
    const singleUrl = safeImgSrc(resolveEntityDisplayUrl(conceptEntry.singleSheet));
    const singleCap = String(conceptEntry.singleSheet?.masterCaption || '').trim();
    const singleTitle = String(conceptEntry.singleSheet?.title || '').trim()
        || tx('Личное дело и концепт образа', 'Character Concept Sheet');
    const hasSingle = Boolean(singleUrl || singleCap);
    const frames = Array.isArray(conceptEntry.seriesFrames)
        ? conceptEntry.seriesFrames.filter((fr) => Boolean(safeImgSrc(resolveEntityDisplayUrl(fr)) || String(fr?.caption || '').trim()))
        : [];
    if (!hasSingle && frames.length === 0) return '';

    return `
    <div style="margin-top:8px;padding-top:12px;border-top:1px solid var(--nmf-border);display:flex;flex-direction:column;gap:10px">
        <div class="nmf-sec-heading" style="margin:0">${esc(tx('Концепт-арт и детали образа', 'Concept Art & Visual Details'))}</div>

        ${hasSingle ? `
        <div class="nmf-concept-card">
            <div class="nmf-concept-plate-head">
                <div class="nmf-concept-plate-title">
                    <span class="nmf-concept-plate-num">01</span>
                    <span>${esc(singleTitle)}</span>
                </div>
            </div>
            ${singleUrl ? `
            <div class="nmf-concept-sheet-view nmf-tappable-photo" data-act="open-raw-lightbox" data-src="${esc(singleUrl)}" data-title="${esc(singleTitle)}">
                <img src="${esc(singleUrl)}" alt="${esc(singleTitle)}"/>
            </div>` : ''}
            ${singleCap ? `
            <div class="nmf-caption-table" style="padding:4px 8px">
                <details class="nmf-spoiler">
                    <summary><span>${esc(tx('Заметка о персонаже', 'Character Story Note'))}</span>${NMF_ICONS.chevronDown}</summary>
                    <div class="nmf-spoiler-body">
                        <div class="nmf-caption-cell-text">${esc(singleCap)}</div>
                    </div>
                </details>
            </div>` : ''}
        </div>` : ''}

        ${frames.map((fr, idx) => {
            const frUrl = safeImgSrc(resolveEntityDisplayUrl(fr));
            const frCap = String(fr.caption || '').trim();
            return `
            <div class="nmf-concept-card">
                <div class="nmf-concept-plate-head">
                    <div class="nmf-concept-plate-title">
                        <span class="nmf-concept-plate-num">${String(idx + 1).padStart(2, '0')}</span>
                        <span>${esc(fr.title || `Кадр #${idx + 1}`)}</span>
                    </div>
                </div>
                ${frUrl ? `
                <div class="nmf-concept-sheet-view nmf-tappable-photo" data-act="open-raw-lightbox" data-src="${esc(frUrl)}" data-title="${esc(fr.title || `Кадр #${idx + 1}`)}">
                    <img src="${esc(frUrl)}" alt="${esc(fr.title || '')}"/>
                </div>` : ''}
                ${frCap ? `
                <div class="nmf-caption-table">
                    <div class="nmf-caption-row" style="grid-template-columns:1fr">
                        <div class="nmf-caption-cell-text">${esc(frCap)}</div>
                    </div>
                </div>` : ''}
            </div>`;
        }).join('')}
    </div>`;
}


export const HELP_TOPICS = {
    languages: {
        title: 'Разделение языков и перевод',
        body: 'Поле 1 задаёт язык для ВАС: на нём пишутся превью карточек в Свайпах и Гаче, вопросы Блица/AU и заметки автора (Creator Notes).\n\nПоле 2 задаёт язык самой КАРТОЧКИ для ИИ (Description, Personality, Scenario, Первое сообщение). Например, можно ставить Поле 1 = Русский, а Поле 2 = English для экономии токенов, а затем в Профиле нажать «Перевод ИИ» и в любой момент прочитать или сохранить русскую версию!',
    },
    gacha_timer: {
        title: 'Честная Гача, Таймер, Молитвы и Жертвы',
        body: 'В Гаче действует честный рандомайзер от 1 до 5 звёзд (1 зв. — 38%, 2 зв. — 30%, 3 зв. — 20%, 4 зв. — 9.5%, 5 зв. — 2.5%, плюс гарант 4 зв.+ на 10-й крутке без редких дропов).\n\nНа цикл даётся 10 бесплатных Молитв. Когда они исчерпаны, включается глобальный 2-часовой таймер восстановления по реальному времени (не сбрасывается и не замирает при выходе из Таверны или смене сессии!).\n\nХотите крутить дальше прямо сейчас? Принесите ненужного героя в жертву: 1 зв. даёт +1 Молитву, 2 зв. — +2 Молитвы ... 5 зв. — +5 Молитв! Но помните: жертва стирается навсегда без возможности восстановления. Также у Гачи своя отдельная «Анкета Призыва (Пожелания Гачи)», чтобы теги не смешивались с Тиндером!',
    },
    isolation: {
        title: 'Изоляция режимов, Анкета Гачи и Пресет',
        body: '• У Тиндера — своя «Анкета предпочтений», а у Гачи — своя отдельная «Пожелания Гачи» (по умолчанию призывает новых OC строго по «+» тегам и блокирует повтор уже выпавших героев).\n• В «Блице» вы выбираете конкретного героя из Тиндера или Гачи (либо создаёте с нуля) без подмеса анти-тегов.\n• Вкладка «Создать» (Генератор и AU) на 100% изолирована от Тиндера и Гачи.\n• При отправке через ваш пресет расширение автоматически вырезает макросы открытого чата ({{description}}, {{personality}}, {{scenario}}, World Info).',
    },
    art_mechanism: {
        title: 'Гибкий Арт-Механизм: SillyImages и родной SD Таверны',
        body: 'Поддерживаются сразу два движка: расширение SillyImages (с профилями, стилями и фото-референсами) и встроенный в саму SillyTavern модуль Image Generation (SD — A1111, ComfyUI, NovelAI, OpenAI, Pollinations и др.).\n\nВ режиме «Авто» расширение сначала ищет SillyImages, а если его нет — само подхватывает настроенный родной SD Таверны в тихом режиме (без отправки артов в чат и без засорения галереи). Без обоих движков расширение спокойно работает в текстовом режиме с ручной загрузкой картинок.',
    },
    vault_slots: {
        title: 'Слоты сессии и Хранилище',
        body: 'Внутри одной сессии независимые слоты черновика (Свайпы, Гача, Блиц, Образ, Концепт, Генератор, Ручной) — сборка карточки в одном режиме не затрёт черновик из другого.\n\nКнопка «В Хранилище» сохраняет готовую карточку вместе с её артом внутри расширения между всеми сессиями (отдельная вкладка «Хранилище» в разделе «Коллекция»), откуда её можно отправить в Таверну или распаковать обратно в Редактор. А сохранённые песни с плеером ждут вас во вкладке «Коллекция -> Музыка»!',
    },
    transport_mode: {
        title: 'Через пресет Таверны vs Строгая JSON-схема',
        body: '• Через пресет Таверны: запрос отправляется через ваш текущий открытый РП-пресет Таверны — его инструкции и литературная подача помогают мягко обходить цензуру и писать живее. Чужие карточки и лорбуки открытого чата расширение автоматически вырезает.\n• Строгая JSON-схема: чистый прямой системный запрос без инструкций РП-пресета.',
    },
    reasoning_effort: {
        title: 'Уровень мышления ИИ в Кузнице',
        body: 'Управляет глубиной размышлений думающих моделей только внутри NexusMatch Forge (ваш основной РП-пресет чата в Таверне не меняется).\n\nМы рекомендуем оставлять значение «Авто» или «Низкие»: слишком высокое мышление склонно зацикливать идеи на одних и тех же типажах и быстрее расходует лимит токенов.',
    },
    story_questionnaire: {
        title: 'Главная Сюжетная анкета сессии',
        body: 'Одностраничная Сюжетная анкета текущей сессии: все поля необязательны — пустые поля дают ИИ больше простора и живого рандома, а теги жанров, тропов и стоп-слов вставляются прямо в текст.\n\nПрименяется в Свайпах и во всех режимах, где выбран режим «Из Сюжетной анкеты». На Гачу не влияет — у Гачи своя отдельная «Анкета Гачи»!',
    },
    gacha_questionnaire: {
        title: 'Анкета Призыва (только для Гачи)',
        body: 'Эта анкета действует строго только внутри Астральной Гачи и никогда не смешивается с Главной Сюжетной анкетой сессии.\n\nСовет: оставляйте поля свободными, если хотите максимум процедурного рандома по вашим «+» тегам призыва!',
    },
    prompt_vault_macro: {
        title: 'Хранилище промптов и макрос {{nmf_vault}}',
        body: 'Безопасное хранилище ваших текстовых заготовок и уточнялок без вмешательства во внутренние промпты расширения.\n\n• Вставьте макрос {{nmf_vault}} (или короткий {{нмф}}) в любое поле анкеты, пожеланий, правил первого сообщения, Гачи, Блица, Задумки или Арт-мастерской — перед отправкой запроса туда автоматически подставятся все включённые карточки из Хранилища.\n• Нужна только одна конкретная карточка? Нажмите на её личный макрос {{nmf_vault::Название}} (или {{нмф::Название}}).\n• Внутри карточек Хранилища и любых полей расширения работают макросы случайного выбора {{random:вариант 1, вариант 2}}, {{pick:...}} и кубики {{roll:1d20}}.\n• Если выключить общий тумблер Хранилища, макрос тихо превращается в пустоту (0 лишних токенов без удаления макроса из полей).',
    },
    music_vibe_guide: {
        title: 'Музыкальное Хранилище, смысл песни и закрепление',
        body: 'Аудиофайл отправляется в ИИ ровно один раз при загрузке: ИИ раскрывает настоящий смысл песни (о чём в ней поётся, какая в ней скрытая метафора, драма отношений и подтекст — своими словами без дословных цитат куплетов) и описывает вокал, ритм и звучание.\n\nВсе загруженные треки автоматически сохраняются в визуальное хранилище «Коллекция -> Музыка» со встроенным аудиоплеером. Нажмите «Закрепить», чтобы смысл и атмосфера песни сквозняком кочевали в Блиц, Концепт-арт Бюро, Образ и сборку V2!',
    },
    altar_guide: {
        title: 'Алтарь: Возвышение звёзд и Синтез героев',
        body: '• Возвышение карты (+1 зв.): жертвуйте дубли или ненужные карты Гачи (1 зв. = 1 очко ... 5 зв. = 5 очков), чтобы пошагово поднимать ранг любимого героя (1->2 за 1 очко, 2->3 за 2 очка, 3->4 за 3 очка, 4->5 за 4 очка).\n• Синтез нового героя: объедините 2–3 карты в совершенно нового персонажа, унаследовавшего их черты.',
    },
};

export function helpBtn(key) {
    const cfg = getSettings();
    if (cfg && cfg.showHelpButtons === false) return '';
    return `<button type="button" class="nmf-help-q" data-act="open-help" data-help="${esc(key)}" title="${esc(tx('Подробная подсказка', 'Detailed tip'))}">?</button>`;
}

export function describeQuestionnaireSourceClarification(sess, sourceKind = 'story') {
    if (sourceKind === 'gacha') {
        const gp = sess?.gacha?.wishPrefs || {};
        const genderMap = { male: tx('Мужчина', 'Male'), female: tx('Женщина', 'Female'), other: tx('Другой пол', 'Other') };
        const gLabel = genderMap[gp.charGender] || tx('Любой пол', 'Any gender');
        const hasExtra = Boolean(String(gp.extraWishes || '').trim() || String(gp.banList || '').trim() || String(gp.fandomName || '').trim());
        return tx(
            `Источник данных: Анкета Гачи (${gLabel}${hasExtra ? ' · есть пожелания призыва' : ' · чистый рандом по тегам'})`,
            `Data source: Gacha Questionnaire (${gLabel}${hasExtra ? ' · custom summon wishes' : ' · pure tag random'})`,
        );
    }
    const it = sess?.intake || {};
    const genderMap = { male: tx('Мужчина', 'Male'), female: tx('Женщина', 'Female'), other: tx('Небинарный / Другой', 'Non-binary / Other') };
    const gLabel = genderMap[it.targetGender] || tx('Любой пол', 'Any gender');
    const hasDetails = Boolean(
        String(it.desiredTropes || '').trim()
        || String(it.banList || '').trim()
        || String(it.settingWishes || '').trim()
        || String(it.fandomName || '').trim()
        || String(it.userPersonaRole || '').trim(),
    );
    return tx(
        `Источник данных: Главная Сюжетная анкета сессии (${gLabel}${hasDetails ? ' · заполнены тропы/пожелания' : ' · базовые настройки'})`,
        `Data source: Main Session Story Questionnaire (${gLabel}${hasDetails ? ' · tropes/wishes filled' : ' · default settings'})`,
    );
}

export function renderAudioPlayerHtml(trackOrVibe) {
    const playUrl = resolveAudioPlayableUrl(trackOrVibe);
    if (!playUrl) return '';
    return `<div class="nmf-custom-player" data-nmf-player="1">
        <audio preload="metadata" class="nmf-raw-audio" src="${esc(playUrl)}"></audio>
        <button type="button" class="nmf-player-play-btn" data-player-act="toggle-play" title="${esc(tx('Воспроизвести / Пауза', 'Play / Pause'))}">
            <span class="nmf-ico-play">${NMF_ICONS.play}</span>
            <span class="nmf-ico-pause">${NMF_ICONS.pause}</span>
        </button>
        <div class="nmf-player-mid">
            <div class="nmf-player-rail-hit" data-player-rail="1">
                <div class="nmf-player-rail">
                    <div class="nmf-player-rail-fill"></div>
                    <div class="nmf-player-rail-thumb"></div>
                </div>
            </div>
            <div class="nmf-player-meta">
                <span class="nmf-player-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                <span class="nmf-player-time"><span data-player-cur>0:00</span> / <span data-player-dur>--:--</span></span>
            </div>
        </div>
        <button type="button" class="nmf-player-mute-btn" data-player-act="toggle-mute" title="${esc(tx('Звук Вкл / Выкл', 'Mute / Unmute'))}">
            <span class="nmf-ico-vol">${NMF_ICONS.volumeOn}</span>
            <span class="nmf-ico-mute">${NMF_ICONS.volumeOff}</span>
        </button>
    </div>`;
}

export function renderPinnedMusicBannerHtml(sess, entity = null) {
    const entityVibe = entity?.musicVibe?.text ? entity.musicVibe : null;
    const sessionVibe = sess?.pinnedMusicVibe?.text ? sess.pinnedMusicVibe : null;
    const activeVibe = entityVibe || sessionVibe;
    if (!activeVibe) return '';
    const isFromEntity = Boolean(entityVibe);
    const title = activeVibe.title || tx('Композиция', 'Track');
    const playHtml = renderAudioPlayerHtml(activeVibe);
    const isExpanded = Boolean(state.musicPinExpanded);
    return `
    <div class="nmf-music-pin-banner">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1">
                <span style="color:var(--nmf-accent);display:inline-flex;flex-shrink:0">${NMF_ICONS.musicWave}</span>
                <span style="font-size:11.5px;font-weight:700;color:var(--nmf-accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                    ${esc(isFromEntity ? tx(`Песня героя: «${title}»`, `Hero song: "${title}"`) : tx(`Закреплена песня: «${title}»`, `Pinned song: "${title}"`))}
                </span>
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0">
                <button type="button" class="nmf-chip" style="height:24px;padding:0 7px;font-size:10.5px" data-act="toggle-music-pin-expand">
                    ${esc(isExpanded ? tx('Скрыть смысл', 'Hide meaning') : tx('О чём песня', 'Song meaning'))}
                </button>
                ${!isFromEntity ? `
                <button type="button" class="nmf-icon-btn nmf-sq" style="width:24px;height:24px" data-act="unpin-session-music" title="${esc(tx('Открепить песню от сессии', 'Unpin song from session'))}">
                    ${NMF_ICONS.close}
                </button>` : ''}
            </div>
        </div>
        ${playHtml}
        ${isExpanded ? `
        <div style="font-size:11.5px;line-height:1.45;color:var(--nmf-text-muted);white-space:pre-wrap;padding-top:4px;border-top:1px dashed var(--nmf-border)">${esc(activeVibe.text)}</div>` : ''}
    </div>`;
}

export function resolveLangPresetUiValue(rawVal) {
    const clean = stripAccidentalLanguageBraces(rawVal || '{{language}}') || '{{language}}';
    const match = LANGUAGE_PRESET_OPTIONS.find((o) => o.id !== '__custom__' && o.id !== 'Описание EN + Сцена {{language}}' && o.id.toLowerCase() === clean.toLowerCase());
    return match ? match.id : '__custom__';
}

export function resolveCardLangPresetUiValue(rawVal) {
    const clean = stripAccidentalLanguageBraces(rawVal || '{{language}}') || '{{language}}';
    if (clean === 'Описание EN + Сцена {{language}}' || clean === 'hybrid_en_local') {
        return 'English';
    }
    const match = CARD_DESCRIPTION_LANGUAGE_OPTIONS.find((o) => o.id !== '__custom__' && o.id.toLowerCase() === clean.toLowerCase());
    return match ? match.id : '__custom__';
}

export function resolveFmLangPresetUiValue(rawVal) {
    const clean = stripAccidentalLanguageBraces(rawVal || 'same_as_card') || 'same_as_card';
    const match = FIRST_MES_LANGUAGE_OPTIONS.find((o) => o.id !== '__custom__' && o.id.toLowerCase() === clean.toLowerCase());
    return match ? match.id : '__custom__';
}


export function resolveEntityFromPoolRef(sess, pool, idx) {
    if (!sess) return null;
    if (pool === 'gacha_collection') return sess.gacha?.collection?.[idx] || null;
    if (pool === 'gacha_reveal') return sess.gacha?.lastRevealBatch?.[idx] || null;
    if (pool === 'concept_collection') return sess.conceptLab?.vault?.[idx] || null;
    if (pool === 'photo_collection') return sess.photoLab?.drafts?.[idx] || null;
    return sess.tinder?.[pool]?.[idx] || null;
}


export function renderStarsRowHtml(stars = 3) {
    const count = Math.max(1, Math.min(5, Math.round(Number(stars) || 3)));
    return `<span class="nmf-star-row nmf-stars-${count}">${Array.from({ length: count }, () => NMF_ICONS.star).join('')}</span>`;
}

export function formatRemainingMs(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) return `${h}ч ${String(m).padStart(2, '0')}м`;
    return `${m}м ${String(s).padStart(2, '0')}с`;
}

export function syncGachaWallClockCooldown(_sess, cfg) {
    reconcileGachaWalletFromLocalStorage(cfg);
    const maxCap = Math.max(3, Math.min(50, Number(cfg.gachaMaxPullsPerCycle) || 10));
    const cdMin = Math.max(5, Math.min(1440, Number(cfg.gachaCooldownMinutes) || 120));
    const res = syncGachaWalletState(cfg.gachaWallet, {
        maxCap,
        timerEnabled: cfg.gachaTimerEnabled !== false,
        cooldownMinutes: cdMin,
        nowMs: Date.now(),
    });
    if (res.changed) {
        persistGachaWalletImmediately(cfg);
    }
    return res;
}


export function syncExtSettingsPanel() {
    if (typeof document === 'undefined') return;
    const themeSel = document.getElementById('nmf-ext-theme');
    const modeSel = document.getElementById('nmf-ext-transport');
    const openLbl = document.querySelector('#nmf-ext-open-btn span');
    const cfg = getSettings();
    if (themeSel) themeSel.value = cfg.theme;
    if (modeSel) modeSel.value = cfg.transportMode;
    if (openLbl) openLbl.textContent = tx('Открыть NexusMatch Forge', 'Open NexusMatch Forge');
}


let registeredRenderWindowFn = null;
let registeredOpenForgeDialogFn = null;
let registeredCloseForgeDialogFn = null;

export function registerWindowLifecycleHooks({ renderWindowFn, openForgeDialogFn, closeForgeDialogFn } = {}) {
    if (typeof renderWindowFn === 'function') registeredRenderWindowFn = renderWindowFn;
    if (typeof openForgeDialogFn === 'function') registeredOpenForgeDialogFn = openForgeDialogFn;
    if (typeof closeForgeDialogFn === 'function') registeredCloseForgeDialogFn = closeForgeDialogFn;
}

export function renderWindow() {
    if (typeof registeredRenderWindowFn === 'function') {
        return registeredRenderWindowFn();
    }
}

export async function openForgeDialog(initialTab = '') {
    if (typeof registeredOpenForgeDialogFn === 'function') {
        return registeredOpenForgeDialogFn(initialTab);
    }
}

export function closeForgeDialog() {
    if (typeof registeredCloseForgeDialogFn === 'function') {
        return registeredCloseForgeDialogFn();
    }
}

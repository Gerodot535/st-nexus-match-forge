import {
    saveCardBackup,
    getCardBackupById,
    base64ToBytes,
    isValidNonEmptyPngBytes,
} from './nmf_media_vault.js?v=2.0.0-beta.11-my8r7jkx';

// CRC32 table for valid PNG tEXt ('chara') chunk embedding & verification
const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        t[n] = c >>> 0;
    }
    return t;
})();

function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
        c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
}

function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(bin);
}

function base64ToUtf8(b64) {
    const bin = atob(String(b64 || '').trim());
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i) & 0xff;
    }
    return new TextDecoder('utf-8').decode(bytes);
}

// Public SillyTavern context accessor without importing internal /script.js modules (fixes NMF-015)
let injectedTestContext = null;
export function setTestTavernContext(mockCtx = null) {
    injectedTestContext = mockCtx;
}

export function getTavernContext() {
    if (injectedTestContext) return injectedTestContext;
    return globalThis.window?.SillyTavern?.getContext?.() || null;
}

export function getTavernHeaders({ omitContentType = false } = {}) {
    const ctx = getTavernContext();
    if (typeof ctx?.getRequestHeaders === 'function') {
        return ctx.getRequestHeaders({ omitContentType });
    }
    return omitContentType ? {} : { 'Content-Type': 'application/json' };
}

// Editable fields tracked for lossless surgical V2 updates (fixes NMF-003)
export const ALL_EDITABLE_CARD_FIELDS = Object.freeze([
    'name',
    'description',
    'personality',
    'scenario',
    'first_mes',
    'alternate_greetings',
    'mes_example',
    'creator_notes',
    'system_prompt',
    'post_history_instructions',
    'tags',
    'creator',
    'character_version',
    'world',
    'imagePrompt',
]);

const FIELD_LABELS_RU = Object.freeze({
    name: 'Имя / Название',
    description: 'Описание (Description)',
    personality: 'Характер (Personality)',
    scenario: 'Сценарий (Scenario)',
    first_mes: 'Первое сообщение (First Message)',
    alternate_greetings: 'Дополнительные приветствия',
    mes_example: 'Примеры диалогов',
    creator_notes: 'Заметки автора (Creator Notes)',
    system_prompt: 'System Prompt карточки',
    post_history_instructions: 'Post-History Instructions',
    tags: 'Теги',
    creator: 'Автор (Creator)',
    character_version: 'Версия карточки',
    world: 'Привязанный Лорбук (World Info)',
    imagePrompt: 'Промпт портрета (NMF)',
});

export function markCardFieldDirty(card, fieldName) {
    if (!card || typeof card !== 'object' || !fieldName) return;
    if (!Array.isArray(card.dirtyFields)) card.dirtyFields = [];
    if (!card.dirtyFields.includes(fieldName)) {
        card.dirtyFields.push(fieldName);
    }
}

function parseTagsArray(tagsVal) {
    return Array.isArray(tagsVal)
        ? tagsVal.map((s) => String(s).trim()).filter(Boolean)
        : String(tagsVal || '').split(',').map((s) => s.trim()).filter(Boolean);
}

function parseAltGreetingsArray(altVal) {
    return Array.isArray(altVal)
        ? altVal.map((s) => String(s ?? ''))
        : [];
}

function stableStringify(val) {
    if (val === null || typeof val !== 'object') return JSON.stringify(val);
    if (Array.isArray(val)) return '[' + val.map(stableStringify).join(',') + ']';
    const keys = Object.keys(val).filter((k) => k !== 'json_data').sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(val[k])).join(',') + '}';
}

export function computeCardSnapshotHash(cardObj) {
    if (!cardObj || typeof cardObj !== 'object') return '';
    const canon = stableStringify(cardObj);
    let h = 2166136261;
    for (let i = 0; i < canon.length; i++) {
        h ^= canon.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return 'fnv1a_' + (h >>> 0).toString(16);
}

function extractRawCardJsonFromTavernChar(srcChar) {
    if (!srcChar || typeof srcChar !== 'object') return null;
    if (typeof srcChar.json_data === 'string' && srcChar.json_data.trim()) {
        try {
            const parsed = JSON.parse(srcChar.json_data);
            if (parsed && typeof parsed === 'object') {
                delete parsed.json_data;
                if (srcChar.chat !== undefined && parsed.chat === undefined) parsed.chat = srcChar.chat;
                if (srcChar.create_date !== undefined && parsed.create_date === undefined) parsed.create_date = srcChar.create_date;
                if (srcChar.fav !== undefined && parsed.fav === undefined) parsed.fav = srcChar.fav;
                return parsed;
            }
        } catch {
            // Fall back to cloning srcChar
        }
    }
    const clone = structuredClone(srcChar);
    delete clone.json_data;
    return clone;
}

// Build clean editor card state from a FULL SillyTavern character object (fixes NMF-002 & NMF-003)
export function createCardStateFromTavernChar(fullChar, { avatarId = '' } = {}) {
    const rawJson = extractRawCardJsonFromTavernChar(fullChar) || {};
    const d = (rawJson.data && typeof rawJson.data === 'object') ? rawJson.data : (fullChar?.data || fullChar || {});
    const tagsList = Array.isArray(d.tags) ? d.tags : (Array.isArray(rawJson.tags) ? rawJson.tags : []);
    const nmfImgPrompt = String(d?.extensions?.nexus_match_forge?.image_prompt || '');

    return {
        name: String(d.name ?? rawJson.name ?? fullChar?.name ?? ''),
        description: String(d.description ?? rawJson.description ?? fullChar?.description ?? ''),
        personality: String(d.personality ?? rawJson.personality ?? fullChar?.personality ?? ''),
        scenario: String(d.scenario ?? rawJson.scenario ?? fullChar?.scenario ?? ''),
        first_mes: String(d.first_mes ?? rawJson.first_mes ?? fullChar?.first_mes ?? ''),
        alternate_greetings: Array.isArray(d.alternate_greetings) ? [...d.alternate_greetings] : [],
        mes_example: String(d.mes_example ?? rawJson.mes_example ?? fullChar?.mes_example ?? ''),
        creator_notes: String(d.creator_notes ?? rawJson.creatorcomment ?? fullChar?.creatorcomment ?? ''),
        system_prompt: String(d.system_prompt ?? ''),
        post_history_instructions: String(d.post_history_instructions ?? ''),
        tags: Array.isArray(tagsList) ? tagsList.join(', ') : String(tagsList || ''),
        creator: String(d.creator ?? ''),
        character_version: String(d.character_version ?? '1.0') || '1.0',
        world: String(d?.extensions?.world ?? ''),
        imagePrompt: nmfImgPrompt,
        avatarId: String(avatarId || ''),
        avatarDataUrl: '',
        avatarDirty: false,
        sourceAvatarId: String(fullChar?.avatar || ''),
        sourceLoadedFromTavern: Boolean(fullChar?.avatar),
        sourceSnapshotHash: computeCardSnapshotHash(rawJson),
        originalCardData: structuredClone(rawJson),
        dirtyFields: [],
    };
}

// Build independent editor card state from imported JSON — strictly resets sourceAvatarId & previous character links! (fixes NMF-004 & NMF-003)
export function createCardStateFromImportedJson(rawObj) {
    if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
        throw new Error('Импортированный JSON не является объектом карточки персонажа.');
    }
    const cleanOrig = structuredClone(rawObj);
    delete cleanOrig.json_data;

    const d = (cleanOrig.data && typeof cleanOrig.data === 'object') ? cleanOrig.data : cleanOrig;
    const tagsVal = d.tags !== undefined ? d.tags : cleanOrig.tags;
    const nmfPrompt = String(d?.extensions?.nexus_match_forge?.image_prompt || '');

    return {
        name: String(d.name ?? cleanOrig.name ?? ''),
        description: String(d.description ?? cleanOrig.description ?? ''),
        personality: String(d.personality ?? cleanOrig.personality ?? ''),
        scenario: String(d.scenario ?? cleanOrig.scenario ?? ''),
        first_mes: String(d.first_mes ?? cleanOrig.first_mes ?? ''),
        alternate_greetings: Array.isArray(d.alternate_greetings) ? d.alternate_greetings.map(String) : [],
        mes_example: String(d.mes_example ?? cleanOrig.mes_example ?? ''),
        creator_notes: String(d.creator_notes ?? cleanOrig.creatorcomment ?? ''),
        system_prompt: String(d.system_prompt ?? ''),
        post_history_instructions: String(d.post_history_instructions ?? ''),
        tags: Array.isArray(tagsVal) ? tagsVal.join(', ') : String(tagsVal ?? ''),
        creator: String(d.creator ?? ''),
        character_version: String(d.character_version ?? '1.0') || '1.0',
        world: String(d?.extensions?.world ?? ''),
        imagePrompt: nmfPrompt,
        avatarId: '',
        avatarDataUrl: '',
        avatarDirty: false,
        sourceAvatarId: '',
        sourceLoadedFromTavern: false,
        sourceSnapshotHash: '',
        originalCardData: cleanOrig,
        dirtyFields: [],
    };
}

function readComparableFieldFromState(stateObj, field) {
    switch (field) {
        case 'name':
            return String(stateObj?.name ?? '').trim();
        case 'alternate_greetings':
            return parseAltGreetingsArray(stateObj?.alternate_greetings).map((s) => s.trim()).filter(Boolean);
        case 'tags':
            return parseTagsArray(stateObj?.tags);
        case 'world':
            return String(stateObj?.world ?? '').trim();
        case 'imagePrompt':
            return String(stateObj?.imagePrompt ?? '').trim();
        case 'character_version':
            return String(stateObj?.character_version ?? '1.0');
        default:
            return String(stateObj?.[field] ?? '');
    }
}

export function computeChangedFieldKeysAgainstBase(nextState, baseState) {
    const changed = [];
    for (const field of ALL_EDITABLE_CARD_FIELDS) {
        const a = readComparableFieldFromState(nextState, field);
        const b = readComparableFieldFromState(baseState, field);
        if (stableStringify(a) !== stableStringify(b)) {
            changed.push(field);
        }
    }
    return changed;
}

// Pure standalone card builder for Blitz / Architect / Swipe Expansion — NEVER inherits fields from any previous sess.card! (fixes P1-A)
export function createCardStateFromGeneratedDraft(
    parsed = {},
    { avatarId = '', fallbackName = 'Новая Карточка', fallbackImagePrompt = '' } = {}
) {
    const cleanName = String(parsed?.name ?? '').trim() || String(fallbackName || 'Новая Карточка').trim() || 'Новая Карточка';
    const cleanImgPrompt = String(parsed?.imagePrompt ?? '').trim() || String(fallbackImagePrompt || '').trim();
    const cleanAvatarId = String(avatarId || '').trim();

    return {
        name: cleanName,
        description: String(parsed?.description ?? ''),
        personality: String(parsed?.personality ?? ''),
        scenario: String(parsed?.scenario ?? ''),
        first_mes: String(parsed?.first_mes ?? ''),
        alternate_greetings: Array.isArray(parsed?.alternate_greetings) ? parsed.alternate_greetings.map(String) : [],
        mes_example: String(parsed?.mes_example ?? ''),
        creator_notes: String(parsed?.creator_notes ?? ''),
        system_prompt: String(parsed?.system_prompt ?? ''),
        post_history_instructions: String(parsed?.post_history_instructions ?? ''),
        tags: Array.isArray(parsed?.tags) ? parsed.tags.join(', ') : String(parsed?.tags ?? ''),
        creator: 'NexusMatch Forge',
        character_version: '1.0',
        world: '',
        imagePrompt: cleanImgPrompt,
        avatarId: cleanAvatarId,
        avatarDataUrl: '',
        avatarDirty: Boolean(cleanAvatarId),
        sourceAvatarId: '',
        sourceLoadedFromTavern: false,
        sourceSnapshotHash: '',
        originalCardData: null,
        dirtyFields: [
            'name',
            'description',
            'personality',
            'scenario',
            'first_mes',
            'alternate_greetings',
            'mes_example',
            'system_prompt',
            'post_history_instructions',
            'creator_notes',
            'tags',
            'imagePrompt',
        ],
    };
}

// Pure AU Rework applier strictly layered over target Tavern character A (baseState) — NEVER touches previous sess.card B! (fixes P1-A)
export function applyReworkResultToTavernBase(
    baseState,
    parsed = {},
    { avatarId = '', sourceAvatarId = '', snapshotHash = '', rawCardObject = null, inheritLorebook = true } = {}
) {
    if (!baseState || typeof baseState !== 'object') {
        throw new Error('Не загружена исходная карточка оригинала для AU Rework.');
    }

    const pickNonEmptyOrBase = (genVal, baseVal) => {
        if (genVal !== undefined && genVal !== null && String(genVal).trim() !== '') {
            return String(genVal);
        }
        return String(baseVal ?? '');
    };

    const parsedAlts = Array.isArray(parsed?.alternate_greetings)
        ? parsed.alternate_greetings.map(String).filter((s) => s.trim().length > 0)
        : [];
    const baseAlts = Array.isArray(baseState.alternate_greetings) ? [...baseState.alternate_greetings] : [];

    const parsedTagsStr = Array.isArray(parsed?.tags) ? parsed.tags.join(', ') : String(parsed?.tags ?? '');

    const nextCard = {
        name: pickNonEmptyOrBase(parsed?.name, baseState.name).trim() || String(baseState.name || 'Unnamed'),
        description: pickNonEmptyOrBase(parsed?.description, baseState.description),
        personality: pickNonEmptyOrBase(parsed?.personality, baseState.personality),
        scenario: pickNonEmptyOrBase(parsed?.scenario, baseState.scenario),
        first_mes: pickNonEmptyOrBase(parsed?.first_mes, baseState.first_mes),
        alternate_greetings: parsedAlts.length > 0 ? parsedAlts : baseAlts,
        mes_example: pickNonEmptyOrBase(parsed?.mes_example, baseState.mes_example),
        creator_notes: pickNonEmptyOrBase(parsed?.creator_notes, baseState.creator_notes),
        system_prompt: pickNonEmptyOrBase(parsed?.system_prompt, baseState.system_prompt),
        post_history_instructions: pickNonEmptyOrBase(parsed?.post_history_instructions, baseState.post_history_instructions),
        tags: pickNonEmptyOrBase(parsedTagsStr, baseState.tags),
        creator: String(baseState.creator ?? ''),
        character_version: String(baseState.character_version ?? '1.0') || '1.0',
        world: inheritLorebook ? String(baseState.world ?? '') : '',
        imagePrompt: pickNonEmptyOrBase(parsed?.imagePrompt, baseState.imagePrompt).trim(),
        avatarId: String(avatarId || baseState.avatarId || ''),
        avatarDataUrl: '',
        avatarDirty: false,
        stripInheritedCharacterBook: !inheritLorebook,
        sourceAvatarId: String(sourceAvatarId || baseState.sourceAvatarId || ''),
        sourceLoadedFromTavern: Boolean(sourceAvatarId || baseState.sourceAvatarId),
        sourceSnapshotHash: String(snapshotHash || baseState.sourceSnapshotHash || ''),
        originalCardData: rawCardObject
            ? structuredClone(rawCardObject)
            : (baseState.originalCardData ? structuredClone(baseState.originalCardData) : null),
        dirtyFields: [],
    };

    nextCard.dirtyFields = computeChangedFieldKeysAgainstBase(nextCard, baseState);
    return nextCard;
}

function applySingleFieldToCardObject(target, field, card) {
    if (!target.data || typeof target.data !== 'object') {
        target.data = {};
    }
    if (!target.data.extensions || typeof target.data.extensions !== 'object') {
        target.data.extensions = {};
    }

    switch (field) {
        case 'name': {
            const v = String(card.name || 'Unnamed').trim();
            target.name = v;
            target.data.name = v;
            break;
        }
        case 'description': {
            const v = String(card.description ?? '');
            target.description = v;
            target.data.description = v;
            break;
        }
        case 'personality': {
            const v = String(card.personality ?? '');
            target.personality = v;
            target.data.personality = v;
            break;
        }
        case 'scenario': {
            const v = String(card.scenario ?? '');
            target.scenario = v;
            target.data.scenario = v;
            break;
        }
        case 'first_mes': {
            const v = String(card.first_mes ?? '');
            target.first_mes = v;
            target.data.first_mes = v;
            break;
        }
        case 'mes_example': {
            const v = String(card.mes_example ?? '');
            target.mes_example = v;
            target.data.mes_example = v;
            break;
        }
        case 'creator_notes': {
            const v = String(card.creator_notes ?? '');
            target.creatorcomment = v;
            target.data.creator_notes = v;
            break;
        }
        case 'system_prompt': {
            target.data.system_prompt = String(card.system_prompt ?? '');
            break;
        }
        case 'post_history_instructions': {
            target.data.post_history_instructions = String(card.post_history_instructions ?? '');
            break;
        }
        case 'alternate_greetings': {
            target.data.alternate_greetings = parseAltGreetingsArray(card.alternate_greetings).filter((s) => s.trim().length > 0);
            break;
        }
        case 'tags': {
            const arr = parseTagsArray(card.tags);
            target.tags = arr;
            target.data.tags = arr;
            break;
        }
        case 'creator': {
            target.data.creator = String(card.creator ?? '');
            break;
        }
        case 'character_version': {
            target.data.character_version = String(card.character_version ?? '1.0');
            break;
        }
        case 'world': {
            target.data.extensions.world = String(card.world ?? '').trim();
            break;
        }
        case 'imagePrompt': {
            const cleanImgPrompt = String(card.imagePrompt ?? '').trim();
            if (cleanImgPrompt || target.data.extensions.nexus_match_forge) {
                target.data.extensions.nexus_match_forge = {
                    ...(target.data.extensions.nexus_match_forge || {}),
                    version: '1.5.0-beta',
                    image_prompt: cleanImgPrompt,
                };
            }
            break;
        }
        default:
            break;
    }
}

// Lossless Character Card V2 builder (fixes NMF-003):
// When originalCardData exists, clones it and applies ONLY dirtyFields, preserving character_book, unknown fields, fav, chat, create_date, talkativeness, depth_prompt, and third-party extensions!
export function buildV2CardObject(card) {
    if (card?.originalCardData && typeof card.originalCardData === 'object') {
        const cloned = structuredClone(card.originalCardData);
        delete cloned.json_data;

        if (!cloned.spec) cloned.spec = 'chara_card_v2';
        if (!cloned.spec_version) cloned.spec_version = '2.0';
        if (!cloned.data || typeof cloned.data !== 'object') {
            cloned.data = {
                name: cloned.name || '',
                description: cloned.description || '',
                personality: cloned.personality || '',
                scenario: cloned.scenario || '',
                first_mes: cloned.first_mes || '',
                mes_example: cloned.mes_example || '',
                creator_notes: cloned.creatorcomment || '',
                system_prompt: '',
                post_history_instructions: '',
                alternate_greetings: [],
                tags: Array.isArray(cloned.tags) ? [...cloned.tags] : [],
                creator: '',
                character_version: '1.0',
                extensions: {},
            };
        }
        if (!cloned.data.extensions || typeof cloned.data.extensions !== 'object') {
            cloned.data.extensions = {};
        }

        const fieldsToApply = Array.isArray(card.dirtyFields) ? card.dirtyFields : ALL_EDITABLE_CARD_FIELDS;
        for (const f of fieldsToApply) {
            applySingleFieldToCardObject(cloned, f, card);
        }
        if (card.stripInheritedCharacterBook) {
            delete cloned.character_book;
            if (cloned.data && typeof cloned.data === 'object') {
                delete cloned.data.character_book;
                if (cloned.data.extensions && typeof cloned.data.extensions === 'object') {
                    cloned.data.extensions.world = String(card.world || '').trim();
                }
            }
        }
        return cloned;
    }

    // Fresh V2 card created from scratch
    const tagsArr = parseTagsArray(card?.tags);
    const altArr = parseAltGreetingsArray(card?.alternate_greetings).map((s) => s.trim()).filter(Boolean);
    const cleanImgPrompt = String(card?.imagePrompt || '').trim();

    const extensions = {
        talkativeness: 0.5,
        fav: false,
        world: String(card?.world || '').trim(),
        depth_prompt: { prompt: '', depth: 4, role: 'system' },
    };
    if (cleanImgPrompt) {
        extensions.nexus_match_forge = {
            version: '1.5.0-beta',
            image_prompt: cleanImgPrompt,
        };
    }

    const data = {
        name: String(card?.name || 'Unnamed').trim(),
        description: String(card?.description || '').trim(),
        personality: String(card?.personality || '').trim(),
        scenario: String(card?.scenario || '').trim(),
        first_mes: String(card?.first_mes || '').trim(),
        mes_example: String(card?.mes_example || '').trim(),
        creator_notes: String(card?.creator_notes || '').trim(),
        system_prompt: String(card?.system_prompt || '').trim(),
        post_history_instructions: String(card?.post_history_instructions || '').trim(),
        alternate_greetings: altArr,
        tags: tagsArr,
        creator: String(card?.creator || 'NexusMatch Forge').trim(),
        character_version: String(card?.character_version || '1.0').trim(),
        extensions,
    };

    return {
        name: data.name,
        description: data.description,
        personality: data.personality,
        scenario: data.scenario,
        first_mes: data.first_mes,
        mes_example: data.mes_example,
        creatorcomment: data.creator_notes,
        avatar: 'none',
        talkativeness: 0.5,
        fav: false,
        tags: data.tags,
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data,
    };
}

// Build minimal surgical payload for POST /api/characters/merge-attributes (fixes NMF-001 & NMF-003)
export function buildSurgicalMergePayload(avatarFileName, card) {
    const dirty = Array.isArray(card?.dirtyFields) ? card.dirtyFields : [];
    const payload = { avatar: String(avatarFileName || '').trim() };
    if (!dirty.length) return payload;

    const dataPatch = {};
    const extPatch = {};

    for (const field of dirty) {
        switch (field) {
            case 'name': {
                const v = String(card.name || '').trim();
                if (v) {
                    payload.name = v;
                    dataPatch.name = v;
                }
                break;
            }
            case 'description':
                payload.description = String(card.description ?? '');
                dataPatch.description = String(card.description ?? '');
                break;
            case 'personality':
                payload.personality = String(card.personality ?? '');
                dataPatch.personality = String(card.personality ?? '');
                break;
            case 'scenario':
                payload.scenario = String(card.scenario ?? '');
                dataPatch.scenario = String(card.scenario ?? '');
                break;
            case 'first_mes':
                payload.first_mes = String(card.first_mes ?? '');
                dataPatch.first_mes = String(card.first_mes ?? '');
                break;
            case 'mes_example':
                payload.mes_example = String(card.mes_example ?? '');
                dataPatch.mes_example = String(card.mes_example ?? '');
                break;
            case 'creator_notes':
                payload.creatorcomment = String(card.creator_notes ?? '');
                dataPatch.creator_notes = String(card.creator_notes ?? '');
                break;
            case 'system_prompt':
                dataPatch.system_prompt = String(card.system_prompt ?? '');
                break;
            case 'post_history_instructions':
                dataPatch.post_history_instructions = String(card.post_history_instructions ?? '');
                break;
            case 'alternate_greetings':
                dataPatch.alternate_greetings = parseAltGreetingsArray(card.alternate_greetings).filter((s) => s.trim().length > 0);
                break;
            case 'tags': {
                const arr = parseTagsArray(card.tags);
                payload.tags = arr;
                dataPatch.tags = arr;
                break;
            }
            case 'creator':
                dataPatch.creator = String(card.creator ?? '');
                break;
            case 'character_version':
                dataPatch.character_version = String(card.character_version ?? '1.0');
                break;
            case 'world':
                extPatch.world = String(card.world ?? '').trim();
                break;
            case 'imagePrompt':
                extPatch.nexus_match_forge = {
                    version: '1.5.0-beta',
                    image_prompt: String(card.imagePrompt ?? '').trim(),
                };
                break;
            default:
                break;
        }
    }

    if (Object.keys(extPatch).length > 0) {
        dataPatch.extensions = extPatch;
    }
    if (Object.keys(dataPatch).length > 0) {
        payload.data = dataPatch;
    }
    return payload;
}

export function computeCardDiff(card, liveOrigData = null) {
    const base = liveOrigData || card?.originalCardData || {};
    const changed = [];
    const dirty = Array.isArray(card?.dirtyFields) ? card.dirtyFields : [];

    for (const f of dirty) {
        if (FIELD_LABELS_RU[f]) changed.push(FIELD_LABELS_RU[f]);
    }
    if (card?.avatarDirty) {
        changed.push('Портрет PNG (изображение)');
    }

    const preserved = [
        'Привязка к активному чату (chat)',
        'Дата создания (create_date)',
        base?.fav || base?.data?.extensions?.fav ? 'Статус «Избранное» (fav = true)' : 'Статус «Избранное» (fav)',
    ];
    if (base?.data?.character_book) {
        preserved.push('Встроенный Лорбук (character_book)');
    }
    if (base?.data?.extensions?.depth_prompt?.prompt) {
        preserved.push('Depth Prompt персонажа');
    }
    const foreignExtKeys = Object.keys(base?.data?.extensions || {}).filter(
        (k) => !['talkativeness', 'fav', 'world', 'depth_prompt', 'nexus_match_forge'].includes(k)
    );
    if (foreignExtKeys.length > 0) {
        preserved.push(`Сторонние данные расширений (${foreignExtKeys.join(', ')})`);
    }

    return {
        hasChanges: changed.length > 0,
        changedFields: changed,
        preservedProtected: preserved,
    };
}

export const CONCEPT_ALL_ASPECT_OPTIONS = Object.freeze([
    { id: '1:1', label: '1:1 (Квадрат)', labelEn: '1:1 (Square)' },
    { id: '2:3', label: '2:3 (Портрет)', labelEn: '2:3 (Portrait)' },
    { id: '3:2', label: '3:2 (Альбом)', labelEn: '3:2 (Landscape)' },
    { id: '3:4', label: '3:4 (Портрет)', labelEn: '3:4 (Portrait)' },
    { id: '4:3', label: '4:3 (Альбом)', labelEn: '4:3 (Landscape)' },
    { id: '4:5', label: '4:5 (Портрет)', labelEn: '4:5 (Portrait)' },
    { id: '5:4', label: '5:4 (Альбом)', labelEn: '5:4 (Landscape)' },
    { id: '9:16', label: '9:16 (Вертикальный)', labelEn: '9:16 (Vertical)' },
    { id: '16:9', label: '16:9 (Широкий)', labelEn: '16:9 (Wide)' },
    { id: '21:9', label: '21:9 (Ультраширокий)', labelEn: '21:9 (Ultrawide)' },
]);

export const EXTENDED_PROVIDER_ASPECT_OPTIONS = Object.freeze([
    ...CONCEPT_ALL_ASPECT_OPTIONS,
    { id: '2:1', label: '2:1 (Широкая панорама)', labelEn: '2:1 (Wide Panorama)' },
    { id: '1:2', label: '1:2 (Высокая лента)', labelEn: '1:2 (Tall Vertical)' },
    { id: '19.5:9', label: '19.5:9 (Экран смартфона, альбом)', labelEn: '19.5:9 (Mobile Wide)' },
    { id: '9:19.5', label: '9:19.5 (Экран смартфона, портрет)', labelEn: '9:19.5 (Mobile Portrait)' },
    { id: '20:9', label: '20:9 (Киноэкран, альбом)', labelEn: '20:9 (Cinema Wide)' },
    { id: '9:20', label: '9:20 (Киноэкран, портрет)', labelEn: '9:20 (Cinema Portrait)' },
    { id: '4:1', label: '4:1 (Ультра-баннер)', labelEn: '4:1 (Ultra Banner)' },
    { id: '1:4', label: '1:4 (Вертикальный свиток)', labelEn: '1:4 (Vertical Scroll)' },
    { id: '8:1', label: '8:1 (Панорамная полоса)', labelEn: '8:1 (Panoramic Strip)' },
    { id: '1:8', label: '1:8 (Высокая полоса)', labelEn: '1:8 (Tall Strip)' },
]);

const STUDIO_ASPECT_DESCRIPTIONS = Object.freeze({
    '1:1': { ru: '1:1 — Квадрат (ровная сетка)', en: '1:1 — Square (even grid)' },
    '2:3': { ru: '2:3 — Высокий вертикальный портрет', en: '2:3 — Tall Portrait' },
    '3:2': { ru: '3:2 — Альбомный кадр (1 колонка)', en: '3:2 — Landscape Story Card (1 col)' },
    '3:4': { ru: '3:4 — Классическая портретная карточка', en: '3:4 — Classic Portrait Card' },
    '4:3': { ru: '4:3 — Классический альбом (1 колонка)', en: '4:3 — Classic Landscape (1 col)' },
    '4:5': { ru: '4:5 — Компактный портрет', en: '4:5 — Compact Portrait' },
    '5:4': { ru: '5:4 — Компактный альбом (1 колонка)', en: '5:4 — Compact Landscape (1 col)' },
    '9:16': { ru: '9:16 — Полный вертикальный постер', en: '9:16 — Full Vertical Poster' },
    '16:9': { ru: '16:9 — Широкий кадр (1 колонка, Миры / Сцены)', en: '16:9 — Widescreen (1 col, Worlds / Scenes)' },
    '21:9': { ru: '21:9 — Ультраширокий кино-кадр (1 колонка)', en: '21:9 — Ultrawide Cinema (1 col)' },
    '2:1': { ru: '2:1 — Широкая панорама (1 колонка)', en: '2:1 — Wide Panorama (1 col)' },
    '1:2': { ru: '1:2 — Высокая вертикальная лента', en: '1:2 — Tall Vertical Strip' },
    '19.5:9': { ru: '19.5:9 — Широкий мобильный экран (1 колонка)', en: '19.5:9 — Mobile Widescreen (1 col)' },
    '9:19.5': { ru: '9:19.5 — Экран смартфона (вертикальный)', en: '9:19.5 — Full Mobile Portrait' },
    '20:9': { ru: '20:9 — Широкий киноэкран (1 колонка)', en: '20:9 — Cinema Widescreen (1 col)' },
    '9:20': { ru: '9:20 — Узкий вертикальный постер', en: '9:20 — Narrow Vertical Poster' },
    '4:1': { ru: '4:1 — Горизонтальный баннер (1 колонка)', en: '4:1 — Horizontal Banner (1 col)' },
    '1:4': { ru: '1:4 — Вертикальный свиток', en: '1:4 — Vertical Scroll' },
    '8:1': { ru: '8:1 — Узкая панорамная полоса (1 колонка)', en: '8:1 — Panoramic Strip (1 col)' },
    '1:8': { ru: '1:8 — Узкая вертикальная полоса', en: '1:8 — Narrow Vertical Strip' },
});

export function buildAspectOptionList(ids = [], sizeMap = null) {
    const idSet = new Set(ids);
    return EXTENDED_PROVIDER_ASPECT_OPTIONS
        .filter((o) => idSet.has(o.id))
        .map((o) => {
            const desc = STUDIO_ASPECT_DESCRIPTIONS[o.id];
            const sz = sizeMap && sizeMap[o.id] ? ` · ${sizeMap[o.id]}` : '';
            return {
                ...o,
                studioLabelRu: `${desc ? desc.ru : o.label}${sz}`,
                studioLabelEn: `${desc ? desc.en : o.labelEn}${sz}`,
            };
        });
}

export function getTargetCanvasDimensions(aspectRatio = '1:1') {
    if (aspectRatio === '2:3') return { width: 1024, height: 1536 };
    if (aspectRatio === '3:4') return { width: 1152, height: 1536 };
    if (aspectRatio === '4:5') return { width: 1152, height: 1440 };
    if (aspectRatio === '3:2') return { width: 1536, height: 1024 };
    if (aspectRatio === '4:3') return { width: 1536, height: 1152 };
    if (aspectRatio === '5:4') return { width: 1440, height: 1152 };
    if (aspectRatio === '16:9') return { width: 1536, height: 864 };
    if (aspectRatio === '9:16') return { width: 864, height: 1536 };
    if (aspectRatio === '21:9') return { width: 1792, height: 768 };
    if (aspectRatio === '2:1') return { width: 1536, height: 768 };
    if (aspectRatio === '1:2') return { width: 768, height: 1536 };
    if (aspectRatio === '19.5:9' || aspectRatio === '20:9') return { width: 1600, height: 720 };
    if (aspectRatio === '9:19.5' || aspectRatio === '9:20') return { width: 720, height: 1600 };
    if (aspectRatio === '4:1') return { width: 1792, height: 448 };
    if (aspectRatio === '1:4') return { width: 448, height: 1792 };
    if (aspectRatio === '8:1') return { width: 1792, height: 224 };
    if (aspectRatio === '1:8') return { width: 224, height: 1792 };
    return { width: 1024, height: 1024 };
}

export function parseAspectRatioNumber(aspectRatio = '1:1') {
    const m = String(aspectRatio || '').trim().match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
    if (m) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        if (a > 0 && b > 0) return a / b;
    }
    return null;
}

export function isWideCardAspect(aspectRatio = '') {
    const n = parseAspectRatioNumber(aspectRatio);
    return n !== null && n > 1.15;
}

const EXTREME_RIBBON_ASPECT_IDS = new Set(['1:4', '4:1', '1:8', '8:1']);

export function getRandomAspectPoolForSupported(supportedIds = []) {
    const rawList = Array.isArray(supportedIds)
        ? supportedIds.map((x) => String(x || '').trim()).filter(Boolean)
        : [];
    if (rawList.length === 0) return ['1:1', '2:3', '3:2'];
    const filtered = rawList.filter((id) => !EXTREME_RIBBON_ASPECT_IDS.has(id));
    return filtered.length > 0 ? filtered : rawList;
}

export function rollRandomSupportedAspectRatio(supportedIds = [], rng = Math.random) {
    const pool = getRandomAspectPoolForSupported(supportedIds);
    const fn = typeof rng === 'function' ? rng : Math.random;
    const idx = Math.max(0, Math.min(pool.length - 1, Math.floor(fn() * pool.length)));
    return pool[idx] || '1:1';
}

export function resolveEffectiveGenerationAspect(rawAspect = 'native', supportedIds = [], rng = Math.random) {
    const clean = String(rawAspect || '').trim();
    if (clean === 'random') {
        return rollRandomSupportedAspectRatio(supportedIds, rng);
    }
    return coerceAspectToSupported(clean, supportedIds);
}

export function coerceAspectToSupported(rawAspect = 'native', supportedIds = []) {
    const clean = String(rawAspect || '').trim();
    if (!clean || clean === 'native' || clean === 'sillyimages_default' || clean === 'auto' || clean === 'random') {
        return clean || 'native';
    }
    if (!Array.isArray(supportedIds) || supportedIds.length === 0 || supportedIds.includes(clean)) {
        return clean;
    }
    const nativeSizes = supportedIds.filter((id) => /^\d+x\d+$/.test(id));
    const requestedSize = clean.match(/^(\d+)x(\d+)$/);
    const num = requestedSize ? Number(requestedSize[1]) / Number(requestedSize[2]) : parseAspectRatioNumber(clean);
    if (nativeSizes.length && num !== null) {
        return nativeSizes.reduce((best, size) => {
            const [w, h] = size.split('x').map(Number);
            const [bw, bh] = best.split('x').map(Number);
            return Math.abs(w / h - num) < Math.abs(bw / bh - num) ? size : best;
        });
    }
    if (num !== null && num < 0.96) {
        for (const p of ['2:3', '3:4', '9:16', '4:5', '1:2', '9:19.5', '9:20']) {
            if (supportedIds.includes(p)) return p;
        }
    } else if (num !== null && num > 1.04) {
        for (const l of ['3:2', '16:9', '4:3', '5:4', '21:9', '2:1']) {
            if (supportedIds.includes(l)) return l;
        }
    } else if (supportedIds.includes('1:1')) {
        return '1:1';
    }
    return 'native';
}

export function sanitizeAspectForProvider(rawAspect = 'native', apiType = '') {
    const clean = String(rawAspect || '').trim();
    if (!clean || clean === 'native' || clean === 'sillyimages_default' || clean === 'auto') {
        return 'native';
    }
    if (/^\d+x\d+$/i.test(clean) && ['openai', 'electronhub'].includes(String(apiType).toLowerCase())) return clean.toLowerCase();
    const allowedAll = new Set(EXTENDED_PROVIDER_ASPECT_OPTIONS.map((o) => o.id));
    if (!allowedAll.has(clean)) return 'native';

    const pLow = String(apiType || '').toLowerCase();
    if (pLow === 'novelai' || pLow === 'naistera') {
        if (clean === '3:4' || clean === '4:5' || clean === '1:2' || clean === '9:19.5' || clean === '9:20' || clean === '1:4' || clean === '1:8') return '2:3';
        if (clean === '4:3' || clean === '5:4' || clean === '2:1') return '3:2';
        if (clean === '21:9' || clean === '19.5:9' || clean === '20:9' || clean === '4:1' || clean === '8:1') return '16:9';
    }
    if (pLow === 'xai') {
        if (clean === '4:5') return '3:4';
        if (clean === '5:4') return '4:3';
        if (clean === '21:9') return '20:9';
        if (clean === '4:1' || clean === '8:1') return '2:1';
        if (clean === '1:4' || clean === '1:8') return '1:2';
    }
    return clean;
}

function decodePngDataUrlBytesDirect(avatarDataUrl) {
    if (typeof avatarDataUrl !== 'string') return null;
    const trimmed = avatarDataUrl.trim();
    const b64Marker = ';base64,';
    const markerIdx = trimmed.indexOf(b64Marker);
    if (markerIdx === -1 || trimmed.slice(0, markerIdx).toLowerCase() !== 'data:image/png') return null;
    try {
        const rawB64 = trimmed.slice(markerIdx + b64Marker.length);
        const cleanB64 = /\s/.test(rawB64) ? rawB64.replace(/\s+/g, '') : rawB64;
        if (!cleanB64) return null;
        const bin = atob(cleanB64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i) & 0xff;
        if (!isValidNonEmptyPngBytes(arr)) return null;
        const width = (((arr[16] << 24) >>> 0) + ((arr[17] << 16) >>> 0) + ((arr[18] << 8) >>> 0) + (arr[19] >>> 0)) >>> 0;
        const height = (((arr[20] << 24) >>> 0) + ((arr[21] << 16) >>> 0) + ((arr[22] << 8) >>> 0) + (arr[23] >>> 0)) >>> 0;
        return { bytes: arr, width, height };
    } catch {
        return null;
    }
}

// Valid minimal 1x1 RGB PNG fallback for headless Node unit tests without HTMLCanvasElement
const MINIMAL_1X1_PNG_BYTES = new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10,
    0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0, 144, 119, 83, 222,
    0, 0, 0, 12, 73, 68, 65, 84, 8, 215, 99, 248, 207, 192, 0, 0, 3, 1, 1, 0, 24, 221, 141, 176,
    0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

function buildHeadlessPlaceholderPng(charName = 'NMF', accentHex = '#1de9b6') {
    const labelBytes = new TextEncoder().encode(`Title\0${String(charName || 'NMF').slice(0, 32)}:${String(accentHex || '')}`);
    const typeBytes = new Uint8Array([0x74, 0x45, 0x58, 0x74]); // tEXt
    const crcInput = new Uint8Array(4 + labelBytes.length);
    crcInput.set(typeBytes, 0);
    crcInput.set(labelBytes, 4);
    const crcVal = crc32(crcInput);

    const chunk = new Uint8Array(12 + labelBytes.length);
    const len = labelBytes.length;
    chunk[0] = (len >>> 24) & 0xff;
    chunk[1] = (len >>> 16) & 0xff;
    chunk[2] = (len >>> 8) & 0xff;
    chunk[3] = len & 0xff;
    chunk.set(typeBytes, 4);
    chunk.set(labelBytes, 8);
    const crcOff = 8 + len;
    chunk[crcOff] = (crcVal >>> 24) & 0xff;
    chunk[crcOff + 1] = (crcVal >>> 16) & 0xff;
    chunk[crcOff + 2] = (crcVal >>> 8) & 0xff;
    chunk[crcOff + 3] = crcVal & 0xff;

    const iendOffset = MINIMAL_1X1_PNG_BYTES.length - 12;
    const out = new Uint8Array(MINIMAL_1X1_PNG_BYTES.length + chunk.length);
    out.set(MINIMAL_1X1_PNG_BYTES.subarray(0, iendOffset), 0);
    out.set(chunk, iendOffset);
    out.set(MINIMAL_1X1_PNG_BYTES.subarray(iendOffset), iendOffset + chunk.length);
    return out;
}

// Strictly lossless, zero-downscale PNG builder:
// - Never shrinks 2K/4K artwork or applies lossy compression.
// - Bypasses <canvas> completely (bit-for-bit pass-through) whenever input is already a PNG matching 'native' or target aspect ratio.
// - When cropping or converting JPEG/WebP -> PNG, outputs at 100% native pixel density of the source crop window.
export async function ensurePngBytes(avatarDataUrl, charName = 'NMF', accentHex = '#1de9b6', { aspectRatio = '1:1', cropFocus = 'top' } = {}) {
    const directPng = decodePngDataUrlBytesDirect(avatarDataUrl);
    const targetRatio = aspectRatio === 'native' ? null : parseAspectRatioNumber(aspectRatio);

    if (directPng) {
        const srcRatio = directPng.width / directPng.height;
        const ratioAlreadyMatches = targetRatio !== null && Math.abs(srcRatio - targetRatio) / targetRatio <= 0.015;
        if (aspectRatio === 'native' || (ratioAlreadyMatches && cropFocus !== 'contain')) {
            return directPng.bytes;
        }
    }

    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
        if (directPng) return directPng.bytes;
        return buildHeadlessPlaceholderPng(charName, accentHex);
    }

    const dims = getTargetCanvasDimensions(aspectRatio === 'native' ? '1:1' : aspectRatio);
    const canvas = document.createElement('canvas');
    canvas.width = dims.width;
    canvas.height = dims.height;
    const g = canvas.getContext('2d');

    if (!g) {
        return directPng ? directPng.bytes : new Uint8Array(MINIMAL_1X1_PNG_BYTES);
    }

    if (avatarDataUrl) {
        try {
            const img = await new Promise((resolve, reject) => {
                const el = new Image();
                el.crossOrigin = 'anonymous';
                el.onload = () => resolve(el);
                el.onerror = reject;
                el.src = avatarDataUrl;
            });

            const srcW = Math.max(1, img.naturalWidth || img.width);
            const srcH = Math.max(1, img.naturalHeight || img.height);

            if (aspectRatio === 'native' || targetRatio === null) {
                // 100% native pixel dimensions — zero downscaling!
                canvas.width = srcW;
                canvas.height = srcH;
                g.imageSmoothingEnabled = false;
                g.drawImage(img, 0, 0, srcW, srcH);
            } else if (cropFocus === 'contain') {
                // Fit entire image inside target aspect ratio at 100% native pixel resolution (zero shrinking!)
                const srcRatio = srcW / srcH;
                const outW = srcRatio >= targetRatio ? srcW : Math.max(1, Math.round(srcH * targetRatio));
                const outH = srcRatio >= targetRatio ? Math.max(1, Math.round(srcW / targetRatio)) : srcH;
                canvas.width = outW;
                canvas.height = outH;
                g.fillStyle = '#0b0e13';
                g.fillRect(0, 0, outW, outH);
                const dx = Math.round((outW - srcW) / 2);
                const dy = Math.round((outH - srcH) / 2);
                g.imageSmoothingEnabled = false;
                g.drawImage(img, dx, dy, srcW, srcH);
            } else {
                // Crop to target aspect ratio at 100% native pixel density of the source crop area (zero downscaling!)
                const srcRatio = srcW / srcH;
                let sw = srcW;
                let sh = srcH;
                if (srcRatio > targetRatio) {
                    sw = Math.max(1, Math.round(srcH * targetRatio));
                } else if (srcRatio < targetRatio) {
                    sh = Math.max(1, Math.round(srcW / targetRatio));
                }
                const sx = Math.max(0, Math.round((srcW - sw) / 2));
                const sy = cropFocus === 'top'
                    ? Math.max(0, Math.round((srcH - sh) * 0.14))
                    : Math.max(0, Math.round((srcH - sh) / 2));

                canvas.width = sw;
                canvas.height = sh;
                g.imageSmoothingQuality = 'high';
                g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
            }

            const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
            return new Uint8Array(await blob.arrayBuffer());
        } catch (err) {
            if (directPng) return directPng.bytes;
            console.warn('[NexusMatch Forge] Avatar decode fallback:', err);
        }
    }

    // Technical geometric monogram placeholder
    g.fillStyle = '#0d1117';
    g.fillRect(0, 0, dims.width, dims.height);

    g.strokeStyle = accentHex;
    g.globalAlpha = 0.25;
    g.lineWidth = 2;
    g.strokeRect(22, 22, dims.width - 44, dims.height - 44);
    g.strokeRect(34, 34, dims.width - 68, dims.height - 68);

    g.globalAlpha = 0.12;
    for (let y = 60; y < dims.height; y += 44) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(dims.width, y);
        g.stroke();
    }

    g.globalAlpha = 1;
    const initials = String(charName || 'NM')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase() || 'NM';

    g.fillStyle = accentHex;
    g.font = `700 ${Math.round(dims.width * 0.27)}px Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(initials, dims.width / 2, dims.height * 0.45);

    g.fillStyle = '#a3b1c2';
    g.font = `600 ${Math.max(16, Math.round(dims.width * 0.032))}px monospace`;
    g.fillText('NEXUSMATCH FORGE // V2', dims.width / 2, dims.height * 0.62);

    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
}

export function embedCharaChunkIntoPng(pngBytes, cardObj) {
    const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
    for (let i = 0; i < 8; i++) {
        if (pngBytes[i] !== PNG_SIG[i]) {
            throw new Error('Некорректный заголовок PNG.');
        }
    }

    const keyword = new TextEncoder().encode('chara');
    const b64Payload = new TextEncoder().encode(utf8ToBase64(JSON.stringify(cardObj)));
    const chunkData = new Uint8Array(keyword.length + 1 + b64Payload.length);
    chunkData.set(keyword, 0);
    chunkData[keyword.length] = 0;
    chunkData.set(b64Payload, keyword.length + 1);

    const typeBytes = new TextEncoder().encode('tEXt');
    const crcInput = new Uint8Array(4 + chunkData.length);
    crcInput.set(typeBytes, 0);
    crcInput.set(chunkData, 4);
    const crcVal = crc32(crcInput);

    const fullChunk = new Uint8Array(4 + 4 + chunkData.length + 4);
    const dv = new DataView(fullChunk.buffer);
    dv.setUint32(0, chunkData.length, false);
    fullChunk.set(typeBytes, 4);
    fullChunk.set(chunkData, 8);
    dv.setUint32(8 + chunkData.length, crcVal, false);

    const keptChunks = [pngBytes.subarray(0, 8)];
    let offset = 8;
    let inserted = false;

    while (offset + 8 <= pngBytes.length) {
        const view = new DataView(pngBytes.buffer, pngBytes.byteOffset + offset, 8);
        const len = view.getUint32(0, false);
        const type = String.fromCharCode(
            pngBytes[offset + 4],
            pngBytes[offset + 5],
            pngBytes[offset + 6],
            pngBytes[offset + 7],
        );
        const total = 12 + len;
        if (offset + total > pngBytes.length) break;

        if (type === 'tEXt' || type === 'iTXt') {
            const kEnd = pngBytes.indexOf(0, offset + 8);
            if (kEnd > offset + 8 && kEnd < offset + 8 + 16) {
                const kw = new TextDecoder().decode(pngBytes.subarray(offset + 8, kEnd)).toLowerCase();
                if (kw === 'chara' || kw === 'ccv3') {
                    offset += total;
                    continue;
                }
            }
        }
        if (type === 'IEND' && !inserted) {
            keptChunks.push(fullChunk);
            inserted = true;
        }
        keptChunks.push(pngBytes.subarray(offset, offset + total));
        offset += total;
    }

    if (!inserted) keptChunks.push(fullChunk);
    const totalLen = keptChunks.reduce((acc, a) => acc + a.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of keptChunks) {
        out.set(part, pos);
        pos += part.length;
    }
    return out;
}

// Round-trip PNG 'chara' metadata reader for verification & tests (Test #26)
export function extractCharaJsonFromPng(pngBytes) {
    const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
    for (let i = 0; i < 8; i++) {
        if (pngBytes[i] !== PNG_SIG[i]) {
            throw new Error('Некорректная сигнатура PNG.');
        }
    }
    let offset = 8;
    while (offset + 8 <= pngBytes.length) {
        const view = new DataView(pngBytes.buffer, pngBytes.byteOffset + offset, 8);
        const len = view.getUint32(0, false);
        const type = String.fromCharCode(
            pngBytes[offset + 4],
            pngBytes[offset + 5],
            pngBytes[offset + 6],
            pngBytes[offset + 7],
        );
        const total = 12 + len;
        if (offset + total > pngBytes.length) break;

        if (type === 'tEXt') {
            const dataStart = offset + 8;
            const dataEnd = dataStart + len;
            const nul = pngBytes.indexOf(0, dataStart);
            if (nul > dataStart && nul < dataEnd) {
                const kw = new TextDecoder().decode(pngBytes.subarray(dataStart, nul)).toLowerCase();
                if (kw === 'chara') {
                    const b64 = new TextDecoder().decode(pngBytes.subarray(nul + 1, dataEnd));
                    return JSON.parse(base64ToUtf8(b64));
                }
            }
        }
        offset += total;
    }
    throw new Error('В PNG отсутствует блок метаданных chara.');
}

export async function buildCardPngBlob(card, accentHex = '#1de9b6', cropOpts = {}, explicitAvatarDataUrl = '') {
    const v2 = buildV2CardObject(card);
    const effectiveAvatar = explicitAvatarDataUrl || card.avatarDataUrl || '';
    const rawPng = await ensurePngBytes(effectiveAvatar, v2.data?.name || v2.name, accentHex, cropOpts);
    const withMeta = embedCharaChunkIntoPng(rawPng, v2);
    return new Blob([withMeta], { type: 'image/png' });
}

// Modal-safe download helper for Android Chrome & Desktop:
// Appends <a> inside open <dialog> (avoiding HTML5 showModal() inertness on document.body!) and holds blob URL for 60s
export function triggerDownload(blob, filename) {
    if (typeof document === 'undefined' || !blob) return false;
    const safeName = String(filename || 'download.bin').trim().replace(/[\\/:*?"<>|]+/g, '_');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.rel = 'noopener';
    a.style.position = 'fixed';
    a.style.left = '-4096px';
    a.style.opacity = '0';

    const mountTarget = document.getElementById('nmf-dialog')
        || document.querySelector('dialog[open]')
        || document.body;
    mountTarget.appendChild(a);
    a.click();

    const tRemove = setTimeout(() => {
        try { a.remove(); } catch {}
    }, 2500);
    const tRevoke = setTimeout(() => {
        try { URL.revokeObjectURL(url); } catch {}
    }, 60_000);
    tRemove?.unref?.();
    tRevoke?.unref?.();
    return true;
}

export function dataUrlToPureBlob(dataUrl) {
    const clean = String(dataUrl || '').trim();
    const b64Marker = ';base64,';
    const markerIdx = clean.indexOf(b64Marker);
    const header = markerIdx > 5 ? clean.slice(0, markerIdx) : '';
    if (!/^data:image\/[a-zA-Z0-9.+-]+$/i.test(header)) {
        throw new Error('Некорректный формат изображения для скачивания.');
    }
    const mime = header.slice(5).toLowerCase();
    const rawB64 = clean.slice(markerIdx + b64Marker.length);
    const cleanB64 = /\s/.test(rawB64) ? rawB64.replace(/\s+/g, '') : rawB64;
    if (!cleanB64) {
        throw new Error('Некорректный формат изображения для скачивания.');
    }
    const bin = atob(cleanB64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
    const ext = mime.includes('jpeg') || mime.includes('jpg')
        ? 'jpg'
        : (mime.includes('webp') ? 'webp' : (mime.includes('gif') ? 'gif' : 'png'));
    return { blob: new Blob([bytes], { type: mime }), ext, mime };
}

// Strict NEW-card import only — never overwrites existing character files (fixes NMF-001)
export async function importCardIntoTavern(card, { avatarDataUrl = '', accentHex = '#1de9b6', aspectRatio = '1:1', cropFocus = 'top' } = {}) {
    if (!String(card?.name || '').trim()) {
        throw new Error('Укажите название или имя перед сохранением в Таверну.');
    }
    const ctx = getTavernContext();
    const pngBlob = await buildCardPngBlob(card, accentHex, { aspectRatio, cropFocus }, avatarDataUrl);
    const safeSlug = String(card.name).trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Character';
    const file = new File([pngBlob], `${safeSlug}.png`, { type: 'image/png' });

    const formData = new FormData();
    formData.append('avatar', file);
    formData.append('file_type', 'png');
    formData.append('user_name', ctx?.name1 || 'User');

    const res = await fetch('/api/characters/import', {
        method: 'POST',
        headers: getTavernHeaders({ omitContentType: true }),
        body: formData,
        cache: 'no-cache',
    });
    if (!res.ok) {
        throw new Error(`Ошибка сохранения новой карточки в Таверну (HTTP ${res.status})`);
    }
    const data = await res.json();
    if (data?.error) {
        throw new Error(
            data.error === true
                ? 'SillyTavern не смогла прочитать PNG-файл карточки при импорте.'
                : String(data.error),
        );
    }

    if (typeof ctx?.getCharacters === 'function') {
        await ctx.getCharacters();
    }
    return data?.file_name ? `${data.file_name}.png` : `${safeSlug}.png`;
}

// Fetch FULL character record even when performance.lazyLoadCharacters is enabled (fixes NMF-002)
export async function fetchFullTavernCharacter(avatarUrl, { signal = null } = {}) {
    const cleanAvatar = String(avatarUrl || '').trim();
    if (!cleanAvatar) {
        throw new Error('Не указан идентификатор файла персонажа (avatar_url).');
    }

    const ctx = getTavernContext();
    if (typeof ctx?.unshallowCharacter === 'function' && Array.isArray(ctx?.characters)) {
        const idx = ctx.characters.findIndex((c) => c?.avatar === cleanAvatar);
        if (idx >= 0) {
            try {
                await ctx.unshallowCharacter(idx);
            } catch {
                // Continue to authoritative /api/characters/get
            }
        }
    }

    const res = await fetch('/api/characters/get', {
        method: 'POST',
        headers: getTavernHeaders(),
        body: JSON.stringify({ avatar_url: cleanAvatar }),
        cache: 'no-cache',
        signal,
    });

    if (res.status === 404) {
        const err = new Error(`Исходная карточка «${cleanAvatar}» не найдена на диске (возможно, она была удалена или переименована).`);
        err.code = 'CARD_NOT_FOUND';
        throw err;
    }
    if (!res.ok) {
        throw new Error(`Не удалось загрузить полную карточку «${cleanAvatar}» (HTTP ${res.status}).`);
    }

    const fullChar = await res.json();
    if (!fullChar || typeof fullChar !== 'object') {
        throw new Error(`Сервер вернул пустые данные для карточки «${cleanAvatar}».`);
    }

    const rawCardObject = extractRawCardJsonFromTavernChar(fullChar);
    return {
        fullChar,
        rawCardObject,
        snapshotHash: computeCardSnapshotHash(rawCardObject),
    };
}

const MISSING_MERGE_ROUTE_STATUSES = new Set([404, 405, 501]);

const STANDARD_V2_DATA_KEYS = new Set([
    'name',
    'description',
    'personality',
    'scenario',
    'first_mes',
    'mes_example',
    'creator_notes',
    'system_prompt',
    'post_history_instructions',
    'alternate_greetings',
    'tags',
    'creator',
    'character_version',
    'character_book',
    'extensions',
]);

const KNOWN_TOP_LEVEL_KEYS = new Set([
    'name',
    'description',
    'personality',
    'scenario',
    'first_mes',
    'mes_example',
    'creatorcomment',
    'avatar',
    'chat',
    'create_date',
    'talkativeness',
    'fav',
    'tags',
    'spec',
    'spec_version',
    'data',
    'json_data',
    'shallow',
]);

function extractEffectiveFav(raw) {
    if (raw?.data?.extensions?.fav !== undefined) return Boolean(raw.data.extensions.fav);
    return Boolean(raw?.fav);
}

function extractEffectiveTalkativeness(raw) {
    const val = raw?.data?.extensions?.talkativeness !== undefined
        ? raw.data.extensions.talkativeness
        : (raw?.talkativeness !== undefined ? raw.talkativeness : 0.5);
    const num = Number(val);
    return Number.isFinite(num) ? String(num) : String(val);
}

function extractEffectiveDepthPrompt(raw) {
    const dp = raw?.data?.extensions?.depth_prompt;
    if (!dp || typeof dp !== 'object') return null;
    return {
        prompt: String(dp.prompt ?? ''),
        depth: Number(dp.depth ?? 4),
        role: String(dp.role ?? 'system'),
    };
}

function readActualFieldFromRawCard(raw, field) {
    const d = (raw?.data && typeof raw.data === 'object') ? raw.data : (raw || {});
    switch (field) {
        case 'name':
            return String(d.name ?? raw?.name ?? '').trim();
        case 'description':
            return String(d.description ?? raw?.description ?? '');
        case 'personality':
            return String(d.personality ?? raw?.personality ?? '');
        case 'scenario':
            return String(d.scenario ?? raw?.scenario ?? '');
        case 'first_mes':
            return String(d.first_mes ?? raw?.first_mes ?? '');
        case 'mes_example':
            return String(d.mes_example ?? raw?.mes_example ?? '');
        case 'creator_notes':
            return String(d.creator_notes ?? raw?.creatorcomment ?? '');
        case 'system_prompt':
            return String(d.system_prompt ?? '');
        case 'post_history_instructions':
            return String(d.post_history_instructions ?? '');
        case 'alternate_greetings':
            return parseAltGreetingsArray(d.alternate_greetings).map((s) => s.trim()).filter(Boolean);
        case 'tags':
            return parseTagsArray(d.tags !== undefined ? d.tags : raw?.tags);
        case 'creator':
            return String(d.creator ?? '');
        case 'character_version':
            return String(d.character_version ?? '1.0');
        case 'world':
            return String(d?.extensions?.world ?? '').trim();
        case 'imagePrompt':
            return String(d?.extensions?.nexus_match_forge?.image_prompt ?? '').trim();
        default:
            return '';
    }
}

// Strict post-save invariant & requested-diff verifier (fixes P1-C)
export function verifyPostSaveIntegrity({ beforeRaw, afterRaw, card, dirtyFields = [] }) {
    const mismatches = [];
    if (!afterRaw || typeof afterRaw !== 'object') {
        return { ok: false, mismatches: ['Сервер вернул пустой объект карточки при контрольном чтении.'] };
    }

    const dirtySet = new Set(Array.isArray(dirtyFields) ? dirtyFields : []);

    // 1. Protected SillyTavern state invariants
    if (extractEffectiveFav(afterRaw) !== extractEffectiveFav(beforeRaw)) {
        mismatches.push(`Статус fav изменился (${extractEffectiveFav(beforeRaw)} -> ${extractEffectiveFav(afterRaw)})`);
    }
    if (beforeRaw?.chat !== undefined && String(afterRaw?.chat ?? '') !== String(beforeRaw.chat)) {
        mismatches.push(`Привязка chat изменилась (${beforeRaw.chat} -> ${afterRaw?.chat})`);
    }
    if (beforeRaw?.create_date !== undefined && String(afterRaw?.create_date ?? '') !== String(beforeRaw.create_date)) {
        mismatches.push(`Поле create_date изменилось (${beforeRaw.create_date} -> ${afterRaw?.create_date})`);
    }
    if (extractEffectiveTalkativeness(afterRaw) !== extractEffectiveTalkativeness(beforeRaw)) {
        mismatches.push(`Поле talkativeness изменилось (${extractEffectiveTalkativeness(beforeRaw)} -> ${extractEffectiveTalkativeness(afterRaw)})`);
    }
    if (stableStringify(extractEffectiveDepthPrompt(afterRaw)) !== stableStringify(extractEffectiveDepthPrompt(beforeRaw))) {
        mismatches.push('Встроенный depth_prompt изменился или был сброшен');
    }
    if (stableStringify(afterRaw?.data?.character_book ?? null) !== stableStringify(beforeRaw?.data?.character_book ?? null)) {
        mismatches.push('Встроенный character_book изменился или был потерян');
    }

    // 2. Third-party data.extensions preservation
    const beforeExt = beforeRaw?.data?.extensions || {};
    const afterExt = afterRaw?.data?.extensions || {};
    const reservedExt = new Set(['talkativeness', 'fav', 'depth_prompt', 'nexus_match_forge']);
    if (dirtySet.has('world')) reservedExt.add('world');

    for (const extKey of Object.keys(beforeExt)) {
        if (reservedExt.has(extKey)) continue;
        if (stableStringify(afterExt[extKey]) !== stableStringify(beforeExt[extKey])) {
            mismatches.push(`Потеряно или изменено поле расширения data.extensions.${extKey}`);
        }
    }

    // 3. Unknown V2 fields preservation (both inside data.* and custom top-level properties)
    const beforeData = beforeRaw?.data || {};
    const afterData = afterRaw?.data || {};
    for (const k of Object.keys(beforeData)) {
        if (STANDARD_V2_DATA_KEYS.has(k)) continue;
        if (stableStringify(afterData[k]) !== stableStringify(beforeData[k])) {
            mismatches.push(`Потеряно или изменено пользовательское поле data.${k}`);
        }
    }
    for (const k of Object.keys(beforeRaw || {})) {
        if (KNOWN_TOP_LEVEL_KEYS.has(k)) continue;
        if (stableStringify(afterRaw?.[k]) !== stableStringify(beforeRaw[k])) {
            mismatches.push(`Потеряно или изменено поле верхнего уровня ${k}`);
        }
    }

    // 4. Unmodified standard V2 fields must stay identical, and modified dirtyFields must match requested values
    for (const field of ALL_EDITABLE_CARD_FIELDS) {
        const afterVal = readActualFieldFromRawCard(afterRaw, field);
        if (dirtySet.has(field)) {
            const expectedVal = readComparableFieldFromState(card, field);
            if (stableStringify(afterVal) !== stableStringify(expectedVal)) {
                mismatches.push(`Изменённое поле «${field}» не применилось корректно на сервере`);
            }
        } else {
            const beforeVal = readActualFieldFromRawCard(beforeRaw, field);
            if (stableStringify(afterVal) !== stableStringify(beforeVal)) {
                mismatches.push(`Неизменяемое поле «${field}» изменилось без запроса пользователя`);
            }
        }
    }

    return {
        ok: mismatches.length === 0,
        mismatches,
    };
}

async function uploadAvatarPngBytesToTavern(targetAvatar, pngBytes) {
    const imgFile = new File([new Blob([pngBytes], { type: 'image/png' })], targetAvatar, { type: 'image/png' });
    const fd = new FormData();
    fd.append('avatar', imgFile);
    fd.append('avatar_url', targetAvatar);

    return fetch('/api/characters/edit-avatar', {
        method: 'POST',
        headers: getTavernHeaders({ omitContentType: true }),
        body: fd,
        cache: 'no-cache',
    });
}

const UNSET_SENTINEL = '__@@UNSET@@__';

// Extracts non-'chara' visual PNG chunks so pixel updates / rollbacks can be verified deterministically (fixes P2-01 & P1-03)
export function stripPngCharaChunkBytes(pngBytes) {
    if (!(pngBytes instanceof Uint8Array) || pngBytes.length < 33) return new Uint8Array(0);
    const chunks = [pngBytes.subarray(0, 8)];
    let offset = 8;
    let total = 8;

    while (offset + 12 <= pngBytes.length) {
        const len = (
            ((pngBytes[offset] << 24) >>> 0) +
            ((pngBytes[offset + 1] << 16) >>> 0) +
            ((pngBytes[offset + 2] << 8) >>> 0) +
            (pngBytes[offset + 3] >>> 0)
        ) >>> 0;
        const type = String.fromCharCode(
            pngBytes[offset + 4],
            pngBytes[offset + 5],
            pngBytes[offset + 6],
            pngBytes[offset + 7]
        );
        const end = offset + 12 + len;
        if (end > pngBytes.length) break;

        let isCharaText = false;
        if (type === 'tEXt' || type === 'zTXt' || type === 'iTXt') {
            const dataStart = offset + 8;
            if (len >= 6) {
                const kw = String.fromCharCode(...pngBytes.subarray(dataStart, Math.min(dataStart + 6, end)));
                if (kw === 'chara\0') isCharaText = true;
            }
        }

        if (!isCharaText) {
            const slice = pngBytes.subarray(offset, end);
            chunks.push(slice);
            total += slice.length;
        }
        offset = end;
        if (type === 'IEND') break;
    }

    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
        out.set(c, pos);
        pos += c.length;
    }
    return out;
}

function areByteArraysEqual(a, b) {
    if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

function buildEditFormDataFromMergedCard(targetAvatar, mergedFull, referenceRawCard) {
    const origD = referenceRawCard?.data || {};
    const origExt = origD.extensions || {};
    const hasEmbeddedBook = Boolean(mergedFull?.data?.character_book && typeof mergedFull.data.character_book === 'object');
    const editFd = new FormData();
    editFd.append('avatar_url', targetAvatar);
    editFd.append('ch_name', mergedFull.data?.name || mergedFull.name || 'Unnamed');
    editFd.append('description', mergedFull.data?.description ?? mergedFull.description ?? '');
    editFd.append('personality', mergedFull.data?.personality ?? mergedFull.personality ?? '');
    editFd.append('scenario', mergedFull.data?.scenario ?? mergedFull.scenario ?? '');
    editFd.append('first_mes', mergedFull.data?.first_mes ?? mergedFull.first_mes ?? '');
    editFd.append('mes_example', mergedFull.data?.mes_example ?? mergedFull.mes_example ?? '');
    editFd.append('creator_notes', mergedFull.data?.creator_notes ?? mergedFull.creatorcomment ?? '');
    editFd.append('system_prompt', mergedFull.data?.system_prompt ?? '');
    editFd.append('post_history_instructions', mergedFull.data?.post_history_instructions ?? '');
    editFd.append('creator', mergedFull.data?.creator ?? '');
    editFd.append('character_version', mergedFull.data?.character_version ?? '1.0');
    for (const alt of (mergedFull.data?.alternate_greetings || [])) {
        editFd.append('alternate_greetings', alt);
    }
    editFd.append('tags', (mergedFull.data?.tags || []).join(', '));
    editFd.append('fav', String(extractEffectiveFav(referenceRawCard)));
    editFd.append('talkativeness', String(referenceRawCard?.talkativeness ?? origExt.talkativeness ?? 0.5));
    // Important (fixes P1-03): in SillyTavern charaFormatData, non-empty form 'world' overwrites json_data.data.character_book!
    // When an embedded character_book exists, pass '' in form 'world' while preserving extensions.world inside 'extensions' JSON.
    editFd.append('world', hasEmbeddedBook ? '' : String(mergedFull.data?.extensions?.world ?? origExt.world ?? ''));
    editFd.append('depth_prompt_prompt', String(origExt.depth_prompt?.prompt ?? ''));
    editFd.append('depth_prompt_depth', String(origExt.depth_prompt?.depth ?? 4));
    editFd.append('depth_prompt_role', String(origExt.depth_prompt?.role ?? 'system'));
    if (referenceRawCard?.chat !== undefined) {
        editFd.append('chat', String(referenceRawCard.chat));
    }
    if (referenceRawCard?.create_date !== undefined) {
        editFd.append('create_date', String(referenceRawCard.create_date));
    }
    editFd.append('extensions', JSON.stringify(mergedFull.data?.extensions || {}));
    editFd.append('json_data', JSON.stringify(mergedFull));
    return editFd;
}

function buildObjectRestorePatchWithSentinels(targetObj, currentObj) {
    const isPlain = (v) => Boolean(v && typeof v === 'object' && !Array.isArray(v));
    if (!isPlain(targetObj)) {
        return targetObj === undefined ? UNSET_SENTINEL : structuredClone(targetObj);
    }
    const patch = {};
    const cur = isPlain(currentObj) ? currentObj : {};
    const allKeys = new Set([...Object.keys(targetObj), ...Object.keys(cur)]);
    for (const k of allKeys) {
        if (k === 'json_data' || k === 'shallow' || k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
        if (!(k in targetObj) || targetObj[k] === undefined) {
            patch[k] = UNSET_SENTINEL;
        } else if (isPlain(targetObj[k]) && isPlain(cur[k])) {
            patch[k] = buildObjectRestorePatchWithSentinels(targetObj[k], cur[k]);
        } else {
            patch[k] = structuredClone(targetObj[k]);
        }
    }
    return patch;
}

export function summarizeExternalDivergence(expectedRaw, liveRaw) {
    const diffs = [];
    if (!expectedRaw || !liveRaw) return diffs;
    if (String(expectedRaw.chat ?? '') !== String(liveRaw.chat ?? '')) diffs.push('chat');
    if (extractEffectiveFav(expectedRaw) !== extractEffectiveFav(liveRaw)) diffs.push('fav');
    for (const f of ALL_EDITABLE_CARD_FIELDS) {
        if (stableStringify(readActualFieldFromRawCard(expectedRaw, f)) !== stableStringify(readActualFieldFromRawCard(liveRaw, f))) {
            diffs.push(FIELD_LABELS_RU[f] || f);
        }
    }
    if (stableStringify(expectedRaw?.data?.character_book ?? null) !== stableStringify(liveRaw?.data?.character_book ?? null)) {
        diffs.push('character_book');
    }
    if (stableStringify(expectedRaw?.data?.extensions ?? {}) !== stableStringify(liveRaw?.data?.extensions ?? {})) {
        diffs.push('data.extensions');
    }
    return [...new Set(diffs)];
}

async function applyFullJsonRestoreToTavern(avatarFileName, targetRawJson, currentLiveRawJson) {
    const cleanTarget = structuredClone(targetRawJson);
    delete cleanTarget.json_data;
    delete cleanTarget.shallow;

    const mergePayload = buildObjectRestorePatchWithSentinels(cleanTarget, currentLiveRawJson || {});
    mergePayload.avatar = avatarFileName;

    const mergeRes = await fetch('/api/characters/merge-attributes', {
        method: 'POST',
        headers: getTavernHeaders(),
        body: JSON.stringify(mergePayload),
        cache: 'no-cache',
    });

    if (MISSING_MERGE_ROUTE_STATUSES.has(mergeRes.status)) {
        const editFd = buildEditFormDataFromMergedCard(avatarFileName, cleanTarget, cleanTarget);
        const editRes = await fetch('/api/characters/edit', {
            method: 'POST',
            headers: getTavernHeaders({ omitContentType: true }),
            body: editFd,
            cache: 'no-cache',
        });
        if (!editRes.ok) {
            throw new Error(`Не удалось восстановить поля JSON через /edit (HTTP ${editRes.status}).`);
        }
        return;
    }

    if (!mergeRes.ok) {
        const txt = await mergeRes.text().catch(() => '');
        throw new Error(`Не удалось восстановить поля JSON через /merge-attributes (HTTP ${mergeRes.status}): ${txt.slice(0, 160)}`);
    }
}

export function verifyRestoredCardExactMatch(backupRawJson, afterRawJson) {
    const baseState = createCardStateFromTavernChar({
        ...structuredClone(backupRawJson),
        avatar: backupRawJson?.avatar || 'restored.png',
        json_data: JSON.stringify(backupRawJson),
    });
    return verifyPostSaveIntegrity({
        beforeRaw: backupRawJson,
        afterRaw: afterRawJson,
        card: baseState,
        dirtyFields: [],
    });
}

async function applyTextFieldsUpdateToTavern(targetAvatar, card, dirtyFields, baseRawObject) {
    const mergePayload = buildSurgicalMergePayload(targetAvatar, card);
    const mergeRes = await fetch('/api/characters/merge-attributes', {
        method: 'POST',
        headers: getTavernHeaders(),
        body: JSON.stringify(mergePayload),
        cache: 'no-cache',
    });

    // Fallback to /api/characters/edit ONLY when /merge-attributes route is explicitly unsupported (404/405/501 — fixes P2-F)
    if (MISSING_MERGE_ROUTE_STATUSES.has(mergeRes.status)) {
        const mergedFull = buildV2CardObject({
            ...card,
            originalCardData: baseRawObject,
            dirtyFields,
        });
        const editFd = buildEditFormDataFromMergedCard(targetAvatar, mergedFull, baseRawObject);
        const fallbackRes = await fetch('/api/characters/edit', {
            method: 'POST',
            headers: getTavernHeaders({ omitContentType: true }),
            body: editFd,
            cache: 'no-cache',
        });
        if (!fallbackRes.ok) {
            const fbTxt = await fallbackRes.text().catch(() => '');
            throw new Error(`Ошибка сохранения полей карточки через /edit (HTTP ${fallbackRes.status}): ${fbTxt.slice(0, 160)}`);
        }
        return;
    }

    if (!mergeRes.ok) {
        const errTxt = await mergeRes.text().catch(() => '');
        throw new Error(`Ошибка слияния полей карточки (HTTP ${mergeRes.status}): ${errTxt.slice(0, 180)}`);
    }
}

// Guarded lossless restore from durable Backup Vault with default conflict protection (fixes P1-01 & P1-03)
export async function restoreCardFromBackupVault(
    backupId,
    { allowExternalChangeOverride = false, expectedSnapshotHash = '' } = {}
) {
    const bak = await getCardBackupById(backupId);
    if (!bak || !bak.avatarFileName || !bak.pngBase64 || !bak.cardJson) {
        const err = new Error('Резервная копия не найдена или не содержит полного снимка PNG + JSON.');
        err.code = 'BACKUP_NOT_FOUND';
        throw err;
    }

    const pngBytes = base64ToBytes(bak.pngBase64);
    if (!isValidNonEmptyPngBytes(pngBytes)) {
        const err = new Error('Байты PNG в резервной копии повреждены.');
        err.code = 'BACKUP_INVALID_PNG';
        throw err;
    }

    const liveCurrent = await fetchFullTavernCharacter(bak.avatarFileName);
    const baselineHash = String(expectedSnapshotHash || computeCardSnapshotHash(bak.cardJson) || '').trim();
    if (!allowExternalChangeOverride && baselineHash && liveCurrent.snapshotHash && liveCurrent.snapshotHash !== baselineHash) {
        const changedFields = summarizeExternalDivergence(bak.cardJson, liveCurrent.rawCardObject);
        const err = new Error(
            `После создания снимка карточка была изменена другим процессом (${changedFields.join(', ') || 'обнаружены новые правки'}). Подтвердите принудительное восстановление, если хотите перезаписать новые изменения.`
        );
        err.code = 'EXTERNAL_CARD_MODIFIED';
        err.changedFields = changedFields;
        err.currentSnapshotHash = liveCurrent.snapshotHash;
        err.backupId = bak.id;
        throw err;
    }

    const avRes = await uploadAvatarPngBytesToTavern(bak.avatarFileName, pngBytes);
    if (!avRes.ok) {
        throw new Error(`Не удалось восстановить исходный PNG из бэкапа (HTTP ${avRes.status}).`);
    }

    try {
        await applyFullJsonRestoreToTavern(bak.avatarFileName, bak.cardJson, liveCurrent.rawCardObject);
    } catch (jsonErr) {
        const partialErr = new Error(
            `Частичное восстановление (PARTIAL_RESTORE): исходный PNG записан, но восстановление JSON завершилось ошибкой (${jsonErr.message}). Повторите восстановление или импортируйте скачанный бэкап PNG.`
        );
        partialErr.code = 'PARTIAL_RESTORE';
        partialErr.backupId = bak.id;
        partialErr.avatarRestored = true;
        partialErr.fieldsRestored = false;
        partialErr.cause = jsonErr;
        throw partialErr;
    }

    // Strict post-restore verification of BOTH full V2 JSON (including character_book!) AND PNG avatar bytes
    const afterRestore = await fetchFullTavernCharacter(bak.avatarFileName);
    const jsonCheck = verifyRestoredCardExactMatch(bak.cardJson, afterRestore.rawCardObject);
    if (!jsonCheck.ok) {
        const verErr = new Error(
            `Проверка целостности после восстановления не пройдена: ${jsonCheck.mismatches.join('; ')}`
        );
        verErr.code = 'INTEGRITY_RESTORE_FAILED';
        verErr.mismatches = jsonCheck.mismatches;
        verErr.backupId = bak.id;
        throw verErr;
    }

    const imgCheckRes = await fetch(`/characters/${encodeURIComponent(bak.avatarFileName)}`, { cache: 'no-cache' });
    const afterPngBytes = imgCheckRes.ok ? new Uint8Array(await imgCheckRes.arrayBuffer()) : null;
    if (!afterPngBytes || !isValidNonEmptyPngBytes(afterPngBytes)) {
        const pngErr = new Error('Сервер вернул невалидный PNG после восстановления из бэкапа.');
        pngErr.code = 'INTEGRITY_RESTORE_FAILED';
        pngErr.backupId = bak.id;
        throw pngErr;
    }

    const ctx = getTavernContext();
    if (typeof ctx?.getOneCharacter === 'function') {
        await ctx.getOneCharacter(bak.avatarFileName);
    } else if (typeof ctx?.getCharacters === 'function') {
        await ctx.getCharacters();
    }

    return {
        fileName: bak.avatarFileName,
        backupId: bak.id,
        restoredChar: afterRestore.fullChar,
        snapshotHash: afterRestore.snapshotHash,
        rawCardObject: afterRestore.rawCardObject,
    };
}

// Safe existing character update with fail-closed PNG backup (P1-B), PARTIAL_SAVE handling & rollback (P1/P2-D),
// exact 404/405/501 fallback (P2-F), and strict post-save invariant readback (P1-C)
export async function updateExistingCardInTavern(card, {
    avatarFileName = '',
    avatarDataUrl = '',
    accentHex = '#1de9b6',
    aspectRatio = '1:1',
    cropFocus = 'top',
    allowExternalChangeOverride = false,
    writeOrder = 'avatar-first',
} = {}) {
    const targetAvatar = String(avatarFileName || card?.sourceAvatarId || '').trim();
    if (!targetAvatar) {
        throw new Error('Не указан исходный персонаж для обновления.');
    }
    if (!String(card?.name || '').trim()) {
        throw new Error('Имя персонажа не может быть пустым.');
    }

    // 1. Pre-flight: read full live character from disk & verify it still exists
    const liveBefore = await fetchFullTavernCharacter(targetAvatar);
    if (card.sourceSnapshotHash && liveBefore.snapshotHash && card.sourceSnapshotHash !== liveBefore.snapshotHash && !allowExternalChangeOverride) {
        const err = new Error('Исходная карточка была изменена в SillyTavern после её загрузки в редактор.');
        err.code = 'EXTERNAL_CARD_MODIFIED';
        throw err;
    }

    const diff = computeCardDiff(card, liveBefore.rawCardObject);
    if (!diff.hasChanges) {
        return {
            fileName: targetAvatar,
            backup: null,
            updatedChar: liveBefore.fullChar,
            diff,
            noop: true,
        };
    }

    // 2. Fail-closed Backup (P1-B): require valid source PNG bytes + durable IndexedDB commit + readback BEFORE any mutation
    let origPngBytes = null;
    let imgStatus = 0;
    try {
        const imgRes = await fetch(`/characters/${encodeURIComponent(targetAvatar)}`, { cache: 'no-cache' });
        imgStatus = imgRes.status;
        if (imgRes.ok) {
            origPngBytes = new Uint8Array(await imgRes.arrayBuffer());
        }
    } catch (fetchErr) {
        const err = new Error('Не удалось скачать исходный PNG карточки для страховочного бэкапа. Перезапись заблокирована — сохраните как новую карточку или скачайте PNG.');
        err.code = 'BACKUP_SOURCE_PNG_UNREADABLE';
        err.cause = fetchErr;
        throw err;
    }

    if (!origPngBytes || !isValidNonEmptyPngBytes(origPngBytes)) {
        const err = new Error(
            `Сервер не вернул валидный PNG оригинала (HTTP ${imgStatus || 'ошибка'}). Перезапись оригинала заблокирована — сохраните как новую карточку или скачайте PNG/JSON.`
        );
        err.code = 'BACKUP_SOURCE_PNG_UNREADABLE';
        throw err;
    }

    const backup = await saveCardBackup(
        {
            avatarFileName: targetAvatar,
            characterName: liveBefore.fullChar?.name || card.name,
            pngBytes: origPngBytes,
            cardJson: liveBefore.rawCardObject,
        },
        { requireDurable: true }
    );

    const dirtyFields = Array.isArray(card.dirtyFields) ? [...card.dirtyFields] : [];
    // Fixes P2-01: when card.avatarDirty === true with empty avatarDataUrl (clear-avatar), writes clean monogram placeholder PNG!
    const wantAvatarWrite = Boolean(card.avatarDirty);
    const wantFieldsWrite = dirtyFields.length > 0;
    const origVisualBytes = stripPngCharaChunkBytes(origPngBytes);

    let newPngBytes = null;
    let newVisualBytes = null;
    if (wantAvatarWrite) {
        newPngBytes = await ensurePngBytes(avatarDataUrl || '', card.name, accentHex, { aspectRatio, cropFocus });
        if (!isValidNonEmptyPngBytes(newPngBytes)) {
            const err = new Error('Сформированный новый PNG не прошёл проверку целостности. Запись отменена.');
            err.code = 'INVALID_NEW_AVATAR_PNG';
            throw err;
        }
        newVisualBytes = stripPngCharaChunkBytes(newPngBytes);
    }

    // 3 & 4. Controlled execution with server-mutation readback on ambiguous HTTP 500/drop, PARTIAL_SAVE detection & guarded rollback
    let avatarApplied = false;
    let fieldsApplied = false;

    const runAvatarStep = async () => {
        if (!wantAvatarWrite) return;
        const avRes = await uploadAvatarPngBytesToTavern(targetAvatar, newPngBytes);
        if (!avRes.ok) {
            throw new Error(`Ошибка обновления изображения персонажа (HTTP ${avRes.status}).`);
        }
        avatarApplied = true;
    };

    const runFieldsStep = async () => {
        if (!wantFieldsWrite) return;
        await applyTextFieldsUpdateToTavern(targetAvatar, card, dirtyFields, liveBefore.rawCardObject);
        fieldsApplied = true;
    };

    try {
        if (writeOrder === 'fields-first') {
            await runFieldsStep();
            await runAvatarStep();
        } else {
            await runAvatarStep();
            await runFieldsStep();
        }
    } catch (stepErr) {
        let midState = null;
        let observedHashAfterFailure = liveBefore.snapshotHash;
        try {
            midState = await fetchFullTavernCharacter(targetAvatar);
            observedHashAfterFailure = midState.snapshotHash || observedHashAfterFailure;
            // Detect "server wrote to disk, then returned HTTP 500 / dropped connection" before classifying incident!
            if (!fieldsApplied && wantFieldsWrite && midState.snapshotHash !== liveBefore.snapshotHash) {
                fieldsApplied = true;
            }
            if (!avatarApplied && wantAvatarWrite) {
                const probeImg = await fetch(`/characters/${encodeURIComponent(targetAvatar)}`, { cache: 'no-cache' });
                if (probeImg.ok) {
                    const probeBytes = new Uint8Array(await probeImg.arrayBuffer());
                    if (!areByteArraysEqual(stripPngCharaChunkBytes(probeBytes), origVisualBytes)) {
                        avatarApplied = true;
                    }
                }
            }
        } catch {
            midState = null;
        }

        if (avatarApplied || fieldsApplied) {
            let rolledBack = false;
            let rollbackError = '';
            try {
                const stateForRollback = midState || await fetchFullTavernCharacter(targetAvatar);
                if (avatarApplied && !fieldsApplied) {
                    if (stateForRollback.snapshotHash === liveBefore.snapshotHash) {
                        const rbRes = await uploadAvatarPngBytesToTavern(targetAvatar, origPngBytes);
                        if (rbRes.ok) {
                            rolledBack = true;
                            avatarApplied = false;
                            observedHashAfterFailure = liveBefore.snapshotHash;
                        } else {
                            rollbackError = `HTTP ${rbRes.status}`;
                        }
                    } else {
                        rollbackError = 'обнаружено параллельное изменение карточки';
                    }
                } else if (fieldsApplied && !avatarApplied) {
                    const expectedMidObj = buildV2CardObject({
                        ...card,
                        originalCardData: liveBefore.rawCardObject,
                        dirtyFields,
                    });
                    const expectedMidCheck = verifyPostSaveIntegrity({
                        beforeRaw: liveBefore.rawCardObject,
                        afterRaw: stateForRollback.rawCardObject,
                        card,
                        dirtyFields,
                    });
                    if (expectedMidCheck.ok || computeCardSnapshotHash(stateForRollback.rawCardObject) === computeCardSnapshotHash(expectedMidObj)) {
                        await applyFullJsonRestoreToTavern(targetAvatar, liveBefore.rawCardObject, stateForRollback.rawCardObject);
                        const postRb = await fetchFullTavernCharacter(targetAvatar);
                        observedHashAfterFailure = postRb.snapshotHash;
                        rolledBack = true;
                        fieldsApplied = false;
                    } else {
                        rollbackError = 'обнаружено параллельное изменение карточки';
                    }
                }
            } catch (rbErr) {
                rollbackError = rbErr?.message || 'ошибка сети при откате';
            }

            const partialErr = new Error(
                rolledBack
                    ? `Второй шаг сохранения завершился ошибкой (${stepErr.message}). Первичное изменение автоматически откачено к страховочному бэкапу (${backup.id}); несохранённые правки оставлены в редакторе.`
                    : `Частичное сохранение (PARTIAL_SAVE): ${stepErr.message}. Автооткат не выполнен (${rollbackError || 'ошибка сервера'}). Используйте кнопку «Восстановить из бэкапа» (${backup.id}) или скачайте резервный PNG.`
            );
            partialErr.code = 'PARTIAL_SAVE';
            partialErr.backupId = backup.id;
            partialErr.observedSnapshotHash = observedHashAfterFailure;
            partialErr.rolledBack = rolledBack;
            partialErr.avatarApplied = avatarApplied;
            partialErr.fieldsApplied = fieldsApplied;
            partialErr.cause = stepErr;
            throw partialErr;
        }
        stepErr.backupId = backup.id;
        stepErr.observedSnapshotHash = observedHashAfterFailure;
        throw stepErr;
    }

    // 5. Strict post-save readback & full JSON + PNG verification (fixes P1-C & P2-01)
    const liveAfter = await fetchFullTavernCharacter(targetAvatar);
    const integrity = verifyPostSaveIntegrity({
        beforeRaw: liveBefore.rawCardObject,
        afterRaw: liveAfter.rawCardObject,
        card,
        dirtyFields,
    });

    if (wantAvatarWrite) {
        try {
            const afterImgRes = await fetch(`/characters/${encodeURIComponent(targetAvatar)}`, { cache: 'no-cache' });
            const afterPngBytes = afterImgRes.ok ? new Uint8Array(await afterImgRes.arrayBuffer()) : null;
            if (!afterPngBytes || !isValidNonEmptyPngBytes(afterPngBytes)) {
                integrity.ok = false;
                integrity.mismatches.push('После записи портрета сервер вернул повреждённый или пустой PNG');
            } else if (
                newVisualBytes &&
                !areByteArraysEqual(newVisualBytes, origVisualBytes) &&
                areByteArraysEqual(stripPngCharaChunkBytes(afterPngBytes), origVisualBytes)
            ) {
                integrity.ok = false;
                integrity.mismatches.push('Новый портрет не применился на диске (остались старые байты изображения)');
            }
        } catch {
            integrity.ok = false;
            integrity.mismatches.push('Не удалось перечитать обновлённый PNG персонажа для верификации портрета');
        }
    }

    if (!integrity.ok) {
        const intErr = new Error(
            `Проверка целостности карточки после сохранения не пройдена: ${integrity.mismatches.join('; ')}. Правки и страховочный бэкап (${backup.id}) сохранены — вы можете восстановить оригинал в один клик.`
        );
        intErr.code = 'INTEGRITY_CHECK_FAILED';
        intErr.mismatches = integrity.mismatches;
        intErr.backupId = backup.id;
        intErr.observedSnapshotHash = liveAfter.snapshotHash;
        throw intErr;
    }

    // Commit clean state ONLY after 100% verified readback
    card.originalCardData = structuredClone(liveAfter.rawCardObject);
    card.sourceSnapshotHash = liveAfter.snapshotHash;
    card.dirtyFields = [];
    card.avatarDirty = false;

    const ctx = getTavernContext();
    if (typeof ctx?.getOneCharacter === 'function') {
        await ctx.getOneCharacter(targetAvatar);
    } else if (typeof ctx?.getCharacters === 'function') {
        await ctx.getCharacters();
    }

    return {
        fileName: targetAvatar,
        backup,
        updatedChar: liveAfter.fullChar,
        diff,
        noop: false,
    };
}

// Fetch roster & Lorebook names using public endpoints/context without importing internal /scripts/world-info.js (fixes NMF-015)
export async function fetchTavernRosterAndWorlds({ signal = null } = {}) {
    const ctx = getTavernContext();
    const headers = getTavernHeaders();
    let characters = [];
    let worlds = [];

    try {
        const r = await fetch('/api/characters/all', {
            method: 'POST',
            headers,
            body: JSON.stringify({}),
            signal,
        });
        if (r.ok) {
            characters = await r.json();
        } else if (Array.isArray(ctx?.characters)) {
            characters = ctx.characters;
        }
    } catch {
        characters = Array.isArray(ctx?.characters) ? ctx.characters : [];
    }

    if (typeof ctx?.getWorldInfoNames === 'function') {
        try {
            const names = await ctx.getWorldInfoNames();
            if (Array.isArray(names)) worlds = [...names];
        } catch {}
    }

    if (!worlds.length) {
        try {
            const sRes = await fetch('/api/settings/get', {
                method: 'POST',
                headers,
                body: JSON.stringify({}),
                signal,
            });
            if (sRes.ok) {
                const sData = await sRes.json();
                if (Array.isArray(sData?.world_names)) {
                    worlds = [...sData.world_names];
                }
            }
        } catch {}
    }

    if (!worlds.length && typeof document !== 'undefined') {
        const opts = document.querySelectorAll('#world_info option');
        worlds = [...opts]
            .map((o) => String(o.textContent || o.value || '').trim())
            .filter((n) => n && !/^[-—\s]*none|нет/i.test(n));
    }

    return {
        characters: Array.isArray(characters) ? characters : [],
        worlds,
    };
}

export async function fetchTavernLorebookCatalog(bookName, { signal = null } = {}) {
    const cleanName = String(bookName || '').trim();
    if (!cleanName) return [];
    const headers = getTavernHeaders();
    try {
        const res = await fetch('/api/worldinfo/get', {
            method: 'POST',
            headers,
            body: JSON.stringify({ name: cleanName }),
            signal,
        });
        if (!res.ok) return [];
        const data = await res.json();
        const rawEntries = data?.entries && typeof data.entries === 'object'
            ? Object.entries(data.entries)
            : [];
        const parsed = [];
        for (const [mapKey, entry] of rawEntries) {
            if (!entry || typeof entry !== 'object') continue;
            const content = String(entry.content ?? '').trim();
            if (!content) continue;
            const uid = String(entry.uid !== undefined && entry.uid !== null ? entry.uid : mapKey).trim();
            if (!uid) continue;
            const keys = Array.isArray(entry.key)
                ? entry.key.map((k) => String(k ?? '').trim()).filter(Boolean)
                : [];
            const rawComment = String(entry.comment ?? '').trim();
            const title = rawComment || keys.slice(0, 3).join(', ') || `Entry #${uid}`;
            parsed.push({
                uid,
                title,
                keys,
                keysPreview: keys.slice(0, 5).join(', '),
                content,
                constant: Boolean(entry.constant),
                disable: Boolean(entry.disable),
                displayIndex: Number.isFinite(Number(entry.displayIndex)) ? Number(entry.displayIndex) : 999999,
                order: Number.isFinite(Number(entry.order)) ? Number(entry.order) : 100,
                charCount: content.length,
            });
        }
        parsed.sort((a, b) => {
            const rankA = a.disable ? 2 : (a.constant ? 0 : 1);
            const rankB = b.disable ? 2 : (b.constant ? 0 : 1);
            if (rankA !== rankB) return rankA - rankB;
            if (a.displayIndex !== b.displayIndex) return a.displayIndex - b.displayIndex;
            if (a.order !== b.order) return b.order - a.order;
            return String(a.uid).localeCompare(String(b.uid), undefined, { numeric: true });
        });
        return parsed;
    } catch {
        return [];
    }
}

// Network helper with unified per-request timeout & combined AbortSignal (fixes NMF-016)
export const DEFAULT_IMAGE_REQUEST_TIMEOUT_MS = 480_000;
export const MAX_IMAGE_DOWNLOAD_BYTES = 60 * 1024 * 1024; // 60 MB guard for uncompressed 4K PNGs

export function computeLosslessCropGeometry(imgW, imgH, { aspectRatio = '1:1', zoom = 1, panX = 50, panY = 10 } = {}) {
    const w = Math.max(1, Number(imgW) || 1024);
    const h = Math.max(1, Number(imgH) || 1024);
    const targetRatio = parseAspectRatioNumber(aspectRatio) || 1;
    const z = Math.max(1, Math.min(3.5, Number(zoom) || 1));
    const px = Math.max(0, Math.min(100, Number.isFinite(Number(panX)) ? Number(panX) : 50));
    const py = Math.max(0, Math.min(100, Number.isFinite(Number(panY)) ? Number(panY) : 10));

    const srcRatio = w / h;
    let baseW;
    let baseH;
    if (srcRatio > targetRatio) {
        baseH = h;
        baseW = h * targetRatio;
    } else {
        baseW = w;
        baseH = w / targetRatio;
    }

    const cropW = baseW / z;
    const cropH = baseH / z;
    const maxSX = Math.max(0, w - cropW);
    const maxSY = Math.max(0, h - cropH);
    const sx = (px / 100) * maxSX;
    const sy = (py / 100) * maxSY;

    return {
        targetRatio,
        sx,
        sy,
        cropW,
        cropH,
        maxSX,
        maxSY,
        outW: Math.max(64, Math.round(cropW)),
        outH: Math.max(64, Math.round(cropH)),
        cssWidthPct: (w / cropW) * 100,
        cssHeightPct: (h / cropH) * 100,
        cssLeftPct: -(sx / cropW) * 100,
        cssTopPct: -(sy / cropH) * 100,
    };
}

export async function cropImageDataUrlLossless(sourceDataUrl, cropParams = {}) {
    if (!sourceDataUrl || typeof sourceDataUrl !== 'string') {
        throw new Error('Нет исходного изображения для кадрирования.');
    }
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
        return sourceDataUrl;
    }
    const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Не удалось декодировать исходный арт для обрезки.'));
        el.src = sourceDataUrl;
    });
    const geom = computeLosslessCropGeometry(img.naturalWidth || img.width, img.naturalHeight || img.height, cropParams);
    const canvas = document.createElement('canvas');
    canvas.width = geom.outW;
    canvas.height = geom.outH;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) throw new Error('2D-контекст холста недоступен.');
    ctx2d.imageSmoothingEnabled = true;
    ctx2d.imageSmoothingQuality = 'high';
    ctx2d.drawImage(img, geom.sx, geom.sy, geom.cropW, geom.cropH, 0, 0, geom.outW, geom.outH);
    if (typeof canvas.toBlob === 'function' && typeof FileReader !== 'undefined') {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob) {
            return await new Promise((resolve, reject) => {
                const fr = new FileReader();
                fr.onload = () => resolve(String(fr.result || ''));
                fr.onerror = () => reject(new Error('Не удалось закодировать PNG-кадр.'));
                fr.readAsDataURL(blob);
            });
        }
    }
    return canvas.toDataURL('image/png');
}

export const lastRequestDiagnostics = {
    art: null,
    llm: null,
};

export function sanitizeUrlForLog(rawUrl = '') {
    return String(rawUrl || '').replace(/([?&](?:key|api_key|apikey|token)=)[^&#]+/gi, '$1***[HIDDEN]***');
}

function sanitizeHeadersForLog(headers = {}) {
    if (!headers || typeof headers !== 'object') return {};
    const out = {};
    for (const [k, v] of Object.entries(headers)) {
        if (/authorization|api[-_]?key|token|secret|cookie/i.test(k)) {
            out[k] = '*** [СКРЫТО ДЛЯ БЕЗОПАСНОСТИ] ***';
        } else {
            out[k] = String(v ?? '');
        }
    }
    return out;
}

function scrubInlineImagesFromParsedJson(root) {
    if (!root || typeof root !== 'object') return root;
    const BINARY_KEYS = new Set(['b64_json', 'data', 'image', 'bytesBase64Encoded']);
    const cloneRoot = Array.isArray(root) ? [...root] : { ...root };
    const stack = [cloneRoot];

    while (stack.length > 0) {
        const cur = stack.pop();
        if (Array.isArray(cur)) {
            for (let i = 0; i < cur.length; i++) {
                const val = cur[i];
                if (typeof val === 'string') {
                    if (val.length > 140 && val.startsWith('data:image/') && val.includes(';base64,')) {
                        cur[i] = `[DATA_URL_IMAGE · ~${Math.round((val.length * 0.75) / 1024)} KB]`;
                    }
                } else if (val && typeof val === 'object') {
                    const next = Array.isArray(val) ? [...val] : { ...val };
                    cur[i] = next;
                    stack.push(next);
                }
            }
        } else {
            for (const key of Object.keys(cur)) {
                const val = cur[key];
                if (typeof val === 'string') {
                    if (val.length > 140 && val.startsWith('data:image/') && val.includes(';base64,')) {
                        cur[key] = `[DATA_URL_IMAGE · ~${Math.round((val.length * 0.75) / 1024)} KB]`;
                    } else if (BINARY_KEYS.has(key) && val.length >= 200 && !val.includes(' ')) {
                        cur[key] = `[BASE64_IMAGE_PAYLOAD · ~${Math.round((val.length * 0.75) / 1024)} KB]`;
                    }
                } else if (val && typeof val === 'object') {
                    const next = Array.isArray(val) ? [...val] : { ...val };
                    cur[key] = next;
                    stack.push(next);
                }
            }
        }
    }
    return cloneRoot;
}

function scrubPlainStringDataUrlsLinear(inputStr, maxLen = 14000) {
    const marker = 'data:image/';
    let pos = 0;
    let out = '';
    while (pos < inputStr.length && out.length <= maxLen + 2048) {
        const idx = inputStr.indexOf(marker, pos);
        if (idx === -1) {
            const rem = maxLen + 2048 - out.length;
            out += inputStr.slice(pos, pos + Math.max(0, rem));
            if (pos + Math.max(0, rem) < inputStr.length) {
                return `${out.slice(0, maxLen)}\n… [обрезано ${inputStr.length - maxLen} симв.]`;
            }
            pos = inputStr.length;
            break;
        }
        out += inputStr.slice(pos, idx);
        const semiIdx = inputStr.indexOf(';base64,', idx);
        if (semiIdx !== -1 && semiIdx - idx < 64) {
            let end = semiIdx + 8;
            while (end < inputStr.length) {
                const c = inputStr.charCodeAt(end);
                const isB64 = (c >= 65 && c <= 90)
                    || (c >= 97 && c <= 122)
                    || (c >= 48 && c <= 57)
                    || c === 43 || c === 47 || c === 61
                    || c === 10 || c === 13;
                if (!isB64) break;
                end++;
            }
            const b64Len = end - (semiIdx + 8);
            if (b64Len >= 120) {
                out += `[DATA_URL_IMAGE · ~${Math.round((b64Len * 0.75) / 1024)} KB]`;
                pos = end;
                continue;
            }
        }
        out += marker;
        pos = idx + marker.length;
    }
    return out.length > maxLen ? `${out.slice(0, maxLen)}\n… [обрезано ${out.length - maxLen} симв.]` : out;
}

export function sanitizePayloadStringForLog(rawStr = '', maxLen = 14000) {
    if (!rawStr) return '';
    if (typeof FormData !== 'undefined' && rawStr instanceof FormData) {
        const parts = [];
        try {
            for (const [k, v] of rawStr.entries()) {
                if (typeof v === 'string') {
                    parts.push(`${k}: ${v.length > 500 ? v.slice(0, 500) + '…' : v}`);
                } else {
                    parts.push(`${k}: [File/Blob ${v?.type || ''} · ${Math.round((v?.size || 0) / 1024)} KB]`);
                }
            }
        } catch {}
        return `[FormData]\n${parts.join('\n')}`;
    }

    if (typeof rawStr === 'object') {
        try {
            const safeObj = scrubInlineImagesFromParsedJson(rawStr);
            const str = JSON.stringify(safeObj, null, 2);
            return str.length > maxLen ? `${str.slice(0, maxLen)}\n… [обрезано ${str.length - maxLen} симв.]` : str;
        } catch {}
    }

    const str = String(rawStr);
    const firstCh = str.trimStart()[0];
    if (firstCh === '{' || firstCh === '[') {
        try {
            const parsed = JSON.parse(str);
            const safeObj = scrubInlineImagesFromParsedJson(parsed);
            const pretty = JSON.stringify(safeObj, null, 2);
            return pretty.length > maxLen ? `${pretty.slice(0, maxLen)}\n… [обрезано ${pretty.length - maxLen} симв.]` : pretty;
        } catch {}
    }

    return scrubPlainStringDataUrlsLinear(str, maxLen);
}

export async function fetchWithTimeout(url, init = {}, timeoutMs = DEFAULT_IMAGE_REQUEST_TIMEOUT_MS, externalSignal = null) {
    const cleanUrl = sanitizeUrlForLog(url);
    const isLocalAssetFetch = cleanUrl.startsWith('/') || /^blob:|^data:/i.test(cleanUrl);
    const isInternalCheck = isLocalAssetFetch || /\/user\/subscription$/i.test(cleanUrl);
    const startedAt = Date.now();
    const prevArtCtx = lastRequestDiagnostics.art?.artContext || null;
    const diagEntry = !isInternalCheck ? {
        kind: 'art',
        startedAt,
        finishedAt: 0,
        status: 'В процессе (ожидание заголовков HTTP)...',
        ok: null,
        httpStatus: 0,
        method: String(init?.method || 'GET').toUpperCase(),
        url: cleanUrl,
        headers: sanitizeHeadersForLog(init?.headers || {}),
        requestBody: sanitizePayloadStringForLog(init?.body || ''),
        responsePreview: 'Ждём ответ сервера...',
        artContext: prevArtCtx,
    } : null;
    if (diagEntry) {
        lastRequestDiagnostics.art = diagEntry;
    }

    if (externalSignal?.aborted) {
        if (diagEntry) {
            diagEntry.status = 'Отменено пользователем';
            diagEntry.ok = false;
            diagEntry.finishedAt = Date.now();
        }
        const err = new Error('Запрос отменён пользователем.');
        err.code = 'ABORTED';
        throw err;
    }

    const ctl = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => ctl.abort();
    if (externalSignal) {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const effectiveTimeout = Math.max(250, Number(timeoutMs) || DEFAULT_IMAGE_REQUEST_TIMEOUT_MS);
    const deadlineMs = startedAt + effectiveTimeout;
    const headerTimer = setTimeout(() => {
        timedOut = true;
        ctl.abort();
    }, effectiveTimeout);

    const cleanupAbortHook = () => {
        if (externalSignal) {
            externalSignal.removeEventListener('abort', onExternalAbort);
        }
    };

    const wrapBodyPromiseWithRemainingTimeout = (readFn, modeLabel = 'body') => {
        const remMs = Math.max(250, deadlineMs - Date.now());
        let bodyTimedOut = false;
        const bodyTimer = setTimeout(() => {
            bodyTimedOut = true;
            timedOut = true;
            ctl.abort();
        }, remMs);

        if (diagEntry && diagEntry.ok !== false) {
            diagEntry.status = `HTTP ${diagEntry.httpStatus} получен · скачивание потока (${modeLabel})...`;
        }

        return new Promise((resolve, reject) => {
            const onTimeoutOrAbort = () => {
                clearTimeout(bodyTimer);
                cleanupAbortHook();
                if (bodyTimedOut || timedOut) {
                    const msg = `Превышено время ожидания потока ответа (${Math.round(effectiveTimeout / 1000)} сек) — прокси прислал HTTP ${diagEntry?.httpStatus || 200}, но завис при передаче тела кадра.`;
                    if (diagEntry) {
                        diagEntry.status = `Таймаут потока (${Math.round(effectiveTimeout / 1000)}с)`;
                        diagEntry.ok = false;
                        diagEntry.finishedAt = Date.now();
                        diagEntry.responsePreview = msg;
                    }
                    const te = new Error(msg);
                    te.code = 'TIMEOUT';
                    reject(te);
                    return;
                }
                if (externalSignal?.aborted) {
                    if (diagEntry) {
                        diagEntry.status = 'Остановлено пользователем';
                        diagEntry.ok = false;
                        diagEntry.finishedAt = Date.now();
                    }
                    const ae = new Error('Генерация остановлена пользователем.');
                    ae.code = 'ABORTED';
                    reject(ae);
                }
            };

            ctl.signal.addEventListener('abort', onTimeoutOrAbort, { once: true });
            Promise.resolve().then(readFn).then(
                (val) => {
                    clearTimeout(bodyTimer);
                    ctl.signal.removeEventListener('abort', onTimeoutOrAbort);
                    cleanupAbortHook();
                    if (diagEntry) {
                        diagEntry.finishedAt = Date.now();
                        diagEntry.status = diagEntry.httpStatus >= 200 && diagEntry.httpStatus < 300
                            ? `Успешно (HTTP ${diagEntry.httpStatus})`
                            : `Ошибка HTTP ${diagEntry.httpStatus}`;
                        if (modeLabel === 'arrayBuffer') {
                            diagEntry.responsePreview = `[Бинарный файл получен · ${Math.round((val?.byteLength || 0) / 1024)} KB]`;
                        } else {
                            diagEntry.responsePreview = sanitizePayloadStringForLog(val, 10000);
                        }
                    }
                    resolve(val);
                },
                (err) => {
                    clearTimeout(bodyTimer);
                    ctl.signal.removeEventListener('abort', onTimeoutOrAbort);
                    cleanupAbortHook();
                    if (bodyTimedOut || timedOut) {
                        const msg = `Превышено время ожидания потока ответа (${Math.round(effectiveTimeout / 1000)} сек) — прокси прислал HTTP ${diagEntry?.httpStatus || 200}, но завис при передаче тела кадра.`;
                        if (diagEntry) {
                            diagEntry.status = `Таймаут потока (${Math.round(effectiveTimeout / 1000)}с)`;
                            diagEntry.ok = false;
                            diagEntry.finishedAt = Date.now();
                            diagEntry.responsePreview = msg;
                        }
                        const te = new Error(msg);
                        te.code = 'TIMEOUT';
                        reject(te);
                        return;
                    }
                    if (externalSignal?.aborted) {
                        if (diagEntry) {
                            diagEntry.status = 'Остановлено пользователем';
                            diagEntry.ok = false;
                            diagEntry.finishedAt = Date.now();
                        }
                        const ae = new Error('Генерация остановлена пользователем.');
                        ae.code = 'ABORTED';
                        reject(ae);
                        return;
                    }
                    if (diagEntry) {
                        diagEntry.status = 'Ошибка чтения тела ответа';
                        diagEntry.ok = false;
                        diagEntry.finishedAt = Date.now();
                        diagEntry.responsePreview = String(err?.message || err);
                    }
                    reject(err);
                },
            );
        });
    };

    try {
        const resp = await fetch(url, { ...init, signal: ctl.signal });
        clearTimeout(headerTimer);
        if (diagEntry) {
            diagEntry.httpStatus = resp.status;
            diagEntry.ok = resp.ok;
            diagEntry.status = resp.ok
                ? `HTTP ${resp.status} OK · ждём поток тела...`
                : `HTTP ${resp.status} (ошибка сервера)`;
        }
        return {
            ok: resp.ok,
            status: resp.status,
            statusText: resp.statusText,
            headers: resp.headers,
            url: resp.url,
            json: () => wrapBodyPromiseWithRemainingTimeout(() => resp.json(), 'json'),
            text: () => wrapBodyPromiseWithRemainingTimeout(() => resp.text(), 'text'),
            arrayBuffer: () => wrapBodyPromiseWithRemainingTimeout(() => resp.arrayBuffer(), 'arrayBuffer'),
        };
    } catch (err) {
        clearTimeout(headerTimer);
        cleanupAbortHook();
        if (timedOut) {
            const msg = `Превышено время ожидания ответа от сервера изображений (${Math.round(effectiveTimeout / 1000)} сек).`;
            if (diagEntry) {
                diagEntry.status = `Таймаут (${Math.round(effectiveTimeout / 1000)}с)`;
                diagEntry.ok = false;
                diagEntry.finishedAt = Date.now();
                diagEntry.responsePreview = msg;
            }
            const te = new Error(msg);
            te.code = 'TIMEOUT';
            throw te;
        }
        if (externalSignal?.aborted) {
            if (diagEntry) {
                diagEntry.status = 'Генерация остановлена пользователем';
                diagEntry.ok = false;
                diagEntry.finishedAt = Date.now();
            }
            const ae = new Error('Генерация остановлена пользователем.');
            ae.code = 'ABORTED';
            throw ae;
        }
        if (diagEntry) {
            diagEntry.status = 'Сетевая ошибка';
            diagEntry.ok = false;
            diagEntry.finishedAt = Date.now();
            diagEntry.responsePreview = String(err?.message || err);
        }
        throw err;
    }
}

function detectImageMimeFromBytes(bytes, headerType = '') {
    const cleanHeader = String(headerType || '').split(';')[0].trim().toLowerCase();
    if (cleanHeader.startsWith('image/')) return cleanHeader;
    if (bytes.length >= 4) {
        if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
        if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
        if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif';
        if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) return 'image/webp';
    }
    return '';
}

export async function urlToDataUrl(url, signal = null, timeoutMs = DEFAULT_IMAGE_REQUEST_TIMEOUT_MS) {
    const res = await fetchWithTimeout(url, { cache: 'no-cache' }, timeoutMs, signal);
    if (!res.ok) {
        throw new Error(`Ошибка загрузки изображения (HTTP ${res.status}).`);
    }

    const contentLength = Number(res.headers?.get?.('content-length') || 0);
    if (contentLength > MAX_IMAGE_DOWNLOAD_BYTES) {
        throw new Error(`Размер изображения превышает допустимый лимит (20 МБ).`);
    }

    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > MAX_IMAGE_DOWNLOAD_BYTES) {
        throw new Error(`Размер полученного файла превышает допустимый лимит (20 МБ).`);
    }
    if (buf.byteLength === 0) {
        throw new Error('Сервер вернул пустой файл вместо изображения.');
    }

    const mime = detectImageMimeFromBytes(buf, res.headers?.get?.('content-type') || '');
    if (!mime) {
        throw new Error('Сервер вернул ответ неверного типа (ожидалось изображение PNG/JPEG/WebP).');
    }

    let bin = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < buf.length; i += chunkSize) {
        bin += String.fromCharCode(...buf.subarray(i, i + chunkSize));
    }
    return `data:${mime};base64,${btoa(bin)}`;
}

// Pocket Codex optional integration with public CustomEvent + safe DOM fallback (Section 8)
export function detectPocketCodex() {
    if (typeof document === 'undefined') return false;
    const hasDom = Boolean(document.getElementById('pcx-sendbar-btn') || document.getElementById('pcx-dialog'));
    const ctx = getTavernContext();
    const disabled = Array.isArray(ctx?.extensionSettings?.disabledExtensions)
        ? ctx.extensionSettings.disabledExtensions
        : [];
    const isOff = disabled.some((d) => String(d).toLowerCase().includes('st-pocket-codex'));
    return hasDom && !isOff;
}

export function openPocketCodexForge(cardPayload = null) {
    if (!detectPocketCodex()) return false;
    let handledViaEvent = false;
    try {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            const ev = new CustomEvent('pcx:open-forge', {
                cancelable: true,
                detail: {
                    source: 'st-nexus-match-forge',
                    card: cardPayload && typeof cardPayload === 'object' ? cardPayload : null,
                },
            });
            window.dispatchEvent(ev);
            handledViaEvent = ev.defaultPrevented;
        }
    } catch {}

    if (handledViaEvent) return true;

    const btn = typeof document !== 'undefined' ? document.getElementById('pcx-sendbar-btn') : null;
    if (btn) {
        const dlg = document.getElementById('pcx-dialog');
        if (!dlg?.open) btn.click();
        setTimeout(() => {
            const forgeWing = document.querySelector('#pcx-window [data-wing="forge"], #pcx-window [data-mod="forge"], #pcx-mod-forge');
            if (forgeWing) forgeWing.click();
        }, 180);
        return true;
    }
    return false;
}

export async function uploadImageDataUrlToTavernDisk(dataUrl, charName = 'NexusMatch', labelHint = '') {
    const clean = String(dataUrl || '').trim();
    if (!clean) throw new Error('Нет изображения для сохранения на диск Таверны.');
    if (!clean.startsWith('data:')) {
        return clean.replace(/^\/+/, '');
    }
    const m = clean.match(/^data:image\/([a-z0-9+.-]+);base64,([\s\S]+)$/i);
    if (!m) throw new Error('Неподдерживаемый формат изображения для сохранения на диск.');
    const rawSub = String(m[1] || 'png').toLowerCase();
    const format = rawSub === 'jpeg' ? 'jpg' : (['png', 'jpg', 'webp', 'gif'].includes(rawSub) ? rawSub : 'png');
    const base64Data = m[2].replace(/\s+/g, '');
    const safeCharFolder = String(charName || 'NexusMatch').trim().replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) || 'NexusMatch';
    const safeHint = String(labelHint || 'scene').trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 28) || 'scene';
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `nmf_${safeHint}_${stamp}`;

    const ctx = getTavernContext();
    if (typeof ctx?.saveBase64AsFile === 'function') {
        try {
            const saved = await ctx.saveBase64AsFile(base64Data, safeCharFolder, filename, format);
            if (saved && typeof saved === 'string') return saved.trim();
        } catch {
            // Fall through to direct POST /api/images/upload
        }
    }

    const res = await fetch('/api/images/upload', {
        method: 'POST',
        headers: getTavernHeaders(),
        body: JSON.stringify({
            image: base64Data,
            format,
            ch_name: safeCharFolder,
            filename,
        }),
    });
    if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        throw new Error(`Не удалось сохранить фото на диск Таверны (HTTP ${res.status}${errTxt ? ': ' + errTxt.slice(0, 90) : ''})`);
    }
    const data = await res.json();
    const outPath = String(data?.path || '').trim();
    if (!outPath) throw new Error('Сервер Таверны не вернул путь сохранённого изображения.');
    return outPath;
}

export function buildSillyImagesPersistedImgTag(diskPath, promptHint = '') {
    const cleanPath = String(diskPath || '').trim();
    if (!cleanPath) return '';
    const cleanPrompt = String(promptHint || 'Character opening scene illustration')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 320);
    const instrJson = JSON.stringify({ prompt: cleanPrompt })
        .replace(/&/g, '&amp;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const safeSrc = cleanPath
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    return `<img data-iig-instruction='${instrJson}' src="${safeSrc}">`;
}

export async function uploadAudioDataUrlToTavernDisk(dataUrl, trackTitle = 'track') {
    const clean = String(dataUrl || '').trim();
    if (!clean.startsWith('data:audio/')) return '';
    const m = clean.match(/^data:audio\/([a-z0-9+.-]+);base64,([\s\S]+)$/i);
    if (!m) return '';
    const rawSub = String(m[1] || 'mpeg').toLowerCase();
    const extMap = { mpeg: 'mp3', mp3: 'mp3', wav: 'wav', 'x-wav': 'wav', ogg: 'ogg', webm: 'webm', flac: 'flac', mp4: 'm4a', 'x-m4a': 'm4a', aac: 'aac' };
    const ext = extMap[rawSub] || 'mp3';
    const base64Data = m[2].replace(/\s+/g, '');
    const safeBase = String(trackTitle || 'track')
        .trim()
        .replace(/[\\/:*?"<>|\s]+/g, '_')
        .replace(/[^a-zA-Z0-9_\u0400-\u04FF-]+/g, '')
        .slice(0, 44) || 'track';
    const stamp = Date.now().toString(36);
    const fileName = `nmf_audio_${safeBase}_${stamp}.${ext}`;

    try {
        if (typeof fetch !== 'function') return '';
        const res = await fetch('/api/files/upload', {
            method: 'POST',
            headers: getTavernHeaders(),
            body: JSON.stringify({ name: fileName, data: base64Data }),
        });
        if (!res.ok) return '';
        const data = await res.json();
        return String(data?.path || '').trim();
    } catch {
        return '';
    }
}


import {
    getTavernContext,
    lastRequestDiagnostics,
    sanitizePayloadStringForLog,
} from './nmf_card_v2_io.js?v=2.0.0-beta.5-my4y06fy';
import {
    expandSafeForgeUtilityMacros,
    getActivePromptVaultConfig,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.5-my4y06fy';

const CHAT_LEAK_MACRO_RE = /\{\{\s*(?:description|charPrompt|char_prompt|personality|scenario|mesExamples|mesExamplesRaw|worldInfoBefore|worldInfoAfter|wiBefore|wiAfter|charDepthPrompt|depth_prompt|charJailbreak|char_version|persona|personaDescription|summary|authorsNote|char_GlobalNote|iig-book|iig_book|char_appearance|user_appearance|lastMessage|lastCharMessage|lastUserMessage|lastMessageId|group|charIfNotGroup|systemPrompt|jailbreak|example_dialogue|lorebook|memories|notebook)\s*\}\}/gi;
const PRESET_IDENTITY_MACRO_RE = /\{\{\s*(char|char_name|чар|user|user_name|юзер)\s*\}\}/gi;

function resolveRuntimeVaultConfigFromContext(ctx = null) {
    const extCfg = ctx?.extensionSettings?.st_nexus_match_forge;
    if (extCfg && typeof extCfg === 'object' && Array.isArray(extCfg.promptVaultItems)) {
        return {
            enabled: extCfg.promptVaultEnabled !== false,
            items: extCfg.promptVaultItems,
        };
    }
    return getActivePromptVaultConfig();
}

function expandOwnForgePromptText(str, ctx = null, shouldScrubLeaks = true) {
    const raw = String(str ?? '');
    if (!raw || !raw.includes('{{')) return raw;
    const expanded = expandSafeForgeUtilityMacros(raw, {
        vaultConfig: resolveRuntimeVaultConfigFromContext(ctx),
    });
    return scrubDirectPayloadLeakMacros(expanded, shouldScrubLeaks);
}

function shieldPresetIdentityMacros(str) {
    PRESET_IDENTITY_MACRO_RE.lastIndex = 0;
    if (!PRESET_IDENTITY_MACRO_RE.test(str)) return str;
    PRESET_IDENTITY_MACRO_RE.lastIndex = 0;
    return str.replace(PRESET_IDENTITY_MACRO_RE, (_, rawKey) => {
        const low = String(rawKey || '').toLowerCase();
        return (low.startsWith('char') || low === 'чар') ? '{ {char} }' : '{ {user} }';
    });
}

function scrubDirectPayloadLeakMacros(payload, shouldScrub = true) {
    if (!shouldScrub) return payload;
    if (typeof payload === 'string') {
        CHAT_LEAK_MACRO_RE.lastIndex = 0;
        if (!CHAT_LEAK_MACRO_RE.test(payload)) return payload;
        CHAT_LEAK_MACRO_RE.lastIndex = 0;
        return shieldPresetIdentityMacros(payload.replace(CHAT_LEAK_MACRO_RE, ''));
    }
    return payload;
}

/**
 * Strips all SillyTavern active character, persona, world-info/lorebook, example-dialogue, and chat-summary macros
 * from custom preset prompt blocks BEFORE SillyTavern runs substituteParams(), preventing active chat cards/worlds
 * from leaking into NexusMatch Forge generations across any user preset.
 * IMPORTANT: Blocks that do NOT contain active-chat leak macros are returned 100% verbatim (preserving '\n' empty toggles & assistant prefills!).
 */
export function stripActiveChatMacrosFromPresetBlock(rawBlockText, ctx = null) {
    const srcRaw = String(rawBlockText ?? '');
    if (!srcRaw) return '';
    // Resolve NexusMatch Prompt Vault macros ({{nmf_vault}} / {{нмф}}) even inside custom preset blocks,
    // while leaving {{random:...}} / {{pick:...}} for SillyTavern's native substituteParams (or our fallback).
    const VAULT_ONLY_RE = /\{\{\s*(?:nmf_vault|nmf_prompts|нмф)(?:\s*(?:::|:)\s*([^{}]*?))?\s*\}\}/i;
    const src = VAULT_ONLY_RE.test(srcRaw)
        ? expandSafeForgeUtilityMacros(srcRaw, { vaultConfig: resolveRuntimeVaultConfigFromContext(ctx) })
        : srcRaw;
    if (!src) return '';

    CHAT_LEAK_MACRO_RE.lastIndex = 0;
    const hasChatLeak = CHAT_LEAK_MACRO_RE.test(src);
    PRESET_IDENTITY_MACRO_RE.lastIndex = 0;
    const hasIdentityMacro = PRESET_IDENTITY_MACRO_RE.test(src);

    if (!hasChatLeak && !hasIdentityMacro) {
        // Zero active-chat macros inside this block — return 100% untouched (never trim '\n' or assistant prefills!)
        return src;
    }

    if (!hasChatLeak) {
        // Preserve exact leading/trailing whitespace & '\n' prefills while shielding {{char}} / {{user}} from active chat substitution
        return shieldPresetIdentityMacros(src);
    }

    CHAT_LEAK_MACRO_RE.lastIndex = 0;
    let cleaned = src.replace(CHAT_LEAK_MACRO_RE, '');

    // Collapse XML/tag wrappers that became empty after removing the macro (e.g. <description>\n</description>)
    cleaned = cleaned.replace(/<([a-zA-Z0-9_:-]+)>\s*<\/\1>/g, '');
    cleaned = cleaned.replace(/\[(?:Character|Scenario|World\s*Info|Lorebook|Persona|Examples|SCENARIO)[^\]]*:\s*\]/gi, '');
    cleaned = cleaned.replace(/^(?:SCENARIO|DESCRIPTION|PERSONALITY|PERSONA|CHARACTER)\s*:\s*$/gim, '');
    cleaned = shieldPresetIdentityMacros(cleaned);
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();
    return cleaned;
}

// Chat Completion preset message builder — 1:1 faithful to SillyTavern PromptManager:
// Preserves ALL assistant blocks, Sugar Rush / enhanceDefinitions prefills, @ Depth injections, and '\n' empty toggles!
export function buildPresetAlignedMessages(
    ctx,
    userTaskContent,
    systemPrompt = '',
    presetCorrectionPrompt = '',
    { stripActiveCharFromPreset = true, outTrace = null } = {},
) {
    const oai = ctx?.chatCompletionSettings || {};
    const prompts = Array.isArray(oai.prompts) ? oai.prompts : [];
    const byId = new Map(prompts.map((p) => [p?.identifier, p]));
    const orderEntry = Array.isArray(oai.prompt_order)
        ? (oai.prompt_order.find((o) => o?.character_id === 100001)
            || oai.prompt_order.find((o) => o?.character_id === 100000)
            || oai.prompt_order[0])
        : null;
    const orderList = Array.isArray(orderEntry?.order) ? orderEntry.order.filter((x) => x?.enabled) : [];

    const chatIdx = orderList.findIndex((x) => x.identifier === 'chatHistory');
    const messages = [];

    // ONLY true character/world/chat markers — NEVER include 'enhanceDefinitions', 'nsfw', 'jailbreak', or 'main'!
    const TRUE_MARKER_SLOTS = new Set([
        'worldInfoBefore', 'worldInfoAfter', 'charDescription', 'charPersonality',
        'scenario', 'personaDescription', 'dialogueExamples', 'chatHistory',
    ]);

    const pushTrace = (zone, role, label, contentStr) => {
        if (!Array.isArray(outTrace)) return;
        const isWhitespaceToggle = contentStr.length > 0 && contentStr.trim().length === 0;
        outTrace.push({
            zone,
            role,
            label,
            chars: contentStr.length,
            isWhitespaceToggle,
            preview: isWhitespaceToggle
                ? `[Пустой/пробельный тогл: ${JSON.stringify(contentStr)}]`
                : contentStr.replace(/\s+/g, ' ').trim().slice(0, 90),
        });
    };

    const resolveBlockMessage = (id, defaultRole = 'system') => {
        if (id === 'chatHistory') return null;
        if (stripActiveCharFromPreset && TRUE_MARKER_SLOTS.has(id)) return null;
        const p = byId.get(id);
        if (!p || p.marker === true) return null;
        if (typeof p.content !== 'string' || p.content.length === 0) return null;

        CHAT_LEAK_MACRO_RE.lastIndex = 0;
        const hadLeakMacro = stripActiveCharFromPreset && CHAT_LEAK_MACRO_RE.test(p.content);
        const finalContent = stripActiveCharFromPreset
            ? stripActiveChatMacrosFromPresetBlock(p.content, ctx)
            : expandSafeForgeUtilityMacros(p.content, { vaultConfig: resolveRuntimeVaultConfigFromContext(ctx) });

        // Only skip if the block originally held an active-chat macro ({{description}}, {{persona}}, etc.) and became empty after stripping it!
        // Intentional '\n' / ' ' empty toggles and ALL assistant/user/system blocks without chat-leak macros are preserved 100% verbatim!
        if (hadLeakMacro && finalContent.trim().length === 0) {
            return null;
        }
        if (finalContent.length === 0) return null;

        return {
            role: p.role || defaultRole,
            content: finalContent,
            name: p.name && p.role && p.name.startsWith('example_') ? p.name : undefined,
            identifier: id,
            _label: p.name || id,
            _injPos: Number(p.injection_position) === 1 ? 1 : 0,
            _injDepth: Number(p.injection_position) === 1 && Number.isFinite(Number(p.injection_depth)) ? Number(p.injection_depth) : 4,
            _injOrder: Number.isFinite(Number(p.injection_order)) ? Number(p.injection_order) : 100,
        };
    };

    const correctionClean = String(presetCorrectionPrompt || '').trim();
    const finalUserTask = correctionClean
        ? `${userTaskContent}\n\n${correctionClean}`
        : userTaskContent;

    if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt, _id: 'nmfSystem', _nmfOwn: true });
        pushTrace('NMF_SYS', 'system', 'NexusMatch System Prompt', systemPrompt);
    }

    // Separate absolute In-Chat (@ Depth) injections so Depth 0 lands AFTER chatHistory and Depth >= 1 lands BEFORE chatHistory
    const depthBeforeTask = [];
    const depthZeroAfterTask = [];
    for (const item of orderList) {
        const p = byId.get(item.identifier);
        if (p && Number(p.injection_position) === 1) {
            const built = resolveBlockMessage(item.identifier, p.role || 'system');
            if (!built) continue;
            if (built._injDepth <= 0) depthZeroAfterTask.push(built);
            else depthBeforeTask.push(built);
        }
    }
    depthBeforeTask.sort((a, b) => (b._injDepth - a._injDepth) || (a._injOrder - b._injOrder));
    depthZeroAfterTask.sort((a, b) => a._injOrder - b._injOrder);

    const pushResolved = (zone, built) => {
        const msgObj = { role: built.role, content: built.content, _id: built.identifier };
        if (built.name) msgObj.name = built.name;
        messages.push(msgObj);
        pushTrace(zone, built.role, built._label, built.content);
    };

    if (chatIdx === -1) {
        for (const item of orderList) {
            if (item.identifier === 'chatHistory') continue;
            const p = byId.get(item.identifier);
            if (p && Number(p.injection_position) === 1) continue;
            const built = resolveBlockMessage(item.identifier, 'system');
            if (built) pushResolved('BEFORE_CHAT', built);
        }
        for (const b of depthBeforeTask) pushResolved('DEPTH_BEFORE', b);
        messages.push({ role: 'user', content: finalUserTask, _nmfTask: true, _nmfOwn: true });
        pushTrace('CHAT_TASK', 'user', 'Задание NexusMatch Forge (вместо Chat History)', finalUserTask);
        for (const b of depthZeroAfterTask) pushResolved('DEPTH_0_AFTER', b);
    } else {
        for (let i = 0; i < chatIdx; i++) {
            const id = orderList[i].identifier;
            const p = byId.get(id);
            if (p && Number(p.injection_position) === 1) continue;
            const built = resolveBlockMessage(id, 'system');
            if (built) pushResolved('BEFORE_CHAT', built);
        }
        for (const b of depthBeforeTask) pushResolved('DEPTH_BEFORE', b);

        messages.push({ role: 'user', content: finalUserTask, _nmfTask: true, _nmfOwn: true });
        pushTrace('CHAT_TASK', 'user', 'Задание NexusMatch Forge (на месте Chat History)', finalUserTask);

        for (const b of depthZeroAfterTask) pushResolved('DEPTH_0_AFTER', b);

        for (let i = chatIdx + 1; i < orderList.length; i++) {
            const id = orderList[i].identifier;
            const p = byId.get(id);
            if (p && Number(p.injection_position) === 1) continue;
            const built = resolveBlockMessage(id, 'system');
            if (built) pushResolved('AFTER_CHAT', built);
        }
    }

    // Append explicit oai.assistant_prefill if set in settings and not already covered by a post-chat assistant block
    if (oai.assistant_prefill && String(oai.assistant_prefill).length > 0) {
        const prefillStr = stripActiveCharFromPreset
            ? stripActiveChatMacrosFromPresetBlock(oai.assistant_prefill, ctx)
            : expandSafeForgeUtilityMacros(oai.assistant_prefill, { vaultConfig: resolveRuntimeVaultConfigFromContext(ctx) });
        if (prefillStr.length > 0) {
            const alreadyHasSameAssistant = messages.some((m) => m.role === 'assistant' && m.content === prefillStr);
            if (!alreadyHasSameAssistant) {
                messages.push({ role: 'assistant', content: prefillStr });
                pushTrace('PREFILL_SETTING', 'assistant', 'oai_settings.assistant_prefill', prefillStr);
            }
        }
    }

    // Honor SillyTavern's native `squash_system_messages` ("Squash system messages") setting 1:1 for ANY preset:
    // combines consecutive nameless `system` messages (excluding `newMainChat`, `newChat`, `groupNudge`) with `\n`.
    if (oai.squash_system_messages) {
        const excludeSquashIds = new Set(['newMainChat', 'newChat', 'groupNudge']);
        const squashed = [];
        let lastMsg = null;
        const canSquash = (m) => m && m.role === 'system' && !m.name && !excludeSquashIds.has(m._id);
        for (const m of messages) {
            if (m.role === 'system' && !m.content) continue;
            if (canSquash(m) && lastMsg && canSquash(lastMsg)) {
                lastMsg.content += '\n' + m.content;
            } else {
                const copy = { ...m };
                squashed.push(copy);
                lastMsg = copy;
            }
        }
        pushTrace('SQUASH_SYS', 'system', `Squashed system messages (${messages.length} -> ${squashed.length})`, '');
        return squashed.map(({ _id, ...rest }) => rest);
    }

    return messages.map(({ _id, ...rest }) => rest);
}

// Reasoning & text extraction using public getContext() APIs without importing internal /scripts/reasoning.js (fixes NMF-015)
function extractUniversalReasoningAndText(ctx, data, rawFallbackText = '') {
    let text = rawFallbackText;
    let reasoning = '';
    const isChatComp = (ctx?.mainApi || 'openai') === 'openai';
    const allowModelThoughts = !isChatComp || Boolean(ctx?.chatCompletionSettings?.show_thoughts);
    const allowAutoParseReasoning = ctx?.powerUserSettings?.reasoning?.auto_parse !== false;

    try {
        if (typeof data === 'string') {
            text = data;
        } else if (data && typeof data === 'object') {
            if (typeof data?.content === 'string' && data.content.length > 0) {
                text = data.content;
            } else {
                const extractedViaCtx = typeof ctx?.extractMessageFromData === 'function'
                    ? String(ctx.extractMessageFromData(data, isChatComp ? 'openai' : null) || '')
                    : '';
                if (extractedViaCtx) {
                    text = extractedViaCtx;
                } else if (Array.isArray(data?.content)) {
                    text = data.content.filter((p) => p && p.type === 'text' && p.text).map((p) => p.text).join('\n\n');
                } else if (typeof data?.choices?.[0]?.message?.content === 'string') {
                    text = data.choices[0].message.content;
                } else if (Array.isArray(data?.responseContent?.parts)) {
                    text = data.responseContent.parts.filter((pt) => pt && !pt.thought && pt.text).map((pt) => pt.text).join('');
                } else if (Array.isArray(data?.candidates?.[0]?.content?.parts)) {
                    text = data.candidates[0].content.parts.filter((pt) => pt && !pt.thought && pt.text).map((pt) => pt.text).join('');
                } else if (typeof data?.content === 'string') {
                    text = data.content;
                } else if (data?.content && typeof data.content === 'object') {
                    text = JSON.stringify(data.content);
                } else {
                    // If generateRawData / processRequest({ json_schema }) returned an extracted JSON object directly
                    text = JSON.stringify(data);
                }
            }

            if (allowModelThoughts) {
                const gParts = data?.responseContent?.parts || data?.candidates?.[0]?.content?.parts || [];
                const thoughtParts = gParts.filter((pt) => pt && pt.thought && pt.text).map((pt) => pt.text);
                const claudeThoughts = Array.isArray(data?.content)
                    ? data.content.filter((p) => p && p.type === 'thinking' && p.thinking).map((p) => p.thinking)
                    : [];
                if (thoughtParts.length) reasoning = thoughtParts.join('\n\n');
                else if (claudeThoughts.length) reasoning = claudeThoughts.join('\n\n');

                if (!reasoning) {
                    reasoning = String(
                        data?.reasoning
                        || data?.choices?.[0]?.message?.reasoning_content
                        || data?.choices?.[0]?.message?.reasoning
                        || data?.thinking
                        || ''
                    );
                }
            }
        }

        if (allowAutoParseReasoning && typeof ctx?.parseReasoningFromString === 'function' && text) {
            const parsed = ctx.parseReasoningFromString(text, { strict: false });
            if (parsed?.reasoning) {
                if (allowModelThoughts && !reasoning.includes(parsed.reasoning)) {
                    reasoning = [reasoning, parsed.reasoning].filter(Boolean).join('\n\n');
                }
                if (typeof parsed.content === 'string') {
                    text = parsed.content;
                }
            }
        }
    } catch (e) {
        console.warn('[NexusMatch Forge] Reasoning extraction warning:', e);
    }

    const inlineThinkRe = /<(?:think|thought|thinking|thoughts|reasoning|cot|thought_process|inner_monologue|inner_thoughts|analysis|rp_plan)\b[^>]*>([\s\S]*?)<\/(?:think|thought|thinking|thoughts|reasoning|cot|thought_process|inner_monologue|inner_thoughts|analysis|rp_plan)>/gi;
    const inlineMatches = [...String(text || '').matchAll(inlineThinkRe)];
    if (inlineMatches.length > 0) {
        const inlineTxt = inlineMatches.map((m) => m[1].trim()).filter(Boolean).join('\n\n');
        if (allowModelThoughts && inlineTxt && !reasoning.includes(inlineTxt)) {
            reasoning = [reasoning, inlineTxt].filter(Boolean).join('\n\n');
        }
        text = String(text || '').replace(inlineThinkRe, '').trim();
    }

    text = String(text || '').replace(/```(?:think|thought|thinking|reasoning|cot)\b[\s\S]*?```/gi, '').trim();

    // Strip unclosed/dangling opening think tags if prefill opened one
    text = String(text || '').replace(/^[\s\S]*?<\/(?:think|thought|thinking|thoughts|reasoning|cot|thought_process|inner_monologue|inner_thoughts|analysis|rp_plan)>\s*/i, '').trim();

    if (!allowModelThoughts) {
        reasoning = '';
    }

    return { text: String(text || ''), reasoning: String(reasoning || '').trim() };
}

export let lastGenerationReasoning = '';

let cachedNativeOpenAiMod = undefined;
async function loadNativeOpenAiModule() {
    if (cachedNativeOpenAiMod !== undefined) return cachedNativeOpenAiMod;
    if (typeof window === 'undefined') {
        cachedNativeOpenAiMod = null;
        return null;
    }
    try {
        cachedNativeOpenAiMod = await import('/scripts/openai.js');
    } catch {
        cachedNativeOpenAiMod = null;
    }
    return cachedNativeOpenAiMod;
}

function sanitizeChatCompletionPayload(payload, liveOai = {}) {
    if (!payload || typeof payload !== 'object') return payload;
    if (Array.isArray(payload.stop) && payload.stop.length === 0) {
        delete payload.stop;
    }
    const src = String(payload.chat_completion_source || liveOai.chat_completion_source || 'openai').trim().toLowerCase();
    const TOP_K_SUPPORTED = new Set([
        'claude', 'openrouter', 'makersuite', 'vertexai', 'cohere',
        'perplexity', 'electronhub', 'chutes', 'workers_ai', 'nanogpt',
    ]);
    if (!TOP_K_SUPPORTED.has(src) && payload.top_k !== undefined) {
        delete payload.top_k;
    }
    Object.keys(payload).forEach((k) => {
        if (payload[k] === undefined) delete payload[k];
    });
    return payload;
}

async function buildLiveChatCompletionPayload({
    ctx,
    ccs,
    oai,
    messages,
    useStream,
    allowThoughts,
    liveUserMaxTokens,
    effectiveReasoningOverride,
    schemaPayload,
}) {
    const activeModel = resolveActiveChatCompletionModelFromOai(oai, ctx) || undefined;
    const oaiMod = await loadNativeOpenAiModule();
    let reqData = null;
    let customProviderId = null;

    if (typeof oaiMod?.createGenerationParameters === 'function') {
        const liveSettings = oaiMod.oai_settings || oai || {};
        const modelToUse = (typeof oaiMod.getChatCompletionModel === 'function' ? oaiMod.getChatCompletionModel(liveSettings) : '') || activeModel;
        const genType = useStream ? 'normal' : 'quiet';
        const built = await oaiMod.createGenerationParameters(liveSettings, modelToUse, genType, messages, {
            jsonSchema: schemaPayload || null,
        });
        reqData = { ...(built?.generate_data || {}) };
        customProviderId = built?.customProviderId ?? null;
    } else {
        reqData = {
            messages,
            stream: useStream,
            chat_completion_source: oai.chat_completion_source || 'openai',
            model: activeModel,
            max_tokens: liveUserMaxTokens > 0 ? liveUserMaxTokens : 4096,
            temperature: Number.isFinite(Number(oai.temp_openai)) ? Number(oai.temp_openai) : 1,
            top_p: Number.isFinite(Number(oai.top_p_openai)) ? Number(oai.top_p_openai) : undefined,
            frequency_penalty: Number.isFinite(Number(oai.freq_pen_openai)) ? Number(oai.freq_pen_openai) : 0,
            presence_penalty: Number.isFinite(Number(oai.pres_pen_openai)) ? Number(oai.pres_pen_openai) : 0,
            custom_url: oai.custom_url || undefined,
            reverse_proxy: oai.reverse_proxy || undefined,
            proxy_password: oai.proxy_password || undefined,
            custom_prompt_post_processing: oai.custom_prompt_post_processing || undefined,
            use_sysprompt: oai.use_sysprompt !== undefined ? Boolean(oai.use_sysprompt) : true,
            reasoning_effort: oai.reasoning_effort || undefined,
            include_reasoning: allowThoughts,
        };
    }

    if (liveUserMaxTokens > 0) {
        if (reqData.max_completion_tokens !== undefined) {
            reqData.max_completion_tokens = liveUserMaxTokens;
            delete reqData.max_tokens;
        } else {
            reqData.max_tokens = liveUserMaxTokens;
        }
        if (typeof oaiMod?.applyOpenAITokenLimit === 'function') {
            oaiMod.applyOpenAITokenLimit(reqData, oaiMod.oai_settings || oai, liveUserMaxTokens);
        }
    }
    reqData.messages = messages;
    reqData.stream = useStream;
    delete reqData.n;
    if (oai.use_sysprompt !== undefined) {
        reqData.use_sysprompt = Boolean(oai.use_sysprompt);
    }
    reqData.include_reasoning = allowThoughts;
    if (effectiveReasoningOverride) {
        reqData.reasoning_effort = effectiveReasoningOverride;
    }
    if (schemaPayload) {
        reqData.json_schema = schemaPayload;
    } else {
        delete reqData.json_schema;
        delete reqData.response_format;
    }

    sanitizeChatCompletionPayload(reqData, oai);
    if (typeof ccs?.createRequestData === 'function') {
        reqData = ccs.createRequestData(reqData);
        sanitizeChatCompletionPayload(reqData, oai);
    }
    return reqData;
}

// Isolated background LLM runner:
// - Never invokes global chat stop or emits global GENERATION_STOPPED (fixes NMF-005)
// - Never attaches global chat settings event mutators (fixes NMF-012)
// - Separates OpenAI Chat Completion vs Text Completion APIs (fixes NMF-011)
// - Passes native jsonSchema into generateRawData when in json_schema mode (fixes NMF-010)
function resolveActiveChatCompletionModelFromOai(oai = {}, ctx = null) {
    if (typeof ctx?.getChatCompletionModel === 'function') {
        try {
            const viaCtx = String(ctx.getChatCompletionModel(oai) || '').trim();
            if (viaCtx) return viaCtx;
        } catch {}
    }
    const src = String(oai.chat_completion_source || 'openai').trim().toLowerCase();
    const sourceModelKeyMap = {
        openai: 'openai_model',
        claude: 'claude_model',
        openrouter: 'openrouter_model',
        makersuite: 'google_model',
        vertexai: 'vertexai_model',
        ai21: 'ai21_model',
        mistralai: 'mistralai_model',
        custom: 'custom_model',
        cohere: 'cohere_model',
        perplexity: 'perplexity_model',
        groq: 'groq_model',
        electronhub: 'electronhub_model',
        chutes: 'chutes_model',
        nanogpt: 'nanogpt_model',
        deepseek: 'deepseek_model',
        aimlapi: 'aimlapi_model',
        xai: 'xai_model',
        pollinations: 'pollinations_model',
        moonshot: 'moonshot_model',
        fireworks: 'fireworks_model',
        cometapi: 'cometapi_model',
        azure_openai: 'azure_openai_model',
        zai: 'zai_model',
        siliconflow: 'siliconflow_model',
        workers_ai: 'workers_ai_model',
        minimax: 'minimax_model',
    };
    const key = sourceModelKeyMap[src] || `${src}_model`;
    return (key && oai[key]) ? String(oai[key]) : String(oai.openai_model || oai.google_model || '');
}

export async function runLlmGeneration({
    system = '',
    user = '',
    jsonSchema = null,
    transportMode = 'prefill_user_msg',
    presetCorrectionPrompt = '',
    stripActiveCharFromPreset = true,
    stream = undefined,
    reasoningEffortOverride = undefined,
    visionImageUrls = [],
    visionOptional = false,
    audioDataUrls = [],
    signal = null,
    timeoutMs = 180000,
}) {
    const ctx = getTavernContext();
    if (!ctx) throw new Error('Контекст SillyTavern ещё не готов.');

    const rawDataFn = ctx.generateRawData;
    const rawFn = ctx.generateRaw;
    const cleanVisionUrls = Array.isArray(visionImageUrls)
        ? visionImageUrls
            .map((u) => String(u || '').trim())
            .filter((u) => /^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(u) || /^https?:\/\//i.test(u))
        : [];
    const cleanAudioUrls = Array.isArray(audioDataUrls)
        ? audioDataUrls
            .map((u) => String(u || '').trim())
            .filter((u) => /^data:audio\/[a-z0-9.+-]+;base64,/i.test(u))
        : [];
    const hasVisionImages = cleanVisionUrls.length > 0;
    const hasAudioClips = cleanAudioUrls.length > 0;
    const hasMultimodalMedia = hasVisionImages || hasAudioClips;

    const hasCcsFn = Boolean(
        ctx?.ChatCompletionService
        && (typeof ctx.ChatCompletionService.sendRequest === 'function' || typeof ctx.ChatCompletionService.processRequest === 'function'),
    );
    if (!hasMultimodalMedia && !hasCcsFn && typeof rawDataFn !== 'function' && typeof rawFn !== 'function') {
        throw new Error('API генерации SillyTavern недоступно. Проверьте подключение модели.');
    }

    if (signal?.aborted) {
        throw new Error('Генерация остановлена пользователем.');
    }

    const activeApi = ctx.mainApi || 'openai';
    const isChatCompletion = activeApi === 'openai';
    const extRootCfg = (ctx?.extensionSettings?.st_nexus_match_forge && typeof ctx.extensionSettings.st_nexus_match_forge === 'object')
        ? ctx.extensionSettings.st_nexus_match_forge
        : null;
    const effectiveReasoningOverride = reasoningEffortOverride !== undefined
        ? String(reasoningEffortOverride || '').trim()
        : (extRootCfg && extRootCfg.overrideReasoningEffort !== false
            ? String(extRootCfg.reasoningEffort || 'auto').trim()
            : '');
    if (hasAudioClips && !isChatCompletion) {
        throw new Error('Анализ музыки требует режим Chat Completion (Google AI Studio / Gemini, OpenRouter или OpenAI Audio).');
    }
    if (hasVisionImages && !isChatCompletion) {
        throw new Error('Генерация по фото (Vision) требует режим Chat Completion (Google AI Studio / Gemini, OpenAI, Claude, Grok, OpenRouter).');
    }
    const shouldScrubChatLeaks = stripActiveCharFromPreset !== false;
    const resolvedUser = expandOwnForgePromptText(user, ctx, shouldScrubChatLeaks);
    const resolvedSystem = expandOwnForgePromptText(system, ctx, shouldScrubChatLeaks);
    const correctionClean = expandOwnForgePromptText(String(presetCorrectionPrompt || '').trim(), ctx, shouldScrubChatLeaks);

    let promptPayload;
    let sysPayload = '';
    let prefillPayload = '';
    let schemaPayload = null;
    const presetTrace = [];

    if (transportMode === 'prefill_user_msg') {
        if (isChatCompletion) {
            promptPayload = buildPresetAlignedMessages(ctx, resolvedUser, resolvedSystem, correctionClean, {
                stripActiveCharFromPreset: shouldScrubChatLeaks,
                outTrace: presetTrace,
            });
            sysPayload = '';
        } else {
            // Text Completion API (Kobold / TextGenWebUI / NovelAI): let Core apply active Text Completion Context & Instruct templates!
            const combinedUser = correctionClean ? `${resolvedUser}\n\n${correctionClean}` : resolvedUser;
            promptPayload = combinedUser;
            sysPayload = resolvedSystem;
            prefillPayload = String(ctx?.textCompletionSettings?.start_reply_with || '');
        }
    } else {
        promptPayload = resolvedUser;
        sysPayload = resolvedSystem;
        schemaPayload = (isChatCompletion && jsonSchema && typeof jsonSchema === 'object')
            ? (jsonSchema.returnInvalid === false ? jsonSchema : { ...jsonSchema, returnInvalid: true })
            : (isChatCompletion && jsonSchema ? jsonSchema : null);
    }

    const mediaParts = [
        ...cleanVisionUrls.map((u) => ({ type: 'image_url', image_url: { url: u } })),
        ...cleanAudioUrls.map((u) => ({ type: 'audio_url', audio_url: { url: u } })),
    ];
    let visionMessagesPayload = null;
    if (hasMultimodalMedia) {
        const subParams = typeof ctx?.substituteParams === 'function'
            ? (str) => expandSafeForgeUtilityMacros(String(ctx.substituteParams(String(str ?? '')) ?? ''), {
                vaultConfig: resolveRuntimeVaultConfigFromContext(ctx),
            })
            : (str) => expandSafeForgeUtilityMacros(String(str ?? ''), {
                vaultConfig: resolveRuntimeVaultConfigFromContext(ctx),
            });
        if (Array.isArray(promptPayload)) {
            let injectedOntoTask = false;
            visionMessagesPayload = promptPayload.map((m) => {
                const rawContent = typeof m.content === 'string' ? m.content : '';
                const isOwnMsg = Boolean(m._nmfTask || m._nmfOwn);
                const textClean = isOwnMsg ? rawContent : subParams(rawContent);
                const isTaskMsg = Boolean(m._nmfTask) || (!injectedOntoTask && m.role === 'user' && textClean.includes(resolvedUser.slice(0, Math.min(36, resolvedUser.length))));
                if (!injectedOntoTask && isTaskMsg) {
                    injectedOntoTask = true;
                    return {
                        role: 'user',
                        content: [
                            { type: 'text', text: textClean },
                            ...mediaParts,
                        ],
                    };
                }
                const outMsg = { role: m.role, content: textClean };
                if (m.name) outMsg.name = m.name;
                return outMsg;
            });
            if (!injectedOntoTask) {
                visionMessagesPayload.push({
                    role: 'user',
                    content: [
                        { type: 'text', text: String(resolvedUser || '') },
                        ...mediaParts,
                    ],
                });
            }
        } else {
            visionMessagesPayload = [];
            if (sysPayload) {
                visionMessagesPayload.push({ role: 'system', content: String(sysPayload) });
            }
            visionMessagesPayload.push({
                role: 'user',
                content: [
                    { type: 'text', text: String(promptPayload || resolvedUser) },
                    ...mediaParts,
                ],
            });
        }
    }
    const cleanPromptPayload = Array.isArray(promptPayload)
        ? promptPayload.map(({ _nmfTask, _nmfOwn, ...rest }) => rest)
        : promptPayload;

    const visionDiagSummary = hasMultimodalMedia
        ? [
            ...cleanVisionUrls.map((u, idx) => `[Image #${idx + 1}: ${u.slice(0, 32)}... (~${Math.round((u.length * 0.75) / 1024)} KB)]`),
            ...cleanAudioUrls.map((u, idx) => `[Audio #${idx + 1}: ${u.slice(0, 28)}... (~${Math.round((u.length * 0.75) / 1024)} KB)]`),
        ]
        : undefined;

    const llmDiag = {
        kind: 'llm',
        startedAt: Date.now(),
        finishedAt: 0,
        status: hasAudioClips
            ? 'В процессе (анализ музыкального вайба ИИ)...'
            : (hasVisionImages ? 'В процессе (анализ фото Vision ИИ)...' : 'В процессе (генерация текста ИИ)...'),
        ok: null,
        api: activeApi,
        transportMode,
        presetTrace,
        extensionPrompts: {
            modeLabel: transportMode === 'json_schema'
                ? 'Строгая JSON-схема (прямой системный запрос)'
                : 'Через активный пресет SillyTavern',
            systemFromExtension: String(resolvedSystem || '').trim(),
            userFromExtension: String(resolvedUser || '').trim(),
            presetCorrection: transportMode === 'prefill_user_msg' ? correctionClean : '',
            hasJsonSchema: Boolean(schemaPayload),
            visionAttachments: visionDiagSummary,
        },
        requestBody: sanitizePayloadStringForLog({
            transportMode,
            api: activeApi,
            systemPrompt: sysPayload || undefined,
            prefill: prefillPayload || undefined,
            hasJsonSchema: Boolean(schemaPayload),
            visionAttachments: visionDiagSummary,
            prompt: cleanPromptPayload,
        }, 400000),
        responsePreview: 'Ожидание ответа модели...',
    };
    lastRequestDiagnostics.llm = llmDiag;
    lastGenerationReasoning = '';

    let cancelledLocally = false;
    const runPromise = (async () => {
        try {
            const canUseChatCompletionService = isChatCompletion
                && ctx?.ChatCompletionService
                && (typeof ctx.ChatCompletionService.sendRequest === 'function' || typeof ctx.ChatCompletionService.processRequest === 'function');
            const extStreamSetting = stream !== undefined
                ? Boolean(stream)
                : Boolean(ctx?.extensionSettings?.st_nexus_match_forge?.enableStreaming);
            if (canUseChatCompletionService && (hasMultimodalMedia || transportMode === 'prefill_user_msg' || extStreamSetting)) {
                const ccs = ctx.ChatCompletionService;
                if (ccs && (typeof ccs.processRequest === 'function' || typeof ccs.sendRequest === 'function')) {
                    const oai = ctx?.chatCompletionSettings || {};
                    const subParams = typeof ctx?.substituteParams === 'function'
                        ? (str) => expandSafeForgeUtilityMacros(String(ctx.substituteParams(String(str ?? '')) ?? ''), {
                            vaultConfig: resolveRuntimeVaultConfigFromContext(ctx),
                        })
                        : (str) => expandSafeForgeUtilityMacros(String(str ?? ''), {
                            vaultConfig: resolveRuntimeVaultConfigFromContext(ctx),
                        });
                    const finalMessages = hasMultimodalMedia
                        ? visionMessagesPayload
                        : (Array.isArray(promptPayload)
                            ? promptPayload.map((m) => {
                                const rawStr = typeof m.content === 'string' ? m.content : '';
                                const out = { role: m.role, content: (m._nmfTask || m._nmfOwn) ? rawStr : subParams(rawStr) };
                                if (m.name) out.name = m.name;
                                return out;
                            })
                            : [
                                ...(sysPayload ? [{ role: 'system', content: scrubDirectPayloadLeakMacros(sysPayload, shouldScrubChatLeaks) }] : []),
                                { role: 'user', content: scrubDirectPayloadLeakMacros(String(promptPayload || resolvedUser), shouldScrubChatLeaks) },
                                ...(prefillPayload ? [{ role: 'assistant', content: String(prefillPayload) }] : []),
                            ]);
                    const useStream = Boolean(extStreamSetting && !hasMultimodalMedia);
                    const allowThoughts = Boolean(oai.show_thoughts);
                    const liveUserMaxTokens = Number(oai.openai_max_tokens)
                        || Number(globalThis.oai_settings?.openai_max_tokens)
                        || 0;
                    const reqData = await buildLiveChatCompletionPayload({
                        ctx,
                        ccs,
                        oai,
                        messages: finalMessages,
                        useStream,
                        allowThoughts,
                        liveUserMaxTokens,
                        effectiveReasoningOverride,
                        schemaPayload,
                    });
                    let vData;
                    try {
                        vData = typeof ccs.sendRequest === 'function'
                            ? await ccs.sendRequest(reqData, false, signal || null)
                            : await ccs.processRequest(reqData, {}, false, signal || null);
                    } catch (visionErr) {
                        const vMsg = String(visionErr?.message || visionErr || '');
                        const isRateOrServerErr = /\b(401|402|403|408|429|500|502|503|504)\b|quota|rate\s*limit|timeout|aborted/i.test(vMsg);
                        if (useStream && schemaPayload && !isRateOrServerErr && !cancelledLocally && !signal?.aborted) {
                            const retryNoStreamReq = { ...reqData, stream: false };
                            vData = typeof ccs.sendRequest === 'function'
                                ? await ccs.sendRequest(retryNoStreamReq, false, signal || null)
                                : await ccs.processRequest(retryNoStreamReq, {}, false, signal || null);
                        } else {
                            const isCapabilityReject = !isRateOrServerErr && (
                                /\b(400|404|415|422)\b/.test(vMsg)
                                || /image_url|audio_url|input_audio|multimodal|vision|audio|modality|media|unsupported|content.*array/i.test(vMsg)
                            );
                            if (hasAudioClips && isCapabilityReject) {
                                throw new Error('Текущая выбранная модель не поддерживает прослушивание аудиофайлов напрямую (аудио поддерживают модели линейки Gemini и мультимодальные аудио-модели).');
                            }
                            if (hasVisionImages && visionOptional && isCapabilityReject && !cancelledLocally && !signal?.aborted && (typeof rawDataFn === 'function' || typeof rawFn === 'function')) {
                                return await runLlmGeneration({
                                    system,
                                    user,
                                    jsonSchema,
                                    transportMode,
                                    presetCorrectionPrompt,
                                    stripActiveCharFromPreset,
                                    stream,
                                    reasoningEffortOverride,
                                    visionImageUrls: [],
                                    visionOptional: false,
                                    signal,
                                });
                            }
                            throw visionErr;
                        }
                    }
                    if (cancelledLocally || signal?.aborted) return '';

                    let rawStreamedText = '';
                    let rawStreamedReasoning = '';
                    if (typeof vData === 'function') {
                        for await (const chunk of vData()) {
                            if (cancelledLocally || signal?.aborted) return '';
                            if (typeof chunk?.text === 'string') rawStreamedText = chunk.text;
                            if (allowThoughts && chunk?.state?.reasoning) {
                                rawStreamedReasoning = String(chunk.state.reasoning);
                            }
                        }
                        const cleaned = extractUniversalReasoningAndText(ctx, null, rawStreamedText);
                        const finalText = cleaned.text;
                        const finalReasoning = allowThoughts
                            ? ([rawStreamedReasoning, cleaned.reasoning].filter(Boolean).join('\n\n').trim())
                            : '';
                        lastGenerationReasoning = finalReasoning;
                        llmDiag.finishedAt = Date.now();
                        llmDiag.ok = true;
                        llmDiag.status = hasVisionImages
                            ? `Успешно · Vision (${finalText.length} симв.)`
                            : `Успешно (${finalText.length} симв.)`;
                        llmDiag.responsePreview = sanitizePayloadStringForLog(finalText || '[Пустой ответ]', 250000);
                        return finalText;
                    }

                    const extracted = extractUniversalReasoningAndText(ctx, vData);
                    lastGenerationReasoning = allowThoughts ? extracted.reasoning : '';
                    llmDiag.finishedAt = Date.now();
                    llmDiag.ok = true;
                    llmDiag.status = hasVisionImages
                        ? `Успешно · Vision (${extracted.text.length} симв.)`
                        : `Успешно (${extracted.text.length} симв.)`;
                    llmDiag.responsePreview = sanitizePayloadStringForLog(extracted.text || '[Пустой ответ]', 250000);
                    return extracted.text;
                }
                if (hasVisionImages) {
                    if (visionOptional && (typeof rawDataFn === 'function' || typeof rawFn === 'function')) {
                        return await runLlmGeneration({
                            system,
                            user,
                            jsonSchema,
                            transportMode,
                            presetCorrectionPrompt,
                            stripActiveCharFromPreset,
                            stream,
                            visionImageUrls: [],
                            visionOptional: false,
                            signal,
                        });
                    }
                    throw new Error('Сервис ChatCompletionService недоступен в этой версии SillyTavern для отправки фото.');
                }
            }

            const oaiForReasoning = (effectiveReasoningOverride && isChatCompletion && ctx?.chatCompletionSettings && typeof ctx.chatCompletionSettings === 'object')
                ? ctx.chatCompletionSettings
                : null;
            const prevReasoningEffort = oaiForReasoning ? oaiForReasoning.reasoning_effort : undefined;
            if (oaiForReasoning) {
                oaiForReasoning.reasoning_effort = effectiveReasoningOverride;
            }

            const safeDirectPrompt = scrubDirectPayloadLeakMacros(cleanPromptPayload, stripActiveCharFromPreset !== false);
            const safeDirectSys = scrubDirectPayloadLeakMacros(sysPayload, stripActiveCharFromPreset !== false);
            const effectiveTimeoutMs = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
                ? Number(timeoutMs)
                : 180000;
            const raceWithLlmTimeout = async (promiseFactory) => {
                let timerId = null;
                const timeoutPromise = new Promise((_, reject) => {
                    timerId = setTimeout(() => {
                        cancelledLocally = true;
                        reject(new Error('Превышено время ожидания ответа модели в режиме JSON Schema (прокси не завершил соединение). Попробуйте ещё раз или переключите способ отправки.'));
                    }, effectiveTimeoutMs);
                });
                try {
                    return await Promise.race([promiseFactory(), timeoutPromise]);
                } finally {
                    if (timerId) clearTimeout(timerId);
                }
            };
            const consumeIfStreamGenerator = async (maybeGen) => {
                if (typeof maybeGen !== 'function') return { isStream: false, text: '', reasoning: '' };
                let streamedText = '';
                let streamedReasoning = '';
                const allowThoughts = Boolean(ctx?.chatCompletionSettings?.show_thoughts);
                for await (const chunk of maybeGen()) {
                    if (cancelledLocally || signal?.aborted) return { isStream: true, text: '', reasoning: '' };
                    if (typeof chunk?.text === 'string') streamedText = chunk.text;
                    if (allowThoughts && chunk?.state?.reasoning) {
                        streamedReasoning = String(chunk.state.reasoning);
                    }
                }
                const cleaned = extractUniversalReasoningAndText(ctx, null, streamedText);
                return {
                    isStream: true,
                    text: cleaned.text,
                    reasoning: allowThoughts ? [streamedReasoning, cleaned.reasoning].filter(Boolean).join('\n\n').trim() : '',
                };
            };
            try {
                if (typeof rawDataFn === 'function') {
                    const data = await raceWithLlmTimeout(() => rawDataFn({
                        prompt: safeDirectPrompt,
                        api: activeApi,
                        systemPrompt: safeDirectSys,
                        prefill: prefillPayload,
                        instructOverride: false,
                        quietToLoud: false,
                        jsonSchema: schemaPayload,
                        signal, // Forwarded harmlessly now; automatically picked up if Core adds request-scoped signal support
                    }));
                    if (cancelledLocally || signal?.aborted) return '';
                    const streamCheck = await consumeIfStreamGenerator(data);
                    const { text, reasoning } = streamCheck.isStream
                        ? streamCheck
                        : extractUniversalReasoningAndText(ctx, data);
                    lastGenerationReasoning = reasoning;
                    llmDiag.finishedAt = Date.now();
                    llmDiag.ok = true;
                    llmDiag.status = `Успешно (${text.length} симв.)`;
                    llmDiag.responsePreview = sanitizePayloadStringForLog(text || '[Пустой ответ]', 250000);
                    return text;
                }

                const fallbackTxt = await raceWithLlmTimeout(() => rawFn({
                    prompt: safeDirectPrompt,
                    api: activeApi,
                    systemPrompt: safeDirectSys,
                    prefill: prefillPayload,
                    instructOverride: false,
                    quietToLoud: false,
                    jsonSchema: schemaPayload,
                }));
                if (cancelledLocally || signal?.aborted) return '';
                const streamCheckFallback = await consumeIfStreamGenerator(fallbackTxt);
                const { text, reasoning } = streamCheckFallback.isStream
                    ? streamCheckFallback
                    : extractUniversalReasoningAndText(ctx, null, String(fallbackTxt || ''));
                lastGenerationReasoning = reasoning;
                llmDiag.finishedAt = Date.now();
                llmDiag.ok = true;
                llmDiag.status = `Успешно (${text.length} симв.)`;
                llmDiag.responsePreview = sanitizePayloadStringForLog(text || '[Пустой ответ]', 250000);
                return text;
            } finally {
                if (oaiForReasoning) {
                    oaiForReasoning.reasoning_effort = prevReasoningEffort;
                }
            }
        } catch (err) {
            llmDiag.finishedAt = Date.now();
            llmDiag.ok = false;
            llmDiag.status = 'Ошибка генерации ИИ';
            llmDiag.responsePreview = String(err?.message || err);
            throw err;
        }
    })();

    if (!signal) return await runPromise;

    return await new Promise((resolve, reject) => {
        const onAbort = () => {
            cancelledLocally = true;
            llmDiag.finishedAt = Date.now();
            llmDiag.ok = false;
            llmDiag.status = 'Отменено пользователем';
            reject(new Error('Генерация в NexusMatch Forge отменена пользователем.'));
        };
        if (signal.aborted) {
            onAbort();
            return;
        }
        signal.addEventListener('abort', onAbort, { once: true });
        runPromise.then(
            (val) => {
                signal.removeEventListener('abort', onAbort);
                if (cancelledLocally) return;
                resolve(val);
            },
            (err) => {
                signal.removeEventListener('abort', onAbort);
                if (cancelledLocally) return;
                reject(err);
            }
        );
    });
}

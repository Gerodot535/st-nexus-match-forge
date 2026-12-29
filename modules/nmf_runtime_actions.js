import {
    appendPhrasesToCommaField,
} from './nmf_tags_and_presets.js?v=2.0.0-beta.11-my8r7jkx';
import {
    tx,
} from './nmf_i18n.js?v=2.0.0-beta.11-my8r7jkx';
import {
    MAX_LIKED_CANDIDATES,
    MAX_PASSED_CANDIDATES,
    MAX_GACHA_COLLECTION,
    THEME_LOADING_QUIPS,
    createBlankCardSlot,
    buildFullCardRequest,
    parseFullCardResponse,
    resolveEffectiveCardIntake,
    resolveCardFormat,
    buildTinderPreviewRequest,
    parseTinderPreviewResponse,
    buildCleanBriefFromEntity,
    sanitizeSafeFandomVisualPrompt,
    resolveConceptSeedCandidate,
    buildConceptInspirationBlock,
    createDefaultConceptLabState,
    normalizeAttachedMusicVibe,
    maybeAutoAttachIntakeLorebookToCard,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.11-my8r7jkx';
import {
    createCardStateFromGeneratedDraft,
    computeCardDiff,
    getSupportedAspectRatiosForImageConfig,
    resolveEffectiveGenerationAspect,
    updateExistingCardInTavern,
    urlToDataUrl,
    detectImageExtensions,
    generateCharacterPortrait,
    runLlmGeneration,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.11-my8r7jkx';
import {
    resolveEntityAvatarUrl,
    loadMediaDataUrl,
    assignEntityMediaWithFallback,
    pruneOrphanedMedia,
} from './nmf_media_vault.js?v=2.0.0-beta.11-my8r7jkx';
import {
    state,
    getSettings,
    isForgeDialogVisible,
    saveSettings,
    saveSettingsImmediate,
    syncSessionActiveSlot,
    assignCardIntoSessionSlot,
    getActiveSession,
    getThemeColor,
    notifyToast,
    ensureIntakeNsfwAgeAllowed,
    ensureGachaNsfwAgeAllowed,
    refreshRosterData,
    ensureSessionIntakeLorebookLoaded,
    refreshBackupsList,
    probeImageDimensionsFromDataUrl,
    openMatchSignalReveal,
    recordSessionTagsIntoUserLibrary,
    resolveLiveSourceEntityForConcept,
    resolveHeroTruePortraitEntity,
    resolveEntityFromPoolRef,
    formatRemainingMs,
    syncGachaWallClockCooldown,
    renderWindow,
} from './nmf_core_state.js?v=2.0.0-beta.11-my8r7jkx';
import {
    syncUnifiedVisualizerDom,
} from './nmf_view_home_and_art.js?v=2.0.0-beta.11-my8r7jkx';

let nextBusyRunId = 1;

export async function buildPortraitRefOptions(sess, cfg, matchContextText = '', explicitFusionDataUrls = null, targetEntity = null) {
    if (Array.isArray(explicitFusionDataUrls) && explicitFusionDataUrls.length > 0) {
        return {
            refMode: 'explicit',
            pickedRefUid: '',
            pickedRefUids: [],
            customRefDataUrls: explicitFusionDataUrls,
            customRefDesc: '',
            refMatchContext: matchContextText,
            fusionBlendRefs: true,
        };
    }

    // Direct 1-tap override: "Фото = Реф" sends the currently attached card/candidate photo for redrawing/updating this card's main artwork!
    if (state.useAttachedPhotoAsRef && targetEntity) {
        const entityImg = await resolveEntityAvatarUrlAsync(targetEntity);
        if (entityImg) {
            return {
                refMode: 'custom_photo',
                pickedRefUid: '',
                pickedRefUids: [],
                customRefDataUrls: [{
                    dataUrl: entityImg,
                    label: targetEntity.name || tx('Прикреплённое фото карточки', 'Attached Card Photo'),
                    description: String(targetEntity.appearance || sess?.artRefCustom?.description || '').trim(),
                }],
                customRefDesc: String(targetEntity.appearance || sess?.artRefCustom?.description || '').trim(),
                refMatchContext: matchContextText,
                fusionBlendRefs: false,
                referenceRole: 'identity_redraw',
            };
        }
    }

    const mode = cfg.imageRefMode || 'off';
    const pickedUids = Array.isArray(cfg.imagePickedRefUids) && cfg.imagePickedRefUids.length > 0
        ? cfg.imagePickedRefUids
        : (cfg.imagePickedRefUid ? [cfg.imagePickedRefUid] : []);

    if (mode === 'custom_photo') {
        let customUrl = await resolveEntityAvatarUrlAsync(sess?.artRefCustom);
        let customLabel = tx('Своё реф-фото сессии', 'Session Custom Ref Photo');
        let customDesc = String(sess?.artRefCustom?.description || '').trim();

        // Fallback 2: If user uploaded custom_photo in another session and switched sessions while global custom_photo stayed ON
        if (!customUrl && Array.isArray(cfg.sessions)) {
            for (const otherSess of cfg.sessions) {
                if (!otherSess || otherSess.id === sess?.id) continue;
                const hit = await resolveEntityAvatarUrlAsync(otherSess.artRefCustom);
                if (hit) {
                    customUrl = hit;
                    customLabel = `${tx('Своё реф-фото', 'Custom Ref')} (${otherSess.title || ''})`;
                    if (!customDesc && otherSess.artRefCustom?.description) {
                        customDesc = String(otherSess.artRefCustom.description).trim();
                    }
                    break;
                }
            }
        }

        return {
            refMode: 'custom_photo',
            pickedRefUid: '',
            pickedRefUids: [],
            customRefDataUrls: customUrl ? [{ dataUrl: customUrl, label: customLabel, description: customDesc }] : [],
            customRefDesc: customDesc,
            refMatchContext: matchContextText,
            fusionBlendRefs: false,
            referenceRole: 'inspiration',
        };
    }

    return {
        refMode: mode,
        pickedRefUid: pickedUids[0] || '',
        pickedRefUids: pickedUids,
        customRefDataUrls: [],
        customRefDesc: '',
        refMatchContext: matchContextText,
        fusionBlendRefs: false,
        referenceRole: 'inspiration',
    };
}

let gachaCooldownTickId = null;

export function ensureLiveGachaCooldownTicker() {
    if (typeof document === 'undefined') return;
    if (gachaCooldownTickId) return;
    gachaCooldownTickId = setInterval(() => {
        if (typeof document === 'undefined') return;
        if (!isForgeDialogVisible()) return;
        const el = document.getElementById('nmf-gacha-cd-live');
        if (!el) {
            clearInterval(gachaCooldownTickId);
            gachaCooldownTickId = null;
            return;
        }
        const cfg = getSettings();
        const sess = getActiveSession();
        const { coolingDown, leftMs } = syncGachaWallClockCooldown(sess, cfg);
        if (!coolingDown) {
            clearInterval(gachaCooldownTickId);
            gachaCooldownTickId = null;
            renderWindow();
        } else {
            el.textContent = formatRemainingMs(leftMs);
        }
    }, 1000);
    if (typeof gachaCooldownTickId?.unref === 'function') gachaCooldownTickId.unref();
}


export async function upsertConceptVaultEntry(sess) {
    if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
    const cl = sess.conceptLab;
    if (!Array.isArray(cl.vault)) cl.vault = [];
    const seedHit = resolveConceptSeedCandidate(sess);
    const seedEntity = seedHit?.entity || null;
    const sourceRef = seedHit ? seedHit.ref : '__none__';

    let entry = null;
    if (sourceRef !== '__none__') {
        entry = cl.vault.find((v) => v.sourceRef === sourceRef) || null;
    } else if (cl.activeConceptId) {
        entry = cl.vault.find((v) => v.id === cl.activeConceptId) || null;
    }

    const derivedName = seedEntity?.name
        || (cl.themeBrief ? cl.themeBrief.split(/[.,;\n]/)[0].trim().slice(0, 48) : '')
        || (cl.subjectKind === 'world' ? 'Концепт мира' : 'Концепт героя');

    if (!entry) {
        entry = {
            id: 'concept_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
            sourceRef,
            sourceBadge: seedHit?.badge || '',
            name: derivedName,
            subjectKind: cl.subjectKind || 'character',
            conceptMode: cl.conceptMode || 'single',
            aspectRatio: cl.aspectRatio || '3:2',
            onArtLanguage: cl.onArtLanguage || 'English',
            themeBrief: cl.themeBrief || '',
            baseBrief: seedEntity ? buildCleanBriefFromEntity(seedEntity) : '',
            artNaturalRatio: 0,
            avatarId: '',
            avatarDataUrl: '',
            originalAvatarId: '',
            anchorPhoto: { avatarId: '', avatarDataUrl: '', originalAvatarId: '' },
            singleSheet: { avatarId: '', avatarDataUrl: '', originalAvatarId: '', visualPrompt: '', masterCaption: '' },
            seriesFrames: [],
            updatedAt: Date.now(),
        };
        cl.vault.unshift(entry);
    }

    cl.activeConceptId = entry.id;
    entry.sourceRef = sourceRef;
    entry.sourceBadge = seedHit?.badge || entry.sourceBadge || '';
    entry.name = seedEntity?.name || entry.name || derivedName;
    entry.subjectKind = cl.subjectKind || 'character';
    entry.conceptMode = cl.conceptMode || 'single';
    entry.aspectRatio = cl.aspectRatio || '3:2';
    entry.onArtLanguage = cl.onArtLanguage ?? 'English';
    entry.themeBrief = cl.themeBrief || '';
    if (seedEntity) {
        entry.baseBrief = buildCleanBriefFromEntity(seedEntity);
        entry.epithet = seedEntity.epithet || entry.epithet || '';
        entry.archetype = seedEntity.archetype || entry.archetype || '';
        entry.pitch = seedEntity.pitch || entry.pitch || '';
        entry.appearance = seedEntity.appearance || entry.appearance || '';
        entry.quote = seedEntity.quote || entry.quote || '';
        entry.imagePrompt = seedEntity.imagePrompt || entry.imagePrompt || '';
        entry.tags = Array.isArray(seedEntity.tags) ? [...seedEntity.tags] : (entry.tags || []);
        if (seedEntity.stars) entry.stars = seedEntity.stars;
    }
    entry.anchorPhoto = { ...(cl.anchorPhoto || { avatarId: '', avatarDataUrl: '', originalAvatarId: '' }) };
    entry.singleSheet = { ...(cl.singleSheet || { title: '', avatarId: '', avatarDataUrl: '', originalAvatarId: '', visualPrompt: '', masterCaption: '' }) };
    entry.seriesFrames = Array.isArray(cl.seriesFrames)
        ? cl.seriesFrames.map((f) => ({ ...f }))
        : [];
    // Strictly store ONLY the character's portrait/anchor photo as entry avatar — NEVER overwrite with a gym/object series frame!
    const portraitSource = (seedEntity && (seedEntity.avatarId || seedEntity.avatarDataUrl))
        ? seedEntity
        : ((entry.anchorPhoto.avatarId || entry.anchorPhoto.avatarDataUrl) ? entry.anchorPhoto : null);
    if (portraitSource) {
        entry.avatarId = portraitSource.avatarId || '';
        entry.avatarDataUrl = portraitSource.avatarDataUrl || '';
    } else {
        entry.avatarId = '';
        entry.avatarDataUrl = '';
    }
    entry.updatedAt = Date.now();
    return entry;
}

export function resetConceptLabDesk(sess) {
    if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
    const cl = sess.conceptLab;
    cl.activeConceptId = '';
    cl.linkedCandidateRef = '__none__';
    cl.anchorMode = 'upload';
    cl.anchorPrompt = '';
    cl.themeBrief = '';
    cl.questions = [];
    cl.anchorPhoto = { avatarId: '', avatarDataUrl: '', originalAvatarId: '' };
    cl.singleSheet = { title: '', avatarId: '', avatarDataUrl: '', originalAvatarId: '', visualPrompt: '', masterCaption: '' };
    cl.seriesFrames = [];
    state.editingConceptKey = '';
    state.conceptAppendOpen = false;
    state.conceptAppendBrief = '';
}

export function clearDanglingCandidateRefs(sess, deadRef = '') {
    if (!sess) return;
    if (deadRef) {
        if (sess.blitz?.selectedCandidateRef === deadRef) {
            sess.blitz.selectedCandidateRef = '__none__';
        }
        if (sess.conceptLab?.linkedCandidateRef === deadRef) {
            sess.conceptLab.linkedCandidateRef = '__none__';
        }
        if (sess.musicLab?.linkedCandidateRef === deadRef) {
            sess.musicLab.linkedCandidateRef = '__none__';
        }
        return;
    }
    const gachaIds = new Set((sess.gacha?.collection || []).map((x) => x?.id).filter(Boolean));
    for (const box of [sess.blitz, sess.conceptLab, sess.musicLab]) {
        if (!box) continue;
        const key = 'selectedCandidateRef' in box ? 'selectedCandidateRef' : 'linkedCandidateRef';
        const val = String(box[key] || '');
        if (val.startsWith('gacha:') && !gachaIds.has(val.slice('gacha:'.length))) {
            box[key] = '__none__';
        }
    }
}

export function loadConceptVaultItemIntoWorkspace(sess, entry) {
    if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
    const cl = sess.conceptLab;
    cl.activeConceptId = entry.id;
    cl.linkedCandidateRef = entry.sourceRef || '__none__';
    cl.subjectKind = entry.subjectKind || 'character';
    cl.conceptMode = entry.conceptMode || 'single';
    cl.aspectRatio = entry.aspectRatio || '3:2';
    cl.onArtLanguage = entry.onArtLanguage ?? 'English';
    cl.themeBrief = entry.themeBrief || '';
    cl.anchorPrompt = '';
    cl.questions = [];
    cl.anchorPhoto = { ...(entry.anchorPhoto || { avatarId: '', avatarDataUrl: '', originalAvatarId: '' }) };
    cl.singleSheet = { ...(entry.singleSheet || { title: '', avatarId: '', avatarDataUrl: '', originalAvatarId: '', visualPrompt: '', masterCaption: '' }) };
    cl.seriesFrames = Array.isArray(entry.seriesFrames) ? entry.seriesFrames.map((f) => ({ ...f })) : [];
    state.editingConceptKey = '';
    state.conceptAppendOpen = false;
    state.conceptAppendBrief = '';
}


export function maybeAutoTriggerCurrentCardArt() {
    // Immediate card art is now rendered upfront inside withBusy before reveal when cfg.autoArtWithCards is enabled.
    return;
}

function buildAscensionPortraitRefOptions(portraitUrl, refMatchContext) {
    const hasPortrait = Boolean(portraitUrl);
    return {
        refMode: hasPortrait ? 'explicit' : 'off',
        pickedRefUid: '',
        pickedRefUids: [],
        customRefDataUrls: hasPortrait ? [portraitUrl] : [],
        customRefDesc: '',
        refMatchContext,
        fusionBlendRefs: false,
        referenceRole: hasPortrait ? 'identity_redraw' : 'inspiration',
    };
}

export async function generateImmediateArtForEntity(cand, {
    sess,
    cfg,
    signal,
    isGacha = false,
    isAscension = false,
    explicitFusionRefUrls = null,
    explicitPortraitRefUrl = '',
    index = 0,
    total = 1,
} = {}) {
    if (!cand) return false;
    if (signal?.aborted) throw new Error('Cancelled');
    if (cfg.imageSource === 'off' || !detectImageExtensions().hasAny) return false;

    const prompt = sanitizeSafeFandomVisualPrompt(cand.imagePrompt, cand, Boolean(cfg.safeFandomArtPrompt));
    const worldAnchorForRef = isGacha
        ? (sess?.gacha?.wishPrefs?.fandomOrWorld || '')
        : (sess?.intake?.fandomName || '');

    const prefixLabel = total > 1
        ? tx(`Рендер иллюстрации ${index + 1}/${total}`, `Rendering illustration ${index + 1}/${total}`)
        : tx('Рендер иллюстрации карточки', 'Rendering card illustration');
    state.busyTaskLabel = `${prefixLabel}: «${cand.name || '...'}»`;
    syncUnifiedVisualizerDom();

    try {
        const refMatchContext = `${cand.name || ''} ${(cand.tags || []).join(' ')} ${worldAnchorForRef}`;
        const isAscensionArt = isAscension || cand.ascensionArtPending === true;
        const portraitRefUrl = isAscensionArt && sess?.gacha?.ascendKeepPortraitRef
            ? (explicitPortraitRefUrl || await resolveEntityAvatarUrlAsync(cand))
            : '';
        const refOpts = (isAscensionArt && portraitRefUrl)
            ? buildAscensionPortraitRefOptions(portraitRefUrl, refMatchContext)
            : await buildPortraitRefOptions(sess, cfg, refMatchContext, explicitFusionRefUrls, cand);
        if (signal?.aborted) throw new Error('Cancelled');
        const portAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
        const rawChosenAspect = cfg.imageAspectRatio || 'native';
        const effectiveAspect = resolveEffectiveGenerationAspect(rawChosenAspect, portAspectInfo.supportedIds);

        const dataUrl = await generateCharacterPortrait(prompt, {
            imageSource: cfg.imageSource,
            imageProfileId: cfg.imageProfileId,
            imageStyleId: cfg.imageStyleId,
            styleWrapMode: cfg.styleWrapMode || 'sillyimages_tag',
            imageNegativeId: cfg.imageNegativeId || '',
            imageCustomNegative: cfg.imageCustomNegative || '',
            stSdCustomStyle: cfg.stSdCustomStyle || '',
            stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
            aspectRatio: effectiveAspect,
            safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
            ...refOpts,
            signal,
            onStatus: (info) => {
                if (signal?.aborted) return;
                const prov = info?.providerLabel ? ` · ${info.providerLabel}` : '';
                const stg = info?.detail || info?.stage || '';
                state.busyTaskLabel = `${prefixLabel}${prov}`;
                if (stg) state.busyQuip = stg;
                syncUnifiedVisualizerDom();
            },
        });
        if (signal?.aborted) throw new Error('Cancelled');
        cand.originalAvatarId = '';
        cand.croppedAspect = '';
        const dims = await probeImageDimensionsFromDataUrl(dataUrl);
        if (dims.w && dims.h) cand.artNaturalRatio = dims.w / dims.h;
        state.unseenArtIds.delete(String(cand.id));
        await assignEntityMediaWithFallback(cand, dataUrl, cand.avatarId || '');
        delete cand.ascensionArtPending;
        state.artErrors.delete(cand.id);
        return true;
    } catch (err) {
        if (signal?.aborted || state.busyCancelRequested) {
            throw err;
        }
        const errMsg = err?.message || String(err);
        state.artErrors.set(cand.id, errMsg);
        return false;
    }
}

export function syncCandArtStatusDom() {
    syncUnifiedVisualizerDom();
}

export function syncEditorArtStatusDom() {
    syncUnifiedVisualizerDom();
}

let lastArtTapTimestamp = 0;
export function tryAcquireArtTapLock(nowTs = Date.now()) {
    if (nowTs - lastArtTapTimestamp < 600) return false;
    lastArtTapTimestamp = nowTs;
    return true;
}

export async function triggerCandidateArtInBackground(cand, isManual = false, explicitFusionRefUrls = null, { skipAscensionReference = false } = {}) {
    if (!cand || state.loadingArtIds.has(cand.id)) return;
    const nowTs = Date.now();
    if (isManual && !tryAcquireArtTapLock(nowTs)) return;

    // SYNCHRONOUS LOCK ON LINE 1 (before any await!) so touch bounce or auto-art can NEVER fire 2-3 parallel requests!
    const ctl = new AbortController();
    if (isManual) {
        state.artVisualizerMinimized = false;
    }
    const statusObj = {
        stage: 'Подготовка генерации',
        detail: 'Инициализация запроса...',
        attempt: 1,
        maxAttempts: 0,
        providerLabel: '',
        elapsedSec: 0,
        minimizedByDefault: !isManual,
        userExpanded: Boolean(isManual),
        timerId: null,
    };
    state.artErrors.delete(cand.id);
    state.unseenArtIds.delete(String(cand.id));
    state.artStatuses.set(cand.id, statusObj);
    state.loadingArtIds.add(cand.id);
    state.artAborts.set(cand.id, ctl);

    statusObj.timerId = setInterval(() => {
        statusObj.elapsedSec += 1;
        if (/^Генерация|^Повтор генерации/.test(statusObj.stage) && /^Отправка запроса/.test(statusObj.detail) && statusObj.elapsedSec >= 3) {
            statusObj.detail = statusObj.elapsedSec >= 10
                ? `Сервер рендерит кадр · запрос активен (${statusObj.elapsedSec}с)...`
                : `Запрос отправлен · ждём ответ сервера (${statusObj.elapsedSec}с)...`;
        }
        syncCandArtStatusDom(cand.id);
    }, 1000);
    renderWindow();

    const cfg = getSettings();
    const sess = getActiveSession();
    const prompt = sanitizeSafeFandomVisualPrompt(cand.imagePrompt, cand, Boolean(cfg.safeFandomArtPrompt));
    const isGachaCand = String(cand.id || '').startsWith('gacha_');
    const worldAnchorForRef = isGachaCand
        ? (sess?.gacha?.wishPrefs?.fandomOrWorld || '')
        : (sess?.intake?.fandomName || '');

    try {
        const refMatchContext = `${cand.name || ''} ${(cand.tags || []).join(' ')} ${worldAnchorForRef}`;
        const isAscensionArt = !skipAscensionReference && cand.ascensionArtPending === true;
        const portraitRefUrl = isAscensionArt && sess?.gacha?.ascendKeepPortraitRef
            ? await resolveEntityAvatarUrlAsync(cand)
            : '';
        const refOpts = (isAscensionArt && portraitRefUrl)
            ? buildAscensionPortraitRefOptions(portraitRefUrl, refMatchContext)
            : await buildPortraitRefOptions(sess, cfg, refMatchContext, explicitFusionRefUrls, cand);
        const portAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
        const rawChosenAspect = cfg.imageAspectRatio || 'native';
        const effectiveAspect = resolveEffectiveGenerationAspect(rawChosenAspect, portAspectInfo.supportedIds);
        const dataUrl = await generateCharacterPortrait(prompt, {
            imageSource: cfg.imageSource,
            imageProfileId: cfg.imageProfileId,
            imageStyleId: cfg.imageStyleId,
            styleWrapMode: cfg.styleWrapMode || 'sillyimages_tag',
            imageNegativeId: cfg.imageNegativeId || '',
            imageCustomNegative: cfg.imageCustomNegative || '',
            stSdCustomStyle: cfg.stSdCustomStyle || '',
            stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
            aspectRatio: effectiveAspect,
            safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
            ...refOpts,
            signal: ctl.signal,
            onStatus: (info) => {
                statusObj.stage = info.stage || statusObj.stage;
                statusObj.detail = info.detail || statusObj.detail;
                statusObj.attempt = info.attempt || statusObj.attempt;
                statusObj.maxAttempts = info.maxAttempts || statusObj.maxAttempts;
                if (info.providerLabel) statusObj.providerLabel = info.providerLabel;
                syncCandArtStatusDom(cand.id);
            },
        });
        if (ctl.signal.aborted) return;
        cand.originalAvatarId = '';
        cand.croppedAspect = '';
        const dims = await probeImageDimensionsFromDataUrl(dataUrl);
        if (dims.w && dims.h) cand.artNaturalRatio = dims.w / dims.h;
        state.unseenArtIds.add(String(cand.id));
        const mediaRes = await assignEntityMediaWithFallback(cand, dataUrl, cand.avatarId || '');
        delete cand.ascensionArtPending;
        state.artErrors.delete(cand.id);
        saveSettings();
        if (!mediaRes.durable) {
            notifyToast('IndexedDB недоступна: портрет сохранён во временном буфере настроек — рекомендуем экспортировать PNG.', true);
        }
    } catch (err) {
        const msg = ctl.signal.aborted ? 'Загрузка фото остановлена вами.' : (err?.message || String(err));
        state.artErrors.set(cand.id, msg);
        if (isManual && !ctl.signal.aborted) notifyToast(msg, true);
    } finally {
        if (statusObj.timerId) clearInterval(statusObj.timerId);
        state.artStatuses.delete(cand.id);
        state.loadingArtIds.delete(cand.id);
        state.artAborts.delete(cand.id);
        renderWindow();
    }
}

export function attachSwipeCardGestures(win) {
    const cardEl = win.querySelector('#nmf-active-swipe-card');
    if (!cardEl || (state.busy && !state.busyMinimized)) return;
    const sess = getActiveSession();
    if (sess.frozen) return;

    const likeStamp = cardEl.querySelector('#nmf-stamp-like');
    const nopeStamp = cardEl.querySelector('#nmf-stamp-nope');

    let startX = 0;
    let startY = 0;
    let dx = 0;
    let tracking = false;
    let lockedHorizontal = null;

    cardEl.addEventListener('pointerdown', (e) => {
        if (state.swipeAnimating) return;
        if (e.target.closest('button, input, textarea, select, summary, label')) return;
        startX = e.clientX;
        startY = e.clientY;
        dx = 0;
        tracking = true;
        lockedHorizontal = null;
    });

    cardEl.addEventListener('pointermove', (e) => {
        if (!tracking) return;
        const curDx = e.clientX - startX;
        const curDy = e.clientY - startY;

        if (lockedHorizontal === null && (Math.abs(curDx) > 8 || Math.abs(curDy) > 8)) {
            lockedHorizontal = Math.abs(curDx) > Math.abs(curDy) * 1.15;
            if (lockedHorizontal) {
                cardEl.classList.add('nmf-dragging');
                try { cardEl.setPointerCapture(e.pointerId); } catch {}
            } else {
                tracking = false;
                return;
            }
        }
        if (!lockedHorizontal) return;

        dx = curDx;
        const rot = Math.max(-14, Math.min(14, dx * 0.06));
        cardEl.style.transform = `translateX(${dx}px) rotate(${rot}deg)`;

        const ratio = Math.min(1, Math.abs(dx) / 90);
        if (likeStamp) likeStamp.style.opacity = dx > 15 ? String(ratio) : '0';
        if (nopeStamp) nopeStamp.style.opacity = dx < -15 ? String(ratio) : '0';
    });

    const finishGesture = () => {
        if (!tracking) return;
        tracking = false;
        cardEl.classList.remove('nmf-dragging');

        if (lockedHorizontal && dx > 80) {
            triggerAnimatedSwipeDecision('like');
        } else if (lockedHorizontal && dx < -80) {
            triggerAnimatedSwipeDecision('dislike');
        } else {
            cardEl.style.transform = '';
            if (likeStamp) likeStamp.style.opacity = '0';
            if (nopeStamp) nopeStamp.style.opacity = '0';
        }
    };

    cardEl.addEventListener('pointerup', finishGesture);
    cardEl.addEventListener('pointercancel', finishGesture);
    cardEl.addEventListener('lostpointercapture', finishGesture);
}

export function triggerAnimatedSwipeDecision(kind) {
    if (state.swipeAnimating) return;
    const win = typeof document !== 'undefined' ? document.getElementById('nmf-window') : null;
    const cardEl = win?.querySelector?.('#nmf-active-swipe-card');
    if (!cardEl) {
        handleSwipeDecision(kind);
        return;
    }
    state.swipeAnimating = true;
    const likeStamp = cardEl.querySelector('#nmf-stamp-like');
    const nopeStamp = cardEl.querySelector('#nmf-stamp-nope');
    const backCard = win.querySelector('#nmf-deck-backcard');
    cardEl.classList.remove('nmf-dragging', 'nmf-swipe-enter');
    cardEl.style.transform = '';
    if (kind === 'like') {
        if (likeStamp) likeStamp.style.opacity = '1';
        if (nopeStamp) nopeStamp.style.opacity = '0';
        cardEl.classList.add('nmf-swipe-fly-right');
    } else {
        if (nopeStamp) nopeStamp.style.opacity = '1';
        if (likeStamp) likeStamp.style.opacity = '0';
        cardEl.classList.add('nmf-swipe-fly-left');
    }
    if (backCard) backCard.classList.add('nmf-backcard-rise');

    setTimeout(() => {
        state.swipeAnimating = false;
        state.justSwipedCardEnter = true;
        try {
            handleSwipeDecision(kind);
        } finally {
            state.swipeAnimating = false;
            state.justSwipedCardEnter = false;
        }
    }, 215);
}

export async function triggerTinderBatchGeneration(sess, cfg) {
    if (!sess || sess.frozen || state.busy) return;
    if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: true })) return;
    recordSessionTagsIntoUserLibrary(sess, cfg);
    state.swipeStartModalOpen = false;
    state.swipeRejectModalOpen = false;
    state.swipeSearchActive = true;
    state.swipeBatchRejected = [];
    state.swipeBatchLikedCount = 0;
    if (state.manualBanDraft.trim()) {
        for (const item of state.manualBanDraft.split(',').map((s) => s.trim()).filter(Boolean)) {
            if (!sess.tinder.dislikedNotes.includes(item)) sess.tinder.dislikedNotes.push(item);
        }
        state.manualBanDraft = '';
    }
    let addedCount = 0;
    await withBusy('Подбираем анкеты для вашей ленты', async (signal) => {
        const rawBatch = Number(sess.tinder.batchSize) || 1;
        const count = [1, 3, 5].includes(rawBatch) ? rawBatch : 1;
        const req = buildTinderPreviewRequest(sess, count, cfg.transportMode, {
            safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
        });
        const raw = await runLlmGeneration({
            ...req,
            transportMode: cfg.transportMode,
            presetCorrectionPrompt: cfg.presetCorrectionPrompt,
            stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
            signal,
        });
        const cands = parseTinderPreviewResponse(raw, sess.intake.playerNameMode || 'macro');
        if (!cands.length) throw new Error('Модель вернула пустую ленту. Попробуйте ещё раз.');
        // Checkpoint #0 IMMEDIATELY after text generation so mobile tab reload NEVER discards already-generated batch cards!
        sess.tinder.queue.push(...cands);
        addedCount = cands.length;
        saveSettingsImmediate();

        if (cfg.autoArtWithCards && cfg.imageSource !== 'off' && detectImageExtensions().hasAny) {
            for (let i = 0; i < cands.length; i += 1) {
                if (signal.aborted) break;
                try {
                    await generateImmediateArtForEntity(cands[i], {
                        sess,
                        cfg,
                        signal,
                        isGacha: false,
                        index: i,
                        total: cands.length,
                    });
                    // Flush each completed card artwork immediately to disk!
                    saveSettingsImmediate();
                } catch (artStepErr) {
                    if (signal.aborted) break;
                    console.warn('[NexusMatch Forge] Swipe auto-art skipped due to error:', artStepErr);
                    notifyToast(tx(
                        `Анкеты получены, но иллюстрацию не удалось отрисовать: ${artStepErr?.message || artStepErr}`,
                        `Profiles received, but artwork failed: ${artStepErr?.message || artStepErr}`,
                    ), true);
                    break;
                }
            }
        }
        saveSettingsImmediate();
        if (!isForgeDialogVisible() || state.busyMinimized || state.activeTab !== 'swipe' || state.discoverSubMode === 'gacha') {
            state.pendingMatchReveal = { sessionId: sess.id, count: addedCount };
        } else {
            openMatchSignalReveal(addedCount);
        }
    }, { taskType: 'llm', cancellable: true });
}

export function handleSwipeDecision(kind) {
    const cfg = getSettings();
    const sess = getActiveSession();
    const cur = sess.tinder.queue.shift();
    if (!sess.tinder.queue.length) {
        state.pendingMatchReveal = false;
        state.matchRevealState = null;
    }
    if (!cur) {
        renderWindow();
        return;
    }

    if (kind === 'dislike' && state.artAborts.has(cur.id)) {
        state.artAborts.get(cur.id)?.abort();
    }

    let evicted = false;
    cur.swipedAt = Date.now();
    if (kind === 'like') {
        sess.tinder.liked.unshift(cur);
        if (sess.tinder.liked.length > MAX_LIKED_CANDIDATES) {
            sess.tinder.liked.length = MAX_LIKED_CANDIDATES;
            evicted = true;
        }
        sess.tinder.lastDislikedCandidate = null;
        state.swipeBatchLikedCount = (Number(state.swipeBatchLikedCount) || 0) + 1;
        state.rejectBanDraft = '';
        notifyToast(`«${cur.name}» добавлен в Мэтчи!`);
    } else {
        if (!Array.isArray(sess.tinder.passed)) sess.tinder.passed = [];
        sess.tinder.passed.unshift(cur);
        if (sess.tinder.passed.length > MAX_PASSED_CANDIDATES) {
            sess.tinder.passed.length = MAX_PASSED_CANDIDATES;
            evicted = true;
        }
        sess.tinder.lastDislikedCandidate = cur;
        if (!Array.isArray(state.swipeBatchRejected)) state.swipeBatchRejected = [];
        state.swipeBatchRejected.push(cur);
        state.rejectBanDraft = '';
    }

    const queueEmpty = sess.tinder.queue.length === 0;
    const hasBatchRej = Array.isArray(state.swipeBatchRejected) && state.swipeBatchRejected.length > 0;
    const wantRejectPrompt = queueEmpty && hasBatchRej && (sess.tinder.askReasonOnPass !== false);
    const isInfinite = sess.tinder.infiniteMode !== false;

    if (wantRejectPrompt) {
        state.swipeRejectModalOpen = true;
        state.pendingAutoRefillAfterReject = Boolean(isInfinite && state.swipeSearchActive);
    } else {
        state.swipeRejectModalOpen = false;
        state.pendingAutoRefillAfterReject = false;
    }

    saveSettings();
    if (evicted) {
        pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []).catch(() => {});
    }
    state.resetScrollAndSpoilersOnce = true;
    renderWindow();

    if (queueEmpty && !wantRejectPrompt && isInfinite && state.swipeSearchActive && !state.busy && !sess.frozen) {
        setTimeout(() => {
            const liveSess = getActiveSession();
            if (liveSess && state.swipeSearchActive && !state.busy && !liveSess.frozen && liveSess.tinder.queue.length === 0) {
                triggerTinderBatchGeneration(liveSess, getSettings()).catch(() => {});
            }
        }, 40);
    }
}

export function finalizeSwipeRejectModal({ forceGenerate = false, skipDraft = false } = {}) {
    const cfg = getSettings();
    const sess = getActiveSession();
    const domInputVal = typeof document !== 'undefined'
        ? (document.querySelector('#nmf-window [data-reject-ban-draft]')?.value || '')
        : '';
    const pendingWord = skipDraft ? '' : String(domInputVal || state.rejectBanDraft || '').trim();
    if (pendingWord && sess && !sess.frozen && sess.intake) {
        let merged = String(sess.intake.hardBans || '');
        for (const oldB of [...(sess.tinder?.dislikedTags || []), ...(sess.tinder?.dislikedNotes || [])]) {
            merged = appendPhrasesToCommaField(merged, oldB, ', ');
        }
        if (sess.tinder) {
            sess.tinder.dislikedTags = [];
            sess.tinder.dislikedNotes = [];
        }
        sess.intake.hardBans = appendPhrasesToCommaField(merged, pendingWord, ', ');
    }
    state.swipeRejectModalOpen = false;
    state.rejectBanDraft = '';
    state.swipeBatchRejected = [];
    state.swipeBatchLikedCount = 0;
    if (sess?.tinder) {
        sess.tinder.lastDislikedCandidate = null;
    }
    const shouldGen = Boolean(state.pendingAutoRefillAfterReject || forceGenerate);
    state.pendingAutoRefillAfterReject = false;
    saveSettings();
    renderWindow();
    if (shouldGen && sess && !state.busy && !sess.frozen) {
        triggerTinderBatchGeneration(sess, cfg).catch(() => {});
    }
}

export function commitSealedGachaBatchToCollection(sess = getActiveSession(), cfg = getSettings()) {
    if (!sess?.gacha) return false;
    const batch = Array.isArray(sess.gacha.lastRevealBatch) ? sess.gacha.lastRevealBatch : [];
    if (!sess.gacha.sealedRevealPending || !batch.length) {
        sess.gacha.sealedRevealPending = false;
        return false;
    }
    sess.gacha.sealedRevealPending = false;
    if (!Array.isArray(sess.gacha.collection)) sess.gacha.collection = [];
    const existingIds = new Set(sess.gacha.collection.map((x) => x?.id).filter(Boolean));
    const freshToInsert = [];
    for (const d of batch) {
        if (!d) continue;
        const shortN = String(d.name || '').split(',')[0].trim();
        if (shortN) {
            sess.gacha.recentNamesPool = (sess.gacha.recentNamesPool || []).filter((x) => x !== shortN);
            sess.gacha.recentNamesPool.push(shortN);
            if (sess.gacha.recentNamesPool.length > 20) {
                sess.gacha.recentNamesPool = sess.gacha.recentNamesPool.slice(-20);
            }
        }
        if (!existingIds.has(d.id)) {
            existingIds.add(d.id);
            freshToInsert.push(d);
        }
    }
    if (freshToInsert.length > 0) {
        sess.gacha.collection.unshift(...freshToInsert);
        if (sess.gacha.collection.length > MAX_GACHA_COLLECTION) {
            sess.gacha.collection.length = MAX_GACHA_COLLECTION;
            pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []).catch(() => {});
        }
    }
    saveSettings();
    return true;
}

export function openWishRevealAnimation(maxStars = 4, isFusion = false) {
    if (state.wishRevealState?.timerId) {
        clearTimeout(state.wishRevealState.timerId);
    }
    state.wishRevealState = {
        phase: 'sealed',
        maxStars: Math.max(1, Math.min(5, Math.round(Number(maxStars) || 3))),
        isFusion: Boolean(isFusion),
        banPromptShown: false,
        timerId: null,
    };
}

export function startWishCometAndFlip(maxStars = 4, isFusion = false) {
    commitSealedGachaBatchToCollection(getActiveSession(), getSettings());
    if (state.wishRevealState?.timerId) {
        clearTimeout(state.wishRevealState.timerId);
    }
    const rev = {
        phase: 'comet',
        maxStars: Math.max(1, Math.min(5, Math.round(Number(maxStars) || 3))),
        isFusion: Boolean(isFusion),
        banPromptShown: false,
        timerId: null,
    };
    rev.timerId = setTimeout(() => {
        if (state.wishRevealState === rev) {
            rev.phase = 'cards';
            rev.timerId = null;
            renderWindow();
        }
    }, 1150);
    if (typeof rev.timerId?.unref === 'function') rev.timerId.unref();
    state.wishRevealState = rev;
}

export function resolveCardExportAspectRatio(card, cfg) {
    if (card?.croppedAspect) return 'native';
    const nat = Number(card?.artNaturalRatio) || 0;
    if (nat > 0 && Math.abs(nat - 1) > 0.04 && (!cfg?.imageAspectRatio || cfg.imageAspectRatio === '1:1')) {
        return 'native';
    }
    return cfg?.imageAspectRatio || '1:1';
}

export function saveEditedCandidateFields(sess) {
    const ref = state.editingCandRef;
    if (!ref) return null;
    const cand = resolveEntityFromPoolRef(sess, ref.pool, ref.idx);
    if (!cand) return null;

    cand.name = document.getElementById('nmf-ce-name')?.value?.trim() || cand.name;
    cand.archetype = document.getElementById('nmf-ce-arch')?.value?.trim() || '';
    cand.pitch = document.getElementById('nmf-ce-pitch')?.value?.trim() || '';
    cand.appearance = document.getElementById('nmf-ce-looks')?.value?.trim() || '';
    cand.quote = document.getElementById('nmf-ce-quote')?.value?.trim() || '';
    cand.tags = String(document.getElementById('nmf-ce-tags')?.value || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    cand.imagePrompt = document.getElementById('nmf-ce-img')?.value?.trim() || '';
    saveSettings();
    return cand;
}

// Local-only cancellation handler — never invokes global chat generation stop (fixes NMF-005 & NMF-006)
export function requestCancelBusyTask() {
    if (!state.busy) return false;
    if (!state.busyCancellable) {
        notifyToast('Операция записи файла уже идёт и не может быть прервана для сохранности карточки.');
        return false;
    }
    const wasGachaSummon = Boolean(state.busyIsGachaSummon);
    const ctl = state.busyAbort;
    if (state.busyTimerId) clearInterval(state.busyTimerId);
    state.busyTimerId = null;
    state.busyAbort = null;
    state.busy = false;
    state.busyMinimized = false;
    state.busyCancelRequested = true;
    state.busyCancellable = true;
    state.busyIsGachaSummon = false;
    state.altarFusionBusy = false;
    state.altarDonorSnapshot = [];
    state.activeRunId = 0;
    try { ctl?.abort(new Error('Cancelled locally by NMF user')); } catch {}
    renderWindow();
    notifyToast(wasGachaSummon
        ? tx('Задача отменена (молитвы не списаны, активный чат Таверны не затронут).', 'Task cancelled (prayers were not spent, active Tavern chat unaffected).')
        : tx('Задача отменена', 'Task cancelled'));
    return true;
}

// Concurrency-safe task runner with unique runId & task-scoped cancellation (fixes NMF-005 & NMF-006)
export async function withBusy(taskLabel, fn, { taskType = 'llm', cancellable = true, isGachaSummon = false } = {}) {
    if (state.busy) return false;

    const runId = nextBusyRunId++;
    const cfg = getSettings();
    const quipPool = THEME_LOADING_QUIPS[cfg.theme] || THEME_LOADING_QUIPS.krakoa;
    let quipIdx = Math.floor(Math.random() * quipPool.length);

    const abortCtl = new AbortController();
    state.activeRunId = runId;
    state.busy = true;
    state.busyMinimized = false;
    state.busyTaskType = taskType;
    state.busyCancellable = Boolean(cancellable);
    state.busyIsGachaSummon = Boolean(isGachaSummon);
    state.busyCancelRequested = false;
    state.busyAbort = abortCtl;
    state.busyTaskLabel = taskLabel;
    state.busyQuip = quipPool[quipIdx];
    state.busyElapsedSec = 0;
    renderWindow();

    const timerId = setInterval(() => {
        if (state.activeRunId !== runId) return;
        state.busyElapsedSec += 1;
        if (state.busyElapsedSec % 3 === 0) {
            quipIdx = (quipIdx + 1) % quipPool.length;
            state.busyQuip = quipPool[quipIdx];
        }
        syncUnifiedVisualizerDom();
    }, 1000);
    state.busyTimerId = timerId;

    try {
        if (taskType === 'llm') {
            const curSess = getActiveSession();
            if (curSess?.intake?.lorebookEnabled && String(curSess?.intake?.lorebookName || '').trim()) {
                await ensureSessionIntakeLorebookLoaded(curSess, { signal: abortCtl.signal });
            }
        }
        await fn(abortCtl.signal, runId);
        if (state.activeRunId === runId && state.busyMinimized && !abortCtl.signal.aborted) {
            notifyToast(`Готово в фоне: ${taskLabel}!`);
        }
        return true;
    } catch (err) {
        if (abortCtl.signal.aborted || state.busyCancelRequested) {
            if (!state.busyCancelRequested) {
                notifyToast(tx('Задача отменена', 'Task cancelled'));
            }
        } else {
            console.error('[NexusMatch Forge]', err);
            notifyToast(err?.message || String(err), true);
        }
        return false;
    } finally {
        clearInterval(timerId);
        if (state.activeRunId === runId) {
            state.busyTimerId = null;
            state.busyAbort = null;
            state.busy = false;
            state.busyMinimized = false;
            state.busyCancelRequested = false;
            state.busyCancellable = true;
            state.busyIsGachaSummon = false;
            state.activeRunId = 0;
            renderWindow();
        }
    }
}

export async function resolveEntityAvatarUrlAsync(entity) {
    if (!entity || typeof entity !== 'object') return '';
    const syncHit = resolveEntityAvatarUrl(entity);
    if (syncHit) return syncHit;
    if (entity.avatarId) {
        const idbHit = await loadMediaDataUrl(entity.avatarId);
        if (idbHit) return idbHit;
    }
    if (entity.sourceAvatarId) {
        try {
            return await urlToDataUrl(`/characters/${encodeURIComponent(entity.sourceAvatarId)}`);
        } catch {
            return '';
        }
    }
    return '';
}

export function openPostSaveAskPrompt(savedCardName, destination) {
    state.postSavePromptInfo = {
        cardName: String(savedCardName || tx('Карточка', 'Card')).trim() || tx('Карточка', 'Card'),
        destination,
    };
}

export async function clearActiveProfileSlotNow(sess, cfg) {
    if (!sess) return;
    syncSessionActiveSlot(sess);
    const activeSlot = sess.activeCardSlot || 'manual';
    state.cardUndoSnapshots.delete(`${sess.id}:${activeSlot}`);
    state.unseenArtIds.delete(`${sess.id}:${activeSlot}`);
    state.lastOverwriteAlert = null;
    state.fullscreenFieldEditor = null;
    assignCardIntoSessionSlot(sess, activeSlot, createBlankCardSlot());
    await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
    saveSettings();
}

export async function executeOverwriteFlow(sess, cfg, allowExternalOverride = false) {
    const targetAvatar = sess.card.sourceAvatarId;
    if (!targetAvatar || !sess.card.sourceLoadedFromTavern) return;

    await withBusy('Безопасно обновляем карточку в SillyTavern', async () => {
        try {
            const savedName = sess.card.name || targetAvatar;
            const avatarDataUrl = await resolveEntityAvatarUrlAsync(sess.card);
            const result = await updateExistingCardInTavern(sess.card, {
                avatarFileName: targetAvatar,
                avatarDataUrl,
                accentHex: getThemeColor(),
                aspectRatio: resolveCardExportAspectRatio(sess.card, cfg),
                cropFocus: cfg.imageCropFocus || 'top',
                allowExternalChangeOverride: allowExternalOverride,
            });
            state.overwriteConfirmInfo = null;
            state.lastOverwriteAlert = null;
            saveSettings();
            await Promise.all([refreshRosterData(), refreshBackupsList()]);
            if (result.noop) {
                notifyToast('Нет изменённых полей для записи.');
            } else {
                openPostSaveAskPrompt(savedName, 'tavern_overwrite');
            }
        } catch (err) {
            if (err?.code === 'EXTERNAL_CARD_MODIFIED' && !allowExternalOverride) {
                const diff = computeCardDiff(sess.card);
                state.overwriteConfirmInfo = {
                    targetAvatar,
                    diff,
                    externalWarning: true,
                };
                return;
            }
            state.overwriteConfirmInfo = null;
            await refreshBackupsList().catch(() => {});
            state.lastOverwriteAlert = {
                code: String(err?.code || 'SAVE_ERROR'),
                message: String(err?.message || err),
                backupId: String(err?.backupId || ''),
                observedSnapshotHash: String(err?.observedSnapshotHash || sess.card.sourceSnapshotHash || ''),
                restoreConflictWarning: false,
                targetAvatar,
            };
            throw err;
        }
    }, { taskType: 'save', cancellable: false });
}


let _pendingPreBuildAction = null;

export function openPreBuildCardModal(sess, { subjectTitle = '', modeContext = 'architect', useIntake = true, isolatedOriginType = '' } = {}, onExecute) {
    const cfg = getSettings();
    const effIntake = resolveEffectiveCardIntake(sess, { modeContext, useIntake, isolatedOriginType });
    const effFmt = resolveCardFormat(effIntake.cardFormat, cfg.customCardFormats, effIntake);
    _pendingPreBuildAction = typeof onExecute === 'function' ? onExecute : null;
    state.preBuildModal = {
        subjectTitle: String(subjectTitle || '').trim(),
        selectedFormatId: effFmt?.id || sess?.intake?.cardFormat || 'dossier_19',
        wishes: '',
    };
    renderWindow();
}

export function cancelPreBuildCardModal() {
    _pendingPreBuildAction = null;
    state.preBuildModal = null;
    renderWindow();
}

export async function executePreBuildCardModal({ skipWishes = false, domWishes = null, domCustomWords = null } = {}) {
    const modal = state.preBuildModal;
    const runner = _pendingPreBuildAction;
    if (!modal || !runner) {
        cancelPreBuildCardModal();
        return;
    }
    const chosenFormatId = String(modal.selectedFormatId || '').trim();
    const rawWishes = domWishes !== null ? String(domWishes) : String(modal.wishes || '');
    const extraWishes = skipWishes ? '' : rawWishes.trim();
    _pendingPreBuildAction = null;
    state.preBuildModal = null;
    const sess = getActiveSession();
    if (sess?.intake) {
        if (chosenFormatId) sess.intake.cardFormat = chosenFormatId;
        if (domCustomWords !== null && sess.intake.wordBudgetId === 'custom') {
            sess.intake.customWords = Math.max(100, Math.min(4000, Number(domCustomWords) || 800));
        }
        saveSettings();
    }
    renderWindow();
    await runner({ chosenFormatId, extraWishes });
}

export async function expandCandidateIntoFullCard(sess, cand, transportMode, slotTarget = '') {
    const candId = String(cand?.id || '');
    const srcRef = String(cand?.sourceRef || '');
    const isVaultOrigin = slotTarget === 'vault' || Boolean(cand?.vaultId);
    const isGachaOrigin = !isVaultOrigin && (
        slotTarget === 'gacha'
        || candId.startsWith('gacha_')
        || candId.startsWith('fuse_')
        || Array.isArray(cand?.fusedFromNames)
        || cand?.stars !== undefined
        || srcRef.startsWith('gacha:')
    );
    const isPhotoOrigin = !isVaultOrigin && !isGachaOrigin && (slotTarget === 'photo' || srcRef.startsWith('photo:'));
    const isConceptOrigin = !isVaultOrigin && !isGachaOrigin && !isPhotoOrigin && (
        slotTarget === 'concept'
        || Boolean(cand?.singleSheet || Array.isArray(cand?.seriesFrames))
    );

    const resolvedSlot = isVaultOrigin
        ? 'manual'
        : (isGachaOrigin ? 'gacha' : (isPhotoOrigin ? 'photo' : (isConceptOrigin ? 'concept' : (slotTarget || 'swipe'))));

    let effectiveModeCtx = 'swipe';
    let effectiveUseIntake = true;
    if (isVaultOrigin) {
        effectiveModeCtx = 'architect';
        effectiveUseIntake = false;
    } else if (isGachaOrigin) {
        effectiveModeCtx = 'gacha';
        effectiveUseIntake = true;
    } else if (isPhotoOrigin) {
        effectiveModeCtx = 'architect';
        effectiveUseIntake = Boolean(sess.photoLab?.useIntake);
    } else if (isConceptOrigin) {
        const linkedToSwipe = /^(?:tinder|liked|queue):/.test(srcRef);
        const linkedToGacha = srcRef.startsWith('gacha:');
        effectiveModeCtx = linkedToGacha ? 'gacha' : (linkedToSwipe ? 'swipe' : 'architect');
        effectiveUseIntake = linkedToGacha || linkedToSwipe;
    }

    if (effectiveModeCtx === 'gacha') {
        if (!ensureGachaNsfwAgeAllowed(sess)) return;
    } else if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: effectiveUseIntake })) {
        return;
    }

    const isolatedOrig = (isConceptOrigin && cand?.subjectKind === 'world') ? 'world_sandbox' : '';

    openPreBuildCardModal(sess, {
        subjectTitle: cand?.name || '',
        modeContext: effectiveModeCtx,
        useIntake: effectiveUseIntake,
        isolatedOriginType: isolatedOrig,
    }, async ({ chosenFormatId, extraWishes }) => {
        const candConceptLookupRef = !isConceptOrigin && candId
            ? (isGachaOrigin ? `gacha:${candId}` : (isPhotoOrigin ? `photo:${candId}` : `liked:${candId}`))
            : '';
        const candConceptInsp = candConceptLookupRef ? buildConceptInspirationBlock(sess, candConceptLookupRef) : '';
        const brief = [
            `Expand this approved Character Concept into a complete SillyTavern V2 Card:`,
            buildCleanBriefFromEntity(cand),
            candConceptInsp ? `\n${candConceptInsp}` : '',
        ].filter(Boolean).join('\n');

        await withBusy(`Собираем полную карточку «${cand.name}»`, async (signal) => {
            const liveCfg = getSettings();
            const liveSrcHero = (cand && (cand.singleSheet || Array.isArray(cand.seriesFrames)))
                ? resolveLiveSourceEntityForConcept(sess, cand)
                : cand;
            const inheritedImgPrompt = String(liveSrcHero?.imagePrompt || cand?.imagePrompt || '').trim();
            const portraitEnt = resolveHeroTruePortraitEntity(sess, cand);
            const candMediaUrl = portraitEnt ? resolveEntityAvatarUrl(portraitEnt) : '';
            const validPhotoVisionUrl = (isPhotoOrigin && candMediaUrl && !/^data:image\/svg/i.test(candMediaUrl))
                ? candMediaUrl
                : '';

            const allowPinnedForExpand = Boolean(isConceptOrigin || isPhotoOrigin);
            const req = buildFullCardRequest(sess, brief, transportMode, {
                modeContext: effectiveModeCtx,
                useIntake: effectiveUseIntake,
                safeFandomArtPrompt: Boolean(liveCfg.safeFandomArtPrompt),
                customFormats: liveCfg.customCardFormats,
                skipImagePrompt: true,
                isolatedOriginType: isolatedOrig,
                preBuildWishes: extraWishes,
                explicitCardFormat: chosenFormatId,
                allowSessionPinnedMusic: allowPinnedForExpand,
            });
            const raw = await runLlmGeneration({
                ...req,
                transportMode,
                presetCorrectionPrompt: liveCfg.presetCorrectionPrompt,
                stripActiveCharFromPreset: liveCfg.stripActiveCharFromPreset !== false,
                visionImageUrls: validPhotoVisionUrl ? [validPhotoVisionUrl] : [],
                visionOptional: Boolean(validPhotoVisionUrl),
                signal,
            });
            const parsed = parseFullCardResponse(
                raw,
                transportMode,
                sess.intake.playerNameMode || 'macro',
                { fallbackName: cand.name, maxAltGreetings: sess.intake.altGreetingsCount },
            );
            const built = createCardStateFromGeneratedDraft(parsed, {
                avatarId: '',
                fallbackName: cand.name,
                fallbackImagePrompt: inheritedImgPrompt,
            });
            if (candId) built.sourceEntityId = candId;
            const effectiveBuiltMusic = normalizeAttachedMusicVibe(cand?.musicVibe)
                || (allowPinnedForExpand ? normalizeAttachedMusicVibe(sess?.pinnedMusicVibe) : null);
            if (effectiveBuiltMusic) built.musicVibe = effectiveBuiltMusic;
            if (candMediaUrl) {
                await assignEntityMediaWithFallback(built, candMediaUrl, '');
                built.avatarDirty = true;
                if (portraitEnt?.croppedAspect) built.croppedAspect = portraitEnt.croppedAspect;
                if (portraitEnt?.artNaturalRatio) built.artNaturalRatio = portraitEnt.artNaturalRatio;
            }
            maybeAutoAttachIntakeLorebookToCard(built, sess, {
                modeContext: effectiveModeCtx,
                useIntake: effectiveUseIntake,
                isolatedOriginType: isolatedOrig,
            });
            assignCardIntoSessionSlot(sess, resolvedSlot, built);
            state.lastOverwriteAlert = null;
            await pruneOrphanedMedia(liveCfg.sessions, [], liveCfg.savedVault || []);
            state.activeTab = 'editor';
            state.editorSubTab = 'main';
            saveSettings();
        }, { taskType: 'llm', cancellable: true });
    });
}

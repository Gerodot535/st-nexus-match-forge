import {
    NMF_THEMES,
    NMF_ICONS,
} from './modules/nmf_themes_and_icons.js?v=2.0.0-beta.7-my5ov26z';
import {
    isEn,
    tx,
    getThemeDisplay,
    applyEnglishDomTranslation,
} from './modules/nmf_i18n.js?v=2.0.0-beta.7-my5ov26z';
import {
    ensureLiveSillyImagesBridge,
    getSupportedAspectRatiosForImageConfig,
    coerceAspectToSupported,
    isWideCardAspect,
    getTavernContext,
    lastGenerationReasoning,
    onLiveSillyImagesBridgeReady,
} from './modules/nmf_card_io_and_art.js?v=2.0.0-beta.7-my5ov26z';
import {
    hydrateSessionsMedia,
    waitForActiveMediaMigration,
} from './modules/nmf_media_vault.js?v=2.0.0-beta.7-my5ov26z';
import {
    state,
    esc,
    getSettings,
    saveSettings,
    saveSettingsImmediate,
    getActiveSession,
    refreshRosterData,
    ensureSessionIntakeLorebookLoaded,
    refreshBackupsList,
    ensureStylesMounted,
    backfillMissingNaturalRatios,
    renderMatchSignalRevealOverlay,
    displaySessionTitle,
    registerWindowLifecycleHooks,
    renderWindow,
    syncAllAutoGrowTextareas,
    openForgeDialog,
    closeForgeDialog,
    ensureExternalForgeVaultReady,
} from './modules/nmf_core_state.js?v=2.0.0-beta.7-my5ov26z';
import {
    renderArtStudioTab,
    renderSessionsSheetModal,
    renderHomeTab,
    renderIntakeSheetModal,
    renderSettingsSheetModal,
    renderGuideSheetModal,
    renderHelpPopoverModal,
    renderRequestInspectorModal,
    renderLoadingOverlay,
    renderBackgroundBusyStrip,
} from './modules/nmf_view_home_and_art.js?v=2.0.0-beta.7-my5ov26z';
import {
    renderGachaPrefsSheetModal,
    renderCandidateDossierModal,
    renderSacrificeConfirmModal,
    renderCandidateEditModal,
    renderWishRevealOverlay,
    renderSwipeTab,
    renderSwipeStartModal,
    renderSwipeRejectModal,
    renderGachaBanModal,
    renderAltarTwoStageArtModal,
} from './modules/nmf_view_swipes_and_gacha.js?v=2.0.0-beta.7-my5ov26z';
import {
    attachCropperDragGestures,
    renderArtCropperModal,
    renderTranslateModal,
    renderOverwriteConfirmModal,
    renderPortraitLightboxModal,
    renderMatchesTab,
    renderBlitzTab,
    renderCreateTab,
    renderFullscreenFieldEditorModal,
    renderPostCardSavedModal,
    renderScenePhotoInsertModal,
    renderPreBuildCardModal,
    renderEditorTab,
    renderPhotoLabTab,
    renderConceptLabTab,
    renderMusicLabTab,
} from './modules/nmf_view_editor_and_collection.js?v=2.0.0-beta.7-my5ov26z';
import {
    ensureLiveGachaCooldownTicker,
    maybeAutoTriggerCurrentCardArt,
    attachSwipeCardGestures,
    finalizeSwipeRejectModal,
    cancelPreBuildCardModal,
} from './modules/nmf_runtime_actions.js?v=2.0.0-beta.7-my5ov26z';
import {
    bindWindowDelegation,
} from './modules/nmf_window_inputs.js?v=2.0.0-beta.7-my5ov26z';

export {
    REVEAL_ASSET_URLS,
    state,
    esc,
    safeImgSrc,
    getSettings,
    saveSettings,
    openForgeDialog,
    closeForgeDialog,
    buildProceduralCoverDataUrl,
    renderWindow,
} from './modules/nmf_core_state.js?v=2.0.0-beta.7-my5ov26z';
export {
    requestCancelBusyTask,
    withBusy,
} from './modules/nmf_runtime_actions.js?v=2.0.0-beta.7-my5ov26z';

function ensureDialogMounted() {
    ensureStylesMounted();
    let dlg = document.getElementById('nmf-dialog');
    if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.id = 'nmf-dialog';
        dlg.setAttribute('translate', 'no');
        dlg.classList.add('notranslate');
        dlg.innerHTML = `<div id="nmf-window" class="nmf-theme-krakoa"></div>`;
        dlg.addEventListener('click', (e) => {
            if (e.target === dlg) closeForgeDialog();
        });
        dlg.addEventListener('close', () => {
            // Clean up pushed history entry if user closed dialog via Esc or UI button (fixes NMF-019)
            if (state.historyEntryPushed && !state.closingViaHistorySync) {
                state.historyEntryPushed = false;
                if (typeof history !== 'undefined' && history.state?.nmfModal === true) {
                    state.closingViaHistorySync = true;
                    try {
                        history.back();
                    } catch {
                        state.closingViaHistorySync = false;
                    }
                }
            }
        });
        document.body.appendChild(dlg);
        bindWindowDelegation(dlg.querySelector('#nmf-window'));
        if (typeof window !== 'undefined' && !window.__nmfBackgroundFlushBound) {
            window.__nmfBackgroundFlushBound = true;
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') {
                    saveSettingsImmediate();
                }
            });
            window.addEventListener('pagehide', () => {
                saveSettingsImmediate();
            });
        }
    }
    return dlg;
}


async function openForgeDialogImpl(initialTab = '') {
    if (typeof document === 'undefined') return;
    const dlg = ensureDialogMounted();
    await ensureExternalForgeVaultReady().catch(() => {});
    state.activeTab = initialTab || 'home';
    const cfg = getSettings();
    renderWindow();
    if (!dlg.open) {
        dlg.showModal();
        if (!state.historyEntryPushed && typeof history !== 'undefined' && history.state?.nmfModal !== true) {
            history.pushState({ nmfModal: true }, '');
            state.historyEntryPushed = true;
        }
    }
    await waitForActiveMediaMigration().catch(() => {});
    await Promise.all([
        refreshRosterData(),
        hydrateSessionsMedia(cfg.sessions, [], cfg.savedVault || [], cfg.savedAudioVibes || []),
        refreshBackupsList(),
        ensureSessionIntakeLorebookLoaded(getActiveSession()),
    ]);
    await backfillMissingNaturalRatios(cfg).catch(() => {});
    if (dlg.open) {
        renderWindow();
    }
}

function closeForgeDialogImpl() {
    if (typeof document === 'undefined') return;
    const dlg = document.getElementById('nmf-dialog');
    if (dlg?.open) dlg.close();
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('popstate', () => {
        if (state.closingViaHistorySync) {
            state.closingViaHistorySync = false;
            return;
        }
        const dlg = typeof document !== 'undefined' ? document.getElementById('nmf-dialog') : null;
        if (dlg?.open) {
            const rePush = () => {
                history.pushState({ nmfModal: true }, '');
                state.historyEntryPushed = true;
                renderWindow();
            };
            if (state.cropSaving) { return rePush(); }
            if (state.pendingSacrifice) { state.pendingSacrifice = null; return rePush(); }
            if (state.cropModalInfo) { state.cropModalInfo = null; return rePush(); }
            if (state.helpPopoverKey) { state.helpPopoverKey = ''; return rePush(); }
            if (state.lightboxInfo) { state.lightboxInfo = null; return rePush(); }
            if (state.altarArtStageModal) { state.altarArtStageModal = null; return rePush(); }
            if (state.gachaBanModal) { state.gachaBanModal = null; return rePush(); }
            if (state.preBuildModal) { cancelPreBuildCardModal(); return rePush(); }
            if (state.swipeRejectModalOpen) { finalizeSwipeRejectModal(); return rePush(); }
            if (state.viewingCandRef) { state.viewingCandRef = null; return rePush(); }
            if (state.matchRevealState) { state.matchRevealState = null; return rePush(); }
            if (state.wishRevealState) {
                if (state.wishRevealState.timerId) clearTimeout(state.wishRevealState.timerId);
                state.wishRevealState = null;
                return rePush();
            }
            if (state.overwriteConfirmInfo) { state.overwriteConfirmInfo = null; return rePush(); }
            if (state.editingCandRef) { state.editingCandRef = null; return rePush(); }
            if (state.translateModalOpen) { state.translateModalOpen = false; return rePush(); }
            if (state.settingsModalOpen) { state.settingsModalOpen = false; return rePush(); }
            if (state.guideModalOpen) { state.guideModalOpen = false; return rePush(); }
            if (state.gachaPrefsOpen) { state.gachaPrefsOpen = false; return rePush(); }
            if (state.intakeSheetOpen) { state.intakeSheetOpen = false; return rePush(); }
            state.historyEntryPushed = false;
            state.closingViaHistorySync = true;
            dlg.close();
            state.closingViaHistorySync = false;
        }
    });
}



function renderWindowImpl() {
    if (typeof document === 'undefined') return;
    const win = document.getElementById('nmf-window');
    if (!win) return;
    ensureLiveGachaCooldownTicker();

    const prevBody = win.querySelector('.nmf-body');
    const prevScrollTop = prevBody ? prevBody.scrollTop : 0;
    const prevViewKey = win.dataset.renderedViewKey || '';
    const prevSheetBody = typeof win.querySelector === 'function' ? win.querySelector('.nmf-sheet-body') : null;
    const prevSheetScrollTop = prevSheetBody ? prevSheetBody.scrollTop : 0;
    const prevLoreListsScroll = typeof win.querySelectorAll === 'function'
        ? [...win.querySelectorAll('.nmf-intake-lore-list')].map((el) => el.scrollTop || 0)
        : [];
    const prevRefGridsScroll = typeof win.querySelectorAll === 'function'
        ? [...win.querySelectorAll('.nmf-ref-gallery-grid')].map((el) => el.scrollTop || 0)
        : [];
    const prevRefTrayScroll = typeof win.querySelectorAll === 'function'
        ? [...win.querySelectorAll('.nmf-ref-picked-list')].map((el) => el.scrollTop || 0)
        : [];
    const getSpoilerSignature = (detEl, fallbackIdx) => {
        if (detEl?.dataset?.spoilerKey) {
            return `__key_${detEl.dataset.spoilerKey}`;
        }
        const sumTxt = String(detEl?.querySelector?.('summary')?.textContent || '')
            .replace(/\(\d+[^)]*\)/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 64);
        return sumTxt || `__idx_${fallbackIdx}`;
    };
    const savedFocusElSupportsSelection = (el) => {
        if (!el || typeof el.setSelectionRange !== 'function') return false;
        if (el.tagName === 'TEXTAREA') return true;
        const t = String(el.type || 'text').toLowerCase();
        return ['text', 'search', 'url', 'tel', 'password'].includes(t);
    };
    const prevOpenBodySpoilers = typeof win.querySelectorAll === 'function'
        ? [...win.querySelectorAll('.nmf-body details.nmf-spoiler')].map((d, i) => ({ open: Boolean(d.open), sig: getSpoilerSignature(d, i) }))
        : [];
    const prevOpenSheetSpoilers = typeof win.querySelectorAll === 'function'
        ? [...win.querySelectorAll('.nmf-sheet-body details.nmf-spoiler')].map((d, i) => ({ open: Boolean(d.open), sig: getSpoilerSignature(d, i) }))
        : [];

    let savedFocusSpec = null;
    try {
        const actEl = document.activeElement;
        if (actEl && typeof win.contains === 'function' && win.contains(actEl) && (actEl.tagName === 'INPUT' || actEl.tagName === 'TEXTAREA') && actEl.type !== 'file') {
            let sel = '';
            if (actEl.id) {
                sel = `#${actEl.id}`;
            } else if (actEl.attributes) {
                for (let ai = 0; ai < actEl.attributes.length; ai++) {
                    const at = actEl.attributes[ai];
                    if (at && at.name && at.name.startsWith('data-') && at.name !== 'data-act') {
                        sel = `${actEl.tagName.toLowerCase()}[${at.name}="${String(at.value).replace(/"/g, '\\"')}"]`;
                        break;
                    }
                }
            }
            if (sel) {
                savedFocusSpec = {
                    sel,
                    start: typeof actEl.selectionStart === 'number' ? actEl.selectionStart : null,
                    end: typeof actEl.selectionEnd === 'number' ? actEl.selectionEnd : null,
                };
            }
        }
    } catch {}

    const cfg = getSettings();
    const sess = getActiveSession();
    const activeTheme = NMF_THEMES.find((t) => t.id === cfg.theme) || NMF_THEMES[0];
    const activeThemeDisp = getThemeDisplay(activeTheme.id);

    const gridAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
    const effectiveGridRatio = coerceAspectToSupported(cfg.imageAspectRatio || 'native', gridAspectInfo.supportedIds);
    const ratioClass = (effectiveGridRatio === 'native' || effectiveGridRatio === 'random')
        ? ' nmf-ratio-native'
        : (isWideCardAspect(effectiveGridRatio) ? ' nmf-ratio-wide' : '');
    win.className = `nmf-theme-${activeTheme.id}${ratioClass}`;
    win.dataset.renderedTab = state.activeTab;

    const ratioCss = effectiveGridRatio === 'native' ? 'auto' : effectiveGridRatio.replace(':', ' / ');
    const fitCss = (cfg.imageCropFocus === 'contain' || effectiveGridRatio === 'native') ? 'contain' : 'cover';
    const posCss = cfg.imageCropFocus === 'top' ? '50% 6%' : '50% 50%';
    win.style.setProperty('--nmf-art-ratio', ratioCss);
    win.style.setProperty('--nmf-art-fit', fitCss);
    win.style.setProperty('--nmf-art-pos', posCss);

    // Auto-guide brand-new sessions through the Home Launchpad first!
    if (!sess.homeCompleted && state.activeTab !== 'home') {
        state.activeTab = 'home';
    }
    // NOTE: Never auto-consume state.pendingWishReveal or state.pendingMatchReveal here!
    // When loading was minimized into the top Shade (Шторка) or finished while RPing in Tavern,
    // the themed Unpack button stays pinned in the top Shade until the user explicitly clicks it!

    if (state.activeTab === 'vault') {
        state.activeTab = 'matches';
        state.matchesSubTab = 'vault';
    }
    const nextViewKey = `${sess.id}|${state.activeTab}|${state.discoverSubMode}|${state.matchesSubTab}|${sess.architect?.subMode || ''}|${state.editorSubTab}`;
    win.dataset.renderedViewKey = nextViewKey;
    const screenHtml = {
        home: renderHomeTab,
        swipe: renderSwipeTab,
        matches: renderMatchesTab,
        blitz: renderBlitzTab,
        create: renderCreateTab,
        photo: renderPhotoLabTab,
        concept: renderConceptLabTab,
        music: renderMusicLabTab,
        art: renderArtStudioTab,
        editor: renderEditorTab,
    }[state.activeTab]?.(sess) || renderHomeTab(sess);

    const parkedLivePlayers = [];
    try {
        if (typeof win.querySelectorAll === 'function' && document?.body) {
            const srcSeenCounts = new Map();
            const candidates = [...win.querySelectorAll('.nmf-custom-player')];
            let parkHost = null;
            for (const plEl of candidates) {
                const aud = plEl?.querySelector?.('.nmf-raw-audio');
                if (!aud) continue;
                const rawSrc = String(aud.getAttribute?.('src') || '').trim();
                if (!rawSrc) continue;
                const occIdx = srcSeenCounts.get(rawSrc) || 0;
                srcSeenCounts.set(rawSrc, occIdx + 1);
                const wasPlaying = !aud.paused && !aud.ended;
                const hasProgress = (Number(aud.currentTime) || 0) > 0 || Boolean(aud.muted);
                if (!wasPlaying && !hasProgress) continue;
                if (!parkHost) {
                    parkHost = document.getElementById('nmf-live-audio-park');
                    if (!parkHost) {
                        parkHost = document.createElement('div');
                        parkHost.id = 'nmf-live-audio-park';
                        parkHost.style.display = 'none';
                        document.body.appendChild(parkHost);
                    }
                }
                parkHost.appendChild(plEl);
                parkedLivePlayers.push({ plEl, aud, rawSrc, occIdx, wasPlaying });
            }
        }
    } catch {}

    const catchTotalCount = (sess.tinder?.liked || []).length
        + (sess.gacha?.collection || []).length
        + (sess.conceptLab?.vault || []).length
        + (sess.photoLab?.drafts || []).length
        + (cfg.savedVault || []).length;
    const isStudioArea = ['home', 'swipe', 'blitz', 'create', 'photo', 'concept', 'music', 'art'].includes(state.activeTab);

    win.innerHTML = `
        <div class="nmf-header">
            <div class="nmf-header-left">
                <button type="button" class="nmf-brand-btn" data-act="open-home-tab" title="${esc(tx('На главный экран Студии', 'Back to Studio'))}">
                    <span class="nmf-crest-mark">${NMF_ICONS.crest}</span>
                    <span>
                        <span class="nmf-brand-title">NexusMatch</span>
                        <span class="nmf-brand-sub">Forge</span>
                    </span>
                </button>
            </div>
            <div class="nmf-header-actions">
                <button type="button" class="nmf-header-sess-btn ${state.sessionsSheetOpen ? 'nmf-active' : ''}" data-act="open-sessions-sheet" title="${esc(tx('Переключить или настроить сессию', 'Switch or manage session'))}">
                    ${NMF_ICONS.layers}
                    <span class="nmf-header-sess-label">${esc(displaySessionTitle(sess.title))}${sess.frozen ? ` [${esc(tx('П', 'P'))}]` : ''}</span>
                    ${NMF_ICONS.chevronDown}
                </button>
                ${lastGenerationReasoning ? `
                <button type="button" class="nmf-icon-btn ${state.thoughtsDrawerOpen ? 'nmf-active' : ''}" data-act="toggle-thoughts" title="${esc(tx('Мысли модели', 'Model Reasoning'))}">${esc(tx('Мысли', 'Thoughts'))}</button>` : ''}
                <button type="button" class="nmf-icon-btn nmf-sq ${state.settingsModalOpen ? 'nmf-active' : ''}" data-act="open-settings-modal" title="${esc(tx('Настройки: темы, язык и диагностика', 'Settings: themes, language & diagnostics'))}">${NMF_ICONS.gear}</button>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-modal" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
            </div>
        </div>

        ${(lastGenerationReasoning && state.thoughtsDrawerOpen) ? `
        <div class="nmf-drawer nmf-open" style="max-height:210px;overflow-y:auto">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px">
                <span class="nmf-label" style="color:var(--nmf-accent)">${esc(tx('Мысли модели (Reasoning)', 'Model Reasoning'))}</span>
                <button type="button" class="nmf-chip" data-act="toggle-thoughts">${esc(tx('Скрыть', 'Hide'))}</button>
            </div>
            <div style="font-family:var(--nmf-font-mono);font-size:11.5px;line-height:1.48;white-space:pre-wrap;color:var(--nmf-text-muted);padding:8px;background:var(--nmf-bg);border:1px solid var(--nmf-border);border-radius:var(--nmf-radius)">${esc(lastGenerationReasoning)}</div>
        </div>` : ''}

        ${renderBackgroundBusyStrip()}

        <div class="nmf-body">
            ${screenHtml}
        </div>

        <div class="nmf-bottom-nav">
            <button type="button" class="nmf-nav-item ${isStudioArea ? 'nmf-active' : ''}" data-act="open-home-tab">
                ${NMF_ICONS.home}<span>${esc(tx('Студия', 'Studio'))}</span>
            </button>
            <button type="button" class="nmf-nav-item ${state.activeTab === 'matches' ? 'nmf-active' : ''}" data-act="switch-tab" data-tab="matches">
                ${NMF_ICONS.matches}<span>${esc(tx('Коллекция', 'Collection'))}</span>
                ${catchTotalCount > 0 ? `<span class="nmf-nav-badge">${catchTotalCount}</span>` : ''}
            </button>
            <button type="button" class="nmf-nav-item ${state.activeTab === 'editor' ? 'nmf-active' : ''}" data-act="switch-tab" data-tab="editor">
                ${NMF_ICONS.editor}<span>${esc(tx('Редактор', 'Editor'))}</span>
            </button>
        </div>

        ${renderIntakeSheetModal(sess)}
        ${renderSessionsSheetModal(sess)}
        ${renderGachaPrefsSheetModal(sess)}
        ${renderSettingsSheetModal(sess)}
        ${renderGuideSheetModal()}
        ${renderTranslateModal(sess)}
        ${renderCandidateEditModal(sess)}
        ${renderOverwriteConfirmModal()}
        ${renderCandidateDossierModal(sess)}
        ${renderPortraitLightboxModal()}
        ${renderArtCropperModal()}
        ${renderHelpPopoverModal()}
        ${renderMatchSignalRevealOverlay(sess)}
        ${renderWishRevealOverlay(sess)}
        ${renderPreBuildCardModal(sess)}
        ${renderAltarTwoStageArtModal(sess)}
        ${renderGachaBanModal(sess)}
        ${renderSwipeStartModal(sess)}
        ${renderSwipeRejectModal(sess)}
        ${renderSacrificeConfirmModal()}
        ${renderFullscreenFieldEditorModal(sess)}
        ${renderPostCardSavedModal(sess)}
        ${renderScenePhotoInsertModal(sess)}
        ${renderRequestInspectorModal()}
        <input type="file" id="nmf-cand-photo-upload" accept="image/*" style="display:none"/>
        <input type="file" id="nmf-photo-lab-upload" accept="image/*" style="display:none"/>
        <input type="file" id="nmf-music-lab-upload" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm" style="display:none"/>
        <input type="file" id="nmf-photo-music-upload" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm" style="display:none"/>
        <input type="file" id="nmf-music-vault-upload" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm" style="display:none"/>
        <input type="file" id="nmf-scene-photo-upload" accept="image/*" style="display:none"/>
        <input type="file" id="nmf-concept-anchor-upload" accept="image/*" style="display:none"/>
        <input type="file" id="nmf-tpl-card-upload" accept=".png,.json,image/png,application/json" style="display:none"/>
        <input type="file" id="nmf-tag-lib-file-upload" accept=".txt,.json,text/plain,application/json" style="display:none"/>
        ${renderLoadingOverlay()}
    `;

    if (isEn()) {
        applyEnglishDomTranslation(win);
    }

    if (parkedLivePlayers.length > 0) {
        try {
            const nextPlayers = typeof win.querySelectorAll === 'function' ? [...win.querySelectorAll('.nmf-custom-player')] : [];
            const buckets = new Map();
            for (const slotEl of nextPlayers) {
                const slotAud = slotEl?.querySelector?.('.nmf-raw-audio');
                const rawSrc = String(slotAud?.getAttribute?.('src') || '').trim();
                if (!rawSrc) continue;
                if (!buckets.has(rawSrc)) buckets.set(rawSrc, []);
                buckets.get(rawSrc).push(slotEl);
            }
            const usedSlots = new Set();
            for (const item of parkedLivePlayers) {
                const list = buckets.get(item.rawSrc) || [];
                const targetSlot = (list[item.occIdx] && !usedSlots.has(list[item.occIdx]))
                    ? list[item.occIdx]
                    : list.find((s) => !usedSlots.has(s));
                if (targetSlot && typeof targetSlot.replaceWith === 'function') {
                    usedSlots.add(targetSlot);
                    targetSlot.replaceWith(item.plEl);
                    if (item.wasPlaying && item.aud.paused && !item.aud.ended) {
                        const p = item.aud.play?.();
                        if (p && typeof p.catch === 'function') p.catch(() => {});
                    }
                } else {
                    try { item.aud.pause?.(); } catch {}
                    try { item.plEl.remove?.(); } catch {}
                }
            }
        } catch {}
    }

    const restoreSpoilersList = (nextList, prevList) => {
        if (!nextList.length || !prevList.length) return;
        const prevMap = new Map();
        const prevCounts = new Map();
        for (const item of prevList) {
            if (!item?.sig || item.sig.startsWith('__idx_')) continue;
            const n = (prevCounts.get(item.sig) || 0) + 1;
            prevCounts.set(item.sig, n);
            prevMap.set(`${item.sig}#${n}`, Boolean(item.open));
        }
        const nextCounts = new Map();
        nextList.forEach((d, idx) => {
            const sig = getSpoilerSignature(d, idx);
            if (!sig || sig.startsWith('__idx_')) return;
            const n = (nextCounts.get(sig) || 0) + 1;
            nextCounts.set(sig, n);
            const key = `${sig}#${n}`;
            if (prevMap.has(key)) {
                const wantOpen = Boolean(prevMap.get(key));
                if (d.dataset && d.dataset.renderedOpen !== undefined) {
                    d.dataset.renderedOpen = wantOpen ? '1' : '0';
                }
                if (Boolean(d.open) !== wantOpen) {
                    d.open = wantOpen;
                }
            }
        });
    };

    const skipBodyRestore = Boolean(state.resetScrollAndSpoilersOnce);
    state.resetScrollAndSpoilersOnce = false;

    if (prevViewKey === nextViewKey && !skipBodyRestore) {
        if (typeof win.querySelectorAll === 'function' && prevOpenBodySpoilers.length > 0) {
            restoreSpoilersList([...win.querySelectorAll('.nmf-body details.nmf-spoiler')], prevOpenBodySpoilers);
        }
        if (prevScrollTop > 0) {
            const nextBody = win.querySelector('.nmf-body');
            if (nextBody) nextBody.scrollTop = prevScrollTop;
        }
    } else {
        const nextBody = typeof win.querySelector === 'function' ? win.querySelector('.nmf-body') : null;
        if (nextBody) nextBody.scrollTop = 0;
    }
    if (typeof win.querySelectorAll === 'function' && prevOpenSheetSpoilers.length > 0) {
        restoreSpoilersList([...win.querySelectorAll('.nmf-sheet-body details.nmf-spoiler')], prevOpenSheetSpoilers);
    }
    if (prevSheetScrollTop > 0 && typeof win.querySelector === 'function') {
        const nextSheet = win.querySelector('.nmf-sheet-body');
        if (nextSheet) nextSheet.scrollTop = prevSheetScrollTop;
    }
    if (prevLoreListsScroll.length > 0 && typeof win.querySelectorAll === 'function') {
        const nextLoreLists = [...win.querySelectorAll('.nmf-intake-lore-list')];
        nextLoreLists.forEach((el, idx) => {
            if (prevLoreListsScroll[idx] > 0) el.scrollTop = prevLoreListsScroll[idx];
        });
    }
    if (prevRefGridsScroll.length > 0 && typeof win.querySelectorAll === 'function') {
        const nextRefGrids = [...win.querySelectorAll('.nmf-ref-gallery-grid')];
        nextRefGrids.forEach((el, idx) => {
            if (prevRefGridsScroll[idx] > 0) el.scrollTop = prevRefGridsScroll[idx];
        });
    }
    if (prevRefTrayScroll.length > 0 && typeof win.querySelectorAll === 'function') {
        const nextRefTrays = [...win.querySelectorAll('.nmf-ref-picked-list')];
        nextRefTrays.forEach((el, idx) => {
            if (prevRefTrayScroll[idx] > 0) el.scrollTop = prevRefTrayScroll[idx];
        });
    }

    if (savedFocusSpec && typeof win.querySelector === 'function') {
        try {
            const nextFocusEl = win.querySelector(savedFocusSpec.sel);
            if (nextFocusEl && typeof nextFocusEl.focus === 'function') {
                nextFocusEl.focus({ preventScroll: true });
                if (savedFocusElSupportsSelection(nextFocusEl) && savedFocusSpec.start !== null && savedFocusSpec.end !== null) {
                    nextFocusEl.setSelectionRange(savedFocusSpec.start, savedFocusSpec.end);
                }
            }
        } catch {}
    }

    if (state.cropModalInfo) {
        attachCropperDragGestures(win);
    }
    syncAllAutoGrowTextareas(win);
    if (state.activeTab === 'swipe' && state.discoverSubMode !== 'gacha') {
        attachSwipeCardGestures(win);
        maybeAutoTriggerCurrentCardArt();
    }
}


function mountRosterButton() {
    if (typeof document === 'undefined' || document.getElementById('nmf-roster-btn')) return true;
    const bar = document.getElementById('rm_button_bar');
    if (!bar) return false;

    const btn = document.createElement('div');
    btn.id = 'nmf-roster-btn';
    btn.className = 'menu_button interactable';
    btn.title = 'NexusMatch Forge — Создание персонажей, миров и РПГ';
    btn.setAttribute('tabindex', '0');
    btn.innerHTML = NMF_ICONS.rosterBtn;
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openForgeDialog();
    });

    const createBtn = document.getElementById('rm_button_create');
    if (createBtn && createBtn.parentElement === bar) {
        createBtn.insertAdjacentElement('afterend', btn);
    } else {
        bar.prepend(btn);
    }
    return true;
}


function mountExtensionManagerPanel() {
    if (typeof document === 'undefined' || document.getElementById('nmf-ext-settings-block')) return true;
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host) return false;

    const cfg = getSettings();
    const wrap = document.createElement('div');
    wrap.id = 'nmf-ext-settings-block';
    wrap.className = 'inline-drawer';
    wrap.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>NexusMatch Forge [Public Beta v1]</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" style="display:none;padding:8px 4px;">
            <div style="font-size:12px;opacity:0.85;margin-bottom:8px;">
                ${esc(tx(
                    'Студия свайпов, гача-коллекции, блиц-знакомств и создания персонажей, Миров и РПГ-карточек (V2).',
                    'Collectible card gacha, swipes, blitz quiz, and Character / World / RPG Card V2 studio.',
                ))}
            </div>
            <div id="nmf-ext-open-btn" class="menu_button interactable" style="width:100%;justify-content:center;gap:6px;margin-bottom:8px;">
                ${NMF_ICONS.rosterBtn} <span>${esc(tx('Открыть NexusMatch Forge', 'Open NexusMatch Forge'))}</span>
            </div>
            <label style="font-size:11.5px;display:block;margin-bottom:3px;">${esc(tx('Тема оформления:', 'Visual Theme:'))}</label>
            <select id="nmf-ext-theme" class="text_pole" style="margin-bottom:8px;">
                ${NMF_THEMES.map((t) => `<option value="${t.id}" ${cfg.theme === t.id ? 'selected' : ''}>${esc(getThemeDisplay(t.id).name)}</option>`).join('')}
            </select>
            <label style="font-size:11.5px;display:block;margin-bottom:3px;">${esc(tx('Режим отправки запросов к ИИ:', 'AI Delivery Mode:'))}</label>
            <select id="nmf-ext-transport" class="text_pole">
                <option value="prefill_user_msg" ${cfg.transportMode === 'prefill_user_msg' ? 'selected' : ''}>${esc(tx('Через активный пресет Таверны', 'Via Active Tavern Preset'))}</option>
                <option value="json_schema" ${cfg.transportMode === 'json_schema' ? 'selected' : ''}>${esc(tx('Строгая JSON-схема', 'Strict JSON Schema'))}</option>
            </select>
        </div>
    `;
    host.appendChild(wrap);

    wrap.querySelector('#nmf-ext-open-btn')?.addEventListener('click', () => openForgeDialog());
    wrap.querySelector('#nmf-ext-theme')?.addEventListener('change', (e) => {
        getSettings().theme = e.target.value;
        saveSettings();
    });
    wrap.querySelector('#nmf-ext-transport')?.addEventListener('change', (e) => {
        getSettings().transportMode = e.target.value;
        saveSettings();
    });
    return true;
}

// Scoped, self-disconnecting DOM lifecycle observer (fixes NMF-018)
let mountObserver = null;

let nmfVaultBootScheduled = false;

function tryMountAllAndDisconnectIfReady() {
    const okRoster = mountRosterButton();
    const okExt = mountExtensionManagerPanel();
    if (okRoster && okExt && mountObserver) {
        mountObserver.disconnect();
        mountObserver = null;
    }
    if ((okRoster || okExt) && !nmfVaultBootScheduled) {
        nmfVaultBootScheduled = true;
        setTimeout(() => {
            ensureExternalForgeVaultReady().then((ready) => {
                if (ready && document.getElementById('nmf-dialog')?.open) {
                    renderWindow();
                }
            }).catch(() => {});
        }, 350);
    }
    return okRoster && okExt;
}

let nmfLorebookListenerBound = false;

export function initNexusMatchForge() {
    if (typeof document === 'undefined') return;
    ensureStylesMounted();
    void ensureLiveSillyImagesBridge();
    onLiveSillyImagesBridgeReady(() => {
        if (document.getElementById('nmf-dialog')?.open) {
            renderWindow();
        }
    });
    if (!nmfLorebookListenerBound && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        nmfLorebookListenerBound = true;
        window.addEventListener('nmf:lorebook-forged', (ev) => {
            const bookId = String(ev?.detail?.bookId || '').trim();
            if (!bookId) return;
            if (!state.worldNames.includes(bookId)) {
                state.worldNames = [...state.worldNames, bookId].sort((a, b) => a.localeCompare(b));
            }
            const cfg = getSettings();
            const sess = getActiveSession(cfg);
            if (sess?.card && !sess.frozen) {
                sess.card.world = bookId;
                saveSettings();
                if (document.getElementById('nmf-dialog')?.open) {
                    renderWindow();
                }
            }
        });
    }
    if (tryMountAllAndDisconnectIfReady()) return;

    const ctx = getTavernContext();
    const appReadyEv = ctx?.eventTypes?.APP_READY || ctx?.event_types?.APP_READY;
    if (appReadyEv && typeof ctx?.eventSource?.on === 'function') {
        ctx.eventSource.on(appReadyEv, () => {
            tryMountAllAndDisconnectIfReady();
        });
    }

    if (typeof MutationObserver !== 'undefined' && document.body && !mountObserver) {
        const targetContainer = document.getElementById('top-settings-holder') || document.body;
        mountObserver = new MutationObserver(() => {
            tryMountAllAndDisconnectIfReady();
        });
        mountObserver.observe(targetContainer, { childList: true, subtree: true });
    }
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initNexusMatchForge);
    } else {
        initNexusMatchForge();
    }
}

registerWindowLifecycleHooks({
    renderWindowFn: renderWindowImpl,
    openForgeDialogFn: openForgeDialogImpl,
    closeForgeDialogFn: closeForgeDialogImpl,
});

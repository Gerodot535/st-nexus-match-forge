import {
    resolveSimpleLangScenarioId,
    importTagsFromExternalText,
} from './nmf_tags_and_presets.js?v=2.0.0-beta.13-my98wj3l';
import {
    tx,
} from './nmf_i18n.js?v=2.0.0-beta.13-my98wj3l';
import {
    setActiveBuiltinPromptOverrides,
    setActivePromptVaultConfig,
    getBuiltinFormatDefaultInstructions,
    getBuiltinGreetingStyleDefaultPrompt,
    createDefaultGachaWishPrefs,
    stripAccidentalLanguageBraces,
    applyStyleProfileToIntake,
    createDefaultSession,
    parseGachaPlusTags,
    resolveConceptSeedCandidate,
    createDefaultPhotoLabState,
    createDefaultConceptLabState,
    createDefaultMusicLabState,
    buildAudioVibeExtractionRequest,
    parseAudioVibeExtractionResponse,
    getIntakeLorebookCatalog,
    syncIntakeLorebookDefaultSelection,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.13-my98wj3l';
import {
    markCardFieldDirty,
    createCardStateFromImportedJson,
    extractCharaJsonFromPng,
    getSupportedAspectRatiosForImageConfig,
    coerceAspectToSupported,
    setSillyImagesProfileModel,
    runLlmGeneration,
    uploadAudioDataUrlToTavernDisk,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.13-my98wj3l';
import {
    resolveEntityAvatarUrl,
    assignEntityMediaWithFallback,
    saveAudioDataUrl,
    pruneOrphanedMedia,
} from './nmf_media_vault.js?v=2.0.0-beta.13-my98wj3l';
import {
    state,
    esc,
    formatCounterStat,
    getSettings,
    saveSettings,
    scheduleSaveSettings,
    assignCardIntoSessionSlot,
    getActiveSession,
    notifyToast,
    notifySuccessToast,
    readLosslessImageFileAsDataUrl,
    readAudioFileAsCanonicalDataUrl,
    probeImageDimensionsFromDataUrl,
    refreshLiveTagAssistBoxInDom,
    refreshRosterData,
    ensureSessionIntakeLorebookLoaded,
    resolveEntityFromPoolRef,
    syncExtSettingsPanel,
    syncAutoGrowTextarea,
    syncAllAutoGrowTextareas,
    withPreservedForgeScroll,
    renderWindow,
} from './nmf_core_state.js?v=2.0.0-beta.13-my98wj3l';
import {
    buildTranslatedAltHintText,
    syncLiveIntakeIndicatorsInDom,
    getStoryModeTargetContainer,
} from './nmf_view_home_and_art.js?v=2.0.0-beta.13-my98wj3l';
import {
    syncLiveCropperDom,
    summarizeProfileFieldSub,
} from './nmf_view_editor_and_collection.js?v=2.0.0-beta.13-my98wj3l';
import {
    upsertConceptVaultEntry,
    resetConceptLabDesk,
    loadConceptVaultItemIntoWorkspace,
    withBusy,
} from './nmf_runtime_actions.js?v=2.0.0-beta.13-my98wj3l';
import {
    handleStudioAndGachaClick,
} from './nmf_actions_studio_and_gacha.js?v=2.0.0-beta.13-my98wj3l';
import {
    handleLabsAndCardsClick,
} from './nmf_actions_labs_and_cards.js?v=2.0.0-beta.13-my98wj3l';

const EXCLUSIVE_ASYNC_CLICK_ACTS = new Set([
    'save-translation-to-vault',
    'save-card-to-vault',
    'save-vault-to-tavern',
    'load-vault-to-editor',
    'export-vault-png',
    'export-png',
    'save-to-tavern-new',
    'confirm-overwrite-execute',
    'apply-art-crop',
    'restore-uncropped-art',
    'confirm-sacrifice-ritual',
    'switch-session',
    'delete-session',
]);

export function bindWindowDelegation(win) {
    const inFlightAsyncActs = new Set();

    const formatFmtSec = (sec) => {
        if (!Number.isFinite(sec) || sec < 0) return '--:--';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };
    const syncPlayerDom = (playerEl) => {
        const audio = playerEl?.querySelector?.('.nmf-raw-audio');
        if (!audio) return;
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        const cur = Number.isFinite(audio.currentTime) && audio.currentTime >= 0 ? audio.currentTime : 0;
        const pct = dur > 0 ? Math.max(0, Math.min(100, (cur / dur) * 100)) : 0;
        playerEl.style.setProperty('--nmf-prog', `${pct.toFixed(2)}%`);
        playerEl.classList.toggle('is-playing', !audio.paused && !audio.ended);
        playerEl.classList.toggle('is-muted', Boolean(audio.muted || audio.volume === 0));
        const curEl = playerEl.querySelector('[data-player-cur]');
        const durEl = playerEl.querySelector('[data-player-dur]');
        if (curEl) curEl.textContent = formatFmtSec(cur);
        if (durEl) durEl.textContent = dur > 0 ? formatFmtSec(dur) : '--:--';
    };
    ['loadedmetadata', 'durationchange', 'timeupdate', 'play', 'pause', 'ended', 'volumechange'].forEach((evName) => {
        win.addEventListener(evName, (ev) => {
            const audio = ev.target;
            if (!audio || !audio.classList?.contains('nmf-raw-audio')) return;
            if (evName === 'play') {
                win.querySelectorAll('.nmf-raw-audio').forEach((other) => {
                    if (other !== audio && !other.paused) other.pause();
                });
            }
            const wrap = audio.closest('.nmf-custom-player');
            if (wrap) syncPlayerDom(wrap);
        }, true);
    });

    let activeScrubPlayer = null;
    const seekPlayerFromPointer = (playerEl, clientX) => {
        const rail = playerEl?.querySelector?.('.nmf-player-rail');
        const audio = playerEl?.querySelector?.('.nmf-raw-audio');
        if (!rail || !audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
        const rect = rail.getBoundingClientRect();
        if (rect.width <= 0) return;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
        syncPlayerDom(playerEl);
    };
    win.addEventListener('pointermove', (ev) => {
        if (!activeScrubPlayer) return;
        seekPlayerFromPointer(activeScrubPlayer, ev.clientX);
    });
    const endScrub = () => { activeScrubPlayer = null; };
    win.addEventListener('pointerup', endScrub);
    win.addEventListener('pointercancel', endScrub);

    win.addEventListener('pointerdown', (e) => {
        const banBtn = e.target.closest?.('[data-act="add-reject-ban-note"], [data-act="quick-ban-tag"], [data-act="remove-swipe-ban-item"], [data-act="add-gacha-ban-note"], [data-act="quick-gacha-ban-tag"], [data-act="remove-gacha-ban-item"]');
        if (banBtn) {
            // Prevent virtual keyboard blur jump on Android so the tap always lands reliably
            e.preventDefault();
        }
        const railHit = e.target.closest?.('[data-player-rail]');
        if (railHit) {
            const wrap = railHit.closest('.nmf-custom-player');
            if (wrap) {
                e.preventDefault();
                activeScrubPlayer = wrap;
                seekPlayerFromPointer(wrap, e.clientX);
                return;
            }
        }
        // Prevent keeping keyboard from swallowing chip taps; keep focus when tapping tag suggestion chips!
        const tagChipEl = e.target?.closest?.('[data-act="pick-tag-suggestion"], [data-act="shuffle-session-tags"]');
        if (tagChipEl) {
            e.preventDefault();
            return;
        }
        // Prevent Android virtual-keyboard blur resize from swallowing taps on ANY action button/tab/chip!
        const actEl = e.target?.closest?.('button[data-act], .nmf-chip[data-act], .nmf-nav-item[data-act], .nmf-icon-btn[data-act], .nmf-home-mode-btn[data-act], .nmf-brand-btn[data-act], .nmf-header-sess-btn[data-act]');
        if (
            actEl
            && typeof document !== 'undefined'
            && document.activeElement
            && win.contains(document.activeElement)
            && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)
        ) {
            e.preventDefault();
            document.activeElement.blur();
        }
    });

    win.addEventListener('keydown', (e) => {
        const tgt = e.target;
        const isEditableControl = Boolean(
            tgt
            && (tgt.tagName === 'TEXTAREA' || tgt.tagName === 'INPUT' || tgt.isContentEditable),
        );
        if (isEditableControl && e.key !== 'Escape') {
            // Stop SillyTavern / page global spacebar & enter listeners from hijacking typing or scrolling the viewport!
            e.stopPropagation();
        }
        if (e.key === 'Enter' && tgt?.id === 'nmf-manual-ban-input') {
            e.preventDefault();
            win.querySelector('[data-act="add-manual-ban"]')?.click();
        }
        if (e.key === 'Enter' && tgt?.id === 'nmf-home-sess-title-input') {
            e.preventDefault();
            win.querySelector('[data-act="save-inline-session-title"]')?.click();
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && tgt?.dataset?.rejectBanDraft) {
            e.preventDefault();
            win.querySelector('[data-act="add-reject-ban-note"]')?.click();
        }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && tgt?.dataset?.gachaBanDraft) {
            e.preventDefault();
            win.querySelector('[data-act="add-gacha-ban-note"]')?.click();
        }
        if (e.key === 'Enter' && tgt?.id === 'nmf-style-prof-name-input') {
            e.preventDefault();
            win.querySelector('[data-act="save-style-profile-draft"]')?.click();
        }
        if (e.key === 'Enter' && tgt?.dataset?.nmfSiModelIn) {
            e.preventDefault();
            win.querySelector('[data-act="save-si-manual-model"]')?.click();
        }
        if (e.key === 'Escape' && tgt?.dataset?.nmfSiModelIn) {
            e.preventDefault();
            e.stopPropagation();
            win.querySelector('[data-act="cancel-si-manual-model"]')?.click();
        }
    });

    win.addEventListener('input', (e) => {
        const el = e.target;
        const cfg = getSettings();
        const sess = getActiveSession();
        if (!el || !sess) return;
        // Let <select> be handled exclusively by 'change' so conditional inputs (e.g. Custom Gender!) ALWAYS render!
        if (el.tagName === 'SELECT') return;
        if (el.tagName === 'TEXTAREA' || el.dataset.autoGrow) {
            syncAutoGrowTextarea(el);
        }

        if (el.dataset.nmfSiModelIn) {
            state.siModelManualDraft = el.value;
            return;
        }
        if (el.dataset.styleProfDraft === 'name') {
            state.styleProfileDraftName = el.value;
            return;
        }
        if (el.dataset.rejectBanDraft) {
            state.rejectBanDraft = el.value;
            return;
        }
        if (el.dataset.cleanLang && sess) {
            const kind = el.dataset.cleanLang;
            const clean = stripAccidentalLanguageBraces(el.value);
            if (kind === 'user') {
                sess.intake.userLanguage = clean || '{{language}}';
            } else if (kind === 'card') {
                sess.intake.cardLanguage = clean || '{{language}}';
                sess.intake.cardLanguageCustom = '';
            } else if (kind === 'firstMes') {
                sess.intake.firstMesLanguage = clean || '{{language}}';
                sess.intake.firstMesLanguageCustom = '';
            }
            const liveHintEl = win.querySelector('#nmf-tr-alt-live-hint');
            if (liveHintEl) {
                liveHintEl.textContent = buildTranslatedAltHintText(sess.intake);
            }
            scheduleSaveSettings();
            return;
        }

        if (el.id === 'nmf-home-sess-title-input') {
            state.sessionTitleDraft = el.value;
            return;
        }
        if (el.dataset.pvaultTitle || el.dataset.pvaultText) {
            const pvid = String(el.dataset.pvaultTitle || el.dataset.pvaultText || '');
            if (!Array.isArray(cfg.promptVaultItems)) cfg.promptVaultItems = [];
            const idx = cfg.promptVaultItems.findIndex((x) => x.id === pvid);
            if (idx >= 0 && cfg.promptVaultItems[idx]) {
                const item = cfg.promptVaultItems[idx];
                if (el.dataset.pvaultTitle) {
                    item.title = String(el.value || '').slice(0, 90);
                    const cleanTitle = item.title.trim() || tx(`Промпт ${idx + 1}`, `Prompt ${idx + 1}`);
                    const prevSpan = win.querySelector(`[data-pvault-macro-preview="${pvid}"]`);
                    if (prevSpan) prevSpan.textContent = `{{nmf_vault::${cleanTitle}}}`;
                } else {
                    item.text = String(el.value || '').slice(0, 24000);
                }
                item.updatedAt = Date.now();
                setActivePromptVaultConfig(cfg.promptVaultEnabled !== false, cfg.promptVaultItems);
                const sumNode = win.querySelector('#nmf-pvault-summary-line');
                if (sumNode) {
                    const pvOn = cfg.promptVaultEnabled !== false;
                    const total = cfg.promptVaultItems.length;
                    const actCnt = cfg.promptVaultItems.filter((x) => x && x.enabled !== false && String(x.text || '').trim().length > 0).length;
                    sumNode.textContent = !pvOn
                        ? tx(`Выключено · {{nmf_vault}} не отправляется (${total} в базе)`, `Disabled · {{nmf_vault}} muted (${total} saved)`)
                        : tx(`Включено · активных: ${actCnt} из ${total} · макрос {{nmf_vault}} / {{нмф}}`, `Enabled · active: ${actCnt} of ${total} · macro {{nmf_vault}}`);
                }
                scheduleSaveSettings();
            }
            return;
        }
        if (el.id === 'nmf-manual-ban-input') {
            state.manualBanDraft = el.value;
            refreshLiveTagAssistBoxInDom(win, 'manual_ban', el.value, sess, getSettings());
            return;
        }
        if (el.dataset.cfgLive) {
            const cfg = getSettings();
            cfg[el.dataset.cfgLive] = el.value;
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.cfgNum) {
            const cfg = getSettings();
            const rawN = Math.round(Number(el.value));
            if (Number.isFinite(rawN) && rawN > 0) {
                const key = el.dataset.cfgNum;
                const clamped = key === 'gachaCooldownMinutes'
                    ? Math.max(5, Math.min(1440, rawN))
                    : (key === 'gachaMaxPullsPerCycle' ? Math.max(3, Math.min(50, rawN)) : rawN);
                cfg[key] = clamped;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.trCustom) {
            state.translateTargetLang = stripAccidentalLanguageBraces(el.value);
            return;
        }
        if (el.dataset.intakeLoreSearch) {
            state.intakeLorebookSearchQuery = String(el.value || '');
            const q = state.intakeLorebookSearchQuery.trim().toLowerCase();
            const host = el.closest('.nmf-intake-lore-panel') || win;
            const rows = host && typeof host.querySelectorAll === 'function'
                ? host.querySelectorAll('.nmf-lore-entry-row')
                : [];
            for (const r of rows) {
                const hay = String(r.dataset?.loreHay || '').toLowerCase();
                r.style.display = (!q || hay.includes(q)) ? '' : 'none';
            }
            return;
        }
        if (el.dataset.altCustomIdx !== undefined && sess) {
            const idx = Number(el.dataset.altCustomIdx);
            if (!Array.isArray(sess.intake.altGreetingLangs)) sess.intake.altGreetingLangs = [];
            sess.intake.altGreetingLangs[idx] = stripAccidentalLanguageBraces(el.value) || '__custom__';
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.intake) {
            const k = el.dataset.intake;
            sess.intake[k] = el.type === 'number' ? Number(el.value) : el.value;
            if (k === 'originType') {
                if (el.value === 'world_sandbox') {
                    sess.intake.cardFormat = 'world_sandbox';
                    if (sess.intake.greetingStyle === 'rpg_hud') sess.intake.greetingStyle = 'fanfic';
                    if (sess.intake.greetingPov === 'second_gm') sess.intake.greetingPov = 'third';
                } else if (el.value === 'rpg_gm') {
                    sess.intake.cardFormat = 'rpg_gm_engine';
                    sess.intake.greetingStyle = 'rpg_hud';
                    sess.intake.greetingPov = 'second_gm';
                } else if (el.value === 'duo_group') {
                    sess.intake.cardFormat = 'cast_hub';
                    if (sess.intake.greetingStyle === 'rpg_hud') sess.intake.greetingStyle = 'fanfic';
                    if (sess.intake.greetingPov === 'second_gm') sess.intake.greetingPov = 'third';
                } else {
                    if (['world_sandbox', 'rpg_gm_engine', 'cast_hub'].includes(sess.intake.cardFormat)) {
                        sess.intake.cardFormat = 'dossier_19';
                    }
                    if (sess.intake.greetingStyle === 'rpg_hud') sess.intake.greetingStyle = 'fanfic';
                    if (sess.intake.greetingPov === 'second_gm') sess.intake.greetingPov = 'third';
                }
            }
            if (['settingEra', 'customGenres', 'appearanceWanted', 'tropesWanted', 'hardBans'].includes(k)) {
                refreshLiveTagAssistBoxInDom(win, `intake_${k}`, el.value, sess, getSettings());
            }
            syncLiveIntakeIndicatorsInDom(win, sess);
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.tinder) {
            const k = el.dataset.tinder;
            sess.tinder[k] = (el.type === 'number' || k === 'batchSize' || k === 'passedAntiMatchesCount')
                ? Number(el.value)
                : el.value;
            if (k === 'promptHint') {
                refreshLiveTagAssistBoxInDom(win, 'tinder_promptHint', el.value, sess, getSettings());
            }
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.blitz) {
            sess.blitz[el.dataset.blitz] = el.value;
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.blitzAns !== undefined) {
            const q = sess.blitz.questions[Number(el.dataset.blitzAns)];
            if (q) {
                q.answer = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.arch) {
            sess.architect[el.dataset.arch] = el.value;
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.musicLab && el.tagName !== 'SELECT') {
            if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
            sess.musicLab[el.dataset.musicLab] = el.value;
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.musicTrackTitle !== undefined) {
            const tIdx = Number(el.dataset.musicTrackTitle);
            if (sess.musicLab?.tracks?.[tIdx]) {
                sess.musicLab.tracks[tIdx].title = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.musicTrackText !== undefined) {
            const tIdx = Number(el.dataset.musicTrackText);
            if (sess.musicLab?.tracks?.[tIdx]) {
                sess.musicLab.tracks[tIdx].vibeText = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.rework) {
            const prevAvatar = sess.rework.sourceAvatar;
            sess.rework[el.dataset.rework] = el.value;
            if (el.dataset.rework === 'sourceAvatar' && el.value !== prevAvatar) {
                sess.rework.questions = [];
                saveSettings();
                renderWindow();
                return;
            }
            scheduleSaveSettings();
            return;
        }
        if (el.id === 'nmf-fs-field-textarea' && state.fullscreenFieldEditor) {
            const fs = state.fullscreenFieldEditor;
            const val = el.value;
            if (fs.kind === 'alt') {
                if (!Array.isArray(sess.card.alternate_greetings)) sess.card.alternate_greetings = [];
                sess.card.alternate_greetings[fs.altIdx] = val;
                markCardFieldDirty(sess.card, 'alternate_greetings');
            } else if (fs.kind === 'imagePrompt') {
                sess.card.imagePrompt = val;
                markCardFieldDirty(sess.card, 'imagePrompt');
            } else if (fs.kind === 'intake' && fs.field) {
                sess.intake[fs.field] = val;
                syncLiveIntakeIndicatorsInDom(win, sess);
            } else if (fs.kind === 'gachaPref' && fs.field) {
                if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
                if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
                sess.gacha.wishPrefs[fs.field] = val;
            } else if (fs.kind === 'gacha' && fs.field) {
                if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
                sess.gacha[fs.field] = val;
            } else if (fs.kind === 'tinder' && fs.field) {
                sess.tinder[fs.field] = val;
            } else if (fs.kind === 'blitz' && fs.field) {
                sess.blitz[fs.field] = val;
            } else if (fs.kind === 'blitzAns') {
                if (sess.blitz?.questions?.[Number(fs.field)]) {
                    sess.blitz.questions[Number(fs.field)].answer = val;
                }
            } else if (fs.kind === 'auAns') {
                if (sess.rework?.questions?.[Number(fs.field)]) {
                    sess.rework.questions[Number(fs.field)].answer = val;
                }
            } else if (fs.kind === 'conceptAns') {
                if (sess.conceptLab?.questions?.[Number(fs.field)]) {
                    sess.conceptLab.questions[Number(fs.field)].answer = val;
                }
            } else if (fs.kind === 'photoLab' && fs.field) {
                if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
                sess.photoLab[fs.field] = val;
            } else if (fs.kind === 'musicLab' && fs.field) {
                if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
                sess.musicLab[fs.field] = val;
            } else if (fs.kind === 'conceptLab' && fs.field) {
                if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
                sess.conceptLab[fs.field] = val;
            } else if (fs.kind === 'arch' && fs.field) {
                sess.architect[fs.field] = val;
            } else if (fs.kind === 'rework' && fs.field) {
                sess.rework[fs.field] = val;
            } else if (fs.kind === 'promptVault' && fs.field) {
                if (!Array.isArray(cfg.promptVaultItems)) cfg.promptVaultItems = [];
                const pvHit = cfg.promptVaultItems.find((x) => x.id === fs.field);
                if (pvHit) {
                    pvHit.text = val;
                    pvHit.updatedAt = Date.now();
                    setActivePromptVaultConfig(cfg.promptVaultEnabled !== false, cfg.promptVaultItems);
                }
            } else if (fs.field) {
                sess.card[fs.field] = val;
                markCardFieldDirty(sess.card, fs.field);
                const subNode = win.querySelector(`[data-pcard-sub="${fs.field}"]`);
                if (subNode) subNode.textContent = summarizeProfileFieldSub(val);
            }
            const cntNode = win.querySelector('#nmf-fs-live-counter');
            if (cntNode) {
                cntNode.textContent = formatCounterStat(val, cfg);
            }
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.card) {
            const field = el.dataset.card;
            sess.card[field] = el.value;
            markCardFieldDirty(sess.card, field);
            const subNode = win.querySelector(`[data-pcard-sub="${field}"]`);
            if (subNode && field !== 'creator_notes') {
                subNode.textContent = summarizeProfileFieldSub(el.value);
            }
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.altIdx !== undefined) {
            const idx = Number(el.dataset.altIdx);
            if (Array.isArray(sess.card.alternate_greetings)) {
                sess.card.alternate_greetings[idx] = el.value;
                markCardFieldDirty(sess.card, 'alternate_greetings');
                const subNode = win.querySelector('[data-pcard-sub="alternate_greetings"]');
                if (subNode) {
                    const alts = sess.card.alternate_greetings;
                    subNode.textContent = tx(
                        `Сцен: ${alts.length} · ${formatCounterStat(alts.join(' '), cfg, { compact: true })}`,
                        `Scenes: ${alts.length} · ${formatCounterStat(alts.join(' '), cfg, { compact: true })}`,
                    );
                }
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.scenePhoto) {
            const key = el.dataset.scenePhoto;
            if (key === 'note') {
                state.scenePhotoNote = el.value;
                return;
            }
        }
        if (el.dataset.vaultMusicTitle !== undefined) {
            const sIdx = Number(el.dataset.vaultMusicTitle);
            if (Array.isArray(cfg.savedAudioVibes) && cfg.savedAudioVibes[sIdx]) {
                cfg.savedAudioVibes[sIdx].title = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.vaultMusicText !== undefined) {
            const sIdx = Number(el.dataset.vaultMusicText);
            if (Array.isArray(cfg.savedAudioVibes) && cfg.savedAudioVibes[sIdx]) {
                cfg.savedAudioVibes[sIdx].vibeText = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.auAns !== undefined) {
            const idx = Number(el.dataset.auAns);
            if (Array.isArray(sess.rework?.questions) && sess.rework.questions[idx]) {
                sess.rework.questions[idx].answer = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.cropRange && state.cropModalInfo) {
            const rk = el.dataset.cropRange;
            if (rk === 'zoom') state.cropModalInfo.zoom = Math.max(1, Math.min(3, Number(el.value) / 100));
            else if (rk === 'panX') state.cropModalInfo.panX = Math.max(0, Math.min(100, Number(el.value)));
            else if (rk === 'panY') state.cropModalInfo.panY = Math.max(0, Math.min(100, Number(el.value)));
            syncLiveCropperDom();
            return;
        }
        if (el.dataset.csmDraft) {
            if (!state.customStoryModeDraft) {
                state.customStoryModeDraft = { openScope: 'intake', editId: '', name: '', prompt: '' };
            }
            state.customStoryModeDraft[el.dataset.csmDraft] = el.value;
            return;
        }
        if (el.dataset.gachaPref) {
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
            const gpk = el.dataset.gachaPref;
            sess.gacha.wishPrefs[gpk] = el.value;
            if (['fandomOrWorld', 'hardBans'].includes(gpk)) {
                refreshLiveTagAssistBoxInDom(win, `gachaPref_${gpk}`, el.value, sess, getSettings());
            }
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.artRefineInput) {
            state.artRefineHint = el.value;
            return;
        }
        if (el.dataset.cardRefinePrompt) {
            state.cardRefinePrompt = el.value;
            return;
        }
        if (el.dataset.gacha) {
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            const gk = el.dataset.gacha;
            sess.gacha[gk] = el.value;
            scheduleSaveSettings();
            if (gk === 'tagsInput') {
                withPreservedForgeScroll(el, () => {
                    const liveTags = parseGachaPlusTags(el.value);
                    const valid = liveTags.length >= 3 && liveTags.length <= 10;
                    const cntEl = document.getElementById('nmf-gacha-tag-counter');
                    if (cntEl) {
                        cntEl.textContent = `${liveTags.length} / 10`;
                        cntEl.style.color = valid ? 'var(--nmf-accent)' : 'var(--nmf-accent-2)';
                    }
                    const chipsBox = document.getElementById('nmf-gacha-live-chips');
                    if (chipsBox) {
                        chipsBox.innerHTML = liveTags.length > 0
                            ? liveTags.map((t, idx) => `<span class="nmf-plus-tag-chip"><span style="color:var(--nmf-accent)">+</span>${esc(t)}<button type="button" style="background:none;border:none;color:var(--nmf-text-muted);cursor:pointer;padding:0 0 0 3px;font-weight:700" data-act="gacha-remove-tag" data-idx="${idx}" title="Убрать тег">×</button></span>`).join('')
                            : `<button type="button" class="nmf-chip" data-act="gacha-preset-tags" data-tags="босс синдиката + шрам + сухая ирония + ночной мегаполис">Пример: Мафия</button>
                               <button type="button" class="nmf-chip" data-act="gacha-preset-tags" data-tags="паладин-отступник + серебряный клинок + клятва + пепел">Пример: Дарк-фэнтези</button>
                               <button type="button" class="nmf-chip" data-act="gacha-preset-tags" data-tags="нейрохирург + бессонница + острый ум + закрытая клиника">Пример: Драма</button>`;
                    }
                    const b1 = document.getElementById('nmf-wish-btn-1');
                    if (b1) b1.disabled = Boolean(state.busy || sess.frozen || !valid || b1.dataset.canpull !== '1');
                    const b3 = document.getElementById('nmf-wish-btn-3');
                    if (b3) b3.disabled = Boolean(state.busy || sess.frozen || !valid || b3.dataset.canpull !== '1');
                    refreshLiveTagAssistBoxInDom(win, 'gacha_tagsInput', el.value, sess, getSettings());
                });
            }
            return;
        }
        if (el.dataset.artrefDesc) {
            if (!sess.artRefCustom) sess.artRefCustom = { avatarId: '', avatarDataUrl: '', description: '' };
            sess.artRefCustom.description = el.value;
            saveSettings();
            return;
        }
        if (el.id === 'nmf-lightbox-appearance' && state.lightboxInfo) {
            state.lightboxInfo.appearance = el.value;
            return;
        }
        if (el.id === 'nmf-lightbox-prompt' && state.lightboxInfo) {
            state.lightboxInfo.imagePrompt = el.value;
            return;
        }
        if (el.dataset.builtinTplInstr) {
            const cfg = getSettings();
            const fmtId = el.dataset.builtinTplInstr;
            if (!cfg.builtinPromptOverrides || typeof cfg.builtinPromptOverrides !== 'object') {
                cfg.builtinPromptOverrides = { formats: {}, storyModes: {}, greetingStyles: {} };
            }
            if (!cfg.builtinPromptOverrides.formats) cfg.builtinPromptOverrides.formats = {};
            const defInstr = getBuiltinFormatDefaultInstructions(fmtId);
            const nextVal = String(el.value || '').trim();
            if (!nextVal || nextVal === defInstr.trim()) {
                delete cfg.builtinPromptOverrides.formats[fmtId];
            } else {
                cfg.builtinPromptOverrides.formats[fmtId] = el.value;
            }
            cfg.builtinPromptOverrides = setActiveBuiltinPromptOverrides(cfg.builtinPromptOverrides);
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.builtinGstylePrompt) {
            const cfg = getSettings();
            const stId = el.dataset.builtinGstylePrompt;
            if (!cfg.builtinPromptOverrides || typeof cfg.builtinPromptOverrides !== 'object') {
                cfg.builtinPromptOverrides = { formats: {}, storyModes: {}, greetingStyles: {} };
            }
            if (!cfg.builtinPromptOverrides.greetingStyles) cfg.builtinPromptOverrides.greetingStyles = {};
            const defPr = getBuiltinGreetingStyleDefaultPrompt(stId);
            const nextVal = String(el.value || '').trim();
            if (!nextVal || nextVal === defPr.trim()) {
                delete cfg.builtinPromptOverrides.greetingStyles[stId];
            } else {
                cfg.builtinPromptOverrides.greetingStyles[stId] = el.value;
            }
            cfg.builtinPromptOverrides = setActiveBuiltinPromptOverrides(cfg.builtinPromptOverrides);
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.prebuildWishes) {
            if (state.preBuildModal) {
                state.preBuildModal.wishes = el.value;
            }
            return;
        }
        if (el.dataset.gachaBanDraft) {
            if (state.gachaBanModal) {
                state.gachaBanModal.draft = el.value;
            }
            return;
        }
        if (el.dataset.altarStageField) {
            const stg = state.altarArtStageModal;
            const fk = el.dataset.altarStageField;
            if (stg?.card && (fk === 'appearance' || fk === 'imagePrompt')) {
                stg.card[fk] = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.prebuildCustomWords && sess) {
            sess.intake.customWords = Math.max(100, Math.min(4000, Number(el.value) || 800));
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.customTplField) {
            const cfg = getSettings();
            const fmtId = el.dataset.fmt || '';
            const hit = (cfg.customCardFormats || []).find((f) => f.id === fmtId);
            if (hit) {
                hit[el.dataset.customTplField] = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.newTpl) {
            if (!state.newTplDraft) state.newTplDraft = { shortBtn: '', desc: '', instructions: '' };
            state.newTplDraft[el.dataset.newTpl] = el.value;
            return;
        }
        if (el.dataset.tplRosterFilter) {
            state.tplExtractFilter = el.value;
            const selEl = typeof win.querySelector === 'function' ? win.querySelector('select[data-tpl-extract-avatar="1"]') : null;
            if (selEl) {
                const q = String(el.value || '').trim().toLowerCase();
                const allChars = Array.isArray(state.rosterChars) ? state.rosterChars : [];
                const filtered = q
                    ? allChars.filter((c) => String(c.name || '').toLowerCase().includes(q) || String(c.avatar || '').toLowerCase().includes(q))
                    : allChars;
                selEl.innerHTML = `<option value="">${esc(tx('— Выберите карточку из списка Таверны —', '— Choose a character from Tavern —'))}</option>`
                    + filtered.slice(0, 250).map((c) => `<option value="${esc(c.avatar)}" ${state.tplExtractAvatar === c.avatar ? 'selected' : ''}>${esc(c.name)} (${esc(c.avatar)})</option>`).join('');
            }
            return;
        }
        if (el.dataset.tplExtractHint) {
            state.tplExtractHint = el.value;
            return;
        }
        if (el.dataset.photoLab && sess) {
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            sess.photoLab[el.dataset.photoLab] = el.value;
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.conceptAppendBrief !== undefined) {
            state.conceptAppendBrief = el.value;
            return;
        }
        if (el.dataset.concept && sess) {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab[el.dataset.concept] = el.value;
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.conceptSingle && sess) {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab.singleSheet[el.dataset.conceptSingle] = el.value;
            upsertConceptVaultEntry(sess);
            scheduleSaveSettings();
            return;
        }
        if (el.dataset.conceptQAns !== undefined && sess) {
            const qIdx = Number(el.dataset.conceptQAns);
            if (Array.isArray(sess.conceptLab?.questions) && sess.conceptLab.questions[qIdx]) {
                sess.conceptLab.questions[qIdx].answer = el.value;
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.conceptFrameTitle !== undefined && sess) {
            const fIdx = Number(el.dataset.conceptFrameTitle);
            if (sess.conceptLab?.seriesFrames?.[fIdx]) {
                sess.conceptLab.seriesFrames[fIdx].title = el.value;
                upsertConceptVaultEntry(sess);
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.conceptFrameCap !== undefined && sess) {
            const fIdx = Number(el.dataset.conceptFrameCap);
            if (sess.conceptLab?.seriesFrames?.[fIdx]) {
                sess.conceptLab.seriesFrames[fIdx].caption = el.value;
                upsertConceptVaultEntry(sess);
                scheduleSaveSettings();
            }
            return;
        }
        if (el.dataset.conceptFramePrompt !== undefined && sess) {
            const fIdx = Number(el.dataset.conceptFramePrompt);
            if (sess.conceptLab?.seriesFrames?.[fIdx]) {
                sess.conceptLab.seriesFrames[fIdx].visualPrompt = el.value;
                upsertConceptVaultEntry(sess);
                scheduleSaveSettings();
            }
            return;
        }
    });

    win.addEventListener('change', async (e) => {
        const el = e.target;
        const cfg = getSettings();
        const sess = getActiveSession();

        if (el.dataset.gachaNum && sess) {
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            const gnk = el.dataset.gachaNum;
            if (gnk === 'previousPullsCount') {
                sess.gacha.previousPullsCount = Math.max(3, Math.min(10, Math.round(Number(el.value) || 5)));
            }
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.prebuildFormat && sess) {
            const nextFmtId = String(el.value || 'dossier_19').trim();
            if (state.preBuildModal) {
                state.preBuildModal.selectedFormatId = nextFmtId;
            }
            sess.intake.cardFormat = nextFmtId;
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.prebuildWordBudget && sess) {
            sess.intake.wordBudgetId = String(el.value || '600').trim();
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.card && sess) {
            const field = el.dataset.card;
            sess.card[field] = el.value;
            markCardFieldDirty(sess.card, field);
            saveSettings();
            if (el.tagName === 'SELECT') {
                renderWindow();
            }
            return;
        }
        if (el.dataset.styleProfDraft === 'makeDefault') {
            state.styleProfileMakeDefault = Boolean(el.checked);
            return;
        }
        if (el.dataset.styleProfileSelect && sess) {
            const chosenId = String(el.value || '').trim();
            state.styleProfileDraftMode = '';
            if (!chosenId) {
                sess.intake.activeStyleProfileId = '';
                saveSettings();
                renderWindow();
                return;
            }
            const found = (cfg.styleProfiles || []).find((p) => p.id === chosenId);
            if (found) {
                applyStyleProfileToIntake(sess.intake, found, cfg);
                syncExtSettingsPanel();
                saveSettings();
                notifySuccessToast(tx(`Применён профиль «${found.name}»!`, `Applied profile "${found.name}"!`));
                renderWindow();
            }
            return;
        }
        if (el.id === 'nmf-profile-tavern-select') {
            state.profilePickAvatar = el.value || '';
            return;
        }
        if (el.dataset.altLangIdx !== undefined && sess) {
            const idx = Number(el.dataset.altLangIdx);
            if (!Array.isArray(sess.intake.altGreetingLangs)) sess.intake.altGreetingLangs = [];
            if (el.value === '__custom__') {
                sess.intake.altGreetingLangs[idx] = 'Español';
                saveSettings();
                renderWindow();
                return;
            }
            sess.intake.altGreetingLangs[idx] = el.value || 'same_as_card';
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.cardLangPreset && sess) {
            if (el.value === '__custom__') {
                sess.intake.cardLanguage = '__custom__';
                if (!sess.intake.cardLanguageCustom) sess.intake.cardLanguageCustom = 'Свой язык';
            } else {
                sess.intake.cardLanguage = el.value;
            }
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.fmLangPreset && sess) {
            if (el.value === '__custom__') {
                sess.intake.firstMesLanguage = '__custom__';
                if (!sess.intake.firstMesLanguageCustom) sess.intake.firstMesLanguageCustom = 'Свой язык';
            } else {
                sess.intake.firstMesLanguage = el.value;
            }
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.intakeLorebookSelect && sess) {
            const nextBook = String(el.value || '').trim();
            sess.intake.lorebookName = nextBook;
            state.intakeLorebookSearchQuery = '';
            state.intakeLorebookSpoilerOpen = true;
            if (nextBook) {
                sess.intake.lorebookEnabled = true;
                const cachedCat = getIntakeLorebookCatalog(nextBook);
                if (Array.isArray(cachedCat)) {
                    syncIntakeLorebookDefaultSelection(sess.intake, cachedCat);
                    saveSettings();
                    renderWindow();
                } else {
                    state.intakeLorebookLoadingBook = nextBook;
                    saveSettings();
                    renderWindow();
                    ensureSessionIntakeLorebookLoaded(sess).then(() => renderWindow()).catch(() => {});
                }
            } else {
                sess.intake.lorebookEnabled = false;
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (el.dataset.intake && sess) {
            const k = el.dataset.intake;
            const nextVal = el.type === 'number' ? Number(el.value) : el.value;
            sess.intake[k] = nextVal;
            if (k === 'originType') {
                if (el.value === 'world_sandbox') {
                    sess.intake.cardFormat = 'world_sandbox';
                    if (sess.intake.greetingStyle === 'rpg_hud') sess.intake.greetingStyle = 'fanfic';
                    if (sess.intake.greetingPov === 'second_gm') sess.intake.greetingPov = 'third';
                } else if (el.value === 'rpg_gm') {
                    sess.intake.cardFormat = 'rpg_gm_engine';
                    sess.intake.greetingStyle = 'rpg_hud';
                    sess.intake.greetingPov = 'second_gm';
                } else if (el.value === 'duo_group') {
                    sess.intake.cardFormat = 'cast_hub';
                    if (sess.intake.greetingStyle === 'rpg_hud') sess.intake.greetingStyle = 'fanfic';
                    if (sess.intake.greetingPov === 'second_gm') sess.intake.greetingPov = 'third';
                } else {
                    if (['world_sandbox', 'rpg_gm_engine', 'cast_hub'].includes(sess.intake.cardFormat)) {
                        sess.intake.cardFormat = 'dossier_19';
                    }
                    if (sess.intake.greetingStyle === 'rpg_hud') sess.intake.greetingStyle = 'fanfic';
                    if (sess.intake.greetingPov === 'second_gm') sess.intake.greetingPov = 'third';
                }
            }
            saveSettings();
            syncLiveIntakeIndicatorsInDom(win, sess);
            if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') {
                renderWindow();
            }
            return;
        }
        if (el.dataset.tinder && sess) {
            const k = el.dataset.tinder;
            sess.tinder[k] = (el.type === 'number' || k === 'batchSize' || k === 'passedAntiMatchesCount')
                ? Number(el.value)
                : el.value;
            saveSettings();
            if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') {
                renderWindow();
            }
            return;
        }
        if (el.dataset.rework && sess) {
            const rk = el.dataset.rework;
            const prevAvatar = sess.rework.sourceAvatar;
            sess.rework[rk] = el.value;
            if (rk === 'sourceAvatar' && el.value !== prevAvatar) {
                sess.rework.questions = [];
            }
            saveSettings();
            if (el.tagName === 'SELECT') {
                renderWindow();
            }
            return;
        }
        if (el.dataset.gacha && sess) {
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            sess.gacha[el.dataset.gacha] = el.value;
            saveSettings();
            if (el.tagName === 'SELECT') {
                renderWindow();
            }
            return;
        }
        if (el.dataset.storyModeSingle && sess) {
            const scope = el.dataset.storyModeSingle === 'gacha' ? 'gacha' : 'intake';
            const holder = getStoryModeTargetContainer(sess, scope);
            const chosen = String(el.value || 'ai_free').trim() || 'ai_free';
            holder.storyModeCombo = false;
            holder.storyModes = [chosen];
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.gachaPref && sess) {
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
            const pk = el.dataset.gachaPref;
            sess.gacha.wishPrefs[pk] = el.value;
            saveSettings();
            if (['targetType', 'userGender', 'targetGender', 'rating'].includes(pk)) {
                renderWindow();
            }
            return;
        }
        if (el.dataset.gridSort) {
            state.gridSortMode = el.value;
            renderWindow();
            return;
        }
        if (el.dataset.cardRefineScope) {
            state.cardRefineScope = el.value || 'auto';
            renderWindow();
            return;
        }
        if (el.dataset.blitzCand && sess) {
            const pickedRef = el.value || '__none__';
            sess.blitz.selectedCandidateRef = pickedRef;
            if (pickedRef && pickedRef !== '__none__') {
                if (pickedRef.startsWith('gacha:') && sess.blitz.sourceMode === 'story') {
                    sess.blitz.sourceMode = 'gacha';
                    sess.blitz.useTinderContext = false;
                    sess.blitz.useGachaContext = true;
                } else if ((pickedRef.startsWith('liked:') || pickedRef.startsWith('queue:')) && sess.blitz.sourceMode === 'gacha') {
                    sess.blitz.sourceMode = 'story';
                    sess.blitz.useTinderContext = true;
                    sess.blitz.useGachaContext = false;
                } else if (!['story', 'gacha', 'none'].includes(sess.blitz.sourceMode)) {
                    sess.blitz.sourceMode = pickedRef.startsWith('gacha:') ? 'gacha' : 'story';
                }
            }
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.nmfSiModel && el.tagName === 'SELECT') {
            const nextModel = String(el.value || '').trim();
            if (nextModel) {
                const res = setSillyImagesProfileModel(nextModel, cfg.imageSource, cfg.imageProfileId);
                if (res.ok) {
                    const nextAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                    cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio || 'native', nextAspectInfo.supportedIds);
                    saveSettings();
                } else {
                    notifyToast(res.reason || 'Failed to update model.', true);
                }
            }
            renderWindow();
            return;
        }
        if (el.dataset.cfgLive && el.tagName === 'SELECT') {
            cfg[el.dataset.cfgLive] = el.value;
            if (el.dataset.cfgLive === 'imageProfileId' || el.dataset.cfgLive === 'imageSource') {
                state.siModelManualOpen = false;
                const nextAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio || 'native', nextAspectInfo.supportedIds);
            }
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.tplExtractAvatar) {
            state.tplExtractAvatar = el.value || '';
            state.tplExtractUploadedCard = null;
            return;
        }
        if (el.dataset.musicLab === 'linkedCandidateRef' && sess) {
            if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
            sess.musicLab.linkedCandidateRef = el.value || '__none__';
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.photoPickSavedMusic && sess) {
            const sIdx = Number(el.value);
            const sv = Number.isFinite(sIdx) ? cfg.savedAudioVibes?.[sIdx] : null;
            if (sv) {
                if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
                sess.photoLab.attachedMusic = {
                    id: sv.id,
                    title: sv.title,
                    text: sv.vibeText,
                    audioUrl: sv.audioUrl || '',
                    audioMediaId: sv.audioMediaId || '',
                };
                saveSettings();
                notifySuccessToast(tx(`Песня «${sv.title}» прикреплена к образу!`, `"${sv.title}" attached to image!`));
                renderWindow();
            }
            return;
        }
        if (el.dataset.musicPickSavedToDesk && sess) {
            const sIdx = Number(el.value);
            const sv = Number.isFinite(sIdx) ? cfg.savedAudioVibes?.[sIdx] : null;
            if (sv) {
                if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
                if ((sess.musicLab.tracks || []).length < 8) {
                    sess.musicLab.tracks.push({
                        id: sv.id || `avibe_${Date.now().toString(36)}`,
                        title: sv.title,
                        vibeText: sv.vibeText,
                        audioUrl: sv.audioUrl || '',
                        audioMediaId: sv.audioMediaId || '',
                        createdAt: Date.now(),
                    });
                    saveSettings();
                    renderWindow();
                }
            }
            return;
        }
        if (el.dataset.vaultMusicTarget) {
            const vid = String(el.dataset.vaultMusicTarget || '');
            if (!state.musicAttachTargetMap) state.musicAttachTargetMap = {};
            state.musicAttachTargetMap[vid] = el.value || '';
            return;
        }
        if (el.dataset.scenePhoto) {
            const k = el.dataset.scenePhoto;
            if (k === 'sourceKey') state.scenePhotoSourceKey = el.value || 'card_avatar';
            if (k === 'targetField') state.scenePhotoTargetField = el.value || 'first_mes';
            renderWindow();
            return;
        }
        if (el.dataset.gachaAscend && sess?.gacha) {
            const kind = el.dataset.gachaAscend;
            if (kind === 'target') {
                const tid = String(el.value || '');
                sess.gacha.ascendTargetId = tid;
                sess.gacha.ascendSacrificeIds = (sess.gacha.ascendSacrificeIds || []).filter((id) => id !== tid);
            } else if (kind === 'addSacrifice') {
                const sid = String(el.value || '');
                if (sid && sid !== sess.gacha.ascendTargetId) {
                    if (!Array.isArray(sess.gacha.ascendSacrificeIds)) sess.gacha.ascendSacrificeIds = [];
                    if (!sess.gacha.ascendSacrificeIds.includes(sid)) {
                        sess.gacha.ascendSacrificeIds.push(sid);
                    }
                }
            }
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.conceptCand && sess) {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            const nextRef = el.value || '__none__';
            if (nextRef !== '__none__') {
                const existingVault = (sess.conceptLab.vault || []).find((v) => v.sourceRef === nextRef);
                if (existingVault) {
                    loadConceptVaultItemIntoWorkspace(sess, existingVault);
                } else {
                    resetConceptLabDesk(sess);
                    sess.conceptLab.linkedCandidateRef = nextRef;
                    const hit = resolveConceptSeedCandidate(sess);
                    if (hit?.entity) {
                        const seedUrl = resolveEntityAvatarUrl(hit.entity);
                        if (seedUrl) {
                            await assignEntityMediaWithFallback(sess.conceptLab.anchorPhoto, seedUrl, '');
                            sess.conceptLab.anchorMode = 'upload';
                        } else if (hit.entity.imagePrompt || hit.entity.appearance) {
                            sess.conceptLab.anchorMode = 'generate';
                            sess.conceptLab.anchorPrompt = hit.entity.imagePrompt || hit.entity.appearance || '';
                        }
                    }
                }
            } else {
                resetConceptLabDesk(sess);
            }
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.concept && sess) {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab[el.dataset.concept] = el.value;
            saveSettings();
            if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') {
                renderWindow();
            }
            return;
        }
        if (el.dataset.conceptFrameAspect !== undefined && sess) {
            const fIdx = Number(el.dataset.conceptFrameAspect);
            if (sess.conceptLab?.seriesFrames?.[fIdx]) {
                sess.conceptLab.seriesFrames[fIdx].aspectRatio = el.value;
                saveSettings();
            }
            return;
        }
        if (el.dataset.langPreset && sess) {
            const field = el.dataset.langPreset;
            const prevScenario = field === 'userLanguage' ? resolveSimpleLangScenarioId(sess.intake) : '';
            if (el.value === '__custom__') {
                sess.intake[field] = 'Свой язык';
            } else {
                sess.intake[field] = el.value;
            }
            if (field === 'userLanguage' && prevScenario === 'all_my_lang') {
                sess.intake.cardLanguage = sess.intake.userLanguage;
            }
            saveSettings();
            renderWindow();
            return;
        }
        if (el.dataset.trPreset) {
            state.translateTargetLang = el.value === '__custom__' ? 'Свой язык' : el.value;
            renderWindow();
            return;
        }
        if (el.dataset.cfg) {
            cfg[el.dataset.cfg] = el.value;
            if (el.dataset.cfg === 'imageSource') {
                cfg.imageProfileId = '';
                cfg.imageStyleId = '';
            }
            if (el.dataset.cfg === 'imageSource' || el.dataset.cfg === 'imageProfileId') {
                state.siModelManualOpen = false;
                const nextAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio || 'native', nextAspectInfo.supportedIds);
            }
            saveSettings();
            if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') {
                renderWindow();
            }
            syncExtSettingsPanel();
            return;
        }
        if (el.id === 'nmf-custom-ref-upload' && el.files?.[0] && sess) {
            try {
                if (!sess.artRefCustom) sess.artRefCustom = { avatarId: '', avatarDataUrl: '', description: '' };
                const rawRefDataUrl = await readLosslessImageFileAsDataUrl(el.files[0]);
                await assignEntityMediaWithFallback(sess.artRefCustom, rawRefDataUrl, sess.artRefCustom.avatarId || '');
                saveSettings();
                notifyToast('Референс внешности загружен.');
                renderWindow();
            } catch (err) {
                notifyToast('Не удалось загрузить референс: ' + err.message, true);
            } finally {
                el.value = '';
            }
            return;
        }
        if (el.id === 'nmf-cand-photo-upload' && el.files?.[0] && sess && state.candUploadTarget) {
            try {
                const { pool, idx } = state.candUploadTarget;
                const cand = resolveEntityFromPoolRef(sess, pool, idx);
                if (cand) {
                    const rawDataUrl = await readLosslessImageFileAsDataUrl(el.files[0]);
                    cand.originalAvatarId = '';
                    cand.croppedAspect = '';
                    const dims = await probeImageDimensionsFromDataUrl(rawDataUrl);
                    if (dims.w && dims.h) cand.artNaturalRatio = dims.w / dims.h;
                    state.artErrors.delete(cand.id);
                    state.unseenArtIds.delete(String(cand.id));
                    await assignEntityMediaWithFallback(cand, rawDataUrl, cand.avatarId || '');
                    saveSettings();
                    notifySuccessToast(tx(`Свой арт прикреплён к «${cand.name}»!`, `Custom art attached to "${cand.name}"!`));
                }
                renderWindow();
            } catch (err) {
                notifyToast('Не удалось прочитать файл: ' + err.message, true);
            } finally {
                state.candUploadTarget = null;
                el.value = '';
            }
            return;
        }
        if (el.id === 'nmf-avatar-upload' && el.files?.[0] && sess) {
            try {
                const rawLosslessDataUrl = await readLosslessImageFileAsDataUrl(el.files[0]);
                sess.card.originalAvatarId = '';
                sess.card.croppedAspect = '';
                const upDims = await probeImageDimensionsFromDataUrl(rawLosslessDataUrl);
                if (upDims.w && upDims.h) sess.card.artNaturalRatio = upDims.w / upDims.h;
                state.editorArtError = '';
                state.unseenArtIds.delete(sess.id + ':' + sess.activeCardSlot);
                const mediaRes = await assignEntityMediaWithFallback(sess.card, rawLosslessDataUrl, sess.card.avatarId || '');
                sess.card.avatarDirty = true;
                saveSettings();
                if (!mediaRes.durable) {
                    notifyToast('IndexedDB недоступна: фото удержано в резервном буфере — рекомендуем экспортировать PNG.', true);
                } else {
                    notifyToast('Изображение прикреплено.');
                }
                renderWindow();
            } catch (err) {
                notifyToast('Не удалось прочитать файл: ' + err.message, true);
            } finally {
                el.value = '';
            }
            return;
        }
        if ((el.id === 'nmf-music-lab-upload' || el.id === 'nmf-photo-music-upload' || el.id === 'nmf-music-vault-upload') && el.files?.[0] && sess) {
            const uploadSourceId = el.id;
            const pickedFile = el.files[0];
            el.value = '';
            if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
            if (uploadSourceId === 'nmf-music-lab-upload' && (sess.musicLab.tracks || []).length >= 8) {
                notifyToast(tx('На музыкальном столе уже 8 треков — уберите один перед загрузкой нового.', 'Music desk already holds 8 tracks — remove one before uploading another.'), true);
                return;
            }
            const rawTrackTitle = String(pickedFile.name || tx('Трек', 'Track')).replace(/\.[a-z0-9]{2,5}$/i, '').trim() || tx('Трек', 'Track');
            try {
                const audioDataUrl = await readAudioFileAsCanonicalDataUrl(pickedFile);
                await withBusy(
                    tx(`ИИ слушает «${rawTrackTitle}» и раскрывает смысл песни...`, `AI listening to "${rawTrackTitle}" & unpacking song meaning...`),
                    async (signal) => {
                        const [audioMediaId, diskAudioUrl] = await Promise.all([
                            saveAudioDataUrl(audioDataUrl),
                            uploadAudioDataUrlToTavernDisk(audioDataUrl, rawTrackTitle),
                        ]);
                        const req = buildAudioVibeExtractionRequest(sess, rawTrackTitle, cfg.transportMode);
                        const raw = await runLlmGeneration({
                            ...req,
                            transportMode: cfg.transportMode,
                            presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                            stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                            audioDataUrls: [audioDataUrl],
                            signal,
                        });
                        const snap = parseAudioVibeExtractionResponse(raw, rawTrackTitle);
                        if (diskAudioUrl) snap.audioUrl = diskAudioUrl;
                        if (audioMediaId) snap.audioMediaId = audioMediaId;

                        // Automatically save to visual Music Vault so user can replay anytime
                        if (!Array.isArray(cfg.savedAudioVibes)) cfg.savedAudioVibes = [];
                        cfg.savedAudioVibes.unshift({
                            id: snap.id,
                            title: snap.title,
                            vibeText: snap.vibeText,
                            ...(snap.audioUrl ? { audioUrl: snap.audioUrl } : {}),
                            ...(snap.audioMediaId ? { audioMediaId: snap.audioMediaId } : {}),
                            createdAt: Date.now(),
                        });
                        if (cfg.savedAudioVibes.length > 80) cfg.savedAudioVibes.length = 80;

                        if (uploadSourceId === 'nmf-photo-music-upload') {
                            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
                            sess.photoLab.attachedMusic = {
                                id: snap.id,
                                title: snap.title,
                                text: snap.vibeText,
                                ...(snap.audioUrl ? { audioUrl: snap.audioUrl } : {}),
                                ...(snap.audioMediaId ? { audioMediaId: snap.audioMediaId } : {}),
                            };
                        } else if (uploadSourceId === 'nmf-music-lab-upload') {
                            if (!Array.isArray(sess.musicLab.tracks)) sess.musicLab.tracks = [];
                            sess.musicLab.tracks.push(snap);
                        }
                        saveSettings();
                        notifySuccessToast(tx(`Смысл песни «${snap.title}» раскрыт и сохранён в Хранилище музыки!`, `Meaning of "${snap.title}" captured & saved to Music Vault!`));
                    },
                    { taskType: 'llm', cancellable: true },
                );
            } catch (err) {
                notifyToast(err?.message || String(err), true);
            }
            renderWindow();
            return;
        }
        if (el.id === 'nmf-scene-photo-upload' && el.files?.[0] && sess) {
            try {
                const rawDataUrl = await readLosslessImageFileAsDataUrl(el.files[0]);
                state.scenePhotoCustomDataUrl = rawDataUrl;
                state.scenePhotoSourceKey = 'custom_upload';
                state.scenePhotoTab = 'ready';
                notifySuccessToast(tx('Фото выбрано для вставки в сцену!', 'Photo selected for opening scene!'));
                renderWindow();
            } catch (err) {
                notifyToast('Не удалось прочитать фото: ' + err.message, true);
            } finally {
                el.value = '';
            }
            return;
        }
        if (el.id === 'nmf-photo-lab-upload' && el.files?.[0] && sess) {
            try {
                if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
                const rawDataUrl = await readLosslessImageFileAsDataUrl(el.files[0]);
                await assignEntityMediaWithFallback(sess.photoLab.photo, rawDataUrl, sess.photoLab.photo.avatarId || '');
                saveSettings();
                notifySuccessToast(tx('Фото прикреплено без сжатия!', 'Photo attached losslessly!'));
                renderWindow();
            } catch (err) {
                notifyToast('Не удалось прочитать фото: ' + err.message, true);
            } finally {
                el.value = '';
            }
            return;
        }
        if (el.id === 'nmf-concept-anchor-upload' && el.files?.[0] && sess) {
            try {
                if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
                const rawDataUrl = await readLosslessImageFileAsDataUrl(el.files[0]);
                await assignEntityMediaWithFallback(sess.conceptLab.anchorPhoto, rawDataUrl, sess.conceptLab.anchorPhoto.avatarId || '');
                saveSettings();
                notifySuccessToast(tx('Опорное фото Концепта прикреплено!', 'Anchor photo attached!'));
                renderWindow();
            } catch (err) {
                notifyToast('Не удалось прочитать опорное фото: ' + err.message, true);
            } finally {
                el.value = '';
            }
            return;
        }
        if (el.id === 'nmf-tag-lib-file-upload' && el.files?.[0]) {
            try {
                const file = el.files[0];
                const rawTxt = await file.text();
                const cfg = getSettings();
                const { nextLibrary, addedCount } = importTagsFromExternalText(rawTxt, cfg.userTagLibrary);
                cfg.userTagLibrary = nextLibrary;
                saveSettings();
                notifySuccessToast(tx(
                    `Загружено из файла: +${addedCount} новых тегов/сеттингов (всего в копилке: ${nextLibrary.length})!`,
                    `Imported +${addedCount} new tags/settings (total in library: ${nextLibrary.length})!`,
                ));
                renderWindow();
            } catch (err) {
                notifyToast(tx('Не удалось прочитать файл тегов: ', 'Failed to read tag file: ') + err.message, true);
            } finally {
                el.value = '';
            }
            return;
        }
        if (el.id === 'nmf-tpl-card-upload' && el.files?.[0]) {
            try {
                const file = el.files[0];
                let rawCardObj = null;
                if (file.name.toLowerCase().endsWith('.png') || file.type === 'image/png') {
                    const buf = new Uint8Array(await file.arrayBuffer());
                    rawCardObj = extractCharaJsonFromPng(buf);
                } else {
                    rawCardObj = JSON.parse(await file.text());
                }
                const cardState = createCardStateFromImportedJson(rawCardObj);
                state.tplExtractUploadedCard = cardState;
                state.tplExtractAvatar = '';
                notifySuccessToast(tx(`Карточка «${cardState.name}» прочитана для извлечения шаблона!`, `Card "${cardState.name}" loaded for template extraction!`));
                renderWindow();
            } catch (err) {
                notifyToast('Не удалось прочитать карточку: ' + err.message, true);
            } finally {
                el.value = '';
            }
            return;
        }
        if (el.id === 'nmf-json-import' && el.files?.[0] && sess) {
            try {
                const txt = await el.files[0].text();
                const obj = JSON.parse(txt);
                // Strictly resets sourceAvatarId, previous avatar, and previous imagePrompt! (fixes NMF-004 & NMF-003)
                assignCardIntoSessionSlot(sess, 'manual', createCardStateFromImportedJson(obj));
                state.lastOverwriteAlert = null;
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                saveSettings();
                notifyToast('JSON-карточка загружена как независимый черновик.');
                renderWindow();
            } catch (err) {
                notifyToast('Ошибка JSON: ' + err.message, true);
            } finally {
                el.value = '';
            }
        }
    });

    win.addEventListener('click', async (e) => {
        if (e.target?.id === 'nmf-intake-backdrop') {
            state.intakeSheetOpen = false;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-sessions-sheet-backdrop') {
            state.sessionsSheetOpen = false;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-cand-edit-backdrop') {
            state.editingCandRef = null;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-overwrite-backdrop') {
            state.overwriteConfirmInfo = null;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-settings-backdrop') {
            state.settingsModalOpen = false;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-guide-backdrop') {
            state.guideModalOpen = false;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-translate-backdrop') {
            state.translateModalOpen = false;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-help-pop-backdrop') {
            state.helpPopoverKey = '';
            return renderWindow();
        }
        if (e.target?.id === 'nmf-cand-dossier-backdrop') {
            state.viewingCandRef = null;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-cropper-backdrop') {
            if (!state.cropSaving) state.cropModalInfo = null;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-sacrifice-ritual-backdrop') {
            state.pendingSacrifice = null;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-fs-field-backdrop') {
            state.fullscreenFieldEditor = null;
            saveSettings();
            return renderWindow();
        }
        if (e.target?.id === 'nmf-post-save-backdrop') {
            state.postSavePromptInfo = null;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-req-log-backdrop') {
            state.reqInspectorOpen = false;
            return renderWindow();
        }
        if (e.target?.id === 'nmf-swipe-start-backdrop') {
            state.swipeStartModalOpen = false;
            saveSettings();
            return renderWindow();
        }
        if (e.target?.id === 'nmf-reject-pop-backdrop') {
            return;
        }

        const playerActBtn = e.target.closest?.('[data-player-act]');
        if (playerActBtn) {
            e.preventDefault();
            e.stopPropagation();
            const wrap = playerActBtn.closest('.nmf-custom-player');
            const audio = wrap?.querySelector?.('.nmf-raw-audio');
            if (!audio) return;
            const pAct = playerActBtn.dataset.playerAct;
            if (pAct === 'toggle-play') {
                if (audio.paused || audio.ended) {
                    win.querySelectorAll('.nmf-raw-audio').forEach((other) => {
                        if (other !== audio && !other.paused) other.pause();
                    });
                    audio.play().catch(() => {});
                } else {
                    audio.pause();
                }
                syncPlayerDom(wrap);
            } else if (pAct === 'toggle-mute') {
                audio.muted = !audio.muted;
                syncPlayerDom(wrap);
            }
            return;
        }

        const btn = e.target.closest('[data-act]');
        if (!btn) {
            if (state.openArtMenuKey) {
                state.openArtMenuKey = '';
                renderWindow();
            }
            return;
        }
        const act = btn.dataset.act;
        if (act === 'toggle-art-overlay-menu') {
            e.stopPropagation();
            const key = String(btn.dataset.menuKey || '').trim();
            state.openArtMenuKey = state.openArtMenuKey === key ? '' : key;
            return renderWindow();
        }
        if (state.openArtMenuKey) {
            state.openArtMenuKey = '';
        }
        const cfg = getSettings();
        const sess = getActiveSession();

        const needsLock = EXCLUSIVE_ASYNC_CLICK_ACTS.has(act);
        if (needsLock) {
            if (inFlightAsyncActs.has(act)) return;
            inFlightAsyncActs.add(act);
        }
        try {
            await handleStudioAndGachaClick({ e, win, btn, act, cfg, sess });
            await handleLabsAndCardsClick({ e, win, btn, act, cfg, sess });
        } finally {
            if (needsLock) inFlightAsyncActs.delete(act);
        }
    });

    win.addEventListener('toggle', (e) => {
        const det = e.target;
        if (!det || det.tagName !== 'DETAILS') return;
        if (det.dataset?.tagSpoiler) {
            if (!state.openTagSpoilers) state.openTagSpoilers = {};
            const sk = det.dataset.tagSpoiler;
            state.openTagSpoilers[sk] = Boolean(det.open);
            if (det.open) {
                const curSess = getActiveSession();
                const curCfg = getSettings();
                let curVal = '';
                if (sk === 'gacha_tagsInput') curVal = curSess?.gacha?.tagsInput || '';
                else if (sk === 'manual_ban') curVal = state.manualBanDraft || '';
                else if (sk === 'tinder_promptHint') curVal = curSess?.tinder?.promptHint || '';
                else if (sk.startsWith('gachaPref_')) curVal = curSess?.gacha?.wishPrefs?.[sk.slice(10)] || '';
                else if (sk.startsWith('intake_')) curVal = curSess?.intake?.[sk.slice(7)] || '';
                if (curSess) refreshLiveTagAssistBoxInDom(win, sk, curVal, curSess, curCfg);
            }
        } else if (det.dataset?.intakeCoreSpoiler) {
            state.intakeCoreSpoilerOpen = Boolean(det.open);
        } else if (det.dataset?.intakePrefsSpoiler) {
            state.intakePrefsSpoilerOpen = Boolean(det.open);
        } else if (det.dataset?.intakeLorebookSpoiler) {
            const nextOpen = Boolean(det.open);
            const curAttr = nextOpen ? '1' : '0';
            if (det.dataset.renderedOpen === curAttr) {
                return;
            }
            det.dataset.renderedOpen = curAttr;
            state.intakeLorebookSpoilerOpen = nextOpen;
            if (nextOpen) {
                const curSess = getActiveSession();
                const bookName = String(curSess?.intake?.lorebookName || '').trim();
                const needRoster = !state.worldRosterFetchedOnce
                    && (!Array.isArray(state.worldNames) || state.worldNames.length === 0);
                const needBook = Boolean(bookName)
                    && !Array.isArray(getIntakeLorebookCatalog(bookName))
                    && state.intakeLorebookLoadingBook !== bookName;
                if (needRoster || needBook) {
                    const tasks = [];
                    if (needRoster) tasks.push(refreshRosterData());
                    if (needBook) tasks.push(ensureSessionIntakeLorebookLoaded(curSess));
                    Promise.all(tasks).then(() => renderWindow()).catch(() => {});
                }
            }
        } else if (det.dataset?.homeLangStyleSpoiler) {
            state.homeLangStyleSpoilerOpen = Boolean(det.open);
        } else if (det.dataset?.gachaCoreSpoiler) {
            state.gachaCoreSpoilerOpen = Boolean(det.open);
        } else if (det.dataset?.musicDescUid) {
            if (!state.openMusicDescMap) state.openMusicDescMap = {};
            state.openMusicDescMap[det.dataset.musicDescUid] = Boolean(det.open);
        }
        if (det.open) {
            syncAllAutoGrowTextareas(det);
        }
    }, true);
}

import {
    harvestTagsIntoLibrary,
    hasPhraseInCommaField,
    togglePhraseInCommaField,
    appendPhrasesToCommaField,
    splitCommaFieldItems,
    applyChosenTagToInputValue,
    populateSessionFromPresetTemplate,
    syncPresetSessionsToUiLanguage,
} from './nmf_tags_and_presets.js?v=2.0.0-beta.13-my98wj3l';
import {
    getUiLang,
    setUiLang,
    isEn,
    tx,
    getThemedSacrificeFailMessage,
} from './nmf_i18n.js?v=2.0.0-beta.13-my98wj3l';
import {
    MAX_SAVED_VAULT,
    MAX_PROMPT_VAULT_ITEMS,
    STORY_DYNAMIC_OPTIONS,
    setActiveCustomStoryModes,
    setActiveBuiltinPromptOverrides,
    setActivePromptVaultConfig,
    createPromptVaultEntry,
    normalizePromptVaultItems,
    getBuiltinStoryModeDefaultPrompt,
    getEffectiveBuiltinStoryModePrompt,
    normalizeStoryModeIds,
    DEFAULT_PRESET_CORRECTION_PROMPT,
    createDefaultGachaWishPrefs,
    createDefaultGachaWallet,
    detectUserLocaleLanguage,
    stripAccidentalLanguageBraces,
    hasIntakeTranslatedAlt,
    getIntakeExtraSceneAltsCount,
    setIntakeTranslatedAltAndExtras,
    normalizeStyleProfiles,
    extractStyleProfileFromIntake,
    applyStyleProfileToIntake,
    createBlankCardSlot,
    createDefaultSession,
    parseGachaPlusTags,
    mapGachaTargetToOriginType,
    rollGachaCycleRarities,
    rollSacrificeOutcome,
    computeSacrificeWishGain,
    spendGachaWalletWishes,
    buildGachaSummonRequest,
    parseGachaSummonResponse,
    buildGachaFusionRequest,
    parseGachaFusionResponse,
    evaluateGachaAscensionProgress,
    buildGachaStarAscensionRequest,
    parseGachaStarAscensionResponse,
    buildVisualPromptRefinementRequest,
    parseVisualPromptRefinementResponse,
    buildCardTranslationRequest,
    parseCardTranslationResponse,
    getDefaultAntiSlopPreset,
    resolveBlitzEffectiveSourceMode,
    resolveSelectedIntakeLorebookEntries,
    syncIntakeLorebookDefaultSelection,
    getIntakeLorebookCatalog,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.13-my98wj3l';
import {
    markCardFieldDirty,
    createCardStateFromTavernChar,
    buildCardPngBlob,
    getSupportedAspectRatiosForImageConfig,
    coerceAspectToSupported,
    triggerDownload,
    dataUrlToPureBlob,
    importCardIntoTavern,
    fetchFullTavernCharacter,
    restoreCardFromBackupVault,
    urlToDataUrl,
    detectImageExtensions,
    ensureLiveSillyImagesBridge,
    listSillyImagesReferenceCatalog,
    listSillyImagesReferenceFolders,
    resolveAutoImageSourceSummary,
    getAvailableModelsForImageProfile,
    fetchImageModelsForProfile,
    setSillyImagesProfileModel,
    syncActiveSillyImagesToSavedProfile,
    computeLosslessCropGeometry,
    cropImageDataUrlLossless,
    runLlmGeneration,
    lastRequestDiagnostics,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.13-my98wj3l';
import {
    base64ToBytes,
    resolveEntityAvatarUrl,
    resolveOriginalEntityMediaUrl,
    resolveEntityDisplayUrl,
    loadMediaDataUrl,
    saveMediaDataUrl,
    assignEntityMediaWithFallback,
    hydrateSessionsMedia,
    pruneOrphanedMedia,
    getCardBackupById,
} from './nmf_media_vault.js?v=2.0.0-beta.13-my98wj3l';
import {
    state,
    reconcileGachaWalletFromLocalStorage,
    persistGachaWalletImmediately,
    isForgeDialogVisible,
    resetTransientSessionModals,
    saveSettings,
    saveSettingsImmediate,
    syncAutoGrowTextarea,
    syncSessionActiveSlot,
    assignCardIntoSessionSlot,
    getActiveSession,
    getThemeColor,
    notifyToast,
    notifySuccessToast,
    ensureGachaNsfwAgeAllowed,
    refreshRosterData,
    ensureSessionIntakeLorebookLoaded,
    refreshBackupsList,
    probeImageDimensionsFromDataUrl,
    resetSessionStoryIntake,
    openMatchSignalReveal,
    displaySessionTitle,
    recordSessionTagsIntoUserLibrary,
    refreshLiveTagAssistBoxInDom,
    findLinkedConceptForCandidate,
    resolveEntityFromPoolRef,
    formatRemainingMs,
    syncGachaWallClockCooldown,
    syncExtSettingsPanel,
    renderWindow,
    closeForgeDialog,
} from './nmf_core_state.js?v=2.0.0-beta.13-my98wj3l';
import {
    humanizeImageSourceLabel,
    syncLiveIntakeIndicatorsInDom,
    syncLiveIntakeLorebookDom,
    getStoryModeTargetContainer,
    formatDiagnosticReportText,
    renderNmfPickedReferencesTrayHtml,
} from './nmf_view_home_and_art.js?v=2.0.0-beta.13-my98wj3l';
import {
    openArtCropperForTarget,
} from './nmf_view_editor_and_collection.js?v=2.0.0-beta.13-my98wj3l';
import {
    clearDanglingCandidateRefs,
    generateImmediateArtForEntity,
    triggerCandidateArtInBackground,
    openWishRevealAnimation,
    startWishCometAndFlip,
    commitSealedGachaBatchToCollection,
    resolveCardExportAspectRatio,
    requestCancelBusyTask,
    withBusy,
    resolveEntityAvatarUrlAsync,
    openPostSaveAskPrompt,
    clearActiveProfileSlotNow,
    executeOverwriteFlow,
    expandCandidateIntoFullCard,
} from './nmf_runtime_actions.js?v=2.0.0-beta.13-my98wj3l';

export async function handleStudioAndGachaClick({ e, win, btn, act, cfg, sess }) {
        if (act === 'close-modal') return closeForgeDialog();
        if (act === 'open-req-log') {
            const artTs = lastRequestDiagnostics.art?.startedAt || 0;
            const llmTs = lastRequestDiagnostics.llm?.startedAt || 0;
            state.reqInspectorTab = artTs >= llmTs ? 'art' : 'llm';
            state.reqInspectorOpen = true;
            return renderWindow();
        }
        if (act === 'close-req-log') {
            state.reqInspectorOpen = false;
            return renderWindow();
        }
        if (act === 'set-req-log-tab') {
            state.reqInspectorTab = btn.dataset.rtab === 'llm' ? 'llm' : 'art';
            return renderWindow();
        }
        if (act === 'refresh-req-log') {
            return renderWindow();
        }
        if (act === 'toggle-attached-photo-as-ref') {
            state.useAttachedPhotoAsRef = !Boolean(state.useAttachedPhotoAsRef);
            notifyToast(
                state.useAttachedPhotoAsRef
                    ? tx('Включено: текущее прикреплённое фото карточки будет отправлено как референс при генерации Арта!', 'Enabled: attached card photo will be sent as visual reference when generating Art!')
                    : tx('Отправка прикреплённого фото карточки как референса отключена.', 'Attached card photo reference disabled.'),
            );
            return renderWindow();
        }
        if (act === 'refresh-sillyimages-sync') {
            syncActiveSillyImagesToSavedProfile(cfg.imageSource);
            await ensureLiveSillyImagesBridge({ forceReload: true });
            const nextAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
            const nextSummary = resolveAutoImageSourceSummary(cfg.imageSource, cfg.imageProfileId);
            cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio || 'native', nextAspectInfo.supportedIds);
            saveSettings();
            notifySuccessToast(nextSummary.mode === 'st_sd'
                ? tx('Статус, провайдер и размеры перечитаны из родного Image Generation (SD) Таверны!', 'Status, provider, and dimensions reloaded from native Tavern Image Generation (SD)!')
                : tx('Профили, модели, стили, пропорции и референсы синхронизированы с SillyImages!', 'Profiles, models, styles, aspect ratios, and references synced with SillyImages!'));
            return renderWindow();
        }
        if (act === 'fetch-si-models') {
            if (state.siModelsFetching) return true;
            state.siModelsFetching = true;
            renderWindow();
            try {
                const res = await fetchImageModelsForProfile(cfg.imageSource, cfg.imageProfileId);
                if (!res.ok) {
                    notifyToast(res.reason || tx('Не удалось загрузить модели.', 'Failed to fetch models.'), Boolean(!res.rawEndpoint));
                } else {
                    notifySuccessToast(tx(`Загружено моделей: ${res.count}`, `Loaded models: ${res.count}`));
                }
            } catch (err) {
                notifyToast(tx(`Ошибка загрузки моделей: ${err?.message || err}`, `Failed to load models: ${err?.message || err}`), true);
            } finally {
                state.siModelsFetching = false;
                renderWindow();
            }
            return true;
        }
        if (act === 'open-si-manual-model') {
            const curInfo = getAvailableModelsForImageProfile(cfg.imageSource, cfg.imageProfileId);
            state.siModelManualOpen = true;
            state.siModelManualDraft = curInfo.currentModel || '';
            renderWindow();
            const win = typeof document !== 'undefined' ? document.getElementById('nmf-window') : null;
            win?.querySelector?.('[data-nmf-si-model-in]')?.focus?.();
            return true;
        }
        if (act === 'cancel-si-manual-model') {
            state.siModelManualOpen = false;
            return renderWindow();
        }
        if (act === 'save-si-manual-model') {
            const win = typeof document !== 'undefined' ? document.getElementById('nmf-window') : null;
            const domVal = win?.querySelector?.('[data-nmf-si-model-in]')?.value;
            const nextModel = String(domVal ?? state.siModelManualDraft ?? '').trim();
            if (!nextModel) {
                notifyToast(tx('Введите название модели.', 'Enter model ID.'), true);
                return true;
            }
            const res = setSillyImagesProfileModel(nextModel, cfg.imageSource, cfg.imageProfileId);
            if (!res.ok) {
                notifyToast(res.reason || tx('Не удалось сохранить модель.', 'Failed to save model.'), true);
                return true;
            }
            state.siModelManualOpen = false;
            const nextAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
            cfg.imageAspectRatio = coerceAspectToSupported(cfg.imageAspectRatio || 'native', nextAspectInfo.supportedIds);
            saveSettings();
            notifySuccessToast(tx(`Модель «${nextModel}» сохранена в профиль SillyImages!`, `Model "${nextModel}" saved to SillyImages profile!`));
            return renderWindow();
        }
        const syncLiveNmfPickedRefsDom = (curList, fullCat) => {
            const win = typeof document !== 'undefined' ? document.getElementById('nmf-window') : null;
            if (!win || typeof win.querySelectorAll !== 'function') return renderWindow();
            win.querySelectorAll('[data-nmf-picked-stat]').forEach((el) => {
                el.textContent = tx(`Выбрано: ${curList.length} из ${fullCat.length}`, `Selected: ${curList.length} of ${fullCat.length}`);
            });
            win.querySelectorAll('[data-act="toggle-pick-silly-ref"]').forEach((cardEl) => {
                const cUid = String(cardEl.dataset?.uid || '');
                const ord = curList.indexOf(cUid);
                if (cardEl.classList) cardEl.classList.toggle('nmf-selected', ord >= 0);
                const chk = typeof cardEl.querySelector === 'function' ? cardEl.querySelector('.nmf-ref-check') : null;
                if (chk) chk.textContent = ord >= 0 ? String(ord + 1) : '';
            });
            const folders = listSillyImagesReferenceFolders(cfg.imageSource, { includeDisabled: true });
            win.querySelectorAll('[data-nmf-folder-chip]').forEach((chipEl) => {
                const fId = String(chipEl.dataset?.nmfFolderChip || '');
                const fObj = folders.find((f) => f.id === fId);
                if (fObj) {
                    const pCnt = fObj.items.filter((it) => curList.includes(it.uid)).length;
                    chipEl.textContent = `${fObj.name} (${pCnt > 0 ? `${pCnt}/` : ''}${fObj.items.length})`;
                }
            });
            win.querySelectorAll('[data-nmf-picked-tray]').forEach((trayEl) => {
                const prevTop = typeof trayEl.querySelector === 'function' ? (trayEl.querySelector('.nmf-ref-picked-list')?.scrollTop || 0) : 0;
                trayEl.innerHTML = renderNmfPickedReferencesTrayHtml(curList, fullCat);
                const nextList = typeof trayEl.querySelector === 'function' ? trayEl.querySelector('.nmf-ref-picked-list') : null;
                if (nextList && prevTop > 0) nextList.scrollTop = prevTop;
            });
        };
        if (act === 'toggle-nmf-ref-folder-spoiler') {
            state.refFolderSpoilerOpen = !state.refFolderSpoilerOpen;
            return renderWindow();
        }
        if (act === 'select-nmf-ref-folder') {
            state.activeRefFolder = String(btn.dataset.folder || '__all__');
            state.refFolderSpoilerOpen = false;
            return renderWindow();
        }
        if (act === 'toggle-pick-silly-ref') {
            const uid = String(btn.dataset.uid || '').trim();
            if (!uid) return;
            const fullCat = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: true });
            const validSet = new Set(fullCat.map((r) => r.uid));
            const rawCur = Array.isArray(cfg.imagePickedRefUids) && cfg.imagePickedRefUids.length > 0
                ? cfg.imagePickedRefUids
                : (cfg.imagePickedRefUid ? [cfg.imagePickedRefUid] : []);
            const cur = [...new Set(rawCur.map((u) => String(u || '').trim()).filter((u) => u && validSet.has(u)))];
            const idx = cur.indexOf(uid);
            if (idx >= 0) {
                cur.splice(idx, 1);
            } else {
                cur.push(uid);
            }
            cfg.imagePickedRefUids = cur;
            cfg.imagePickedRefUid = cur[0] || '';
            saveSettings();
            return syncLiveNmfPickedRefsDom(cur, fullCat);
        }
        if (act === 'pick-all-folder-silly-refs') {
            const fullCat = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: true });
            const folders = listSillyImagesReferenceFolders(cfg.imageSource, { includeDisabled: true });
            const fObj = folders.find((f) => f.id === state.activeRefFolder);
            if (!fObj) return;
            const validSet = new Set(fullCat.map((r) => r.uid));
            const rawCur = Array.isArray(cfg.imagePickedRefUids) ? cfg.imagePickedRefUids : [];
            const cur = [...new Set(rawCur.map((u) => String(u || '').trim()).filter((u) => u && validSet.has(u)))];
            for (const it of fObj.items) {
                if (!cur.includes(it.uid)) cur.push(it.uid);
            }
            cfg.imagePickedRefUids = cur;
            cfg.imagePickedRefUid = cur[0] || '';
            saveSettings();
            return syncLiveNmfPickedRefsDom(cur, fullCat);
        }
        if (act === 'remove-picked-silly-ref') {
            const uid = String(btn.dataset.uid || '').trim();
            const fullCat = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: true });
            const validSet = new Set(fullCat.map((r) => r.uid));
            const cur = (Array.isArray(cfg.imagePickedRefUids) ? cfg.imagePickedRefUids : [])
                .map((u) => String(u || '').trim())
                .filter((u) => u && u !== uid && validSet.has(u));
            cfg.imagePickedRefUids = cur;
            cfg.imagePickedRefUid = cur[0] || '';
            saveSettings();
            return syncLiveNmfPickedRefsDom(cur, fullCat);
        }
        if (act === 'move-picked-silly-ref') {
            const uid = String(btn.dataset.uid || '').trim();
            const dir = Number(btn.dataset.dir) || 0;
            const fullCat = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: true });
            const validSet = new Set(fullCat.map((r) => r.uid));
            const cur = [...new Set((Array.isArray(cfg.imagePickedRefUids) ? cfg.imagePickedRefUids : [])
                .map((u) => String(u || '').trim())
                .filter((u) => u && validSet.has(u)))];
            const idx = cur.indexOf(uid);
            const nextIdx = idx + dir;
            if (idx >= 0 && nextIdx >= 0 && nextIdx < cur.length) {
                const tmp = cur[idx];
                cur[idx] = cur[nextIdx];
                cur[nextIdx] = tmp;
                cfg.imagePickedRefUids = cur;
                cfg.imagePickedRefUid = cur[0] || '';
                saveSettings();
                return syncLiveNmfPickedRefsDom(cur, fullCat);
            }
            return;
        }
        if (act === 'pick-all-always-refs') {
            const fullCat = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: true });
            const alwaysUids = fullCat
                .filter((r) => r.kind === 'lorebook' && r.bookEnabled && r.matchMode === 'always')
                .map((r) => r.uid);
            cfg.imagePickedRefUids = alwaysUids;
            cfg.imagePickedRefUid = alwaysUids[0] || '';
            saveSettings();
            notifySuccessToast(tx(`Выбрано постоянных референсов: ${alwaysUids.length}`, `Selected ${alwaysUids.length} "Always" references`));
            return syncLiveNmfPickedRefsDom(alwaysUids, fullCat);
        }
        if (act === 'clear-picked-silly-refs') {
            const fullCat = listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: true });
            cfg.imagePickedRefUids = [];
            cfg.imagePickedRefUid = '';
            saveSettings();
            return syncLiveNmfPickedRefsDom([], fullCat);
        }
        if (act === 'copy-req-log') {
            const diag = state.reqInspectorTab === 'llm' ? lastRequestDiagnostics.llm : lastRequestDiagnostics.art;
            const txt = formatDiagnosticReportText(diag);
            if (txt && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(txt).catch(() => {});
                notifySuccessToast(tx('Отчёт о запросе скопирован в буфер!', 'Request diagnostic copied to clipboard!'));
            }
            return;
        }
        if (act === 'open-fs-field') {
            state.fullscreenFieldEditor = {
                kind: String(btn.dataset.fsKind || 'card'),
                field: String(btn.dataset.fsField || 'description'),
                altIdx: Number(btn.dataset.fsAltIdx || 0),
                title: String(btn.dataset.fsTitle || ''),
                placeholder: String(btn.dataset.fsPh || ''),
            };
            renderWindow();
            setTimeout(() => {
                const ta = document.getElementById('nmf-fs-field-textarea');
                if (ta && !ta.disabled) ta.focus({ preventScroll: true });
            }, 30);
            return;
        }
        if (act === 'close-fs-field') {
            state.fullscreenFieldEditor = null;
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-profile-card') {
            const key = String(btn.dataset.pcard || '');
            if (!state.profileOpenCards || typeof state.profileOpenCards !== 'object') {
                state.profileOpenCards = {};
            }
            const rowPairs = {
                description: 'first_mes',
                first_mes: 'description',
                alt_greetings: 'personality',
                personality: 'alt_greetings',
                scenario: 'mes_example',
                mes_example: 'scenario',
                meta_notes: 'lore_sys',
                lore_sys: 'meta_notes',
            };
            if (key) {
                const nextOpen = !Boolean(state.profileOpenCards[key]);
                if (nextOpen && rowPairs[key]) {
                    state.profileOpenCards[rowPairs[key]] = false;
                }
                state.profileOpenCards[key] = nextOpen;
            }
            return renderWindow();
        }
        if (act === 'toggle-profile-tavern-picker') {
            state.profileTavernPickerOpen = !Boolean(state.profileTavernPickerOpen);
            renderWindow();
            if (state.profileTavernPickerOpen && state.rosterChars.length === 0) {
                await refreshRosterData();
                renderWindow();
            }
            return;
        }
        if (act === 'profile-open-tavern-char') {
            const selEl = win.querySelector('#nmf-profile-tavern-select');
            const chosenAvatar = String(selEl?.value || state.profilePickAvatar || '').trim();
            if (!chosenAvatar) {
                notifyToast(tx('Сначала выберите карточку из списка Таверны.', 'Select a Tavern card from the list first.'), true);
                return;
            }
            state.profilePickAvatar = chosenAvatar;
            await withBusy(tx('Открываем карточку из SillyTavern в Профиле', 'Loading card from SillyTavern into Profile'), async (signal) => {
                const { fullChar } = await fetchFullTavernCharacter(chosenAvatar, { signal });
                let previewAvatarId = '';
                let naturalRatio = 0;
                try {
                    const srcDataUrl = await urlToDataUrl(`/characters/${encodeURIComponent(chosenAvatar)}`, signal);
                    const dims = await probeImageDimensionsFromDataUrl(srcDataUrl);
                    if (dims.w && dims.h) naturalRatio = dims.w / dims.h;
                    previewAvatarId = await saveMediaDataUrl(srcDataUrl);
                } catch {
                    previewAvatarId = '';
                }
                const nextCard = createCardStateFromTavernChar(fullChar, { avatarId: previewAvatarId });
                if (naturalRatio > 0) nextCard.artNaturalRatio = naturalRatio;
                assignCardIntoSessionSlot(sess, 'manual', nextCard);
                state.profileTavernPickerOpen = false;
                state.lastOverwriteAlert = null;
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                saveSettings();
                notifySuccessToast(tx(`«${nextCard.name}» открыта в Профиле для редактуры!`, `"${nextCard.name}" opened in Profile for editing!`));
            }, { taskType: 'load', cancellable: true });
            return;
        }
        if (act === 'start-manual-new-card') {
            if (sess.frozen) return;
            assignCardIntoSessionSlot(sess, 'manual', createBlankCardSlot());
            state.activeTab = 'editor';
            state.profileOpenCards.description = true;
            state.lastOverwriteAlert = null;
            saveSettings();
            renderWindow();
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'toggle-all-profile-cubes') {
            const keys = ['description', 'first_mes', 'alt_greetings', 'personality', 'scenario', 'mes_example', 'meta_notes', 'lore_sys', 'ai_regen'];
            const anyOpen = keys.some((k) => Boolean(state.profileOpenCards?.[k]));
            const nextState = !anyOpen;
            if (!state.profileOpenCards || typeof state.profileOpenCards !== 'object') {
                state.profileOpenCards = {};
            }
            keys.forEach((k) => { state.profileOpenCards[k] = nextState; });
            return renderWindow();
        }
        if (act === 'open-intake-greeting-langs') {
            state.fullscreenFieldEditor = null;
            state.intakeSheetOpen = false;
            state.activeTab = 'home';
            state.homeOpenCards.mandatory = false;
            state.homeOpenCards.setup = true;
            state.homeOpenCards.langStyle = true;
            state.homeLangStyleSpoilerOpen = true;
            renderWindow();
            setTimeout(() => {
                const panel = document.getElementById('nmf-home-langstyle-panel');
                if (panel && panel.tagName === 'DETAILS') panel.open = true;
                panel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 40);
            return;
        }
        if (act === 'open-new-style-profile') {
            if (sess.frozen) return;
            state.styleProfileDraftMode = 'create';
            const nextNum = ((cfg.styleProfiles || []).length || 0) + 1;
            state.styleProfileDraftName = tx(`Мой профиль ${nextNum}`, `My Profile ${nextNum}`);
            state.styleProfileMakeDefault = !cfg.defaultStyleProfileId || (cfg.styleProfiles || []).length === 0;
            renderWindow();
            setTimeout(() => {
                const inp = document.getElementById('nmf-style-prof-name-input');
                if (inp) {
                    inp.focus({ preventScroll: true });
                    inp.select();
                }
            }, 30);
            return;
        }
        if (act === 'open-rename-style-profile') {
            if (sess.frozen) return;
            const curProf = (cfg.styleProfiles || []).find((p) => p.id === sess.intake?.activeStyleProfileId);
            if (!curProf) return;
            state.styleProfileDraftMode = 'rename';
            state.styleProfileDraftName = curProf.name;
            renderWindow();
            setTimeout(() => {
                const inp = document.getElementById('nmf-style-prof-name-input');
                if (inp) {
                    inp.focus({ preventScroll: true });
                    inp.select();
                }
            }, 30);
            return;
        }
        if (act === 'cancel-style-profile-draft') {
            state.styleProfileDraftMode = '';
            state.styleProfileDraftName = '';
            return renderWindow();
        }
        if (act === 'save-style-profile-draft') {
            if (sess.frozen) return;
            const inpEl = win.querySelector('#nmf-style-prof-name-input');
            const cleanName = String(inpEl?.value ?? state.styleProfileDraftName ?? '').trim() || tx('Мой профиль', 'My Profile');
            if (!Array.isArray(cfg.styleProfiles)) cfg.styleProfiles = [];

            if (state.styleProfileDraftMode === 'rename') {
                const curProf = cfg.styleProfiles.find((p) => p.id === sess.intake?.activeStyleProfileId);
                if (curProf) {
                    curProf.name = cleanName.slice(0, 60);
                    curProf.updatedAt = Date.now();
                    notifySuccessToast(tx(`Профиль переименован в «${curProf.name}»`, `Profile renamed to "${curProf.name}"`));
                }
            } else {
                const created = extractStyleProfileFromIntake(sess.intake, cleanName, '', cfg);
                cfg.styleProfiles = normalizeStyleProfiles([...cfg.styleProfiles, created]);
                sess.intake.activeStyleProfileId = created.id;
                if (state.styleProfileMakeDefault) {
                    cfg.defaultStyleProfileId = created.id;
                }
                notifySuccessToast(tx(`Профиль «${created.name}» сохранён!`, `Profile "${created.name}" saved!`));
            }
            state.styleProfileDraftMode = '';
            state.styleProfileDraftName = '';
            saveSettings();
            return renderWindow();
        }
        if (act === 'update-active-style-profile') {
            if (sess.frozen) return;
            if (!Array.isArray(cfg.styleProfiles)) cfg.styleProfiles = [];
            const idx = cfg.styleProfiles.findIndex((p) => p.id === sess.intake?.activeStyleProfileId);
            if (idx >= 0) {
                const prev = cfg.styleProfiles[idx];
                cfg.styleProfiles[idx] = extractStyleProfileFromIntake(sess.intake, prev.name, prev.id, cfg);
                saveSettings();
                notifySuccessToast(tx(`Изменения сохранены в профиль «${prev.name}»!`, `Saved changes to profile "${prev.name}"!`));
                return renderWindow();
            }
            return;
        }
        if (act === 'toggle-default-style-profile') {
            const curProf = (cfg.styleProfiles || []).find((p) => p.id === sess.intake?.activeStyleProfileId);
            if (!curProf) return;
            if (cfg.defaultStyleProfileId === curProf.id) {
                cfg.defaultStyleProfileId = '';
                notifyToast(tx(`«${curProf.name}» больше не стоит по умолчанию.`, `"${curProf.name}" removed as default.`));
            } else {
                cfg.defaultStyleProfileId = curProf.id;
                notifySuccessToast(tx(`«${curProf.name}» теперь подставляется во все новые сессии!`, `"${curProf.name}" is now default for new sessions!`));
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'delete-active-style-profile') {
            const curId = String(sess.intake?.activeStyleProfileId || '');
            const curProf = (cfg.styleProfiles || []).find((p) => p.id === curId);
            if (!curProf) return;
            cfg.styleProfiles = (cfg.styleProfiles || []).filter((p) => p.id !== curId);
            if (cfg.defaultStyleProfileId === curId) cfg.defaultStyleProfileId = '';
            for (const s of cfg.sessions || []) {
                if (s?.intake?.activeStyleProfileId === curId) {
                    s.intake.activeStyleProfileId = '';
                }
            }
            state.styleProfileDraftMode = '';
            saveSettings();
            notifyToast(tx(`Профиль «${curProf.name}» удалён.`, `Profile "${curProf.name}" deleted.`));
            return renderWindow();
        }
        if (act === 'set-translated-alt-toggle') {
            if (sess.frozen) return;
            const wantTr = String(btn.dataset.val || '0') === '1';
            const extraCnt = getIntakeExtraSceneAltsCount(sess.intake);
            setIntakeTranslatedAltAndExtras(sess.intake, wantTr, extraCnt);
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-extra-scene-alts') {
            if (sess.frozen) return;
            const wantTr = hasIntakeTranslatedAlt(sess.intake);
            const extraCnt = Math.max(0, Math.min(3, Math.round(Number(btn.dataset.cnt || 0))));
            setIntakeTranslatedAltAndExtras(sess.intake, wantTr, extraCnt);
            saveSettings();
            return renderWindow();
        }
        if (act === 'shuffle-session-tags') {
            sess.tagSeed = ((Number(sess.tagSeed) || 1) + Math.floor(Math.random() * 97) + 1) % 999999 + 1;
            saveSettings();
            return renderWindow();
        }
        if (act === 'pick-tag-suggestion') {
            if (sess.frozen) return;
            const tkey = String(btn.dataset.tkey || '');
            const chosen = String(btn.dataset.tag || '').trim();
            const sep = String(btn.dataset.sep || ', ');
            if (!chosen) return;

            if (tkey === 'manual_ban') {
                if (!sess.tinder.dislikedNotes.includes(chosen) && !sess.tinder.dislikedTags.includes(chosen)) {
                    sess.tinder.dislikedNotes.push(chosen);
                }
                state.manualBanDraft = '';
                saveSettings();
                return renderWindow();
            }

            cfg.userTagLibrary = harvestTagsIntoLibrary([chosen], cfg.userTagLibrary);

            if (tkey === 'tinder_promptHint') {
                sess.tinder.promptHint = applyChosenTagToInputValue(sess.tinder.promptHint, chosen, sep);
                const inp = win.querySelector('[data-tinder="promptHint"]');
                if (inp) {
                    inp.value = sess.tinder.promptHint;
                    syncAutoGrowTextarea(inp);
                    refreshLiveTagAssistBoxInDom(win, tkey, inp.value, sess, cfg);
                    saveSettings();
                    return;
                }
            } else if (tkey === 'gacha_tagsInput') {
                if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
                sess.gacha.tagsInput = applyChosenTagToInputValue(sess.gacha.tagsInput, chosen, ' + ');
                saveSettings();
                return renderWindow();
            } else if (tkey.startsWith('gachaPref_')) {
                const gField = tkey.slice('gachaPref_'.length);
                if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
                if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
                sess.gacha.wishPrefs[gField] = applyChosenTagToInputValue(sess.gacha.wishPrefs[gField], chosen, sep);
                const inp = win.querySelector(`[data-gacha-pref="${gField}"]`);
                if (inp) {
                    inp.value = sess.gacha.wishPrefs[gField];
                    syncAutoGrowTextarea(inp);
                    refreshLiveTagAssistBoxInDom(win, tkey, inp.value, sess, cfg);
                    saveSettings();
                    return;
                }
            } else if (tkey.startsWith('intake_')) {
                const field = tkey.slice('intake_'.length);
                sess.intake[field] = applyChosenTagToInputValue(sess.intake[field], chosen, sep);
                const inp = win.querySelector(`[data-intake="${field}"]`);
                if (inp) {
                    inp.value = sess.intake[field];
                    syncAutoGrowTextarea(inp);
                    refreshLiveTagAssistBoxInDom(win, tkey, inp.value, sess, cfg);
                    syncLiveIntakeIndicatorsInDom(win, sess);
                    saveSettings();
                    return;
                }
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'save-typed-tag-to-lib') {
            const customTag = String(btn.dataset.tag || '').trim();
            if (!customTag) return;
            cfg.userTagLibrary = harvestTagsIntoLibrary([customTag], cfg.userTagLibrary);
            saveSettings();
            notifySuccessToast(tx(`Тег «${customTag}» сохранён в вашу копилку!`, `Saved "${customTag}" to your personal tags!`));
            return renderWindow();
        }
        if (act === 'trigger-tag-file-import') {
            win.querySelector('#nmf-tag-lib-file-upload')?.click();
            return;
        }
        if (act === 'set-intake-alt-count') {
            if (sess.frozen) return;
            const nextCnt = Math.max(0, Math.min(4, Math.round(Number(btn.dataset.cnt || 0))));
            sess.intake.altGreetingsCount = nextCnt;
            const prevArr = Array.isArray(sess.intake.altGreetingLangs) ? sess.intake.altGreetingLangs : [];
            sess.intake.altGreetingLangs = Array.from(
                { length: nextCnt },
                (_, i) => prevArr[i] || 'same_as_fm',
            );
            saveSettings();
            return renderWindow();
        }
        if (act === 'clear-active-profile-slot') {
            if (sess.frozen) return;
            syncSessionActiveSlot(sess);
            const curSlot = sess.activeCardSlot || 'manual';
            state.cardUndoSnapshots.delete(`${sess.id}:${curSlot}`);
            state.unseenArtIds.delete(`${sess.id}:${curSlot}`);
            state.lastOverwriteAlert = null;
            assignCardIntoSessionSlot(sess, curSlot, createBlankCardSlot());
            saveSettings();
            renderWindow();
            notifyToast(tx('Рабочий лист карточки очищен.', 'Card sheet cleared.'));
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'close-post-save-modal') {
            state.postSavePromptInfo = null;
            return renderWindow();
        }
        if (act === 'post-save-open-vault') {
            state.postSavePromptInfo = null;
            state.activeTab = 'matches';
            state.matchesSubTab = 'vault';
            return renderWindow();
        }
        if (act === 'toggle-gacha-drawer') {
            state.gachaDrawerOpen = !Boolean(state.gachaDrawerOpen);
            return renderWindow();
        }
        if (act === 'set-gacha-drawer-tab') {
            state.gachaDrawerTab = btn.dataset.gtab === 'rules' ? 'rules' : 'wishes';
            state.gachaDrawerOpen = true;
            return renderWindow();
        }
        if (act === 'open-guide-from-settings') {
            state.settingsModalOpen = false;
            state.guideModalOpen = true;
            return renderWindow();
        }
        if (act === 'open-req-from-settings') {
            state.settingsModalOpen = false;
            state.reqInspectorOpen = true;
            return renderWindow();
        }
        if (act === 'post-save-clear-sheet') {
            state.postSavePromptInfo = null;
            await clearActiveProfileSlotNow(sess, cfg);
            notifyToast(tx('Рабочий лист карточки в Профиле очищен.', 'Profile card sheet cleared.'));
            return renderWindow();
        }
        if (act === 'post-save-clear-both' || act === 'post-save-clear-intake') {
            state.postSavePromptInfo = null;
            await clearActiveProfileSlotNow(sess, cfg);
            resetSessionStoryIntake(sess);
            state.activeTab = 'home';
            saveSettings();
            notifySuccessToast(tx('Лист Профиля и Сюжетная анкета очищены! Можно начинать нового героя.', 'Profile sheet & Story questionnaire cleared! Ready for a new character.'));
            return renderWindow();
        }
        if (act === 'open-home-tab') {
            state.activeTab = 'home';
            state.sessionTitleDraft = sess.title || '';
            return renderWindow();
        }
        if (act === 'open-sessions-sheet') {
            state.sessionTitleDraft = displaySessionTitle(sess.title) || '';
            state.sessionsSheetOpen = true;
            return renderWindow();
        }
        if (act === 'close-sessions-sheet') {
            state.sessionsSheetOpen = false;
            return renderWindow();
        }
        if (act === 'resume-draft-slot') {
            const targetSlot = String(btn.dataset.slot || sess.activeCardSlot || 'manual');
            syncSessionActiveSlot(sess, targetSlot);
            sess.homeCompleted = true;
            state.activeTab = 'editor';
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-passed-archive') {
            sess.homeCompleted = true;
            state.activeTab = 'matches';
            state.matchesSubTab = 'passed';
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-gacha-collection-tab') {
            sess.homeCompleted = true;
            state.activeTab = 'matches';
            state.matchesSubTab = 'gacha_collection';
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-home-card') {
            const rawKey = String(btn.dataset.hcard || '');
            const key = (rawKey === 'mandatory' || rawKey === 'langStyle') ? 'setup' : rawKey;
            if (!state.homeOpenCards || typeof state.homeOpenCards !== 'object') {
                state.homeOpenCards = { intake: false, setup: false, promptVault: false };
            }
            if (key) {
                const nextOpen = !Boolean(state.homeOpenCards[key]);
                if (key === 'intake' && nextOpen) {
                    state.homeOpenCards.setup = false;
                    state.homeOpenCards.promptVault = false;
                }
                if (key === 'setup' && nextOpen) {
                    state.homeOpenCards.intake = false;
                    state.homeOpenCards.promptVault = false;
                    state.homeOpenCards.mandatory = false;
                    state.homeOpenCards.langStyle = false;
                }
                if (key === 'promptVault' && nextOpen) {
                    state.homeOpenCards.intake = false;
                    state.homeOpenCards.setup = false;
                }
                state.homeOpenCards[key] = nextOpen;
            }
            return renderWindow();
        }
        if (act === 'toggle-prompt-vault-master') {
            cfg.promptVaultEnabled = cfg.promptVaultEnabled === false;
            setActivePromptVaultConfig(cfg.promptVaultEnabled !== false, cfg.promptVaultItems);
            saveSettings();
            notifySuccessToast(cfg.promptVaultEnabled !== false
                ? tx('Хранилище промптов включено ({{nmf_vault}} активен)', 'Prompt Vault enabled ({{nmf_vault}} active)')
                : tx('Хранилище промптов выключено ({{nmf_vault}} отключён)', 'Prompt Vault muted ({{nmf_vault}} off)'));
            return renderWindow();
        }
        if (act === 'add-prompt-vault-item') {
            if (!Array.isArray(cfg.promptVaultItems)) cfg.promptVaultItems = [];
            if (cfg.promptVaultItems.length >= MAX_PROMPT_VAULT_ITEMS) {
                notifyToast(tx(`Достигнут лимит записей Хранилища (${MAX_PROMPT_VAULT_ITEMS}).`, `Prompt Vault limit reached (${MAX_PROMPT_VAULT_ITEMS}).`), true);
                return;
            }
            const nextNum = cfg.promptVaultItems.length + 1;
            const created = createPromptVaultEntry({
                title: tx(`Промпт ${nextNum}`, `Prompt ${nextNum}`),
                text: '',
                enabled: true,
            }, nextNum);
            cfg.promptVaultItems = normalizePromptVaultItems([...cfg.promptVaultItems, created]);
            setActivePromptVaultConfig(cfg.promptVaultEnabled !== false, cfg.promptVaultItems);
            if (!state.homeOpenCards || typeof state.homeOpenCards !== 'object') {
                state.homeOpenCards = { intake: false, setup: false, promptVault: true };
            } else {
                state.homeOpenCards.promptVault = true;
            }
            saveSettings();
            renderWindow();
            setTimeout(() => {
                const ta = typeof document !== 'undefined' ? document.querySelector(`[data-pvault-text="${created.id}"]`) : null;
                if (ta) ta.focus({ preventScroll: true });
            }, 30);
            return;
        }
        if (act === 'toggle-prompt-vault-item') {
            const pvid = String(btn.dataset.pvid || '');
            if (!Array.isArray(cfg.promptVaultItems)) cfg.promptVaultItems = [];
            const item = cfg.promptVaultItems.find((x) => x.id === pvid);
            if (item) {
                item.enabled = item.enabled === false;
                item.updatedAt = Date.now();
                setActivePromptVaultConfig(cfg.promptVaultEnabled !== false, cfg.promptVaultItems);
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'delete-prompt-vault-item') {
            const pvid = String(btn.dataset.pvid || '');
            if (!Array.isArray(cfg.promptVaultItems)) cfg.promptVaultItems = [];
            const before = cfg.promptVaultItems.length;
            cfg.promptVaultItems = cfg.promptVaultItems.filter((x) => x.id !== pvid);
            if (cfg.promptVaultItems.length !== before) {
                setActivePromptVaultConfig(cfg.promptVaultEnabled !== false, cfg.promptVaultItems);
                saveSettings();
                notifySuccessToast(tx('Карточка промпта удалена.', 'Prompt card removed.'));
                renderWindow();
            }
            return;
        }
        if (act === 'copy-prompt-vault-macro') {
            const macroTxt = String(btn.dataset.macro || '{{nmf_vault}}');
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(macroTxt).catch(() => {});
            }
            notifySuccessToast(tx(`Макрос ${macroTxt} скопирован в буфер!`, `Macro ${macroTxt} copied to clipboard!`));
            return;
        }
        if (act === 'copy-prompt-vault-item-macro') {
            const pvid = String(btn.dataset.pvid || '');
            const itemIdx = (cfg.promptVaultItems || []).findIndex((x) => x.id === pvid);
            const item = itemIdx >= 0 ? cfg.promptVaultItems[itemIdx] : null;
            const cleanTitle = String(item?.title || '').trim() || tx(`Промпт ${itemIdx + 1}`, `Prompt ${itemIdx + 1}`);
            const macroTxt = `{{nmf_vault::${cleanTitle}}}`;
            if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(macroTxt).catch(() => {});
            }
            notifySuccessToast(tx(`Макрос ${macroTxt} скопирован!`, `Macro ${macroTxt} copied!`));
            return;
        }
        if (act === 'save-inline-session-title') {
            const inp = typeof document !== 'undefined' ? document.getElementById('nmf-home-sess-title-input') : null;
            const rawTitle = String((inp ? inp.value : state.sessionTitleDraft) || '').trim();
            if (rawTitle) {
                sess.title = rawTitle.slice(0, 36);
                state.sessionTitleDraft = sess.title;
                state.homeOpenCards.sessions = false;
                state.sessionsSheetOpen = false;
                saveSettings();
                notifySuccessToast(tx(`Сессия переименована в «${sess.title}»!`, `Session renamed to "${sess.title}"!`));
            }
            return renderWindow();
        }
        if (act === 'set-ui-lang' || act === 'toggle-ui-lang') {
            const nextLang = act === 'set-ui-lang'
                ? (btn.dataset.lang === 'en' ? 'en' : 'ru')
                : (getUiLang() === 'en' ? 'ru' : 'en');
            cfg.uiLang = setUiLang(nextLang);
            syncPresetSessionsToUiLanguage(cfg.sessions, cfg.uiLang);
            state.sessionTitleDraft = sess.title || '';
            saveSettings();
            syncExtSettingsPanel();
            return renderWindow();
        }
        if (act === 'toggle-sacrifice-fail-cfg') {
            cfg.gachaSacrificeFailEnabled = !cfg.gachaSacrificeFailEnabled;
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-sacrifice-fail-pct') {
            const pct = Math.max(5, Math.min(90, Math.round(Number(btn.dataset.pct) || 25)));
            cfg.gachaSacrificeFailChance = pct;
            saveSettings();
            return renderWindow();
        }
        if (act === 'dismiss-sacrifice-fail') {
            state.lastSacrificeFailAlert = '';
            return renderWindow();
        }
        if (act === 'unveil-fresh-art') {
            e.stopPropagation();
            const k = String(btn.dataset.artkey || '');
            if (k) {
                state.unseenArtIds.delete(k);
                state.justUnveiledArtIds.add(k);
            }
            return renderWindow();
        }
        if (act === 'unpack-wish-cards') {
            if (state.wishRevealState) {
                startWishCometAndFlip(state.wishRevealState.maxStars || 4, Boolean(state.wishRevealState.isFusion));
            }
            return renderWindow();
        }
        if (act === 'set-grid-filter') {
            state.gridFilterMode = btn.dataset.flt || 'all';
            return renderWindow();
        }
        if (act === 'open-pending-wish-stage') {
            const pw = state.pendingWishReveal;
            state.pendingWishReveal = null;
            if (pw?.sessionId && cfg.sessions.some((s) => s.id === pw.sessionId) && cfg.activeSessionId !== pw.sessionId) {
                cfg.activeSessionId = pw.sessionId;
                saveSettings();
                await hydrateSessionsMedia(cfg.sessions, [], cfg.savedVault || []);
            }
            const targetSess = getActiveSession();
            targetSess.homeCompleted = true;
            if (pw?.isFusion) {
                state.activeTab = 'matches';
                state.matchesSubTab = 'gacha_collection';
            } else {
                state.activeTab = 'swipe';
                state.discoverSubMode = 'gacha';
            }
            const batch = targetSess.gacha?.lastRevealBatch || [];
            const maxSt = pw?.maxStars || (batch.length ? Math.max(...batch.map((x) => Number(x.stars) || 3)) : 4);
            startWishCometAndFlip(maxSt, Boolean(pw?.isFusion));
            return renderWindow();
        }
        if (act === 'unpack-match-cards') {
            if (!sess.tinder?.queue?.length) {
                state.matchRevealState = null;
                state.pendingMatchReveal = false;
                return renderWindow();
            }
            if (state.matchRevealState) {
                state.matchRevealState.phase = 'unpacked';
            }
            return renderWindow();
        }
        if (act === 'open-pending-match-stage') {
            const pm = state.pendingMatchReveal;
            state.pendingMatchReveal = false;
            const cnt = typeof pm === 'object' ? (Number(pm.count) || 1) : (Number(pm) || 1);
            if (pm?.sessionId && cfg.sessions.some((s) => s.id === pm.sessionId) && cfg.activeSessionId !== pm.sessionId) {
                cfg.activeSessionId = pm.sessionId;
                saveSettings();
                await hydrateSessionsMedia(cfg.sessions, [], cfg.savedVault || []);
            }
            const targetSess = getActiveSession();
            targetSess.homeCompleted = true;
            state.activeTab = 'swipe';
            state.discoverSubMode = 'swipe';
            if (targetSess.tinder?.queue?.length) {
                openMatchSignalReveal(cnt);
                if (state.matchRevealState) state.matchRevealState.phase = 'unpacked';
            } else {
                state.matchRevealState = null;
            }
            return renderWindow();
        }
        if (act === 'toggle-home-mandatory') {
            state.homeOpenCards.mandatory = !state.homeOpenCards.mandatory;
            return renderWindow();
        }
        if (act === 'pick-home-transport') {
            cfg.transportMode = btn.dataset.mode === 'json_schema' ? 'json_schema' : 'prefill_user_msg';
            saveSettings();
            syncExtSettingsPanel();
            return renderWindow();
        }
        if (act === 'pick-home-format') {
            if (sess.frozen) return;
            const pickedFmt = btn.dataset.fmt || 'dossier_19';
            sess.intake.cardFormat = pickedFmt;
            if (pickedFmt === 'world_sandbox') {
                sess.intake.originType = 'world_sandbox';
            } else if (pickedFmt === 'rpg_gm_engine') {
                sess.intake.originType = 'rpg_gm';
            } else if (pickedFmt === 'cast_hub') {
                sess.intake.originType = 'duo_group';
            } else if (['world_sandbox', 'rpg_gm', 'duo_group'].includes(sess.intake.originType)) {
                sess.intake.originType = 'oc';
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'trigger-cand-upload') {
            state.candUploadTarget = { pool: btn.dataset.pool || 'queue', idx: Number(btn.dataset.idx) || 0 };
            win.querySelector('#nmf-cand-photo-upload')?.click();
            return;
        }
        if (act === 'open-settings-modal') {
            state.settingsOpenSection = '';
            state.settingsModalOpen = true;
            state.themeDrawerOpen = false;
            state.sessionsDrawerOpen = false;
            return renderWindow();
        }
        if (act === 'open-settings-template') {
            state.settingsOpenSection = 'template';
            state.settingsModalOpen = true;
            state.themeDrawerOpen = false;
            state.sessionsDrawerOpen = false;
            return renderWindow();
        }
        if (act === 'clear-session-intake') {
            if (sess.frozen) return;
            resetSessionStoryIntake(sess);
            state.intakeLorebookSearchQuery = '';
            saveSettings();
            notifySuccessToast('Сюжетная Анкета сессии очищена!');
            return renderWindow();
        }
        if (act === 'toggle-intake-lorebook-enabled') {
            if (sess.frozen) return;
            sess.intake.lorebookEnabled = !Boolean(sess.intake.lorebookEnabled);
            state.intakeLorebookSpoilerOpen = true;
            const bookName = String(sess.intake.lorebookName || '').trim();
            const needRoster = sess.intake.lorebookEnabled
                && !state.worldRosterFetchedOnce
                && (!Array.isArray(state.worldNames) || state.worldNames.length === 0);
            const needBook = sess.intake.lorebookEnabled
                && Boolean(bookName)
                && !Array.isArray(getIntakeLorebookCatalog(bookName))
                && state.intakeLorebookLoadingBook !== bookName;
            if (needBook) {
                state.intakeLorebookLoadingBook = bookName;
            }
            saveSettings();
            renderWindow();
            if (needRoster || needBook) {
                const tasks = [];
                if (needRoster) tasks.push(refreshRosterData());
                if (needBook) tasks.push(ensureSessionIntakeLorebookLoaded(sess));
                Promise.all(tasks).then(() => renderWindow()).catch(() => {});
            }
            return;
        }
        if (act === 'toggle-intake-lorebook-attach') {
            if (sess.frozen) return;
            sess.intake.lorebookAutoAttach = !(sess.intake.lorebookAutoAttach !== false);
            state.intakeLorebookSpoilerOpen = true;
            saveSettings();
            if (syncLiveIntakeLorebookDom(win, sess)) return;
            return renderWindow();
        }
        if (act === 'refresh-intake-lorebooks') {
            state.intakeLorebookSpoilerOpen = true;
            await refreshRosterData();
            if (String(sess.intake?.lorebookName || '').trim()) {
                await ensureSessionIntakeLorebookLoaded(sess, { force: true });
            }
            notifyToast(tx('Список Лорбуков обновлён', 'Lorebook list synced'));
            return renderWindow();
        }
        if (act === 'intake-lorebook-select-mode') {
            if (sess.frozen) return;
            const bookName = String(sess.intake?.lorebookName || '').trim();
            if (!bookName) return;
            state.intakeLorebookSpoilerOpen = true;
            let cat = getIntakeLorebookCatalog(bookName);
            const wasLoaded = Array.isArray(cat);
            if (!wasLoaded) {
                cat = await ensureSessionIntakeLorebookLoaded(sess);
            }
            const lmode = String(btn.dataset.lmode || 'active');
            if (lmode === 'none') {
                sess.intake.lorebookSelectedUids = [];
            } else if (lmode === 'constant') {
                sess.intake.lorebookSelectedUids = cat
                    .filter((e) => e.constant && !e.disable && e.content)
                    .map((e) => String(e.uid));
            } else {
                sess.intake.lorebookSelectedUids = cat
                    .filter((e) => !e.disable && e.content)
                    .map((e) => String(e.uid));
            }
            sess.intake.lorebookSelectionInitBook = bookName;
            saveSettings();
            if (wasLoaded && syncLiveIntakeLorebookDom(win, sess)) return;
            return renderWindow();
        }
        if (act === 'toggle-intake-lorebook-entry') {
            if (sess.frozen) return;
            const bookName = String(sess.intake?.lorebookName || '').trim();
            const uid = String(btn.dataset.uid ?? '').trim();
            if (!bookName || !uid) return;
            state.intakeLorebookSpoilerOpen = true;
            syncIntakeLorebookDefaultSelection(sess.intake);
            const info = resolveSelectedIntakeLorebookEntries(sess.intake);
            const nextSet = new Set(info.selectedUidsSet);
            if (nextSet.has(uid)) {
                nextSet.delete(uid);
            } else {
                nextSet.add(uid);
            }
            sess.intake.lorebookSelectedUids = [...nextSet];
            sess.intake.lorebookSelectionInitBook = bookName;
            saveSettings();
            if (syncLiveIntakeLorebookDom(win, sess)) return;
            return renderWindow();
        }
        if (act === 'launch-mode-from-home') {
            sess.homeCompleted = true;
            const m = btn.dataset.mode || 'swipe';
            if (m === 'gacha') {
                state.activeTab = 'swipe';
                state.discoverSubMode = 'gacha';
            } else if (m === 'swipe') {
                state.activeTab = 'swipe';
                state.discoverSubMode = 'swipe';
            } else {
                state.activeTab = m;
                if ((m === 'music' || m === 'photo') && (!state.rosterChars || state.rosterChars.length === 0)) {
                    refreshRosterData().then(() => renderWindow()).catch(() => {});
                }
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'close-match-reveal') {
            if (state.matchRevealState?.timerId) clearTimeout(state.matchRevealState.timerId);
            state.matchRevealState = null;
            return renderWindow();
        }
        if (act === 'toggle-art-refine') {
            const rk = String(btn.dataset.rkey || '');
            state.artRefineOpenKey = state.artRefineOpenKey === rk ? '' : rk;
            return renderWindow();
        }
        if (act === 'run-refine-prompt-and-art') {
            const rk = String(btn.dataset.rkey || 'editor');
            const hint = String(state.artRefineHint || '').trim();
            let targetEntity = sess.card;
            let candRef = null;
            if (rk === 'dossier' && state.viewingCandRef) {
                candRef = state.viewingCandRef;
                targetEntity = resolveEntityFromPoolRef(sess, candRef.pool, candRef.idx);
            } else if (rk === 'lightbox' && state.lightboxInfo?.targetKind === 'cand') {
                candRef = { pool: state.lightboxInfo.pool, idx: state.lightboxInfo.idx };
                targetEntity = resolveEntityFromPoolRef(sess, candRef.pool, candRef.idx);
            }
            if (!targetEntity) return;

            let updatedPrompt = '';
            const ok = await withBusy('Обновляем промпт внешности с вашим уточнением', async (signal) => {
                const poolName = String(candRef?.pool || '').trim();
                const isCardTarget = targetEntity === sess.card;
                const slotName = isCardTarget ? String(sess.activeCardSlot || '') : '';
                let originOverride = '';
                if (poolName === 'gacha' || slotName === 'gacha') {
                    originOverride = mapGachaTargetToOriginType(sess.gacha?.wishPrefs?.targetType);
                } else if ((poolName === 'concept' || slotName === 'concept') && targetEntity?.subjectKind === 'world') {
                    originOverride = 'world_sandbox';
                } else if (
                    ['photo', 'concept', 'vault'].includes(poolName)
                    || ['photo', 'manual', 'concept', 'vault'].includes(slotName)
                    || (slotName === 'architect' && sess.architect?.useIntake === false)
                    || (slotName === 'blitz' && resolveBlitzEffectiveSourceMode(sess) === 'none')
                ) {
                    originOverride = 'oc';
                }
                const req = buildVisualPromptRefinementRequest(targetEntity, hint, sess.intake, cfg.transportMode, {
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    originOverride,
                });
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const nextP = parseVisualPromptRefinementResponse(raw);
                if (!nextP) throw new Error('Модель вернула пустой промпт изображения.');
                updatedPrompt = nextP;
                targetEntity.imagePrompt = nextP;
                if (targetEntity === sess.card) markCardFieldDirty(sess.card, 'imagePrompt');
                if (state.lightboxInfo) state.lightboxInfo.imagePrompt = nextP;
                state.artRefineOpenKey = '';
                state.artRefineHint = '';
                saveSettings();
            }, { taskType: 'llm', cancellable: true });

            if (ok && updatedPrompt) {
                if (rk === 'lightbox') state.lightboxInfo = null;
                if (targetEntity === sess.card) {
                    win.querySelector('[data-act="gen-editor-art"]')?.click();
                } else {
                    triggerCandidateArtInBackground(targetEntity, true);
                }
            }
            return;
        }
        if (act === 'close-settings-modal') {
            state.settingsModalOpen = false;
            return renderWindow();
        }
        if (act === 'open-guide-modal') {
            state.guideModalOpen = true;
            return renderWindow();
        }
        if (act === 'close-guide-modal') {
            state.guideModalOpen = false;
            return renderWindow();
        }
        if (act === 'open-help') {
            state.helpPopoverKey = String(btn.dataset.help || '');
            return renderWindow();
        }
        if (act === 'close-help-pop') {
            state.helpPopoverKey = '';
            return renderWindow();
        }
        if (act === 'open-full-guide-from-help') {
            state.helpPopoverKey = '';
            state.guideModalOpen = true;
            return renderWindow();
        }
        if (act === 'toggle-anti-slop') {
            if (sess.frozen) return;
            sess.intake.antiSlopEnabled = !(sess.intake.antiSlopEnabled !== false);
            if (sess.intake.antiSlopEnabled && !String(sess.intake.antiSlopRules || '').trim()) {
                sess.intake.antiSlopRules = getDefaultAntiSlopPreset();
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'reset-anti-slop') {
            if (sess.frozen) return;
            sess.intake.antiSlopEnabled = true;
            sess.intake.antiSlopRules = getDefaultAntiSlopPreset();
            saveSettings();
            notifySuccessToast(tx('Стандартный пресет Анти-Слопа восстановлен!', 'Default Anti-Slop preset restored!'));
            return renderWindow();
        }
        if (act === 'toggle-ext-streaming') {
            cfg.enableStreaming = !Boolean(cfg.enableStreaming);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-ext-reasoning') {
            cfg.overrideReasoningEffort = !(cfg.overrideReasoningEffort !== false);
            if (!cfg.reasoningEffort) cfg.reasoningEffort = 'auto';
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-reasoning-effort') {
            const val = String(btn.dataset.val || 'auto');
            if (['auto', 'min', 'low', 'medium', 'high', 'max'].includes(val)) {
                cfg.overrideReasoningEffort = true;
                cfg.reasoningEffort = val;
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'toggle-show-help-btns') {
            cfg.showHelpButtons = !(cfg.showHelpButtons !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-counter-unit') {
            cfg.counterUnit = cfg.counterUnit === 'chars' ? 'tokens' : 'chars';
            saveSettings();
            notifySuccessToast(cfg.counterUnit === 'chars'
                ? tx('Счётчик переключён на Символы.', 'Counter switched to Characters.')
                : tx('Счётчик переключён на Токены.', 'Counter switched to Tokens.'));
            return renderWindow();
        }
        if (act === 'toggle-music-pin-expand') {
            state.musicPinExpanded = !state.musicPinExpanded;
            return renderWindow();
        }
        if (act === 'unpin-session-music') {
            if (sess) {
                sess.pinnedMusicVibe = null;
                saveSettings();
                notifySuccessToast(tx('Песня откреплена от сессии.', 'Song unpinned from session.'));
            }
            return renderWindow();
        }
        if (act === 'toggle-strip-active-char') {
            cfg.stripActiveCharFromPreset = !(cfg.stripActiveCharFromPreset !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-timer-cfg') {
            cfg.gachaTimerEnabled = !(cfg.gachaTimerEnabled !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'switch-card-slot') {
            syncSessionActiveSlot(sess, btn.dataset.slot);
            state.lastOverwriteAlert = null;
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-translate-modal') {
            state.translateModalOpen = true;
            return renderWindow();
        }
        if (act === 'close-translate-modal') {
            state.translateModalOpen = false;
            return renderWindow();
        }
        if (act === 'run-card-translation') {
            const c = sess.card;
            if (!c.description && !c.first_mes) {
                notifyToast('Сначала заполните или сгенерируйте карточку для перевода.', true);
                return;
            }
            const rawLang = state.translateTargetLang || sess.intake?.userLanguage || 'Русский';
            const targetLang = rawLang === '{{language}}' ? detectUserLocaleLanguage() : (stripAccidentalLanguageBraces(rawLang) || 'Русский');
            await withBusy(`Переводим карточку на ${targetLang}`, async (signal) => {
                const req = buildCardTranslationRequest(c, targetLang, cfg.transportMode, sess.intake);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                c.savedTranslation = parseCardTranslationResponse(raw, c, targetLang, sess.intake.playerNameMode || 'macro');
                saveSettings();
                notifySuccessToast(`Перевод (${targetLang}) готов для просмотра!`);
            }, { taskType: 'llm', cancellable: true });
            return;
        }
        if (act === 'apply-translation-to-card') {
            const tr = sess.card.savedTranslation;
            if (!tr) return;
            sess.card.name = tr.name || sess.card.name;
            sess.card.description = tr.description || sess.card.description;
            sess.card.personality = tr.personality || sess.card.personality;
            sess.card.scenario = tr.scenario || sess.card.scenario;
            sess.card.first_mes = tr.first_mes || sess.card.first_mes;
            if (Array.isArray(tr.alternate_greetings) && tr.alternate_greetings.length) {
                sess.card.alternate_greetings = [...tr.alternate_greetings];
            }
            if (tr.mes_example) sess.card.mes_example = tr.mes_example;
            if (tr.system_prompt) sess.card.system_prompt = tr.system_prompt;
            if (tr.post_history_instructions) sess.card.post_history_instructions = tr.post_history_instructions;
            if (tr.creator_notes) sess.card.creator_notes = tr.creator_notes;
            for (const f of ['name', 'description', 'personality', 'scenario', 'first_mes', 'alternate_greetings', 'mes_example', 'system_prompt', 'post_history_instructions', 'creator_notes']) {
                markCardFieldDirty(sess.card, f);
            }
            state.translateModalOpen = false;
            saveSettings();
            notifySuccessToast(`Карточка переведена на ${tr.lang}!`);
            return renderWindow();
        }
        if (act === 'save-translation-to-vault' || act === 'save-card-to-vault') {
            const useTr = act === 'save-translation-to-vault' && sess.card.savedTranslation;
            const srcCard = sess.card;
            if (!srcCard.name && !srcCard.description && !srcCard.first_mes) {
                notifyToast(tx('Карточка пуста — нечего отправлять в Хранилище.', 'Card is empty — nothing to save to Vault.'), true);
                return;
            }
            if (!Array.isArray(cfg.savedVault)) cfg.savedVault = [];
            const clone = structuredClone(srcCard);
            clone.vaultId = `vault_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            clone.originMethod = sess.activeCardSlot || 'manual';
            clone.savedAt = Date.now();
            clone.sourceAvatarId = '';
            clone.sourceLoadedFromTavern = false;
            clone.originalCardData = null;
            // Allocate independent media IDs so clearing/editing Profile NEVER mutates this saved Vault card!
            clone.avatarId = '';
            clone.originalAvatarId = '';
            clone.avatarDataUrl = '';
            if (useTr) {
                const tr = srcCard.savedTranslation;
                clone.name = tr.name || clone.name;
                clone.description = tr.description || clone.description;
                clone.personality = tr.personality || clone.personality;
                clone.scenario = tr.scenario || clone.scenario;
                clone.first_mes = tr.first_mes || clone.first_mes;
                if (tr.alternate_greetings?.length) clone.alternate_greetings = [...tr.alternate_greetings];
                if (tr.mes_example) clone.mes_example = tr.mes_example;
                if (tr.system_prompt) clone.system_prompt = tr.system_prompt;
                if (tr.post_history_instructions) clone.post_history_instructions = tr.post_history_instructions;
                if (tr.creator_notes) clone.creator_notes = tr.creator_notes;
            }
            const curImg = await resolveEntityAvatarUrlAsync(srcCard);
            const origUncroppedImg = srcCard.originalAvatarId
                ? (resolveOriginalEntityMediaUrl(srcCard) || await loadMediaDataUrl(srcCard.originalAvatarId))
                : '';
            if (curImg) {
                if (!Number(clone.artNaturalRatio)) {
                    const dims = await probeImageDimensionsFromDataUrl(curImg);
                    if (dims.w && dims.h) clone.artNaturalRatio = dims.w / dims.h;
                }
                await assignEntityMediaWithFallback(clone, curImg, '');
                if (origUncroppedImg && origUncroppedImg !== curImg) {
                    const savedOrigId = await saveMediaDataUrl(origUncroppedImg);
                    if (savedOrigId) clone.originalAvatarId = savedOrigId;
                }
            }
            const savedTitle = clone.name || tx('Карточка', 'Card');
            cfg.savedVault.unshift(clone);
            if (cfg.savedVault.length > MAX_SAVED_VAULT) {
                cfg.savedVault.length = MAX_SAVED_VAULT;
            }
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault);
            if (useTr) {
                state.translateModalOpen = false;
                saveSettings();
                notifySuccessToast(tx(`Перевод «${savedTitle}» сохранён в Хранилище!`, `Translation of "${savedTitle}" saved to Vault!`));
                return renderWindow();
            }
            openPostSaveAskPrompt(savedTitle, 'vault');
            saveSettings();
            return renderWindow();
        }
        if (act === 'save-vault-to-tavern') {
            const v = cfg.savedVault?.[Number(btn.dataset.idx)];
            if (!v) return;
            const safeCard = String(v.name || '').trim()
                ? v
                : { ...v, name: tx('Персонаж из Хранилища', 'Vault Character') };
            await withBusy(tx(`Отправляем «${safeCard.name}» из Хранилища в SillyTavern`, `Sending "${safeCard.name}" from Vault to SillyTavern`), async () => {
                const avatarUrl = await resolveEntityAvatarUrlAsync(v);
                await importCardIntoTavern(safeCard, {
                    avatarDataUrl: avatarUrl,
                    accentHex: getThemeColor(),
                    aspectRatio: resolveCardExportAspectRatio(v, cfg),
                    cropFocus: cfg.imageCropFocus || 'top',
                });
                await refreshRosterData();
                notifySuccessToast(tx(`«${safeCard.name}» из Хранилища добавлена в SillyTavern!`, `"${safeCard.name}" added to SillyTavern from Vault!`));
            }, { taskType: 'save', cancellable: false });
            return;
        }
        if (act === 'load-vault-to-editor') {
            const v = cfg.savedVault?.[Number(btn.dataset.idx)];
            if (!v) return;
            const copy = structuredClone(v);
            delete copy.vaultId;
            copy.avatarId = '';
            copy.originalAvatarId = '';
            copy.avatarDataUrl = '';
            const vImg = await resolveEntityAvatarUrlAsync(v);
            const vOrigImg = v.originalAvatarId
                ? (resolveOriginalEntityMediaUrl(v) || await loadMediaDataUrl(v.originalAvatarId))
                : '';
            if (vImg) {
                if (!Number(copy.artNaturalRatio)) {
                    const dims = await probeImageDimensionsFromDataUrl(vImg);
                    if (dims.w && dims.h) copy.artNaturalRatio = dims.w / dims.h;
                }
                await assignEntityMediaWithFallback(copy, vImg, '');
                if (vOrigImg && vOrigImg !== vImg) {
                    const origCopyId = await saveMediaDataUrl(vOrigImg);
                    if (origCopyId) copy.originalAvatarId = origCopyId;
                }
            }
            assignCardIntoSessionSlot(sess, 'manual', copy);
            state.activeTab = 'editor';
            state.profileOpenCards.description = true;
            saveSettings();
            notifyToast(tx(`«${copy.name}» распакована в Профиль (слот «Ручной»)!`, `"${copy.name}" unpacked into Profile (Manual slot)!`));
            return renderWindow();
        }
        if (act === 'open-vault-lightbox') {
            const v = cfg.savedVault?.[Number(btn.dataset.idx)];
            if (!v) return;
            const fullUrl = await resolveEntityAvatarUrlAsync(v);
            state.lightboxInfo = {
                name: v.name || 'Хранилище',
                imageUrl: fullUrl,
                displayUrl: resolveEntityDisplayUrl(v) || fullUrl,
                appearance: '',
                imagePrompt: String(v.imagePrompt || '').trim(),
            };
            return renderWindow();
        }
        if (act === 'export-vault-png') {
            const v = cfg.savedVault?.[Number(btn.dataset.idx)];
            if (!v) return;
            const fullUrl = await resolveEntityAvatarUrlAsync(v);
            const blob = await buildCardPngBlob(v, getThemeColor(), {
                aspectRatio: resolveCardExportAspectRatio(v, cfg),
                cropFocus: cfg.imageCropFocus || 'top',
            }, fullUrl);
            const slug = (v.name || 'Character').trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Character';
            triggerDownload(blob, `${slug}.png`);
            notifySuccessToast(`«${slug}.png» скачан из Хранилища!`);
            return;
        }
        if (act === 'del-vault-item') {
            cfg.savedVault?.splice(Number(btn.dataset.idx), 1);
            saveSettings();
            renderWindow();
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'minimize-busy') {
            state.busyMinimized = true;
            return renderWindow();
        }
        if (act === 'expand-busy') {
            state.busyMinimized = false;
            return renderWindow();
        }
        if (act === 'minimize-art-vis') {
            state.artVisualizerMinimized = true;
            for (const st of state.artStatuses.values()) {
                st.userExpanded = false;
                st.minimizedByDefault = true;
            }
            return renderWindow();
        }
        if (act === 'expand-art-vis') {
            state.artVisualizerMinimized = false;
            for (const st of state.artStatuses.values()) {
                st.userExpanded = true;
            }
            return renderWindow();
        }
        if (act === 'open-cand-dossier') {
            state.viewingCandRef = { pool: btn.dataset.pool || 'liked', idx: Number(btn.dataset.idx) || 0 };
            return renderWindow();
        }
        if (act === 'close-cand-dossier') {
            state.viewingCandRef = null;
            return renderWindow();
        }
        if (act === 'gen-dossier-art') {
            const cand = resolveEntityFromPoolRef(sess, btn.dataset.pool || 'liked', Number(btn.dataset.idx) || 0);
            if (cand) triggerCandidateArtInBackground(cand, true);
            return;
        }
        if (act === 'expand-from-dossier') {
            const ref = state.viewingCandRef;
            if (!ref) return;
            const rawCand = resolveEntityFromPoolRef(sess, ref.pool, ref.idx);
            state.viewingCandRef = null;
            if (!rawCand) return;
            const linkedConcept = findLinkedConceptForCandidate(sess, ref.pool, rawCand);
            if (ref.pool === 'photo_collection' && !linkedConcept && rawCand.cardDraft) {
                const cloneCard = structuredClone(rawCand.cardDraft);
                const mediaUrl = resolveEntityAvatarUrl(rawCand);
                if (mediaUrl) {
                    await assignEntityMediaWithFallback(cloneCard, mediaUrl, cloneCard.avatarId || '');
                    cloneCard.avatarDirty = true;
                }
                assignCardIntoSessionSlot(sess, 'photo', cloneCard);
                state.activeTab = 'editor';
                state.editorSubTab = 'main';
                saveSettings();
                return renderWindow();
            }
            const entityToExpand = linkedConcept || rawCand;
            const slotHint = ref.pool === 'vault'
                ? 'vault'
                : (ref.pool === 'concept_collection'
                    ? 'concept'
                    : (ref.pool === 'photo_collection' ? 'photo' : (ref.pool === 'gacha_collection' ? 'gacha' : '')));
            await expandCandidateIntoFullCard(sess, entityToExpand, cfg.transportMode, slotHint);
            return;
        }
        if (act === 'open-crop-editor') {
            await openArtCropperForTarget(sess, 'editor');
            return;
        }
        if (act === 'open-crop-cand') {
            await openArtCropperForTarget(sess, 'cand', btn.dataset.pool || 'queue', Number(btn.dataset.idx) || 0);
            return;
        }
        if (act === 'open-crop-from-lightbox') {
            const lb = state.lightboxInfo;
            state.lightboxInfo = null;
            if (lb?.targetKind === 'cand') {
                await openArtCropperForTarget(sess, 'cand', lb.pool, lb.idx);
            } else {
                await openArtCropperForTarget(sess, 'editor');
            }
            return;
        }
        if (act === 'close-cropper') {
            state.cropModalInfo = null;
            return renderWindow();
        }
        if (act === 'crop-set-ratio') {
            if (state.cropModalInfo) {
                state.cropModalInfo.aspectRatio = btn.dataset.ratio || '1:1';
                renderWindow();
            }
            return;
        }
        if (act === 'crop-preset-face') {
            if (state.cropModalInfo) {
                state.cropModalInfo.zoom = 1.15;
                state.cropModalInfo.panX = 50;
                state.cropModalInfo.panY = 8;
                renderWindow();
            }
            return;
        }
        if (act === 'crop-preset-center') {
            if (state.cropModalInfo) {
                state.cropModalInfo.zoom = 1;
                state.cropModalInfo.panX = 50;
                state.cropModalInfo.panY = 50;
                renderWindow();
            }
            return;
        }
        if (act === 'restore-uncropped-art') {
            const ci = state.cropModalInfo;
            if (!ci) return;
            const entity = ci.targetKind === 'editor' ? sess.card : resolveEntityFromPoolRef(sess, ci.pool, ci.idx);
            if (entity && entity.originalAvatarId) {
                const origUrl = resolveOriginalEntityMediaUrl(entity);
                if (origUrl) {
                    await assignEntityMediaWithFallback(entity, origUrl, entity.avatarId || '');
                    entity.originalAvatarId = '';
                    entity.croppedAspect = '';
                    const rDims = await probeImageDimensionsFromDataUrl(origUrl);
                    if (rDims.w && rDims.h) entity.artNaturalRatio = rDims.w / rDims.h;
                    if (ci.targetKind === 'editor') entity.avatarDirty = true;
                    state.cropModalInfo = null;
                    await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                    saveSettings();
                    notifySuccessToast('Полный необрезанный оригинал арта восстановлен!');
                    return renderWindow();
                }
            }
            return;
        }
        if (act === 'apply-art-crop') {
            const ci = state.cropModalInfo;
            if (!ci || state.cropSaving) return;
            const entity = ci.targetKind === 'editor' ? sess.card : resolveEntityFromPoolRef(sess, ci.pool, ci.idx);
            if (!entity) return;
            state.cropSaving = true;
            const applyBtn = document.getElementById('nmf-apply-crop-btn');
            if (applyBtn) {
                applyBtn.disabled = true;
                applyBtn.textContent = 'Сохраняем кадр без потери качества, подождите...';
            }
            // Yield 1 paint frame so the user immediately sees the waiting indicator before 4K canvas encoding!
            await new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => setTimeout(r, 18)) : setTimeout(r, 18)));
            try {
                const geom = computeLosslessCropGeometry(ci.imgW, ci.imgH, ci);
                const croppedDataUrl = await cropImageDataUrlLossless(ci.sourceDataUrl, ci);
                if (!entity.originalAvatarId) {
                    const backupMasterUrl = resolveEntityAvatarUrl(entity) || ci.sourceDataUrl;
                    if (backupMasterUrl) {
                        const origId = await saveMediaDataUrl(backupMasterUrl);
                        if (origId) entity.originalAvatarId = origId;
                    }
                }
                const newCroppedId = (entity.avatarId && entity.avatarId !== entity.originalAvatarId) ? entity.avatarId : '';
                await assignEntityMediaWithFallback(entity, croppedDataUrl, newCroppedId);
                entity.croppedAspect = ci.aspectRatio || '1:1';
                entity.artNaturalRatio = geom.outW / Math.max(1, geom.outH);
                if (ci.targetKind === 'editor') entity.avatarDirty = true;
                state.cropSaving = false;
                state.cropModalInfo = null;
                saveSettings();
                notifySuccessToast('Кадрирование применено в полном разрешении (оригинал сохранён в запасе)!');
                return renderWindow();
            } catch (err) {
                state.cropSaving = false;
                renderWindow();
                notifyToast('Не удалось обрезать арт: ' + err.message, true);
                return;
            }
        }
        if (act === 'open-cand-lightbox') {
            const poolName = btn.dataset.pool || 'queue';
            const idx = Number(btn.dataset.idx) || 0;
            const cand = resolveEntityFromPoolRef(sess, poolName, idx);
            if (!cand) return;
            state.lightboxInfo = {
                targetKind: 'cand',
                pool: poolName,
                idx,
                name: cand.name || 'Анкета',
                imageUrl: resolveEntityAvatarUrl(cand),
                displayUrl: resolveEntityDisplayUrl(cand),
                appearance: String(cand.appearance || '').trim(),
                imagePrompt: String(cand.imagePrompt || '').trim(),
            };
            return renderWindow();
        }
        if (act === 'open-editor-lightbox') {
            state.lightboxInfo = {
                targetKind: 'editor',
                pool: '',
                idx: 0,
                name: sess.card.name || 'Профиль',
                imageUrl: resolveEntityAvatarUrl(sess.card),
                displayUrl: resolveEntityDisplayUrl(sess.card),
                appearance: '',
                imagePrompt: String(sess.card.imagePrompt || '').trim(),
            };
            return renderWindow();
        }
        if (act === 'close-lightbox') {
            state.lightboxInfo = null;
            return renderWindow();
        }
        if (act === 'lightbox-download-img') {
            if (!state.lightboxInfo?.imageUrl) return;
            try {
                const { blob, ext } = dataUrlToPureBlob(state.lightboxInfo.imageUrl);
                const slug = String(state.lightboxInfo.name || 'Artwork').trim().replace(/[\\/:*?"<>|]+/g, '_');
                triggerDownload(blob, `${slug}_art.${ext}`);
                notifySuccessToast(`Чистый арт «${slug}_art.${ext}» отправлен в Загрузки!`);
            } catch (err) {
                notifyToast('Не удалось скачать арт: ' + err.message, true);
            }
            return;
        }
        if (act === 'lightbox-copy-looks') {
            if (!state.lightboxInfo) return;
            const lines = [
                state.lightboxInfo.name ? `Имя / Образ: ${state.lightboxInfo.name}` : '',
                state.lightboxInfo.appearance ? `Внешность:\n${state.lightboxInfo.appearance}` : '',
                state.lightboxInfo.imagePrompt ? `Image Prompt (EN):\n${state.lightboxInfo.imagePrompt}` : '',
            ].filter(Boolean).join('\n\n');
            if (!lines) {
                notifyToast('Поле внешности пока пустое.', true);
                return;
            }
            try {
                await navigator.clipboard.writeText(lines);
                notifySuccessToast('Описание внешности и промпт скопированы в буфер!');
            } catch {
                notifyToast('Буфер недоступен — нажмите «Внешность .TXT» для сохранения файла.', true);
            }
            return;
        }
        if (act === 'lightbox-save-txt') {
            if (!state.lightboxInfo) return;
            const slug = String(state.lightboxInfo.name || 'Appearance').trim().replace(/[\\/:*?"<>|]+/g, '_');
            const bodyTxt = [
                `=== NEXUSMATCH FORGE // SAVED APPEARANCE ===`,
                `Образ: ${state.lightboxInfo.name || 'Без имени'}`,
                ``,
                `[ОПИСАНИЕ ВНЕШНОСТИ]`,
                state.lightboxInfo.appearance || '(не заполнено)',
                ``,
                `[IMAGE PROMPT (EN)]`,
                state.lightboxInfo.imagePrompt || '(не заполнено)',
                ``,
            ].join('\n');
            triggerDownload(new Blob([bodyTxt], { type: 'text/plain;charset=utf-8' }), `${slug}_appearance.txt`);
            notifySuccessToast(`Описание внешности «${slug}_appearance.txt» скачано!`);
            return;
        }
        if (act === 'lightbox-apply-to-editor') {
            if (!state.lightboxInfo) return;
            const info = state.lightboxInfo;
            if (info.imageUrl) {
                await assignEntityMediaWithFallback(sess.card, info.imageUrl, sess.card.avatarId || '');
                sess.card.avatarDirty = true;
            }
            if (info.imagePrompt) {
                sess.card.imagePrompt = info.imagePrompt;
                markCardFieldDirty(sess.card, 'imagePrompt');
            }
            if (info.appearance && !sess.card.description.includes(info.appearance)) {
                const block = `[Внешность / Образ]:\n${info.appearance.trim()}`;
                sess.card.description = sess.card.description.trim()
                    ? `${block}\n\n${sess.card.description.trim()}`
                    : block;
                markCardFieldDirty(sess.card, 'description');
            }
            state.lightboxInfo = null;
            state.activeTab = 'editor';
            state.editorSubTab = 'main';
            saveSettings();
            notifySuccessToast('Внешность и арт перенесены в ваш Профиль!');
            return renderWindow();
        }
        if (act === 'cancel-busy') {
            requestCancelBusyTask();
            return;
        }
        if (act === 'cancel-overwrite-confirm') {
            state.overwriteConfirmInfo = null;
            return renderWindow();
        }
        if (act === 'confirm-overwrite-execute') {
            const allowOverride = Boolean(state.overwriteConfirmInfo?.externalWarning);
            await executeOverwriteFlow(sess, cfg, allowOverride);
            return;
        }
        if (act === 'dismiss-overwrite-alert') {
            state.lastOverwriteAlert = null;
            return renderWindow();
        }
        if (act === 'restore-card-backup' || act === 'force-restore-card-backup') {
            const bid = btn.dataset.bid;
            if (!bid) return;
            const isForced = act === 'force-restore-card-backup';
            const expectedHash = isForced
                ? ''
                : String(btn.dataset.ehash || state.lastOverwriteAlert?.observedSnapshotHash || sess.card.sourceSnapshotHash || '');

            await withBusy('Восстанавливаем карточку из страховочного бэкапа', async () => {
                try {
                    const res = await restoreCardFromBackupVault(bid, {
                        allowExternalChangeOverride: isForced,
                        expectedSnapshotHash: expectedHash,
                    });
                    const restoredState = createCardStateFromTavernChar(res.restoredChar, { avatarId: '' });
                    try {
                        const srcDataUrl = await urlToDataUrl(`/characters/${encodeURIComponent(res.fileName)}`);
                        await assignEntityMediaWithFallback(restoredState, srcDataUrl);
                    } catch {
                        restoredState.avatarId = '';
                    }
                    assignCardIntoSessionSlot(sess, sess.activeCardSlot || 'manual', restoredState);
                    state.lastOverwriteAlert = null;
                    await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                    saveSettings();
                    await Promise.all([refreshRosterData(), refreshBackupsList()]);
                    notifySuccessToast(`Оригинал «${sess.card.name}» полностью восстановлен из бэкапа!`);
                } catch (err) {
                    if (err?.code === 'EXTERNAL_CARD_MODIFIED' && !isForced) {
                        state.lastOverwriteAlert = {
                            code: 'RESTORE_CONFLICT',
                            message: err.message,
                            backupId: bid,
                            observedSnapshotHash: String(err.currentSnapshotHash || ''),
                            restoreConflictWarning: true,
                            targetAvatar: sess.card.sourceAvatarId || '',
                        };
                        return;
                    }
                    state.lastOverwriteAlert = {
                        code: String(err?.code || 'RESTORE_ERROR'),
                        message: String(err?.message || err),
                        backupId: bid,
                        observedSnapshotHash: expectedHash,
                        restoreConflictWarning: false,
                        targetAvatar: sess.card.sourceAvatarId || '',
                    };
                    throw err;
                }
            }, { taskType: 'save', cancellable: false });
            return;
        }
        if (act === 'download-card-backup') {
            const bak = await getCardBackupById(btn.dataset.bid);
            if (!bak) {
                notifyToast('Резервная копия не найдена.', true);
                return;
            }
            if (bak.pngBase64) {
                const bytes = base64ToBytes(bak.pngBase64);
                triggerDownload(new Blob([bytes], { type: 'image/png' }), `BACKUP_${bak.avatarFileName || 'card.png'}`);
            } else if (bak.cardJson) {
                const v2Blob = new Blob([JSON.stringify(bak.cardJson, null, 2)], { type: 'application/json' });
                triggerDownload(v2Blob, `BACKUP_${(bak.avatarFileName || 'card').replace(/\.png$/i, '')}.json`);
            }
            return;
        }
        if (act === 'open-intake-sheet') {
            state.intakeSheetOpen = true;
            return renderWindow();
        }
        if (act === 'close-intake-sheet') {
            recordSessionTagsIntoUserLibrary(sess, cfg);
            state.intakeSheetOpen = false;
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-gacha-prefs') {
            state.gachaPrefsOpen = true;
            return renderWindow();
        }
        if (act === 'close-gacha-prefs') {
            state.gachaPrefsOpen = false;
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-story-mode-combo') {
            if (sess.frozen) return;
            const scope = btn.dataset.scope === 'gacha' ? 'gacha' : 'intake';
            const holder = getStoryModeTargetContainer(sess, scope);
            const currentIds = normalizeStoryModeIds(holder.storyModes, cfg.customStoryModes);
            const nextCombo = !Boolean(holder.storyModeCombo);
            holder.storyModeCombo = nextCombo;
            holder.storyModes = nextCombo ? currentIds : [currentIds[0] || 'ai_free'];
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-story-mode-chip') {
            if (sess.frozen) return;
            const scope = btn.dataset.scope === 'gacha' ? 'gacha' : 'intake';
            const modeId = String(btn.dataset.modeId || '').trim();
            if (!modeId) return;
            const holder = getStoryModeTargetContainer(sess, scope);
            const currentIds = normalizeStoryModeIds(holder.storyModes, cfg.customStoryModes);
            const exists = currentIds.includes(modeId);
            let nextIds = exists
                ? currentIds.filter((id) => id !== modeId)
                : [...currentIds, modeId];
            if (nextIds.length === 0) {
                nextIds = ['ai_free'];
            }
            holder.storyModeCombo = true;
            holder.storyModes = nextIds;
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-custom-story-mode') {
            if (sess.frozen) return;
            const scope = btn.dataset.scope === 'gacha' ? 'gacha' : 'intake';
            if (state.customStoryModeDraft?.openScope === scope && !state.customStoryModeDraft?.editId) {
                state.customStoryModeDraft = { openScope: '', editId: '', isBuiltin: false, name: '', prompt: '' };
            } else {
                state.customStoryModeDraft = { openScope: scope, editId: '', isBuiltin: false, name: '', prompt: '' };
            }
            return renderWindow();
        }
        if (act === 'edit-builtin-story-mode') {
            if (sess.frozen) return;
            const scope = btn.dataset.scope === 'gacha' ? 'gacha' : 'intake';
            const modeId = String(btn.dataset.modeId || '').trim();
            const builtIn = STORY_DYNAMIC_OPTIONS.find((m) => m.id === modeId);
            if (!builtIn) return;
            if (state.customStoryModeDraft?.openScope === scope && state.customStoryModeDraft?.editId === modeId) {
                state.customStoryModeDraft = { openScope: '', editId: '', isBuiltin: false, name: '', prompt: '' };
            } else {
                state.customStoryModeDraft = {
                    openScope: scope,
                    editId: builtIn.id,
                    isBuiltin: true,
                    name: isEn() ? builtIn.labelEn : builtIn.label,
                    prompt: getEffectiveBuiltinStoryModePrompt(builtIn.id),
                };
            }
            return renderWindow();
        }
        if (act === 'reset-builtin-story-mode') {
            if (sess.frozen) return;
            const modeId = String(btn.dataset.modeId || '').trim();
            if (!modeId) return;
            if (cfg.builtinPromptOverrides?.storyModes) {
                delete cfg.builtinPromptOverrides.storyModes[modeId];
                cfg.builtinPromptOverrides = setActiveBuiltinPromptOverrides(cfg.builtinPromptOverrides);
            }
            const builtIn = STORY_DYNAMIC_OPTIONS.find((m) => m.id === modeId);
            if (builtIn && state.customStoryModeDraft?.editId === modeId) {
                state.customStoryModeDraft.prompt = getBuiltinStoryModeDefaultPrompt(modeId);
            }
            saveSettings();
            notifySuccessToast(tx('Промпт режима сброшен к стандарту!', 'Mode prompt reset to default!'));
            return renderWindow();
        }
        if (act === 'edit-custom-story-mode') {
            if (sess.frozen) return;
            const scope = btn.dataset.scope === 'gacha' ? 'gacha' : 'intake';
            const modeId = String(btn.dataset.modeId || '').trim();
            const found = (cfg.customStoryModes || []).find((m) => m.id === modeId);
            if (!found) return;
            state.customStoryModeDraft = {
                openScope: scope,
                editId: found.id,
                isBuiltin: false,
                name: found.name,
                prompt: found.prompt,
            };
            return renderWindow();
        }
        if (act === 'cancel-custom-story-mode') {
            state.customStoryModeDraft = { openScope: '', editId: '', isBuiltin: false, name: '', prompt: '' };
            return renderWindow();
        }
        if (act === 'save-custom-story-mode') {
            if (sess.frozen) return;
            const scope = btn.dataset.scope === 'gacha' ? 'gacha' : 'intake';
            const draft = state.customStoryModeDraft || {};
            const prompt = String(draft.prompt || '').trim().slice(0, 2000);
            if (draft.isBuiltin && draft.editId) {
                if (!prompt) {
                    notifyToast(tx('Текст промпта не может быть пустым!', 'Prompt text cannot be empty!'), true);
                    return;
                }
                if (!cfg.builtinPromptOverrides || typeof cfg.builtinPromptOverrides !== 'object') {
                    cfg.builtinPromptOverrides = { formats: {}, storyModes: {}, greetingStyles: {} };
                }
                if (!cfg.builtinPromptOverrides.storyModes) cfg.builtinPromptOverrides.storyModes = {};
                const defPr = getBuiltinStoryModeDefaultPrompt(draft.editId);
                if (prompt === defPr.trim()) {
                    delete cfg.builtinPromptOverrides.storyModes[draft.editId];
                } else {
                    cfg.builtinPromptOverrides.storyModes[draft.editId] = prompt;
                }
                cfg.builtinPromptOverrides = setActiveBuiltinPromptOverrides(cfg.builtinPromptOverrides);
                state.customStoryModeDraft = { openScope: '', editId: '', isBuiltin: false, name: '', prompt: '' };
                saveSettings();
                notifySuccessToast(tx('Промпт режима сохранён!', 'Mode prompt saved!'));
                return renderWindow();
            }
            const name = String(draft.name || '').trim().slice(0, 80);
            if (!name || !prompt) {
                notifyToast(tx('Укажите и название режима, и текст промпта!', 'Please enter both mode title and prompt!'), true);
                return;
            }
            const list = Array.isArray(cfg.customStoryModes) ? [...cfg.customStoryModes] : [];
            let savedId = String(draft.editId || '').trim();
            if (savedId) {
                const idx = list.findIndex((m) => m.id === savedId);
                if (idx >= 0) {
                    list[idx] = { id: savedId, name, prompt };
                } else {
                    savedId = 'csm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
                    list.push({ id: savedId, name, prompt });
                }
            } else {
                savedId = 'csm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
                list.push({ id: savedId, name, prompt });
            }
            cfg.customStoryModes = setActiveCustomStoryModes(list);
            const holder = getStoryModeTargetContainer(sess, scope);
            if (holder.storyModeCombo) {
                const cur = normalizeStoryModeIds(holder.storyModes, cfg.customStoryModes);
                if (!cur.includes(savedId)) cur.push(savedId);
                holder.storyModes = cur;
            } else {
                holder.storyModes = [savedId];
            }
            state.customStoryModeDraft = { openScope: '', editId: '', isBuiltin: false, name: '', prompt: '' };
            saveSettings();
            notifySuccessToast(tx(`Свой режим «${name}» сохранён!`, `Custom mode "${name}" saved!`));
            return renderWindow();
        }
        if (act === 'delete-custom-story-mode') {
            if (sess.frozen) return;
            const modeId = String(btn.dataset.modeId || '').trim();
            if (!modeId) return;
            const found = (cfg.customStoryModes || []).find((m) => m.id === modeId);
            cfg.customStoryModes = setActiveCustomStoryModes(
                (cfg.customStoryModes || []).filter((m) => m.id !== modeId),
            );
            for (const s of (cfg.sessions || [])) {
                if (s?.intake && Array.isArray(s.intake.storyModes)) {
                    const filtered = s.intake.storyModes.filter((id) => id !== modeId);
                    s.intake.storyModes = filtered.length > 0 ? filtered : ['natural_story'];
                }
                if (s?.gacha?.wishPrefs && Array.isArray(s.gacha.wishPrefs.storyModes)) {
                    const filteredG = s.gacha.wishPrefs.storyModes.filter((id) => id !== modeId);
                    s.gacha.wishPrefs.storyModes = filteredG.length > 0 ? filteredG : ['natural_story'];
                }
            }
            if (state.customStoryModeDraft?.editId === modeId) {
                state.customStoryModeDraft = { openScope: '', editId: '', name: '', prompt: '' };
            }
            saveSettings();
            if (found) {
                notifySuccessToast(tx(`Режим «${found.name}» удалён.`, `Mode "${found.name}" deleted.`));
            }
            return renderWindow();
        }
        if (act === 'clear-gacha-prefs') {
            if (sess.frozen) return;
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
            sess.gacha.dislikedTags = [];
            sess.gacha.dislikedNotes = [];
            saveSettings();
            notifySuccessToast(tx('Анкета Гачи очищена — включена максимальная рандомизация!', 'Gacha Questionnaire cleared — maximum randomization active!'));
            return renderWindow();
        }
        if (act === 'intake-step') {
            state.intakeStep = btn.dataset.step;
            return renderWindow();
        }
        if (act === 'matches-sub') {
            state.matchesSubTab = btn.dataset.sub;
            return renderWindow();
        }
        if (act === 'discover-sub') {
            state.discoverSubMode = btn.dataset.sub === 'gacha' ? 'gacha' : 'swipe';
            return renderWindow();
        }
        if (act === 'open-gacha-collection') {
            const wasUnpackedCards = state.wishRevealState?.phase === 'cards' && !state.wishRevealState?.banPromptShown;
            if (state.wishRevealState?.timerId) clearTimeout(state.wishRevealState.timerId);
            state.wishRevealState = null;
            if (wasUnpackedCards && sess.gacha?.askBansAfterPull !== false && (sess.gacha?.lastRevealBatch || []).length > 0) {
                state.gachaBanModal = {
                    cards: [...sess.gacha.lastRevealBatch],
                    draft: '',
                    nextDest: 'collection',
                };
                return renderWindow();
            }
            state.activeTab = 'matches';
            state.matchesSubTab = 'gacha_collection';
            return renderWindow();
        }
        if (act === 'go-to-gacha-banner') {
            state.activeTab = 'swipe';
            state.discoverSubMode = 'gacha';
            return renderWindow();
        }
        if (act === 'reopen-last-wish') {
            const batch = sess.gacha?.lastRevealBatch || [];
            if (batch.length) {
                const maxSt = Math.max(...batch.map((x) => Number(x.stars) || 3));
                state.wishRevealState = {
                    phase: sess.gacha?.sealedRevealPending ? 'sealed' : 'cards',
                    maxStars: maxSt,
                    isFusion: false,
                    banPromptShown: !sess.gacha?.sealedRevealPending,
                    timerId: null,
                };
                renderWindow();
            }
            return;
        }
        if (act === 'wish-skip-comet') {
            commitSealedGachaBatchToCollection(sess, cfg);
            if (state.wishRevealState) {
                if (state.wishRevealState.timerId) clearTimeout(state.wishRevealState.timerId);
                state.wishRevealState.phase = 'cards';
                state.wishRevealState.timerId = null;
            }
            return renderWindow();
        }
        if (act === 'close-wish-reveal') {
            const wasUnpackedCards = state.wishRevealState?.phase === 'cards' && !state.wishRevealState?.banPromptShown;
            if (state.wishRevealState?.timerId) clearTimeout(state.wishRevealState.timerId);
            state.wishRevealState = null;
            if (wasUnpackedCards && sess.gacha?.askBansAfterPull !== false && (sess.gacha?.lastRevealBatch || []).length > 0) {
                state.gachaBanModal = {
                    cards: [...sess.gacha.lastRevealBatch],
                    draft: '',
                    nextDest: '',
                };
            }
            return renderWindow();
        }
        if (act === 'open-gacha-ban-from-reveal') {
            const batch = sess.gacha?.lastRevealBatch || [];
            if (batch.length > 0) {
                if (state.wishRevealState) state.wishRevealState.banPromptShown = true;
                state.gachaBanModal = {
                    cards: [...batch],
                    draft: '',
                    nextDest: '',
                };
                renderWindow();
            }
            return;
        }
        if (act === 'open-gacha-ban-card') {
            const cid = String(btn.dataset.id || '');
            const cardObj = (sess.gacha?.collection || []).find((x) => x.id === cid)
                || (sess.gacha?.lastRevealBatch || []).find((x) => x.id === cid);
            if (cardObj) {
                state.gachaBanModal = {
                    cards: [cardObj],
                    draft: '',
                    nextDest: '',
                };
                renderWindow();
            }
            return;
        }
        if (act === 'close-gacha-ban-modal' || act === 'confirm-gacha-ban-modal') {
            const domDraftEl = win.querySelector('textarea[data-gacha-ban-draft="1"]');
            const pendingDraft = String(domDraftEl ? domDraftEl.value : (state.gachaBanModal?.draft || '')).trim();
            if (act === 'confirm-gacha-ban-modal' && pendingDraft && sess.gacha && !sess.frozen) {
                if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
                let merged = String(sess.gacha.wishPrefs.hardBans || '');
                for (const oldB of [...(sess.gacha.dislikedTags || []), ...(sess.gacha.dislikedNotes || [])]) {
                    merged = appendPhrasesToCommaField(merged, oldB, ', ');
                }
                sess.gacha.dislikedTags = [];
                sess.gacha.dislikedNotes = [];
                sess.gacha.wishPrefs.hardBans = appendPhrasesToCommaField(merged, pendingDraft, ', ');
                saveSettings();
            }
            const nextDest = state.gachaBanModal?.nextDest || '';
            state.gachaBanModal = null;
            if (nextDest === 'collection') {
                state.activeTab = 'matches';
                state.matchesSubTab = 'gacha_collection';
            }
            return renderWindow();
        }
        if (act === 'gacha-ban-open-prefs') {
            if (state.wishRevealState?.timerId) clearTimeout(state.wishRevealState.timerId);
            state.wishRevealState = null;
            state.gachaBanModal = null;
            state.activeTab = 'swipe';
            state.discoverSubMode = 'gacha';
            state.gachaDrawerOpen = true;
            state.gachaDrawerTab = 'wishes';
            return renderWindow();
        }
        if (act === 'quick-gacha-ban-tag') {
            if (sess.frozen || !sess.gacha) return;
            const tg = String(btn.dataset.tag || '').trim();
            if (!tg) return;
            if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
            let merged = String(sess.gacha.wishPrefs.hardBans || '');
            for (const oldB of [...(sess.gacha.dislikedTags || []), ...(sess.gacha.dislikedNotes || [])]) {
                merged = appendPhrasesToCommaField(merged, oldB, ', ');
            }
            sess.gacha.dislikedTags = [];
            sess.gacha.dislikedNotes = [];
            const parts = splitCommaFieldItems(tg);
            if (!parts.length) return;
            const allPresent = parts.every((p) => hasPhraseInCommaField(merged, p));
            if (allPresent) {
                for (const p of parts) {
                    if (hasPhraseInCommaField(merged, p)) {
                        merged = togglePhraseInCommaField(merged, p, ', ');
                    }
                }
            } else {
                merged = appendPhrasesToCommaField(merged, tg, ', ');
            }
            sess.gacha.wishPrefs.hardBans = merged;
            saveSettings();
            return renderWindow();
        }
        if (act === 'add-gacha-ban-note') {
            if (sess.frozen || !sess.gacha) return;
            const domDraftEl = win.querySelector('textarea[data-gacha-ban-draft="1"]');
            const txt = String(domDraftEl ? domDraftEl.value : (state.gachaBanModal?.draft || '')).trim();
            if (!txt) {
                notifyToast(tx('Впишите стоп-слово или фразу для Баннера Гачи.', 'Enter a word or phrase to block in Gacha.'), true);
                return;
            }
            if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
            let merged = String(sess.gacha.wishPrefs.hardBans || '');
            for (const oldB of [...(sess.gacha.dislikedTags || []), ...(sess.gacha.dislikedNotes || [])]) {
                merged = appendPhrasesToCommaField(merged, oldB, ', ');
            }
            sess.gacha.dislikedTags = [];
            sess.gacha.dislikedNotes = [];
            sess.gacha.wishPrefs.hardBans = appendPhrasesToCommaField(merged, txt, ', ');
            if (state.gachaBanModal) state.gachaBanModal.draft = '';
            saveSettings();
            notifyToast(tx('Добавлено в Запреты Баннера Гачи!', 'Added to Gacha Banner Bans!'));
            return renderWindow();
        }
        if (act === 'remove-gacha-ban-item') {
            if (sess.frozen || !sess.gacha) return;
            const targetTxt = String(btn.dataset.banText || '').trim();
            if (!targetTxt) return;
            if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
            let merged = String(sess.gacha.wishPrefs.hardBans || '');
            for (const oldB of [...(sess.gacha.dislikedTags || []), ...(sess.gacha.dislikedNotes || [])]) {
                merged = appendPhrasesToCommaField(merged, oldB, ', ');
            }
            sess.gacha.dislikedTags = [];
            sess.gacha.dislikedNotes = [];
            for (const p of splitCommaFieldItems(targetTxt)) {
                if (hasPhraseInCommaField(merged, p)) {
                    merged = togglePhraseInCommaField(merged, p, ', ');
                }
            }
            sess.gacha.wishPrefs.hardBans = merged;
            saveSettings();
            return renderWindow();
        }
        if (act === 'gacha-preset-tags') {
            if (sess.frozen) return;
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            sess.gacha.tagsInput = String(btn.dataset.tags || '');
            saveSettings();
            return renderWindow();
        }
        if (act === 'gacha-remove-tag') {
            if (sess.frozen || !sess.gacha) return;
            const curTags = parseGachaPlusTags(sess.gacha.tagsInput);
            curTags.splice(Number(btn.dataset.idx), 1);
            sess.gacha.tagsInput = curTags.join(' + ');
            saveSettings();
            return renderWindow();
        }
        const executePermanentSacrifice = async (targetId) => {
            if (!sess.gacha) return;
            const idx = (sess.gacha.collection || []).findIndex((x) => x.id === targetId);
            if (idx < 0 || !sess.gacha.collection?.[idx]) return;
            const target = sess.gacha.collection[idx];
            const gain = computeSacrificeWishGain(target.stars);
            sess.gacha.collection.splice(idx, 1);
            sess.gacha.lastRevealBatch = (sess.gacha.lastRevealBatch || []).filter((x) => x.id !== target.id);
            sess.gacha.fusionSlotIds = (sess.gacha.fusionSlotIds || []).filter((id) => id !== target.id);
            if (sess.blitz?.selectedCandidateRef === `gacha:${target.id}`) {
                sess.blitz.selectedCandidateRef = '__none__';
            }
            if (!cfg.gachaWallet) cfg.gachaWallet = createDefaultGachaWallet();

            const outcome = rollSacrificeOutcome({
                sacrificeFailEnabled: Boolean(cfg.gachaSacrificeFailEnabled),
                sacrificeFailChance: Number(cfg.gachaSacrificeFailChance) || 25,
            });

            if (!sess.gacha.lastRevealBatch.length && state.wishRevealState) {
                state.wishRevealState = null;
            }
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);

            if (outcome.failed) {
                const failMsg = getThemedSacrificeFailMessage(cfg.theme, target.name);
                state.lastSacrificeFailAlert = failMsg;
                persistGachaWalletImmediately(cfg);
                notifyToast(failMsg, true);
                return;
            }

            state.lastSacrificeFailAlert = '';
            cfg.gachaWallet.bonusWishes = Math.min(999, Math.max(0, Number(cfg.gachaWallet.bonusWishes) || 0) + gain);
            persistGachaWalletImmediately(cfg);
            const walletNow = syncGachaWallClockCooldown(sess, cfg);
            notifySuccessToast(
                tx(
                    `«${target.name}» (${target.stars} зв.) принесена в жертву навсегда: +${gain} Молитв (доступно: ${walletNow.totalWishes})!`,
                    `"${target.name}" (${target.stars} stars) sacrificed forever: +${gain} Prayers (available: ${walletNow.totalWishes})!`,
                ),
            );
        };

        if (act === 'cancel-sacrifice-ritual') {
            state.pendingSacrifice = null;
            return renderWindow();
        }
        if (act === 'confirm-sacrifice-ritual') {
            const pending = state.pendingSacrifice;
            state.pendingSacrifice = null;
            if (!pending) return renderWindow();
            if (!cfg.gachaWallet) cfg.gachaWallet = createDefaultGachaWallet();
            cfg.gachaWallet.firstSacrificeConfirmed = true;
            await executePermanentSacrifice(pending.id);
            return renderWindow();
        }
        if (act === 'sacrifice-gacha-idx' || act === 'sacrifice-gacha-id') {
            if (!sess.gacha) return;
            const idx = act === 'sacrifice-gacha-idx'
                ? Number(btn.dataset.idx)
                : (sess.gacha.collection || []).findIndex((x) => x.id === btn.dataset.id);
            if (idx < 0 || !sess.gacha.collection?.[idx]) return;
            const target = sess.gacha.collection[idx];
            const gain = computeSacrificeWishGain(target.stars);

            reconcileGachaWalletFromLocalStorage(cfg);
            // Always show irreversible destruction confirmation modal on EVERY sacrifice!
            state.pendingSacrifice = {
                id: target.id,
                name: target.name || tx('Незнакомец', 'Stranger'),
                stars: Number(target.stars) || 3,
                wishGain: gain,
            };
            return renderWindow();
        }
        if (act === 'gacha-wish') {
            if (sess.frozen) return;
            if (!ensureGachaNsfwAgeAllowed(sess)) return;
            recordSessionTagsIntoUserLibrary(sess, cfg);
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            if (sess.gacha.sealedRevealPending) {
                commitSealedGachaBatchToCollection(sess, cfg);
            }
            const walletInfo = syncGachaWallClockCooldown(sess, cfg);
            const { coolingDown, leftMs, maxCap, totalWishes } = walletInfo;
            const wantedCount = Number(btn.dataset.count) === 3 ? 3 : 1;

            if (cfg.gachaTimerEnabled !== false && totalWishes < wantedCount) {
                const msg = coolingDown
                    ? tx(
                        `Недостаточно Молитв (${totalWishes}/${wantedCount}). Пул восстановится через ${formatRemainingMs(leftMs)} — или принесите карту в жертву!`,
                        `Not enough Prayers (${totalWishes}/${wantedCount}). Pool recharges in ${formatRemainingMs(leftMs)} — or sacrifice a card!`,
                    )
                    : tx(
                        `Доступно Молитв: ${totalWishes} (нужно ${wantedCount}).`,
                        `Available Prayers: ${totalWishes} (${wantedCount} needed).`,
                    );
                notifyToast(msg, true);
                return renderWindow();
            }

            const liveTextarea = typeof document !== 'undefined' ? document.getElementById('nmf-gacha-tags-textarea') : null;
            if (liveTextarea) sess.gacha.tagsInput = liveTextarea.value;
            const plusTags = parseGachaPlusTags(sess.gacha.tagsInput);
            if (plusTags.length < 3 || plusTags.length > 10) {
                notifyToast(tx('Впишите от 3 до 10 тегов через знак «+» или запятую.', 'Enter 3 to 10 tags separated by "+" or comma.'), true);
                return;
            }
            const count = cfg.gachaTimerEnabled === false ? wantedCount : Math.min(wantedCount, totalWishes);

            // External cryptographic randomizer with optional user Luck Rigging!
            const roll = rollGachaCycleRarities(count, Number(cfg.gachaWallet?.freeSpentInCycle) || 0, undefined, {
                maxCycleLimit: maxCap,
                startPitySince4Plus: Number(cfg.gachaWallet?.pitySince4Plus) || 0,
                luckMode: cfg.gachaLuckMode || 'fair',
            });

            await withBusy(count > 1 ? tx(`Молитва Призыва ×${count}`, `Summon Prayer ×${count}`) : tx('Молитва Призыва ×1', 'Summon Prayer ×1'), async (signal) => {
                state.busyIsGachaSummon = true;
                const req = buildGachaSummonRequest(sess, plusTags, roll.rarities, cfg.transportMode, {
                    savedVault: cfg.savedVault || [],
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                });
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const drops = parseGachaSummonResponse(raw, roll.rarities, plusTags, sess.intake.playerNameMode || 'macro').slice(0, count);
                if (!drops.length) throw new Error(tx('Не удалось распознать выбитых героев.', 'Could not parse summoned characters.'));

                // Checkpoint #0 IMMEDIATELY after text generation (before Art #1 starts!) so mobile tab reload NEVER loses any of the summoned cards!
                spendGachaWalletWishes(cfg.gachaWallet, drops.length, {
                    maxCap,
                    timerEnabled: cfg.gachaTimerEnabled !== false,
                    cooldownMinutes: Number(cfg.gachaCooldownMinutes) || 120,
                    nowMs: Date.now(),
                });
                cfg.gachaWallet.pitySince4Plus = roll.nextPitySince4Plus;
                sess.gacha.totalPulls = (Number(sess.gacha.totalPulls) || 0) + drops.length;
                // Keep sealed inside lastRevealBatch until the user clicks the card back — ZERO early collection spoilers!
                sess.gacha.lastRevealBatch = drops;
                sess.gacha.sealedRevealPending = true;
                persistGachaWalletImmediately(cfg);
                saveSettingsImmediate();

                if (cfg.autoArtWithCards && cfg.imageSource !== 'off' && detectImageExtensions().hasAny) {
                    for (let i = 0; i < drops.length; i += 1) {
                        if (signal.aborted) break;
                        try {
                            await generateImmediateArtForEntity(drops[i], {
                                sess,
                                cfg,
                                signal,
                                isGacha: true,
                                index: i,
                                total: drops.length,
                            });
                            // Flush each completed card artwork immediately to disk!
                            saveSettingsImmediate();
                        } catch (artStepErr) {
                            if (signal.aborted) break;
                            console.warn('[NexusMatch Forge] Gacha auto-art skipped due to error:', artStepErr);
                            notifyToast(tx(
                                `Карты призыва получены, но иллюстрацию не удалось отрисовать: ${artStepErr?.message || artStepErr}`,
                                `Summon cards received, but artwork failed: ${artStepErr?.message || artStepErr}`,
                            ), true);
                            break;
                        }
                    }
                }

                const maxSt = Math.max(...drops.map((x) => Number(x.stars) || 3));
                if (!isForgeDialogVisible() || state.busyMinimized || state.activeTab !== 'swipe' || state.discoverSubMode !== 'gacha') {
                    state.pendingWishReveal = { sessionId: sess.id, maxStars: maxSt, isFusion: false };
                } else {
                    openWishRevealAnimation(maxSt, false);
                }
            }, { taskType: 'llm', cancellable: true });
            return;
        }
        if (act === 'gacha-toggle-fusion-slot') {
            if (!sess.gacha) return;
            const cid = String(btn.dataset.id || '');
            if (sess.gacha.altarMode === 'ascend') {
                const col = sess.gacha.collection || [];
                const cardObj = col.find((x) => x.id === cid);
                if (!cardObj) return;
                if (!Array.isArray(sess.gacha.ascendSacrificeIds)) sess.gacha.ascendSacrificeIds = [];
                if (sess.gacha.ascendTargetId === cid) {
                    sess.gacha.ascendTargetId = '';
                } else if (sess.gacha.ascendSacrificeIds.includes(cid)) {
                    sess.gacha.ascendSacrificeIds = sess.gacha.ascendSacrificeIds.filter((id) => id !== cid);
                } else if (!sess.gacha.ascendTargetId) {
                    if ((Number(cardObj.stars) || 1) >= 5) {
                        notifyToast(tx('Карта 5 зв. уже на высшей ступени — выберите карту 1–4 зв. в качестве цели возвышения.', '5-star cards are already at max rank — pick a 1-4 star card to ascend.'), true);
                        return;
                    }
                    sess.gacha.ascendTargetId = cid;
                    sess.gacha.ascendSacrificeIds = sess.gacha.ascendSacrificeIds.filter((id) => id !== cid);
                } else {
                    sess.gacha.ascendSacrificeIds.push(cid);
                }
                saveSettings();
                return renderWindow();
            }
            if (!Array.isArray(sess.gacha.fusionSlotIds)) sess.gacha.fusionSlotIds = [];
            const idx = sess.gacha.fusionSlotIds.indexOf(cid);
            if (idx >= 0) {
                sess.gacha.fusionSlotIds.splice(idx, 1);
            } else {
                if (sess.gacha.fusionSlotIds.length >= 3) {
                    notifyToast(tx('В Алтарь Слияния можно поместить максимум 3 карточки.', 'You can place at most 3 cards on the Altar.'), true);
                    return;
                }
                sess.gacha.fusionSlotIds.push(cid);
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-gacha-altar-mode') {
            if (!sess.gacha) return;
            sess.gacha.altarMode = btn.dataset.amode === 'ascend' ? 'ascend' : 'fusion';
            saveSettings();
            return renderWindow();
        }
        if (act === 'remove-ascend-sacrifice') {
            if (!sess.gacha) return;
            const rid = String(btn.dataset.id || '');
            sess.gacha.ascendSacrificeIds = (sess.gacha.ascendSacrificeIds || []).filter((id) => id !== rid);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-ascend-ai') {
            if (!sess.gacha) return;
            sess.gacha.ascendWithAi = !(sess.gacha.ascendWithAi !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-ascend-art') {
            if (!sess.gacha) return;
            sess.gacha.ascendUpdateArt = !Boolean(sess.gacha.ascendUpdateArt);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-ascend-portref') {
            if (!sess.gacha) return;
            sess.gacha.ascendKeepPortraitRef = !Boolean(sess.gacha.ascendKeepPortraitRef);
            saveSettings();
            return renderWindow();
        }
        if (act === 'gacha-clear-ascend') {
            if (sess.gacha) {
                sess.gacha.ascendTargetId = '';
                sess.gacha.ascendSacrificeIds = [];
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'gacha-run-ascend') {
            if (sess.frozen || !sess.gacha) return;
            const col = sess.gacha.collection || [];
            const targetCard = col.find((x) => x.id === sess.gacha.ascendTargetId);
            if (!targetCard) {
                notifyToast(tx('Выберите карту 1–4 зв. для возвышения.', 'Select a 1-4 star card to ascend.'), true);
                return;
            }
            const sacIds = Array.isArray(sess.gacha.ascendSacrificeIds)
                ? sess.gacha.ascendSacrificeIds.filter((id) => id !== targetCard.id)
                : [];
            const sacrificeCards = sacIds.map((id) => col.find((x) => x.id === id)).filter(Boolean);
            const prog = evaluateGachaAscensionProgress(targetCard, sacrificeCards);
            if (prog.isMaxStars) {
                notifyToast(tx('Эта карта уже достигла высшей ступени 5 зв.!', 'This card is already at max 5-star rank!'), true);
                return;
            }
            if (!prog.canAscend) {
                notifyToast(tx(`Недостаточно очков жертв: нужно ещё ${prog.missingPoints}.`, `Need ${prog.missingPoints} more sacrifice point(s).`), true);
                return;
            }
            const nextStars = prog.nextStars;
            const rarityCodeMap = { 1: 'C', 2: 'UC', 3: 'R', 4: 'SR', 5: 'SSR' };
            const sacSet = new Set(sacrificeCards.map((s) => s.id));

            if (sess.gacha.ascendWithAi === false) {
                targetCard.stars = nextStars;
                targetCard.rarity = rarityCodeMap[nextStars] || 'R';
                sess.gacha.collection = col.filter((x) => !sacSet.has(x.id));
                sess.gacha.fusionSlotIds = (sess.gacha.fusionSlotIds || []).filter((id) => !sacSet.has(id));
                sess.gacha.ascendSacrificeIds = [];
                if (nextStars >= 5) sess.gacha.ascendTargetId = '';
                clearDanglingCandidateRefs(sess);
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                saveSettings();
                notifySuccessToast(tx(`Карта «${targetCard.name}» возвышена до ${nextStars} зв.!`, `"${targetCard.name}" ascended to ${nextStars} stars!`));
                return renderWindow();
            }

            const domAscendHint = win.querySelector('[data-gacha="ascendHint"]');
            if (domAscendHint) sess.gacha.ascendHint = domAscendHint.value;

            state.altarFusionBusy = true;
            state.altarDonorSnapshot = sacrificeCards.map((d) => ({ name: d.name, stars: d.stars }));
            renderWindow();

            try {
                await withBusy(tx(`Возвышение карты: ${prog.curStars} -> ${nextStars} зв.`, `Card Ascension: ${prog.curStars} -> ${nextStars} st.`), async (signal) => {
                    const prevPortraitUrl = await resolveEntityAvatarUrlAsync(targetCard) || '';
                    const req = buildGachaStarAscensionRequest(sess, targetCard, nextStars, cfg.transportMode, {
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        ascendHint: sess.gacha.ascendHint || '',
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: cfg.transportMode,
                        presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                        signal,
                    });
                    const evolved = parseGachaStarAscensionResponse(
                        raw,
                        targetCard,
                        nextStars,
                        sess.intake?.playerNameMode || 'macro',
                    );
                    targetCard.stars = nextStars;
                    targetCard.rarity = evolved.rarity;
                    if (evolved.epithet) targetCard.epithet = evolved.epithet;
                    if (evolved.archetype) targetCard.archetype = evolved.archetype;
                    if (evolved.pitch) targetCard.pitch = evolved.pitch;
                    if (evolved.appearance) targetCard.appearance = evolved.appearance;
                    if (evolved.quote) targetCard.quote = evolved.quote;
                    if (evolved.imagePrompt) targetCard.imagePrompt = evolved.imagePrompt;
                    const canRenderArt = detectImageExtensions().hasAny && cfg.imageSource !== 'off';
                    const willRenderAscensionArt = Boolean(canRenderArt && !sess.gacha.altarReviewPromptModal && sess.gacha.ascendUpdateArt !== false);
                    if (willRenderAscensionArt) targetCard.ascensionArtPending = true;

                    sess.gacha.collection = (sess.gacha.collection || []).filter((x) => !sacSet.has(x.id));
                    sess.gacha.fusionSlotIds = (sess.gacha.fusionSlotIds || []).filter((id) => !sacSet.has(id));
                    sess.gacha.ascendSacrificeIds = [];
                    sess.gacha.ascendHint = '';
                    if (nextStars >= 5) sess.gacha.ascendTargetId = '';
                    clearDanglingCandidateRefs(sess);
                    await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                    saveSettingsImmediate();

                    if (sess.gacha.altarReviewPromptModal) {
                        state.altarArtStageModal = {
                            kind: 'ascend',
                            card: targetCard,
                            prevPortraitUrl,
                            donorRefUrls: [],
                            useRef: Boolean(sess.gacha.ascendKeepPortraitRef && prevPortraitUrl),
                        };
                    } else {
                        if (sess.gacha.ascendUpdateArt !== false && canRenderArt && !signal.aborted) {
                            const portraitRefUrl = sess.gacha.ascendKeepPortraitRef ? prevPortraitUrl : '';
                            state.unseenArtIds.delete(String(targetCard.id));
                            try {
                                const artCreated = await generateImmediateArtForEntity(targetCard, {
                                    sess,
                                    cfg,
                                    signal,
                                    isGacha: true,
                                    isAscension: true,
                                    explicitPortraitRefUrl: portraitRefUrl,
                                    index: 0,
                                    total: 1,
                                });
                                saveSettingsImmediate();
                                if (!artCreated && !signal.aborted) {
                                    throw new Error(state.artErrors.get(targetCard.id) || tx('Не удалось обновить портрет.', 'Could not update the portrait.'));
                                }
                            } catch (ascArtErr) {
                                if (!signal.aborted) {
                                    notifyToast(tx(`Карта возвышена, но фото не удалось создать: ${ascArtErr.message || ascArtErr}`, `Card ascended, but art failed: ${ascArtErr.message || ascArtErr}`), true);
                                }
                            }
                        }
                        notifySuccessToast(tx(`Карта «${targetCard.name}» возвышена до ${nextStars} зв.!`, `"${targetCard.name}" ascended to ${nextStars} stars!`));
                    }
                }, { taskType: 'llm', cancellable: true });
            } finally {
                state.altarFusionBusy = false;
                state.altarDonorSnapshot = [];
                renderWindow();
            }
            return;
        }
        if (act === 'gacha-clear-fusion') {
            if (sess.gacha) {
                sess.gacha.fusionSlotIds = [];
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'toggle-gacha-ascend-art') {
            if (sess.gacha) {
                sess.gacha.ascendUpdateArt = !(sess.gacha.ascendUpdateArt !== false);
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'toggle-gacha-altar-review-modal') {
            if (sess.gacha) {
                sess.gacha.altarReviewPromptModal = !Boolean(sess.gacha.altarReviewPromptModal);
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'toggle-gacha-fusion-artrefs') {
            if (sess.gacha) {
                sess.gacha.fusionArtRefs = !sess.gacha.fusionArtRefs;
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'gacha-run-fusion') {
            if (sess.frozen || !sess.gacha) return;
            if (!ensureGachaNsfwAgeAllowed(sess)) return;
            if (sess.gacha.sealedRevealPending) {
                commitSealedGachaBatchToCollection(sess, cfg);
            }
            const domFusionHint = win.querySelector('[data-gacha="fusionHint"]');
            if (domFusionHint) sess.gacha.fusionHint = domFusionHint.value;
            const col = sess.gacha.collection || [];
            const donors = (sess.gacha.fusionSlotIds || []).map((id) => col.find((x) => x.id === id)).filter(Boolean);
            if (donors.length < 2) {
                notifyToast(tx('Выберите минимум 2 карточки из Коллекции для Слияния.', 'Select at least 2 cards from Collection for Fusion.'), true);
                return;
            }
            const donorRefUrls = donors.map((d) => resolveEntityAvatarUrl(d)).filter(Boolean);

            state.altarFusionBusy = true;
            state.altarDonorSnapshot = donors.map((d) => ({ name: d.name, stars: d.stars }));
            renderWindow();

            try {
                await withBusy(tx('Этап 1 · Синтез Алтаря: анкета и промпт', 'Stage 1 · Altar Synthesis: profile & prompt'), async (signal) => {
                    const hintUsed = sess.gacha.fusionHint || '';
                    const req = buildGachaFusionRequest(sess, donors, hintUsed, cfg.transportMode, {
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: cfg.transportMode,
                        presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                        signal,
                    });
                    const born = parseGachaFusionResponse(raw, donors, sess.intake.playerNameMode || 'macro', hintUsed);
                    if (signal.aborted) throw new Error('Cancelled');

                    const consumedIds = new Set(donors.map((d) => d.id));
                    sess.gacha.collection = (sess.gacha.collection || []).filter((x) => !consumedIds.has(x.id));
                    sess.gacha.lastRevealBatch = (sess.gacha.lastRevealBatch || []).filter((x) => !consumedIds.has(x.id));
                    for (const cid of consumedIds) {
                        clearDanglingCandidateRefs(sess, `gacha:${cid}`);
                    }
                    await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                    sess.gacha.lastRevealBatch = [born];
                    sess.gacha.sealedRevealPending = true;
                    sess.gacha.fusionSlotIds = [];
                    sess.gacha.fusionHint = '';
                    saveSettingsImmediate();

                    const canRenderArt = detectImageExtensions().hasAny && cfg.imageSource !== 'off';
                    if (sess.gacha.altarReviewPromptModal) {
                        state.altarArtStageModal = {
                            kind: 'fusion',
                            card: born,
                            prevPortraitUrl: '',
                            donorRefUrls,
                            useRef: Boolean(sess.gacha.fusionArtRefs && donorRefUrls.length > 0),
                        };
                    } else {
                        if (cfg.autoArtWithCards && canRenderArt && !signal.aborted) {
                            const refList = (sess.gacha.fusionArtRefs && donorRefUrls.length > 0) ? donorRefUrls : null;
                            try {
                                await generateImmediateArtForEntity(born, {
                                    sess,
                                    cfg,
                                    signal,
                                    isGacha: true,
                                    explicitFusionRefUrls: refList,
                                    index: 0,
                                    total: 1,
                                });
                                saveSettingsImmediate();
                            } catch (fusArtErr) {
                                if (!signal.aborted) {
                                    notifyToast(tx(`Герой Алтаря создан, но фото не удалось сгенерировать: ${fusArtErr.message || fusArtErr}`, `Altar hero created, but art failed: ${fusArtErr.message || fusArtErr}`), true);
                                }
                            }
                        }
                        startWishCometAndFlip(Number(born.stars) || 5, true);
                    }
                }, { taskType: 'llm', cancellable: true });
            } finally {
                state.altarFusionBusy = false;
                state.altarDonorSnapshot = [];
                renderWindow();
            }
            return;
        }
        if (act === 'toggle-altar-stage-ref') {
            if (state.altarArtStageModal) {
                state.altarArtStageModal.useRef = !Boolean(state.altarArtStageModal.useRef);
                renderWindow();
            }
            return;
        }
        if (act === 'altar-stage-save-no-art' || act === 'altar-stage-generate-art') {
            const stg = state.altarArtStageModal;
            if (!stg || !stg.card) {
                state.altarArtStageModal = null;
                return renderWindow();
            }
            const domLooksEl = win.querySelector('textarea[data-altar-stage-field="appearance"]');
            const domImgPrEl = win.querySelector('textarea[data-altar-stage-field="imagePrompt"]');
            if (domLooksEl) stg.card.appearance = domLooksEl.value.trim();
            if (domImgPrEl) stg.card.imagePrompt = domImgPrEl.value.trim();
            saveSettings();

            const isFusion = stg.kind === 'fusion';
            const cardRef = stg.card;
            const refList = isFusion && stg.useRef ? (stg.donorRefUrls || []) : [];
            const portraitRefUrl = !isFusion && sess.gacha?.ascendKeepPortraitRef
                ? (stg.prevPortraitUrl || await resolveEntityAvatarUrlAsync(cardRef))
                : '';
            state.altarArtStageModal = null;

            if (act === 'altar-stage-generate-art' && detectImageExtensions().hasAny && cfg.imageSource !== 'off') {
                await withBusy(
                    isFusion
                        ? tx(`Этап 2 · Создаём фото «${cardRef.name}»`, `Stage 2 · Rendering photo for "${cardRef.name}"`)
                        : tx(`Этап 2 · Обновляем фото «${cardRef.name}»`, `Stage 2 · Rendering upgraded photo for "${cardRef.name}"`),
                    async (signal) => {
                        state.unseenArtIds.delete(String(cardRef.id));
                        if (!isFusion) cardRef.ascensionArtPending = true;
                        const artCreated = await generateImmediateArtForEntity(cardRef, {
                            sess,
                            cfg,
                            signal,
                            isGacha: true,
                            isAscension: !isFusion,
                            explicitPortraitRefUrl: portraitRefUrl,
                            explicitFusionRefUrls: refList.length > 0 ? refList : null,
                            index: 0,
                            total: 1,
                        });
                        saveSettings();
                        if (!artCreated && !signal.aborted) {
                            throw new Error(state.artErrors.get(cardRef.id) || tx('Не удалось создать портрет.', 'Could not generate the portrait.'));
                        }
                    },
                    { taskType: 'art', cancellable: true },
                );
            }

            if (isFusion) {
                if (sess.gacha?.sealedRevealPending) {
                    startWishCometAndFlip(Number(cardRef.stars) || 5, true);
                } else {
                    notifySuccessToast(tx(`Герой Алтаря «${cardRef.name}» обновлён!`, `Altar hero "${cardRef.name}" updated!`));
                }
            } else {
                notifySuccessToast(tx(`Карта «${cardRef.name}» улучшена до ${cardRef.stars} зв.!`, `"${cardRef.name}" upgraded to ${cardRef.stars} stars!`));
            }
            return renderWindow();
        }
        if (act === 'regen-altar-char') {
            if (sess.frozen || !sess.gacha) return;
            if (!ensureGachaNsfwAgeAllowed(sess)) return;
            const cid = String(btn.dataset.id || '');
            const colIdx = (sess.gacha.collection || []).findIndex((x) => x.id === cid);
            const target = colIdx >= 0
                ? sess.gacha.collection[colIdx]
                : (sess.gacha.lastRevealBatch || []).find((x) => x.id === cid);
            if (!target || !target.fusedFromNames?.length) return;

            const savedDonors = Array.isArray(target.fusedFromDonors) && target.fusedFromDonors.length >= 2
                ? target.fusedFromDonors
                : target.fusedFromNames.map((nm) => ({
                    name: nm,
                    stars: target.stars || 4,
                    archetype: target.archetype || '',
                    pitch: '',
                    appearance: '',
                    tags: target.tags || [],
                }));
            const savedHint = [
                target.fusionHintUsed || '',
                `IMPORTANT: Create a COMPLETELY DIFFERENT character and concept from "${target.name}" while fusing these donor souls anew!`,
            ].filter(Boolean).join(' — ');

            await withBusy(tx('Этап 1 · Перерождение героя на Алтаре', 'Stage 1 · Reforging Altar hero'), async (signal) => {
                const req = buildGachaFusionRequest(sess, savedDonors, savedHint, cfg.transportMode, {
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                });
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const reborn = parseGachaFusionResponse(raw, savedDonors, sess.intake.playerNameMode || 'macro', target.fusionHintUsed || '');
                reborn.id = target.id;
                reborn.stars = target.stars || reborn.stars;
                reborn.fusedFromNames = [...target.fusedFromNames];
                reborn.fusedFromDonors = savedDonors;
                reborn.fusionHintUsed = target.fusionHintUsed || '';
                if (signal.aborted) throw new Error('Cancelled');

                state.unseenArtIds.delete(String(target.id));
                if (colIdx >= 0) sess.gacha.collection[colIdx] = reborn;
                const revIdx = (sess.gacha.lastRevealBatch || []).findIndex((x) => x.id === cid);
                if (revIdx >= 0) sess.gacha.lastRevealBatch[revIdx] = reborn;

                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                saveSettingsImmediate();

                const canRenderArt = detectImageExtensions().hasAny && cfg.imageSource !== 'off';
                if (sess.gacha.altarReviewPromptModal) {
                    state.altarArtStageModal = {
                        kind: 'fusion',
                        card: reborn,
                        prevPortraitUrl: '',
                        donorRefUrls: [],
                        useRef: false,
                    };
                } else if (cfg.autoArtWithCards && canRenderArt && !signal.aborted) {
                    try {
                        await generateImmediateArtForEntity(reborn, {
                            sess,
                            cfg,
                            signal,
                            isGacha: true,
                            index: 0,
                            total: 1,
                        });
                        saveSettingsImmediate();
                    } catch {}
                }
            }, { taskType: 'llm', cancellable: true });
            return;
        }
        if (act === 'gen-gacha-item-art') {
            const cid = String(btn.dataset.id || '');
            const item = (sess.gacha?.collection || []).find((x) => x.id === cid)
                || (sess.gacha?.lastRevealBatch || []).find((x) => x.id === cid);
            if (item) triggerCandidateArtInBackground(item, true, null, { skipAscensionReference: true });
            return;
        }
        if (act === 'expand-gacha') {
            const item = sess.gacha?.collection?.[Number(btn.dataset.idx)];
            if (item) {
                state.wishRevealState = null;
                await expandCandidateIntoFullCard(sess, item, cfg.transportMode);
            }
            return;
        }
        if (act === 'expand-gacha-id') {
            const cid = String(btn.dataset.id || '');
            const item = (sess.gacha?.collection || []).find((x) => x.id === cid)
                || (sess.gacha?.lastRevealBatch || []).find((x) => x.id === cid);
            if (item) {
                if (state.wishRevealState?.timerId) clearTimeout(state.wishRevealState.timerId);
                state.wishRevealState = null;
                await expandCandidateIntoFullCard(sess, item, cfg.transportMode);
            }
            return;
        }
        if (act === 'del-gacha') {
            const idx = Number(btn.dataset.idx);
            const removed = sess.gacha?.collection?.splice(idx, 1)?.[0];
            if (removed) {
                if (Array.isArray(sess.gacha?.fusionSlotIds)) {
                    sess.gacha.fusionSlotIds = sess.gacha.fusionSlotIds.filter((id) => id !== removed.id);
                }
                if (Array.isArray(sess.gacha?.lastRevealBatch)) {
                    sess.gacha.lastRevealBatch = sess.gacha.lastRevealBatch.filter((x) => x.id !== removed.id);
                }
                clearDanglingCandidateRefs(sess, `gacha:${removed.id}`);
            }
            saveSettings();
            renderWindow();
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'use-card-avatar-as-ref') {
            const curImg = resolveEntityAvatarUrl(sess.card);
            if (curImg) {
                if (!sess.artRefCustom) sess.artRefCustom = { avatarId: '', avatarDataUrl: '', description: '' };
                await assignEntityMediaWithFallback(sess.artRefCustom, curImg, sess.artRefCustom.avatarId || '');
                saveSettings();
                notifyToast('Аватар текущего Профиля установлен как референс внешности.');
                renderWindow();
            }
            return;
        }
        if (act === 'clear-custom-ref') {
            if (sess.artRefCustom) {
                sess.artRefCustom.avatarId = '';
                sess.artRefCustom.avatarDataUrl = '';
                sess.artRefCustom.description = '';
                saveSettings();
                renderWindow();
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                return;
            }
            return renderWindow();
        }
        if (act === 'toggle-sessions-drawer') {
            state.sessionsDrawerOpen = !state.sessionsDrawerOpen;
            if (state.sessionsDrawerOpen) {
                state.themeDrawerOpen = false;
                state.settingsDrawerOpen = false;
                state.thoughtsDrawerOpen = false;
            }
            return renderWindow();
        }
        if (act === 'editor-sub') {
            state.editorSubTab = btn.dataset.sub;
            return renderWindow();
        }
        if (act === 'create-submode') {
            sess.architect.subMode = btn.dataset.sub;
            saveSettings();
            return renderWindow();
        }
        if (act === 'create-submode-nav' || act === 'switch-tab') {
            sess.homeCompleted = true;
            saveSettings();
            state.activeTab = btn.dataset.tab;
            return renderWindow();
        }
        if (act === 'toggle-swipe-opts') {
            state.swipeControlsOpen = !state.swipeControlsOpen;
            return renderWindow();
        }
        if (act === 'toggle-thoughts') {
            state.thoughtsDrawerOpen = !state.thoughtsDrawerOpen;
            if (state.thoughtsDrawerOpen) {
                state.themeDrawerOpen = false;
                state.settingsDrawerOpen = false;
                state.sessionsDrawerOpen = false;
            }
            return renderWindow();
        }
        if (act === 'toggle-themes') {
            state.themeDrawerOpen = !state.themeDrawerOpen;
            if (state.themeDrawerOpen) {
                state.settingsDrawerOpen = false;
                state.thoughtsDrawerOpen = false;
                state.sessionsDrawerOpen = false;
            }
            return renderWindow();
        }
        if (act === 'toggle-settings') {
            state.settingsDrawerOpen = !state.settingsDrawerOpen;
            if (state.settingsDrawerOpen) {
                state.themeDrawerOpen = false;
                state.thoughtsDrawerOpen = false;
                state.sessionsDrawerOpen = false;
            }
            return renderWindow();
        }
        if (act === 'pick-theme') {
            cfg.theme = btn.dataset.theme;
            saveSettings();
            syncExtSettingsPanel();
            return renderWindow();
        }
        if (act === 'reset-correction-prompt') {
            cfg.presetCorrectionPrompt = DEFAULT_PRESET_CORRECTION_PROMPT;
            saveSettings();
            notifyToast('Промпт коррекции сброшен к стандартному.');
            return renderWindow();
        }
        if (act === 'new-session') {
            recordSessionTagsIntoUserLibrary(sess, cfg);
            resetTransientSessionModals();
            state.homeOpenCards.sessions = false;
            state.sessionsSheetOpen = false;
            state.activeTab = 'home';
            state.sessionsDrawerOpen = false;
            const ns = createDefaultSession(cfg.sessions.length + 1);
            const defProf = cfg.defaultStyleProfileId
                ? (cfg.styleProfiles || []).find((p) => p.id === cfg.defaultStyleProfileId)
                : null;
            if (defProf) {
                applyStyleProfileToIntake(ns.intake, defProf, cfg);
                syncExtSettingsPanel();
            }
            cfg.sessions.push(ns);
            cfg.activeSessionId = ns.id;
            saveSettings();
            return renderWindow();
        }
        if (act === 'create-preset-session') {
            recordSessionTagsIntoUserLibrary(sess, cfg);
            resetTransientSessionModals();
            const tplId = String(btn.dataset.tpl || '');
            const ns = populateSessionFromPresetTemplate(
                createDefaultSession(cfg.sessions.length + 1),
                tplId,
                getUiLang(),
            );
            const defProf = cfg.defaultStyleProfileId
                ? (cfg.styleProfiles || []).find((p) => p.id === cfg.defaultStyleProfileId)
                : null;
            if (defProf) {
                applyStyleProfileToIntake(ns.intake, defProf, cfg);
                syncExtSettingsPanel();
            }
            cfg.sessions.push(ns);
            cfg.activeSessionId = ns.id;
            state.homeOpenCards.sessions = false;
            state.sessionsSheetOpen = false;
            state.activeTab = 'home';
            saveSettings();
            notifySuccessToast(tx(`Создана готовая сессия «${ns.title}» (под язык Таверны)!`, `Created preset session "${ns.title}" (tuned to Tavern language)!`));
            return renderWindow();
        }
        if (act === 'switch-session') {
            resetTransientSessionModals();
            state.homeOpenCards.sessions = false;
            state.sessionsSheetOpen = false;
            cfg.activeSessionId = btn.dataset.sid;
            saveSettings();
            renderWindow();
            await hydrateSessionsMedia(cfg.sessions, [], cfg.savedVault || []);
            return renderWindow();
        }
        if (act === 'toggle-freeze') {
            sess.frozen = !sess.frozen;
            saveSettings();
            return renderWindow();
        }
        if (act === 'rename-session') {
            const nextName = window.prompt('Новое название сессии:', sess.title);
            if (nextName && nextName.trim()) {
                sess.title = nextName.trim().slice(0, 32);
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'delete-session') {
            if (cfg.sessions.length <= 1) return;
            if (state.busy || state.altarFusionBusy || state.editorArtLoading || state.loadingArtIds.size > 0) {
                notifyToast(tx('Сначала дождитесь завершения или отмените активную генерацию.', 'Wait for or cancel active generation before deleting a session.'), true);
                return;
            }
            if (!window.confirm(tx(`Удалить «${sess.title}»?`, `Delete "${sess.title}"?`))) return;
            resetTransientSessionModals();
            if (state.pendingWishReveal?.sessionId === sess.id) state.pendingWishReveal = null;
            if (state.pendingMatchReveal?.sessionId === sess.id) state.pendingMatchReveal = false;
            cfg.sessions = cfg.sessions.filter((s) => s.id !== sess.id);
            cfg.activeSessionId = cfg.sessions[0].id;
            saveSettings();
            renderWindow();
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'toggle-genre') {
            if (sess.frozen) return;
            const g = String(btn.dataset.genre || '').trim();
            if (!g) return;
            sess.intake.settingEra = togglePhraseInCommaField(sess.intake.settingEra || '', g, ', ');
            const inp = win.querySelector('[data-intake="settingEra"]');
            if (inp) {
                inp.value = sess.intake.settingEra;
            }
            if (!state.openTagSpoilers) state.openTagSpoilers = {};
            state.openTagSpoilers.intake_settingEra = true;
            syncLiveIntakeIndicatorsInDom(win, sess);
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-art-studio-room') {
            state.gachaPrefsOpen = false;
            state.activeTab = 'art';
            return renderWindow();
        }
        if (act === 'toggle-auto-art-cards' || act === 'toggle-tinder-autoart') {
            cfg.autoArtWithCards = !Boolean(cfg.autoArtWithCards);
            if (sess?.tinder) sess.tinder.autoArt = cfg.autoArtWithCards;
            saveSettings();
            if (cfg.autoArtWithCards) {
                const hasGen = cfg.imageSource !== 'off' && detectImageExtensions().hasAny;
                const srcSummary = humanizeImageSourceLabel(resolveAutoImageSourceSummary(cfg.imageSource, cfg.imageProfileId));
                if (hasGen) {
                    notifySuccessToast(tx(
                        `Карточки сразу с артом: ВКЛ · Настройки генератора, пропорций и референсов берутся из «Арт-мастерской» (${srcSummary}).`,
                        `Immediate Card Art: ON · Generator, aspect ratio & references are taken from Art Studio (${srcSummary}).`,
                    ));
                } else {
                    notifyToast(tx(
                        'Карточки сразу с артом: ВКЛ, но генератор картинок не активен — проверьте «Арт-мастерскую»!',
                        'Immediate Card Art: ON, but no image generator is active — check Art Studio settings!',
                    ), true);
                }
            } else {
                notifyToast(tx(
                    'Карточки сразу с артом: ВЫКЛ (иллюстрации можно создавать вручную по кнопке на карточке).',
                    'Immediate Card Art: OFF (you can generate illustrations manually on any card).',
                ));
            }
            return renderWindow();
        }
        if (act === 'toggle-safe-fandom-art') {
            cfg.safeFandomArtPrompt = !Boolean(cfg.safeFandomArtPrompt);
            saveSettings();
            notifyToast(cfg.safeFandomArtPrompt
                ? tx(
                    'Арт-промпт без имён: ВКЛ · В запросе картинки убираются имена героев, фандомов и актёров (параметры рендера берутся из «Арт-мастерской»).',
                    'Safe Art Prompt: ON · Character, franchise & actor names are omitted from image_prompt (render settings come from Art Studio).',
                )
                : tx(
                    'Арт-промпт без имён: ВЫКЛ · Нейросеть снова может указывать имена героев в запросе картинки.',
                    'Safe Art Prompt: OFF · AI may include canonical character names in image_prompt again.',
                ));
            return renderWindow();
        }
        if (act === 'toggle-blitz-choices') {
            if (sess.frozen) return;
            sess.blitz.includeChoices = !sess.blitz.includeChoices;
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-swipe-auto-refill') {
            if (sess.frozen) return;
            sess.tinder.autoRefillDeck = !Boolean(sess.tinder.autoRefillDeck);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-swipe-ask-reject') {
            if (sess.frozen) return;
            sess.tinder.askReasonOnPass = !(sess.tinder.askReasonOnPass !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-swipe-same-names') {
            if (sess.frozen) return;
            sess.tinder.allowSameNames = !Boolean(sess.tinder.allowSameNames);
            if (typeof sess.tinder.allowSameArchetypes !== 'boolean') {
                sess.tinder.allowSameArchetypes = false;
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-swipe-infinite') {
            if (sess.frozen) return;
            sess.tinder.infiniteMode = !(sess.tinder.infiniteMode !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-swipe-same-archetypes') {
            if (sess.frozen) return;
            const curAllowSameArch = typeof sess.tinder.allowSameArchetypes === 'boolean'
                ? sess.tinder.allowSameArchetypes
                : Boolean(sess.tinder.allowSameNames);
            sess.tinder.allowSameArchetypes = !curAllowSameArch;
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-swipe-anti-matches') {
            if (sess.frozen) return;
            sess.tinder.sendPassedAntiMatches = !(sess.tinder.sendPassedAntiMatches !== false);
            if (!Number.isFinite(Number(sess.tinder.passedAntiMatchesCount))) {
                sess.tinder.passedAntiMatchesCount = 3;
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-same-names') {
            if (sess.frozen) return;
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            sess.gacha.allowSameNames = !Boolean(sess.gacha.allowSameNames);
            if (typeof sess.gacha.allowSameArchetypes !== 'boolean') {
                sess.gacha.allowSameArchetypes = false;
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-same-archetypes') {
            if (sess.frozen) return;
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            const curGachaSameArch = typeof sess.gacha.allowSameArchetypes === 'boolean'
                ? sess.gacha.allowSameArchetypes
                : Boolean(sess.gacha.allowSameNames);
            sess.gacha.allowSameArchetypes = !curGachaSameArch;
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-prev-pulls') {
            if (sess.frozen) return;
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            sess.gacha.sendPreviousPulls = !(sess.gacha.sendPreviousPulls !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-gacha-ask-bans') {
            if (sess.frozen) return;
            if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
            sess.gacha.askBansAfterPull = !(sess.gacha.askBansAfterPull !== false);
            saveSettings();
            return renderWindow();
        }
}

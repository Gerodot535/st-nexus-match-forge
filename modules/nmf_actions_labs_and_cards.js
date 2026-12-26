import {
    hasPhraseInCommaField,
    togglePhraseInCommaField,
    appendPhrasesToCommaField,
    splitCommaFieldItems,
} from './nmf_tags_and_presets.js?v=2.0.0-beta.5-my4mw2ti';
import {
    tx,
} from './nmf_i18n.js?v=2.0.0-beta.5-my4mw2ti';
import {
    MAX_LIKED_CANDIDATES,
    setActiveBuiltinPromptOverrides,
    formatQuestionUserDecision,
    buildFullCardRequest,
    parseFullCardResponse,
    buildBlitzQuestionsRequest,
    parseBlitzQuestionsResponse,
    buildAuReworkQuestionsRequest,
    buildReworkCardRequest,
    buildCleanBriefFromEntity,
    resolveBlitzEffectiveSourceMode,
    resolveBlitzSeedCandidate,
    buildSurgicalCardEditRequest,
    applySurgicalCardEditResult,
    buildFullCardRegenerateRequest,
    sanitizeSafeFandomVisualPrompt,
    resolveCardFormat,
    normalizeCustomCardFormats,
    sanitizeRecommendedWordsLabel,
    buildExtractCardTemplateRequest,
    parseExtractCardTemplateResponse,
    buildPhotoToCardRequest,
    resolveConceptSeedCandidate,
    buildConceptInspirationBlock,
    buildConceptSinglePlanRequest,
    parseConceptSinglePlanResponse,
    buildConceptSeriesQuestionsRequest,
    buildConceptSeriesPlanRequest,
    parseConceptSeriesPlanResponse,
    createDefaultPhotoLabState,
    createDefaultConceptLabState,
    createDefaultMusicLabState,
    composeMusicInspirationBrief,
    resolveMusicSelectableTarget,
    normalizeAttachedMusicVibe,
    buildInsertPhotoIntoGreetingRequest,
    parseInsertPhotoIntoGreetingResponse,
    buildMusicVibeTranslationRequest,
    parseMusicVibeTranslationResponse,
    buildSceneIllustPromptFromGreetingRequest,
    parseSceneIllustPromptResponse,
    maybeAutoAttachIntakeLorebookToCard,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.5-my4mw2ti';
import {
    markCardFieldDirty,
    createCardStateFromTavernChar,
    createCardStateFromGeneratedDraft,
    applyReworkResultToTavernBase,
    computeCardDiff,
    buildV2CardObject,
    buildCardPngBlob,
    CONCEPT_SHEET_REF_INSTRUCTION,
    getSupportedAspectRatiosForImageConfig,
    resolveEffectiveGenerationAspect,
    triggerDownload,
    dataUrlToPureBlob,
    importCardIntoTavern,
    fetchFullTavernCharacter,
    urlToDataUrl,
    detectPocketCodex,
    openPocketCodexForge,
    detectImageExtensions,
    generateCharacterPortrait,
    runLlmGeneration,
    uploadImageDataUrlToTavernDisk,
    buildSillyImagesPersistedImgTag,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.5-my4mw2ti';
import {
    resolveEntityAvatarUrl,
    resolveEntityDisplayUrl,
    saveMediaDataUrl,
    deleteMediaById,
    assignEntityMediaWithFallback,
    pruneOrphanedMedia,
} from './nmf_media_vault.js?v=2.0.0-beta.5-my4mw2ti';
import {
    state,
    getSettings,
    saveSettings,
    syncSessionActiveSlot,
    assignCardIntoSessionSlot,
    getThemeColor,
    notifyToast,
    notifySuccessToast,
    ensureIntakeNsfwAgeAllowed,
    refreshRosterData,
    probeImageDimensionsFromDataUrl,
    resolveLiveSourceEntityForConcept,
    resolveHeroTruePortraitEntity,
    resolveConceptVisionImageUrls,
    renderWindow,
    closeForgeDialog,
} from './nmf_core_state.js?v=2.0.0-beta.5-my4mw2ti';
import {
    syncLiveIntakeIndicatorsInDom,
    syncUnifiedVisualizerDom,
} from './nmf_view_home_and_art.js?v=2.0.0-beta.5-my4mw2ti';
import {
    buildPortraitRefOptions,
    upsertConceptVaultEntry,
    resetConceptLabDesk,
    clearDanglingCandidateRefs,
    loadConceptVaultItemIntoWorkspace,
    syncEditorArtStatusDom,
    tryAcquireArtTapLock,
    finalizeSwipeRejectModal,
    triggerCandidateArtInBackground,
    triggerAnimatedSwipeDecision,
    triggerTinderBatchGeneration,
    resolveCardExportAspectRatio,
    saveEditedCandidateFields,
    withBusy,
    resolveEntityAvatarUrlAsync,
    openPostSaveAskPrompt,
    openPreBuildCardModal,
    cancelPreBuildCardModal,
    executePreBuildCardModal,
    expandCandidateIntoFullCard,
} from './nmf_runtime_actions.js?v=2.0.0-beta.5-my4mw2ti';

export async function handleLabsAndCardsClick({ e, win, btn, act, cfg, sess }) {
        if (act === 'prebuild-cancel') {
            cancelPreBuildCardModal();
            return;
        }
        if (act === 'prebuild-skip' || act === 'prebuild-confirm') {
            const domWishesEl = win.querySelector('textarea[data-prebuild-wishes="1"]');
            const domCustomWordsEl = win.querySelector('input[data-prebuild-custom-words="1"]');
            await executePreBuildCardModal({
                skipWishes: act === 'prebuild-skip',
                domWishes: domWishesEl ? domWishesEl.value : null,
                domCustomWords: domCustomWordsEl ? domCustomWordsEl.value : null,
            });
            return;
        }
        if (act === 'set-blitz-source-mode') {
            if (sess.frozen) return;
            const bm = String(btn.dataset.bmode || 'story');
            sess.blitz.sourceMode = ['story', 'gacha', 'none'].includes(bm) ? bm : 'story';
            if (sess.blitz.sourceMode === 'story') {
                sess.blitz.useTinderContext = true;
                sess.blitz.useGachaContext = false;
            } else if (sess.blitz.sourceMode === 'gacha') {
                sess.blitz.useTinderContext = false;
                sess.blitz.useGachaContext = true;
            } else {
                sess.blitz.useTinderContext = false;
                sess.blitz.useGachaContext = false;
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'clear-blitz-hero') {
            if (sess.frozen) return;
            sess.blitz.selectedCandidateRef = '__none__';
            saveSettings();
            return renderWindow();
        }
        if (act === 'send-cand-to-blitz') {
            if (sess.frozen) return;
            state.viewingCandRef = null;
            if (state.wishRevealState) state.wishRevealState = null;
            const src = btn.dataset.source || 'tinder';
            const ref = btn.dataset.ref || '';
            if (src === 'gacha') {
                sess.blitz.sourceMode = 'gacha';
            } else if (src === 'photo') {
                sess.blitz.sourceMode = sess.photoLab?.useIntake ? 'story' : 'none';
            } else if (src === 'concept') {
                sess.blitz.sourceMode = 'story';
            } else {
                sess.blitz.sourceMode = 'story';
            }
            sess.blitz.useTinderContext = sess.blitz.sourceMode === 'story';
            sess.blitz.useGachaContext = sess.blitz.sourceMode === 'gacha';
            sess.blitz.useConceptContext = src === 'concept';
            sess.blitz.usePhotoContext = src === 'photo';
            if (ref) {
                sess.blitz.selectedCandidateRef = ref;
            }
            const seedHit = resolveBlitzSeedCandidate(sess);
            state.activeTab = 'blitz';
            saveSettings();
            if (seedHit?.entity?.name) {
                notifySuccessToast(`«${seedHit.entity.name}» выбран для вопросов в Блице!`);
            }
            return renderWindow();
        }
        if (act === 'toggle-blitz-tinder-ctx') {
            if (sess.frozen) return;
            sess.blitz.useTinderContext = !(sess.blitz.useTinderContext !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-blitz-gacha-ctx') {
            if (sess.frozen) return;
            sess.blitz.useGachaContext = !sess.blitz.useGachaContext;
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-blitz-concept-ctx') {
            if (sess.frozen) return;
            sess.blitz.useConceptContext = !sess.blitz.useConceptContext;
            saveSettings();
            return renderWindow();
        }
        if (act === 'toggle-blitz-photo-ctx') {
            if (sess.frozen) return;
            sess.blitz.usePhotoContext = !sess.blitz.usePhotoContext;
            saveSettings();
            return renderWindow();
        }

        // ── v2.1.0: TEMPLATE MANAGER, PHOTO-TO-CHAR LAB & CONCEPT ART LAB ACTIONS ──
        if (act === 'toggle-tpl-inspector') {
            state.tplInspectorOpen = !state.tplInspectorOpen;
            if (state.tplInspectorOpen) {
                state.tplCreatorOpen = false;
                state.tplExtractorOpen = false;
            }
            return renderWindow();
        }
        if (act === 'toggle-tpl-creator') {
            state.tplCreatorOpen = !state.tplCreatorOpen;
            if (state.tplCreatorOpen) {
                state.tplInspectorOpen = false;
                state.tplExtractorOpen = false;
            }
            return renderWindow();
        }
        if (act === 'toggle-tpl-extractor') {
            state.tplExtractorOpen = !state.tplExtractorOpen;
            if (state.tplExtractorOpen) {
                state.tplInspectorOpen = false;
                state.tplCreatorOpen = false;
                refreshRosterData().then(() => renderWindow());
            }
            return renderWindow();
        }
        if (act === 'toggle-greeting-style-inspector') {
            state.greetingStyleInspectorOpen = !Boolean(state.greetingStyleInspectorOpen);
            return renderWindow();
        }
        if (act === 'reset-builtin-greeting-style') {
            if (sess.frozen) return;
            const stId = String(btn.dataset.styleId || sess.intake?.greetingStyle || 'fanfic').trim();
            if (cfg.builtinPromptOverrides?.greetingStyles) {
                delete cfg.builtinPromptOverrides.greetingStyles[stId];
                cfg.builtinPromptOverrides = setActiveBuiltinPromptOverrides(cfg.builtinPromptOverrides);
            }
            saveSettings();
            notifySuccessToast(tx('Промпт стиля сброшен к стандарту!', 'Style prompt reset to default!'));
            return renderWindow();
        }
        if (act === 'reset-builtin-tpl') {
            if (sess.frozen) return;
            const fmtId = String(btn.dataset.fmt || sess.intake?.cardFormat || 'dossier_19').trim();
            if (cfg.builtinPromptOverrides?.formats) {
                delete cfg.builtinPromptOverrides.formats[fmtId];
                cfg.builtinPromptOverrides = setActiveBuiltinPromptOverrides(cfg.builtinPromptOverrides);
            }
            saveSettings();
            notifySuccessToast(tx('Промпт шаблона анкеты сброшен к стандарту!', 'Template prompt reset to default!'));
            return renderWindow();
        }
        if (act === 'clone-builtin-tpl') {
            if (sess.frozen) return;
            const fmtId = btn.dataset.fmt || sess.intake.cardFormat || 'dossier_19';
            const srcFmt = resolveCardFormat(fmtId, cfg.customCardFormats, sess.intake);
            if (!Array.isArray(cfg.customCardFormats)) cfg.customCardFormats = [];
            const cloned = {
                id: 'custom_tpl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
                shortBtn: ((srcFmt.shortBtn || srcFmt.name || 'Копия').slice(0, 32) + ' (Свой)').slice(0, 42),
                name: `${srcFmt.name} (Своя версия)`.slice(0, 90),
                desc: srcFmt.desc || 'Пользовательская копия шаблона.',
                recommendedWords: sanitizeRecommendedWordsLabel(srcFmt.recommendedWords || '', srcFmt.instructions || ''),
                instructions: srcFmt.instructions || '',
                isCustom: true,
            };
            cfg.customCardFormats.push(cloned);
            sess.intake.cardFormat = cloned.id;
            state.tplInspectorOpen = true;
            saveSettings();
            notifySuccessToast(tx('Создана редактируемая копия шаблона!', 'Editable template copy created!'));
            return renderWindow();
        }
        if (act === 'delete-custom-tpl') {
            if (sess.frozen) return;
            const fmtId = btn.dataset.fmt || '';
            cfg.customCardFormats = (cfg.customCardFormats || []).filter((f) => f.id !== fmtId);
            if (sess.intake.cardFormat === fmtId) {
                sess.intake.cardFormat = 'dossier_19';
            }
            saveSettings();
            notifyToast(tx('Пользовательский шаблон удалён.', 'Custom template deleted.'));
            return renderWindow();
        }
        if (act === 'save-new-custom-tpl') {
            if (sess.frozen) return;
            const draft = state.newTplDraft || {};
            const instr = String(draft.instructions || '').trim();
            if (!instr) {
                notifyToast(tx('Впишите текст промпта структуры анкеты.', 'Please enter template instructions.'), true);
                return;
            }
            if (!Array.isArray(cfg.customCardFormats)) cfg.customCardFormats = [];
            const shortBtn = String(draft.shortBtn || 'Свой шаблон').trim().slice(0, 42);
            const cleanNewInstr = instr.replace(/^(#{1,4})\s*\[([^\]\n]+)\]\s*$/gm, '$1 $2');
            const created = {
                id: 'custom_tpl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
                shortBtn,
                name: shortBtn,
                desc: String(draft.desc || 'Пользовательский шаблон анкеты.').trim().slice(0, 260),
                recommendedWords: sanitizeRecommendedWordsLabel(draft.recommendedWords || '', cleanNewInstr),
                instructions: cleanNewInstr,
                isCustom: true,
            };
            cfg.customCardFormats.push(created);
            sess.intake.cardFormat = created.id;
            state.newTplDraft = { shortBtn: '', desc: '', instructions: '' };
            state.tplCreatorOpen = false;
            state.tplInspectorOpen = true;
            saveSettings();
            notifySuccessToast(tx(`Шаблон «${created.shortBtn}» добавлен и выбран!`, `Template "${created.shortBtn}" saved and selected!`));
            return renderWindow();
        }
        if (act === 'trigger-tpl-card-upload') {
            win.querySelector('#nmf-tpl-card-upload')?.click();
            return;
        }
        if (act === 'run-extract-tpl-from-char') {
            if (sess.frozen) return;
            const pickedAvatar = state.tplExtractAvatar || win.querySelector('[data-tpl-extract-avatar]')?.value || '';
            const uploadedCard = state.tplExtractUploadedCard;
            if (!pickedAvatar && !uploadedCard) {
                notifyToast(tx('Сначала выберите карточку из Таверны или загрузите PNG/JSON файл.', 'Select a character from Tavern or upload a PNG/JSON card first.'), true);
                return;
            }
            await withBusy(tx('Извлекаем универсальный шаблон анкеты из карточки ИИ...', 'Extracting reusable template from character card...'), async (signal) => {
                let srcCard = uploadedCard;
                if (!srcCard && pickedAvatar) {
                    const { fullChar } = await fetchFullTavernCharacter(pickedAvatar, { signal });
                    srcCard = createCardStateFromTavernChar(fullChar);
                }
                const req = buildExtractCardTemplateRequest(srcCard, state.tplExtractHint, sess.intake, cfg.transportMode);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const extracted = parseExtractCardTemplateResponse(raw);
                if (!Array.isArray(cfg.customCardFormats)) cfg.customCardFormats = [];
                cfg.customCardFormats.push(extracted);
                cfg.customCardFormats = normalizeCustomCardFormats(cfg.customCardFormats);
                const latest = cfg.customCardFormats[cfg.customCardFormats.length - 1] || extracted;
                sess.intake.cardFormat = latest.id;
                state.tplExtractorOpen = false;
                state.tplInspectorOpen = true;
                saveSettings();
                notifySuccessToast(tx(`Шаблон «${latest.shortBtn}» извлечён из «${srcCard.name}»!`, `Template "${latest.shortBtn}" extracted from "${srcCard.name}"!`));
            }, { taskType: 'llm', cancellable: true });
            return;
        }

        // PHOTO-TO-CHAR VISION LAB ACTIONS
        if (act === 'trigger-photo-lab-upload') {
            win.querySelector('#nmf-photo-lab-upload')?.click();
            return;
        }
        if (act === 'photo-lab-use-concept') {
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            const srcUrl = resolveEntityAvatarUrl(sess.conceptLab?.anchorPhoto) || resolveEntityAvatarUrl(sess.conceptLab?.singleSheet);
            if (srcUrl) {
                await assignEntityMediaWithFallback(sess.photoLab.photo, srcUrl, sess.photoLab.photo.avatarId || '');
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'clear-photo-lab-image') {
            if (sess.photoLab?.photo) {
                sess.photoLab.photo = { avatarId: '', avatarDataUrl: '', originalAvatarId: '' };
                saveSettings();
                renderWindow();
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            }
            return;
        }
        if (act === 'dismiss-photo-desk-draft') {
            if (sess.photoLab) {
                sess.photoLab.lastCreatedId = '';
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'clear-photo-lab-desk') {
            if (sess.frozen) return;
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            sess.photoLab.photo = { avatarId: '', avatarDataUrl: '', originalAvatarId: '' };
            sess.photoLab.attachedMusic = null;
            sess.photoLab.roleVibeHint = '';
            sess.photoLab.charName = '';
            sess.photoLab.extraNotes = '';
            sess.photoLab.lastCreatedId = '';
            state.resetScrollAndSpoilersOnce = true;
            saveSettings();
            renderWindow();
            notifySuccessToast(tx('Стол «Образ» очищен под нового персонажа (Коллекция сохранена).', 'Image Lab desk cleared for a new character (Collection preserved).'));
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'set-photo-lab-subtab') {
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            sess.photoLab.subTab = btn.dataset.sub === 'music' ? 'music' : 'photo';
            if (sess.photoLab.subTab === 'music' && (!state.rosterChars || state.rosterChars.length === 0)) {
                fetchFullTavernCharacter; // keep module ref warm
            }
            saveSettings();
            return renderWindow();
        }
        if (act === 'trigger-photo-music-upload') {
            if (sess.frozen) return;
            win.querySelector('#nmf-photo-music-upload')?.click();
            return;
        }
        if (act === 'clear-photo-attached-music') {
            if (sess.photoLab) {
                sess.photoLab.attachedMusic = null;
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'toggle-photo-use-intake') {
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            sess.photoLab.useIntake = !sess.photoLab.useIntake;
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-photo-collection') {
            state.activeTab = 'matches';
            state.matchesSubTab = 'photo_collection';
            return renderWindow();
        }
        if (act === 'run-photo-to-card') {
            if (sess.frozen) return;
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: Boolean(sess.photoLab.useIntake) })) return;
            const photoDataUrl = resolveEntityAvatarUrl(sess.photoLab.photo);
            if (!photoDataUrl) {
                notifyToast(tx('Сначала прикрепите фото персонажа или мира.', 'Attach a character or world photo first.'), true);
                return;
            }
            openPreBuildCardModal(sess, {
                subjectTitle: sess.photoLab.charName || tx('Герой из образа', 'Hero from Image'),
                modeContext: 'architect',
                useIntake: Boolean(sess.photoLab.useIntake),
            }, async ({ chosenFormatId, extraWishes }) => {
                await withBusy(tx('Vision ИИ изучает фото и создаёт первую анкету...', 'Vision AI inspecting photo and building initial profile...'), async (signal) => {
                    const liveCfg = getSettings();
                    const req = buildPhotoToCardRequest(sess, liveCfg.transportMode, {
                        customFormats: liveCfg.customCardFormats,
                        safeFandomArtPrompt: Boolean(liveCfg.safeFandomArtPrompt),
                        preBuildWishes: extraWishes,
                        explicitCardFormat: chosenFormatId,
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: liveCfg.transportMode,
                        presetCorrectionPrompt: liveCfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: liveCfg.stripActiveCharFromPreset !== false,
                        visionImageUrls: [photoDataUrl],
                        signal,
                    });
                    const parsed = parseFullCardResponse(
                        raw,
                        liveCfg.transportMode,
                        sess.intake.playerNameMode || 'macro',
                        { fallbackName: sess.photoLab.charName || '', maxAltGreetings: sess.intake.altGreetingsCount },
                    );
                    const cardDraft = createCardStateFromGeneratedDraft(parsed, {
                        avatarId: '',
                        fallbackName: sess.photoLab.charName || 'Герой из образа',
                    });
                    const dims = await probeImageDimensionsFromDataUrl(photoDataUrl);
                    if (dims.w && dims.h) cardDraft.artNaturalRatio = dims.w / dims.h;
                    await assignEntityMediaWithFallback(cardDraft, photoDataUrl, '');
                    cardDraft.avatarDirty = true;
                    const usedPhotoMusic = normalizeAttachedMusicVibe(sess.photoLab.attachedMusic)
                        || normalizeAttachedMusicVibe(sess.pinnedMusicVibe);
                    if (usedPhotoMusic) {
                        cardDraft.musicVibe = usedPhotoMusic;
                    }
                    maybeAutoAttachIntakeLorebookToCard(cardDraft, sess, {
                        modeContext: 'architect',
                        useIntake: Boolean(sess.photoLab?.useIntake),
                    });

                    const stripMdHeadings = (txt) => String(txt || '')
                        .replace(/^#+\s+.*$/gm, '')
                        .replace(/\*\*[^*]{1,48}:\*\*/g, '')
                        .replace(/\n{3,}/g, '\n\n')
                        .trim();
                    const fallbackPitch = stripMdHeadings(cardDraft.scenario || cardDraft.description || '').slice(0, 460);
                    const fallbackLooks = parsed.previewAppearance
                        ? parsed.previewAppearance.slice(0, 600)
                        : '';

                    const draftEntry = {
                        id: 'photo_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
                        name: cardDraft.name || 'Герой из образа',
                        archetype: (parsed.previewArchetype || (cardDraft.personality || '').split(/[.\n]/)[0] || '').trim().slice(0, 1000),
                        pitch: (parsed.previewPitch || fallbackPitch).trim().slice(0, 650),
                        appearance: fallbackLooks,
                        quote: String(parsed.previewQuote || '').trim().slice(0, 260),
                        tags: String(cardDraft.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
                        imagePrompt: cardDraft.imagePrompt || '',
                        cardFormatId: chosenFormatId || sess.intake.cardFormat || 'dossier_19',
                        artNaturalRatio: cardDraft.artNaturalRatio || 0,
                        croppedAspect: '',
                        avatarId: cardDraft.avatarId || '',
                        avatarDataUrl: cardDraft.avatarDataUrl || '',
                        originalAvatarId: '',
                        cardDraft,
                        musicVibe: usedPhotoMusic || null,
                        createdAt: Date.now(),
                    };
                    if (!Array.isArray(sess.photoLab.drafts)) sess.photoLab.drafts = [];
                    sess.photoLab.drafts.unshift(draftEntry);
                    sess.photoLab.lastCreatedId = draftEntry.id;
                    assignCardIntoSessionSlot(sess, 'photo', structuredClone(cardDraft));
                    saveSettings();
                    notifySuccessToast(tx(`Первая анкета «${draftEntry.name}» создана и сохранена в Коллекцию!`, `Initial profile "${draftEntry.name}" created and saved to Collection!`));
                }, { taskType: 'llm', cancellable: true });
            });
            return;
        }
        if (act === 'open-photo-draft-v2') {
            const pid = btn.dataset.id || '';
            const found = (sess.photoLab?.drafts || []).find((d) => d.id === pid);
            if (found?.cardDraft) {
                const cloneCard = structuredClone(found.cardDraft);
                const mediaUrl = resolveEntityAvatarUrl(found);
                if (mediaUrl) {
                    await assignEntityMediaWithFallback(cloneCard, mediaUrl, cloneCard.avatarId || '');
                    cloneCard.avatarDirty = true;
                }
                assignCardIntoSessionSlot(sess, 'photo', cloneCard);
                state.activeTab = 'editor';
                state.editorSubTab = 'main';
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'del-photo-draft-item') {
            const idx = Number(btn.dataset.idx);
            if (Array.isArray(sess.photoLab?.drafts) && sess.photoLab.drafts[idx]) {
                const removed = sess.photoLab.drafts.splice(idx, 1)[0];
                if (removed?.id) {
                    if (sess.photoLab.lastCreatedId === removed.id) {
                        sess.photoLab.lastCreatedId = '';
                    }
                    clearDanglingCandidateRefs(sess, `photo:${removed.id}`);
                }
                saveSettings();
                renderWindow();
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            }
            return;
        }

        // CONCEPT ART LAB & COLLECTION ACTIONS
        if (act === 'clear-concept-desk') {
            if (sess.frozen) return;
            resetConceptLabDesk(sess);
            state.resetScrollAndSpoilersOnce = true;
            saveSettings();
            renderWindow();
            notifySuccessToast(tx('Стол Концепт-артов очищен под нового персонажа (Коллекция сохранена).', 'Concept Lab desk cleared for a new character (Collection preserved).'));
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'open-concept-collection') {
            state.activeTab = 'matches';
            state.matchesSubTab = 'concept_collection';
            return renderWindow();
        }
        if (act === 'toggle-concept-edit') {
            const key = btn.dataset.ekey || '';
            state.editingConceptKey = state.editingConceptKey === key ? '' : key;
            return renderWindow();
        }
        if (act === 'toggle-concept-append') {
            state.conceptAppendOpen = !state.conceptAppendOpen;
            if (state.conceptAppendOpen) {
                const cl = sess.conceptLab || {};
                const hasSingle = Boolean(resolveEntityDisplayUrl(cl.singleSheet) || cl.singleSheet?.masterCaption || cl.singleSheet?.visualPrompt);
                const hasSeries = Array.isArray(cl.seriesFrames) && cl.seriesFrames.length > 0;
                if (!hasSingle && hasSeries) {
                    state.conceptAppendMode = 'single';
                } else {
                    state.conceptAppendMode = 'series';
                }
            }
            return renderWindow();
        }
        if (act === 'set-concept-append-mode') {
            state.conceptAppendMode = btn.dataset.amode === 'single' ? 'single' : 'series';
            return renderWindow();
        }
        if (act === 'set-concept-append-count') {
            state.conceptAppendCount = Math.min(6, Math.max(1, Number(btn.dataset.cnt) || 1));
            return renderWindow();
        }
        if (act === 'delete-concept-single') {
            if (sess.frozen || !sess.conceptLab) return;
            sess.conceptLab.singleSheet = { title: '', avatarId: '', avatarDataUrl: '', originalAvatarId: '', visualPrompt: '', masterCaption: '' };
            state.editingConceptKey = '';
            await upsertConceptVaultEntry(sess);
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            saveSettings();
            notifySuccessToast(tx('Концепт-лист удалён.', 'Concept Sheet removed.'));
            return renderWindow();
        }
        if (act === 'delete-concept-frame') {
            if (sess.frozen || !Array.isArray(sess.conceptLab?.seriesFrames)) return;
            const fIdx = Number(btn.dataset.idx);
            if (Number.isInteger(fIdx) && fIdx >= 0 && fIdx < sess.conceptLab.seriesFrames.length) {
                sess.conceptLab.seriesFrames.splice(fIdx, 1);
                state.editingConceptKey = '';
                await upsertConceptVaultEntry(sess);
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                saveSettings();
                notifySuccessToast(tx('Кадр удалён из серии.', 'Frame removed from series.'));
                return renderWindow();
            }
            return;
        }
        if (act === 'run-concept-append-single' || act === 'run-concept-append-single-plan') {
            if (sess.frozen) return;
            const doRenderArt = act === 'run-concept-append-single';
            const seedHit = resolveConceptSeedCandidate(sess);
            const wish = String(state.conceptAppendBrief || '').trim();
            await withBusy(tx('Дополняем альбом большим Концепт-листом...', 'Adding master Concept Sheet to album...'), async (signal) => {
                const req = buildConceptSinglePlanRequest(sess, seedHit?.entity || null, cfg.transportMode, {
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    themeOverride: wish || (sess.conceptLab.themeBrief || ''),
                    includeExistingSeriesContext: true,
                });
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    visionImageUrls: resolveConceptVisionImageUrls(sess, seedHit?.entity || null),
                    visionOptional: true,
                    signal,
                });
                const plan = parseConceptSinglePlanResponse(raw);
                sess.conceptLab.singleSheet.title = plan.title || '';
                sess.conceptLab.singleSheet.visualPrompt = plan.visualPrompt;
                sess.conceptLab.singleSheet.masterCaption = plan.masterCaption;

                if (doRenderArt && detectImageExtensions().hasAny && cfg.imageSource !== 'off') {
                    state.busyTaskLabel = tx('Рисуем Концепт-лист по плану...', 'Rendering Concept Sheet artwork...');
                    syncUnifiedVisualizerDom();
                    const anchorUrl = resolveEntityAvatarUrl(sess.conceptLab.anchorPhoto);
                    const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                    const aspect = aspectInfo.supportedIds.includes(sess.conceptLab.aspectRatio)
                        ? sess.conceptLab.aspectRatio
                        : (aspectInfo.supportedIds.includes('3:2') ? '3:2' : (aspectInfo.supportedIds[0] || '1:1'));
                    const sheetUrl = await generateCharacterPortrait(plan.visualPrompt, {
                        imageSource: cfg.imageSource,
                        imageProfileId: cfg.imageProfileId,
                        imageStyleId: cfg.imageStyleId,
                        styleWrapMode: cfg.styleWrapMode,
                        imageNegativeId: cfg.imageNegativeId,
                        imageCustomNegative: cfg.imageCustomNegative,
                        stSdCustomStyle: cfg.stSdCustomStyle || '',
                        stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                        aspectRatio: aspect,
                        refMode: anchorUrl ? 'explicit' : 'off',
                        customRefDataUrls: anchorUrl ? [anchorUrl] : [],
                        refInstructionOverride: anchorUrl ? CONCEPT_SHEET_REF_INSTRUCTION : '',
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        signal,
                    });
                    await assignEntityMediaWithFallback(sess.conceptLab.singleSheet, sheetUrl, sess.conceptLab.singleSheet.avatarId || '');
                }
                const savedEntry = await upsertConceptVaultEntry(sess);
                const dims = await probeImageDimensionsFromDataUrl(resolveEntityAvatarUrl(sess.conceptLab.singleSheet));
                if (dims.w && dims.h) savedEntry.artNaturalRatio = dims.w / dims.h;
                state.conceptAppendOpen = false;
                state.conceptAppendBrief = '';
                saveSettings();
                notifySuccessToast(tx('Большой Концепт-лист добавлен к альбому!', 'Master Concept Sheet added to album!'));
            }, { taskType: doRenderArt ? 'art' : 'llm', cancellable: true });
            return;
        }
        if (act === 'run-concept-append-series' || act === 'run-concept-append-series-plan') {
            if (sess.frozen) return;
            const doAllArt = act === 'run-concept-append-series';
            const addCnt = Math.min(6, Math.max(1, Number(state.conceptAppendCount) || 1));
            const wish = String(state.conceptAppendBrief || '').trim();
            const seedHit = resolveConceptSeedCandidate(sess);
            await withBusy(tx(`Придумываем ещё ${addCnt} концепт-арт(а) без повторов...`, `Planning +${addCnt} new concept frame(s)...`), async (signal) => {
                const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                const aspect = aspectInfo.supportedIds.includes(sess.conceptLab.aspectRatio)
                    ? sess.conceptLab.aspectRatio
                    : (aspectInfo.supportedIds[0] || '1:1');
                const existing = Array.isArray(sess.conceptLab.seriesFrames) ? sess.conceptLab.seriesFrames : [];
                const req = buildConceptSeriesPlanRequest(sess, seedHit?.entity || null, cfg.transportMode, {
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    countOverride: addCnt,
                    themeOverride: wish,
                    existingFrames: existing,
                });
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    visionImageUrls: resolveConceptVisionImageUrls(sess, seedHit?.entity || null),
                    visionOptional: true,
                    signal,
                });
                const newFrames = parseConceptSeriesPlanResponse(raw, aspect);
                if (!Array.isArray(sess.conceptLab.seriesFrames)) sess.conceptLab.seriesFrames = [];
                const startOffset = sess.conceptLab.seriesFrames.length;
                sess.conceptLab.seriesFrames.push(...newFrames);

                if (doAllArt && detectImageExtensions().hasAny && cfg.imageSource !== 'off') {
                    const anchorUrl = resolveEntityAvatarUrl(sess.conceptLab.anchorPhoto);
                    for (let i = 0; i < newFrames.length; i++) {
                        if (signal?.aborted) break;
                        const fr = newFrames[i];
                        state.busyTaskLabel = tx(
                            `Рисуем новый кадр ${i + 1}/${newFrames.length} (#${startOffset + i + 1}): «${fr.title}»`,
                            `Rendering new frame ${i + 1}/${newFrames.length} (#${startOffset + i + 1}): "${fr.title}"`,
                        );
                        syncUnifiedVisualizerDom();
                        const useAnchor = Boolean(anchorUrl && fr.needsAnchorRef !== false);
                        const imgUrl = await generateCharacterPortrait(fr.visualPrompt, {
                            imageSource: cfg.imageSource,
                            imageProfileId: cfg.imageProfileId,
                            imageStyleId: cfg.imageStyleId,
                            styleWrapMode: cfg.styleWrapMode,
                            imageNegativeId: cfg.imageNegativeId,
                            imageCustomNegative: cfg.imageCustomNegative,
                        stSdCustomStyle: cfg.stSdCustomStyle || '',
                        stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                            aspectRatio: fr.aspectRatio || aspect,
                            refMode: useAnchor ? 'explicit' : 'off',
                            customRefDataUrls: useAnchor ? [anchorUrl] : [],
                            refInstructionOverride: useAnchor ? CONCEPT_SHEET_REF_INSTRUCTION : '',
                            safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                            signal,
                        });
                        await assignEntityMediaWithFallback(fr, imgUrl, fr.avatarId || '');
                    }
                }
                await upsertConceptVaultEntry(sess);
                state.conceptAppendOpen = false;
                state.conceptAppendBrief = '';
                saveSettings();
                notifySuccessToast(tx(`В альбом добавлено +${newFrames.length} концепт-арт(а)!`, `Added +${newFrames.length} concept frame(s) to album!`));
            }, { taskType: doAllArt ? 'art' : 'llm', cancellable: true });
            return;
        }
        if (act === 'toggle-concept-send-bio') {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab.sendSeedBio = !(sess.conceptLab.sendSeedBio !== false);
            saveSettings();
            return renderWindow();
        }
        if (act === 'open-concept-seed-card') {
            const hit = resolveConceptSeedCandidate(sess);
            if (!hit?.entity) return;
            if (hit.source === 'gacha') {
                const idx = (sess.gacha?.collection || []).findIndex((x) => x.id === hit.entity.id);
                if (idx >= 0) {
                    state.viewingCandRef = { pool: 'gacha_collection', idx };
                    return renderWindow();
                }
            } else if (hit.source === 'tinder') {
                const lIdx = (sess.tinder?.liked || []).findIndex((x) => x.id === hit.entity.id);
                if (lIdx >= 0) {
                    state.viewingCandRef = { pool: 'liked', idx: lIdx };
                    return renderWindow();
                }
                const qIdx = (sess.tinder?.queue || []).findIndex((x) => x.id === hit.entity.id);
                if (qIdx >= 0) {
                    state.lightboxInfo = {
                        name: hit.entity.name || '',
                        imageUrl: resolveEntityDisplayUrl(hit.entity) || '',
                        appearance: [hit.entity.archetype, hit.entity.pitch, hit.entity.appearance].filter(Boolean).join('\n\n'),
                        imagePrompt: hit.entity.imagePrompt || '',
                    };
                    return renderWindow();
                }
            } else if (hit.source === 'photo') {
                state.lightboxInfo = {
                    name: hit.entity.name || '',
                    imageUrl: resolveEntityDisplayUrl(hit.entity) || '',
                    appearance: hit.entity.cardDraft?.description || hit.entity.pitch || '',
                    imagePrompt: hit.entity.imagePrompt || '',
                };
                return renderWindow();
            }
            return;
        }
        if (act === 'send-cand-to-concept') {
            if (sess.frozen) return;
            state.viewingCandRef = null;
            if (state.wishRevealState) state.wishRevealState = null;
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            const ref = btn.dataset.ref || '__none__';

            const existing = (sess.conceptLab.vault || []).find((v) => v.sourceRef === ref);
            if (existing) {
                loadConceptVaultItemIntoWorkspace(sess, existing);
            } else {
                resetConceptLabDesk(sess);
                sess.conceptLab.linkedCandidateRef = ref;
                const hit = resolveConceptSeedCandidate(sess);
                if (hit?.entity) {
                    const seedUrl = resolveEntityAvatarUrl(hit.entity);
                    if (seedUrl) {
                        await assignEntityMediaWithFallback(sess.conceptLab.anchorPhoto, seedUrl, '');
                        sess.conceptLab.anchorMode = 'upload';
                    } else {
                        sess.conceptLab.anchorPhoto = { avatarId: '', avatarDataUrl: '', originalAvatarId: '' };
                        sess.conceptLab.anchorMode = 'generate';
                    }
                    sess.conceptLab.anchorPrompt = hit.entity.imagePrompt || hit.entity.appearance || '';
                }
            }
            state.resetScrollAndSpoilersOnce = true;
            state.activeTab = 'concept';
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-concept-subject') {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab.subjectKind = btn.dataset.kind === 'world' ? 'world' : 'character';
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-concept-anchor-mode') {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab.anchorMode = btn.dataset.amode === 'generate' ? 'generate' : 'upload';
            saveSettings();
            return renderWindow();
        }
        if (act === 'trigger-concept-anchor-upload') {
            win.querySelector('#nmf-concept-anchor-upload')?.click();
            return;
        }
        if (act === 'concept-adopt-seed-avatar') {
            const hit = resolveConceptSeedCandidate(sess);
            const seedUrl = hit?.entity ? resolveEntityAvatarUrl(hit.entity) : '';
            if (seedUrl) {
                await assignEntityMediaWithFallback(sess.conceptLab.anchorPhoto, seedUrl, '');
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'clear-concept-anchor') {
            if (sess.conceptLab) {
                sess.conceptLab.anchorPhoto = { avatarId: '', avatarDataUrl: '', originalAvatarId: '' };
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'gen-concept-anchor-photo') {
            if (sess.frozen) return;
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            const seedHit = resolveConceptSeedCandidate(sess);
            const promptRaw = String(sess.conceptLab.anchorPrompt || seedHit?.entity?.imagePrompt || seedHit?.entity?.appearance || '').trim();
            if (!promptRaw) {
                notifyToast(tx('Опишите главное фото чара или мира перед генерацией.', 'Describe the main photo before rendering.'), true);
                return;
            }
            await withBusy(tx('Создаём главное опорное фото...', 'Rendering main anchor photo...'), async (signal) => {
                const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                const aspect = aspectInfo.supportedIds.includes(sess.conceptLab.anchorAspect)
                    ? sess.conceptLab.anchorAspect
                    : (aspectInfo.supportedIds[0] || '1:1');
                const dataUrl = await generateCharacterPortrait(promptRaw, {
                    imageSource: cfg.imageSource,
                    imageProfileId: cfg.imageProfileId,
                    imageStyleId: cfg.imageStyleId,
                    styleWrapMode: cfg.styleWrapMode,
                    imageNegativeId: cfg.imageNegativeId,
                    imageCustomNegative: cfg.imageCustomNegative,
                    stSdCustomStyle: cfg.stSdCustomStyle || '',
                    stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                    aspectRatio: aspect,
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    signal,
                });
                await assignEntityMediaWithFallback(sess.conceptLab.anchorPhoto, dataUrl, sess.conceptLab.anchorPhoto.avatarId || '');
                saveSettings();
                notifySuccessToast(tx('Главное фото создано!', 'Main anchor photo rendered!'));
            }, { taskType: 'art', cancellable: true });
            return;
        }
        if (act === 'set-concept-mode') {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab.conceptMode = btn.dataset.cmode === 'series' ? 'series' : 'single';
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-concept-series-count') {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab.seriesCount = Number(btn.dataset.cnt) || 4;
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-concept-q-count') {
            if (!sess.conceptLab) sess.conceptLab = createDefaultConceptLabState();
            sess.conceptLab.questionCount = Number(btn.dataset.cnt) || 4;
            saveSettings();
            return renderWindow();
        }
        if (act === 'gen-concept-questions') {
            if (sess.frozen) return;
            const seedHit = resolveConceptSeedCandidate(sess);
            await withBusy(tx('Готовим вопросы анкеты для серии концепт-артов...', 'Preparing Concept Series questions...'), async (signal) => {
                const req = buildConceptSeriesQuestionsRequest(sess, seedHit?.entity || null, -1, cfg.transportMode);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    visionImageUrls: resolveConceptVisionImageUrls(sess, seedHit?.entity || null, { forQuestionsOnly: true }),
                    visionOptional: true,
                    signal,
                });
                sess.conceptLab.questions = parseBlitzQuestionsResponse(raw);
                saveSettings();
            }, { taskType: 'llm', cancellable: true });
            return;
        }
        if (act === 'clear-concept-questions') {
            if (sess.conceptLab) {
                sess.conceptLab.questions = [];
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'concept-q-skip') {
            const idx = Number(btn.dataset.idx);
            const q = sess.conceptLab?.questions?.[idx];
            if (q) {
                q.skipped = !q.skipped;
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'concept-q-pick-opt') {
            const idx = Number(btn.dataset.idx);
            const optIdx = Number(btn.dataset.optIdx);
            const q = sess.conceptLab?.questions?.[idx];
            const optVal = q?.options?.[optIdx];
            if (q && optVal) {
                if (!Array.isArray(q.selectedOptions)) q.selectedOptions = [];
                const pos = q.selectedOptions.indexOf(optVal);
                if (pos >= 0) q.selectedOptions.splice(pos, 1);
                else q.selectedOptions.push(optVal);
                q.skipped = false;
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'concept-q-regen-one') {
            const idx = Number(btn.dataset.idx);
            const seedHit = resolveConceptSeedCandidate(sess);
            if (!sess.conceptLab?.questions?.[idx]) return;
            await withBusy(tx(`Заменяем вопрос #${idx + 1}...`, `Replacing question #${idx + 1}...`), async (signal) => {
                const req = buildConceptSeriesQuestionsRequest(sess, seedHit?.entity || null, idx, cfg.transportMode);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    visionImageUrls: resolveConceptVisionImageUrls(sess, seedHit?.entity || null, { forQuestionsOnly: true }),
                    visionOptional: true,
                    signal,
                });
                const repl = parseBlitzQuestionsResponse(raw)[0];
                if (repl) sess.conceptLab.questions[idx] = repl;
                saveSettings();
            }, { taskType: 'llm', cancellable: true });
            return;
        }
        if (act === 'run-concept-single-plan' || act === 'run-concept-single-full') {
            if (sess.frozen) return;
            const doRenderArt = act === 'run-concept-single-full';
            const seedHit = resolveConceptSeedCandidate(sess);
            await withBusy(tx('Проектируем Концепт-лист и общую подпись...', 'Designing Concept Sheet & master caption...'), async (signal) => {
                const req = buildConceptSinglePlanRequest(sess, seedHit?.entity || null, cfg.transportMode, {
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                });
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    visionImageUrls: resolveConceptVisionImageUrls(sess, seedHit?.entity || null),
                    visionOptional: true,
                    signal,
                });
                const plan = parseConceptSinglePlanResponse(raw);
                sess.conceptLab.singleSheet.title = plan.title || '';
                sess.conceptLab.singleSheet.visualPrompt = plan.visualPrompt;
                sess.conceptLab.singleSheet.masterCaption = plan.masterCaption;

                if (doRenderArt && detectImageExtensions().hasAny && cfg.imageSource !== 'off') {
                    state.busyTaskLabel = tx('Рисуем Концепт-лист по плану...', 'Rendering Concept Sheet artwork...');
                    syncUnifiedVisualizerDom();
                    const anchorUrl = resolveEntityAvatarUrl(sess.conceptLab.anchorPhoto);
                    const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                    const aspect = aspectInfo.supportedIds.includes(sess.conceptLab.aspectRatio)
                        ? sess.conceptLab.aspectRatio
                        : (aspectInfo.supportedIds.includes('3:2') ? '3:2' : (aspectInfo.supportedIds[0] || '1:1'));
                    const sheetUrl = await generateCharacterPortrait(plan.visualPrompt, {
                        imageSource: cfg.imageSource,
                        imageProfileId: cfg.imageProfileId,
                        imageStyleId: cfg.imageStyleId,
                        styleWrapMode: cfg.styleWrapMode,
                        imageNegativeId: cfg.imageNegativeId,
                        imageCustomNegative: cfg.imageCustomNegative,
                        stSdCustomStyle: cfg.stSdCustomStyle || '',
                        stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                        aspectRatio: aspect,
                        refMode: anchorUrl ? 'explicit' : 'off',
                        customRefDataUrls: anchorUrl ? [anchorUrl] : [],
                        refInstructionOverride: anchorUrl ? CONCEPT_SHEET_REF_INSTRUCTION : '',
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        signal,
                    });
                    await assignEntityMediaWithFallback(sess.conceptLab.singleSheet, sheetUrl, sess.conceptLab.singleSheet.avatarId || '');
                }
                const savedEntry = await upsertConceptVaultEntry(sess);
                const dims = await probeImageDimensionsFromDataUrl(resolveEntityAvatarUrl(sess.conceptLab.singleSheet));
                if (dims.w && dims.h) savedEntry.artNaturalRatio = dims.w / dims.h;
                saveSettings();
                notifySuccessToast(tx('Концепт-лист сохранён в «Коллекция → Концепт Арты»!', 'Concept Sheet saved to Collection → Concept Arts!'));
            }, { taskType: doRenderArt ? 'art' : 'llm', cancellable: true });
            return;
        }
        if (act === 'render-concept-single-art-only') {
            if (sess.frozen) return;
            const vPrompt = String(sess.conceptLab?.singleSheet?.visualPrompt || '').trim();
            if (!vPrompt) return;
            await withBusy(tx('Рисуем Концепт-лист...', 'Rendering Concept Sheet...'), async (signal) => {
                const anchorUrl = resolveEntityAvatarUrl(sess.conceptLab.anchorPhoto);
                const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                const aspect = aspectInfo.supportedIds.includes(sess.conceptLab.aspectRatio)
                    ? sess.conceptLab.aspectRatio
                    : (aspectInfo.supportedIds.includes('3:2') ? '3:2' : (aspectInfo.supportedIds[0] || '1:1'));
                const sheetUrl = await generateCharacterPortrait(vPrompt, {
                    imageSource: cfg.imageSource,
                    imageProfileId: cfg.imageProfileId,
                    imageStyleId: cfg.imageStyleId,
                    styleWrapMode: cfg.styleWrapMode,
                    imageNegativeId: cfg.imageNegativeId,
                    imageCustomNegative: cfg.imageCustomNegative,
                    stSdCustomStyle: cfg.stSdCustomStyle || '',
                    stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                    aspectRatio: aspect,
                    refMode: anchorUrl ? 'explicit' : 'off',
                    customRefDataUrls: anchorUrl ? [anchorUrl] : [],
                    refInstructionOverride: anchorUrl ? CONCEPT_SHEET_REF_INSTRUCTION : '',
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    signal,
                });
                await assignEntityMediaWithFallback(sess.conceptLab.singleSheet, sheetUrl, sess.conceptLab.singleSheet.avatarId || '');
                const savedEntry = await upsertConceptVaultEntry(sess);
                const dims = await probeImageDimensionsFromDataUrl(sheetUrl);
                if (dims.w && dims.h) savedEntry.artNaturalRatio = dims.w / dims.h;
                saveSettings();
            }, { taskType: 'art', cancellable: true });
            return;
        }
        if (act === 'download-concept-single') {
            const url = resolveEntityAvatarUrl(sess.conceptLab?.singleSheet);
            if (url) {
                triggerDownload(dataUrlToPureBlob(url), 'concept_sheet.png');
            }
            return;
        }
        if (act === 'run-concept-series-plan' || act === 'run-concept-series-all') {
            if (sess.frozen) return;
            win.querySelectorAll('[data-concept-q-ans]').forEach((inp) => {
                const qIdx = Number(inp.dataset.conceptQAns);
                if (sess.conceptLab?.questions?.[qIdx]) {
                    sess.conceptLab.questions[qIdx].answer = inp.value;
                }
            });
            const doAllArt = act === 'run-concept-series-all';
            const seedHit = resolveConceptSeedCandidate(sess);
            await withBusy(tx('Составляем план серии концепт-артов и подписи...', 'Planning Concept Series frames & captions...'), async (signal) => {
                const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                const aspect = aspectInfo.supportedIds.includes(sess.conceptLab.aspectRatio)
                    ? sess.conceptLab.aspectRatio
                    : (aspectInfo.supportedIds[0] || '1:1');
                const req = buildConceptSeriesPlanRequest(sess, seedHit?.entity || null, cfg.transportMode, {
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                });
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    visionImageUrls: resolveConceptVisionImageUrls(sess, seedHit?.entity || null),
                    visionOptional: true,
                    signal,
                });
                const frames = parseConceptSeriesPlanResponse(raw, aspect);
                sess.conceptLab.seriesFrames = frames;

                if (doAllArt && detectImageExtensions().hasAny && cfg.imageSource !== 'off') {
                    const anchorUrl = resolveEntityAvatarUrl(sess.conceptLab.anchorPhoto);
                    for (let i = 0; i < frames.length; i++) {
                        if (signal?.aborted) break;
                        const fr = frames[i];
                        state.busyTaskLabel = tx(`Рисуем кадр серии ${i + 1}/${frames.length}: «${fr.title}»`, `Rendering frame ${i + 1}/${frames.length}: "${fr.title}"`);
                        syncUnifiedVisualizerDom();
                        const useAnchor = Boolean(anchorUrl && fr.needsAnchorRef !== false);
                        const imgUrl = await generateCharacterPortrait(fr.visualPrompt, {
                            imageSource: cfg.imageSource,
                            imageProfileId: cfg.imageProfileId,
                            imageStyleId: cfg.imageStyleId,
                            styleWrapMode: cfg.styleWrapMode,
                            imageNegativeId: cfg.imageNegativeId,
                            imageCustomNegative: cfg.imageCustomNegative,
                        stSdCustomStyle: cfg.stSdCustomStyle || '',
                        stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                            aspectRatio: fr.aspectRatio || aspect,
                            refMode: useAnchor ? 'explicit' : 'off',
                            customRefDataUrls: useAnchor ? [anchorUrl] : [],
                            refInstructionOverride: useAnchor ? CONCEPT_SHEET_REF_INSTRUCTION : '',
                            safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                            signal,
                        });
                        await assignEntityMediaWithFallback(fr, imgUrl, fr.avatarId || '');
                    }
                }
                await upsertConceptVaultEntry(sess);
                saveSettings();
                notifySuccessToast(tx('Серия Концепт-артов сохранена в «Коллекция → Концепт Арты»!', 'Concept Series saved to Collection → Concept Arts!'));
            }, { taskType: doAllArt ? 'art' : 'llm', cancellable: true });
            return;
        }
        if (act === 'toggle-concept-frame-ref') {
            const fIdx = Number(btn.dataset.idx);
            const fr = sess.conceptLab?.seriesFrames?.[fIdx];
            if (fr) {
                fr.needsAnchorRef = !(fr.needsAnchorRef !== false);
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'render-concept-frame-one') {
            const fIdx = Number(btn.dataset.idx);
            const fr = sess.conceptLab?.seriesFrames?.[fIdx];
            if (!fr || !fr.visualPrompt) return;
            await withBusy(tx(`Рисуем кадр #${fIdx + 1}: «${fr.title}»...`, `Rendering frame #${fIdx + 1}: "${fr.title}"...`), async (signal) => {
                const anchorUrl = resolveEntityAvatarUrl(sess.conceptLab.anchorPhoto);
                const useAnchor = Boolean(anchorUrl && fr.needsAnchorRef !== false);
                const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                const aspect = aspectInfo.supportedIds.includes(fr.aspectRatio)
                    ? fr.aspectRatio
                    : (aspectInfo.supportedIds[0] || '1:1');
                const imgUrl = await generateCharacterPortrait(fr.visualPrompt, {
                    imageSource: cfg.imageSource,
                    imageProfileId: cfg.imageProfileId,
                    imageStyleId: cfg.imageStyleId,
                    styleWrapMode: cfg.styleWrapMode,
                    imageNegativeId: cfg.imageNegativeId,
                    imageCustomNegative: cfg.imageCustomNegative,
                    stSdCustomStyle: cfg.stSdCustomStyle || '',
                    stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                    aspectRatio: aspect,
                    refMode: useAnchor ? 'explicit' : 'off',
                    customRefDataUrls: useAnchor ? [anchorUrl] : [],
                    refInstructionOverride: useAnchor ? CONCEPT_SHEET_REF_INSTRUCTION : '',
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    signal,
                });
                await assignEntityMediaWithFallback(fr, imgUrl, fr.avatarId || '');
                await upsertConceptVaultEntry(sess);
                saveSettings();
            }, { taskType: 'art', cancellable: true });
            return;
        }
        if (act === 'download-concept-frame') {
            const fIdx = Number(btn.dataset.idx);
            const fr = sess.conceptLab?.seriesFrames?.[fIdx];
            const url = fr ? resolveEntityAvatarUrl(fr) : '';
            if (url) {
                triggerDownload(dataUrlToPureBlob(url), `concept_frame_${fIdx + 1}.png`);
            }
            return;
        }
        if (act === 'send-concept-to-blitz') {
            if (sess.frozen) return;
            const savedEntry = await upsertConceptVaultEntry(sess);
            const srcRef = String(savedEntry?.sourceRef || '');
            sess.blitz.sourceMode = srcRef.startsWith('gacha:') ? 'gacha' : (srcRef.startsWith('liked:') || srcRef.startsWith('queue:') ? 'story' : 'none');
            sess.blitz.useTinderContext = sess.blitz.sourceMode === 'story';
            sess.blitz.useGachaContext = sess.blitz.sourceMode === 'gacha';
            sess.blitz.usePhotoContext = false;
            sess.blitz.useConceptContext = true;
            sess.blitz.selectedCandidateRef = `concept:${savedEntry.id}`;
            state.activeTab = 'blitz';
            saveSettings();
            notifySuccessToast(tx(`Профиль Концепта «${savedEntry.name}» отправлен в Блиц!`, `Concept profile "${savedEntry.name}" sent to Blitz!`));
            return renderWindow();
        }
        if (act === 'build-card-from-concept') {
            if (sess.frozen) return;
            const savedEntry = await upsertConceptVaultEntry(sess);
            await expandCandidateIntoFullCard(sess, savedEntry, cfg.transportMode, 'concept');
            return;
        }
        if (act === 'expand-concept-vault') {
            const idx = Number(btn.dataset.idx);
            const cv = sess.conceptLab?.vault?.[idx];
            if (cv) {
                await expandCandidateIntoFullCard(sess, cv, cfg.transportMode, 'concept');
            }
            return;
        }
        if (act === 'open-concept-vault-item') {
            const idx = Number(btn.dataset.idx);
            const cv = sess.conceptLab?.vault?.[idx];
            if (cv) {
                state.viewingCandRef = null;
                loadConceptVaultItemIntoWorkspace(sess, cv);
                state.activeTab = 'concept';
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'del-concept-vault-item') {
            const idx = Number(btn.dataset.idx);
            if (Array.isArray(sess.conceptLab?.vault) && sess.conceptLab.vault[idx]) {
                const removed = sess.conceptLab.vault.splice(idx, 1)[0];
                if (removed?.id) {
                    if (sess.conceptLab.activeConceptId === removed.id) {
                        resetConceptLabDesk(sess);
                    }
                    clearDanglingCandidateRefs(sess, `concept:${removed.id}`);
                }
                saveSettings();
                renderWindow();
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            }
            return;
        }
        if (act === 'open-raw-lightbox') {
            const src = btn.dataset.src || '';
            const title = btn.dataset.title || 'Иллюстрация';
            if (src) {
                state.lightboxInfo = { name: title, imageUrl: src, appearance: '', imagePrompt: '' };
                renderWindow();
            }
            return;
        }
        if (act === 'open-slot-in-editor') {
            const slotId = btn.dataset.slot || 'manual';
            if (sess.cardSlots?.[slotId]) {
                sess.activeCardSlot = slotId;
                sess.card = sess.cardSlots[slotId];
                state.activeTab = 'editor';
                state.editorSubTab = 'main';
                saveSettings();
                renderWindow();
            }
            return;
        }

        // MANUAL BAN & ARCHIVE CONTROLS
        if (act === 'add-manual-ban') {
            const rawTxt = state.manualBanDraft.trim();
            if (!rawTxt) return;
            const items = rawTxt.split(',').map((s) => s.trim()).filter(Boolean);
            for (const item of items) {
                if (!sess.tinder.dislikedNotes.includes(item)) {
                    sess.tinder.dislikedNotes.push(item);
                }
            }
            state.manualBanDraft = '';
            saveSettings();
            notifyToast('Добавлено в чёрный список подбора.');
            return renderWindow();
        }
        if (act === 'undo-last-pass') {
            const last = sess.tinder.passed?.shift();
            if (last) {
                sess.tinder.queue.unshift(last);
                sess.tinder.lastDislikedCandidate = null;
                if (Array.isArray(state.swipeBatchRejected)) {
                    state.swipeBatchRejected = state.swipeBatchRejected.filter((c) => c?.id !== last.id);
                }
            }
            state.swipeRejectModalOpen = false;
            state.pendingAutoRefillAfterReject = false;
            state.rejectBanDraft = '';
            saveSettings();
            return renderWindow();
        }
        if (act === 'restore-passed-to-deck') {
            const idx = Number(btn.dataset.idx);
            const [cand] = sess.tinder.passed.splice(idx, 1);
            if (cand) {
                sess.tinder.queue.unshift(cand);
                if (sess.tinder.lastDislikedCandidate?.id === cand.id) sess.tinder.lastDislikedCandidate = null;
                state.activeTab = 'swipe';
                saveSettings();
                notifyToast(`«${cand.name}» возвращён в колоду Свайпов!`);
            }
            return renderWindow();
        }
        if (act === 'edit-cand') {
            state.viewingCandRef = null;
            state.editingCandRef = { pool: btn.dataset.pool, idx: Number(btn.dataset.idx) };
            return renderWindow();
        }
        if (act === 'close-cand-edit') {
            state.editingCandRef = null;
            return renderWindow();
        }
        if (act === 'save-cand-edit') {
            saveEditedCandidateFields(sess);
            state.editingCandRef = null;
            notifyToast('Изменения анкеты сохранены.');
            return renderWindow();
        }
        if (act === 'save-cand-and-restore') {
            const ref = state.editingCandRef;
            const cand = saveEditedCandidateFields(sess);
            if (cand && ref?.pool === 'passed') {
                sess.tinder.passed.splice(ref.idx, 1);
                sess.tinder.queue.unshift(cand);
                state.activeTab = 'swipe';
                saveSettings();
            }
            state.editingCandRef = null;
            return renderWindow();
        }
        if (act === 'save-cand-and-build') {
            const cand = saveEditedCandidateFields(sess);
            state.editingCandRef = null;
            if (cand) await expandCandidateIntoFullCard(sess, cand, cfg.transportMode);
            return;
        }
        if (act === 'dismiss-reject-pop') {
            return finalizeSwipeRejectModal();
        }
        if (act === 'skip-batch-tags-and-next') {
            return finalizeSwipeRejectModal({ forceGenerate: true, skipDraft: true });
        }
        if (act === 'confirm-reject-and-gen') {
            return finalizeSwipeRejectModal({ forceGenerate: true });
        }
        if (act === 'open-swipe-start-modal') {
            state.swipeStartModalOpen = true;
            return renderWindow();
        }
        if (act === 'close-swipe-start-modal') {
            state.swipeStartModalOpen = false;
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-swipe-batch-size') {
            if (sess.frozen) return;
            const sz = Number(btn.dataset.size);
            if ([1, 3, 5].includes(sz)) {
                sess.tinder.batchSize = sz;
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'start-modal-open-intake') {
            state.swipeStartModalOpen = false;
            state.intakeSheetOpen = true;
            saveSettings();
            return renderWindow();
        }
        if (act === 'start-swipe-search') {
            const domHint = win.querySelector('[data-tinder="promptHint"]');
            if (domHint) sess.tinder.promptHint = domHint.value;
            await triggerTinderBatchGeneration(sess, cfg);
            return;
        }
        if (act === 'batch-end-open-intake') {
            finalizeSwipeRejectModal({ forceGenerate: false });
            state.intakeSheetOpen = true;
            return renderWindow();
        }
        if (act === 'exit-swipe-search') {
            for (const qItem of (sess.tinder.queue || [])) {
                if (qItem?.id && state.artAborts.has(qItem.id)) {
                    state.artAborts.get(qItem.id)?.abort();
                }
            }
            sess.tinder.queue = [];
            sess.tinder.lastDislikedCandidate = null;
            state.swipeStartModalOpen = false;
            state.swipeRejectModalOpen = false;
            state.swipeSearchActive = false;
            state.swipeBatchRejected = [];
            state.swipeBatchLikedCount = 0;
            state.pendingAutoRefillAfterReject = false;
            state.rejectBanDraft = '';
            saveSettings();
            return renderWindow();
        }
        if (act === 'add-reject-ban-note') {
            if (sess.frozen) return;
            const domDraft = win.querySelector('[data-reject-ban-draft]')?.value ?? '';
            const customTag = String(domDraft || state.rejectBanDraft || '').trim();
            if (!customTag) return;
            let merged = String(sess.intake.hardBans || '');
            for (const oldB of [...(sess.tinder.dislikedTags || []), ...(sess.tinder.dislikedNotes || [])]) {
                merged = appendPhrasesToCommaField(merged, oldB, ', ');
            }
            sess.tinder.dislikedTags = [];
            sess.tinder.dislikedNotes = [];
            sess.intake.hardBans = appendPhrasesToCommaField(merged, customTag, ', ');
            state.rejectBanDraft = '';
            state.swipeRejectModalOpen = true;
            syncLiveIntakeIndicatorsInDom(win, sess);
            saveSettings();
            notifyToast(tx(`Добавлено в стоп-лист: ${customTag}`, `Added to Ban list: ${customTag}`));
            return renderWindow();
        }
        if (act === 'quick-ban-tag') {
            const tg = String(btn.dataset.tag || '').trim();
            if (tg) {
                let merged = String(sess.intake.hardBans || '');
                for (const oldB of [...(sess.tinder.dislikedTags || []), ...(sess.tinder.dislikedNotes || [])]) {
                    merged = appendPhrasesToCommaField(merged, oldB, ', ');
                }
                sess.tinder.dislikedTags = [];
                sess.tinder.dislikedNotes = [];
                const parts = splitCommaFieldItems(tg);
                if (parts.length) {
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
                    sess.intake.hardBans = merged;
                }
                syncLiveIntakeIndicatorsInDom(win, sess);
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'remove-swipe-ban-item') {
            const txt = String(btn.dataset.banText || '').trim();
            if (txt) {
                const low = txt.toLowerCase();
                if (Array.isArray(sess.tinder.dislikedTags)) {
                    sess.tinder.dislikedTags = sess.tinder.dislikedTags.filter((x) => String(x || '').trim().toLowerCase() !== low);
                }
                if (Array.isArray(sess.tinder.dislikedNotes)) {
                    sess.tinder.dislikedNotes = sess.tinder.dislikedNotes.filter((x) => String(x || '').trim().toLowerCase() !== low);
                }
                if (hasPhraseInCommaField(sess.intake.hardBans || '', txt)) {
                    sess.intake.hardBans = togglePhraseInCommaField(sess.intake.hardBans || '', txt, ', ');
                }
                syncLiveIntakeIndicatorsInDom(win, sess);
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'remove-antitag') {
            sess.tinder.dislikedTags.splice(Number(btn.dataset.idx), 1);
            saveSettings();
            return renderWindow();
        }
        if (act === 'remove-antinote') {
            sess.tinder.dislikedNotes.splice(Number(btn.dataset.idx), 1);
            saveSettings();
            return renderWindow();
        }
        if (act === 'refresh-roster') {
            await withBusy('Обновляем список карточек и Лорбуков', async (signal) => {
                await refreshRosterData(signal);
                notifyToast(`Карточек: ${state.rosterChars.length}, Лорбуков: ${state.worldNames.length}`);
            }, { taskType: 'roster', cancellable: true });
            return;
        }
        if (act === 'open-codex-forge') {
            if (!detectPocketCodex()) {
                notifyToast('Pocket Codex & Forge сейчас не активен.', true);
                return;
            }
            const c = sess.card || {};
            let coverDataUrl = '';
            try {
                const resolvedAv = await resolveEntityAvatarUrlAsync(c);
                if (resolvedAv && resolvedAv.startsWith('data:image/')) {
                    coverDataUrl = resolvedAv;
                }
            } catch {}
            const handoffCard = {
                name: String(c.name || '').trim(),
                description: String(c.description || '').trim(),
                personality: String(c.personality || '').trim(),
                scenario: String(c.scenario || '').trim(),
                first_mes: String(c.first_mes || '').trim(),
                mes_example: String(c.mes_example || '').trim(),
                world: String(c.world || '').trim(),
                sourceAvatarId: String(c.sourceAvatarId || '').trim(),
                coverDataUrl,
            };
            closeForgeDialog();
            openPocketCodexForge(handoffCard);
            return;
        }

        // SWIPE DECK ACTIONS
        if (act === 'gen-tinder') {
            await triggerTinderBatchGeneration(sess, cfg);
            return;
        }
        if (act === 'gen-cand-art') {
            const cur = sess.tinder.queue[0];
            if (cur) triggerCandidateArtInBackground(cur, true);
            return;
        }
        if (act === 'stop-cand-art') {
            const specificId = String(btn.dataset.id || '').trim();
            const idsToStop = specificId ? [specificId] : [...state.loadingArtIds];
            for (const cid of idsToStop) {
                const st = state.artStatuses.get(cid);
                if (st?.timerId) clearInterval(st.timerId);
                const ctl = state.artAborts.get(cid);
                state.artStatuses.delete(cid);
                state.loadingArtIds.delete(cid);
                state.artAborts.delete(cid);
                state.artErrors.delete(cid);
                try { ctl?.abort(new Error('Art cancelled by user')); } catch {}
            }
            notifyToast('Генерация арта остановлена.');
            return renderWindow();
        }
        if (act === 'tinder-dislike') return triggerAnimatedSwipeDecision('dislike');
        if (act === 'tinder-like') return triggerAnimatedSwipeDecision('like');
        if (act === 'tinder-expand-now') {
            const cur = sess.tinder.queue.shift();
            if (!cur) return;
            sess.tinder.liked.unshift(cur);
            if (sess.tinder.liked.length > MAX_LIKED_CANDIDATES) sess.tinder.liked.length = MAX_LIKED_CANDIDATES;
            await expandCandidateIntoFullCard(sess, cur, cfg.transportMode);
            return;
        }
        if (act === 'expand-liked') {
            const cand = sess.tinder.liked[Number(btn.dataset.idx)];
            if (cand) await expandCandidateIntoFullCard(sess, cand, cfg.transportMode);
            return;
        }
        if (act === 'expand-passed') {
            const cand = sess.tinder.passed[Number(btn.dataset.idx)];
            if (cand) await expandCandidateIntoFullCard(sess, cand, cfg.transportMode);
            return;
        }
        if (act === 'del-liked') {
            const removed = sess.tinder.liked.splice(Number(btn.dataset.idx), 1)[0];
            if (removed?.id) {
                clearDanglingCandidateRefs(sess, `liked:${removed.id}`);
            }
            saveSettings();
            renderWindow();
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'del-passed') {
            sess.tinder.passed.splice(Number(btn.dataset.idx), 1);
            saveSettings();
            renderWindow();
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }

        // BLITZ ACTIONS (SELECTABLE QUESTION COUNT)
        if (act === 'set-blitz-count') {
            if (sess.frozen) return;
            const cnt = Number(btn.dataset.count) || 10;
            sess.blitz.questionCount = Math.min(25, Math.max(3, cnt));
            saveSettings();
            return renderWindow();
        }
        if (act === 'gen-blitz-10') {
            if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: resolveBlitzEffectiveSourceMode(sess) === 'story' })) return;
            const domTopic = win.querySelector('[data-blitz="topic"]');
            if (domTopic) sess.blitz.topic = domTopic.value;
            const targetCnt = Math.min(25, Math.max(3, Number(sess.blitz.questionCount) || 10));
            await withBusy(`Готовим список из ${targetCnt} вопросов Блиц-теста`, async (signal) => {
                const req = buildBlitzQuestionsRequest(sess, -1, cfg.transportMode);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const qs = parseBlitzQuestionsResponse(raw);
                if (!qs.length) throw new Error('Не удалось разобрать список вопросов.');
                sess.blitz.questions = qs.slice(0, targetCnt);
                saveSettings();
            }, { taskType: 'llm', cancellable: true });
            return;
        }
        if (act === 'blitz-skip') {
            const q = sess.blitz.questions[Number(btn.dataset.idx)];
            if (q) {
                q.skipped = !q.skipped;
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'blitz-pick-opt') {
            const q = sess.blitz.questions[Number(btn.dataset.idx)];
            const optVal = q?.options?.[Number(btn.dataset.optIdx)];
            if (q && optVal) {
                if (!Array.isArray(q.selectedOptions)) q.selectedOptions = [];
                const i = q.selectedOptions.indexOf(optVal);
                if (i >= 0) q.selectedOptions.splice(i, 1);
                else q.selectedOptions.push(optVal);
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'blitz-regen-one') {
            if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: resolveBlitzEffectiveSourceMode(sess) === 'story' })) return;
            const domTopic = win.querySelector('[data-blitz="topic"]');
            if (domTopic) sess.blitz.topic = domTopic.value;
            const idx = Number(btn.dataset.idx);
            await withBusy(`Меняем вопрос #${idx + 1}`, async (signal) => {
                const req = buildBlitzQuestionsRequest(sess, idx, cfg.transportMode);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const qs = parseBlitzQuestionsResponse(raw);
                if (!qs[0]) throw new Error('Не удалось получить новый вопрос.');
                sess.blitz.questions[idx] = qs[0];
                saveSettings();
            }, { taskType: 'llm', cancellable: true });
            return;
        }
        if (act === 'build-from-blitz') {
            if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: resolveBlitzEffectiveSourceMode(sess) === 'story' })) return;
            const domTopic = win.querySelector('[data-blitz="topic"]');
            if (domTopic) sess.blitz.topic = domTopic.value;
            win.querySelectorAll('[data-blitz-ans]').forEach((inp) => {
                const qIdx = Number(inp.dataset.blitzAns);
                if (sess.blitz.questions[qIdx]) {
                    sess.blitz.questions[qIdx].answer = inp.value;
                }
            });
            const seedHit = resolveBlitzSeedCandidate(sess);
            const seedEntity = seedHit?.entity || null;
            const answered = sess.blitz.questions
                .map((q, i) => {
                    const dec = formatQuestionUserDecision(q);
                    return dec ? `Q${i + 1}: ${q.question}\nA${i + 1}: ${dec}` : '';
                })
                .filter(Boolean)
                .join('\n\n');

            const blitzConceptInsp = (seedEntity && seedHit?.source !== 'concept' && seedHit?.ref)
                ? buildConceptInspirationBlock(sess, seedHit.ref)
                : '';
            const seedSrcLabel = seedHit?.source === 'gacha'
                ? 'GACHA'
                : (seedHit?.source === 'photo' ? 'PHOTO LAB' : (seedHit?.source === 'concept' ? 'CONCEPT ART' : 'SWIPES'));
            const brief = seedEntity
                ? [
                    `[BASE CHARACTER DOSSIER FROM ${seedSrcLabel} — MANDATORY SUBJECT, KEEP THIS EXACT PERSON, NAME & APPEARANCE]`,
                    buildCleanBriefFromEntity(seedEntity),
                    blitzConceptInsp ? `\n${blitzConceptInsp}` : '',
                    sess.blitz.topic ? `\n[ADDITIONAL FOCUS]: ${sess.blitz.topic}` : '',
                    answered ? `\n[USER BLITZ ANSWERS DEEPENING "${seedEntity.name}" — MANDATORY CANON]\n${answered}` : '',
                ].filter(Boolean).join('\n')
                : [
                    `[BLITZ QUESTIONNAIRE TOPIC]`,
                    sess.blitz.topic || 'Character & Story Design',
                    answered
                        ? `\n[USER BLITZ ANSWERS — MANDATORY CANON (Incorporate EVERY checked option and custom answer below faithfully; creatively fill in any skipped angles)]\n${answered}`
                        : `\nSynthesize creatively from Topic & Intake.`,
                ].join('\n');

            const busyLabel = seedEntity
                ? `Собираем полную карточку «${seedEntity.name}» по ответам Блица`
                : 'Собираем карточку в слот «Блиц»';

            const bModePre = resolveBlitzEffectiveSourceMode(sess);
            const blitzCtxModePre = bModePre === 'gacha'
                ? 'gacha'
                : (seedHit?.source === 'tinder' && bModePre === 'story' ? 'swipe' : 'blitz');
            const useBlitzIntakePre = bModePre !== 'none';
            openPreBuildCardModal(sess, {
                subjectTitle: seedEntity?.name || sess.blitz.topic || tx('Блиц-опрос', 'Blitz Quiz'),
                modeContext: useBlitzIntakePre ? blitzCtxModePre : 'architect',
                useIntake: useBlitzIntakePre,
            }, async ({ chosenFormatId, extraWishes }) => {
                await withBusy(busyLabel, async (signal) => {
                    const liveCfg = getSettings();
                    const bMode = resolveBlitzEffectiveSourceMode(sess);
                    const blitzCtxMode = bMode === 'gacha'
                        ? 'gacha'
                        : (seedHit?.source === 'tinder' && bMode === 'story' ? 'swipe' : 'blitz');
                    const useBlitzIntake = bMode !== 'none';
                    const liveSrcForBlitz = (seedEntity && (seedEntity.singleSheet || Array.isArray(seedEntity.seriesFrames)))
                        ? resolveLiveSourceEntityForConcept(sess, seedEntity)
                        : seedEntity;
                    const inheritedImgPrompt = String(liveSrcForBlitz?.imagePrompt || seedEntity?.imagePrompt || '').trim();
                    const portraitEnt = seedEntity ? resolveHeroTruePortraitEntity(sess, seedEntity) : null;
                    const seedMediaUrl = portraitEnt ? resolveEntityAvatarUrl(portraitEnt) : '';
                    const req = buildFullCardRequest(sess, brief, liveCfg.transportMode, {
                        modeContext: useBlitzIntake ? blitzCtxMode : 'architect',
                        useIntake: useBlitzIntake,
                        safeFandomArtPrompt: Boolean(liveCfg.safeFandomArtPrompt),
                        customFormats: liveCfg.customCardFormats,
                        skipImagePrompt: Boolean(seedEntity),
                        preBuildWishes: extraWishes,
                        explicitCardFormat: chosenFormatId,
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: liveCfg.transportMode,
                        presetCorrectionPrompt: liveCfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: liveCfg.stripActiveCharFromPreset !== false,
                        signal,
                    });
                    const parsed = parseFullCardResponse(
                        raw,
                        liveCfg.transportMode,
                        sess.intake.playerNameMode || 'macro',
                        { fallbackName: seedEntity?.name || '', maxAltGreetings: sess.intake.altGreetingsCount },
                    );
                    const built = createCardStateFromGeneratedDraft(parsed, {
                        avatarId: '',
                        fallbackName: seedEntity?.name || '',
                        fallbackImagePrompt: inheritedImgPrompt,
                    });
                    if (seedEntity?.id) built.sourceEntityId = String(seedEntity.id);
                    const usedBlitzMusic = normalizeAttachedMusicVibe(seedEntity?.musicVibe)
                        || normalizeAttachedMusicVibe(sess?.pinnedMusicVibe);
                    if (usedBlitzMusic) built.musicVibe = usedBlitzMusic;
                    if (seedMediaUrl) {
                        await assignEntityMediaWithFallback(built, seedMediaUrl, '');
                        built.avatarDirty = true;
                        if (portraitEnt?.croppedAspect) built.croppedAspect = portraitEnt.croppedAspect;
                        if (portraitEnt?.artNaturalRatio) built.artNaturalRatio = portraitEnt.artNaturalRatio;
                    }
                    const targetSlot = seedHit?.source === 'tinder'
                        ? 'swipe'
                        : (seedHit?.source === 'gacha'
                            ? 'gacha'
                            : (seedHit?.source === 'concept'
                                ? 'concept'
                                : (seedHit?.source === 'photo' ? 'photo' : 'blitz')));
                    maybeAutoAttachIntakeLorebookToCard(built, sess, { modeContext: 'blitz', useIntake: true });
                    assignCardIntoSessionSlot(sess, targetSlot, built);
                    if (targetSlot !== 'blitz' && sess.cardSlots) {
                        const blitzClone = structuredClone(built);
                        blitzClone.avatarId = '';
                        blitzClone.originalAvatarId = '';
                        blitzClone.avatarDataUrl = '';
                        const bImg = resolveEntityAvatarUrl(built);
                        if (bImg) await assignEntityMediaWithFallback(blitzClone, bImg, '');
                        sess.cardSlots.blitz = blitzClone;
                    }
                    state.lastOverwriteAlert = null;
                    await pruneOrphanedMedia(liveCfg.sessions, [], liveCfg.savedVault || []);
                    state.activeTab = 'editor';
                    state.editorSubTab = 'main';
                    saveSettings();
                }, { taskType: 'llm', cancellable: true });
            });
            return;
        }

        // CARD V2 AI REGENERATION & SURGICAL ANTI-SLOP REFINEMENT (DUAL PROMPTS)
        if (act === 'set-card-refine-mode') {
            state.cardRefineMode = btn.dataset.rmode === 'full_regen' ? 'full_regen' : 'surgical';
            return renderWindow();
        }
        if (act === 'toggle-card-refine-art') {
            state.cardRefineUpdateArt = !Boolean(state.cardRefineUpdateArt);
            return renderWindow();
        }
        if (act === 'jump-to-slot-editor') {
            syncSessionActiveSlot(sess, btn.dataset.slot || 'architect');
            state.activeTab = 'editor';
            state.editorSubTab = 'main';
            return renderWindow();
        }
        if (act === 'undo-card-ai-refine') {
            if (sess.frozen) return;
            const slotKey = btn.dataset.slot || sess.activeCardSlot || 'architect';
            const undoKey = `${sess.id}:${slotKey}`;
            const prevSnap = state.cardUndoSnapshots.get(undoKey);
            if (!prevSnap) return;
            assignCardIntoSessionSlot(sess, slotKey, structuredClone(prevSnap));
            state.cardUndoSnapshots.delete(undoKey);
            saveSettings();
            notifySuccessToast(tx('Возвращён предыдущий вариант карточки до правки ИИ!', 'Restored previous card version before AI edit!'));
            return renderWindow();
        }
        if (act === 'run-card-ai-refine') {
            if (sess.frozen) return;
            const domRefineTxt = win.querySelector('textarea[data-card-refine-prompt]');
            if (domRefineTxt) state.cardRefinePrompt = domRefineTxt.value;
            const domScopeSel = win.querySelector('select[data-card-refine-scope]');
            if (domScopeSel && domScopeSel.value) state.cardRefineScope = domScopeSel.value;
            const domBlitzTopic = win.querySelector('[data-blitz="topic"]');
            if (domBlitzTopic) sess.blitz.topic = domBlitzTopic.value;
            win.querySelectorAll('[data-blitz-ans]').forEach((inp) => {
                const qIdx = Number(inp.dataset.blitzAns);
                if (sess.blitz.questions[qIdx]) sess.blitz.questions[qIdx].answer = inp.value;
            });

            const slotKey = btn.dataset.slot || sess.activeCardSlot || 'architect';
            const originKind = btn.dataset.origin || 'idea';
            syncSessionActiveSlot(sess);
            const curCard = sess.cardSlots?.[slotKey] || sess.card;
            if (!curCard || (!curCard.name && !curCard.description && !curCard.first_mes)) {
                notifyToast(tx('Сначала соберите базовый черновик карточки.', 'Build an initial card draft first.'), true);
                return;
            }

            const rMode = state.cardRefineMode === 'full_regen' ? 'full_regen' : 'surgical';
            const instruction = String(state.cardRefinePrompt || '').trim();
            if (rMode === 'surgical' && !instruction) {
                notifyToast(
                    tx(
                        'Впишите, какой пункт или фразу исправить (или переключите на «2. Полностью заново»).',
                        'Enter what point or phrasing to fix (or switch to "2. Full Rewrite").',
                    ),
                    true,
                );
                return;
            }

            const undoKey = `${sess.id}:${slotKey}`;
            const preEditSnapshot = structuredClone(curCard);
            const scope = state.cardRefineScope || 'auto';
            const updateArt = Boolean(state.cardRefineUpdateArt);

            if (rMode === 'surgical') {
                await withBusy(tx(`Точечная ИИ-правка «${curCard.name || 'Карточки'}»`, `Surgical AI fix on "${curCard.name || 'Card'}"`), async (signal) => {
                    const req = buildSurgicalCardEditRequest(sess, curCard, instruction, {
                        scope,
                        updateArtPrompt: updateArt,
                        mode: cfg.transportMode,
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        originKind,
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: cfg.transportMode,
                        presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                        signal,
                    });
                    const parsed = parseFullCardResponse(
                        raw,
                        cfg.transportMode,
                        sess.intake.playerNameMode || 'macro',
                        { fallbackName: curCard.name || 'Character' },
                    );
                    const updatedCard = applySurgicalCardEditResult(curCard, parsed, {
                        scope,
                        updateArtPrompt: updateArt,
                    });
                    for (const f of ['name', 'description', 'personality', 'scenario', 'first_mes', 'alternate_greetings', 'mes_example', 'system_prompt', 'post_history_instructions', 'creator_notes', 'tags', 'imagePrompt']) {
                        if (JSON.stringify(updatedCard[f]) !== JSON.stringify(curCard[f])) {
                            markCardFieldDirty(updatedCard, f);
                        }
                    }
                    state.cardUndoSnapshots.set(undoKey, preEditSnapshot);
                    assignCardIntoSessionSlot(sess, slotKey, updatedCard);
                    state.activeTab = 'editor';
                    if (scope === 'first_mes') state.profileOpenCards.first_mes = true;
                    else if (scope === 'personality_scenario') {
                        state.profileOpenCards.personality = true;
                        state.profileOpenCards.scenario = true;
                    } else if (scope === 'mes_example') state.profileOpenCards.mes_example = true;
                    else if (scope === 'description') state.profileOpenCards.description = true;
                    saveSettings();
                    notifySuccessToast(tx('Точечная правка применена с сохранением целостности карточки!', 'Surgical edit applied while preserving card integrity!'));
                }, { taskType: 'llm', cancellable: true });
                return;
            }

            // rMode === 'full_regen': Complete fresh regeneration from scratch honoring user feedback!
            await withBusy(tx(`Полная пересборка «${curCard.name || 'Карточки'}» с учётом правок`, `Full fresh rewrite of "${curCard.name || 'Card'}"`), async (signal) => {
                const chosenAuAvatar = originKind === 'au_rework'
                    ? String(sess.rework?.sourceAvatar || curCard.sourceAvatarId || '').trim()
                    : '';

                if (originKind === 'au_rework' && chosenAuAvatar) {
                    const { fullChar, rawCardObject, snapshotHash } = await fetchFullTavernCharacter(chosenAuAvatar, { signal });
                    const baseState = createCardStateFromTavernChar(fullChar);
                    const req = buildFullCardRegenerateRequest(sess, curCard, instruction, {
                        originKind: 'au_rework',
                        sourceCard: baseState,
                        updateArtPrompt: updateArt,
                        mode: cfg.transportMode,
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        customFormats: cfg.customCardFormats,
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: cfg.transportMode,
                        presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                        signal,
                    });
                    const parsed = parseFullCardResponse(
                        raw,
                        cfg.transportMode,
                        sess.intake.playerNameMode || 'macro',
                        { fallbackName: baseState.name, maxAltGreetings: sess.intake.altGreetingsCount },
                    );
                    const rebuiltAu = applyReworkResultToTavernBase(baseState, parsed, {
                        avatarId: curCard.avatarId || '',
                        sourceAvatarId: chosenAuAvatar,
                        snapshotHash,
                        rawCardObject,
                        inheritLorebook: Boolean(sess.rework?.inheritLorebook),
                    });
                    if (curCard.avatarDataUrl) rebuiltAu.avatarDataUrl = curCard.avatarDataUrl;
                    if (curCard.originalAvatarId) rebuiltAu.originalAvatarId = curCard.originalAvatarId;
                    if (curCard.croppedAspect) rebuiltAu.croppedAspect = curCard.croppedAspect;
                    if (curCard.artNaturalRatio) rebuiltAu.artNaturalRatio = curCard.artNaturalRatio;
                    state.cardUndoSnapshots.set(undoKey, preEditSnapshot);
                    assignCardIntoSessionSlot(sess, slotKey, rebuiltAu);
                } else {
                    const rawPhotoUrl = originKind === 'photo'
                        ? (resolveEntityAvatarUrl(curCard) || resolveEntityAvatarUrl(sess.photoLab?.photo))
                        : '';
                    const validPhotoVisionUrl = (rawPhotoUrl && !/^data:image\/svg/i.test(rawPhotoUrl))
                        ? rawPhotoUrl
                        : '';
                    const req = buildFullCardRegenerateRequest(sess, curCard, instruction, {
                        originKind,
                        useIntake: sess.architect?.useIntake !== false,
                        updateArtPrompt: updateArt,
                        mode: cfg.transportMode,
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        customFormats: cfg.customCardFormats,
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: cfg.transportMode,
                        presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                        visionImageUrls: validPhotoVisionUrl ? [validPhotoVisionUrl] : [],
                        visionOptional: Boolean(validPhotoVisionUrl),
                        signal,
                    });
                    const parsed = parseFullCardResponse(
                        raw,
                        cfg.transportMode,
                        sess.intake.playerNameMode || 'macro',
                        { fallbackName: curCard.name || '', maxAltGreetings: sess.intake.altGreetingsCount },
                    );
                    const rebuiltIdea = createCardStateFromGeneratedDraft(parsed, {
                        avatarId: curCard.avatarId || '',
                        fallbackName: curCard.name || '',
                        fallbackImagePrompt: curCard.imagePrompt || '',
                    });
                    if (!updateArt && curCard.imagePrompt) {
                        rebuiltIdea.imagePrompt = curCard.imagePrompt;
                    }
                    if (curCard.sourceEntityId) rebuiltIdea.sourceEntityId = curCard.sourceEntityId;
                    if (curCard.avatarDataUrl) rebuiltIdea.avatarDataUrl = curCard.avatarDataUrl;
                    if (curCard.originalAvatarId) rebuiltIdea.originalAvatarId = curCard.originalAvatarId;
                    if (curCard.croppedAspect) rebuiltIdea.croppedAspect = curCard.croppedAspect;
                    if (curCard.artNaturalRatio) rebuiltIdea.artNaturalRatio = curCard.artNaturalRatio;
                    if (curCard.world) rebuiltIdea.world = curCard.world;
                    state.cardUndoSnapshots.set(undoKey, preEditSnapshot);
                    assignCardIntoSessionSlot(sess, slotKey, rebuiltIdea);
                }

                state.activeTab = 'editor';
                state.editorSubTab = 'main';
                saveSettings();
                notifySuccessToast(tx('Карточка полностью пересобрана с учётом ваших правок!', 'Card completely regenerated with your feedback!'));
            }, { taskType: 'llm', cancellable: true });
            return;
        }

        // CREATE / AU REWORK ACTIONS (with FULL unshallowed character loading & strict A/B base isolation — fixes NMF-002 & P1-A!)
        if (act === 'set-arch-intake') {
            if (sess.frozen) return;
            sess.architect.useIntake = btn.dataset.val !== '0';
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-rework-intake') {
            if (sess.frozen) return;
            sess.rework.useIntake = btn.dataset.val !== '0';
            saveSettings();
            return renderWindow();
        }
        if (act === 'build-from-architect') {
            const domIdea = win.querySelector('[data-architect="freeConcept"]');
            if (domIdea) sess.architect.freeConcept = domIdea.value;
            const withIntake = sess.architect.useIntake !== false;
            if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: withIntake })) return;
            openPreBuildCardModal(sess, {
                subjectTitle: tx('Своя задумка', 'Free Idea'),
                modeContext: 'architect',
                useIntake: withIntake,
            }, async ({ chosenFormatId, extraWishes }) => {
                await withBusy(withIntake ? 'Собираем карточку (Задумка + Анкета)' : 'Собираем карточку по чистой задумке', async (signal) => {
                    const liveCfg = getSettings();
                    const req = buildFullCardRequest(sess, sess.architect.freeConcept, liveCfg.transportMode, {
                        modeContext: 'architect',
                        useIntake: withIntake,
                        safeFandomArtPrompt: Boolean(liveCfg.safeFandomArtPrompt),
                        customFormats: liveCfg.customCardFormats,
                        preBuildWishes: extraWishes,
                        explicitCardFormat: chosenFormatId,
                    });
                    const raw = await runLlmGeneration({
                        ...req,
                        transportMode: liveCfg.transportMode,
                        presetCorrectionPrompt: liveCfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: liveCfg.stripActiveCharFromPreset !== false,
                        signal,
                    });
                    const parsed = parseFullCardResponse(
                        raw,
                        liveCfg.transportMode,
                        sess.intake.playerNameMode || 'macro',
                        { maxAltGreetings: sess.intake.altGreetingsCount },
                    );
                    const directBuilt = createCardStateFromGeneratedDraft(parsed);
                    const usedDirectMusic = normalizeAttachedMusicVibe(sess?.pinnedMusicVibe);
                    if (usedDirectMusic) directBuilt.musicVibe = usedDirectMusic;
                    maybeAutoAttachIntakeLorebookToCard(directBuilt, sess, {
                        modeContext: 'architect',
                        useIntake: sess.architect?.useIntake !== false,
                    });
                    assignCardIntoSessionSlot(sess, 'architect', directBuilt);
                    state.lastOverwriteAlert = null;
                    await pruneOrphanedMedia(liveCfg.sessions, [], liveCfg.savedVault || []);
                    state.activeTab = 'editor';
                    state.editorSubTab = 'main';
                    saveSettings();
                }, { taskType: 'llm', cancellable: true });
            });
            return;
        }

        // AU REWORK QUIZ ACTIONS
        if (act === 'set-au-q-count') {
            if (sess.frozen) return;
            const cnt = Number(btn.dataset.count) || 5;
            sess.rework.questionCount = Math.min(20, Math.max(3, cnt));
            saveSettings();
            return renderWindow();
        }
        if (act === 'clear-create-desk') {
            if (sess.frozen) return;
            const subMode = sess.architect?.subMode || 'idea';
            if (subMode === 'rework') {
                sess.rework.sourceAvatar = '';
                sess.rework.targetSettingEra = '';
                sess.rework.moodTone = '';
                sess.rework.encounterIdea = '';
                sess.rework.questions = [];
            } else {
                sess.architect.freeConcept = '';
            }
            state.resetScrollAndSpoilersOnce = true;
            saveSettings();
            notifySuccessToast(tx('Стол очищен под нового персонажа.', 'Desk cleared for a new character.'));
            return renderWindow();
        }
        if (act === 'clear-au-questions') {
            sess.rework.questions = [];
            saveSettings();
            return renderWindow();
        }
        if (act === 'clear-blitz-all') {
            if (sess.frozen) return;
            sess.blitz.questions = [];
            sess.blitz.topic = '';
            state.resetScrollAndSpoilersOnce = true;
            saveSettings();
            notifyToast(tx('Блиц-опрос очищен.', 'Blitz quiz cleared.'));
            return renderWindow();
        }
        if (act === 'reset-blitz-answers') {
            if (sess.frozen) return;
            for (const q of (sess.blitz.questions || [])) {
                q.selectedOptions = [];
                q.answer = '';
                q.skipped = false;
            }
            saveSettings();
            notifyToast(tx('Все ответы в Блице сброшены.', 'All Blitz answers reset.'));
            return renderWindow();
        }
        if (act === 'au-q-skip') {
            const q = sess.rework.questions?.[Number(btn.dataset.idx)];
            if (q) {
                q.skipped = !q.skipped;
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'au-q-pick-opt') {
            const q = sess.rework.questions?.[Number(btn.dataset.idx)];
            const optVal = q?.options?.[Number(btn.dataset.optIdx)];
            if (q && optVal) {
                if (!Array.isArray(q.selectedOptions)) q.selectedOptions = [];
                const i = q.selectedOptions.indexOf(optVal);
                if (i >= 0) q.selectedOptions.splice(i, 1);
                else q.selectedOptions.push(optVal);
                saveSettings();
                renderWindow();
            }
            return;
        }
        if (act === 'gen-au-questions' || act === 'au-q-regen-one') {
            const useAuIntake = sess.rework.useIntake !== false;
            if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: useAuIntake })) return;
            const domAvatarSel = win.querySelector('select[data-rework="sourceAvatar"]');
            if (domAvatarSel && domAvatarSel.value && !sess.rework.sourceAvatar) {
                sess.rework.sourceAvatar = domAvatarSel.value;
            }
            const domEraInp = win.querySelector('[data-rework="targetSettingEra"]');
            if (domEraInp && domEraInp.value && !sess.rework.targetSettingEra) {
                sess.rework.targetSettingEra = domEraInp.value;
            }
            const chosenAvatar = String(sess.rework.sourceAvatar || '').trim();
            if (!chosenAvatar) {
                notifyToast('Сначала выберите исходную карточку персонажа.', true);
                return;
            }
            if (!String(sess.rework.targetSettingEra || (useAuIntake ? sess.intake.settingEra : '') || '').trim()) {
                notifyToast('Укажите новую вселенную / эпоху (например: Мафия 1940-х).', true);
                return;
            }
            const singleIdx = act === 'au-q-regen-one' ? Number(btn.dataset.idx) : -1;
            const targetCnt = Math.min(20, Math.max(3, Number(sess.rework.questionCount) || 5));
            const label = singleIdx >= 0
                ? `Меняем вопрос переноса #${singleIdx + 1}`
                : `Анализируем карточку и готовим ${targetCnt} вопр. по переносу`;

            await withBusy(label, async (signal) => {
                const { fullChar } = await fetchFullTavernCharacter(chosenAvatar, { signal });
                const baseState = createCardStateFromTavernChar(fullChar);
                const rosterHitQuiz = (state.rosterChars || []).find((rc) => rc?.avatar === chosenAvatar);
                if (rosterHitQuiz?.musicVibe?.text) baseState.musicVibe = normalizeAttachedMusicVibe(rosterHitQuiz.musicVibe);
                const req = buildAuReworkQuestionsRequest(sess, baseState, singleIdx, cfg.transportMode);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const qs = parseBlitzQuestionsResponse(raw);
                if (!qs.length) throw new Error('Не удалось получить вопросы по переносу.');
                if (!Array.isArray(sess.rework.questions)) sess.rework.questions = [];
                if (singleIdx >= 0 && qs[0]) {
                    sess.rework.questions[singleIdx] = qs[0];
                } else {
                    sess.rework.questions = qs.slice(0, targetCnt);
                }
                saveSettings();
            }, { taskType: 'llm', cancellable: true });
            return;
        }

        if (act === 'toggle-rework-lorebook') {
            if (sess.frozen) return;
            sess.rework.inheritLorebook = !Boolean(sess.rework.inheritLorebook);
            saveSettings();
            return renderWindow();
        }
        if (act === 'load-char-to-editor' || act === 'run-rework') {
            const domAvatarSel = win.querySelector('select[data-rework="sourceAvatar"]');
            if (domAvatarSel && domAvatarSel.value && !sess.rework.sourceAvatar) {
                sess.rework.sourceAvatar = domAvatarSel.value;
            }
            const domEraInp = win.querySelector('[data-rework="targetSettingEra"]');
            if (domEraInp && domEraInp.value && !sess.rework.targetSettingEra) {
                sess.rework.targetSettingEra = domEraInp.value;
            }
            const domModeSel = win.querySelector('select[data-rework="reworkMode"]');
            if (domModeSel && domModeSel.value) {
                sess.rework.reworkMode = domModeSel.value;
            }
            const chosenAvatar = String(sess.rework.sourceAvatar || '').trim();
            if (!chosenAvatar) {
                notifyToast('Сначала выберите карточку из списка.', true);
                return;
            }

            if (act === 'load-char-to-editor') {
                await withBusy('Загружаем полную карточку из SillyTavern', async (signal) => {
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
                    state.lastOverwriteAlert = null;
                    await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                    state.activeTab = 'editor';
                    state.editorSubTab = 'main';
                    saveSettings();
                }, { taskType: 'load', cancellable: true });
                return;
            }

            if (act === 'run-rework' && !ensureIntakeNsfwAgeAllowed(sess, { usesIntake: sess.rework.useIntake !== false })) {
                return;
            }

            await withBusy('Загружаем полную карточку и переносим в новую вселенную', async (signal) => {
                const { fullChar, rawCardObject, snapshotHash } = await fetchFullTavernCharacter(chosenAvatar, { signal });
                const baseState = createCardStateFromTavernChar(fullChar);
                let previewAvatarId = '';
                let rwNaturalRatio = 0;
                try {
                    const srcDataUrl = await urlToDataUrl(`/characters/${encodeURIComponent(chosenAvatar)}`, signal);
                    const rwDims = await probeImageDimensionsFromDataUrl(srcDataUrl);
                    if (rwDims.w && rwDims.h) rwNaturalRatio = rwDims.w / rwDims.h;
                    previewAvatarId = await saveMediaDataUrl(srcDataUrl);
                } catch {
                    previewAvatarId = '';
                }

                const rosterHitAu = (state.rosterChars || []).find((rc) => rc?.avatar === chosenAvatar);
                const attachedAuMusic = normalizeAttachedMusicVibe(rosterHitAu?.musicVibe);
                const req = buildReworkCardRequest(sess, {
                    name: baseState.name,
                    description: baseState.description,
                    personality: baseState.personality,
                    scenario: baseState.scenario,
                    first_mes: baseState.first_mes,
                    mes_example: baseState.mes_example,
                    system_prompt: baseState.system_prompt,
                    post_history_instructions: baseState.post_history_instructions,
                    musicVibe: attachedAuMusic,
                }, cfg.transportMode, {
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    customFormats: cfg.customCardFormats,
                });

                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const parsed = parseFullCardResponse(
                    raw,
                    cfg.transportMode,
                    sess.intake.playerNameMode || 'macro',
                    { fallbackName: baseState.name, maxAltGreetings: sess.intake.altGreetingsCount }
                );
                // Strictly applies parsed result onto baseState of chosen character A — NEVER reads previous sess.card B! (fixes P1-A)
                const reBuilt = applyReworkResultToTavernBase(baseState, parsed, {
                    avatarId: previewAvatarId,
                    sourceAvatarId: chosenAvatar,
                    snapshotHash,
                    rawCardObject,
                    inheritLorebook: Boolean(sess.rework.inheritLorebook),
                });
                if (rwNaturalRatio > 0) reBuilt.artNaturalRatio = rwNaturalRatio;
                const effectiveAuMusic = attachedAuMusic || normalizeAttachedMusicVibe(sess?.pinnedMusicVibe);
                if (effectiveAuMusic) reBuilt.musicVibe = effectiveAuMusic;
                maybeAutoAttachIntakeLorebookToCard(reBuilt, sess, {
                    modeContext: 'rework',
                    useIntake: sess.rework?.useIntake !== false,
                });
                assignCardIntoSessionSlot(sess, 'architect', reBuilt);
                state.lastOverwriteAlert = null;
                await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
                state.activeTab = 'editor';
                state.editorSubTab = 'main';
                saveSettings();
            }, { taskType: 'llm', cancellable: true });
            return;
        }

        // PROFILE EDITOR ACTIONS
        if (act === 'clear-avatar') {
            sess.card.avatarId = '';
            sess.card.originalAvatarId = '';
            sess.card.croppedAspect = '';
            sess.card.artNaturalRatio = 0;
            sess.card.avatarDataUrl = '';
            delete sess.card._nmfEmergencyInlineTs;
            state.unseenArtIds.delete(sess.id + ':' + sess.activeCardSlot);
            sess.card.avatarDirty = true;
            state.editorArtError = '';
            saveSettings();
            renderWindow();
            await pruneOrphanedMedia(cfg.sessions, [], cfg.savedVault || []);
            return;
        }
        if (act === 'stop-editor-art') {
            const ctl = state.editorArtAbort;
            if (state.editorArtStatus?.timerId) clearInterval(state.editorArtStatus.timerId);
            state.editorArtAbort = null;
            state.editorArtLoading = false;
            state.editorArtStatus = null;
            state.editorArtError = '';
            try { ctl?.abort(new Error('Editor art cancelled by user')); } catch {}
            notifyToast('Генерация арта остановлена.');
            return renderWindow();
        }
        if (act === 'gen-editor-art') {
            if (state.editorArtLoading || !tryAcquireArtTapLock()) return;
            const targetSess = sess;
            const targetCard = sess.card;
            const targetSlot = sess.activeCardSlot;
            state.unseenArtIds.delete(targetSess.id + ':' + targetSlot);
            const ctl = new AbortController();
            const edStatus = {
                stage: 'Подготовка генерации',
                detail: 'Инициализация запроса...',
                attempt: 1,
                maxAttempts: 0,
                providerLabel: '',
                elapsedSec: 0,
                timerId: null,
            };
            edStatus.timerId = setInterval(() => {
                edStatus.elapsedSec += 1;
                if (/^Генерация|^Повтор генерации/.test(edStatus.stage) && /^Отправка запроса/.test(edStatus.detail) && edStatus.elapsedSec >= 3) {
                    edStatus.detail = edStatus.elapsedSec >= 10
                        ? `Сервер рендерит кадр · запрос активен (${edStatus.elapsedSec}с)...`
                        : `Запрос отправлен · ждём ответ сервера (${edStatus.elapsedSec}с)...`;
                }
                syncEditorArtStatusDom();
            }, 1000);

            state.editorArtError = '';
            state.artVisualizerMinimized = false;
            state.editorArtStatus = edStatus;
            state.editorArtLoading = true;
            state.editorArtAbort = ctl;
            renderWindow();
            try {
                const p = sanitizeSafeFandomVisualPrompt(targetCard.imagePrompt, targetCard, Boolean(cfg.safeFandomArtPrompt));
                const refOpts = await buildPortraitRefOptions(
                    targetSess,
                    cfg,
                    `${targetCard.name || ''} ${targetCard.tags || ''} ${targetSess.intake?.fandomName || ''}`,
                    null,
                    targetCard,
                );
                const dataUrl = await generateCharacterPortrait(p, {
                    imageSource: cfg.imageSource,
                    imageProfileId: cfg.imageProfileId,
                    imageStyleId: cfg.imageStyleId,
                    styleWrapMode: cfg.styleWrapMode || 'sillyimages_tag',
                    imageNegativeId: cfg.imageNegativeId || '',
                    imageCustomNegative: cfg.imageCustomNegative || '',
            stSdCustomStyle: cfg.stSdCustomStyle || '',
            stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                    aspectRatio: resolveEffectiveGenerationAspect(
                        cfg.imageAspectRatio || 'native',
                        getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId).supportedIds,
                    ),
                    safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                    ...refOpts,
                    signal: ctl.signal,
                    onStatus: (info) => {
                        edStatus.stage = info.stage || edStatus.stage;
                        edStatus.detail = info.detail || edStatus.detail;
                        edStatus.attempt = info.attempt || edStatus.attempt;
                        edStatus.maxAttempts = info.maxAttempts || edStatus.maxAttempts;
                        if (info.providerLabel) edStatus.providerLabel = info.providerLabel;
                        syncEditorArtStatusDom();
                    },
                });
                if (ctl.signal.aborted) return;
                targetCard.originalAvatarId = '';
                targetCard.croppedAspect = '';
                const edDims = await probeImageDimensionsFromDataUrl(dataUrl);
                if (edDims.w && edDims.h) targetCard.artNaturalRatio = edDims.w / edDims.h;
                state.unseenArtIds.add(targetSess.id + ':' + targetSlot);
                const mediaRes = await assignEntityMediaWithFallback(targetCard, dataUrl, targetCard.avatarId || '');
                targetCard.avatarDirty = true;
                markCardFieldDirty(targetCard, 'imagePrompt');
                state.editorArtError = '';
                saveSettings();
                if (!mediaRes.durable) {
                    notifyToast('IndexedDB недоступна: арт удержан в резервном буфере настроек — рекомендуем скачать PNG.', true);
                }
            } catch (err) {
                const msg = ctl.signal.aborted ? 'Генерация арта остановлена вами.' : (err?.message || String(err));
                state.editorArtError = msg;
                if (!ctl.signal.aborted) notifyToast(msg, true);
            } finally {
                if (edStatus.timerId) clearInterval(edStatus.timerId);
                state.editorArtStatus = null;
                state.editorArtLoading = false;
                state.editorArtAbort = null;
                renderWindow();
            }
            return;
        }
        if (act === 'add-alt-greeting') {
            if (!Array.isArray(sess.card.alternate_greetings)) sess.card.alternate_greetings = [];
            sess.card.alternate_greetings.push('');
            markCardFieldDirty(sess.card, 'alternate_greetings');
            saveSettings();
            return renderWindow();
        }
        if (act === 'del-alt-greeting') {
            sess.card.alternate_greetings.splice(Number(btn.dataset.idx), 1);
            markCardFieldDirty(sess.card, 'alternate_greetings');
            saveSettings();
            return renderWindow();
        }
        if (act === 'export-png') {
            try {
                const avatarUrl = resolveEntityAvatarUrl(sess.card);
                const blob = await buildCardPngBlob(sess.card, getThemeColor(), {
                    aspectRatio: resolveCardExportAspectRatio(sess.card, cfg),
                    cropFocus: cfg.imageCropFocus || 'top',
                }, avatarUrl);
                const slug = (sess.card.name || 'Character').trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Character';
                triggerDownload(blob, `${slug}.png`);
                notifySuccessToast(`Карточка «${slug}.png» отправлена в Загрузки!`);
            } catch (err) {
                notifyToast('Ошибка PNG: ' + err.message, true);
            }
            return;
        }
        if (act === 'export-json') {
            try {
                const v2 = buildV2CardObject(sess.card);
                const slug = String(v2.data?.name || v2.name || 'Character').trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Character';
                triggerDownload(new Blob([JSON.stringify(v2, null, 2)], { type: 'application/json' }), `${slug}.json`);
                notifySuccessToast(`Файл «${slug}.json» отправлен в Загрузки!`);
            } catch (err) {
                notifyToast('Ошибка JSON: ' + err.message, true);
            }
            return;
        }
        if (act === 'save-to-tavern-new') {
            await withBusy('Сохраняем новую карточку в SillyTavern', async () => {
                const savedName = sess.card.name || tx('Карточка', 'Card');
                const avatarUrl = await resolveEntityAvatarUrlAsync(sess.card);
                await importCardIntoTavern(sess.card, {
                    avatarDataUrl: avatarUrl,
                    accentHex: getThemeColor(),
                    aspectRatio: resolveCardExportAspectRatio(sess.card, cfg),
                    cropFocus: cfg.imageCropFocus || 'top',
                });
                await refreshRosterData();
                openPostSaveAskPrompt(savedName, 'tavern_new');
                saveSettings();
            }, { taskType: 'save', cancellable: false });
            return;
        }
        if (act === 'save-to-tavern-overwrite') {
            if (!sess.card.sourceAvatarId || !sess.card.sourceLoadedFromTavern) return;
            const diff = computeCardDiff(sess.card);
            if (!diff.hasChanges) {
                notifyToast('В карточке пока нет изменённых полей.');
                return;
            }
            state.overwriteConfirmInfo = {
                targetAvatar: sess.card.sourceAvatarId,
                diff,
                externalWarning: false,
            };
            renderWindow();
            return;
        }

        // MUSICAL VIBE LAB ACTIONS
        if (act === 'set-music-lab-mode') {
            if (sess.frozen) return;
            if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
            sess.musicLab.mode = btn.dataset.mmode === 'attach' ? 'attach' : 'create';
            saveSettings();
            return renderWindow();
        }
        if (act === 'set-music-use-intake') {
            if (sess.frozen) return;
            if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
            sess.musicLab.useIntake = btn.dataset.val !== '0';
            saveSettings();
            return renderWindow();
        }
        if (act === 'clear-music-desk') {
            if (sess.frozen) return;
            sess.musicLab = createDefaultMusicLabState();
            state.editingVibeId = '';
            saveSettings();
            notifySuccessToast(tx('Музыкальный стол очищен (сохранённая фонотека не тронута).', 'Music desk cleared (saved phonotheque untouched).'));
            return renderWindow();
        }
        if (act === 'trigger-music-lab-upload') {
            if (sess.frozen || state.busy) return;
            win.querySelector('#nmf-music-lab-upload')?.click();
            return;
        }
        if (act === 'save-music-track-to-lib') {
            if (!sess.musicLab) return;
            const idx = Number(btn.dataset.idx ?? -1);
            const tr = sess.musicLab.tracks?.[idx];
            if (!tr || !tr.vibeText) return;
            if (!Array.isArray(cfg.savedAudioVibes)) cfg.savedAudioVibes = [];
            const exists = cfg.savedAudioVibes.some((sv) => sv.title.toLowerCase() === String(tr.title || '').toLowerCase() && sv.vibeText === tr.vibeText);
            if (!exists) {
                cfg.savedAudioVibes.unshift({
                    id: `avibe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                    title: String(tr.title || tx('Трек', 'Track')).trim(),
                    vibeText: String(tr.vibeText).trim(),
                    createdAt: Date.now(),
                });
                if (cfg.savedAudioVibes.length > 80) cfg.savedAudioVibes.length = 80;
                saveSettings();
                notifySuccessToast(tx('Слепок сохранён в фонотеку!', 'Snapshot saved to phonotheque!'));
            }
            return renderWindow();
        }
        if (act === 'toggle-edit-music-track') {
            const vid = String(btn.dataset.id || '');
            state.editingVibeId = state.editingVibeId === vid ? '' : vid;
            saveSettings();
            return renderWindow();
        }
        if (act === 'remove-music-desk-track') {
            if (sess.frozen || !sess.musicLab) return;
            const idx = Number(btn.dataset.idx ?? -1);
            if (idx >= 0 && idx < (sess.musicLab.tracks || []).length) {
                const removed = sess.musicLab.tracks.splice(idx, 1)[0];
                if (removed && state.editingVibeId === removed.id) state.editingVibeId = '';
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'add-saved-vibe-to-desk') {
            if (sess.frozen) return;
            if (!sess.musicLab) sess.musicLab = createDefaultMusicLabState();
            const sIdx = Number(btn.dataset.idx ?? -1);
            const sv = cfg.savedAudioVibes?.[sIdx];
            if (!sv) return;
            if ((sess.musicLab.tracks || []).length >= 8) {
                notifyToast(tx('На столе уже 8 треков — уберите лишний перед добавлением.', 'Desk already holds 8 tracks — remove one first.'), true);
                return;
            }
            sess.musicLab.tracks.push({
                id: `avibe_desk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
                title: sv.title,
                vibeText: sv.vibeText,
                createdAt: Date.now(),
            });
            saveSettings();
            notifySuccessToast(tx(`Трек «${sv.title}» добавлен на стол (0 токенов).`, `"${sv.title}" added to desk (0 tokens).`));
            return renderWindow();
        }
        if (act === 'open-music-collection') {
            state.activeTab = 'matches';
            state.matchesSubTab = 'music_collection';
            return renderWindow();
        }
        if (act === 'trigger-music-vault-upload') {
            win.querySelector('#nmf-music-vault-upload')?.click();
            return;
        }
        if (act === 'pin-desk-music-track') {
            const idx = Number(btn.dataset.idx ?? -1);
            const tr = sess.musicLab?.tracks?.[idx];
            if (!tr) return;
            const curPin = sess.pinnedMusicVibe;
            if (curPin && (curPin.id === tr.id || (curPin.title === tr.title && curPin.text === tr.vibeText))) {
                sess.pinnedMusicVibe = null;
                saveSettings();
                notifySuccessToast(tx('Песня откреплена от сессии.', 'Song unpinned from session.'));
            } else {
                sess.pinnedMusicVibe = normalizeAttachedMusicVibe({
                    id: tr.id,
                    title: tr.title,
                    text: tr.vibeText,
                    audioUrl: tr.audioUrl || '',
                    audioMediaId: tr.audioMediaId || '',
                });
                saveSettings();
                notifySuccessToast(tx(`Песня «${tr.title}» закреплена: смысл кочует в Блиц, Концепт-арт и V2!`, `"${tr.title}" pinned across Blitz, Concept Art & V2!`));
            }
            return renderWindow();
        }
        if (act === 'send-desk-music-to-photo') {
            const idx = Number(btn.dataset.idx ?? -1);
            const tr = sess.musicLab?.tracks?.[idx];
            if (!tr) return;
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            sess.photoLab.attachedMusic = normalizeAttachedMusicVibe({
                id: tr.id,
                title: tr.title,
                text: tr.vibeText,
                audioUrl: tr.audioUrl || '',
                audioMediaId: tr.audioMediaId || '',
            });
            sess.photoLab.subTab = 'photo';
            state.activeTab = 'photo';
            saveSettings();
            notifySuccessToast(tx(`Песня «${tr.title}» добавлена к вкладке «По арту и образу»!`, `"${tr.title}" attached to Art & Image tab!`));
            return renderWindow();
        }
        if (act === 'pin-vault-music') {
            const sIdx = Number(btn.dataset.idx ?? -1);
            const sv = cfg.savedAudioVibes?.[sIdx];
            if (!sv || !sess) return;
            const curPin = sess.pinnedMusicVibe;
            if (curPin && (curPin.id === sv.id || (curPin.title === sv.title && curPin.text === sv.vibeText))) {
                sess.pinnedMusicVibe = null;
                saveSettings();
                notifySuccessToast(tx('Песня откреплена от сессии.', 'Song unpinned from session.'));
            } else {
                sess.pinnedMusicVibe = normalizeAttachedMusicVibe({
                    id: sv.id,
                    title: sv.title,
                    text: sv.vibeText,
                    audioUrl: sv.audioUrl || '',
                    audioMediaId: sv.audioMediaId || '',
                });
                saveSettings();
                notifySuccessToast(tx(`Песня «${sv.title}» закреплена для Блица, Концепт-арта и V2!`, `"${sv.title}" pinned for Blitz, Concept Art & V2!`));
            }
            return renderWindow();
        }
        if (act === 'use-vault-music-in-photo') {
            const sIdx = Number(btn.dataset.idx ?? -1);
            const sv = cfg.savedAudioVibes?.[sIdx];
            if (!sv || !sess) return;
            if (!sess.photoLab) sess.photoLab = createDefaultPhotoLabState();
            sess.photoLab.attachedMusic = normalizeAttachedMusicVibe({
                id: sv.id,
                title: sv.title,
                text: sv.vibeText,
                audioUrl: sv.audioUrl || '',
                audioMediaId: sv.audioMediaId || '',
            });
            sess.photoLab.subTab = 'photo';
            state.activeTab = 'photo';
            saveSettings();
            notifySuccessToast(tx(`Песня «${sv.title}» передана в «Образ по арту и музыке»!`, `"${sv.title}" sent to Image & Music Lab!`));
            return renderWindow();
        }
        if (act === 'toggle-edit-vault-music') {
            const id = String(btn.dataset.id || '');
            state.editingVibeId = state.editingVibeId === id ? '' : id;
            return renderWindow();
        }
        if (act === 'attach-vault-music-to-hero') {
            const sIdx = Number(btn.dataset.idx ?? -1);
            const vid = String(btn.dataset.vid || '');
            const sv = cfg.savedAudioVibes?.[sIdx];
            if (!sv || !sess) return;
            const ref = state.musicAttachTargetMap?.[vid] || '';
            const target = resolveMusicSelectableTarget(sess, ref, cfg.savedVault || [], state.rosterChars || []);
            if (!target?.entity || target.source === 'tavern') {
                notifyToast(tx('Сначала выберите героя в выпадающем списке слева от кнопки.', 'Pick a hero in the dropdown first.'), true);
                return;
            }
            target.entity.musicVibe = normalizeAttachedMusicVibe({
                id: sv.id,
                title: sv.title,
                text: sv.vibeText,
                audioUrl: sv.audioUrl || '',
                audioMediaId: sv.audioMediaId || '',
            });
            saveSettings();
            notifySuccessToast(tx(`Песня «${sv.title}» прикреплена к «${target.name}» (0 токенов)!`, `"${sv.title}" attached to "${target.name}" (0 tokens)!`));
            return renderWindow();
        }
        if (act === 'toggle-music-tr-menu') {
            const uid = String(btn.dataset.uid || '');
            const nextOpenId = state.openMusicTrMenuId === uid ? '' : uid;
            state.openMusicTrMenuId = nextOpenId;
            if (win && typeof win.querySelectorAll === 'function') {
                win.querySelectorAll('[data-act="toggle-music-tr-menu"]').forEach((el) => {
                    el.classList.toggle('nmf-on', Boolean(nextOpenId) && el.dataset.uid === nextOpenId);
                });
                win.querySelectorAll('[data-music-tr-drawer]').forEach((dr) => {
                    dr.style.display = (Boolean(nextOpenId) && dr.dataset.musicTrDrawer === nextOpenId) ? '' : 'none';
                });
                return;
            }
            return renderWindow();
        }
        if (act === 'toggle-music-desc-lang') {
            const uid = String(btn.dataset.uid || '');
            if (!state.musicDescLangMap) state.musicDescLangMap = {};
            const nextMode = state.musicDescLangMap[uid] === 'en' ? 'tr' : 'en';
            state.musicDescLangMap[uid] = nextMode;
            if (!state.openMusicDescMap) state.openMusicDescMap = {};
            state.openMusicDescMap[uid] = true;
            if (win && typeof win.querySelectorAll === 'function') {
                const showTrNow = nextMode !== 'en';
                win.querySelectorAll('[data-music-desc-wrap]').forEach((wrap) => {
                    if (wrap.dataset.musicDescWrap !== uid) return;
                    const langBtn = wrap.querySelector('[data-act="toggle-music-desc-lang"]');
                    if (langBtn) langBtn.classList.toggle('nmf-on', showTrNow);
                    const lbl = wrap.querySelector('[data-music-lang-label]');
                    if (lbl) lbl.textContent = showTrNow ? tx('Показан: Перевод', 'Shown: Translated') : 'Shown: EN';
                    const det = wrap.querySelector('details.nmf-music-desc-details');
                    if (det) det.open = true;
                    const bodyEl = wrap.querySelector('.nmf-music-desc-body');
                    if (bodyEl) {
                        const enTxt = bodyEl.dataset.enText || '';
                        const trTxt = bodyEl.dataset.trText || '';
                        bodyEl.textContent = (showTrNow && trTxt) ? trTxt : enTxt;
                    }
                });
                return;
            }
            return renderWindow();
        }
        if (act === 'copy-music-vibe-text') {
            const scope = String(btn.dataset.scope || '');
            const idx = Number(btn.dataset.idx ?? -1);
            const uid = String(btn.dataset.uid || '');
            const forceEn = btn.dataset.rawEn === '1';
            const item = scope === 'vault'
                ? cfg.savedAudioVibes?.[idx]
                : scope === 'desk'
                    ? sess?.musicLab?.tracks?.[idx]
                    : scope === 'photo'
                        ? sess?.photoLab?.attachedMusic
                        : sess?.pinnedMusicVibe;
            if (!item) return;
            const enTxt = String(item.vibeText ?? item.text ?? '').trim();
            const trTxt = String(item.translatedText || '').trim();
            const showTr = !forceEn && Boolean(trTxt) && state.musicDescLangMap?.[uid] !== 'en';
            const toCopy = showTr ? trTxt : enTxt;
            if (!toCopy) return;
            try {
                if (navigator?.clipboard?.writeText) {
                    await navigator.clipboard.writeText(toCopy);
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = toCopy;
                    ta.style.position = 'fixed';
                    ta.style.opacity = '0';
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                }
                state.openMusicTrMenuId = '';
                if (win && typeof win.querySelectorAll === 'function') {
                    win.querySelectorAll('[data-act="toggle-music-tr-menu"]').forEach((el) => el.classList.remove('nmf-on'));
                    win.querySelectorAll('[data-music-tr-drawer]').forEach((dr) => { dr.style.display = 'none'; });
                }
                notifySuccessToast(tx('Текст скопирован в буфер обмена — можно вставлять в переводчик!', 'Copied to clipboard!'));
            } catch {
                notifyToast(tx('Не удалось скопировать текст автоматически.', 'Clipboard copy failed.'), true);
            }
            return;
        }
        if (act === 'run-music-ai-translate') {
            const scope = String(btn.dataset.scope || '');
            const idx = Number(btn.dataset.idx ?? -1);
            const uid = String(btn.dataset.uid || '');
            const item = scope === 'vault'
                ? cfg.savedAudioVibes?.[idx]
                : scope === 'desk'
                    ? sess?.musicLab?.tracks?.[idx]
                    : scope === 'photo'
                        ? sess?.photoLab?.attachedMusic
                        : sess?.pinnedMusicVibe;
            const srcText = String(item?.vibeText ?? item?.text ?? '').trim();
            if (!srcText) return;
            const targetLang = 'Русский';
            await withBusy(tx('Переводим разбор песни на русский', 'Translating song breakdown'), async (signal) => {
                const req = buildMusicVibeTranslationRequest(srcText, targetLang, cfg.transportMode);
                const raw = await runLlmGeneration({
                    ...req,
                    transportMode: cfg.transportMode,
                    presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                    stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                    signal,
                });
                const translated = parseMusicVibeTranslationResponse(raw);
                if (!translated || translated.length < 8) {
                    throw new Error(tx('Пустой ответ при переводе песни.', 'Empty translation response.'));
                }
                const matchSame = (cand) => cand && ((item.id && cand.id === item.id) || (cand.title === item.title && (cand.vibeText === srcText || cand.text === srcText)));
                item.translatedText = translated;
                item.translatedLang = targetLang;
                (cfg.savedAudioVibes || []).forEach((sv) => { if (matchSame(sv)) { sv.translatedText = translated; sv.translatedLang = targetLang; } });
                (sess?.musicLab?.tracks || []).forEach((tr) => { if (matchSame(tr)) { tr.translatedText = translated; tr.translatedLang = targetLang; } });
                if (matchSame(sess?.pinnedMusicVibe)) { sess.pinnedMusicVibe.translatedText = translated; sess.pinnedMusicVibe.translatedLang = targetLang; }
                if (matchSame(sess?.photoLab?.attachedMusic)) { sess.photoLab.attachedMusic.translatedText = translated; sess.photoLab.attachedMusic.translatedLang = targetLang; }
                if (!state.musicDescLangMap) state.musicDescLangMap = {};
                state.musicDescLangMap[uid] = 'tr';
                if (!state.openMusicDescMap) state.openMusicDescMap = {};
                state.openMusicDescMap[uid] = true;
                state.openMusicTrMenuId = '';
                saveSettings();
                notifySuccessToast(tx('Перевод сохранён! Переключать EN / Перевод теперь можно за 0 токенов.', 'Translation saved!'));
            }, { taskType: 'llm', cancellable: true });
            return renderWindow();
        }
        if (act === 'del-saved-vibe-lib') {
            const sIdx = Number(btn.dataset.idx ?? -1);
            if (Array.isArray(cfg.savedAudioVibes) && sIdx >= 0 && sIdx < cfg.savedAudioVibes.length) {
                const removed = cfg.savedAudioVibes.splice(sIdx, 1)[0];
                if (removed?.audioMediaId) {
                    deleteMediaById(removed.audioMediaId).catch(() => {});
                }
                if (sess?.pinnedMusicVibe && (sess.pinnedMusicVibe.id === removed?.id || sess.pinnedMusicVibe.title === removed?.title)) {
                    sess.pinnedMusicVibe = null;
                }
                saveSettings();
            }
            return renderWindow();
        }
        if (act === 'open-scene-photo-modal') {
            if (sess.frozen) return;
            state.scenePhotoModalOpen = true;
            const canArtNow = Boolean(detectImageExtensions().hasAny && cfg.imageSource !== 'off');
            if (!state.scenePhotoTab) state.scenePhotoTab = canArtNow ? 'generate' : 'ready';
            if (!state.scenePhotoSubject) state.scenePhotoSubject = 'character';
            if (typeof state.scenePhotoUseRef !== 'boolean') state.scenePhotoUseRef = true;
            if (!state.scenePhotoPosition) state.scenePhotoPosition = 'top';
            if (!state.scenePhotoTargetField) state.scenePhotoTargetField = 'first_mes';
            return renderWindow();
        }
        if (act === 'close-scene-photo-modal') {
            state.scenePhotoModalOpen = false;
            return renderWindow();
        }
        if (act === 'set-scene-photo-tab') {
            state.scenePhotoTab = btn.dataset.tab === 'ready' ? 'ready' : 'generate';
            return renderWindow();
        }
        if (act === 'set-scene-photo-subject') {
            state.scenePhotoSubject = btn.dataset.subj === 'location' ? 'location' : 'character';
            return renderWindow();
        }
        if (act === 'toggle-scene-photo-ref') {
            state.scenePhotoUseRef = !state.scenePhotoUseRef;
            return renderWindow();
        }
        if (act === 'set-scene-photo-pos') {
            state.scenePhotoPosition = btn.dataset.pos === 'bottom' ? 'bottom' : 'top';
            return renderWindow();
        }
        if (act === 'trigger-scene-photo-upload') {
            win.querySelector('#nmf-scene-photo-upload')?.click();
            return;
        }
        if (act === 'generate-and-insert-scene-photo') {
            if (sess.frozen) return;
            syncSessionActiveSlot(sess);
            const c = sess.card;
            const targetField = state.scenePhotoTargetField || 'first_mes';
            const isAlt = targetField.startsWith('alt:');
            const altIdx = isAlt ? Number(targetField.split(':')[1] || 0) : -1;
            const curSceneText = isAlt
                ? String(c.alternate_greetings?.[altIdx] || '')
                : String(c.first_mes || '');
            const domNote = win.querySelector('[data-scene-photo="note"]')?.value;
            if (typeof domNote === 'string') state.scenePhotoNote = domNote;
            const userNote = String(state.scenePhotoNote || '').trim();
            if (!curSceneText.trim() && !userNote) {
                notifyToast(tx('Сначала заполните 1-е сообщение или напишите уточнение к кадру.', 'Write a First Message or add a visual direction first.'), true);
                return;
            }
            const subjMode = state.scenePhotoSubject === 'location' ? 'location' : 'character';
            const posMode = state.scenePhotoPosition === 'bottom' ? 'bottom' : 'top';
            const wantPortraitRef = subjMode === 'character' && Boolean(state.scenePhotoUseRef);

            await withBusy(
                tx('Готовим промпт по 1-му сообщению и рисуем иллюстрацию...', 'Composing scene prompt & generating illustration...'),
                async (signal) => {
                    const promptReq = buildSceneIllustPromptFromGreetingRequest({
                        greetingText: curSceneText,
                        charName: c.name || '',
                        charAppearance: c.imagePrompt || c.description || '',
                        subjectMode: subjMode,
                        userNote,
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        mode: cfg.transportMode,
                    });
                    const rawPromptResp = await runLlmGeneration({
                        ...promptReq,
                        transportMode: cfg.transportMode,
                        presetCorrectionPrompt: cfg.presetCorrectionPrompt,
                        stripActiveCharFromPreset: cfg.stripActiveCharFromPreset !== false,
                        signal,
                    });
                    const scenePrompt = parseSceneIllustPromptResponse(rawPromptResp);
                    if (signal?.aborted) throw new Error('Cancelled');

                    let portraitRefUrl = '';
                    if (wantPortraitRef) {
                        portraitRefUrl = await resolveEntityAvatarUrlAsync(c);
                    }
                    const sceneRefInstruction = '[SCENE ILLUSTRATION REFERENCE: The reference image above shows the canonical face, hair, features, and visual design of the character. Preserve character identity consistency while depicting the NEW pose, camera angle, expression, and environment described in the scene prompt below. Do NOT copy the static portrait pose.]';
                    const aspect = resolveEffectiveGenerationAspect(cfg.imageAspectRatio, cfg.imageSource, cfg.imageProfileId);

                    const generatedDataUrl = await generateCharacterPortrait(scenePrompt, {
                        imageSource: cfg.imageSource,
                        imageProfileId: cfg.imageProfileId,
                        imageStyleId: cfg.imageStyleId,
                        styleWrapMode: cfg.styleWrapMode,
                        imageNegativeId: cfg.imageNegativeId,
                        imageCustomNegative: cfg.imageCustomNegative,
                        stSdCustomStyle: cfg.stSdCustomStyle || '',
                        stSdPromptOrder: cfg.stSdPromptOrder || 'style_first',
                        aspectRatio: aspect,
                        refMode: portraitRefUrl ? 'explicit' : 'off',
                        customRefDataUrls: portraitRefUrl ? [portraitRefUrl] : [],
                        refInstructionOverride: portraitRefUrl ? sceneRefInstruction : '',
                        safeFandomArtPrompt: Boolean(cfg.safeFandomArtPrompt),
                        signal,
                    });
                    if (signal?.aborted) throw new Error('Cancelled');

                    const diskPath = await uploadImageDataUrlToTavernDisk(generatedDataUrl, c.name || 'NexusMatch', 'scene');
                    const imgTag = buildSillyImagesPersistedImgTag(diskPath, scenePrompt);
                    const nextText = posMode === 'top'
                        ? (curSceneText.trim() ? `${imgTag}\n\n${curSceneText.trim()}` : imgTag)
                        : (curSceneText.trim() ? `${curSceneText.trim()}\n\n${imgTag}` : imgTag);

                    if (isAlt && Array.isArray(c.alternate_greetings) && altIdx >= 0 && altIdx < c.alternate_greetings.length) {
                        c.alternate_greetings[altIdx] = nextText;
                        markCardFieldDirty(c, 'alternate_greetings');
                        state.profileOpenCards.alt_greetings = true;
                    } else {
                        c.first_mes = nextText;
                        markCardFieldDirty(c, 'first_mes');
                        state.profileOpenCards.first_mes = true;
                    }
                    state.scenePhotoModalOpen = false;
                    saveSettings();
                    notifySuccessToast(tx('Новая иллюстрация сцены создана, сохранена на диск и вставлена в 1-е сообщение!', 'Scene illustration generated, saved to disk, and inserted!'));
                },
                { taskType: 'art', cancellable: true },
            );
            return renderWindow();
        }
        if (act === 'execute-scene-photo-insert') {
            if (sess.frozen) return;
            syncSessionActiveSlot(sess);
            const c = sess.card;
            const srcKey = state.scenePhotoSourceKey || 'card_avatar';
            let rawDataUrl = '';
            let promptHint = c.imagePrompt || c.name || 'Character opening scene';

            if (srcKey === 'card_avatar') {
                rawDataUrl = await resolveEntityAvatarUrlAsync(c);
            } else if (srcKey === 'photo_lab') {
                rawDataUrl = resolveEntityAvatarUrl(sess.photoLab?.photo);
            } else if (srcKey === 'concept_sheet') {
                rawDataUrl = resolveEntityAvatarUrl(sess.conceptLab?.singleSheet);
                promptHint = sess.conceptLab?.singleSheet?.visualPrompt || promptHint;
            } else if (srcKey.startsWith('concept_frame:')) {
                const fIdx = Number(srcKey.split(':')[1] || 0);
                const fr = sess.conceptLab?.seriesFrames?.[fIdx];
                rawDataUrl = resolveEntityAvatarUrl(fr);
                promptHint = fr?.visualPrompt || fr?.title || promptHint;
            } else if (srcKey === 'custom_upload') {
                rawDataUrl = state.scenePhotoCustomDataUrl || '';
            }

            if (!rawDataUrl) {
                rawDataUrl = (await resolveEntityAvatarUrlAsync(c))
                    || resolveEntityAvatarUrl(sess.photoLab?.photo)
                    || resolveEntityAvatarUrl(sess.conceptLab?.singleSheet)
                    || state.scenePhotoCustomDataUrl
                    || '';
            }
            if (!rawDataUrl) {
                notifyToast(tx('Сначала выберите или загрузите изображение для вставки.', 'Choose or upload an image first.'), true);
                return;
            }

            const targetField = state.scenePhotoTargetField || 'first_mes';
            const isAlt = targetField.startsWith('alt:');
            const altIdx = isAlt ? Number(targetField.split(':')[1] || 0) : -1;
            const curSceneText = isAlt
                ? String(c.alternate_greetings?.[altIdx] || '')
                : String(c.first_mes || '');
            const posMode = state.scenePhotoPosition === 'bottom' ? 'bottom' : 'top';

            try {
                const diskPath = await uploadImageDataUrlToTavernDisk(rawDataUrl, c.name || 'NexusMatch', 'scene');
                const imgTag = buildSillyImagesPersistedImgTag(diskPath, state.scenePhotoNote || promptHint);
                const nextText = posMode === 'top'
                    ? (curSceneText.trim() ? `${imgTag}\n\n${curSceneText.trim()}` : imgTag)
                    : (curSceneText.trim() ? `${curSceneText.trim()}\n\n${imgTag}` : imgTag);
                if (isAlt && Array.isArray(c.alternate_greetings) && altIdx >= 0 && altIdx < c.alternate_greetings.length) {
                    c.alternate_greetings[altIdx] = nextText;
                    markCardFieldDirty(c, 'alternate_greetings');
                    state.profileOpenCards.alt_greetings = true;
                } else {
                    c.first_mes = nextText;
                    markCardFieldDirty(c, 'first_mes');
                    state.profileOpenCards.first_mes = true;
                }
                state.scenePhotoModalOpen = false;
                saveSettings();
                notifySuccessToast(tx('Готовое фото сохранено на диск и вставлено в сцену (0 токенов)!', 'Photo saved to disk and inserted into scene (0 tokens)!'));
            } catch (err) {
                notifyToast(err?.message || String(err), true);
            }
            return renderWindow();
        }
        if (act === 'detach-music-from-target') {
            if (sess.frozen || !sess.musicLab) return;
            const target = resolveMusicSelectableTarget(sess, sess.musicLab.linkedCandidateRef, cfg.savedVault || [], state.rosterChars || []);
            if (target?.entity) {
                target.entity.musicVibe = null;
                saveSettings();
                notifySuccessToast(tx('Музыкальный вайб откреплён от героя.', 'Musical vibe detached from character.'));
            }
            return renderWindow();
        }
        if (act === 'attach-music-vibe-quiet') {
            if (sess.frozen || !sess.musicLab) return;
            const tracks = (sess.musicLab.tracks || []).filter((t) => String(t?.vibeText || '').trim());
            if (!tracks.length) {
                notifyToast(tx('Сначала загрузите аудиофайл или выберите слепок из фонотеки.', 'Upload an audio file or pick a saved vibe first.'), true);
                return;
            }
            const target = resolveMusicSelectableTarget(sess, sess.musicLab.linkedCandidateRef, cfg.savedVault || [], state.rosterChars || []);
            if (!target?.entity || target.source === 'tavern') {
                notifyToast(tx('Выберите героя Кузницы для тихого прикрепления вайба.', 'Select a Forge hero to attach the vibe.'), true);
                return;
            }
            const combinedTitle = tracks.map((t) => t.title).filter(Boolean).join(' + ').slice(0, 120);
            const combinedText = [
                ...tracks.map((t, i) => (tracks.length > 1 ? `[#${i + 1} ${t.title}]:\n${t.vibeText}` : t.vibeText)),
                String(sess.musicLab.extraNotes || '').trim() ? `Дополнение: ${String(sess.musicLab.extraNotes).trim()}` : '',
            ].filter(Boolean).join('\n\n').slice(0, 2400);
            target.entity.musicVibe = { title: combinedTitle, text: combinedText };
            saveSettings();
            notifySuccessToast(tx(`Музыкальный вайб прикреплён к «${target.name}» (0 токенов)!`, `Musical vibe attached to "${target.name}" (0 tokens)!`));
            return renderWindow();
        }
        if (act === 'create-card-from-music' || act === 'build-v2-with-music') {
            if (sess.frozen || !sess.musicLab) return;
            const tracks = (sess.musicLab.tracks || []).filter((t) => String(t?.vibeText || '').trim());
            if (!tracks.length) {
                notifyToast(tx('Сначала загрузите трек, чтобы ИИ считал его вайб.', 'Upload an audio track first so AI can read its vibe.'), true);
                return;
            }
            const isAttachBuild = act === 'build-v2-with-music';
            const withIntake = isAttachBuild ? false : (sess.musicLab.useIntake !== false);
            if (!ensureIntakeNsfwAgeAllowed(sess, { usesIntake: withIntake })) return;

            const target = isAttachBuild
                ? resolveMusicSelectableTarget(sess, sess.musicLab.linkedCandidateRef, cfg.savedVault || [], state.rosterChars || [])
                : null;
            if (isAttachBuild && !target) {
                notifyToast(tx('Выберите героя, к которому применить музыку.', 'Select a character to apply the music to.'), true);
                return;
            }

            openPreBuildCardModal(sess, {
                subjectTitle: target?.entity?.name || tracks.map((t) => t.title).filter(Boolean).join(' + ') || tx('Музыкальный вайб', 'Musical Vibe'),
                modeContext: 'architect',
                useIntake: withIntake,
                isolatedOriginType: isAttachBuild ? 'oc' : '',
            }, async ({ chosenFormatId, extraWishes }) => {
                await withBusy(
                    isAttachBuild
                        ? tx('Вплетаем музыкальный вайб в V2-карточку героя', 'Weaving musical vibe into hero V2 card')
                        : tx('Создаём карточку героя из музыкального вайба', 'Forging character card from musical vibe'),
                    async (signal) => {
                        const liveCfg = getSettings();
                        let seedEntity = target?.entity || null;
                        let inheritedAvatarUrl = '';
                        let tavernSourceAvatarId = '';
                        let inheritedBook = null;

                        if (target?.source === 'tavern') {
                            const fullChar = await fetchFullTavernCharacter(target.entity.avatar, { signal });
                            const baseCard = createCardStateFromTavernChar(fullChar || target.entity);
                            tavernSourceAvatarId = String(target.entity.avatar || '');
                            inheritedBook = baseCard.originalCardData?.data?.character_book || null;
                            seedEntity = {
                                name: baseCard.name,
                                pitch: baseCard.description,
                                appearance: '',
                                quote: baseCard.first_mes ? baseCard.first_mes.slice(0, 320) : '',
                                tags: baseCard.tags,
                                imagePrompt: baseCard.imagePrompt || '',
                            };
                            try {
                                inheritedAvatarUrl = await urlToDataUrl(`/characters/${encodeURIComponent(tavernSourceAvatarId)}`);
                            } catch {}
                        } else if (seedEntity) {
                            inheritedAvatarUrl = resolveEntityAvatarUrl(seedEntity) || '';
                        }

                        const hasExistingPortrait = Boolean(inheritedAvatarUrl && seedEntity?.imagePrompt);
                        const musicBrief = composeMusicInspirationBrief({
                            tracks,
                            extraNotes: sess.musicLab.extraNotes || '',
                            seedEntity,
                        });
                        const req = buildFullCardRequest(sess, musicBrief, liveCfg.transportMode, {
                            modeContext: 'architect',
                            useIntake: withIntake,
                            safeFandomArtPrompt: Boolean(liveCfg.safeFandomArtPrompt),
                            customFormats: liveCfg.customCardFormats,
                            skipImagePrompt: hasExistingPortrait,
                            isolatedOriginType: isAttachBuild ? 'oc' : '',
                            preBuildWishes: extraWishes,
                            explicitCardFormat: chosenFormatId,
                        });
                        const raw = await runLlmGeneration({
                            ...req,
                            transportMode: liveCfg.transportMode,
                            presetCorrectionPrompt: liveCfg.presetCorrectionPrompt,
                            stripActiveCharFromPreset: liveCfg.stripActiveCharFromPreset !== false,
                            signal,
                        });
                        const parsed = parseFullCardResponse(
                            raw,
                            liveCfg.transportMode,
                            sess.intake?.playerNameMode || 'macro',
                            { maxAltGreetings: sess.intake?.altGreetingsCount },
                        );
                        const builtCard = createCardStateFromGeneratedDraft(parsed);
                        const combinedTitle = tracks.map((t) => t.title).filter(Boolean).join(' + ').slice(0, 120);
                        const combinedText = tracks.map((t) => t.vibeText).join('\n\n').slice(0, 2400);
                        builtCard.musicVibe = { title: combinedTitle, text: combinedText };

                        if (seedEntity?.imagePrompt && !builtCard.imagePrompt) {
                            builtCard.imagePrompt = seedEntity.imagePrompt;
                        }
                        if (inheritedAvatarUrl) {
                            await assignEntityMediaWithFallback(builtCard, inheritedAvatarUrl, '');
                        }
                        if (tavernSourceAvatarId) {
                            builtCard.sourceAvatarId = tavernSourceAvatarId;
                            builtCard.sourceLoadedFromTavern = true;
                            if (inheritedBook) {
                                builtCard.originalCardData = { data: { character_book: inheritedBook } };
                            }
                        }

                        const targetSlot = target?.source === 'gacha'
                            ? 'gacha'
                            : (target?.source === 'tinder'
                                ? 'swipe'
                                : (target?.source === 'photo'
                                    ? 'photo'
                                    : (target?.source === 'concept' ? 'concept' : 'architect')));
                        maybeAutoAttachIntakeLorebookToCard(builtCard, sess, {
                            modeContext: target?.source === 'gacha' ? 'gacha' : 'architect',
                            useIntake: target?.source === 'gacha' ? false : (sess.musicLab?.useIntake !== false),
                        });
                        assignCardIntoSessionSlot(sess, targetSlot, builtCard);
                        state.lastOverwriteAlert = null;
                        await pruneOrphanedMedia(liveCfg.sessions, [], liveCfg.savedVault || []);
                        state.activeTab = 'editor';
                        state.editorSubTab = 'main';
                        saveSettings();
                        notifySuccessToast(tx('Карточка с музыкальным вайбом готова!', 'Music-inspired V2 card is ready!'));
                    },
                    { taskType: 'llm', cancellable: true },
                );
            });
            return;
        }
}

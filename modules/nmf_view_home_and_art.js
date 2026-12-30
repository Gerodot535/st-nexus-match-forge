import {
    NMF_THEMES,
    NMF_ICONS,
} from './nmf_themes_and_icons.js?v=2.0.0-beta.13-my98wj3l';
import {
    hasPhraseInCommaField,
    togglePhraseInCommaField,
    appendPhrasesToCommaField,
    PRESET_SESSION_TEMPLATES,
} from './nmf_tags_and_presets.js?v=2.0.0-beta.13-my98wj3l';
import {
    getUiLang,
    isEn,
    tx,
    getThemeDisplay,
    getThemeUnpackCopy,
    THEME_LOADING_QUIPS_EN,
    localizeGenreTag,
    localizeOptionLabel,
    HELP_TOPICS_EN,
} from './nmf_i18n.js?v=2.0.0-beta.13-my98wj3l';
import {
    STORY_DYNAMIC_OPTIONS,
    getEffectiveGreetingStylePrompt,
    normalizeStoryModeIds,
    CARD_SLOT_DEFS,
    STYLE_WRAP_OPTIONS,
    IMAGE_REF_MODE_OPTIONS,
    TRANSPORT_MODE_GUIDES,
    CARD_FORMAT_HUMAN_GUIDES,
    GREETING_STYLES,
    GREETING_POVS,
    IMAGE_CROP_OPTIONS,
    THEME_LOADING_QUIPS,
    WORD_BUDGETS,
    GREETING_BUDGETS,
    GENRE_PRESETS,
    RATING_OPTIONS,
    USER_GENDER_OPTIONS,
    TARGET_GENDER_OPTIONS,
    ORIENTATION_OPTIONS,
    getOrientationOptionLabel,
    checkIntakeNsfwAgeViolation,
    createDefaultGachaWishPrefs,
    detectUserLocaleLanguage,
    stripAccidentalLanguageBraces,
    resolveCardLanguageSpec,
    resolveTranslatedAltTargetLanguageLabel,
    hasIntakeTranslatedAlt,
    getIntakeExtraSceneAltsCount,
    isWorldOrRpgMode,
    createDefaultSession,
    resolveCardFormat,
    getDefaultAntiSlopPreset,
    resolveSelectedIntakeLorebookEntries,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.13-my98wj3l';
import {
    getSupportedAspectRatiosForImageConfig,
    getRandomAspectPoolForSupported,
    coerceAspectToSupported,
    detectImageExtensions,
    detectNativeStSd,
    listImageExtensionBuckets,
    listSillyImagesReferenceCatalog,
    listSillyImagesReferenceFolders,
    getActiveImageModelReferenceInfo,
    resolveAutoImageSourceSummary,
    getAvailableModelsForImageProfile,
    getTavernContext,
    lastRequestDiagnostics,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.13-my98wj3l';
import {
    resolveEntityAvatarUrl,
    resolveEntityDisplayUrl,
} from './nmf_media_vault.js?v=2.0.0-beta.13-my98wj3l';
import {
    renderTemplateManagerWidgetHtml,
} from './nmf_labs_and_templates.js?v=2.0.0-beta.13-my98wj3l';
import {
    state,
    esc,
    safeImgSrc,
    safeRefThumbSrc,
    getSettings,
    scheduleSaveSettings,
    syncSessionActiveSlot,
    displaySessionTitle,
    renderTagAssistBoxHtml,
    renderFsExpandBtnHtml,
    renderExpandableTextareaHtml,
    renderStudioRoomBar,
    HELP_TOPICS,
    helpBtn,
} from './nmf_core_state.js?v=2.0.0-beta.13-my98wj3l';

export function humanizeImageSourceLabel(autoSummary) {
    if (autoSummary?.mode === 'off') return tx('Выключено', 'Off');
    if (autoSummary?.mode === 'none') return tx('Не найден (SillyImages / SD Таверны)', 'Not found (SillyImages / Tavern SD)');
    if (autoSummary?.mode === 'st_sd') {
        const src = String(autoSummary.sourceLabel || autoSummary.source || '').trim();
        return src
            ? `${tx('SD Таверны', 'Tavern SD')} · ${src}`
            : tx('SD Таверны', 'Tavern SD');
    }
    const raw = String(autoSummary?.label || '').trim();
    if (!raw) return tx('SillyImages', 'SillyImages');
    return raw
        .replace(/inline_image_gen\s*->\s*/gi, 'SillyImages · ')
        .replace(/sillyimages\s*->\s*/gi, 'SillyImages · ')
        .replace(/\s*\([a-z0-9_-]+\)\s*$/i, '')
        .trim();
}

export function renderArtSyncTogglesBlock(sess, cfg, { context = 'studio' } = {}) {
    const autoSummary = resolveAutoImageSourceSummary(cfg.imageSource, cfg.imageProfileId);
    const cleanAutoLabel = humanizeImageSourceLabel(autoSummary);
    const hasGen = cfg.imageSource !== 'off' && detectImageExtensions().hasAny;
    const syncAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
    const syncInherited = isEn() ? syncAspectInfo.inheritedSummaryEn : syncAspectInfo.inheritedSummaryRu;
    const nativeSrcTag = autoSummary.mode === 'st_sd'
        ? tx('из SD Таверны', 'Tavern SD')
        : tx('из SillyImages', 'SillyImages');
    const effectiveStudioAr = coerceAspectToSupported(cfg.imageAspectRatio || 'native', syncAspectInfo.supportedIds);
    const aspectLabel = effectiveStudioAr === 'random'
        ? tx('Случайный', 'Random')
        : (effectiveStudioAr === 'native'
            ? `${nativeSrcTag} (${syncInherited})`
            : effectiveStudioAr);
    const isInArtStudio = context === 'studio';

    return `
    <div class="nmf-art-sync-stack">
        <div class="nmf-toggle-line nmf-toggle-compact" data-act="toggle-auto-art-cards">
            <div class="nmf-toggle-copy">
                <strong>${esc(tx('Карточки сразу с готовым артом', 'Generate cards with ready artwork'))}</strong>
                <small>${esc(isInArtStudio
                    ? tx('В Мэтчах и Гаче карты открываются сразу с готовыми иллюстрациями', 'In Swipes & Gacha, cards unpack directly with rendered illustrations')
                    : tx('Рендерить иллюстрации сразу перед распаковкой карт (настройки из Арт-мастерской)', 'Render illustrations before unpacking cards (uses Art Studio settings)'))}</small>
            </div>
            <div class="nmf-switch nmf-switch-sm ${cfg.autoArtWithCards ? 'nmf-on' : ''}"></div>
        </div>

        <div class="nmf-toggle-line nmf-toggle-compact" data-act="toggle-safe-fandom-art">
            <div class="nmf-toggle-copy">
                <strong>${esc(tx('Арт-промпт без имён и брендов (для Gemini)', 'Art prompt without names/brands (Gemini safe)'))}</strong>
                <small>${esc(tx('В анкете остаются канонные имена, а в запросе картинки — только чистая внешность без имён и актёров', 'Keeps canonical names in card text while omitting character, franchise & actor names from image_prompt'))}</small>
            </div>
            <div class="nmf-switch nmf-switch-sm ${cfg.safeFandomArtPrompt ? 'nmf-on' : ''}"></div>
        </div>

        ${(!isInArtStudio && (cfg.autoArtWithCards || cfg.safeFandomArtPrompt)) ? `
        <div class="nmf-art-studio-reminder">
            <span>${hasGen
                ? tx(
                    `Параметры рендера и референсов берутся из <strong>Арт-мастерской</strong> (${esc(cleanAutoLabel)} · ${esc(aspectLabel)}).`,
                    `Generator, style & references come from <strong>Art Studio</strong> (${esc(cleanAutoLabel)} · ${esc(aspectLabel)}).`,
                )
                : tx(
                    '<strong>Генератор картинок не активен</strong> — загляните в Арт-мастерскую, чтобы выбрать источник.',
                    '<strong>No active image generator</strong> — open Art Studio to select an image source.',
                )}</span>
            <button type="button" class="nmf-chip" data-act="open-art-studio-room">
                ${NMF_ICONS.image} ${esc(tx('Арт-мастерская', 'Art Studio'))}
            </button>
        </div>` : ''}
    </div>`;
}

export function renderNmfPickedReferencesTrayHtml(pickedRefUids, fullCatalog) {
    const cleanUids = Array.isArray(pickedRefUids) ? pickedRefUids : [];
    const byUid = new Map((Array.isArray(fullCatalog) ? fullCatalog : []).map((r) => [r.uid, r]));
    const resolved = cleanUids.map((u) => byUid.get(u)).filter(Boolean);
    if (resolved.length === 0) {
        return `<div style="font-size:11.2px;color:var(--nmf-text-muted);padding:2px 0">${esc(tx('Пока не выбран ни один референс.', 'No references selected yet.'))}</div>`;
    }
    const upSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"><polyline points="18,15 12,9 6,15"/></svg>`;
    return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
            <span style="font-size:11.5px;font-weight:700;color:var(--nmf-accent)">${esc(tx(`Позиции выбранных референсов (${resolved.length}):`, `Selected Reference Positions (${resolved.length}):`))}</span>
            <button type="button" class="nmf-chip" data-act="clear-picked-silly-refs">${esc(tx('Очистить всё', 'Clear All'))}</button>
        </div>
        <div class="nmf-ref-picked-list">
            ${resolved.map((r, idx) => {
                const thumb = safeRefThumbSrc(r.imagePath);
                return `
                <div class="nmf-ref-picked-row">
                    <span class="nmf-ref-check" style="width:20px;height:20px;font-size:10.5px">${idx + 1}</span>
                    <div class="nmf-ref-thumb" style="width:30px;height:30px">
                        ${thumb ? `<img src="${esc(thumb)}" alt="Ref"/>` : NMF_ICONS.refFrame}
                    </div>
                    <div style="min-width:0">
                        <div style="font-size:11.5px;font-weight:700;color:var(--nmf-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</div>
                        <div style="font-size:10px;color:var(--nmf-text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.bookName || 'SillyImages')}</div>
                    </div>
                    <div style="display:inline-flex;gap:3px;align-items:center">
                        <button type="button" class="nmf-chip" style="height:24px;padding:0 6px;${idx === 0 ? 'opacity:0.35' : ''}" data-act="move-picked-silly-ref" data-uid="${esc(r.uid)}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>${upSvg}</button>
                        <button type="button" class="nmf-chip" style="height:24px;padding:0 6px;${idx === resolved.length - 1 ? 'opacity:0.35' : ''}" data-act="move-picked-silly-ref" data-uid="${esc(r.uid)}" data-dir="1" ${idx === resolved.length - 1 ? 'disabled' : ''}>${NMF_ICONS.chevronDown}</button>
                        <button type="button" class="nmf-chip" style="height:24px;padding:0 6px" data-act="remove-picked-silly-ref" data-uid="${esc(r.uid)}">${NMF_ICONS.close}</button>
                    </div>
                </div>`;
            }).join('')}
        </div>
    `;
}

export function renderOptionalArtSettingsBody(sess, cfg) {
    const buckets = listImageExtensionBuckets();
    const stSd = detectNativeStSd();
    const imgCaps = detectImageExtensions();
    const autoSummary = resolveAutoImageSourceSummary(cfg.imageSource, cfg.imageProfileId);
    const isUsingStSd = autoSummary.mode === 'st_sd';
    const activeBucket = isUsingStSd
        ? null
        : ((cfg.imageSource && cfg.imageSource !== 'auto' && cfg.imageSource !== 'iig' && cfg.imageSource !== 'st_sd')
            ? (buckets.find((b) => b.key === cfg.imageSource) || null)
            : (buckets.find((b) => b.enabled && b.ready) || buckets.find((b) => b.enabled) || null));
    const cleanAutoLabel = humanizeImageSourceLabel(autoSummary);
    const hasGen = cfg.imageSource !== 'off' && imgCaps.hasAny;
    const modelRefInfo = getActiveImageModelReferenceInfo(cfg.imageSource, cfg.imageProfileId);
    const refCatalog = (!isUsingStSd && activeBucket && activeBucket.enabled)
        ? listSillyImagesReferenceCatalog(cfg.imageSource, { includeDisabled: true })
        : [];
    const refFolders = (!isUsingStSd && activeBucket && activeBucket.enabled)
        ? listSillyImagesReferenceFolders(cfg.imageSource, { includeDisabled: true })
        : [];
    if (state.activeRefFolder !== '__all__' && !refFolders.some((f) => f.id === state.activeRefFolder)) {
        state.activeRefFolder = '__all__';
    }
    const activeFolderObj = state.activeRefFolder !== '__all__'
        ? (refFolders.find((f) => f.id === state.activeRefFolder) || null)
        : null;
    const visibleRefCatalog = activeFolderObj ? activeFolderObj.items : refCatalog;
    const activeFolderTitle = activeFolderObj
        ? `${activeFolderObj.name} (${activeFolderObj.items.length})`
        : tx(`Все папки (${refCatalog.length})`, `All Folders (${refCatalog.length})`);
    const validCatalogUidSet = new Set(refCatalog.map((r) => r.uid));
    const rawPickedUids = Array.isArray(cfg.imagePickedRefUids) && cfg.imagePickedRefUids.length > 0
        ? cfg.imagePickedRefUids
        : (cfg.imagePickedRefUid ? [cfg.imagePickedRefUid] : []);
    const pickedRefUids = [...new Set(rawPickedUids.map((u) => String(u || '').trim()).filter((u) => u && validCatalogUidSet.has(u)))];
    const activeAlwaysRefs = refCatalog.filter((r) => r.kind === 'lorebook' && r.bookEnabled && r.matchMode === 'always');
    const enabledKeywordRefsCount = refCatalog.filter((r) => r.kind === 'lorebook' && r.bookEnabled && r.matchMode !== 'always').length;
    const customRefUrl = safeImgSrc(resolveEntityDisplayUrl(sess.artRefCustom));
    const studioAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
    const randomPool = getRandomAspectPoolForSupported(studioAspectInfo.supportedIds);
    const effectiveStudioAspect = coerceAspectToSupported(cfg.imageAspectRatio || 'native', studioAspectInfo.supportedIds);
    const studioAspectNote = isEn() ? studioAspectInfo.noteEn : studioAspectInfo.noteRu;

    return `
        <!-- STEP 1: GENERATOR SOURCE -->
        <div class="nmf-sub-group">
            <div class="nmf-sub-group-title">
                <span>${esc(tx('1. Откуда создавать портреты', '1. Where to Generate Portraits'))}</span>
                ${helpBtn('art_mechanism')}
            </div>

            ${renderArtSyncTogglesBlock(sess, cfg, { context: 'studio' })}

            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Генератор изображений', 'Image Generator'))}</label>
                <select class="nmf-select" data-cfg="imageSource">
                    <option value="auto" ${(cfg.imageSource === 'auto' || cfg.imageSource === 'iig') ? 'selected' : ''}>${esc(tx('Автоматически', 'Auto'))} (${esc(cleanAutoLabel)})</option>
                    ${buckets.map((b) => `<option value="${esc(b.key)}" ${cfg.imageSource === b.key ? 'selected' : ''} ${!b.enabled ? 'disabled' : ''}>SillyImages (${esc(b.key)}) — ${esc(!b.enabled ? tx('выключено в Таверне', 'disabled in ST') : (b.ready ? (b.activeProfileName || b.model || tx('готов', 'ready')) : tx('не настроен профиль', 'profile not ready')))}</option>`).join('')}
                    <option value="st_sd" ${cfg.imageSource === 'st_sd' ? 'selected' : ''} ${!stSd.enabled ? 'disabled' : ''}>${esc(tx('Родной SD Таверны (Image Generation)', 'Native Tavern SD (Image Generation)'))} — ${esc(!stSd.enabled ? tx('выключено в Таверне', 'disabled in ST') : (stSd.ready ? (stSd.sourceLabel || stSd.source || tx('готов', 'ready')) : tx('не настроен в Таверне', 'not configured in ST')))}</option>
                    <option value="off" ${cfg.imageSource === 'off' ? 'selected' : ''}>${esc(tx('Выключено (только свои картинки с устройства)', 'Off (Manual image uploads only)'))}</option>
                </select>
            </div>

            ${(isUsingStSd && cfg.imageSource !== 'off') ? `
            <div class="nmf-panel-sub" style="display:flex;flex-direction:column;gap:8px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                    <span style="font-size:12px;font-weight:700;color:var(--nmf-text)">
                        ${esc(tx('Родной Image Generation (SD) Таверны', 'Native Tavern Image Generation (SD)'))}${stSd.sourceLabel ? ` · ${esc(stSd.sourceLabel)}` : ''}
                    </span>
                    <button type="button" class="nmf-chip" data-act="refresh-sillyimages-sync">
                        ${NMF_ICONS.rework} ${esc(tx('Обновить статус', 'Refresh Status'))}
                    </button>
                </div>
                <div style="font-size:11.5px;color:var(--nmf-text-muted);line-height:1.4">
                    ${stSd.ready
                        ? esc(tx(
                            `Работает напрямую через встроенную панель Image Generation (тихий режим без засорения чата и галереи).${stSd.model ? ` Модель: ${stSd.model}.` : ''}${stSd.width && stSd.height ? ` Размер по умолчанию: ${stSd.width}x${stSd.height}.` : ''} Фото-референсы родной SD не принимает — кадр строится чисто по текстовому описанию.`,
                            `Runs directly through SillyTavern's built-in Image Generation panel (quiet mode, no chat or gallery clutter).${stSd.model ? ` Model: ${stSd.model}.` : ''}${stSd.width && stSd.height ? ` Default size: ${stSd.width}x${stSd.height}.` : ''} Reference photos are not supported by native SD — illustrations use pure text prompts.`,
                        ))
                        : esc(stSd.reason || tx('Настройте источник и ключ/URL в панели Image Generation (SD) Таверны.', 'Configure a source and API key/URL in SillyTavern Image Generation (SD) settings.'))}
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Свой стиль рисовки (только для родного SD Таверны)', 'Custom Art Style (Native Tavern SD only)'))}</label>
                    <textarea rows="2" class="nmf-input" style="min-height:54px;resize:vertical" data-cfg-live="stSdCustomStyle" placeholder="${esc(tx('Например: masterpiece, anime cel shading, soft painterly lighting... (пусто — без доп. стиля)', 'e.g., masterpiece, anime cel shading, soft painterly lighting... (leave empty for none)'))}">${esc(cfg.stSdCustomStyle || '')}</textarea>
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Порядок склейки промпта (Стиль / Персонаж)', 'Prompt Assembly Order (Style / Character)'))}</label>
                    <select class="nmf-select" data-cfg="stSdPromptOrder">
                        <option value="style_first" ${(cfg.stSdPromptOrder || 'style_first') === 'style_first' ? 'selected' : ''}>${esc(tx('Сначала стиль, затем персонаж (Стиль -> Персонаж)', 'Style first, then character (Style -> Character)'))}</option>
                        <option value="character_first" ${cfg.stSdPromptOrder === 'character_first' ? 'selected' : ''}>${esc(tx('Сначала персонаж, затем стиль (Персонаж -> Стиль)', 'Character first, then style (Character -> Style)'))}</option>
                    </select>
                </div>

                <div style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35">
                    ${esc(tx(
                        'Эти два поля действуют строго для родного SD Таверны и полностью изолированы от настроек SillyImages.',
                        'These two fields apply strictly to Native Tavern SD and stay completely isolated from SillyImages settings.',
                    ))}
                </div>
            </div>` : ''}

            ${(!hasGen && !isUsingStSd && !activeBucket && cfg.imageSource !== 'off') ? `
            <div class="nmf-panel-sub" style="font-size:11.5px;color:var(--nmf-text-muted);line-height:1.4">
                ${esc(tx(
                    'Ни SillyImages, ни встроенный Image Generation (SD) сейчас не активны. Вы можете спокойно создавать текстовые карточки и загружать свои изображения вручную, либо включить любой из двух движков в настройках SillyTavern.',
                    'Neither SillyImages nor built-in Image Generation (SD) is active right now. Text card creation and manual image uploads work normally, or you can enable either engine in SillyTavern.',
                ))}
            </div>` : ''}

            ${(!isUsingStSd && activeBucket && activeBucket.enabled && cfg.imageSource !== 'off') ? `
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Профиль подключения в SillyImages', 'SillyImages Connection Profile'))}</label>
                <select class="nmf-select" data-cfg="imageProfileId">
                    <option value="">${esc(tx('Активный профиль', 'Active Profile'))} (${esc(activeBucket.activeProfileName)})</option>
                    ${activeBucket.profiles.map((p) => `<option value="${esc(p.id)}" ${cfg.imageProfileId === p.id ? 'selected' : ''}>${esc(p.name)}${p.model ? ` · ${esc(p.model)}` : ''}${p.ready ? '' : tx(' (не заполнен)', ' (empty)')}</option>`).join('')}
                </select>
            </div>

            ${(() => {
                const siModelInfo = getAvailableModelsForImageProfile(cfg.imageSource, cfg.imageProfileId);
                if (!siModelInfo.supported) return '';
                return `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Модель генерации (синхронизируется с профилем)', 'Generation Model (synced with profile)'))}</label>
                    ${state.siModelManualOpen ? `
                    <div style="display:flex;align-items:center;gap:6px;width:100%">
                        <input type="text" class="nmf-input" data-nmf-si-model-in="1" value="${esc(state.siModelManualDraft || siModelInfo.currentModel || '')}" placeholder="${esc(tx('Введите ID модели (например gpt-image-1)...', 'Enter model ID (e.g. gpt-image-1)...'))}" style="flex:1;min-width:0" />
                        <button type="button" class="nmf-chip nmf-active" data-act="save-si-manual-model" style="min-height:36px;padding:0 11px;flex-shrink:0" title="${esc(tx('Сохранить модель в профиль SillyImages', 'Save model to SillyImages profile'))}">${NMF_ICONS.check}</button>
                        <button type="button" class="nmf-chip" data-act="cancel-si-manual-model" style="min-height:36px;padding:0 10px;flex-shrink:0" title="${esc(tx('Отмена', 'Cancel'))}">${NMF_ICONS.close}</button>
                    </div>
                    ` : `
                    <div style="display:flex;align-items:center;gap:6px;width:100%">
                        <select class="nmf-select" data-nmf-si-model="1" style="flex:1;min-width:0">
                            ${siModelInfo.models.length === 0 ? `<option value="">${esc(tx('Модель не выбрана (загрузите список или введите вручную)', 'No model selected (fetch list or enter manually)'))}</option>` : ''}
                            ${siModelInfo.models.map((m) => `<option value="${esc(m.id)}" ${siModelInfo.currentModel === m.id ? 'selected' : ''}>${esc(m.label || m.id)}</option>`).join('')}
                        </select>
                        <button type="button" class="nmf-chip" data-act="fetch-si-models" style="min-height:36px;padding:0 10px;flex-shrink:0" title="${esc(tx('Загрузить список моделей с API профиля', 'Fetch model list from profile API'))}" ${state.siModelsFetching ? 'disabled' : ''}>${NMF_ICONS.rework}</button>
                        <button type="button" class="nmf-chip" data-act="open-si-manual-model" style="min-height:36px;padding:0 10px;flex-shrink:0" title="${esc(tx('Ввести название модели вручную', 'Enter model ID manually'))}">${NMF_ICONS.editSmall}</button>
                    </div>
                    `}
                </div>`;
            })()}

            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Стиль рисовки из SillyImages', 'Drawing Style from SillyImages'))}</label>
                <select class="nmf-select" data-cfg="imageStyleId">
                    <option value="" ${!cfg.imageStyleId ? 'selected' : ''}>${esc(tx('Текущий активный стиль из SillyImages', 'Current Active Style in SillyImages'))}</option>
                    <option value="__none__" ${cfg.imageStyleId === '__none__' ? 'selected' : ''}>${esc(tx('Без пресета стиля', 'No Style Preset'))}</option>
                    ${activeBucket.styles.map((s) => `<option value="${esc(s.id)}" ${cfg.imageStyleId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
                </select>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:2px">
                <span style="font-size:11.5px;color:var(--nmf-text-muted)">
                    ${esc(tx('Профиль и выбранная модель автоматически синхронизируются с SillyImages:', 'Profile and selected model automatically sync with SillyImages:'))}
                </span>
                <button type="button" class="nmf-chip" data-act="refresh-sillyimages-sync">
                    ${NMF_ICONS.rework} ${esc(tx('Обновить из SillyImages', 'Sync SillyImages'))}
                </button>
            </div>` : ''}
        </div>

        ${cfg.imageSource !== 'off' ? `
        <!-- STEP 2: PROPORTIONS & FRAMING (FULL WIDTH SO LABELS NEVER TRUNCATE!) -->
        <div class="nmf-sub-group">
            <div class="nmf-sub-group-title">
                <span>${esc(tx('2. Пропорции и композиция кадра', '2. Aspect Ratio & Framing'))}</span>
            </div>

            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Единый формат артов', 'Unified Artwork Format'))}</label>
                <small>${esc(tx('Один выбор для обычных артов, Гачи и возвышения.', 'One selection for regular artwork, Gacha, and ascension.'))}</small>
                <select class="nmf-select" data-cfg="imageAspectRatio">
                    <option value="native" ${effectiveStudioAspect === 'native' ? 'selected' : ''}>${esc(isEn() ? studioAspectInfo.studioNativeLabelEn : studioAspectInfo.studioNativeLabelRu)}</option>
                    <option value="random" ${effectiveStudioAspect === 'random' ? 'selected' : ''}>${esc(tx(`Случайный — На каждый кадр из списка модели (${randomPool.length} форм.)`, `Random — Per frame from model's list (${randomPool.length} ratios)`))}</option>
                    ${studioAspectInfo.options.map((a) => `<option value="${esc(a.id)}" ${effectiveStudioAspect === a.id ? 'selected' : ''}>${esc(isEn() ? (a.studioLabelEn || a.labelEn) : (a.studioLabelRu || a.label))}</option>`).join('')}
                </select>
                ${studioAspectNote ? `<div style="font-size:11px;color:var(--nmf-text-muted);margin-top:4px;line-height:1.35">${esc(studioAspectNote)}</div>` : ''}
            </div>

            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Показ портрета на карточке', 'Card Portrait Framing'))}</label>
                <select class="nmf-select" data-cfg="imageCropFocus">
                    ${IMAGE_CROP_OPTIONS.map((c) => `<option value="${c.id}" ${cfg.imageCropFocus === c.id ? 'selected' : ''}>${esc(localizeOptionLabel('cropFocus', c.id, c.label))}</option>`).join('')}
                </select>
            </div>
        </div>

        ${(!isUsingStSd && activeBucket && activeBucket.enabled) ? `
        <!-- STEP 3: APPEARANCE REFERENCES -->
        <div class="nmf-sub-group">
            <div class="nmf-sub-group-title">
                <span>${esc(tx('3. Фото-референсы внешности (по желанию)', '3. Appearance References (Optional)'))}</span>
                <span style="font-size:11px;font-weight:500;color:var(--nmf-text-muted)">
                    ${esc(modelRefInfo.supportsImageRefs
                        ? tx('лимит по SillyImages', 'managed by SillyImages')
                        : tx('текстовый режим', 'text description'))}
                </span>
            </div>

            <div class="nmf-field">
                <select class="nmf-select" data-cfg="imageRefMode">
                    ${IMAGE_REF_MODE_OPTIONS.map((rm) => `<option value="${rm.id}" ${(cfg.imageRefMode || 'off') === rm.id ? 'selected' : ''}>${esc(localizeOptionLabel('refMode', rm.id, rm.label))}</option>`).join('')}
                </select>
            </div>

            ${cfg.imageRefMode === 'auto_lorebook' ? `
            <div class="nmf-panel-sub" style="display:flex;flex-direction:column;gap:7px">
                <div style="font-size:11.5px;color:var(--nmf-text-muted)">
                    ${esc(activeAlwaysRefs.length > 0
                        ? tx(`Автоматически подключено постоянных референсов («Всегда»): ${activeAlwaysRefs.length}. Записей по ключевым словам: ${enabledKeywordRefsCount}.`, `Active "Always" references: ${activeAlwaysRefs.length}. Keyword references: ${enabledKeywordRefsCount}.`)
                        : (enabledKeywordRefsCount > 0
                            ? tx(`Постоянных рефов сейчас нет, но готовы ${enabledKeywordRefsCount} записей по ключевым словам. Чтобы отметить нужные портреты галочками вручную — выберите выше «Выбрать референсы из SillyImages».`, `${enabledKeywordRefsCount} keyword references ready. Switch to "Pick from SillyImages" above to choose specific portraits manually.`)
                            : tx('В библиотеках SillyImages пока нет включённых референсов.', 'No enabled references found in SillyImages yet.')))}
                </div>
                ${activeAlwaysRefs.length > 0 ? `
                <div class="nmf-ref-gallery-grid">
                    ${activeAlwaysRefs.map((r) => {
                        const thumb = safeRefThumbSrc(r.imagePath);
                        return `
                        <div class="nmf-ref-card nmf-selected" style="cursor:default">
                            <div class="nmf-ref-thumb">
                                ${thumb ? `<img src="${esc(thumb)}" alt="Ref"/>` : NMF_ICONS.refFrame}
                            </div>
                            <div style="min-width:0;display:flex;flex-direction:column;gap:2px">
                                <div style="font-size:12px;font-weight:700;color:var(--nmf-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</div>
                                <div style="font-size:10.5px;color:var(--nmf-accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.bookName)} · ${esc(tx('Всегда', 'Always'))}</div>
                            </div>
                            <span class="nmf-chip nmf-on" style="height:22px;font-size:9.5px">Авто</span>
                        </div>`;
                    }).join('')}
                </div>` : ''}
            </div>` : ''}

            ${cfg.imageRefMode === 'pick_sillyimages' ? `
            <div class="nmf-panel-sub" style="display:flex;flex-direction:column;gap:7px">
                ${refCatalog.length === 0 ? `
                <div style="font-size:11.5px;color:var(--nmf-text-muted);padding:8px;text-align:center">
                    ${esc(tx('В SillyImages пока нет сохранённых референсов.', 'No saved references found in SillyImages yet.'))}
                </div>` : `
                <div class="nmf-ref-folder-drawer">
                    <button type="button" class="nmf-ref-folder-trig" data-act="toggle-nmf-ref-folder-spoiler">
                        <span style="display:inline-flex;align-items:center;gap:6px;min-width:0">
                            ${NMF_ICONS.layers}
                            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tx('Папка:', 'Folder:'))} <strong style="color:var(--nmf-accent)">${esc(activeFolderTitle)}</strong></span>
                        </span>
                        <span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;color:var(--nmf-text-muted);font-size:11px">
                            <span>${esc(tx(`Папок: ${refFolders.length}`, `Folders: ${refFolders.length}`))}</span>
                            ${NMF_ICONS.chevronDown}
                        </span>
                    </button>
                    ${state.refFolderSpoilerOpen ? `
                    <div class="nmf-ref-folder-body">
                        <button type="button" class="nmf-chip ${state.activeRefFolder === '__all__' ? 'nmf-on' : ''}" data-act="select-nmf-ref-folder" data-folder="__all__">
                            ${esc(tx(`Все папки (${refCatalog.length})`, `All Folders (${refCatalog.length})`))}
                        </button>
                        ${refFolders.map((f) => {
                            const pCnt = f.items.filter((it) => pickedRefUids.includes(it.uid)).length;
                            return `
                            <button type="button" class="nmf-chip ${state.activeRefFolder === f.id ? 'nmf-on' : ''}" data-act="select-nmf-ref-folder" data-folder="${esc(f.id)}" data-nmf-folder-chip="${esc(f.id)}">
                                ${esc(`${f.name} (${pCnt > 0 ? `${pCnt}/` : ''}${f.items.length})`)}
                            </button>`;
                        }).join('')}
                    </div>` : ''}
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                    <span style="font-size:12px;font-weight:700;color:var(--nmf-accent)" data-nmf-picked-stat>
                        ${esc(tx(`Выбрано: ${pickedRefUids.length} из ${refCatalog.length}`, `Selected: ${pickedRefUids.length} of ${refCatalog.length}`))}
                    </span>
                    <div style="display:inline-flex;gap:4px;flex-wrap:wrap">
                        ${activeFolderObj ? `<button type="button" class="nmf-chip" data-act="pick-all-folder-silly-refs">${esc(tx('Выбрать папку', 'Select Folder'))}</button>` : ''}
                        ${activeAlwaysRefs.length > 0 ? `<button type="button" class="nmf-chip" data-act="pick-all-always-refs">${esc(tx(`Взять «Всегда» (${activeAlwaysRefs.length})`, `Use "Always" (${activeAlwaysRefs.length})`))}</button>` : ''}
                        ${pickedRefUids.length > 0 ? `<button type="button" class="nmf-chip" data-act="clear-picked-silly-refs">${esc(tx('Сбросить', 'Clear'))}</button>` : ''}
                    </div>
                </div>

                ${visibleRefCatalog.length === 0 ? `
                <div style="font-size:11.5px;color:var(--nmf-text-muted);padding:6px 2px">
                    ${esc(tx('В этой папке пока нет референсов.', 'No references in this folder yet.'))}
                </div>` : `
                <div class="nmf-ref-gallery-grid">
                    ${visibleRefCatalog.map((r) => {
                        const isSel = pickedRefUids.includes(r.uid);
                        const selOrder = isSel ? pickedRefUids.indexOf(r.uid) + 1 : 0;
                        const thumb = safeRefThumbSrc(r.imagePath);
                        return `
                        <button type="button" class="nmf-ref-card ${isSel ? 'nmf-selected' : ''}" data-act="toggle-pick-silly-ref" data-uid="${esc(r.uid)}">
                            <div class="nmf-ref-thumb">
                                ${thumb ? `<img src="${esc(thumb)}" alt="Ref"/>` : NMF_ICONS.refFrame}
                            </div>
                            <div style="min-width:0;display:flex;flex-direction:column;gap:2px">
                                <div style="font-size:12px;font-weight:700;color:var(--nmf-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</div>
                                <div style="font-size:10.5px;color:var(--nmf-accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.bookName)} · ${esc(!r.bookEnabled ? tx('выкл. в чате (доступен здесь)', 'off in chat (usable here)') : (r.matchMode === 'always' ? tx('Всегда', 'Always') : tx('По ключу', 'Keyword')))}</div>
                                ${r.description ? `<div style="font-size:10.5px;color:var(--nmf-text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.description)}</div>` : ''}
                            </div>
                            <span class="nmf-ref-check">${isSel ? selOrder : ''}</span>
                        </button>`;
                    }).join('')}
                </div>`}

                <div class="nmf-ref-picked-tray" data-nmf-picked-tray>
                    ${renderNmfPickedReferencesTrayHtml(pickedRefUids, refCatalog)}
                </div>
                `}
            </div>` : ''}

            ${cfg.imageRefMode === 'custom_photo' ? `
            <div class="nmf-panel-sub" style="display:flex;flex-direction:column;gap:7px">
                <div style="display:flex;align-items:center;gap:8px">
                    <div style="width:46px;height:46px;border:1px solid var(--nmf-border-active);border-radius:7px;background:var(--nmf-bg);display:flex;align-items:center;justify-content:center;overflow:hidden;flex-shrink:0">
                        ${customRefUrl ? `<img src="${esc(customRefUrl)}" style="width:100%;height:100%;object-fit:cover" alt="Ref"/>` : NMF_ICONS.refFrame}
                    </div>
                    <div class="nmf-btn-row" style="flex:1">
                        <label class="nmf-btn-secondary" style="height:30px;font-size:11px;cursor:pointer">
                            ${NMF_ICONS.upload} ${esc(tx('Выбрать фото', 'Choose Photo'))}
                            <input type="file" id="nmf-custom-ref-upload" accept="image/*" style="display:none"/>
                        </label>
                        ${resolveEntityAvatarUrl(sess.card) ? `<button type="button" class="nmf-btn-secondary" style="height:30px;font-size:11px" data-act="use-card-avatar-as-ref">${esc(tx('Взять из Редактора', 'Use Editor Cover'))}</button>` : ''}
                        ${customRefUrl ? `<button type="button" class="nmf-btn-secondary nmf-btn-danger" style="height:30px;font-size:11px" data-act="clear-custom-ref">${esc(tx('Убрать', 'Clear'))}</button>` : ''}
                    </div>
                </div>
                <input type="text" class="nmf-input" data-artref-desc="1" value="${esc(sess.artRefCustom?.description || '')}" placeholder="${esc(tx('Короткая подсказка к фото (черты лица, причёска)...', 'Short note about this reference photo...'))}"/>
            </div>` : ''}
        </div>` : ''}

        ${((!isUsingStSd && activeBucket && activeBucket.enabled) || (isUsingStSd && stSd.enabled)) ? `
        <!-- QUIET ADVANCED SPOILER -->
        <details class="nmf-spoiler">
            <summary><span>${esc(isUsingStSd
                ? tx('Дополнительно: негативный промпт и формат Гачи', 'Advanced: Negative Prompt & Gacha Ratio')
                : tx('Дополнительно: негативный промпт и тонкая подача стиля', 'Advanced: Negative Prompt & Style Wrapping'))}</span>${NMF_ICONS.chevronDown}</summary>
            <div class="nmf-spoiler-body">
                ${(!isUsingStSd && activeBucket) ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Негативный пресет из SillyImages', 'Negative Preset from SillyImages'))}</label>
                    <select class="nmf-select" data-cfg="imageNegativeId">
                        <option value="" ${!cfg.imageNegativeId ? 'selected' : ''}>${esc(tx('Активный в SillyImages', 'Active in SillyImages'))}</option>
                        <option value="__none__" ${cfg.imageNegativeId === '__none__' ? 'selected' : ''}>${esc(tx('Без пресета негатива', 'Disable Preset'))}</option>
                        ${(activeBucket.negativePrompts || []).map((np) => `<option value="${esc(np.id)}" ${cfg.imageNegativeId === np.id ? 'selected' : ''}>${esc(np.name)}</option>`).join('')}
                    </select>
                </div>` : ''}
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Свой дополнительный негатив (через запятую)', 'Extra Negative Tags (comma-separated)'))}</label>
                    <input type="text" class="nmf-input" data-cfg-live="imageCustomNegative" value="${esc(cfg.imageCustomNegative || '')}" placeholder="text, watermark, blurry, extra fingers..."/>
                </div>
                ${(!isUsingStSd && activeBucket) ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Как прикреплять стиль к описанию кадра', 'How to Attach Style to Scene Prompt'))}</label>
                    <select class="nmf-select" data-cfg="styleWrapMode">
                        ${STYLE_WRAP_OPTIONS.map((sw) => `<option value="${sw.id}" ${(cfg.styleWrapMode || 'sillyimages_tag') === sw.id ? 'selected' : ''}>${esc(localizeOptionLabel('styleWrap', sw.id, sw.label))}</option>`).join('')}
                    </select>
                </div>` : ''}
            </div>
        </details>` : ''}` : ''}
    `;
}


export function renderArtStudioTab(sess) {
    const cfg = getSettings();
    return `
    ${renderStudioRoomBar('Арт-мастерская', 'Art Studio')}
    <div style="display:flex;flex-direction:column;gap:11px">
        ${renderOptionalArtSettingsBody(sess, cfg)}
    </div>`;
}

export function renderSessionsSheetModal(sess) {
    if (!state.sessionsSheetOpen) return '';
    const cfg = getSettings();
    const dispSessTitle = displaySessionTitle(sess.title);
    const sessNameVal = state.sessionTitleDraft || dispSessTitle || '';

    return `
    <div class="nmf-sheet-backdrop" id="nmf-sessions-sheet-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="display:flex;align-items:center;gap:7px">
                    <span style="color:var(--nmf-accent)">${NMF_ICONS.layers}</span>
                    <strong style="font-family:var(--nmf-font-title);font-size:15.5px">${esc(tx('Сессии и примеры', 'Sessions & Samples'))}</strong>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-sessions-sheet" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Название текущей сессии', 'Current Session Name'))}</label>
                    <div style="display:flex;gap:6px">
                        <input type="text" class="nmf-input" id="nmf-home-sess-title-input" maxlength="36" value="${esc(sessNameVal)}" placeholder="${esc(tx('Например: Тёмное фэнтези / Детектив...', 'e.g. Dark Fantasy / Noir Case...'))}"/>
                        <button type="button" class="nmf-hcard-btn" data-act="save-inline-session-title">${esc(tx('Сохранить', 'Save'))}</button>
                    </div>
                </div>

                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx(`Ваши рабочие сессии (${cfg.sessions.length})`, `Your Sessions (${cfg.sessions.length})`))}</label>
                    <div class="nmf-sess-list-grid" style="max-height:240px">
                        ${cfg.sessions.map((s) => {
                            const sCardsCount = (s.tinder?.liked?.length || 0) + (s.gacha?.collection?.length || 0);
                            const isCur = s.id === sess.id;
                            return `
                            <button type="button" class="nmf-sess-row-card ${isCur ? 'nmf-active' : ''}" data-act="switch-session" data-sid="${esc(s.id)}">
                                <span style="font-size:12.5px;font-weight:${isCur ? '700' : '600'};min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                                    ${esc(displaySessionTitle(s.title))}${s.frozen ? ` [${esc(tx('ПАУЗА', 'PAUSED'))}]` : ''}
                                </span>
                                <span style="font-family:var(--nmf-font-mono);font-size:10px;color:${isCur ? 'var(--nmf-accent)' : 'var(--nmf-text-muted)'};flex-shrink:0">
                                    ${isCur ? esc(tx('Текущая', 'Current')) : esc(tx(`Карт: ${sCardsCount}`, `Cards: ${sCardsCount}`))}
                                </span>
                            </button>`;
                        }).join('')}
                    </div>
                </div>

                <div class="nmf-btn-row">
                    <button type="button" class="nmf-btn-primary" style="flex:1;min-height:36px;font-size:12px" data-act="new-session">
                        ${NMF_ICONS.plus} ${esc(tx('Новая пустая сессия', 'New Blank Session'))}
                    </button>
                    <button type="button" class="nmf-btn-secondary" style="min-height:36px;font-size:12px" data-act="toggle-freeze">
                        ${sess.frozen ? NMF_ICONS.play : NMF_ICONS.pause} ${esc(sess.frozen ? tx('Снять паузу', 'Resume') : tx('Пауза', 'Pause'))}
                    </button>
                    ${cfg.sessions.length > 1 ? `
                    <button type="button" class="nmf-btn-secondary nmf-btn-danger" style="min-height:36px;font-size:12px" data-act="delete-session" title="${esc(tx('Удалить эту сессию', 'Delete Current Session'))}">
                        ${NMF_ICONS.trash}
                    </button>` : ''}
                </div>

                <div class="nmf-field" style="margin-top:6px;padding-top:10px;border-top:1px solid var(--nmf-border)">
                    <label class="nmf-label" style="color:var(--nmf-accent)">
                        <span>${esc(tx('Готовые сессии-примеры (настроены под язык Таверны)', 'Ready-Made Example Sessions (Tuned to Tavern Language)'))}</span>
                    </label>
                    <div class="nmf-home-card-grid">
                        ${PRESET_SESSION_TEMPLATES.map((tpl) => {
                            const loc = isEn() ? tpl.en : tpl.ru;
                            return `
                            <button type="button" class="nmf-home-mode-btn" data-act="create-preset-session" data-tpl="${esc(tpl.id)}">
                                <span style="font-weight:700;font-size:11.5px;color:var(--nmf-accent)">${esc(loc.btnLabel)}</span>
                                <span style="font-size:10.5px;color:var(--nmf-text-muted);line-height:1.35">${esc(loc.btnSub)}</span>
                            </button>`;
                        }).join('')}
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot">
                <button type="button" class="nmf-btn-primary" style="min-width:110px;height:34px" data-act="close-sessions-sheet">${esc(tx('Готово', 'Done'))}</button>
            </div>
        </div>
    </div>`;
}

export function findBestSessionDraftResume(sess) {
    syncSessionActiveSlot(sess);
    const orderedSlots = [
        sess.activeCardSlot || 'manual',
        ...CARD_SLOT_DEFS.map((d) => d.id).filter((id) => id !== sess.activeCardSlot),
    ];
    for (const slotId of orderedSlots) {
        const c = sess.cardSlots?.[slotId];
        if (c && (String(c.name || '').trim() || String(c.description || '').trim() || String(c.first_mes || '').trim())) {
            const defObj = CARD_SLOT_DEFS.find((d) => d.id === slotId) || CARD_SLOT_DEFS[0];
            return { slotId, card: c, slotLabel: localizeOptionLabel('slot', slotId, defObj.label) };
        }
    }
    return null;
}

export function formatCleanLangInputValue(kind, intake = {}) {
    const safe = intake && typeof intake === 'object' ? intake : {};
    if (kind === 'user') {
        const raw = stripAccidentalLanguageBraces(safe.userLanguage || '');
        if (!raw || raw === '{{language}}') return '';
        return raw;
    }
    if (kind === 'card') {
        const raw = stripAccidentalLanguageBraces(safe.cardLanguage || '');
        if (!raw || raw === '{{language}}' || raw === 'same_as_user') return '';
        if (raw === 'Описание EN + Сцена {{language}}' || raw === 'hybrid_en_local') return 'English';
        if (raw === '__custom__' || raw === 'custom') {
            return stripAccidentalLanguageBraces(safe.cardLanguageCustom || '');
        }
        return raw;
    }
    const rawFm = stripAccidentalLanguageBraces(safe.firstMesLanguage || '');
    if (!rawFm || rawFm === '{{language}}') return '';
    if (rawFm === 'same_as_card') return formatCleanLangInputValue('card', safe);
    if (rawFm === 'target_user_lang') return formatCleanLangInputValue('user', safe);
    if (rawFm === '__custom__' || rawFm === 'custom') {
        return stripAccidentalLanguageBraces(safe.firstMesLanguageCustom || '');
    }
    return rawFm;
}

export function buildTranslatedAltHintText(intake = {}) {
    if (!hasIntakeTranslatedAlt(intake)) {
        return tx('Переводной альт создаваться не будет.', 'No translated alt greeting will be added.');
    }
    const targetLbl = resolveTranslatedAltTargetLanguageLabel(intake);
    return tx(
        `ИИ добавит +1 Альт с полным переводом основного сообщения на: ${targetLbl}`,
        `AI will add +1 Alt with a full translation of the Main Message into: ${targetLbl}`,
    );
}

export function isSessionStoryQuestionnaireFilled(it = {}) {
    if (!it || typeof it !== 'object') return false;
    return Boolean(
        it.fandomName?.trim()
        || it.settingEra?.trim()
        || it.appearanceWanted?.trim()
        || it.favFandomHero?.trim()
        || it.userRoleAndDesire?.trim()
        || it.customGenres?.trim()
        || it.tropesWanted?.trim()
        || it.hardBans?.trim()
        || (Array.isArray(it.genres) && it.genres.length > 0)
        || (it.targetGender && it.targetGender !== 'any')
        || it.targetGenderCustom?.trim()
        || it.targetAge?.trim()
        || (it.targetOrientation && it.targetOrientation !== 'any')
        || it.targetOrientationCustom?.trim()
        || (it.userGender && it.userGender !== 'any')
        || it.userGenderCustom?.trim()
        || it.userAge?.trim()
        || (it.userOrientation && it.userOrientation !== 'any')
        || it.userOrientationCustom?.trim()
        || (it.originType && it.originType !== 'oc')
        || (it.rating && it.rating !== 'sfw')
        || Boolean(it.lorebookEnabled && String(it.lorebookName || '').trim()),
    );
}

export function computeSessionIntakeSummaryText(it = {}) {
    const hasStoryFilled = isSessionStoryQuestionnaireFilled(it);
    const targetGenderPreview = (it.targetGender && it.targetGender !== 'any')
        ? (it.targetGender === 'custom'
            ? it.targetGenderCustom?.trim()
            : localizeOptionLabel('targetGender', it.targetGender, TARGET_GENDER_OPTIONS.find((g) => g.id === it.targetGender)?.label || ''))
        : '';
    const lorePreview = (it.lorebookEnabled && String(it.lorebookName || '').trim())
        ? `${tx('Лорбук:', 'Lorebook:')} ${String(it.lorebookName).trim()}`
        : '';
    return hasStoryFilled
        ? [
            lorePreview,
            it.fandomName?.trim(),
            it.settingEra?.trim(),
            targetGenderPreview,
            it.appearanceWanted?.trim(),
            ...(it.genres || []).slice(0, 2).map((g) => localizeGenreTag(g)),
            it.customGenres?.trim(),
            it.tropesWanted?.trim(),
        ].filter(Boolean).slice(0, 3).join(' · ') || tx('Пожелания для Свайпов и сессии заполнены', 'Story context for Swipes configured')
        : tx('Основа для режима Свайпов · заполните перед поиском мэтчей (пустые поля дадут рандом)', 'Core setup for Swipes · fill before matching (blank fields leave room for randomness)');
}

export function syncLiveIntakeIndicatorsInDom(win, sess) {
    if (!win || !sess?.intake || typeof win.querySelector !== 'function') return;
    const filled = isSessionStoryQuestionnaireFilled(sess.intake);
    const sumEl = win.querySelector('#nmf-intake-summary-line');
    if (sumEl) {
        sumEl.textContent = computeSessionIntakeSummaryText(sess.intake);
    }
    const ageWarnEl = win.querySelector('#nmf-intake-age-guard-warn');
    if (ageWarnEl) {
        const v = checkIntakeNsfwAgeViolation(sess.intake);
        ageWarnEl.style.display = v.blocked ? 'flex' : 'none';
    }
    const swipeSubEl = win.querySelector('#nmf-swipe-home-sub');
    if (swipeSubEl) {
        swipeSubEl.textContent = filled
            ? tx('Анкета заполнена · искать кандидатов по вашим пожеланиям', 'Questionnaire ready · browse candidates tailored to your vibe')
            : tx('Нужна Сюжетная анкета · задайте вайб и роль для точного мэтча', 'Needs Story Questionnaire · set your vibe & role for true matches');
    }
    const prefsSumEl = win.querySelector('#nmf-intake-prefs-summary');
    if (prefsSumEl) {
        const it = sess.intake;
        const wMode = isWorldOrRpgMode(it);
        const prefPool = wMode
            ? [it.settingEra, it.tropesWanted, it.userRoleAndDesire, it.hardBans]
            : [it.settingEra, it.appearanceWanted, it.tropesWanted, it.userRoleAndDesire, it.hardBans];
        const cnt = prefPool.filter((v) => Boolean(String(v || '').trim())).length;
        prefsSumEl.textContent = cnt > 0
            ? tx(`Заполнено: ${cnt}/${prefPool.length}`, `Filled: ${cnt}/${prefPool.length}`)
            : tx('Свобода ИИ', 'AI Freedom');
    }
}

function computeIntakeLorebookSummaryBadge(it = {}, loreInfo = {}, isLoadingBook = false) {
    const selectedBook = loreInfo.bookName || String(it.lorebookName || '').trim();
    if (!it.lorebookEnabled) return tx('Выкл.', 'Off');
    if (!selectedBook) return tx('Вкл. · выберите книгу', 'On · pick book');
    if (isLoadingBook && !loreInfo.catalogLoaded) return `${selectedBook} · ${tx('загрузка...', 'loading...')}`;
    if (loreInfo.catalogLoaded) return `${selectedBook} (${loreInfo.selectedEntries.length}/${loreInfo.entries.length})`;
    return selectedBook;
}

export function syncLiveIntakeLorebookDom(win, sess) {
    if (!win || !sess?.intake || typeof win.querySelectorAll !== 'function') return false;
    const it = sess.intake;
    const loreInfo = resolveSelectedIntakeLorebookEntries(it);
    const selectedBook = loreInfo.bookName;
    const isLoadingBook = Boolean(selectedBook && state.intakeLorebookLoadingBook === selectedBook);
    const badgeText = computeIntakeLorebookSummaryBadge(it, loreInfo, isLoadingBook);

    for (const sumEl of win.querySelectorAll('[data-intake-lore-summary="1"], #nmf-intake-lore-summary')) {
        sumEl.textContent = badgeText;
    }
    for (const cntEl of win.querySelectorAll('[data-intake-lore-counter="1"]')) {
        const tokHtml = loreInfo.approxTokens > 0
            ? ` <span style="font-weight:400;color:var(--nmf-text-muted)">(~${loreInfo.approxTokens} ${esc(tx('ток.', 'tok.'))})</span>`
            : '';
        cntEl.innerHTML = `<span style="color:var(--nmf-accent)">${loreInfo.selectedEntries.length}/${loreInfo.entries.length}</span>${tokHtml}`;
    }
    for (const rowEl of win.querySelectorAll('.nmf-lore-entry-row[data-uid]')) {
        const uid = String(rowEl.dataset.uid ?? '').trim();
        const checked = loreInfo.selectedUidsSet.has(uid);
        rowEl.classList.toggle('nmf-on', checked);
        const chkEl = rowEl.querySelector('.nmf-lore-entry-check');
        if (chkEl) {
            chkEl.innerHTML = checked ? NMF_ICONS.check : '';
        }
    }
    for (const swEl of win.querySelectorAll('[data-act="toggle-intake-lorebook-attach"] .nmf-switch')) {
        swEl.classList.toggle('nmf-on', it.lorebookAutoAttach !== false);
    }
    syncLiveIntakeIndicatorsInDom(win, sess);
    return true;
}

export function consolidateLegacyStoryIntakeFields(sess) {
    const it = sess?.intake;
    if (!it || typeof it !== 'object') return;
    let changed = false;

    // 1. Fold legacy separate genres[] and customGenres into unified settingEra text field
    if ((Array.isArray(it.genres) && it.genres.length > 0) || String(it.customGenres || '').trim()) {
        let mergedSetting = String(it.settingEra || '').trim();
        for (const g of (it.genres || [])) {
            const locG = localizeGenreTag(g) || g;
            if (!hasPhraseInCommaField(mergedSetting, locG) && !hasPhraseInCommaField(mergedSetting, g)) {
                mergedSetting = togglePhraseInCommaField(mergedSetting, locG);
            }
        }
        for (const cg of String(it.customGenres || '').split(',').map((s) => s.trim()).filter(Boolean)) {
            if (!hasPhraseInCommaField(mergedSetting, cg)) {
                mergedSetting = togglePhraseInCommaField(mergedSetting, cg);
            }
        }
        it.settingEra = mergedSetting;
        it.genres = [];
        it.customGenres = '';
        changed = true;
    }

    // 2. Fold legacy favFandomHero into unified tropesWanted field
    if (String(it.favFandomHero || '').trim()) {
        for (const refItem of String(it.favFandomHero).split(',').map((s) => s.trim()).filter(Boolean)) {
            if (!hasPhraseInCommaField(it.tropesWanted || '', refItem)) {
                it.tropesWanted = togglePhraseInCommaField(it.tropesWanted || '', refItem);
            }
        }
        it.favFandomHero = '';
        changed = true;
    }

    // 3. Fold legacy separate swipe dislikedNotes / dislikedTags into unified hardBans text field (100% isolated to Swipe / Main Story Intake)
    const td = sess?.tinder;
    if (td && ((Array.isArray(td.dislikedTags) && td.dislikedTags.length > 0) || (Array.isArray(td.dislikedNotes) && td.dislikedNotes.length > 0))) {
        let mergedBans = String(it.hardBans || '').trim();
        for (const b of [...(td.dislikedTags || []), ...(td.dislikedNotes || [])]) {
            if (b) {
                mergedBans = appendPhrasesToCommaField(mergedBans, b, ', ');
            }
        }
        it.hardBans = mergedBans;
        td.dislikedTags = [];
        td.dislikedNotes = [];
        changed = true;
    }

    if (changed) {
        scheduleSaveSettings();
    }
}

export function consolidateLegacyGachaBans(sess) {
    // Strictly isolated to Gacha ONLY: folds any separate gacha.dislikedTags / gacha.dislikedNotes
    // directly into the visible Banner Hard Bans field (sess.gacha.wishPrefs.hardBans) and never touches Swipes!
    const gc = sess?.gacha;
    if (!gc) return;
    const hasTags = Array.isArray(gc.dislikedTags) && gc.dislikedTags.length > 0;
    const hasNotes = Array.isArray(gc.dislikedNotes) && gc.dislikedNotes.length > 0;
    if (!hasTags && !hasNotes) return;

    if (!gc.wishPrefs) gc.wishPrefs = createDefaultGachaWishPrefs();
    let mergedGachaBans = String(gc.wishPrefs.hardBans || '').trim();
    for (const b of [...(gc.dislikedTags || []), ...(gc.dislikedNotes || [])]) {
        if (b) {
            mergedGachaBans = appendPhrasesToCommaField(mergedGachaBans, b, ', ');
        }
    }
    gc.wishPrefs.hardBans = mergedGachaBans;
    gc.dislikedTags = [];
    gc.dislikedNotes = [];
    scheduleSaveSettings();
}

export function getStoryModeTargetContainer(sess, scope = 'intake') {
    if (scope === 'gacha') {
        if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
        if (!sess.gacha.wishPrefs) sess.gacha.wishPrefs = createDefaultGachaWishPrefs();
        return sess.gacha.wishPrefs;
    }
    if (!sess.intake) sess.intake = createDefaultSession(1).intake;
    return sess.intake;
}

export function renderStoryDynamicFieldHtml(sess, cfg, { scope = 'intake' } = {}) {
    const holder = getStoryModeTargetContainer(sess, scope);
    const customModes = Array.isArray(cfg?.customStoryModes) ? cfg.customStoryModes : [];
    const validCustomIds = new Set(customModes.map((m) => m.id));
    const rawIds = normalizeStoryModeIds(holder.storyModes, customModes)
        .filter((id) => !id.startsWith('csm_') || validCustomIds.has(id));
    const activeIds = rawIds.length > 0 ? rawIds : ['natural_story'];
    const isCombo = Boolean(holder.storyModeCombo) || activeIds.length > 1;
    const primaryId = activeIds[0] || 'natural_story';
    const activeSet = new Set(isCombo ? activeIds : [primaryId]);
    const storyModeOverrides = cfg?.builtinPromptOverrides?.storyModes || {};

    const allOptions = [
        ...STORY_DYNAMIC_OPTIONS.map((m) => ({
            id: m.id,
            displayLabel: isEn() ? m.labelEn : m.label,
            shortLabel: (isEn() ? m.labelEn : m.label).replace(/\s*\((?:по умолчанию|Default)\)/i, ''),
            isCustom: false,
            hasOverride: Boolean(storyModeOverrides[m.id]),
        })),
        ...customModes.map((c) => ({
            id: c.id,
            displayLabel: `${tx('Своё', 'Custom')}: ${c.name}`,
            shortLabel: c.name,
            isCustom: true,
            hasOverride: false,
        })),
    ];

    const selectedSingleOpt = !isCombo ? (allOptions.find((o) => o.id === primaryId) || allOptions[0]) : null;
    const draft = state.customStoryModeDraft || { openScope: '', editId: '', isBuiltin: false, name: '', prompt: '' };
    const isEditorOpen = draft.openScope === scope;
    const activeLabels = allOptions.filter((o) => activeSet.has(o.id)).map((o) => o.shortLabel);
    const editingBuiltinHasOverride = Boolean(draft.isBuiltin && draft.editId && storyModeOverrides[draft.editId]);

    return `
        <div class="nmf-field">
            <div class="nmf-story-mode-head">
                <label class="nmf-label" style="margin-bottom:0!important">${esc(tx('Направленность истории', 'Story Dynamic'))}</label>
                <div class="nmf-story-mode-actions">
                    <button type="button" class="nmf-story-mode-mini-btn ${isCombo ? 'nmf-on' : ''}" data-act="toggle-story-mode-combo" data-scope="${esc(scope)}" ${sess.frozen ? 'disabled' : ''}>
                        ${isCombo ? NMF_ICONS.check : NMF_ICONS.plus}
                        <span>${esc(tx('Комбинация', 'Combination'))}</span>
                    </button>
                    <button type="button" class="nmf-story-mode-mini-btn ${isEditorOpen && !draft.editId ? 'nmf-on' : ''}" data-act="open-custom-story-mode" data-scope="${esc(scope)}" ${sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.plus}
                        <span>${esc(tx('Своё', 'Custom'))}</span>
                    </button>
                </div>
            </div>

            ${!isCombo ? `
            <div class="nmf-story-mode-single-row">
                <select class="nmf-select" data-story-mode-single="${esc(scope)}" ${sess.frozen ? 'disabled' : ''}>
                    ${allOptions.map((opt) => `<option value="${esc(opt.id)}" ${primaryId === opt.id ? 'selected' : ''}>${esc(opt.displayLabel)}</option>`).join('')}
                </select>
                ${selectedSingleOpt ? `
                <button type="button" class="nmf-story-mode-icon-btn" title="${esc(tx('Посмотреть и отредактировать промпт режима', 'View & edit mode prompt'))}" data-act="${selectedSingleOpt.isCustom ? 'edit-custom-story-mode' : 'edit-builtin-story-mode'}" data-scope="${esc(scope)}" data-mode-id="${esc(selectedSingleOpt.id)}" ${sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.editSmall}
                </button>` : ''}
                ${selectedSingleOpt?.isCustom ? `
                <button type="button" class="nmf-story-mode-icon-btn" title="${esc(tx('Удалить свой режим', 'Delete custom mode'))}" data-act="delete-custom-story-mode" data-scope="${esc(scope)}" data-mode-id="${esc(selectedSingleOpt.id)}" ${sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.trash}
                </button>` : ''}
            </div>` : `
            <div class="nmf-story-mode-combo-wrap">
                <div class="nmf-story-mode-combo-grid">
                    ${allOptions.map((opt) => {
                        const on = activeSet.has(opt.id);
                        return `
                        <div class="nmf-story-mode-chip-group ${on ? 'nmf-on' : ''}">
                            <button type="button" class="nmf-story-mode-chip-btn" data-act="toggle-story-mode-chip" data-scope="${esc(scope)}" data-mode-id="${esc(opt.id)}" ${sess.frozen ? 'disabled' : ''}>
                                ${on ? NMF_ICONS.check : NMF_ICONS.plus}
                                <span>${esc(opt.shortLabel)}</span>
                            </button>
                            <button type="button" class="nmf-story-mode-chip-tool" title="${esc(tx('Редактировать промпт', 'Edit prompt'))}" data-act="${opt.isCustom ? 'edit-custom-story-mode' : 'edit-builtin-story-mode'}" data-scope="${esc(scope)}" data-mode-id="${esc(opt.id)}" ${sess.frozen ? 'disabled' : ''}>
                                ${NMF_ICONS.editSmall}
                            </button>
                            ${opt.isCustom ? `
                            <button type="button" class="nmf-story-mode-chip-tool" title="${esc(tx('Удалить', 'Delete'))}" data-act="delete-custom-story-mode" data-scope="${esc(scope)}" data-mode-id="${esc(opt.id)}" ${sess.frozen ? 'disabled' : ''}>
                                ${NMF_ICONS.trash}
                            </button>` : ''}
                        </div>`;
                    }).join('')}
                </div>
                <div class="nmf-story-mode-summary">
                    ${esc(tx('Выбрано:', 'Active:'))} ${esc(activeLabels.join(' + '))}
                </div>
            </div>`}

            ${isEditorOpen ? `
            <div class="nmf-story-mode-custom-editor">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                    <span style="font-size:11.5px;font-weight:600;color:var(--nmf-text)">
                        ${esc(draft.isBuiltin
                            ? `${tx('Промпт режима:', 'Mode Prompt:')} ${draft.name}`
                            : (draft.editId ? tx('Редактирование своего режима', 'Edit Custom Mode') : tx('Новый свой режим направленности', 'New Custom Story Mode')))}
                    </span>
                    <button type="button" class="nmf-story-mode-icon-btn" style="width:24px;height:24px" data-act="cancel-custom-story-mode" title="${esc(tx('Закрыть', 'Close'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
                ${!draft.isBuiltin ? `
                <input type="text" class="nmf-input" data-csm-draft="name" value="${esc(draft.name || '')}" placeholder="${esc(tx('Название режима или типа динамики...', 'Custom mode title...'))}"/>` : ''}
                <textarea class="nmf-textarea" style="min-height:68px" data-csm-draft="prompt" placeholder="${esc(tx('Промпт режима: опишите стартовое отношение персонажа к игроку и правила развития линии...', 'Mode prompt: describe the starting attitude toward the player and how the dynamic unfolds...'))}">${esc(draft.prompt || '')}</textarea>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                    <div>
                        ${editingBuiltinHasOverride ? `
                        <button type="button" class="nmf-chip" data-act="reset-builtin-story-mode" data-scope="${esc(scope)}" data-mode-id="${esc(draft.editId)}">
                            ${NMF_ICONS.undo} <span>${esc(tx('Сбросить к стандарту', 'Reset Default'))}</span>
                        </button>` : ''}
                    </div>
                    <div style="display:inline-flex;align-items:center;gap:6px">
                        <button type="button" class="nmf-btn-secondary" style="padding:5px 10px;font-size:11.5px" data-act="cancel-custom-story-mode">${esc(tx('Отмена', 'Cancel'))}</button>
                        <button type="button" class="nmf-btn-primary" style="padding:5px 12px;font-size:11.5px" data-act="save-custom-story-mode" data-scope="${esc(scope)}">${esc(tx('Сохранить промпт', 'Save Prompt'))}</button>
                    </div>
                </div>
            </div>` : ''}
        </div>`;
}

export function renderUnifiedStoryIntakeFieldsHtml(sess, cfg) {
    consolidateLegacyStoryIntakeFields(sess);
    const it = sess.intake;
    const worldMode = isWorldOrRpgMode(it);
    const artifactMode = it.originType === 'artifact_object';
    const ratingObj = RATING_OPTIONS.find((r) => r.id === it.rating) || RATING_OPTIONS[0];
    const showFandomLine = ['canon', 'fandom_au', 'fandom_oc'].includes(it.originType) || Boolean(String(it.fandomName || '').trim());
    const ageViolation = checkIntakeNsfwAgeViolation(it);

    const originShortLabel = {
        oc: tx('OC', 'OC'),
        canon: tx('Канон', 'Canon'),
        fandom_au: tx('Фандом AU', 'Fandom AU'),
        fandom_oc: tx('OC в фандоме', 'Fandom OC'),
        duo_group: tx('2–3 героя', 'Duo/Group'),
        world_sandbox: tx('Мир', 'World'),
        rpg_gm: tx('РПГ-Мастер', 'RPG GM'),
        artifact_object: tx('Артефакт', 'Artifact'),
    }[it.originType || 'oc'] || 'OC';
    const tGenderObj = TARGET_GENDER_OPTIONS.find((g) => g.id === (it.targetGender || 'any')) || TARGET_GENDER_OPTIONS[0];
    const tGenderShort = it.targetGender === 'custom'
        ? (it.targetGenderCustom || tx('Свой пол', 'Custom'))
        : localizeOptionLabel('targetGender', tGenderObj.id, tGenderObj.label).split('/')[0].trim();
    const ratingShort = (it.rating || 'sfw').toUpperCase();
    const coreSummaryText = `${originShortLabel} · ${tGenderShort}${it.targetAge ? `, ${it.targetAge}` : ''} · ${ratingShort}`;
    const coreOpen = Boolean(state.intakeCoreSpoilerOpen || showFandomLine);
    const prefFieldsPool = worldMode
        ? [it.settingEra, it.tropesWanted, it.userRoleAndDesire, it.hardBans]
        : [it.settingEra, it.appearanceWanted, it.tropesWanted, it.userRoleAndDesire, it.hardBans];
    const filledPrefsCount = prefFieldsPool
        .filter((v) => Boolean(String(v || '').trim())).length;
    const prefsSummaryText = filledPrefsCount > 0
        ? tx(`Заполнено: ${filledPrefsCount}/${prefFieldsPool.length}`, `Filled: ${filledPrefsCount}/${prefFieldsPool.length}`)
        : tx('Свобода ИИ', 'AI Freedom');
    const prefsOpen = Boolean(state.intakePrefsSpoilerOpen || state.intakeSheetOpen || ageViolation.blocked);
    const nTraits = worldMode ? '3' : '4';
    const nPlot = worldMode ? '4' : '5';
    const nBans = worldMode ? '5' : '6';

    const genreQuickChipsHtml = `
    <div class="nmf-chip-wrap" id="nmf-genre-inline-chips" style="margin-top:4px;padding-bottom:6px;border-bottom:1px dashed var(--nmf-border)">
        ${GENRE_PRESETS.map((g) => {
            const dispG = localizeGenreTag(g);
            const active = hasPhraseInCommaField(it.settingEra || '', dispG) || hasPhraseInCommaField(it.settingEra || '', g);
            return `<button type="button" class="nmf-chip ${active ? 'nmf-on' : ''}" data-act="toggle-genre" data-genre="${esc(dispG)}" ${sess.frozen ? 'disabled' : ''}>${active ? '✓ ' : '+ '}${esc(dispG)}</button>`;
        }).join('')}
    </div>`;

    return `
    <div class="nmf-sub-group">
        <details class="nmf-spoiler" data-intake-core-spoiler="1" ${coreOpen ? 'open' : ''}>
            <summary>
                <span>${esc(tx('Режим создания, рейтинг и направленность', 'Creation Mode, Rating & Dynamic'))} · <strong style="color:var(--nmf-accent);font-weight:600">${esc(coreSummaryText)}</strong></span>
                ${NMF_ICONS.chevronDown}
            </summary>
            <div class="nmf-spoiler-body">
                <div class="nmf-field">
                    <label class="nmf-label"><span>${esc(tx('Кого или что создаём', 'What Are We Creating'))}</span></label>
                    <select class="nmf-select" data-intake="originType" ${sess.frozen ? 'disabled' : ''}>
                        <option value="oc" ${it.originType === 'oc' ? 'selected' : ''}>${esc(tx('Персонаж — Оригинальный герой (OC)', 'Character — Original (OC)'))}</option>
                        <option value="canon" ${it.originType === 'canon' ? 'selected' : ''}>${esc(tx('Персонаж — Канонный герой из фандома', 'Character — Canon from Fandom'))}</option>
                        <option value="fandom_au" ${it.originType === 'fandom_au' ? 'selected' : ''}>${esc(tx('Персонаж — Герой фандома в другой вселенной (AU)', 'Character — Fandom AU'))}</option>
                        <option value="fandom_oc" ${it.originType === 'fandom_oc' ? 'selected' : ''}>${esc(tx('Персонаж — Новый герой внутри фандома', 'Character — OC in Fandom'))}</option>
                        <option value="duo_group" ${it.originType === 'duo_group' ? 'selected' : ''}>${esc(tx('Дуэт или группа (2–3 персонажа)', 'Duo / Group (2–3 characters)'))}</option>
                        <option value="world_sandbox" ${it.originType === 'world_sandbox' ? 'selected' : ''}>${esc(tx('Мир / Сеттинг-песочница', 'World / Sandbox Setting'))}</option>
                        <option value="rpg_gm" ${it.originType === 'rpg_gm' ? 'selected' : ''}>${esc(tx('РПГ-Мастер / Ведущий приключения', 'RPG Game Master'))}</option>
                        <option value="artifact_object" ${it.originType === 'artifact_object' ? 'selected' : ''}>${esc(tx('Особый предмет или артефакт', 'Special Artifact / Object'))}</option>
                    </select>
                    ${it.originType === 'oc' ? `<span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.36">${esc(tx('В режиме OC любые вписанные ниже миры или имена персонажей служат только ориентиром атмосферы или частичным штрихом характера — ИИ создаёт полностью свой мир и героя.', 'In OC mode, any franchises or character names written below act strictly as stylistic mood or partial personality references — AI builds a 100% original world and character.'))}</span>` : ''}
                </div>

                ${showFandomLine ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Название фандома или вселенной', 'Fandom or Universe Name'))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-intake="fandomName"',
                        value: it.fandomName,
                        placeholder: tx('Укажите произведение, вселенную или канон...', 'Enter fandom, franchise, or universe...'),
                        minHeight: 46,
                        disabled: sess.frozen,
                        fsKind: 'intake',
                        fsField: 'fandomName',
                        fsTitle: tx('Название фандома или вселенной', 'Fandom or Universe Name'),
                    })}
                </div>` : ''}

                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Возрастной рейтинг', 'Content Rating'))}</label>
                    <select class="nmf-select" data-intake="rating" ${sess.frozen ? 'disabled' : ''}>
                        ${RATING_OPTIONS.map((r) => `<option value="${r.id}" ${it.rating === r.id ? 'selected' : ''}>${esc(localizeOptionLabel('rating', r.id, r.label))}</option>`).join('')}
                    </select>
                </div>

                ${ratingObj.warn ? `
                <div class="nmf-warn-box" style="font-size:11.5px">
                    ${NMF_ICONS.warn}
                    <span>${esc(ratingObj.warn)}</span>
                </div>` : ''}

                ${renderStoryDynamicFieldHtml(sess, cfg, { scope: 'intake' })}
            </div>
        </details>

        <details class="nmf-spoiler" data-intake-prefs-spoiler="1" ${prefsOpen ? 'open' : ''}>
            <summary>
                <span>${esc(tx('Пожелания: сеттинг, пол, внешность, характер и сюжет', 'Preferences: Setting, Gender, Looks, Character & Plot'))} · <strong id="nmf-intake-prefs-summary" style="color:var(--nmf-accent);font-weight:600">${esc(prefsSummaryText)}</strong></span>
                ${NMF_ICONS.chevronDown}
            </summary>
            <div class="nmf-spoiler-body">
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('1. Сеттинг, эпоха, жанры или ориентир мира', '1. Setting, Era, Genres or World Reference'))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-intake="settingEra"',
                        value: it.settingEra,
                        placeholder: tx('Опишите мир и атмосферу, добавьте жанры или укажите произведение как ориентир стилизации...', 'Describe setting & mood freely, pick genres, or mention a title for stylistic vibe...'),
                        minHeight: 54,
                        disabled: sess.frozen,
                    })}
                    ${genreQuickChipsHtml}
                    ${renderTagAssistBoxHtml({
                        targetKey: 'intake_settingEra',
                        category: 'setting',
                        currentValue: it.settingEra,
                        separator: ', ',
                        sess,
                        cfg,
                        collapsible: false,
                    })}
                </div>

                <div style="height:1px;background:var(--nmf-border)"></div>

                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('2. Пол, возраст и ориентация', '2. Gender, Age & Orientation'))}</label>
                    <div style="display:flex;flex-direction:column;gap:8px;padding:8px 10px;border:1px solid var(--nmf-border);border-radius:var(--nmf-radius);background:var(--nmf-surface-2)">
                        <div style="display:grid;grid-template-columns:minmax(0,1.2fr) 82px minmax(0,1fr);gap:6px;align-items:end">
                            <div class="nmf-field" style="margin:0">
                                <label class="nmf-label">${esc(worldMode ? tx('Пол НПС', 'NPC Gender') : (artifactMode ? tx('Голос / облик', 'Artifact Voice') : tx('Пол персонажа', 'Char Gender')))}</label>
                                <select class="nmf-select" data-intake="targetGender" ${sess.frozen ? 'disabled' : ''}>
                                    ${TARGET_GENDER_OPTIONS.map((g) => `<option value="${g.id}" ${(it.targetGender || 'any') === g.id ? 'selected' : ''}>${esc(localizeOptionLabel('targetGender', g.id, g.label))}</option>`).join('')}
                                </select>
                            </div>
                            <div class="nmf-field" style="margin:0">
                                <label class="nmf-label">${esc(tx('Возраст', 'Age'))}</label>
                                <input type="text" inputmode="numeric" class="nmf-input" data-intake="targetAge" value="${esc(it.targetAge || '')}" placeholder="${esc(tx('Любой', 'Any'))}" ${sess.frozen ? 'disabled' : ''}/>
                            </div>
                            <div class="nmf-field" style="margin:0">
                                <label class="nmf-label">${esc(tx('Ориентация', 'Orientation'))}</label>
                                <select class="nmf-select" data-intake="targetOrientation" ${sess.frozen ? 'disabled' : ''}>
                                    ${ORIENTATION_OPTIONS.map((o) => `<option value="${o.id}" ${(it.targetOrientation || 'any') === o.id ? 'selected' : ''}>${esc(getOrientationOptionLabel(o.id, it.targetGender || 'any', isEn()))}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                        ${(it.targetGender === 'custom' || it.targetOrientation === 'custom') ? `
                        <div class="nmf-grid-2-compact">
                            ${it.targetGender === 'custom' ? `<input type="text" class="nmf-input" data-intake="targetGenderCustom" value="${esc(it.targetGenderCustom || '')}" placeholder="${esc(tx('Свой пол персонажа...', 'Custom character gender...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                            ${it.targetOrientation === 'custom' ? `<input type="text" class="nmf-input" data-intake="targetOrientationCustom" value="${esc(it.targetOrientationCustom || '')}" placeholder="${esc(tx('Своя ориентация персонажа...', 'Custom character orientation...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                        </div>` : ''}

                        <div style="height:1px;background:var(--nmf-border);opacity:0.65"></div>

                        <div style="display:grid;grid-template-columns:minmax(0,1.2fr) 82px minmax(0,1fr);gap:6px;align-items:end">
                            <div class="nmf-field" style="margin:0">
                                <label class="nmf-label">${esc(tx('Ваш пол (Игрок)', 'Your Gender'))}</label>
                                <select class="nmf-select" data-intake="userGender" ${sess.frozen ? 'disabled' : ''}>
                                    ${USER_GENDER_OPTIONS.map((g) => `<option value="${g.id}" ${(it.userGender || 'any') === g.id ? 'selected' : ''}>${esc(localizeOptionLabel('userGender', g.id, g.label))}</option>`).join('')}
                                </select>
                            </div>
                            <div class="nmf-field" style="margin:0">
                                <label class="nmf-label">${esc(tx('Возраст', 'Age'))}</label>
                                <input type="text" inputmode="numeric" class="nmf-input" data-intake="userAge" value="${esc(it.userAge || '')}" placeholder="${esc(tx('Любой', 'Any'))}" ${sess.frozen ? 'disabled' : ''}/>
                            </div>
                            <div class="nmf-field" style="margin:0">
                                <label class="nmf-label">${esc(tx('Ориентация', 'Orientation'))}</label>
                                <select class="nmf-select" data-intake="userOrientation" ${sess.frozen ? 'disabled' : ''}>
                                    ${ORIENTATION_OPTIONS.map((o) => `<option value="${o.id}" ${(it.userOrientation || 'any') === o.id ? 'selected' : ''}>${esc(getOrientationOptionLabel(o.id, it.userGender || 'any', isEn()))}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                        ${(it.userGender === 'custom' || it.userOrientation === 'custom') ? `
                        <div class="nmf-grid-2-compact">
                            ${it.userGender === 'custom' ? `<input type="text" class="nmf-input" data-intake="userGenderCustom" value="${esc(it.userGenderCustom || '')}" placeholder="${esc(tx('Свой пол игрока...', 'Custom player gender...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                            ${it.userOrientation === 'custom' ? `<input type="text" class="nmf-input" data-intake="userOrientationCustom" value="${esc(it.userOrientationCustom || '')}" placeholder="${esc(tx('Своя ориентация игрока...', 'Custom player orientation...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                        </div>` : ''}
                    </div>
                    <div class="nmf-warn-box" id="nmf-intake-age-guard-warn" style="display:${ageViolation.blocked ? 'flex' : 'none'};border-color:#ff5c77;color:#ff9aa8;font-size:11.5px;margin-top:6px">
                        ${NMF_ICONS.warn}
                        <span>${esc(tx('Замок 18+: при рейтинге NSFW 18+ возраст игрока и персонажа не может быть меньше 18 лет (запуск заблокирован до исправления).', '18+ Lock: with NSFW 18+ rating, player and character age cannot be under 18 (launch blocked until fixed).'))}</span>
                    </div>
                </div>

                ${!worldMode ? `
                <div style="height:1px;background:var(--nmf-border)"></div>

                <div class="nmf-field">
                    <label class="nmf-label">${esc(artifactMode
                        ? tx('3. Внешний вид предмета или артефакта', '3. Artifact Visual Appearance')
                        : tx('3. Внешность и телосложение (без привязки к образу жизни)', '3. Physical Appearance & Build (Independent of Lifestyle)'))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-intake="appearanceWanted"',
                        value: it.appearanceWanted || '',
                        placeholder: artifactMode
                            ? tx('Опишите форму, материалы и визуальные детали артефакта (по желанию)...', 'Describe form, materials & visual look of the artifact (optional)...')
                            : tx('Опишите телосложение, рост, черты лица или облик своими словами — не навязывает профессию или хобби...', 'Describe build, height, facial features or look freely — never dictates job or hobbies...'),
                        minHeight: 50,
                        disabled: sess.frozen,
                    })}
                    ${renderTagAssistBoxHtml({
                        targetKey: 'intake_appearanceWanted',
                        category: 'appearance',
                        currentValue: it.appearanceWanted || '',
                        separator: ', ',
                        sess,
                        cfg,
                        collapsible: true,
                        spoilerLabelRu: 'Подборка деталей внешности и телосложения',
                        spoilerLabelEn: 'Appearance & Build Ideas',
                    })}
                </div>` : ''}

                <div style="height:1px;background:var(--nmf-border)"></div>

                <div class="nmf-field">
                    <label class="nmf-label">${esc(worldMode
                        ? tx(`${nTraits}. Детали мира, механики и атмосфера`, `${nTraits}. World Details, Mechanics & Vibe`)
                        : (artifactMode
                            ? tx(`${nTraits}. Свойства, характер и тайны артефакта`, `${nTraits}. Artifact Properties, Lore & Secrets`)
                            : tx(`${nTraits}. Характер, типаж или ориентир личности`, `${nTraits}. Personality, Archetype or Character Reference`)))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-intake="tropesWanted"',
                        value: it.tropesWanted,
                        placeholder: worldMode
                            ? tx('Пишите свободным текстом или короткими тегами...', 'Write free text or short tags...')
                            : tx('Опишите характер, мировоззрение, типаж или укажите персонажа как частичный ориентир характера...', 'Describe personality, worldview, archetype, or name a character as a partial trait reference...'),
                        minHeight: 54,
                        disabled: sess.frozen,
                    })}
                    ${renderTagAssistBoxHtml({
                        targetKey: 'intake_tropesWanted',
                        category: 'vibe',
                        currentValue: it.tropesWanted,
                        separator: ', ',
                        sess,
                        cfg,
                        collapsible: false,
                    })}
                </div>

                <div style="height:1px;background:var(--nmf-border)"></div>

                <div class="nmf-field">
                    <label class="nmf-label">${esc(worldMode
                        ? tx(`${nPlot}. Сюжет и роль игрока в этом мире`, `${nPlot}. Premise & Player Role`)
                        : (artifactMode
                            ? tx(`${nPlot}. Как артефакт попадает к вам и завязка`, `${nPlot}. How You Find the Artifact & Premise`)
                            : tx(`${nPlot}. Сюжет и ваша роль (что хотите в истории)`, `${nPlot}. Story Premise & Your Role`)))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-intake="userRoleAndDesire"',
                        value: it.userRoleAndDesire,
                        placeholder: tx('Свободно опишите завязку, кем выступаете вы и чего ждёте от истории (по желанию)...', 'Freely describe your role and desired story premise (optional)...'),
                        minHeight: 60,
                        disabled: sess.frozen,
                    })}
                </div>

                <div style="height:1px;background:var(--nmf-border)"></div>

                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx(`${nBans}. Стоп-лист (чего точно НЕ хотите)`, `${nBans}. Hard Bans (What You Do NOT Want)`))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-intake="hardBans"',
                        value: it.hardBans,
                        placeholder: tx('Напишите своими словами или тегами всё, чего не должно быть в анкетах и карточке...', 'Write in free text or tags anything to strictly exclude...'),
                        minHeight: 52,
                        disabled: sess.frozen,
                    })}
                    ${renderTagAssistBoxHtml({
                        targetKey: 'intake_hardBans',
                        category: 'ban',
                        currentValue: it.hardBans,
                        separator: ', ',
                        sess,
                        cfg,
                        collapsible: false,
                    })}
                </div>
            </div>
        </details>

        ${renderIntakeLorebookSpoilerHtml(sess)}
    </div>`;
}

function renderIntakeLorebookSpoilerHtml(sess) {
    const it = sess?.intake || {};
    const loreOpen = Boolean(state.intakeLorebookSpoilerOpen);
    const loreInfo = resolveSelectedIntakeLorebookEntries(it);
    const selectedBook = loreInfo.bookName;
    const isLoadingBook = Boolean(selectedBook && state.intakeLorebookLoadingBook === selectedBook);
    const worldPool = Array.isArray(state.worldNames) ? [...state.worldNames] : [];
    if (selectedBook && !worldPool.includes(selectedBook)) {
        worldPool.unshift(selectedBook);
    }

    const loreSummaryBadge = computeIntakeLorebookSummaryBadge(it, loreInfo, isLoadingBook);
    const searchQ = String(state.intakeLorebookSearchQuery || '').trim().toLowerCase();

    return `
        <details class="nmf-spoiler" data-intake-lorebook-spoiler="1" data-spoiler-key="intake-lorebook" data-rendered-open="${loreOpen ? '1' : '0'}" ${loreOpen ? 'open' : ''}>
            <summary>
                <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1">
                    <span style="color:var(--nmf-accent);display:inline-flex;flex-shrink:0">${NMF_ICONS.book}</span>
                    <span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(tx('Лорбук мира (канон вселенной)', 'World Lorebook (Universe Canon)'))} · <strong id="nmf-intake-lore-summary" data-intake-lore-summary="1" style="color:var(--nmf-accent);font-weight:600">${esc(loreSummaryBadge)}</strong></span>
                </span>
                ${NMF_ICONS.chevronDown}
            </summary>
            <div class="nmf-spoiler-body">
                <div class="nmf-toggle-line" data-act="toggle-intake-lorebook-enabled">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(tx('Читать Лорбук мира в Сюжетной анкете', 'Read World Lorebook in Story Questionnaire'))}</strong>
                        <small>${esc(tx('Передаёт отмеченные записи как канон вселенной строго в режимах с Сюжетной анкетой. Выключите, чтобы не отправлять лор.', 'Sends checked entries as universe canon strictly in Story Questionnaire modes. Turn off to send zero lore.'))}</small>
                    </div>
                    <div class="nmf-switch ${it.lorebookEnabled ? 'nmf-on' : ''}"></div>
                </div>

                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(tx('Выберите Лорбук из SillyTavern', 'Select Tavern Lorebook'))}</span>
                        <button type="button" class="nmf-chip" data-act="refresh-intake-lorebooks" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Обн.', 'Sync'))}</button>
                    </div>
                    <select class="nmf-select" data-intake-lorebook-select="1" ${sess.frozen ? 'disabled' : ''}>
                        <option value="">${esc(tx('— Без Лорбука —', '— No Lorebook —'))}</option>
                        ${worldPool.map((wName) => `<option value="${esc(wName)}" ${selectedBook === wName ? 'selected' : ''}>${esc(wName)}</option>`).join('')}
                    </select>
                </div>

                ${selectedBook ? `
                <div class="nmf-toggle-line" style="padding:7px 9px" data-act="toggle-intake-lorebook-attach">
                    <div class="nmf-toggle-copy">
                        <strong style="font-size:11.5px">${esc(tx('Автоматически прикреплять этот Лорбук к собранной V2-карточке', 'Auto-attach this Lorebook to built V2 cards'))}</strong>
                    </div>
                    <div class="nmf-switch ${it.lorebookAutoAttach !== false ? 'nmf-on' : ''}"></div>
                </div>

                <div class="nmf-intake-lore-panel ${!it.lorebookEnabled ? 'nmf-lore-muted' : ''}">
                    ${!it.lorebookEnabled ? `
                    <div style="font-size:11px;color:var(--nmf-text-muted);line-height:1.38">
                        ${esc(tx('Переключатель выше выключен: отмеченные галочки сохранены, но записи сейчас не отправляются в ИИ.', 'Master toggle above is off: your entry checkmarks are preserved, but zero lore is sent right now.'))}
                    </div>` : ''}

                    ${(isLoadingBook && !loreInfo.catalogLoaded) ? `
                    <div style="font-size:11.5px;color:var(--nmf-text-muted);padding:6px 2px">
                        ${esc(tx('Читаем карточки Лорбука из SillyTavern...', 'Reading Lorebook entries from SillyTavern...'))}
                    </div>` : (!loreInfo.catalogLoaded ? `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                        <span style="font-size:11.5px;color:var(--nmf-text-muted)">${esc(tx('Список записей ещё не подгружен.', 'Entry list not loaded yet.'))}</span>
                        <button type="button" class="nmf-chip" data-act="refresh-intake-lorebooks" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Загрузить записи', 'Load Entries'))}</button>
                    </div>` : (loreInfo.entries.length === 0 ? `
                    <div style="font-size:11.5px;color:var(--nmf-text-muted);padding:4px 2px">
                        ${esc(tx('В этом Лорбуке нет заполненных текстовых записей.', 'This Lorebook has no non-empty text entries.'))}
                    </div>` : `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                        <span style="font-size:11.5px;font-weight:600;color:var(--nmf-text)">
                            ${esc(tx('Фильтр записей (0 ток.)', 'Entry Filter (0 tok.)'))}: <span data-intake-lore-counter="1"><span style="color:var(--nmf-accent)">${loreInfo.selectedEntries.length}/${loreInfo.entries.length}</span>${loreInfo.approxTokens > 0 ? ` <span style="font-weight:400;color:var(--nmf-text-muted)">(~${loreInfo.approxTokens} ${esc(tx('ток.', 'tok.'))})</span>` : ''}</span>
                        </span>
                        <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">
                            <button type="button" class="nmf-chip" data-act="intake-lorebook-select-mode" data-lmode="active" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Все активные', 'All Active'))}</button>
                            <button type="button" class="nmf-chip" data-act="intake-lorebook-select-mode" data-lmode="constant" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Постоянные', 'Constant Only'))}</button>
                            <button type="button" class="nmf-chip" data-act="intake-lorebook-select-mode" data-lmode="none" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Снять все', 'Clear All'))}</button>
                        </div>
                    </div>

                    ${loreInfo.entries.length > 6 ? `
                    <input type="text" class="nmf-input" style="padding:6px 9px;font-size:11.5px" data-intake-lore-search="1" value="${esc(state.intakeLorebookSearchQuery || '')}" placeholder="${esc(tx('Быстрый поиск по названиям и ключам записей...', 'Quick filter by entry title or keywords...'))}"/>` : ''}

                    <div class="nmf-intake-lore-list">
                        ${loreInfo.entries.map((entry) => {
                            const checked = loreInfo.selectedUidsSet.has(String(entry.uid));
                            const badgeText = entry.disable
                                ? tx('Выкл. в книге', 'Disabled')
                                : (entry.constant ? tx('Постоянная', 'Constant') : tx('По ключам', 'Keyword'));
                            const approxEntryTok = Math.max(1, Math.ceil((entry.charCount || 1) / 3.8));
                            const hay = `${entry.title} ${entry.keysPreview}`.toLowerCase();
                            const hiddenBySearch = searchQ && !hay.includes(searchQ);
                            const subParts = [
                                `~${approxEntryTok} ${tx('ток.', 'tok.')}`,
                                entry.keysPreview ? `${tx('ключи:', 'keys:')} ${entry.keysPreview}` : '',
                            ].filter(Boolean).join(' · ');
                            return `
                            <button type="button" class="nmf-lore-entry-row ${checked ? 'nmf-on' : ''}" data-act="toggle-intake-lorebook-entry" data-uid="${esc(entry.uid)}" data-lore-hay="${esc(hay)}" style="${hiddenBySearch ? 'display:none' : ''}" ${sess.frozen ? 'disabled' : ''}>
                                <span class="nmf-lore-entry-check">${checked ? NMF_ICONS.check : ''}</span>
                                <span class="nmf-lore-entry-copy">
                                    <span class="nmf-lore-entry-title-line">
                                        <span class="nmf-lore-entry-title">${esc(entry.title)}</span>
                                        <span class="nmf-lore-entry-badge ${entry.constant && !entry.disable ? 'nmf-const' : ''}">${esc(badgeText)}</span>
                                    </span>
                                    <span class="nmf-lore-entry-sub">${esc(subParts)}</span>
                                </span>
                            </button>`;
                        }).join('')}
                    </div>`))}
                </div>` : ''}
            </div>
        </details>`;
}

export function renderHomeTab(sess) {
    const cfg = getSettings();
    const it = sess.intake || {};
    const curFmtId = it.cardFormat || 'dossier_19';
    const curFmt = resolveCardFormat(curFmtId, cfg.customCardFormats, it);
    const fmtGuideRu = CARD_FORMAT_HUMAN_GUIDES[curFmt.id] || { shortBtn: curFmt.shortBtn || curFmt.name, explain: curFmt.desc || '' };
    const fmtShort = curFmt.isCustom ? (curFmt.shortBtn || curFmt.name) : localizeOptionLabel('cardFormatShort', curFmt.id, fmtGuideRu.shortBtn || curFmt.name);
    const curModeKey = cfg.transportMode === 'json_schema' ? 'json_schema' : 'prefill_user_msg';
    const trGuideRu = TRANSPORT_MODE_GUIDES[curModeKey] || TRANSPORT_MODE_GUIDES.prefill_user_msg;
    const trShort = localizeOptionLabel('transport', `${curModeKey}_short`, trGuideRu.shortLabel);

    const hasStoryFilled = isSessionStoryQuestionnaireFilled(it);

    const personaName = getTavernContext()?.name1 || '';
    const dispSessTitle = displaySessionTitle(sess.title);

    const intakeOpen = Boolean(state.homeOpenCards?.intake);
    const setupOpen = Boolean(state.homeOpenCards?.setup || state.homeOpenCards?.mandatory || state.homeOpenCards?.langStyle);
    const promptVaultOpen = Boolean(state.homeOpenCards?.promptVault);

    const pvEnabled = cfg.promptVaultEnabled !== false;
    const pvItems = Array.isArray(cfg.promptVaultItems) ? cfg.promptVaultItems : [];
    const pvActiveCount = pvItems.filter((x) => x && x.enabled !== false && String(x.text || '').trim().length > 0).length;
    const pvSummaryLine = !pvEnabled
        ? tx(`Выключено · {{nmf_vault}} не отправляется (${pvItems.length} в базе)`, `Disabled · {{nmf_vault}} muted (${pvItems.length} saved)`)
        : (pvItems.length === 0
            ? tx('Включено · добавьте промпты и вставляйте через {{nmf_vault}} или {{нмф}}', 'Enabled · add prompts and insert via {{nmf_vault}} or {{нмф}}')
            : tx(`Включено · активных: ${pvActiveCount} из ${pvItems.length} · макрос {{nmf_vault}} / {{нмф}}`, `Enabled · active: ${pvActiveCount} of ${pvItems.length} · macro {{nmf_vault}}`));

    const styleProfiles = Array.isArray(cfg.styleProfiles) ? cfg.styleProfiles : [];
    const defaultProfId = String(cfg.defaultStyleProfileId || '');
    const activeStyleProf = styleProfiles.find((p) => p.id === it.activeStyleProfileId) || null;
    const cleanUserLangVal = formatCleanLangInputValue('user', it);
    const cleanCardLangVal = formatCleanLangInputValue('card', it);
    const cleanFmLangVal = formatCleanLangInputValue('firstMes', it);
    const wantTranslatedAlt = hasIntakeTranslatedAlt(it);
    const extraScenesCnt = getIntakeExtraSceneAltsCount(it);
    const tavernLangLabel = detectUserLocaleLanguage();

    const cardLangShort = resolveCardLanguageSpec(it).shortLabel;
    const curAltCntHome = it.altGreetingsCount !== undefined ? Math.max(0, Math.min(4, Math.round(Number(it.altGreetingsCount)))) : 0;

    const intakeSummaryLine = computeSessionIntakeSummaryText(it);

    const antiSlopBadge = it.antiSlopEnabled !== false ? tx(' · Анти-Слоп', ' · Anti-Slop') : '';
    const setupSummaryLine = activeStyleProf
        ? `${tx('Профиль', 'Profile')} «${activeStyleProf.name}» · ${trShort} · ${fmtShort}${curAltCntHome > 0 ? ` · +${curAltCntHome} ${tx('альт.', 'alt')}` : ''}${antiSlopBadge}`
        : `${trShort} · ${fmtShort} · ${cardLangShort}${curAltCntHome > 0 ? ` · +${curAltCntHome} ${tx('альт.', 'alt')}` : ''}${antiSlopBadge}`;

    const autoArtSummary = resolveAutoImageSourceSummary(cfg.imageSource, cfg.imageProfileId);
    const homeAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
    const homeEffectiveAr = coerceAspectToSupported(cfg.imageAspectRatio || 'native', homeAspectInfo.supportedIds);
    const homeArSummary = homeEffectiveAr === 'random'
        ? tx('Случайный', 'Random')
        : (homeEffectiveAr === 'native'
            ? `${autoArtSummary.mode === 'st_sd' ? tx('из SD Таверны', 'Tavern SD') : tx('из SillyImages', 'SillyImages')} (${isEn() ? homeAspectInfo.inheritedSummaryEn : homeAspectInfo.inheritedSummaryRu})`
            : homeEffectiveAr);
    const cleanArtSource = cfg.imageSource === 'off'
        ? tx('Только свои фото и обложки (авто-генерация выключена)', 'Manual photos & covers (auto-generation off)')
        : `${humanizeImageSourceLabel(autoArtSummary)} · ${homeArSummary}${cfg.autoArtWithCards ? tx(' · Сразу с артом', ' · Immediate Art') : ''}${cfg.safeFandomArtPrompt ? tx(' · Без имён в арте', ' · Safe Art Prompt') : ''}`;

    const resumeInfo = findBestSessionDraftResume(sess);
    const resumeThumb = resumeInfo ? safeImgSrc(resolveEntityDisplayUrl(resumeInfo.card)) : '';

    return `
    <div style="display:flex;flex-direction:column;gap:18px">
        <!-- CLEAN MOCKUP PAGE HEADER -->
        <div class="nmf-page-head">
            <h1 class="nmf-page-h1">${esc(tx('Студия карточек', 'Card Studio'))}</h1>
            <p class="nmf-page-lead">${esc(tx('Создавайте персонажей, миры и сценарии для SillyTavern.', 'Create characters, worlds, and scenarios for SillyTavern.'))}</p>
        </div>

        ${resumeInfo ? `
        <!-- RESUME DRAFT CARD (1:1 LIKE MOCKUP) -->
        <div>
            <h2 class="nmf-sec-heading">${esc(tx('Последний черновик', 'Recent Draft'))}</h2>
            <div class="nmf-resume-mockup">
                <div class="nmf-resume-mockup-art">
                    ${resumeThumb ? `<img src="${esc(resumeThumb)}" alt="Draft"/>` : NMF_ICONS.editor}
                </div>
                <div class="nmf-resume-mockup-body">
                    <h2>${esc(resumeInfo.card.name || tx('Новая карточка', 'Untitled Card'))}</h2>
                    <small style="font-size:12px;color:var(--nmf-text-muted)">${esc(resumeInfo.slotLabel)} · ${esc(dispSessTitle)}</small>
                    <button type="button" class="nmf-hcard-btn" style="margin-top:5px" data-act="resume-draft-slot" data-slot="${esc(resumeInfo.slotId)}">
                        ${esc(tx('Продолжить', 'Resume'))}
                    </button>
                </div>
            </div>
        </div>` : ''}

        <!-- SECTION 1: TOP PROFILE/FORMAT DRAWER + SESSION STORY QUESTIONNAIRE -->
        <div>
            <h2 class="nmf-sec-heading">${esc(tx('Настройка перед стартом', 'Before You Begin'))}</h2>
            <div class="nmf-mode-list">
                <!-- DRAWER #2: UNIFIED AI TRANSPORT + STYLE + LANGUAGES + V2 TEMPLATES -->
                <div class="nmf-drawer-block">
                    <button type="button" class="nmf-drawer-trigger ${setupOpen ? 'nmf-open' : ''}" data-act="toggle-home-card" data-hcard="setup">
                        <span class="nmf-tile-icon nmf-tint-warm">${NMF_ICONS.doc}</span>
                        <span class="nmf-row-copy">
                            <strong>${esc(tx('Профиль, стиль и языки', 'Profile, Style & Languages'))}</strong>
                            <small>${esc(setupSummaryLine)}</small>
                        </span>
                        <span class="nmf-row-chevron ${setupOpen ? 'nmf-rot' : ''}">${NMF_ICONS.chevronRight}</span>
                    </button>

                    ${setupOpen ? `
                    <div class="nmf-drawer-content">
                        <!-- 0. GLOBAL / REUSABLE SETTINGS PROFILE BAR -->
                            <!-- UNIFIED PROFILE BAR -->
                            <div class="nmf-sub-group" style="display:flex;flex-direction:column;gap:8px">
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                                    <span style="font-size:11.5px;font-weight:600;color:var(--nmf-text)">
                                        ${esc(tx('Профиль настроек (для всех сессий)', 'Settings Profile (for all sessions)'))}
                                    </span>
                                    <button type="button" class="nmf-story-mode-mini-btn" data-act="open-new-style-profile" ${sess.frozen ? 'disabled' : ''}>
                                        ${NMF_ICONS.plus} <span>${esc(tx('Новый профиль', 'New Profile'))}</span>
                                    </button>
                                </div>

                                <select class="nmf-select" data-style-profile-select="1" ${sess.frozen ? 'disabled' : ''}>
                                    <option value="" ${!activeStyleProf ? 'selected' : ''}>${esc(tx('Настройки только этой сессии (без профиля)', 'Current session only (no profile selected)'))}</option>
                                    ${styleProfiles.map((prof) => {
                                        const isDef = defaultProfId === prof.id;
                                        const suffix = isDef ? tx(' (по умолчанию)', ' (default)') : '';
                                        return `<option value="${esc(prof.id)}" ${activeStyleProf?.id === prof.id ? 'selected' : ''}>${esc(prof.name + suffix)}</option>`;
                                    }).join('')}
                                </select>

                                ${state.styleProfileDraftMode ? `
                                <div style="display:flex;flex-direction:column;gap:7px;padding:8px;border:1px solid var(--nmf-border-active);border-radius:var(--nmf-radius);background:var(--nmf-bg)">
                                    <label class="nmf-label" style="margin:0">${esc(state.styleProfileDraftMode === 'rename' ? tx('Новое название профиля', 'Rename Profile') : tx('Название нового профиля', 'New Profile Name'))}</label>
                                    <input type="text" class="nmf-input" id="nmf-style-prof-name-input" data-style-prof-draft="name" value="${esc(state.styleProfileDraftName)}" placeholder="${esc(tx('Например: Мой EN + перевод в альте', 'e.g. Full English + Translated Alt'))}"/>
                                    ${state.styleProfileDraftMode === 'create' ? `
                                    <label style="display:flex;align-items:center;gap:7px;font-size:11.5px;color:var(--nmf-text-muted);cursor:pointer">
                                        <input type="checkbox" data-style-prof-draft="makeDefault" ${state.styleProfileMakeDefault ? 'checked' : ''}/>
                                        <span>${esc(tx('Сразу использовать по умолчанию в каждой новой сессии', 'Automatically apply to every new session by default'))}</span>
                                    </label>` : ''}
                                    <div style="display:flex;justify-content:flex-end;gap:6px">
                                        <button type="button" class="nmf-btn-secondary" style="min-height:32px;padding:0 10px" data-act="cancel-style-profile-draft">${esc(tx('Отмена', 'Cancel'))}</button>
                                        <button type="button" class="nmf-btn-primary" style="min-height:32px;padding:0 12px" data-act="save-style-profile-draft">
                                            ${NMF_ICONS.check} <span>${esc(tx('Сохранить', 'Save'))}</span>
                                        </button>
                                    </div>
                                </div>` : (activeStyleProf ? `
                                <div class="nmf-tile-actions" style="padding:0">
                                    <button type="button" class="nmf-btn-secondary" style="flex:1;font-size:11px;padding:0 8px" data-act="update-active-style-profile" ${sess.frozen ? 'disabled' : ''} title="${esc(tx('Записать текущие поля в этот профиль', 'Save current fields into this profile'))}">
                                        ${NMF_ICONS.save} <span>${esc(tx('Сохранить', 'Save'))}</span>
                                    </button>
                                    <button type="button" class="${defaultProfId === activeStyleProf.id ? 'nmf-btn-primary' : 'nmf-btn-secondary'}" style="flex:1;font-size:11px;padding:0 8px" data-act="toggle-default-style-profile" ${sess.frozen ? 'disabled' : ''} title="${esc(tx('Автоматически подставлять в новых сессиях', 'Auto-apply in new sessions'))}">
                                        ${NMF_ICONS.star} <span>${esc(defaultProfId === activeStyleProf.id ? tx('По умолч.', 'Default') : tx('В дефолт', 'Set Def.'))}</span>
                                    </button>
                                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="open-rename-style-profile" ${sess.frozen ? 'disabled' : ''} title="${esc(tx('Переименовать профиль', 'Rename profile'))}">
                                        ${NMF_ICONS.editSmall}
                                    </button>
                                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="delete-active-style-profile" ${sess.frozen ? 'disabled' : ''} title="${esc(tx('Удалить профиль', 'Delete profile'))}">
                                        ${NMF_ICONS.trash}
                                    </button>
                                </div>` : '')}
                            </div>

                        <!-- 1. TRANSPORT -->
                        <details class="nmf-spoiler">
                            <summary>
                                <span>${esc(tx('1. Способ отправки запроса к ИИ', '1. How Requests Are Sent to AI'))}</span>
                                ${NMF_ICONS.chevronDown}
                            </summary>
                            <div class="nmf-spoiler-body">
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                                    <span class="nmf-label" style="margin:0">${esc(tx('Режим отправки промпта', 'Request Transport Mode'))}</span>
                                    ${helpBtn('transport_mode')}
                                </div>
                                <div class="nmf-seg-bar">
                                    <button type="button" class="nmf-seg-btn ${curModeKey === 'prefill_user_msg' ? 'nmf-active' : ''}" data-act="pick-home-transport" data-mode="prefill_user_msg">
                                        ${esc(tx('Через пресет Таверны', 'Via Tavern Preset'))}
                                    </button>
                                    <button type="button" class="nmf-seg-btn ${curModeKey === 'json_schema' ? 'nmf-active' : ''}" data-act="pick-home-transport" data-mode="json_schema">
                                        ${esc(tx('Строгая JSON-схема', 'Strict JSON Schema'))}
                                    </button>
                                </div>

                                <!-- HIGHLIGHTED REASONING EFFORT SELECTOR -->
                                <div class="nmf-reasoning-card">
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                                        <div style="display:inline-flex;align-items:center;gap:6px;min-width:0">
                                            <span style="color:var(--nmf-accent);display:inline-flex;flex-shrink:0">${NMF_ICONS.brain}</span>
                                            <strong style="font-size:12.5px;color:var(--nmf-text)">${esc(tx('Уровень мышления ИИ', 'AI Reasoning Effort'))}</strong>
                                            ${helpBtn('reasoning_effort')}
                                        </div>
                                        <button type="button" class="nmf-switch ${cfg.overrideReasoningEffort !== false ? 'nmf-on' : ''}" style="border:none;cursor:pointer;flex-shrink:0" data-act="toggle-ext-reasoning" title="${esc(tx('Включить свой уровень мышления в Кузнице', 'Override Reasoning Effort in Forge'))}"></button>
                                    </div>

                                    ${cfg.overrideReasoningEffort !== false ? `
                                    <div class="nmf-reasoning-grid">
                                        ${[
                                            { id: 'auto', ru: 'Авто', en: 'Auto' },
                                            { id: 'min', ru: 'Минимальные', en: 'Minimum' },
                                            { id: 'low', ru: 'Поверхностные', en: 'Low' },
                                            { id: 'medium', ru: 'Обычные', en: 'Medium' },
                                            { id: 'high', ru: 'Подробные', en: 'High' },
                                            { id: 'max', ru: 'Максимальные', en: 'Maximum' },
                                        ].map((opt) => {
                                            const active = (cfg.reasoningEffort || 'auto') === opt.id;
                                            return `<button type="button" class="nmf-reasoning-opt ${active ? 'nmf-active' : ''}" data-act="set-reasoning-effort" data-val="${opt.id}">${esc(tx(opt.ru, opt.en))}</button>`;
                                        }).join('')}
                                    </div>
                                    <div style="font-size:11px;line-height:1.4;color:var(--nmf-text-muted)">
                                        ${esc(tx('Примечание: мы рекомендуем оставлять значение «Авто» или низкие («Минимальные» / «Поверхностные»).', 'Note: we recommend keeping Reasoning Effort set to "Auto" or low ("Minimum" / "Low").'))}
                                    </div>` : `
                                    <div style="font-size:11px;color:var(--nmf-text-muted)">
                                        ${esc(tx('Сейчас наследуется уровень мышления из текущих настроек самой Таверны.', 'Currently inheriting Reasoning Effort from your main SillyTavern settings.'))}
                                    </div>`}
                                </div>

                                <div class="nmf-toggle-line" data-act="toggle-ext-streaming" style="margin-top:4px">
                                    <span style="font-size:11.5px;font-weight:600">${esc(tx('Стриминг ответов внутри расширения (настройка чата Таверны не меняется)', 'Stream responses inside extension (Tavern chat setting untouched)'))}</span>
                                    <div class="nmf-switch ${cfg.enableStreaming ? 'nmf-on' : ''}"></div>
                                </div>

                                ${curModeKey === 'prefill_user_msg' ? `
                                <details class="nmf-spoiler">
                                    <summary><span>${esc(tx('Дополнительно: очистка чата и коррекция пресета', 'Advanced: Chat Cleanup & Preset Override'))}</span>${NMF_ICONS.chevronDown}</summary>
                                    <div class="nmf-spoiler-body">
                                        <div class="nmf-toggle-line" data-act="toggle-strip-active-char">
                                            <span style="font-size:11.5px;font-weight:600">${esc(tx('Исключать из пресета поля открытого чара и Лорбука', 'Strip open character & Lorebook macros from preset'))}</span>
                                            <div class="nmf-switch ${cfg.stripActiveCharFromPreset !== false ? 'nmf-on' : ''}"></div>
                                        </div>
                                        <div class="nmf-field">
                                            <div class="nmf-label"><span>${esc(tx('Промпт коррекции пресета', 'Preset Override Prompt'))}</span><button type="button" class="nmf-chip" data-act="reset-correction-prompt">${esc(tx('Сброс', 'Reset'))}</button></div>
                                            <textarea class="nmf-textarea" style="min-height:52px;font-size:11px" data-cfg-live="presetCorrectionPrompt">${esc(cfg.presetCorrectionPrompt ?? '')}</textarea>
                                        </div>
                                    </div>
                                </details>` : ''}
                            </div>
                        </details>

                        <!-- 2. CARD TEMPLATES & WORD COUNT (STRICTLY V2 & CREATE ONLY) -->
                        <details class="nmf-spoiler" ${state.tplInspectorOpen || state.tplCreatorOpen || state.tplExtractorOpen ? 'open' : ''}>
                            <summary>
                                <span>${esc(tx('2. Формат и объём V2-карточки (только для сборки V2 и раздела «Создать»)', '2. V2 Card Template & Length (V2 Synthesis & Create Only)'))}</span>
                                ${NMF_ICONS.chevronDown}
                            </summary>
                            <div class="nmf-spoiler-body">
                                <span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.38">
                                    ${esc(tx('Применяется строго при сборке полных V2-карточек, в «Задумке» и в «Перенести AU» (не отправляется в Свайпы, Гачу и вопросы Блица).', 'Applied strictly when synthesizing full V2 cards, Free Idea, and AU Shift (never sent to Swipes, Gacha, or Blitz questions).'))}
                                </span>
                                ${renderTemplateManagerWidgetHtml({ sess, cfg, state, esc, rosterChars: state.rosterChars || [] })}

                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Объём описания карточки', 'Card Description Length'))}</label>
                                    <select class="nmf-select" data-intake="wordBudgetId" ${sess.frozen ? 'disabled' : ''}>
                                        ${WORD_BUDGETS.map((b) => `<option value="${b.id}" ${it.wordBudgetId === b.id ? 'selected' : ''}>${esc(localizeOptionLabel('wordBudget', b.id, b.label))}</option>`).join('')}
                                    </select>
                                    ${it.wordBudgetId === 'custom' ? `<input type="number" min="100" max="4000" class="nmf-input" style="margin-top:4px!important" data-intake="customWords" value="${Number(it.customWords) || 800}"/>` : ''}
                                </div>

                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Объём первого сообщения', 'Opening Scene Length'))}</label>
                                    <select class="nmf-select" data-intake="greetingBudgetId" ${sess.frozen ? 'disabled' : ''}>
                                        ${GREETING_BUDGETS.map((b) => `<option value="${b.id}" ${it.greetingBudgetId === b.id ? 'selected' : ''}>${esc(localizeOptionLabel('greetingBudget', b.id, b.label))}</option>`).join('')}
                                    </select>
                                    ${it.greetingBudgetId === 'custom' ? `<input type="number" min="50" max="2000" class="nmf-input" style="margin-top:4px!important" data-intake="customGreetingWords" value="${Number(it.customGreetingWords) || 320}"/>` : ''}
                                </div>
                            </div>
                        </details>

                        <!-- 3. UNIFIED LANGUAGES, STYLE & SAVED PROFILES -->
                        <details class="nmf-spoiler" id="nmf-home-langstyle-panel" data-home-lang-style-spoiler="1" ${state.homeLangStyleSpoilerOpen || state.greetingStyleInspectorOpen ? 'open' : ''}>
                            <summary>
                                <span>${esc(tx('3. Языки, подача и мои правила', '3. Languages, Scene Style & My Rules'))}</span>
                                ${NMF_ICONS.chevronDown}
                            </summary>
                            <div class="nmf-spoiler-body">
                                <!-- CLEAN LANGUAGE INPUTS -->
                                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--nmf-text-muted);line-height:1.42">
                                    <span>${esc(tx(`По умолчанию (если оставить поля пустыми) используется язык Таверны: ${tavernLangLabel}. Просто впишите нужный язык своими словами.`, `If left blank, Tavern's default language (${tavernLangLabel}) is used automatically. Simply type the language you want.`))}</span>
                                    ${helpBtn('languages')}
                                </div>

                                <div class="nmf-field">
                                    <label class="nmf-label" style="margin-bottom:1px">${esc(tx('Язык чтений, анкет и описаний в ленте', 'Preview, Feed & Quiz Language'))}</label>
                                    <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Влияет на превью в Свайпах и Гаче, вопросы Блиц-опроса и язык переводного альта', 'Affects Swipe & Gacha previews, Blitz questions, and translated alt target'))}</span>
                                    <input type="text" class="nmf-input" data-clean-lang="user" value="${esc(cleanUserLangVal)}" placeholder="${esc(tx(`По умолчанию — ${tavernLangLabel}`, `Default — ${tavernLangLabel}`))}" ${sess.frozen ? 'disabled' : ''}/>
                                </div>

                                <div class="nmf-field">
                                    <label class="nmf-label" style="margin-bottom:1px">${esc(tx('Язык карточек', 'Card Language'))}</label>
                                    <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Влияет на Описание, Личность, Сценарий, Примеры диалогов и Заметки автора (Creator Notes)', 'Affects Description, Personality, Scenario, Example Dialogue, and Creator Notes'))}</span>
                                    <input type="text" class="nmf-input" data-clean-lang="card" value="${esc(cleanCardLangVal)}" placeholder="${esc(tx(`По умолчанию — ${tavernLangLabel} (например: English)`, `Default — ${tavernLangLabel} (e.g. English)`))}" ${sess.frozen ? 'disabled' : ''}/>
                                </div>

                                <div class="nmf-field">
                                    <label class="nmf-label" style="margin-bottom:1px">${esc(tx('Язык основного сообщения', 'Main First Message Language'))}</label>
                                    <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Влияет на Первое ролевое сообщение (открывающую сцену)', 'Affects the Main First Message (opening roleplay scene)'))}</span>
                                    <input type="text" class="nmf-input" data-clean-lang="firstMes" value="${esc(cleanFmLangVal)}" placeholder="${esc(tx(`По умолчанию — ${tavernLangLabel} (например: English)`, `Default — ${tavernLangLabel} (e.g. English)`))}" ${sess.frozen ? 'disabled' : ''}/>
                                </div>

                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Нужен ли +1 Альт на языке описаний / чтения?', 'Add +1 Translated Alt Greeting?'))}</label>
                                    <div class="nmf-seg-bar">
                                        <button type="button" class="nmf-seg-btn ${!wantTranslatedAlt ? 'nmf-active' : ''}" data-act="set-translated-alt-toggle" data-val="0" ${sess.frozen ? 'disabled' : ''}>
                                            ${esc(tx('Нет', 'No'))}
                                        </button>
                                        <button type="button" class="nmf-seg-btn ${wantTranslatedAlt ? 'nmf-active' : ''}" data-act="set-translated-alt-toggle" data-val="1" ${sess.frozen ? 'disabled' : ''}>
                                            ${esc(tx('Да', 'Yes'))}
                                        </button>
                                    </div>
                                    <span id="nmf-tr-alt-live-hint" style="font-size:11px;color:var(--nmf-text-muted)">${esc(buildTranslatedAltHintText(it))}</span>
                                </div>

                                <div style="height:1px;background:var(--nmf-border);margin:2px 0"></div>

                                <!-- SCENE STYLE, POV & SAVED CUSTOM RULES -->
                                <div class="nmf-field">
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px">
                                        <label class="nmf-label" style="margin-bottom:0!important">${esc(tx('Литературный стиль', 'Writing Style'))}</label>
                                        ${!['preserve', 'inherit'].includes(it.greetingStyle || 'fanfic') ? `
                                        <button type="button" class="nmf-story-mode-mini-btn ${state.greetingStyleInspectorOpen ? 'nmf-on' : ''}" data-act="toggle-greeting-style-inspector" ${sess.frozen ? 'disabled' : ''}>
                                            ${NMF_ICONS.editSmall}
                                            <span>${esc(state.greetingStyleInspectorOpen ? tx('Скрыть промпт', 'Hide Prompt') : tx('Промпт', 'Prompt'))}</span>
                                        </button>` : ''}
                                    </div>
                                    <select class="nmf-select" data-intake="greetingStyle" ${sess.frozen ? 'disabled' : ''}>
                                        ${GREETING_STYLES.map((s) => `<option value="${s.id}" ${(it.greetingStyle || 'fanfic') === s.id ? 'selected' : ''}>${esc(localizeOptionLabel('greetingStyle', s.id, s.label))}</option>`).join('')}
                                    </select>
                                    ${(it.greetingStyle || 'fanfic') === 'inherit' ? `<span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.36">${esc(tx('Дополнительный шаблон разметки не навязывается — сцена и описание пишутся свободным живым слогом текущих настроек.', 'No extra formatting override is injected — scene and description use your current prose setup directly.'))}</span>` : ''}
                                    ${state.greetingStyleInspectorOpen && !['preserve', 'inherit'].includes(it.greetingStyle || 'fanfic') ? (() => {
                                        const gStyleId = it.greetingStyle || 'fanfic';
                                        const curStylePrompt = getEffectiveGreetingStylePrompt(gStyleId);
                                        const hasStyleOv = Boolean(cfg?.builtinPromptOverrides?.greetingStyles?.[gStyleId]);
                                        return `
                                        <div class="nmf-tpl-inspector" style="margin-top:6px">
                                            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                                                <span style="font-size:11.5px;font-weight:600;color:var(--nmf-text)">${esc(tx('Промпт выбранного стиля (редактируется напрямую)', 'Selected Style Prompt (freely editable)'))}</span>
                                                ${hasStyleOv ? `
                                                <button type="button" class="nmf-chip" data-act="reset-builtin-greeting-style" data-style-id="${esc(gStyleId)}" ${sess.frozen ? 'disabled' : ''}>
                                                    ${NMF_ICONS.undo} <span>${esc(tx('Сбросить к стандарту', 'Reset Default'))}</span>
                                                </button>` : ''}
                                            </div>
                                            <textarea class="nmf-textarea" style="min-height:90px;font-family:var(--nmf-font-mono);font-size:11px" data-builtin-gstyle-prompt="${esc(gStyleId)}" ${sess.frozen ? 'disabled' : ''}>${esc(curStylePrompt)}</textarea>
                                        </div>`;
                                    })() : ''}
                                </div>

                                <div class="nmf-grid-2-compact">
                                    <div class="nmf-field">
                                        <label class="nmf-label">${esc(tx('Лицо (POV)', 'POV'))}</label>
                                        <select class="nmf-select" data-intake="greetingPov" ${sess.frozen ? 'disabled' : ''}>
                                            ${GREETING_POVS.map((p) => `<option value="${p.id}" ${(it.greetingPov || 'third') === p.id ? 'selected' : ''}>${esc(localizeOptionLabel('greetingPov', p.id, p.label))}</option>`).join('')}
                                        </select>
                                    </div>
                                    <div class="nmf-field">
                                        <label class="nmf-label">${esc(tx('Имя игрока', 'Player Name'))}</label>
                                        <select class="nmf-select" data-intake="playerNameMode" ${sess.frozen ? 'disabled' : ''}>
                                            <option value="macro" ${(it.playerNameMode || 'macro') === 'macro' ? 'selected' : ''}>${esc(tx('Макрос {{user}}', 'Macro {{user}}'))}</option>
                                            <option value="persona" ${it.playerNameMode === 'persona' ? 'selected' : ''}>${esc(tx('Персона', 'Persona'))}${personaName ? ` (${esc(personaName)})` : ''}</option>
                                        </select>
                                    </div>
                                </div>

                                <div class="nmf-field">
                                    <div class="nmf-label" style="margin-bottom:1px">
                                        <span>${esc(tx('Мои особые правила разметки и заметки для первого сообщения', 'My Custom Formatting & First Message Notes'))}</span>
                                        ${renderFsExpandBtnHtml({
                                            fsKind: 'intake',
                                            fsField: 'greetingCustomRules',
                                            fsTitle: tx('Мои особые правила разметки и заметки для ИИ', 'My Custom Rules & Persistent AI Notes'),
                                            placeholder: tx('Например: "Диалоги" — в кавычках, мысли в *звёздочках*...', 'e.g. "Dialogue" in quotes, *thoughts* in asterisks...'),
                                        })}
                                    </div>
                                    <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Кавычки, мысли и оформление сцены — отправляются строго в финале при написании Первого сообщения (и альтов)', 'Dialogue/thought formatting & scene notes — sent strictly at the final stage when writing the First Message (& alts)'))}</span>
                                    <textarea class="nmf-textarea" style="min-height:74px" data-intake="greetingCustomRules" placeholder="${esc(tx('Например: "Диалоги" — в кавычках, мысли в *звёздочках*, без штампов...', 'e.g. "Dialogue" in quotes, *thoughts* in asterisks...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(it.greetingCustomRules)}</textarea>
                                </div>

                                <details class="nmf-spoiler" ${extraScenesCnt > 0 ? 'open' : ''}>
                                    <summary><span>${esc(tx('Дополнительные сюжетные завязки (по желанию)', 'Extra Alternative Scene Hooks (Optional)'))}</span>${NMF_ICONS.chevronDown}</summary>
                                    <div class="nmf-spoiler-body">
                                        <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Добавляет ещё альтернативные свайпы первой сцены с другими ситуациями встречи на основном языке сообщения', 'Adds extra alternative opening scene swipes in the Main First Message language'))}</span>
                                        <div class="nmf-chip-wrap">
                                            ${[0, 1, 2, 3].map((cnt) => {
                                                const lbl = cnt === 0 ? tx('Нет', 'None') : `+${cnt} ${tx('сцен.', 'scene')}`;
                                                return `<button type="button" class="nmf-chip ${extraScenesCnt === cnt ? 'nmf-on' : ''}" data-act="set-extra-scene-alts" data-cnt="${cnt}" ${sess.frozen ? 'disabled' : ''}>${esc(lbl)}</button>`;
                                            }).join('')}
                                        </div>
                                    </div>
                                </details>
                            </div>
                        </details>

                        <!-- 4. CONTROLLED ANTI-SLOP PRESET (INHERITED EVERYWHERE) -->
                        <details class="nmf-spoiler">
                            <summary>
                                <span>${esc(tx('4. Анти-Слоп (управляемый пресет против клише ИИ)', '4. Anti-Slop (Controlled Anti-Cliché Preset)'))}</span>
                                ${NMF_ICONS.chevronDown}
                            </summary>
                            <div class="nmf-spoiler-body">
                                <div class="nmf-toggle-line" data-act="toggle-anti-slop">
                                    <div class="nmf-toggle-copy">
                                        <strong>${esc(tx('Применять пресет Анти-Слопа во всех режимах', 'Apply Anti-Slop Preset Across All Modes'))}</strong>
                                        <small>${esc(tx('Работает в Свайпах, Гаче, Алтаре, Блице, Концепте, AU и сборке/правке карточек (сохраняется в профиле)', 'Inherited in Swipes, Gacha, Altar, Blitz, Concept, AU, and Card V2 synthesis/edits (saved in profile)'))}</small>
                                    </div>
                                    <div class="nmf-switch ${it.antiSlopEnabled !== false ? 'nmf-on' : ''}"></div>
                                </div>

                                ${it.antiSlopEnabled !== false ? `
                                <div class="nmf-field">
                                    <div class="nmf-label">
                                        <span>${esc(tx('Текст пресета Анти-Слопа (можно свободно редактировать)', 'Anti-Slop Preset Rules (freely editable)'))}</span>
                                        <div style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0">
                                            <button type="button" class="nmf-chip" data-act="reset-anti-slop" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Стандартный пресет', 'Reset Default'))}</button>
                                            ${renderFsExpandBtnHtml({
                                                fsKind: 'intake',
                                                fsField: 'antiSlopRules',
                                                fsTitle: tx('Пресет Анти-Слопа', 'Anti-Slop Preset'),
                                                placeholder: tx('Штампы и клише, которые ИИ не должен генерировать...', 'AI clichés and filler phrases to avoid...'),
                                            })}
                                        </div>
                                    </div>
                                    <textarea class="nmf-textarea" style="min-height:84px;font-size:11.5px;line-height:1.42" data-intake="antiSlopRules" placeholder="${esc(tx('Впишите штампы, фразы и обороты, которые ИИ не должен использовать...', 'List stock phrases and AI clichés that the model must avoid...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(it.antiSlopRules ?? getDefaultAntiSlopPreset())}</textarea>
                                </div>` : ''}
                            </div>
                        </details>

                        <div style="display:flex;justify-content:flex-end">
                            <button type="button" class="nmf-btn-primary" data-act="toggle-home-card" data-hcard="setup">
                                ${esc(tx('Готово · Свернуть', 'Done · Collapse'))}
                            </button>
                        </div>
                    </div>` : ''}
                </div>

                <!-- DRAWER #1: MAIN STORY QUESTIONNAIRE -->
                <div class="nmf-drawer-block">
                    <button type="button" class="nmf-drawer-trigger ${intakeOpen ? 'nmf-open' : ''}" data-act="toggle-home-card" data-hcard="intake">
                        <span class="nmf-tile-icon">${NMF_ICONS.sliders}</span>
                        <span class="nmf-row-copy">
                            <strong>${esc(tx('Сюжетная анкета (для этой сессии)', 'Story Questionnaire (For This Session)'))}</strong>
                            <small id="nmf-intake-summary-line">${esc(intakeSummaryLine)}</small>
                        </span>
                        <span class="nmf-row-chevron ${intakeOpen ? 'nmf-rot' : ''}">${NMF_ICONS.chevronRight}</span>
                    </button>

                    ${intakeOpen ? `
                    <div class="nmf-drawer-content">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                            <span style="font-size:11.5px;color:var(--nmf-text-muted)">${esc(tx('Все поля необязательны — действует на Свайпы и режимы с Сюжетной анкетой.', 'All fields optional — applies to Swipes & Story Questionnaire modes.'))}</span>
                            ${helpBtn('story_questionnaire')}
                        </div>

                        ${renderUnifiedStoryIntakeFieldsHtml(sess, cfg)}

                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                            ${hasStoryFilled ? `
                            <button type="button" class="nmf-btn-secondary nmf-btn-danger" data-act="clear-session-intake" ${sess.frozen ? 'disabled' : ''}>
                                ${NMF_ICONS.trash} ${esc(tx('Очистить анкету', 'Clear Questionnaire'))}
                            </button>` : '<span></span>'}
                            <button type="button" class="nmf-btn-primary" data-act="toggle-home-card" data-hcard="intake">
                                ${esc(tx('Готово · Свернуть', 'Done · Collapse'))}
                            </button>
                        </div>
                    </div>` : ''}
                </div>

                <!-- DRAWER #3: CROSS-SESSION PROMPT & TWEAK VAULT ({{nmf_vault}} / {{нмф}}) -->
                <div class="nmf-drawer-block">
                    <div class="nmf-drawer-head-split ${promptVaultOpen ? 'nmf-open' : ''}">
                        <button type="button" class="nmf-drawer-trigger ${promptVaultOpen ? 'nmf-open' : ''}" data-act="toggle-home-card" data-hcard="promptVault">
                            <span class="nmf-tile-icon nmf-tint-warm">${NMF_ICONS.vault}</span>
                            <span class="nmf-row-copy">
                                <strong>${esc(tx('Хранилище промптов', 'Prompt Vault'))} · <span style="font-family:var(--nmf-font-mono);font-size:12px;color:var(--nmf-accent)">{{nmf_vault}}</span></strong>
                                <small id="nmf-pvault-summary-line">${esc(pvSummaryLine)}</small>
                            </span>
                        </button>
                        <div class="nmf-pvault-head-tools">
                            <button type="button" class="nmf-chip" style="height:24px;padding:0 7px;font-family:var(--nmf-font-mono);font-size:10.5px" data-act="copy-prompt-vault-macro" data-macro="{{nmf_vault}}" title="${esc(tx('Скопировать макрос {{nmf_vault}}', 'Copy {{nmf_vault}} macro'))}">
                                ${NMF_ICONS.copy}
                            </button>
                            <button type="button" class="nmf-switch ${pvEnabled ? 'nmf-on' : ''}" style="border:none;cursor:pointer" data-act="toggle-prompt-vault-master" title="${esc(pvEnabled ? tx('Хранилище включено (нажмите, чтобы отключить макрос)', 'Prompt Vault enabled (tap to mute macro)') : tx('Хранилище отключено (нажмите, чтобы включить)', 'Prompt Vault muted (tap to enable)'))}"></button>
                            <button type="button" class="nmf-icon-btn nmf-sq" style="width:24px;height:24px;border:none;background:transparent" data-act="toggle-home-card" data-hcard="promptVault" aria-label="${esc(tx('Раскрыть Хранилище промптов', 'Toggle Prompt Vault'))}">
                                <span class="nmf-row-chevron ${promptVaultOpen ? 'nmf-rot' : ''}">${NMF_ICONS.chevronRight}</span>
                            </button>
                        </div>
                    </div>

                    ${promptVaultOpen ? `
                    <div class="nmf-drawer-content">
                        <div class="nmf-pvault-macro-bar">
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                                <button type="button" class="nmf-pvault-macro-code" data-act="copy-prompt-vault-macro" data-macro="{{nmf_vault}}" title="${esc(tx('Нажмите, чтобы скопировать основной макрос', 'Tap to copy main macro'))}">
                                    ${NMF_ICONS.copy} <span>{{nmf_vault}}</span>
                                </button>
                                <button type="button" class="nmf-pvault-macro-code" data-act="copy-prompt-vault-macro" data-macro="{{нмф}}" title="${esc(tx('Короткий русскоязычный синоним для быстрого ввода с телефона', 'Short Cyrillic alias for fast mobile typing'))}">
                                    ${NMF_ICONS.copy} <span>{{нмф}}</span>
                                </button>
                                ${helpBtn('prompt_vault_macro')}
                            </div>
                            <button type="button" class="nmf-btn-primary" style="min-height:30px;height:30px;padding:0 11px;font-size:11.5px" data-act="add-prompt-vault-item">
                                ${NMF_ICONS.plus} <span>${esc(tx('Добавить промпт', 'Add Prompt'))}</span>
                            </button>
                        </div>

                        <div style="font-size:11.5px;line-height:1.42;color:var(--nmf-text-muted)">
                            ${esc(tx('Вставьте макрос в любое поле пожеланий, анкеты, Гачи, Блица или правил сцены — все включённые карточки ниже безопасно подставятся перед отправкой запроса (внутри также работает {{random:А, Б}}).', 'Insert the macro into any wish, questionnaire, Gacha, Blitz, or scene rule field — all enabled cards below safely expand right before generation ({{random:A, B}} also works inside).'))}
                        </div>

                        ${!pvEnabled ? `
                        <div class="nmf-warn-box" style="font-size:11.5px">
                            ${NMF_ICONS.warn}
                            <span>${esc(tx('Хранилище сейчас выключено общим тумблером: макросы {{nmf_vault}} и {{нмф}} временно не отправляют текст (0 токенов).', 'Prompt Vault is currently muted: {{nmf_vault}} and {{нмф}} expand to empty text (0 tokens).'))}</span>
                        </div>` : ''}

                        ${pvItems.length === 0 ? `
                        <div class="nmf-panel-sub" style="display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:12px">
                            <span style="font-size:12px;color:var(--nmf-text-muted)">${esc(tx('В Хранилище пока нет записей. Создайте карточки для любимых уточнений стиля, подачи, деталей мира или рандомизаторов.', 'No saved prompts yet. Create cards for your favorite style notes, world details, or randomizers.'))}</span>
                            <button type="button" class="nmf-btn-secondary" style="height:32px;font-size:11.5px" data-act="add-prompt-vault-item">
                                ${NMF_ICONS.plus} <span>${esc(tx('Создать первую карточку', 'Create First Prompt Card'))}</span>
                            </button>
                        </div>` : `
                        <div class="nmf-pvault-list">
                            ${pvItems.map((item, idx) => {
                                const itemOn = item.enabled !== false;
                                const cleanTitle = String(item.title || '').trim() || tx(`Промпт ${idx + 1}`, `Prompt ${idx + 1}`);
                                const personalMacro = `{{nmf_vault::${cleanTitle}}}`;
                                return `
                                <div class="nmf-pvault-card ${itemOn && pvEnabled ? 'nmf-pvault-active' : ''} ${!itemOn ? 'nmf-pvault-off' : ''}" data-pvault-card="${esc(item.id)}">
                                    <div class="nmf-pvault-card-top">
                                        <input type="text" class="nmf-input" data-pvault-title="${esc(item.id)}" value="${esc(item.title || '')}" placeholder="${esc(tx('Название (напр. Подача и атмосфера)', 'Title (e.g. Tone & Atmosphere)'))}"/>
                                        ${renderFsExpandBtnHtml({
                                            fsKind: 'promptVault',
                                            fsField: item.id,
                                            fsTitle: `${tx('Хранилище промптов', 'Prompt Vault')} · ${cleanTitle}`,
                                            placeholder: tx('Введите текст промпта или уточнения (поддерживается {{random:вариант 1, вариант 2}})...', 'Enter prompt or tweak text ({{random:option 1, option 2}} supported)...'),
                                        })}
                                        <button type="button" class="nmf-switch nmf-switch-sm ${itemOn ? 'nmf-on' : ''}" style="border:none;cursor:pointer" data-act="toggle-prompt-vault-item" data-pvid="${esc(item.id)}" title="${esc(itemOn ? tx('Включён в общий {{nmf_vault}}', 'Included in {{nmf_vault}}') : tx('Отключён', 'Disabled'))}"></button>
                                        <button type="button" class="nmf-icon-btn nmf-sq" style="width:28px;height:28px" data-act="delete-prompt-vault-item" data-pvid="${esc(item.id)}" title="${esc(tx('Удалить карточку', 'Delete prompt card'))}">
                                            ${NMF_ICONS.trash}
                                        </button>
                                    </div>
                                    <textarea class="nmf-textarea" style="min-height:66px;font-size:12px" data-pvault-text="${esc(item.id)}" placeholder="${esc(tx('Текст промпта или уточнялки... (можно использовать {{random:А, Б, В}})', 'Prompt or refinement text... (you can use {{random:A, B, C}})'))}">${esc(item.text || '')}</textarea>
                                    <div class="nmf-pvault-card-foot">
                                        <button type="button" class="nmf-chip" style="height:23px;font-family:var(--nmf-font-mono);font-size:10px" data-act="copy-prompt-vault-item-macro" data-pvid="${esc(item.id)}" title="${esc(tx('Скопировать точечный макрос только этой карточки', 'Copy macro for this specific card only'))}">
                                            ${NMF_ICONS.copy} <span data-pvault-macro-preview="${esc(item.id)}">${esc(personalMacro)}</span>
                                        </button>
                                        <span style="font-size:10.5px;color:var(--nmf-text-muted)" data-pvault-stat="${esc(item.id)}">
                                            ${esc(itemOn ? tx('Участвует в {{nmf_vault}}', 'Active in {{nmf_vault}}') : tx('Выключен', 'Muted'))}
                                        </span>
                                    </div>
                                </div>`;
                            }).join('')}
                        </div>`}

                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                            ${pvItems.length > 0 ? `
                            <button type="button" class="nmf-btn-secondary" style="height:32px;font-size:11.5px" data-act="add-prompt-vault-item">
                                ${NMF_ICONS.plus} <span>${esc(tx('Ещё карточка', 'Add Another'))}</span>
                            </button>` : '<span></span>'}
                            <button type="button" class="nmf-btn-primary" data-act="toggle-home-card" data-hcard="promptVault">
                                ${esc(tx('Готово · Свернуть', 'Done · Collapse'))}
                            </button>
                        </div>
                    </div>` : ''}
                </div>
            </div>
        </div>

        <!-- SECTION 2: UNIFIED CREATION MODES -->
        <div>
            <h2 class="nmf-sec-heading">${esc(tx('С чего начнём?', 'Choose Creation Mode'))}</h2>
            <div class="nmf-mode-list">
                <button type="button" class="nmf-mode-row" data-act="launch-mode-from-home" data-mode="swipe">
                    <span class="nmf-tile-icon">${NMF_ICONS.flame}</span>
                    <span class="nmf-row-copy">
                        <strong>${esc(tx('Свайпы', 'Swipes'))}</strong>
                        <small id="nmf-swipe-home-sub">${esc(hasStoryFilled
                            ? tx('Анкета заполнена · искать кандидатов по вашим пожеланиям', 'Questionnaire ready · browse candidates tailored to your vibe')
                            : tx('Нужна Сюжетная анкета · задайте вайб и роль для точного мэтча', 'Needs Story Questionnaire · set your vibe & role for true matches'))}</small>
                    </span>
                    <span class="nmf-row-chevron">${NMF_ICONS.chevronRight}</span>
                </button>

                <button type="button" class="nmf-mode-row" data-act="launch-mode-from-home" data-mode="gacha">
                    <span class="nmf-tile-icon nmf-tint-warm">${NMF_ICONS.primogem}</span>
                    <span class="nmf-row-copy">
                        <strong>${esc(tx('Гача-призыв', 'Gacha Summon'))}</strong>
                        <small>${esc(tx('Призвать карточку 1–5 зв. по тегам или объединить героев на Алтаре', 'Summon 1–5 star cards by tags or fuse heroes on the Altar'))}</small>
                    </span>
                    <span class="nmf-row-chevron">${NMF_ICONS.chevronRight}</span>
                </button>

                <button type="button" class="nmf-mode-row" data-act="launch-mode-from-home" data-mode="photo">
                    <span class="nmf-tile-icon">${NMF_ICONS.camera}</span>
                    <span class="nmf-row-copy">
                        <strong>${esc(tx('Образ по арту и музыке', 'Image & Music Lab'))}</strong>
                        <small>${esc(tx('Две вкладки: оживить портрет/арт, раскрыть смысл песни или соединить их в карточку', 'Two tabs: bring artwork to life, unpack song meaning, or blend both into a card'))}</small>
                    </span>
                    <span class="nmf-row-chevron">${NMF_ICONS.chevronRight}</span>
                </button>

                <button type="button" class="nmf-mode-row" data-act="launch-mode-from-home" data-mode="concept">
                    <span class="nmf-tile-icon nmf-tint-warm">${NMF_ICONS.conceptBoard}</span>
                    <span class="nmf-row-copy">
                        <strong>${esc(tx('Концепт-арт Бюро', 'Concept Art Lab'))}</strong>
                        <small>${esc(tx('Концепт-лист или серия кадров с подписями для сборки чара', 'Concept sheet or photo series with captions for card synthesis'))}</small>
                    </span>
                    <span class="nmf-row-chevron">${NMF_ICONS.chevronRight}</span>
                </button>

                <button type="button" class="nmf-mode-row" data-act="launch-mode-from-home" data-mode="blitz">
                    <span class="nmf-tile-icon">${NMF_ICONS.blitz}</span>
                    <span class="nmf-row-copy">
                        <strong>${esc(tx('Блиц-опрос', 'Blitz Quiz'))}</strong>
                        <small>${esc(tx('Собрать карточку из ответов на вопросы с нуля или по герою', 'Build a card from guided questions or deepen a hero'))}</small>
                    </span>
                    <span class="nmf-row-chevron">${NMF_ICONS.chevronRight}</span>
                </button>

                <button type="button" class="nmf-mode-row" data-act="launch-mode-from-home" data-mode="create">
                    <span class="nmf-tile-icon nmf-tint-warm">${NMF_ICONS.architect}</span>
                    <span class="nmf-row-copy">
                        <strong>${esc(tx('Задумка и AU', 'Idea & AU'))}</strong>
                        <small>${esc(tx('Описать свою идею или перенести героя в другой мир', 'Describe your concept or adapt an existing character into an AU'))}</small>
                    </span>
                    <span class="nmf-row-chevron">${NMF_ICONS.chevronRight}</span>
                </button>
            </div>
        </div>

        <!-- SECTION 3: DEDICATED ART STUDIO ENTRY -->
        <div>
            <h2 class="nmf-sec-heading">${esc(tx('Иллюстрации (по желанию)', 'Illustrations (Optional)'))}</h2>
            <div class="nmf-mode-list">
                <button type="button" class="nmf-mode-row" data-act="launch-mode-from-home" data-mode="art">
                    <span class="nmf-tile-icon">${NMF_ICONS.brush}</span>
                    <span class="nmf-row-copy">
                        <strong>${esc(tx('Арт-мастерская', 'Art Studio'))}</strong>
                        <small>${esc(cleanArtSource)}</small>
                    </span>
                    <span class="nmf-row-chevron">${NMF_ICONS.chevronRight}</span>
                </button>
            </div>
        </div>
    </div>`;
}


export function renderIntakeSheetModal(sess) {
    if (!state.intakeSheetOpen) return '';
    const cfg = getSettings();

    return `
    <div class="nmf-sheet-backdrop" id="nmf-intake-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent);display:inline-flex;align-items:center;gap:6px">
                    <span>${esc(tx('Сюжетная анкета', 'Story Questionnaire'))} · ${esc(displaySessionTitle(sess.title))}</span>
                    ${helpBtn('story_questionnaire')}
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-intake-sheet">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                ${renderUnifiedStoryIntakeFieldsHtml(sess, cfg)}
            </div>
            <div class="nmf-sheet-foot" style="justify-content:space-between;gap:8px">
                <button type="button" class="nmf-btn-secondary nmf-btn-danger" data-act="clear-session-intake" ${sess.frozen ? 'disabled' : ''}>
                    ${esc(tx('Очистить анкету', 'Clear Questionnaire'))}
                </button>
                <button type="button" class="nmf-btn-primary" style="flex:1" data-act="close-intake-sheet">
                    ${esc(tx('Готово', 'Done'))}
                </button>
            </div>
        </div>
    </div>`;
}

export function renderSettingsSheetModal(sess) {
    if (!state.settingsModalOpen) return '';
    const cfg = getSettings();
    const activeThemeDisp = getThemeDisplay(cfg.theme);

    return `
    <div class="nmf-sheet-backdrop" id="nmf-settings-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15.5px;font-weight:700;color:var(--nmf-text);display:flex;align-items:center;gap:7px">
                    <span style="color:var(--nmf-accent)">${NMF_ICONS.gear}</span>
                    <span>${esc(tx('Настройки приложения', 'Application Settings'))}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-settings-modal">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body" style="display:flex;flex-direction:column;gap:12px">
                <!-- UI LANGUAGE -->
                <div class="nmf-sub-group">
                    <div class="nmf-sub-group-title">${esc(tx('Язык интерфейса приложения', 'App Interface Language'))}</div>
                    <div class="nmf-seg-bar">
                        <button type="button" class="nmf-seg-btn ${getUiLang() !== 'en' ? 'nmf-active' : ''}" data-act="set-ui-lang" data-lang="ru">Русский</button>
                        <button type="button" class="nmf-seg-btn ${getUiLang() === 'en' ? 'nmf-active' : ''}" data-act="set-ui-lang" data-lang="en">English</button>
                    </div>
                </div>

                <!-- 13 CALM THEMES -->
                <div class="nmf-sub-group">
                    <div class="nmf-sub-group-title">
                        <span>${esc(tx('Тема оформления', 'Visual Theme'))}</span>
                        <span style="font-size:11.5px;font-weight:500;color:var(--nmf-text-muted)">${esc(activeThemeDisp.name)}</span>
                    </div>
                    <div class="nmf-theme-cards-grid">
                        ${NMF_THEMES.map((t) => {
                            const td = getThemeDisplay(t.id);
                            return `
                            <button type="button" class="nmf-theme-card-opt ${cfg.theme === t.id ? 'nmf-active' : ''}" data-act="pick-theme" data-theme="${t.id}">
                                <span class="nmf-theme-dot" style="background:${t.color}"></span>
                                <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;font-weight:600">${esc(td.name)}</span>
                            </button>`;
                        }).join('')}
                    </div>
                </div>

                <!-- TOOLS & GUIDE -->
                <div class="nmf-sub-group">
                    <div class="nmf-sub-group-title">${esc(tx('Справка и подсказки', 'Help & Tooltips'))}</div>
                    <div class="nmf-toggle-line" data-act="toggle-show-help-btns">
                        <div class="nmf-toggle-copy">
                            <strong>${esc(tx('Показывать кнопки подсказок [ ? ]', 'Show [ ? ] tooltip buttons'))}</strong>
                            <small>${esc(tx('Можно отключить, чтобы полностью скрыть значки вопросов в интерфейсе', 'Turn off to hide [ ? ] help buttons across all screens'))}</small>
                        </div>
                        <div class="nmf-switch ${cfg.showHelpButtons !== false ? 'nmf-on' : ''}"></div>
                    </div>
                    <div class="nmf-btn-row" style="flex-wrap:wrap">
                        <button type="button" class="nmf-btn-secondary" style="flex:1" data-act="open-guide-from-settings">
                            ${NMF_ICONS.help} ${esc(tx('Гид по режимам', 'Mode Guide'))}
                        </button>
                        <button type="button" class="nmf-btn-secondary" style="flex:1" data-act="open-req-from-settings">
                            ${NMF_ICONS.terminal} ${esc(tx('Последний запрос ИИ', 'Last AI Request'))}
                        </button>
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot">
                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="close-settings-modal">${esc(tx('Готово', 'Done'))}</button>
            </div>
        </div>
    </div>`;
}

export function renderGuideSheetModal() {
    if (!state.guideModalOpen) return '';
    const dict = isEn() ? HELP_TOPICS_EN : HELP_TOPICS;
    return `
    <div class="nmf-sheet-backdrop" id="nmf-guide-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent);display:flex;align-items:center;gap:6px">
                    ${NMF_ICONS.help} <span>${esc(tx('Гид по NexusMatch Forge', 'NexusMatch Forge Guide'))}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-guide-modal">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                ${Object.values(dict).map((item, idx) => `
                <details class="nmf-spoiler" ${idx === 0 ? 'open' : ''}>
                    <summary><span>${idx + 1}. ${esc(item.title)}</span>${NMF_ICONS.chevronDown}</summary>
                    <div class="nmf-spoiler-body" style="font-size:12.5px;line-height:1.5;color:var(--nmf-text-muted);white-space:pre-line">${esc(item.body)}</div>
                </details>`).join('')}
            </div>
            <div class="nmf-sheet-foot">
                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="close-guide-modal">${esc(tx('Понятно', 'Got it'))}</button>
            </div>
        </div>
    </div>`;
}

export function renderHelpPopoverModal() {
    const dict = isEn() ? HELP_TOPICS_EN : HELP_TOPICS;
    const topic = state.helpPopoverKey ? dict[state.helpPopoverKey] : null;
    if (!topic) return '';
    return `
    <div class="nmf-sheet-backdrop" id="nmf-help-pop-backdrop" style="align-items:center;padding:16px">
        <div class="nmf-modal-card-panel" style="width:min(100%,380px);border-radius:var(--nmf-radius);box-shadow:0 20px 50px rgba(0,0,0,0.8)">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--nmf-border);padding-bottom:8px">
                <div style="font-family:var(--nmf-font-title);font-size:14.5px;font-weight:700;color:var(--nmf-accent)">${esc(topic.title)}</div>
                <button type="button" class="nmf-icon-btn nmf-sq" style="height:26px;width:26px" data-act="close-help-pop">${NMF_ICONS.close}</button>
            </div>
            <div style="font-size:12.5px;line-height:1.52;color:var(--nmf-text);white-space:pre-line">${esc(topic.body)}</div>
            <button type="button" class="nmf-btn-secondary" style="width:100%;margin-top:4px" data-act="open-full-guide-from-help">${esc(tx('Открыть полный Гид', 'Open Full Guide'))}</button>
        </div>
    </div>`;
}


export function formatDiagnosticReportText(diag) {
    if (!diag) return '';
    const elapsedSec = Math.max(0, Math.round(((diag.finishedAt || Date.now()) - diag.startedAt) / 100) / 10);
    const ac = diag.artContext;
    const ep = diag.extensionPrompts;
    const lines = [
        `[NEXUSMATCH FORGE // REQUEST DIAGNOSTIC]`,
        `Type: ${diag.kind === 'art' ? 'Image / Art API' : 'Text LLM Generation'}`,
        `Status: ${diag.status}`,
        `Elapsed: ${elapsedSec}s`,
        diag.url ? `Endpoint: ${diag.method || 'POST'} ${diag.url}` : `API / Mode: ${diag.api || ''} · ${diag.transportMode || ''}`,
    ];
    if (ac) {
        lines.push(
            `Source / Profile: ${ac.sourceExtension} -> ${ac.profileName} (${ac.apiType} · ${ac.model} · ${ac.aspectRatio})`,
            `References Mode: ${ac.refDetector.modeLabel} (Matched: ${ac.refDetector.totalMatched}, Images attached: ${ac.refDetector.imagesAttached})`,
        );
        if (ac.refDetector.items.length > 0) {
            ac.refDetector.items.forEach((it) => {
                lines.push(`  - Ref #${it.index}: ${it.label} [${it.hasImage ? `IMAGE ~${it.approxKb} KB` : 'TEXT ONLY'}] ${it.description ? `| ${it.description}` : ''}`);
            });
        }
        lines.push(
            ``,
            `=== EXTENSION ART PROMPTS ===`,
            `[Style]: ${ac.styleText || '(none)'}`,
            `[Scene / Character Prompt]:\n${ac.rawScenePrompt || '(empty)'}`,
            ac.refInstruction ? `[Ref Instruction]:\n${ac.refInstruction}` : '',
            ac.negativePrompt ? `[Negative Prompt]:\n${ac.negativePrompt}` : '',
        );
    }
    if (ep) {
        lines.push(
            `Delivery Mode: ${ep.modeLabel}`,
            ``,
            `=== EXTENSION SYSTEM PROMPT ===`,
            ep.systemFromExtension || '(none — embedded in User message for Preset mode)',
            ``,
            `=== EXTENSION USER TASK PROMPT ===`,
            ep.userFromExtension || '(empty)',
            ep.presetCorrection ? `\n=== PRESET CORRECTION ===\n${ep.presetCorrection}` : '',
        );
    }
    lines.push(
        ``,
        `=== SERVER RESPONSE / ERROR ===`,
        diag.responsePreview || '(empty)',
        ``,
        `=== RAW TECHNICAL PAYLOAD (KEYS HIDDEN) ===`,
        diag.requestBody || '(empty)',
    );
    return lines.filter((x) => x !== '').join('\n');
}

export function renderRequestInspectorModal() {
    if (!state.reqInspectorOpen) return '';
    const tab = state.reqInspectorTab === 'llm' ? 'llm' : 'art';
    const diag = tab === 'art' ? lastRequestDiagnostics.art : lastRequestDiagnostics.llm;
    const elapsedSec = diag ? Math.max(0, Math.round(((diag.finishedAt || Date.now()) - diag.startedAt) / 100) / 10) : 0;
    const statusColor = !diag
        ? 'var(--nmf-text-muted)'
        : (diag.ok === true ? '#2ce59b' : (diag.ok === false ? '#ff5c77' : 'var(--nmf-accent)'));

    const inlineImagesSaveNotice = tab === 'art' ? `
    <div class="nmf-warn-box" style="font-size:11px;border-color:var(--nmf-accent)">
        ${NMF_ICONS.save}
        <span>${tx(
            '<strong>Памятка по Профилю Изображений:</strong> чтобы изменения модели, ключа, стиля или референсов в SillyTavern вступили в силу, обязательно нажмите кнопку <strong>«Сохранить» (Save)</strong> внутри самого расширения <strong>Inline Image Generation (SillyImages)</strong>!',
            '<strong>Image Profile Reminder:</strong> for model, key, style, or reference changes to take effect in SillyTavern, you MUST click the <strong>Save</strong> button inside <strong>Inline Image Generation (SillyImages)</strong> itself!',
        )}</span>
    </div>` : '';

    const ac = diag?.artContext || null;
    const ep = diag?.extensionPrompts || null;

    return `
    <div class="nmf-sheet-backdrop" id="nmf-req-log-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:14.5px;font-weight:700;color:var(--nmf-accent)">
                    ${esc(tx('Последний запрос расширения', 'Last Extension Request'))}
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-req-log" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
            </div>
            <div style="padding:8px 12px 0;background:var(--nmf-bg)">
                <div class="nmf-seg-bar">
                    <button type="button" class="nmf-seg-btn ${tab === 'art' ? 'nmf-active' : ''}" data-act="set-req-log-tab" data-rtab="art">
                        ${NMF_ICONS.image} ${esc(tx('1. Запрос Арта и Рефы', '1. Art & References'))}
                    </button>
                    <button type="button" class="nmf-seg-btn ${tab === 'llm' ? 'nmf-active' : ''}" data-act="set-req-log-tab" data-rtab="llm">
                        ${NMF_ICONS.spark} ${esc(tx('2. Промпт ИИ (Текст)', '2. Text AI Prompt'))}
                    </button>
                </div>
            </div>
            <div class="nmf-sheet-body">
                ${inlineImagesSaveNotice}

                ${!diag ? `
                <div class="nmf-empty-deck" style="padding:26px 14px">
                    <div style="color:var(--nmf-accent)">${NMF_ICONS.terminal}</div>
                    <div style="font-size:13px;font-weight:700">${esc(tx('В этой вкладке ещё не было запросов', 'No requests recorded yet in this tab'))}</div>
                    <div style="font-size:11.5px;color:var(--nmf-text-muted)">
                        ${esc(tx('Запустите генерацию арта или карточки — здесь появятся сработавшие референсы, точные промпты нашего расширения и ответ сервера (все API-ключи скрыты).', 'Run an art or card generation — matched references, exact extension prompts, and server response will appear here (all API keys hidden).'))}
                    </div>
                </div>` : `
                <!-- STATUS & PROFILE SUMMARY -->
                <div class="nmf-panel nmf-panel-sub" style="display:flex;flex-direction:column;gap:5px;font-size:11.5px">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                        <strong style="color:${statusColor}">${esc(diag.status)}</strong>
                        <span style="font-family:var(--nmf-font-mono);font-size:10.5px;color:var(--nmf-text-muted)">${elapsedSec} ${esc(tx('сек.', 's'))}</span>
                    </div>
                    ${ac ? `
                    <div style="color:var(--nmf-text)">
                        <strong>${esc(tx('Профиль:', 'Profile:'))}</strong> ${esc(ac.sourceExtension)} → <strong>${esc(ac.profileName)}</strong> · ${esc(ac.apiType)} · <code>${esc(ac.model)}</code> (${esc(ac.aspectRatio)})
                    </div>` : ''}
                    ${ep ? `
                    <div style="color:var(--nmf-text)">
                        <strong>${esc(tx('Режим отправки:', 'Delivery Mode:'))}</strong> ${esc(ep.modeLabel)} (${esc(diag.api || 'openai')})
                    </div>` : ''}
                    ${diag.url ? `<div style="font-family:var(--nmf-font-mono);font-size:10.5px;color:var(--nmf-text-muted);word-break:break-all">${esc(diag.method || 'POST')} ${esc(diag.url)}</div>` : ''}
                </div>

                <!-- REFERENCE DETECTOR (FOR ART REQUESTS) -->
                ${ac ? `
                <div class="nmf-hcard nmf-hcard-open">
                    <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:6px">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                            <span class="nmf-label" style="color:var(--nmf-accent)">${NMF_ICONS.image} ${esc(tx('Определитель референсов в запросе', 'Reference Detector'))}</span>
                            <span class="nmf-chip ${ac.refDetector.totalMatched > 0 ? 'nmf-on' : ''}">
                                ${esc(tx(`Сработало: ${ac.refDetector.totalMatched} (фото: ${ac.refDetector.imagesAttached})`, `Matched: ${ac.refDetector.totalMatched} (images: ${ac.refDetector.imagesAttached})`))}
                            </span>
                        </div>
                        <div style="font-size:11.5px;color:var(--nmf-text-muted)">
                            <strong style="color:var(--nmf-text)">${esc(tx('Режим:', 'Mode:'))}</strong> ${esc(ac.refDetector.modeLabel)}
                            ${ac.refDetector.maxModelRefs !== undefined ? ` · <strong style="color:var(--nmf-accent)">${esc(tx(`Лимит модели: до ${ac.refDetector.maxModelRefs} фото`, `Model limit: up to ${ac.refDetector.maxModelRefs} img`))}</strong>` : ''}
                        </div>
                        ${ac.refDetector.matchQuery ? `
                        <div style="font-size:11px;color:var(--nmf-text-muted)">
                            <strong style="color:var(--nmf-text)">${esc(tx('Контекст авто-поиска:', 'Auto-match context:'))}</strong> ${esc(ac.refDetector.matchQuery)}
                        </div>` : ''}
                        ${ac.refDetector.items.length === 0 ? `
                        <div style="font-size:11px;color:var(--nmf-text-muted);padding:6px 8px;border:1px dashed var(--nmf-border);border-radius:var(--nmf-radius)">
                            ${esc(ac.refDetector.modeId === 'off'
                                ? tx('Референсы выключены — запрос отправлен чисто по текстовому промпту.', 'References are OFF — sent using text prompt only.')
                                : tx('Ни один референс не совпал с промптом/именем персонажа (или не отмечен в ручном выборе).', 'Zero references matched the prompt/name (or none checked in manual picker).'))}
                        </div>` : `
                        <div style="display:flex;flex-direction:column;gap:6px">
                            ${ac.refDetector.items.map((it) => {
                                const thumb = safeRefThumbSrc(it.previewUrl);
                                return `
                            <div style="padding:7px 8px;border:1px solid var(--nmf-border-active);border-radius:var(--nmf-radius);background:var(--nmf-bg);font-size:11.5px;display:grid;grid-template-columns:42px minmax(0,1fr);gap:8px;align-items:center">
                                <div class="nmf-ref-thumb" style="width:42px;height:42px">
                                    ${thumb ? `<img src="${esc(thumb)}" alt="Ref"/>` : NMF_ICONS.refFrame}
                                </div>
                                <div style="min-width:0;display:flex;flex-direction:column;gap:2px">
                                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                                        <strong style="color:var(--nmf-accent)">#${it.index}. ${esc(it.label)}</strong>
                                        <span style="font-family:var(--nmf-font-mono);font-size:9.5px;color:${it.hasImage ? '#2ce59b' : 'var(--nmf-text-muted)'}">
                                            ${esc(it.hasImage ? tx(`Фото отправлено (~${it.approxKb} KB)`, `Image sent (~${it.approxKb} KB)`) : tx('Только текст (без фото)', 'Text only'))}
                                        </span>
                                    </div>
                                    ${it.sourceTag ? `<div style="font-size:10px;color:var(--nmf-accent)">${esc(it.sourceTag)}</div>` : ''}
                                    ${it.description ? `<div style="font-size:10.5px;color:var(--nmf-text-muted);line-height:1.35">${esc(it.description)}</div>` : ''}
                                </div>
                            </div>`;
                            }).join('')}
                        </div>`}
                    </div>
                </div>

                <!-- EXACT EXTENSION ART PROMPTS -->
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Какие промпты дало расширение для Арта', 'Exact Art Prompts Sent by Extension'))}</label>
                    <div style="display:flex;flex-direction:column;gap:6px;padding:9px 10px;background:var(--nmf-bg-card);border:1px solid var(--nmf-border);border-radius:var(--nmf-radius);font-size:11.5px;line-height:1.45">
                        <div><strong style="color:var(--nmf-accent)">${esc(tx('Стиль:', 'Style:'))}</strong> ${esc(ac.styleText || tx('[Не добавлялся / пусто]', '[None]'))}</div>
                        <div><strong style="color:var(--nmf-accent)">${esc(tx('Промпт сцены и персонажа:', 'Scene & Character Prompt:'))}</strong><pre style="margin:4px 0 0;white-space:pre-wrap;word-break:break-word;font-family:var(--nmf-font-mono);font-size:11px;color:var(--nmf-text)">${esc(ac.rawScenePrompt)}</pre></div>
                        ${ac.refInstruction ? `<div><strong style="color:var(--nmf-accent)">${esc(tx('Инструкция удержания референса:', 'Reference Instruction:'))}</strong><div style="color:var(--nmf-text-muted);margin-top:2px">${esc(ac.refInstruction)}</div></div>` : ''}
                        ${ac.negativePrompt ? `<div><strong style="color:#ff8fa0">${esc(tx('Негативный промпт:', 'Negative Prompt:'))}</strong><div style="color:var(--nmf-text-muted);margin-top:2px">${esc(ac.negativePrompt)}</div></div>` : ''}
                    </div>
                </div>` : ''}

                <!-- EXACT EXTENSION TEXT AI PROMPTS + PRESET MODULES MAP -->
                ${Array.isArray(diag?.presetTrace) && diag.presetTrace.length > 0 ? `
                <div class="nmf-panel nmf-panel-sub" style="border-color:var(--nmf-border-active);display:flex;flex-direction:column;gap:6px">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                        <span class="nmf-label" style="color:var(--nmf-accent)">${NMF_ICONS.layers} ${esc(tx(`Порядок всех модулей пресета (${diag.presetTrace.length} сообщ.)`, `Preset Modules Order (${diag.presetTrace.length} msgs)`))}</span>
                        <span class="nmf-chip nmf-on">${esc(tx(`Assistant: ${diag.presetTrace.filter((x) => x.role === 'assistant').length}`, `Assistant: ${diag.presetTrace.filter((x) => x.role === 'assistant').length}`))}</span>
                    </div>
                    <div style="max-height:230px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;font-size:11px">
                        ${diag.presetTrace.map((tr, idx) => {
                            const roleColor = tr.role === 'assistant' ? '#2ce59b' : (tr.role === 'system' ? '#f5c25b' : 'var(--nmf-accent)');
                            const isAfter = tr.zone === 'AFTER_CHAT' || tr.zone === 'DEPTH_0_AFTER' || tr.zone === 'PREFILL_SETTING';
                            return `
                        <div style="flex-shrink:0;padding:5px 7px;border:1px solid ${tr.zone === 'CHAT_TASK' ? 'var(--nmf-accent)' : 'var(--nmf-border)'};border-radius:4px;background:${isAfter ? 'var(--nmf-bg-card)' : 'var(--nmf-bg)'};display:flex;flex-direction:column;gap:2px">
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                                <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                                    <strong style="font-family:var(--nmf-font-mono);color:${roleColor}">#${idx + 1} [${esc(tr.role.toUpperCase())}]</strong>
                                    <strong>${esc(tr.label)}</strong>
                                </span>
                                <span style="font-family:var(--nmf-font-mono);font-size:9.5px;color:var(--nmf-text-muted);flex-shrink:0">${isAfter ? 'ПОСЛЕ CHAT · ' : ''}${tr.chars} симв.</span>
                            </div>
                            <div style="font-family:var(--nmf-font-mono);font-size:10px;color:var(--nmf-text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(tr.preview)}</div>
                        </div>`;
                        }).join('')}
                    </div>
                </div>` : ''}

                ${ep ? `
                ${ep.systemFromExtension ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Системный промпт от расширения (System)', 'Extension System Prompt'))}</label>
                    <pre style="margin:0;padding:9px 10px;max-height:150px;overflow:auto;background:var(--nmf-bg-card);border:1px solid var(--nmf-border);border-radius:var(--nmf-radius);font-family:var(--nmf-font-mono);font-size:11px;line-height:1.45;white-space:pre-wrap;word-break:break-word;color:var(--nmf-text)">${esc(ep.systemFromExtension)}</pre>
                </div>` : ''}
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Промпт задания от расширения (что мы попросили у ИИ)', 'Extension Task Prompt (What We Asked AI)'))}</label>
                    <pre style="margin:0;padding:9px 10px;max-height:220px;overflow:auto;background:var(--nmf-bg-card);border:1px solid var(--nmf-border);border-radius:var(--nmf-radius);font-family:var(--nmf-font-mono);font-size:11px;line-height:1.45;white-space:pre-wrap;word-break:break-word;color:var(--nmf-text)">${esc(ep.userFromExtension)}</pre>
                </div>
                ${ep.presetCorrection ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Промпт коррекции поверх пресета', 'Preset Correction Prompt'))}</label>
                    <pre style="margin:0;padding:8px 10px;max-height:110px;overflow:auto;background:var(--nmf-bg-card);border:1px solid var(--nmf-border);border-radius:var(--nmf-radius);font-family:var(--nmf-font-mono);font-size:11px;white-space:pre-wrap;word-break:break-word;color:var(--nmf-text-muted)">${esc(ep.presetCorrection)}</pre>
                </div>` : ''}` : ''}

                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Ответ сервера / Ошибка', 'Server Response / Error'))}</label>
                    <pre style="margin:0;padding:9px 10px;max-height:190px;overflow:auto;background:var(--nmf-bg-card);border:1px solid var(--nmf-border);border-radius:var(--nmf-radius);font-family:var(--nmf-font-mono);font-size:11px;line-height:1.45;white-space:pre-wrap;word-break:break-word;color:var(--nmf-text)">${esc(diag.responsePreview || '')}</pre>
                </div>

                <details class="nmf-spoiler">
                    <summary><span>${esc(tx('Полный технический JSON-пакет запроса без обрезки (ключи скрыты)', 'Full Raw Technical Request Payload — Untruncated (keys hidden)'))}</span>${NMF_ICONS.chevronDown}</summary>
                    <div class="nmf-spoiler-body">
                        <pre style="margin:0;padding:9px 10px;max-height:360px;overflow:auto;background:var(--nmf-bg);border:1px solid var(--nmf-border);border-radius:var(--nmf-radius);font-family:var(--nmf-font-mono);font-size:10.5px;line-height:1.42;white-space:pre-wrap;word-break:break-word;color:var(--nmf-text-muted)">${esc(diag.requestBody || '')}</pre>
                    </div>
                </details>`}
            </div>
            <div class="nmf-sheet-foot" style="justify-content:space-between;gap:8px">
                <button type="button" class="nmf-btn-secondary" data-act="refresh-req-log">${esc(tx('Обновить', 'Refresh'))}</button>
                ${diag ? `<button type="button" class="nmf-btn-secondary" data-act="copy-req-log">${NMF_ICONS.copy} ${esc(tx('Копировать лог', 'Copy Log'))}</button>` : ''}
                <button type="button" class="nmf-btn-primary" style="flex:1" data-act="close-req-log">${esc(tx('Готово', 'Done'))}</button>
            </div>
        </div>
    </div>`;
}


export function getUnifiedActiveTask() {
    const cfg = getSettings();
    const quipPool = isEn()
        ? (THEME_LOADING_QUIPS_EN[cfg.theme] || THEME_LOADING_QUIPS_EN.tavern)
        : (THEME_LOADING_QUIPS[cfg.theme] || THEME_LOADING_QUIPS.tavern || THEME_LOADING_QUIPS.krakoa);

    if (state.busy) {
        if (state.altarFusionBusy) {
            // While Altar Fusion is running and user is viewing Collection, let the Altar block itself shine!
            const onAltarScreen = state.activeTab === 'matches' && state.matchesSubTab === 'gacha_collection';
            const sec = Number(state.busyElapsedSec) || 0;
            return {
                kind: 'busy',
                title: state.busyTaskLabel || tx('Синтез Алтаря', 'Altar Synthesis'),
                detail: tx('Алтарь объединяет карточки...', 'Altar is weaving cards...'),
                quip: state.busyQuip || quipPool[0],
                elapsedSec: sec,
                step: 2,
                minimized: Boolean(onAltarScreen || state.busyMinimized),
                cancellable: Boolean(state.busyCancellable),
                cancelRequested: Boolean(state.busyCancelRequested),
                stopAct: 'cancel-busy',
                minimizeAct: 'minimize-busy',
                expandAct: 'expand-busy',
            };
        }
        const sec = Number(state.busyElapsedSec) || 0;
        const step = sec < 2 ? 1 : (sec < 7 ? 2 : 3);
        const detail = state.busyTaskType === 'save'
            ? tx('Проверка целостности и запись на диск...', 'Verifying integrity and writing to disk...')
            : (state.busyTaskType === 'load'
                ? tx('Чтение полной анкеты из SillyTavern...', 'Reading full character card from SillyTavern...')
                : tx('Модель анализирует параметры и собирает ответ...', 'Model is analyzing parameters and crafting response...'));
        return {
            kind: 'busy',
            title: state.busyTaskLabel || tx('Синтез кузницы', 'Forge Synthesis'),
            detail,
            quip: state.busyQuip || quipPool[0],
            elapsedSec: sec,
            step,
            minimized: Boolean(state.busyMinimized),
            cancellable: Boolean(state.busyCancellable),
            cancelRequested: Boolean(state.busyCancelRequested),
            stopAct: 'cancel-busy',
            minimizeAct: 'minimize-busy',
            expandAct: 'expand-busy',
        };
    }

    if (state.editorArtLoading && state.editorArtStatus) {
        const st = state.editorArtStatus;
        const sec = Number(st.elapsedSec) || 0;
        const step = sec < 2 ? 1 : (/Декодирование|Обработка|Decoding/i.test(st.stage || '') ? 3 : 2);
        const qIdx = Math.floor(sec / 4) % quipPool.length;
        return {
            kind: 'editor-art',
            title: st.stage || tx('Рендер портрета [1/3]', 'Rendering portrait [1/3]'),
            detail: st.detail || tx('Отправка запроса в генератор изображений...', 'Sending request to image generator...'),
            quip: quipPool[qIdx],
            elapsedSec: sec,
            step,
            minimized: Boolean(state.artVisualizerMinimized),
            cancellable: true,
            cancelRequested: false,
            stopAct: 'stop-editor-art',
            minimizeAct: 'minimize-art-vis',
            expandAct: 'expand-art-vis',
        };
    }

    if (state.loadingArtIds.size > 0) {
        const [firstCandId] = state.loadingArtIds;
        const st = state.artStatuses.get(firstCandId);
        if (st) {
            const sec = Number(st.elapsedSec) || 0;
            const step = sec < 2 ? 1 : (/Декодирование|Обработка|Decoding/i.test(st.stage || '') ? 3 : 2);
            const qIdx = Math.floor(sec / 4) % quipPool.length;
            return {
                kind: 'cand-art',
                candId: firstCandId,
                title: st.stage || tx('Рендер портрета анкеты [1/3]', 'Rendering dossier portrait [1/3]'),
                detail: st.detail || tx('Отправка запроса в генератор изображений...', 'Sending request to image generator...'),
                quip: quipPool[qIdx],
                elapsedSec: sec,
                step,
                minimized: Boolean(st.minimizedByDefault ? !st.userExpanded : state.artVisualizerMinimized),
                cancellable: true,
                cancelRequested: false,
                stopAct: 'stop-cand-art',
                minimizeAct: 'minimize-art-vis',
                expandAct: 'expand-art-vis',
            };
        }
    }

    return null;
}

export function renderLoadingOverlay() {
    const task = getUnifiedActiveTask();
    if (!task || task.minimized) return '';
    const secUnit = tx('с', 's');

    return `
    <div class="nmf-loading-overlay" id="nmf-unified-overlay">
        <div class="nmf-pc-win">
            <div class="nmf-pc-titlebar">
                <span class="nmf-pc-title-text">
                    <span id="nmf-live-stage">${esc(task.title)}</span> · <span id="nmf-live-timer">${task.elapsedSec}${secUnit}</span>
                </span>
                <div class="nmf-pc-win-btns">
                    <button type="button" class="nmf-pc-win-btn" data-act="${task.minimizeAct}" title="${esc(tx('Свернуть в фон', 'Minimize to background'))}">
                        ${NMF_ICONS.minus}
                    </button>
                    <button type="button" class="nmf-pc-win-btn nmf-pc-close" data-act="${task.stopAct}" title="${esc(task.cancellable ? tx('Отменить задачу', 'Cancel task') : tx('Идёт сохранение файла', 'Saving file'))}" ${!task.cancellable || task.cancelRequested ? 'disabled' : ''}>
                        ${NMF_ICONS.close}
                    </button>
                </div>
            </div>
            <div class="nmf-pc-body">
                <div class="nmf-single-spinner">
                    ${task.kind === 'busy' ? NMF_ICONS.spark : NMF_ICONS.image}
                </div>
                ${task.quip ? `<div class="nmf-loading-quip" id="nmf-live-quip">${esc(task.quip)}</div>` : ''}
            </div>
        </div>
    </div>`;
}

export function renderBackgroundBusyStrip() {
    const cfg = getSettings();
    const copy = getThemeUnpackCopy(cfg.theme);
    const task = getUnifiedActiveTask();
    if (task && task.minimized) {
        return `
        <div class="nmf-telemetry-dock" id="nmf-unified-dock">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;font-size:11px;font-family:var(--nmf-font-mono)">
                <div class="nmf-diamond-ping"></div>
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                    <strong style="color:var(--nmf-accent)" id="nmf-dock-stage">${esc(task.title)}</strong>
                    · <span id="nmf-mini-timer">${task.elapsedSec}</span>${esc(tx('с', 's'))}
                </span>
            </div>
            <div class="nmf-btn-row" style="flex-shrink:0">
                ${!state.altarFusionBusy ? `<button type="button" class="nmf-chip" data-act="${task.expandAct}">${esc(tx('Шторка', 'Expand'))}</button>` : ''}
                ${task.cancellable
                    ? `<button type="button" class="nmf-chip nmf-ban" data-act="${task.stopAct}" ${task.cancelRequested ? 'disabled' : ''}>${NMF_ICONS.close}</button>`
                    : `<span class="nmf-chip">${esc(tx('Запись', 'Saving'))}</span>`}
            </div>
            <div class="nmf-telemetry-dock-bar"></div>
        </div>`;
    }

    if (state.pendingWishReveal && !state.wishRevealState) {
        return `
        <div class="nmf-telemetry-dock" style="border-bottom-color:#f5c25b;background:rgba(245,194,91,0.10)">
            <div style="display:flex;align-items:center;gap:7px;min-width:0;font-size:11.5px;font-weight:700;color:#f5c25b">
                ${NMF_ICONS.primogem}
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(copy.stageGachaTitle)}</span>
            </div>
            <button type="button" class="nmf-hcard-btn nmf-on" style="height:27px;font-size:11px" data-act="open-pending-wish-stage">
                ${NMF_ICONS.unbox} ${esc(copy.gachaBtn)}
            </button>
        </div>`;
    }

    if (state.pendingMatchReveal && !state.matchRevealState) {
        return `
        <div class="nmf-telemetry-dock" style="border-bottom-color:var(--nmf-accent)">
            <div style="display:flex;align-items:center;gap:7px;min-width:0;font-size:11.5px;font-weight:700;color:var(--nmf-accent)">
                ${NMF_ICONS.heart}
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(copy.stageMatchTitle)}</span>
            </div>
            <button type="button" class="nmf-hcard-btn nmf-on" style="height:27px;font-size:11px" data-act="open-pending-match-stage">
                ${NMF_ICONS.unbox} ${esc(copy.matchBtn)}
            </button>
        </div>`;
    }

    return '';
}

export function syncUnifiedVisualizerDom() {
    if (typeof document === 'undefined') return;
    const task = getUnifiedActiveTask();
    if (!task) return;
    const secUnit = tx('с', 's');
    const timerEl = document.getElementById('nmf-live-timer');
    if (timerEl) timerEl.textContent = `${task.elapsedSec}${secUnit}`;
    const stageEl = document.getElementById('nmf-live-stage');
    if (stageEl) stageEl.textContent = task.title;
    const quipEl = document.getElementById('nmf-live-quip');
    if (quipEl && task.quip) quipEl.textContent = task.quip;

    const miniTimer = document.getElementById('nmf-mini-timer');
    if (miniTimer) miniTimer.textContent = String(task.elapsedSec);
    const dockStage = document.getElementById('nmf-dock-stage');
    if (dockStage) dockStage.textContent = task.title;
}

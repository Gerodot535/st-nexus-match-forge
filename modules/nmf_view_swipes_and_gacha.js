import {
    NMF_ICONS,
} from './nmf_themes_and_icons.js?v=1.0.0-beta.2-mxt87kwh';
import {
    hasPhraseInCommaField,
    splitCommaFieldItems,
} from './nmf_tags_and_presets.js?v=1.0.0-beta.2-mxt87kwh';
import {
    isEn,
    tx,
    getThemeUnpackCopy,
    getRarityLabel,
} from './nmf_i18n.js?v=1.0.0-beta.2-mxt87kwh';
import {
    SACRIFICE_FAIL_CHANCE_OPTIONS,
    GACHA_LUCK_OPTIONS,
    GACHA_TARGET_OPTIONS,
    RATING_OPTIONS,
    USER_GENDER_OPTIONS,
    TARGET_GENDER_OPTIONS,
    getThemedSacrificeWarning,
    normalizeGachaWishPrefs,
    resolveUserLanguageSpec,
    resolveCardLanguageSpec,
    resolveGenderSummary,
    isWorldOrRpgMode,
    createDefaultSession,
    parseGachaPlusTags,
    computeSacrificeWishGain,
} from './nmf_templates_and_prompts.js?v=1.0.0-beta.2-mxt87kwh';
import {
    getSupportedAspectRatiosForImageConfig,
    coerceAspectToSupported,
    detectImageExtensions,
} from './nmf_card_io_and_art.js?v=1.0.0-beta.2-mxt87kwh';
import {
    resolveEntityDisplayUrl,
} from './nmf_media_vault.js?v=1.0.0-beta.2-mxt87kwh';
import {
    REVEAL_ASSET_URLS,
    state,
    esc,
    safeImgSrc,
    parseCleanQuote,
    getSettings,
    RARITY_COLOR_PALETTE,
    consumeFreshArtClass,
    isArtWaitingToOpen,
    renderSealedArtVeilHtml,
    renderTagAssistBoxHtml,
    renderStudioRoomBar,
    renderPromptRefineBox,
    resolveDisplayOrCoverSpec,
    resolveLiveSourceEntityForConcept,
    findLinkedConceptForCandidate,
    renderConceptContinuationHtml,
    helpBtn,
    resolveEntityFromPoolRef,
    renderStarsRowHtml,
    formatRemainingMs,
    syncGachaWallClockCooldown,
    renderExpandableTextareaHtml,
} from './nmf_core_state.js?v=1.0.0-beta.2-mxt87kwh';
import {
    renderArtSyncTogglesBlock,
    isSessionStoryQuestionnaireFilled,
    consolidateLegacyStoryIntakeFields,
    consolidateLegacyGachaBans,
    renderStoryDynamicFieldHtml,
} from './nmf_view_home_and_art.js?v=1.0.0-beta.2-mxt87kwh';

export function renderFilterSummaryBanner(sess) {
    const it = sess.intake;
    const effectiveOriginKey = it.originType || 'oc';
    const originShort = {
        oc: 'Персонаж OC',
        canon: 'Канон',
        fandom_au: 'Фандом AU',
        fandom_oc: 'OC в Фандоме',
        duo_group: '2–3 Персонажа',
        artifact_object: 'Предмет / Реликвия',
        world_sandbox: 'Мир-Песочница',
        rpg_gm: 'РПГ-Мастер',
    }[effectiveOriginKey] || 'OC';
    const styleShort = {
        fanfic: 'Фанфик-проза',
        classic_rp: 'РП *звёздочки*',
        manhwa: 'Манхва-ритм',
        rpg_hud: 'РПГ-хроника',
        preserve: 'Стиль оригинала',
        custom: 'Свой стиль',
    }[it.greetingStyle || 'fanfic'] || 'Фанфик';
    const genreSample = (it.genres || []).slice(0, 2);
    const { userSpec, targetSpec } = resolveGenderSummary(it);
    const cardLangShort = resolveCardLanguageSpec(it).shortLabel;
    const userLangShort = resolveUserLanguageSpec(it).shortLabel;
    const langTagLabel = userLangShort === cardLangShort
        ? cardLangShort.slice(0, 16)
        : `${userLangShort.slice(0, 8)} -> ${cardLangShort.slice(0, 10)}`;
    const genderShort = (userSpec || targetSpec)
        ? `${userSpec ? `Я: ${userSpec.split(' ')[0].slice(0, 12)}` : 'Я: *'} -> ${targetSpec ? targetSpec.split(' ')[0].slice(0, 12) : '*'}`
        : '';

    return `
    <div class="nmf-filter-banner">
        <div class="nmf-filter-tags">
            <span class="nmf-mini-tag" style="border-color:var(--nmf-accent);color:var(--nmf-accent)">${esc(originShort)}</span>
            <span class="nmf-mini-tag">${esc(it.rating.toUpperCase())}</span>
            ${genderShort ? `<span class="nmf-mini-tag">${esc(genderShort)}</span>` : ''}
            <span class="nmf-mini-tag">${esc(langTagLabel)}</span>
            <span class="nmf-mini-tag">${esc(styleShort)}</span>
            ${it.settingEra ? `<span class="nmf-mini-tag">${esc(it.settingEra.slice(0, 20))}</span>` : ''}
            ${genreSample.map((g) => `<span class="nmf-mini-tag">${esc(g)}</span>`).join('')}
        </div>
        <button type="button" class="nmf-btn-secondary" style="height:26px;padding:0 8px;font-size:10.5px;flex-shrink:0" data-act="open-intake-sheet">
            ${NMF_ICONS.sliders} ${esc(tx('Сюжетная анкета', 'Story Questionnaire'))}
        </button>
    </div>`;
}

export function renderGachaFilterBanner(sess) {
    consolidateLegacyGachaBans(sess);
    const it = sess.intake;
    const wp = normalizeGachaWishPrefs(sess.gacha?.wishPrefs);
    const targetShort = {
        oc: 'Гача: OC по тегам',
        fandom_oc: 'Гача: OC в фандоме',
        canon_au: 'Гача: Канон / AU',
        duo_group: 'Гача: 2–3 героя',
        artifact: 'Гача: Артефакт',
        world_rpg: 'Гача: Мир / РПГ',
    }[wp.targetType] || 'Гача: OC по тегам';
    const genderLabel = TARGET_GENDER_OPTIONS.find((g) => g.id === wp.targetGender)?.label?.split(' ')[0] || 'Любой';
    const cardLangShort = resolveCardLanguageSpec(it).shortLabel;
    const userLangShort = resolveUserLanguageSpec(it).shortLabel;
    const langTagLabel = userLangShort === cardLangShort
        ? cardLangShort.slice(0, 16)
        : `${userLangShort.slice(0, 8)} -> ${cardLangShort.slice(0, 10)}`;

    return `
    <div class="nmf-filter-banner">
        <div class="nmf-filter-tags">
            <span class="nmf-mini-tag" style="border-color:var(--nmf-accent);color:var(--nmf-accent)">${esc(targetShort)}</span>
            <span class="nmf-mini-tag">${esc((wp.rating || 'mature').toUpperCase())}</span>
            <span class="nmf-mini-tag">Пол: ${esc(wp.targetGender === 'custom' ? (wp.targetGenderCustom || 'Свой').slice(0, 12) : genderLabel)}</span>
            <span class="nmf-mini-tag">${esc(langTagLabel)}</span>
            ${wp.fandomOrWorld.trim() ? `<span class="nmf-mini-tag">${esc(wp.fandomOrWorld.trim().slice(0, 20))}</span>` : ''}
        </div>
        <button type="button" class="nmf-btn-secondary" style="height:26px;padding:0 8px;font-size:10.5px;flex-shrink:0" data-act="open-gacha-prefs">
            ${NMF_ICONS.sliders} Пожелания Гачи
        </button>
    </div>`;
}

export function renderGachaPrefsSheetModal(sess) {
    if (!state.gachaPrefsOpen) return '';
    if (!sess.gacha) sess.gacha = createDefaultSession(1).gacha;
    consolidateLegacyGachaBans(sess);
    sess.gacha.wishPrefs = normalizeGachaWishPrefs(sess.gacha.wishPrefs);
    const wp = sess.gacha.wishPrefs;
    const ratingObj = RATING_OPTIONS.find((r) => r.id === wp.rating) || RATING_OPTIONS[1];

    return `
    <div class="nmf-sheet-backdrop" id="nmf-gacha-prefs-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent);display:flex;align-items:center;gap:6px">
                    ${NMF_ICONS.primogem} <span>${esc(tx('Анкета Призыва · Только для Гачи', 'Summon Questionnaire · Gacha Only'))}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-gacha-prefs">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                <div class="nmf-panel">
                    <div class="nmf-warn-box" style="font-size:11.5px">
                        ${NMF_ICONS.primogem}
                        <span>${tx(
                            'Эта анкета работает <strong>строго только для Гачи</strong> и никогда не смешивается с Главной анкетой. <strong>Совет:</strong> вы можете оставить её пустой для максимальной рандомизации по вашим «+» тегам!',
                            'This sheet applies <strong>strictly to Gacha only</strong> and never mixes with your Main Questionnaire. <strong>Tip:</strong> leave fields blank for maximum randomization from your "+" tags!',
                        )}</span>
                    </div>

                    <details class="nmf-spoiler" data-gacha-core-spoiler="1" ${state.gachaCoreSpoilerOpen ? 'open' : ''}>
                        <summary>
                            <span>${esc(tx('Кого призываем, пол и рейтинг', 'Summon Target, Gender & Rating'))} · <strong style="color:var(--nmf-accent);font-weight:600">${esc(wp.targetType || 'oc')} · ${esc((wp.rating || 'mature').toUpperCase())}</strong></span>
                            ${NMF_ICONS.chevronDown}
                        </summary>
                        <div class="nmf-spoiler-body">
                            <div class="nmf-field">
                                <label class="nmf-label">${esc(tx('Кого призываем в Баннере?', 'Who are we summoning in the Banner?'))}</label>
                                <select class="nmf-select" data-gacha-pref="targetType" ${sess.frozen ? 'disabled' : ''}>
                                    ${GACHA_TARGET_OPTIONS.map((opt) => `<option value="${esc(opt.id)}" ${wp.targetType === opt.id ? 'selected' : ''}>${esc(opt.label)}</option>`).join('')}
                                </select>
                            </div>

                            <div class="nmf-grid-2-compact">
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Ваш пол (Игрок)', 'Your Gender (Player)'))}</label>
                                    <select class="nmf-select" data-gacha-pref="userGender" ${sess.frozen ? 'disabled' : ''}>
                                        ${USER_GENDER_OPTIONS.map((g) => `<option value="${g.id}" ${(wp.userGender || 'any') === g.id ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
                                    </select>
                                    ${wp.userGender === 'custom' ? `<input type="text" class="nmf-input" style="margin-top:4px!important" data-gacha-pref="userGenderCustom" value="${esc(wp.userGenderCustom || '')}" placeholder="${esc(tx('Свой вариант...', 'Type custom gender...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                                </div>
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Пол в Призыве', 'Summoned Gender'))}</label>
                                    <select class="nmf-select" data-gacha-pref="targetGender" ${sess.frozen ? 'disabled' : ''}>
                                        ${TARGET_GENDER_OPTIONS.map((g) => `<option value="${g.id}" ${(wp.targetGender || 'any') === g.id ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
                                    </select>
                                    ${wp.targetGender === 'custom' ? `<input type="text" class="nmf-input" style="margin-top:4px!important" data-gacha-pref="targetGenderCustom" value="${esc(wp.targetGenderCustom || '')}" placeholder="${esc(tx('Свой вариант...', 'Type custom gender...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                                </div>
                            </div>

                            ${wp.targetType !== 'world_rpg' && wp.targetType !== 'artifact' ? `
                            <div class="nmf-grid-2-compact">
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Ваш возраст (Игрок)', 'Your Age (Player)'))}</label>
                                    <input type="text" class="nmf-input" data-gacha-pref="userAge" value="${esc(wp.userAge || '')}" placeholder="${esc(tx('Любой (напр. 23, 25–30)', 'Any (e.g. 23, 25-30)'))}" ${sess.frozen ? 'disabled' : ''}/>
                                </div>
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Возраст в Призыве', 'Summoned Age'))}</label>
                                    <input type="text" class="nmf-input" data-gacha-pref="targetAge" value="${esc(wp.targetAge || '')}" placeholder="${esc(tx('Любой (напр. 24, 20–28)', 'Any (e.g. 24, 20-28)'))}" ${sess.frozen ? 'disabled' : ''}/>
                                </div>
                            </div>` : ''}

                            <div class="nmf-field">
                                <label class="nmf-label">${esc(tx('Рейтинг Гачи', 'Gacha Rating'))}</label>
                                <select class="nmf-select" data-gacha-pref="rating" ${sess.frozen ? 'disabled' : ''}>
                                    ${RATING_OPTIONS.map((r) => `<option value="${r.id}" ${wp.rating === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
                                </select>
                            </div>

                            ${ratingObj?.warn ? `
                            <div class="nmf-warn-box" style="font-size:11px">
                                ${NMF_ICONS.warn}
                                <span>${esc(ratingObj.warn)}</span>
                            </div>` : ''}

                            ${renderStoryDynamicFieldHtml(sess, getSettings(), { scope: 'gacha' })}
                        </div>
                    </details>

                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Вселенная / Сеттинг для Гачи (необязательно)', 'Universe / Setting for Gacha (Optional)'))}</label>
                        ${renderExpandableTextareaHtml({
                            dataAttr: 'data-gacha-pref="fandomOrWorld"',
                            value: wp.fandomOrWorld || '',
                            placeholder: tx('Пусто = любой мир чисто по вашим «+» тегам, либо опишите сеттинг...', 'Blank = any setting from your "+" tags, or describe setting...'),
                            minHeight: 54,
                            disabled: sess.frozen,
                            fsKind: 'gachaPref',
                            fsField: 'fandomOrWorld',
                            fsTitle: tx('Вселенная / Сеттинг для Гачи', 'Universe / Setting for Gacha'),
                        })}
                        ${renderTagAssistBoxHtml({
                            targetKey: 'gachaPref_fandomOrWorld',
                            category: 'setting',
                            currentValue: wp.fandomOrWorld || '',
                            separator: ', ',
                            sess,
                            cfg: getSettings(),
                            collapsible: true,
                            spoilerLabelRu: 'Подборка сеттингов и эпох (380+)',
                            spoilerLabelEn: 'Setting & Era Ideas (380+)',
                        })}
                    </div>

                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Особые пожелания к призыву (необязательно)', 'Special Summon Wishes (Optional)'))}</label>
                        ${renderExpandableTextareaHtml({
                            dataAttr: 'data-gacha-pref="wishesNote"',
                            value: wp.wishesNote || '',
                            placeholder: tx('Оставьте пустым для максимальной рандомизации или опишите желаемый вайб...', 'Leave blank for higher randomization or add desired vibe/details...'),
                            minHeight: 68,
                            disabled: sess.frozen,
                            fsKind: 'gachaPref',
                            fsField: 'wishesNote',
                            fsTitle: tx('Особые пожелания к призыву Гачи', 'Special Gacha Summon Wishes'),
                        })}
                    </div>

                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Запреты Баннера (чего точно НЕ должно выпасть)', 'Banner Hard Bans (strictly avoid)'))}</label>
                        ${renderExpandableTextareaHtml({
                            dataAttr: 'data-gacha-pref="hardBans"',
                            value: wp.hardBans || '',
                            placeholder: tx('Напишите своими словами или тегами всё, что исключить в Гаче...', 'Write in free text or tags items to exclude in Gacha...'),
                            minHeight: 52,
                            disabled: sess.frozen,
                            fsKind: 'gachaPref',
                            fsField: 'hardBans',
                            fsTitle: tx('Запреты Баннера Гачи', 'Gacha Banner Hard Bans'),
                        })}
                        ${renderTagAssistBoxHtml({
                            targetKey: 'gachaPref_hardBans',
                            category: 'ban',
                            currentValue: wp.hardBans || '',
                            separator: ', ',
                            sess,
                            cfg: getSettings(),
                            collapsible: true,
                            spoilerLabelRu: 'Подборка стоп-слов для Баннера',
                            spoilerLabelEn: 'Common Banner Ban Ideas',
                        })}
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot" style="justify-content:space-between;gap:8px">
                <button type="button" class="nmf-btn-secondary nmf-btn-danger" data-act="clear-gacha-prefs" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Очистить (Макс. рандом)', 'Clear (Max Random)'))}</button>
                <button type="button" class="nmf-btn-primary" style="flex:1" data-act="close-gacha-prefs">${esc(tx('Сохранить', 'Save'))}</button>
            </div>
        </div>
    </div>`;
}




export function renderCandidateDossierModal(sess) {
    const ref = state.viewingCandRef;
    if (!ref) return '';
    const rawCand = resolveEntityFromPoolRef(sess, ref.pool, ref.idx);
    if (!rawCand) {
        state.viewingCandRef = null;
        return '';
    }
    const isConceptPool = ref.pool === 'concept_collection';
    const isPhotoPool = ref.pool === 'photo_collection';
    const liveSrc = isConceptPool ? resolveLiveSourceEntityForConcept(sess, rawCand) : null;
    const cand = liveSrc || rawCand;
    const linkedConcept = findLinkedConceptForCandidate(sess, ref.pool, rawCand);
    const conceptContinuationHtml = renderConceptContinuationHtml(linkedConcept);

    const cfg = getSettings();
    const canArt = !isConceptPool && !isPhotoPool && detectImageExtensions().hasAny && cfg.imageSource !== 'off';
    const heroImgUrl = safeImgSrc(resolveEntityDisplayUrl(cand))
        || (isConceptPool ? safeImgSrc(resolveEntityDisplayUrl(rawCand.anchorPhoto)) || safeImgSrc(resolveEntityDisplayUrl(rawCand)) : '');
    const isLoading = state.loadingArtIds.has(cand.id);
    const artErrText = state.artErrors.get(cand.id) || '';
    const isGacha = ref.pool === 'gacha_collection' || Boolean(cand.stars);
    const isPassed = ref.pool === 'passed';
    const blitzSource = isConceptPool ? 'concept' : (isPhotoPool ? 'photo' : (isGacha ? 'gacha' : 'tinder'));
    const blitzRef = isConceptPool
        ? `concept:${rawCand.id}`
        : (isPhotoPool ? `photo:${rawCand.id}` : (ref.pool === 'gacha_collection' || String(cand.id || '').startsWith('gacha_') ? `gacha:${cand.id}` : `liked:${cand.id}`));
    const conceptLinkRef = isConceptPool ? (rawCand.sourceRef || '__none__') : blitzRef;
    const hasBioFields = Boolean(cand.pitch || cand.quote || cand.appearance || (cand.tags && cand.tags.length));

    return `
    <div class="nmf-sheet-backdrop" id="nmf-cand-dossier-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                    Анкета персонажа · ${esc(cand.name)}
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-cand-dossier" title="Закрыть">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                <div class="nmf-swipe-card" style="border-color:var(--nmf-border-active)">
                    ${(() => {
                        const fSpec = resolveDisplayOrCoverSpec(cand, heroImgUrl, isLoading, artErrText);
                        const sealedArt = fSpec.isReal && isArtWaitingToOpen(cand.id);
                        return `
                    <div class="nmf-hero-visual ${fSpec.src ? 'nmf-has-photo' : 'nmf-rendering-stage'} ${(fSpec.isReal && !sealedArt) ? 'nmf-tappable-photo' : ''}${fSpec.croppedCls}" style="${fSpec.croppedStyle}${fSpec.src ? '' : 'min-height:210px'}" data-act="${(fSpec.isReal && !sealedArt) ? (isConceptPool || isPhotoPool ? 'open-raw-lightbox' : 'open-cand-lightbox') : ''}" data-src="${esc(fSpec.src)}" data-title="${esc(cand.name)}" data-pool="${esc(ref.pool)}" data-idx="${ref.idx}">
                        ${fSpec.src ? `<img class="nmf-hero-photo${fSpec.isReal ? consumeFreshArtClass(cand.id) : ''}" src="${esc(fSpec.src)}" alt="${esc(cand.name)}"/>` : `<div style="font-family:var(--nmf-font-mono);font-size:11px;color:var(--nmf-accent)">${esc(tx('РЕНДЕР АРТА...', 'RENDERING ART...'))}</div>`}
                        ${fSpec.isReal ? renderSealedArtVeilHtml(cand.id) : ''}
                        <div class="nmf-hero-topbadges">
                            ${isGacha
                                ? `<span class="nmf-star-pill">${renderStarsRowHtml(cand.stars || 3)}</span>`
                                : (isPhotoPool
                                    ? `<span class="nmf-match-badge">${esc(tx('ПО ФОТО', 'FROM PHOTO'))}</span>`
                                    : `<span class="nmf-match-badge">${Number(cand.compatibility) || 92}% MATCH</span>`)}
                            ${(!isConceptPool && !isPhotoPool) ? `
                            <div class="nmf-hero-art-menu-wrap">
                                ${isLoading ? `<button type="button" class="nmf-art-chip-btn" style="border-color:#ff6b86;color:#ff8fa0" data-act="stop-cand-art" data-id="${esc(cand.id)}">${esc(tx('Стоп', 'Stop'))}</button>` : ''}
                                <button type="button" class="nmf-hero-art-trigger" data-act="toggle-art-overlay-menu" data-menu-key="dossier_${esc(cand.id)}" title="${esc(tx('Действия с портретом', 'Portrait actions'))}">
                                    ${NMF_ICONS.moreDots}
                                </button>
                                ${state.openArtMenuKey === `dossier_${cand.id}` ? `
                                <div class="nmf-hero-art-dropdown">
                                    ${canArt && !isLoading ? `<button type="button" class="nmf-hero-art-item" data-act="gen-dossier-art" data-pool="${esc(ref.pool)}" data-idx="${ref.idx}">${NMF_ICONS.image} <span>${esc(fSpec.isReal ? tx('Переснять арт', 'Regenerate Art') : tx('Сделать арт', 'Generate Art'))}</span></button>` : ''}
                                    <button type="button" class="nmf-hero-art-item" data-act="trigger-cand-upload" data-pool="${esc(ref.pool)}" data-idx="${ref.idx}">${NMF_ICONS.upload} <span>${esc(tx('Загрузить своё фото', 'Upload Own Photo'))}</span></button>
                                    ${fSpec.isReal ? `<button type="button" class="nmf-hero-art-item" data-act="open-crop-cand" data-pool="${esc(ref.pool)}" data-idx="${ref.idx}">${NMF_ICONS.crop} <span>${esc(tx('Кадрировать', 'Crop Photo'))}</span></button>` : ''}
                                    ${fSpec.isReal ? `<button type="button" class="nmf-hero-art-item ${state.useAttachedPhotoAsRef ? 'nmf-active' : ''}" data-act="toggle-attached-photo-as-ref">${NMF_ICONS.refFrame} <span>${esc(state.useAttachedPhotoAsRef ? tx('Фото = Реф (вкл.)', 'Photo as Ref (ON)') : tx('Использовать как Реф', 'Use Photo as Ref'))}</span></button>` : ''}
                                </div>` : ''}
                            </div>` : ''}
                        </div>`;
                    })()}
                        <div class="nmf-hero-scrim">
                            ${cand.epithet ? `<div style="font-family:var(--nmf-font-mono);font-size:10px;text-transform:uppercase;letter-spacing:0.8px;color:${cand.stars >= 5 ? '#f5c25b' : 'var(--nmf-accent-2)'}">${esc(cand.epithet)}</div>` : ''}
                            <div class="nmf-hero-name">${esc(cand.name)}</div>
                        </div>
                    </div>

                    <div class="nmf-profile-body">
                        ${cand.archetype ? `<div class="nmf-hero-arch">${esc(cand.archetype)}</div>` : ''}
                        ${(!isLoading && artErrText) ? `
                        <div class="nmf-warn-box" style="border-color:#ff5c77;font-size:11px">
                            ${NMF_ICONS.warn}
                            <span><strong>Сбой арта:</strong> ${esc(artErrText)}</span>
                        </div>` : ''}
                        ${cand.quote ? `<div class="nmf-profile-quote">«${esc(parseCleanQuote(cand.quote))}»</div>` : ''}
                        ${(cand.pitch || !isConceptPool || hasBioFields) ? `<div class="nmf-profile-bio" style="white-space:pre-line">${esc(cand.pitch || (isPhotoPool ? (cand.cardDraft?.description || '') : 'Описание пока не заполнено.'))}</div>` : ''}
                        ${cand.appearance ? `
                        <div class="nmf-panel-sub" style="display:flex;flex-direction:column;gap:4px">
                            <span class="nmf-label">Внешность и детали образа</span>
                            <div style="font-size:12.5px;line-height:1.48;color:var(--nmf-text-muted);white-space:pre-line">${esc(cand.appearance)}</div>
                        </div>` : ''}
                        ${(cand.tags && cand.tags.length > 0) ? `
                        <div class="nmf-chip-wrap">
                            ${(cand.tags || []).map((t) => `<span class="nmf-mini-tag">${esc(t)}</span>`).join('')}
                        </div>` : ''}
                        ${canArt ? renderPromptRefineBox('dossier', state.busy || isLoading) : ''}
                        ${conceptContinuationHtml}
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
                <div class="nmf-btn-row">
                    ${isConceptPool
                        ? `<button type="button" class="nmf-btn-secondary" style="min-height:36px;height:36px;padding:0 10px;white-space:nowrap" data-act="open-concept-vault-item" data-idx="${ref.idx}">${NMF_ICONS.editSmall} ${esc(tx('Концепт', 'Edit Concept'))}</button>`
                        : (!isPhotoPool ? `<button type="button" class="nmf-btn-secondary" style="min-height:36px;height:36px;padding:0 10px;white-space:nowrap" data-act="edit-cand" data-pool="${esc(ref.pool)}" data-idx="${ref.idx}">${NMF_ICONS.editSmall} Править</button>` : '')}
                    ${(ref.pool === 'gacha_collection' && cand.fusedFromNames?.length) ? `<button type="button" class="nmf-btn-secondary" style="min-height:36px;height:36px;padding:0 10px;white-space:nowrap" data-act="regen-altar-char" data-id="${esc(cand.id)}" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.rework} ${esc(tx('Заново', 'Regen'))}</button>` : ''}
                    ${!isPassed ? `<button type="button" class="nmf-btn-secondary" style="min-height:36px;height:36px;padding:0 10px;white-space:nowrap" data-act="send-cand-to-blitz" data-source="${esc(blitzSource)}" data-ref="${esc(linkedConcept ? `concept:${linkedConcept.id}` : blitzRef)}">${NMF_ICONS.blitz} В Блиц</button>` : ''}
                    ${(!isPassed && !isConceptPool) ? `<button type="button" class="nmf-btn-secondary" style="min-height:36px;height:36px;padding:0 10px;white-space:nowrap" data-act="send-cand-to-concept" data-ref="${esc(conceptLinkRef)}">${NMF_ICONS.conceptBoard} Концепт</button>` : ''}
                </div>
                ${(isPhotoPool && rawCand?.cardDraft) ? `
                <span style="font-size:11.5px;color:var(--nmf-text-muted);padding:0 6px">${esc(tx('Анкета создана в Хранилище', 'Profile saved in Collection'))}</span>` : `
                <button type="button" class="nmf-btn-primary" style="flex:1;min-width:120px;min-height:36px;height:36px;padding:0 12px;white-space:nowrap" data-act="expand-from-dossier" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.spark} Собрать V2
                </button>`}
            </div>
        </div>
    </div>`;
}


export function renderSacrificeConfirmModal() {
    const pending = state.pendingSacrifice;
    if (!pending) return '';
    const cfg = getSettings();
    const lore = getThemedSacrificeWarning(cfg.theme, pending.name, pending.wishGain);

    return `
    <div class="nmf-sheet-backdrop" id="nmf-sacrifice-ritual-backdrop" style="align-items:center;justify-content:center;padding:16px">
        <div class="nmf-modal-card-panel" style="width:min(100%,410px);border:1.5px solid #e63950;border-top:3px solid #e63950;border-radius:var(--nmf-radius);box-shadow:0 22px 60px rgba(0,0,0,0.9);display:flex;flex-direction:column;gap:10px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--nmf-border);padding-bottom:8px">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:#ff6b86;display:flex;align-items:center;gap:7px">
                    ${NMF_ICONS.sacrifice} <span>${esc(lore.title)}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" style="height:26px;width:26px" data-act="cancel-sacrifice-ritual">${NMF_ICONS.close}</button>
            </div>

            <div style="font-size:13px;line-height:1.52;color:var(--nmf-text);font-style:italic;padding:8px 10px;background:rgba(230,57,80,0.08);border-left:3px solid #e63950;border-radius:4px">
                ${esc(lore.body)}
            </div>

            <div class="nmf-warn-box" style="border-color:#e63950;font-size:11.5px">
                ${NMF_ICONS.warn}
                <span>${tx(
                    `<strong>Необратимый ритуал:</strong> карточка «${esc(pending.name)}» навсегда уничтожается из Коллекции без архива «Мимо» и без возможности восстановления.${cfg.gachaSacrificeFailEnabled ? ` <strong>Внимание: включён риск провала Жертвы (${cfg.gachaSacrificeFailChance}%) — Алтарь может поглотить карту и дать 0 Молитв!</strong>` : ` Вы получите <strong>+${lore.wishGain} Молитв</strong> (${pending.stars} зв.).`}`,
                    `<strong>Irreversible ritual:</strong> "${esc(pending.name)}" will be permanently destroyed from your Collection with no archive or recovery.${cfg.gachaSacrificeFailEnabled ? ` <strong>Warning: Sacrifice Failure Risk (${cfg.gachaSacrificeFailChance}%) is active — the Altar may devour the card for 0 Prayers!</strong>` : ` You will receive <strong>+${lore.wishGain} Prayers</strong> (${pending.stars} stars).`}`,
                )}</span>
            </div>

            <div class="nmf-btn-row" style="justify-content:space-between;margin-top:2px">
                <button type="button" class="nmf-btn-secondary" data-act="cancel-sacrifice-ritual">${esc(tx('Пощадить', 'Spare'))}</button>
                <button type="button" class="nmf-btn-primary" style="flex:1;background:#e63950;color:#fff" data-act="confirm-sacrifice-ritual">
                    ${NMF_ICONS.sacrifice} ${esc(tx(`Принести жертву (+${lore.wishGain} Молитв)`, `Sacrifice (+${lore.wishGain} Prayers)`))}
                </button>
            </div>
        </div>
    </div>`;
}


export function renderCandidateEditModal(sess) {
    const ref = state.editingCandRef;
    if (!ref) return '';
    const cand = resolveEntityFromPoolRef(sess, ref.pool, ref.idx);
    if (!cand) {
        state.editingCandRef = null;
        return '';
    }

    return `
    <div class="nmf-sheet-backdrop" id="nmf-cand-edit-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent)">
                    Редактирование превью · ${esc(cand.name)}
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-cand-edit">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                <div class="nmf-panel">
                    <div class="nmf-field">
                        <label class="nmf-label">Имя и возраст / Название мира</label>
                        <input type="text" class="nmf-input" id="nmf-ce-name" value="${esc(cand.name)}"/>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Архетип / Подзаголовок</label>
                        <textarea class="nmf-textarea" style="min-height:62px" id="nmf-ce-arch">${esc(cand.archetype || '')}</textarea>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Описание / Завязка (можно переписать под себя)</label>
                        <textarea class="nmf-textarea" style="min-height:100px" id="nmf-ce-pitch">${esc(cand.pitch || '')}</textarea>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Внешность / Атмосфера</label>
                        <textarea class="nmf-textarea" style="min-height:72px" id="nmf-ce-looks">${esc(cand.appearance || '')}</textarea>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Цитата / Эпиграф</label>
                        <input type="text" class="nmf-input" id="nmf-ce-quote" value="${esc(cand.quote || '')}"/>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Теги (через запятую)</label>
                        <input type="text" class="nmf-input" id="nmf-ce-tags" value="${esc((cand.tags || []).join(', '))}"/>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Промпт для генерации арта (EN)</label>
                        <textarea class="nmf-textarea" style="min-height:66px" id="nmf-ce-img">${esc(cand.imagePrompt || '')}</textarea>
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot" style="justify-content:space-between;flex-wrap:wrap">
                ${ref.pool === 'passed' ? `
                <button type="button" class="nmf-btn-secondary" data-act="save-cand-and-restore">
                    ${NMF_ICONS.undo} Сохранить и вернуть в Свайпы
                </button>` : '<span></span>'}
                <div class="nmf-btn-row">
                    <button type="button" class="nmf-btn-secondary" data-act="save-cand-edit">Сохранить</button>
                    <button type="button" class="nmf-btn-primary" data-act="save-cand-and-build">${NMF_ICONS.spark} Сразу собрать Чара</button>
                </div>
            </div>
        </div>
    </div>`;
}


export function renderGachaSummonSubScreen(sess) {
    const cfg = getSettings();
    const gc = sess.gacha || (sess.gacha = createDefaultSession(1).gacha);
    consolidateLegacyGachaBans(sess);
    const walletInfo = syncGachaWallClockCooldown(sess, cfg);
    const { coolingDown, leftMs, maxCap, freeWishesLeft, bonusWishes, totalWishes } = walletInfo;
    const plusTags = parseGachaPlusTags(gc.tagsInput);
    const spentInCycle = Math.min(maxCap, Math.max(0, maxCap - freeWishesLeft));
    const validFormula = plusTags.length >= 3 && plusTags.length <= 10;
    const canPull1 = cfg.gachaTimerEnabled === false || totalWishes >= 1;
    const canPull3 = cfg.gachaTimerEnabled === false || totalWishes >= 3;
    const colCount = (gc.collection || []).length;
    const unpackCopy = getThemeUnpackCopy(cfg.theme);
    const luckObj = GACHA_LUCK_OPTIONS.find((l) => l.id === (cfg.gachaLuckMode || 'fair')) || GACHA_LUCK_OPTIONS[0];
    const luckShort = (isEn() ? luckObj.labelEn : luckObj.label).split('(')[0].trim();

    const pipCount = Math.min(15, maxCap);
    const pipsHtml = Array.from({ length: pipCount }, (_, i) => {
        const idx = i + 1;
        const filled = Math.round((freeWishesLeft / maxCap) * pipCount) >= idx;
        const isGold = idx === pipCount;
        return `<div class="nmf-pity-pip ${filled ? 'nmf-filled' : ''} ${isGold ? 'nmf-gold' : ''}"></div>`;
    }).join('');

    const wp = normalizeGachaWishPrefs(gc.wishPrefs);
    const ratingObj = RATING_OPTIONS.find((r) => r.id === wp.rating) || RATING_OPTIONS[1];
    const hasGachaPrefsFilled = Boolean(
        wp.fandomOrWorld.trim()
        || wp.wishesNote.trim()
        || wp.hardBans.trim()
        || wp.targetType !== 'oc'
        || (wp.userGender && wp.userGender !== 'any')
        || (wp.targetGender && wp.targetGender !== 'any'),
    );
    const gDrawerOpen = Boolean(state.gachaDrawerOpen);
    const gTab = state.gachaDrawerTab === 'rules' ? 'rules' : 'wishes';
    const gachaDrawerSummary = `${hasGachaPrefsFilled ? tx('Пожелания заданы', 'Wishes set') : tx('Пустая анкета = полный рандом по тегам', 'Blank = pure tag randomness')} · ${luckShort}${gc.allowSameNames ? tx(' · Повтор имён', ' · Same Names') : ''}${cfg.gachaSacrificeFailEnabled ? ` · ${tx(`Риск жертвы ${cfg.gachaSacrificeFailChance}%`, `Sacrifice risk ${cfg.gachaSacrificeFailChance}%`)}` : ''}`;

    return `
    <!-- ATTACHED GACHA QUESTIONNAIRE & RULES DRAWER (RIGHT ABOVE SUMMONS!) -->
    <div class="nmf-mode-list" style="margin-bottom:4px">
        <div class="nmf-drawer-block">
            <button type="button" class="nmf-drawer-trigger ${gDrawerOpen ? 'nmf-open' : ''}" data-act="toggle-gacha-drawer">
                <span class="nmf-tile-icon nmf-tint-warm">${NMF_ICONS.sliders}</span>
                <span class="nmf-row-copy">
                    <strong>${esc(tx('Анкета и правила Гачи', 'Gacha Wishes & Rules'))}</strong>
                    <small>${esc(gachaDrawerSummary)}</small>
                </span>
                <span class="nmf-row-chevron ${gDrawerOpen ? 'nmf-rot' : ''}">${NMF_ICONS.chevronRight}</span>
            </button>

            ${gDrawerOpen ? `
            <div class="nmf-drawer-content">
                <div class="nmf-seg-bar">
                    <button type="button" class="nmf-seg-btn ${gTab === 'wishes' ? 'nmf-active' : ''}" data-act="set-gacha-drawer-tab" data-gtab="wishes">
                        ${esc(tx('Анкета призыва', 'Summon Wishes'))}
                    </button>
                    <button type="button" class="nmf-seg-btn ${gTab === 'rules' ? 'nmf-active' : ''}" data-act="set-gacha-drawer-tab" data-gtab="rules">
                        ${esc(tx('Правила и таймер', 'Rules & Timer'))}
                    </button>
                </div>

                ${gTab === 'wishes' ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                    <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Источник данных: только Анкета Гачи (Сюжетная анкета не участвует).', 'Data source: Gacha Questionnaire only (Main Story Questionnaire isolated).'))}</span>
                    ${helpBtn('gacha_questionnaire')}
                </div>

                <div class="nmf-sub-group">
                    <details class="nmf-spoiler" data-gacha-core-spoiler="1" ${state.gachaCoreSpoilerOpen ? 'open' : ''}>
                        <summary>
                            <span>${esc(tx('Кого призываем, пол, возраст и рейтинг', 'Summon Target, Gender, Age & Rating'))} · <strong style="color:var(--nmf-accent);font-weight:600">${esc(wp.targetType || 'oc')} · ${esc((wp.rating || 'mature').toUpperCase())}</strong></span>
                            ${NMF_ICONS.chevronDown}
                        </summary>
                        <div class="nmf-spoiler-body">
                            <div class="nmf-field">
                                <label class="nmf-label">${esc(tx('Кого призываем в Баннере', 'Who to Summon'))}</label>
                                <select class="nmf-select" data-gacha-pref="targetType" ${sess.frozen ? 'disabled' : ''}>
                                    ${GACHA_TARGET_OPTIONS.map((opt) => `<option value="${esc(opt.id)}" ${wp.targetType === opt.id ? 'selected' : ''}>${esc(opt.label)}</option>`).join('')}
                                </select>
                            </div>

                            <div class="nmf-grid-2-compact">
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Ваш пол (Игрок)', 'Your Gender'))}</label>
                                    <select class="nmf-select" data-gacha-pref="userGender" ${sess.frozen ? 'disabled' : ''}>
                                        ${USER_GENDER_OPTIONS.map((g) => `<option value="${g.id}" ${(wp.userGender || 'any') === g.id ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
                                    </select>
                                    ${wp.userGender === 'custom' ? `<input type="text" class="nmf-input" style="margin-top:4px!important" data-gacha-pref="userGenderCustom" value="${esc(wp.userGenderCustom || '')}" placeholder="${esc(tx('Свой вариант...', 'Custom...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                                </div>
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Пол героя в призыве', 'Summoned Gender'))}</label>
                                    <select class="nmf-select" data-gacha-pref="targetGender" ${sess.frozen ? 'disabled' : ''}>
                                        ${TARGET_GENDER_OPTIONS.map((g) => `<option value="${g.id}" ${(wp.targetGender || 'any') === g.id ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
                                    </select>
                                    ${wp.targetGender === 'custom' ? `<input type="text" class="nmf-input" style="margin-top:4px!important" data-gacha-pref="targetGenderCustom" value="${esc(wp.targetGenderCustom || '')}" placeholder="${esc(tx('Свой вариант...', 'Custom...'))}" ${sess.frozen ? 'disabled' : ''}/>` : ''}
                                </div>
                            </div>

                            ${wp.targetType !== 'world_rpg' && wp.targetType !== 'artifact' ? `
                            <div class="nmf-grid-2-compact">
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Ваш возраст (Игрок)', 'Your Age (Player)'))}</label>
                                    <input type="text" class="nmf-input" data-gacha-pref="userAge" value="${esc(wp.userAge || '')}" placeholder="${esc(tx('Любой (напр. 23, 25–30)', 'Any (e.g. 23, 25-30)'))}" ${sess.frozen ? 'disabled' : ''}/>
                                </div>
                                <div class="nmf-field">
                                    <label class="nmf-label">${esc(tx('Возраст героя в призыве', 'Summoned Age'))}</label>
                                    <input type="text" class="nmf-input" data-gacha-pref="targetAge" value="${esc(wp.targetAge || '')}" placeholder="${esc(tx('Любой (напр. 24, 20–28)', 'Any (e.g. 24, 20-28)'))}" ${sess.frozen ? 'disabled' : ''}/>
                                </div>
                            </div>` : ''}

                            <div class="nmf-field">
                                <label class="nmf-label">${esc(tx('Рейтинг Гачи', 'Gacha Rating'))}</label>
                                <select class="nmf-select" data-gacha-pref="rating" ${sess.frozen ? 'disabled' : ''}>
                                    ${RATING_OPTIONS.map((r) => `<option value="${r.id}" ${wp.rating === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
                                </select>
                            </div>

                            ${ratingObj?.warn ? `
                            <div class="nmf-warn-box" style="font-size:11px">
                                ${NMF_ICONS.warn}
                                <span>${esc(ratingObj.warn)}</span>
                            </div>` : ''}

                            ${renderStoryDynamicFieldHtml(sess, getSettings(), { scope: 'gacha' })}
                        </div>
                    </details>

                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Вселенная или сеттинг (необязательно)', 'Universe or Setting (Optional)'))}</label>
                        ${renderExpandableTextareaHtml({
                            dataAttr: 'data-gacha-pref="fandomOrWorld"',
                            value: wp.fandomOrWorld || '',
                            placeholder: tx('Пусто = любой мир чисто по вашим тегам, либо опишите сеттинг...', 'Blank = any setting from your tags, or describe setting...'),
                            minHeight: 52,
                            disabled: sess.frozen,
                            fsKind: 'gachaPref',
                            fsField: 'fandomOrWorld',
                            fsTitle: tx('Вселенная или сеттинг Гачи', 'Universe or Setting for Gacha'),
                        })}
                        ${renderTagAssistBoxHtml({
                            targetKey: 'gachaPref_fandomOrWorld',
                            category: 'setting',
                            currentValue: wp.fandomOrWorld || '',
                            separator: ', ',
                            sess,
                            cfg,
                            collapsible: true,
                            spoilerLabelRu: 'Подборка сеттингов и эпох (380+)',
                            spoilerLabelEn: 'Setting & Era Ideas (380+)',
                        })}
                    </div>

                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Особые пожелания к призыву (необязательно)', 'Special Wishes (Optional)'))}</label>
                        ${renderExpandableTextareaHtml({
                            dataAttr: 'data-gacha-pref="wishesNote"',
                            value: wp.wishesNote || '',
                            placeholder: tx('Оставьте пустым для большей рандомизации или добавьте штрих...', 'Leave blank for higher randomness or add a note...'),
                            minHeight: 62,
                            disabled: sess.frozen,
                            fsKind: 'gachaPref',
                            fsField: 'wishesNote',
                            fsTitle: tx('Особые пожелания к призыву', 'Special Summon Wishes'),
                        })}
                    </div>

                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Запреты Баннера (чего не должно выпадать)', 'Banner Hard Bans'))}</label>
                        ${renderExpandableTextareaHtml({
                            dataAttr: 'data-gacha-pref="hardBans"',
                            value: wp.hardBans || '',
                            placeholder: tx('Напишите своими словами или тегами всё, что исключить...', 'Write in free text or tags exclusions...'),
                            minHeight: 50,
                            disabled: sess.frozen,
                            fsKind: 'gachaPref',
                            fsField: 'hardBans',
                            fsTitle: tx('Запреты Баннера Гачи', 'Gacha Banner Hard Bans'),
                        })}
                        ${renderTagAssistBoxHtml({
                            targetKey: 'gachaPref_hardBans',
                            category: 'ban',
                            currentValue: wp.hardBans || '',
                            separator: ', ',
                            sess,
                            cfg,
                            collapsible: true,
                            spoilerLabelRu: 'Подборка стоп-слов для Баннера',
                            spoilerLabelEn: 'Common Banner Ban Ideas',
                        })}
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                        <button type="button" class="nmf-btn-secondary nmf-btn-danger" data-act="clear-gacha-prefs" ${sess.frozen ? 'disabled' : ''}>
                            ${NMF_ICONS.trash} ${esc(tx('Очистить (полный рандом)', 'Clear (Max Random)'))}
                        </button>
                        <button type="button" class="nmf-btn-primary" data-act="toggle-gacha-drawer">
                            ${esc(tx('Готово · К призыву', 'Done'))}
                        </button>
                    </div>
                </div>` : `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                    <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Правила редкости 1–5 зв., таймера Молитв и риска жертвы на Алтаре.', '1–5 star rarity rules, Prayer timer & Altar sacrifice risk.'))}</span>
                    ${helpBtn('gacha_timer')}
                </div>

                <div class="nmf-sub-group">
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Режим удачи Баннера', 'Banner Luck Mode'))}</label>
                        <select class="nmf-select" data-cfg="gachaLuckMode">
                            ${GACHA_LUCK_OPTIONS.map((l) => `<option value="${l.id}" ${(cfg.gachaLuckMode || 'fair') === l.id ? 'selected' : ''}>${esc(isEn() ? l.labelEn : l.label)}</option>`).join('')}
                        </select>
                    </div>

                    <div class="nmf-toggle-line" data-act="toggle-gacha-same-names">
                        <div class="nmf-toggle-copy">
                            <strong>${esc(tx('Разные имена (без повторов)', 'Unique Names (No Repeats)'))}</strong>
                            <small>${esc(tx('Выключите, если хотите искать вариации одного конкретного героя', 'Turn off to summon multiple versions of one specific named character'))}</small>
                        </div>
                        <div class="nmf-switch ${!gc.allowSameNames ? 'nmf-on' : ''}"></div>
                    </div>

                    <div class="nmf-toggle-line" data-act="toggle-gacha-same-archetypes">
                        <div class="nmf-toggle-copy">
                            <strong>${esc(tx('Разные архетипы (новые роли и миры)', 'Unique Archetypes (Fresh Roles & Worlds)'))}</strong>
                            <small>${esc(tx('Каждый раз новое амплуа и вселенная — ИИ видит до 25 прошлых архетипов (даже для одного имени)', 'Fresh roles & AU concepts — AI sees up to 25 recent archetypes (even for the same name)'))}</small>
                        </div>
                        <div class="nmf-switch ${!(typeof gc.allowSameArchetypes === 'boolean' ? gc.allowSameArchetypes : Boolean(gc.allowSameNames)) ? 'nmf-on' : ''}"></div>
                    </div>

                    <div class="nmf-toggle-line" data-act="toggle-gacha-prev-pulls">
                        <div class="nmf-toggle-copy">
                            <strong>${esc(tx('Отправлять уже выпавшие анкеты', 'Send Previous Summoned Profiles'))}</strong>
                            <small>${esc(tx('Передавать ИИ нейтральную историю прошлых героев (без «нравится / не нравится»), чтобы не повторял похожие образы', 'Pass neutral history of already summoned heroes so AI invents genuinely different concepts'))}</small>
                        </div>
                        <div class="nmf-switch ${gc.sendPreviousPulls !== false ? 'nmf-on' : ''}"></div>
                    </div>

                    ${gc.sendPreviousPulls !== false ? `
                    <div class="nmf-field" style="margin:0">
                        <label class="nmf-label">${esc(tx(`Сколько прошлых анкет Гачи отправлять (в коллекции: ${colCount})`, `Recent Gacha profiles to send (in collection: ${colCount})`))}</label>
                        <select class="nmf-select" data-gacha-num="previousPullsCount" ${sess.frozen ? 'disabled' : ''}>
                            ${[3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option value="${n}" ${(Number(gc.previousPullsCount) || 5) === n ? 'selected' : ''}>${esc(n === 5 ? tx('Последние 5 анкет (по умолчанию)', 'Last 5 profiles (default)') : tx(`Последние ${n} анкет`, `Last ${n} profiles`))}</option>`).join('')}
                        </select>
                    </div>` : ''}

                    <div class="nmf-toggle-line" data-act="toggle-gacha-ask-bans">
                        <div class="nmf-toggle-copy">
                            <strong>${esc(tx('Опрос стоп-тегов после распаковки', 'Ask for Ban Tags After Unpacking'))}</strong>
                            <small>${esc(tx('Предлагать отметить нежелательные теги при закрытии выпавшей крутки', 'Prompt to block unwanted tags when closing an unpacked pull'))}</small>
                        </div>
                        <div class="nmf-switch ${gc.askBansAfterPull !== false ? 'nmf-on' : ''}"></div>
                    </div>

                    <div class="nmf-toggle-line" data-act="toggle-gacha-timer-cfg">
                        <span style="font-size:12px;font-weight:600">${esc(tx('Лимит и пополнение Молитв по таймеру', 'Prayer Cycle Limit & Cooldown Timer'))}</span>
                        <div class="nmf-switch ${cfg.gachaTimerEnabled !== false ? 'nmf-on' : ''}"></div>
                    </div>

                    ${cfg.gachaTimerEnabled !== false ? `
                    <div class="nmf-grid-2-compact">
                        <div class="nmf-field">
                            <label class="nmf-label">${esc(tx('Молитв за цикл', 'Prayers per Cycle'))}</label>
                            <input type="number" min="3" max="50" class="nmf-input" data-cfg-num="gachaMaxPullsPerCycle" value="${Number(cfg.gachaMaxPullsPerCycle) || 10}"/>
                        </div>
                        <div class="nmf-field">
                            <label class="nmf-label">${esc(tx('Пополнение (минут)', 'Refill (minutes)'))}</label>
                            <input type="number" min="5" max="1440" class="nmf-input" data-cfg-num="gachaCooldownMinutes" value="${Number(cfg.gachaCooldownMinutes) || 120}"/>
                        </div>
                    </div>` : ''}

                    <div class="nmf-toggle-line" data-act="toggle-sacrifice-fail-cfg">
                        <span style="font-size:12px;font-weight:600">${esc(tx('Риск провала Жертвы (карта может сгореть за 0 Молитв)', 'Sacrifice Failure Risk (card may burn for 0 Prayers)'))}</span>
                        <div class="nmf-switch ${cfg.gachaSacrificeFailEnabled ? 'nmf-on' : ''}"></div>
                    </div>

                    ${cfg.gachaSacrificeFailEnabled ? `
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Вероятность провала Жертвы', 'Sacrifice Failure Chance'))}</label>
                        <div class="nmf-chip-wrap">
                            ${SACRIFICE_FAIL_CHANCE_OPTIONS.map((pct) => `
                                <button type="button" class="nmf-chip ${Number(cfg.gachaSacrificeFailChance || 25) === pct ? 'nmf-on' : ''}" data-act="set-sacrifice-fail-pct" data-pct="${pct}">${pct}%</button>
                            `).join('')}
                        </div>
                    </div>` : ''}

                    <div style="display:flex;justify-content:flex-end">
                        <button type="button" class="nmf-btn-primary" data-act="toggle-gacha-drawer">
                            ${esc(tx('Готово · Свернуть', 'Done'))}
                        </button>
                    </div>
                </div>`}
            </div>` : ''}
        </div>
    </div>

    ${state.pendingWishReveal ? `
    <div class="nmf-hcard nmf-hcard-accent" style="border-color:#f5c25b">
        <div class="nmf-hcard-head">
            <div class="nmf-hcard-left">
                <div class="nmf-hcard-icon" style="color:#f5c25b;border-color:rgba(245,194,91,0.5)">${NMF_ICONS.unbox}</div>
                <div class="nmf-hcard-info">
                    <div class="nmf-hcard-title">${esc(unpackCopy.stageGachaTitle)}</div>
                    <div class="nmf-hcard-sub">${esc(tx('Запечатанный призыв ждёт вашей распаковки!', 'A sealed summon is ready to be unpacked!'))}</div>
                </div>
            </div>
            <button type="button" class="nmf-hcard-btn nmf-on" data-act="open-pending-wish-stage">
                ${NMF_ICONS.unbox} ${esc(unpackCopy.gachaBtn)}
            </button>
        </div>
    </div>` : ''}

    <div class="nmf-gacha-banner">
        <div class="nmf-gacha-head">
            <div>
                <div class="nmf-gacha-kicker">${NMF_ICONS.primogem} ${esc(tx('Баннер Призыва', 'Summon Banner'))} · ${esc(luckShort)} ${helpBtn('gacha_timer')}</div>
                <div class="nmf-gacha-title">${esc(tx('Молитва Тегов', 'Prayer of Tags'))}</div>
            </div>
            <div class="nmf-pity-box">
                <div class="nmf-pity-num">${cfg.gachaTimerEnabled === false
                    ? `${esc(tx('Молитв', 'Prayers'))}: ∞`
                    : (coolingDown
                        ? esc(tx(`Цикл: 0/${maxCap}`, `Cycle: 0/${maxCap}`))
                        : `${esc(tx('Молитв', 'Prayers'))}: ${totalWishes}`)}</div>
                <div class="nmf-pity-sub">${cfg.gachaTimerEnabled === false
                    ? esc(tx(`Потрачено: ${spentInCycle}`, `Spent: ${spentInCycle}`))
                    : (coolingDown
                        ? esc(tx(`Таймер · Жертвенных: ${bonusWishes}`, `Cooldown · Bonus: ${bonusWishes}`))
                        : esc(tx(`Базовых: ${freeWishesLeft}/${maxCap}${bonusWishes > 0 ? ` · +${bonusWishes} жертв.` : ''}`, `Base: ${freeWishesLeft}/${maxCap}${bonusWishes > 0 ? ` · +${bonusWishes} bonus` : ''}`)))}</div>
            </div>
        </div>

        <div class="nmf-pity-track">${pipsHtml}</div>

        ${coolingDown ? `
        <div class="nmf-warn-box" style="border-color:#f5c25b;background:rgba(245,194,91,0.10);flex-direction:column;gap:7px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;flex-wrap:wrap">
                <span style="display:inline-flex;align-items:center;gap:5px;font-weight:700;color:#f5c25b">
                    ${NMF_ICONS.clock} ${esc(tx('Новые молитвы через:', 'Next Prayers in:'))} <span id="nmf-gacha-cd-live">${esc(formatRemainingMs(leftMs))}</span>
                </span>
                <span style="font-family:var(--nmf-font-mono);font-size:10.5px">${esc(tx('Жертвенных молитв:', 'Bonus Prayers:'))} <strong>${bonusWishes}</strong></span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%">
                <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(bonusWishes > 0
                    ? tx('Вы можете крутить Баннер прямо сейчас за жертвенные Молитвы!', 'You can pull right now using your Bonus Prayers!')
                    : tx('Базовый пул на перезарядке — принесите ненужную карту в жертву ради Молитв.', 'Base pool cooling down — sacrifice unwanted cards for Bonus Prayers.'))}</span>
                <button type="button" class="nmf-btn-secondary" style="height:30px;font-size:10.5px;flex-shrink:0" data-act="open-gacha-collection">
                    ${NMF_ICONS.sacrifice} ${esc(tx(`В Коллекцию (${colCount})`, `Collection (${colCount})`))}
                </button>
            </div>
        </div>` : ''}

        <div class="nmf-field">
            <label class="nmf-label">
                <span>${esc(tx('Формула призыва (3–10 тегов через «+» или запятую)', 'Summon Formula (3-10 tags separated by "+" or comma)'))}</span>
                <span id="nmf-gacha-tag-counter" style="color:${validFormula ? 'var(--nmf-accent)' : 'var(--nmf-accent-2)'}">${plusTags.length} / 10</span>
            </label>
            <textarea class="nmf-textarea" id="nmf-gacha-tags-textarea" style="min-height:54px" data-gacha="tagsInput" placeholder="${esc(tx('Начните вводить слово или откройте идеи тегов ниже...', 'Start typing a word or open tag ideas below...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(gc.tagsInput || '')}</textarea>
            ${renderTagAssistBoxHtml({
                targetKey: 'gacha_tagsInput',
                category: 'vibe',
                currentValue: gc.tagsInput || '',
                separator: ' + ',
                sess,
                cfg,
                collapsible: true,
                spoilerLabelRu: 'Идеи тегов для Молитвы',
                spoilerLabelEn: 'Summon Tag Ideas',
            })}
        </div>

        <div class="nmf-chip-wrap" id="nmf-gacha-live-chips">
            ${plusTags.length > 0
                ? plusTags.map((t, idx) => `<span class="nmf-plus-tag-chip"><span style="color:var(--nmf-accent)">+</span>${esc(t)}<button type="button" style="background:none;border:none;color:var(--nmf-text-muted);cursor:pointer;padding:0 0 0 3px;font-weight:700" data-act="gacha-remove-tag" data-idx="${idx}" title="${esc(tx('Убрать тег', 'Remove tag'))}">×</button></span>`).join('')
                : `<button type="button" class="nmf-chip" data-act="gacha-preset-tags" data-tags="${esc(tx('босс синдиката + шрам + сухая ирония + ночной мегаполис', 'syndicate boss + scar + dry irony + midnight city'))}">${esc(tx('Пример: Мафия', 'Sample: Mafia'))}</button>
                   <button type="button" class="nmf-chip" data-act="gacha-preset-tags" data-tags="${esc(tx('паладин-отступник + серебряный клинок + клятва + пепел', 'renegade paladin + silver blade + broken oath + ash'))}">${esc(tx('Пример: Дарк-фэнтези', 'Sample: Dark Fantasy'))}</button>
                   <button type="button" class="nmf-chip" data-act="gacha-preset-tags" data-tags="${esc(tx('нейрохирург + бессонница + острый ум + закрытая клиника', 'neurosurgeon + insomnia + sharp mind + private clinic'))}">${esc(tx('Пример: Драма', 'Sample: Drama'))}</button>`}
        </div>

        <div class="nmf-wish-actions">
            <button type="button" class="nmf-wish-btn" id="nmf-wish-btn-1" data-act="gacha-wish" data-count="1" data-canpull="${canPull1 ? '1' : '0'}" ${state.busy || sess.frozen || !validFormula || !canPull1 ? 'disabled' : ''}>
                ${NMF_ICONS.primogem} ${coolingDown && bonusWishes >= 1 ? esc(tx('За жертву ×1', 'Bonus Pray ×1')) : esc(tx('Молитва ×1', 'Pray ×1'))}
            </button>
            <button type="button" class="nmf-wish-btn nmf-wish-gold" id="nmf-wish-btn-3" data-act="gacha-wish" data-count="3" data-canpull="${canPull3 ? '1' : '0'}" ${state.busy || sess.frozen || !validFormula || !canPull3 ? 'disabled' : ''}>
                ${NMF_ICONS.spark} ${canPull3
                    ? (coolingDown ? esc(tx('За жертву ×3', 'Bonus Pray ×3')) : esc(tx('Молитва ×3', 'Pray ×3')))
                    : `${esc(tx('Молитва ×3', 'Pray ×3'))} (${totalWishes}/3)`}
            </button>
        </div>
    </div>

    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <button type="button" class="nmf-btn-secondary" style="flex:1" data-act="open-gacha-collection">
            ${NMF_ICONS.alchemy} ${esc(tx(`Коллекция и Алтарь (${colCount})`, `Collection & Altar (${colCount})`))}
        </button>
        ${(gc.lastRevealBatch || []).length > 0 ? `
        <button type="button" class="${gc.sealedRevealPending ? 'nmf-btn-primary' : 'nmf-btn-secondary'}" data-act="reopen-last-wish">
            ${NMF_ICONS.unbox} ${esc(gc.sealedRevealPending
                ? tx(`Распаковать призыв (${gc.lastRevealBatch.length})`, `Unpack Sealed Pull (${gc.lastRevealBatch.length})`)
                : tx(`Распаковка (${gc.lastRevealBatch.length})`, `Last Pull (${gc.lastRevealBatch.length})`))}
        </button>` : ''}
    </div>`;
}

export function renderWishRevealOverlay(sess) {
    const rev = state.wishRevealState;
    if (!rev) return '';
    const batch = sess.gacha?.lastRevealBatch || [];
    if (!batch.length) {
        state.wishRevealState = null;
        return '';
    }
    const cfg = getSettings();
    const canArt = detectImageExtensions().hasAny && cfg.imageSource !== 'off';
    const maxS = Math.max(1, Math.min(5, Number(rev.maxStars) || 3));
    const pal = RARITY_COLOR_PALETTE[maxS] || RARITY_COLOR_PALETTE[3];
    const wishColor = pal.hex;
    const unpackCopy = getThemeUnpackCopy(cfg.theme);
    const altarBgStyle = REVEAL_ASSET_URLS.altar
        ? `background-image:url('${esc(REVEAL_ASSET_URLS.altar)}');`
        : '';

    if (rev.phase === 'comet') {
        return `
        <div class="nmf-unpack-stage-modal ${pal.glowClass}" style="${altarBgStyle}--seal-color:${wishColor};--seal-glow:${wishColor}66;--wish-color:${wishColor}">
            <div class="nmf-unpack-stage-scrim"></div>
            <div class="nmf-unpack-inner">
                <div style="display:flex;justify-content:flex-end;gap:6px">
                    <button type="button" class="nmf-chip" data-act="wish-skip-comet">${esc(tx('Пропустить', 'Skip'))}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-wish-reveal" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
                </div>
                <div class="nmf-comet-flight" style="flex:1">
                    <div class="nmf-comet-beam"></div>
                    <div class="nmf-comet-burst">${rev.isFusion ? NMF_ICONS.alchemy : NMF_ICONS.primogem}</div>
                    <div style="margin-top:18px;font-family:var(--nmf-font-mono);font-size:11.5px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${wishColor}">
                        ${esc(rev.isFusion ? tx('СИНТЕЗ АЛТАРЯ ЗАВЕРШЁН', 'ALTAR SYNTHESIS COMPLETE') : getRarityLabel(maxS))}
                    </div>
                </div>
            </div>
        </div>`;
    }

    if (rev.phase === 'sealed') {
        return `
        <div class="nmf-unpack-stage-modal ${pal.glowClass}" style="${altarBgStyle}--seal-color:${wishColor};--seal-glow:${wishColor}55;--wish-color:${wishColor}">
            <div class="nmf-unpack-stage-scrim"></div>
            <div class="nmf-unpack-inner">
                <div style="display:flex;justify-content:flex-end">
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-wish-reveal" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
                </div>
                <div class="nmf-sealed-center">
                    <div style="font-family:var(--nmf-font-mono);font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${wishColor}">
                        ${esc(rev.isFusion ? tx('СИНТЕЗ АЛТАРЯ ЗАВЕРШЁН', 'ALTAR SYNTHESIS COMPLETE') : getRarityLabel(maxS))}
                    </div>
                    <div style="font-family:var(--nmf-font-title);font-size:20px;font-weight:700;color:#ffffff;max-width:340px;line-height:1.28">
                        ${esc(unpackCopy.stageGachaTitle)}
                    </div>
                    <div class="nmf-sealed-card-totem" style="cursor:pointer" data-act="unpack-wish-cards" title="${esc(unpackCopy.gachaBtn)}">
                        <div style="color:${wishColor};transform:scale(1.5)">${rev.isFusion ? NMF_ICONS.alchemy : NMF_ICONS.primogem}</div>
                        <div style="display:inline-flex;gap:3px;color:${wishColor}">${renderStarsRowHtml(maxS)}</div>
                        <div style="font-family:var(--nmf-font-mono);font-size:10px;color:#e2e8f0;letter-spacing:1px">
                            ${batch.length > 1 ? esc(tx(`КАРТ В ПАКЕ: ${batch.length}`, `CARDS IN PACK: ${batch.length}`)) : esc(tx('ЗАПЕЧАТАННАЯ КАРТА', 'SEALED CARD'))}
                        </div>
                    </div>
                    <button type="button" class="nmf-unpack-cta-btn" data-act="unpack-wish-cards">
                        ${NMF_ICONS.unbox} <span>${esc(unpackCopy.gachaBtn)}</span>
                    </button>
                </div>
            </div>
        </div>`;
    }

    return `
    <div class="nmf-unpack-stage-modal ${pal.glowClass}" style="${altarBgStyle}--seal-color:${wishColor};--wish-color:${wishColor}">
        <div class="nmf-unpack-stage-scrim"></div>
        <div class="nmf-unpack-inner">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
                <div style="font-family:var(--nmf-font-mono);font-size:11px;font-weight:700;letter-spacing:0.8px;color:${wishColor};text-transform:uppercase">
                    ${esc(rev.isFusion ? tx('Рождённый в Алтаре герой', 'Hero Born at the Altar') : tx(`Распаковано в Коллекцию (${batch.length})`, `Unpacked to Collection (${batch.length})`))}
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-wish-reveal" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
            </div>

            <div style="display:flex;flex-direction:column;gap:12px;flex:1">
                ${batch.map((item, idx) => {
                    const colItem = (sess.gacha?.collection || []).find((x) => x.id === item.id) || item;
                    const colIdx = (sess.gacha?.collection || []).findIndex((x) => x.id === item.id);
                    const imgUrl = safeImgSrc(resolveEntityDisplayUrl(colItem));
                    const isLoading = state.loadingArtIds.has(colItem.id);
                    const poolKey = colIdx >= 0 ? 'gacha_collection' : 'gacha_reveal';
                    const poolIdx = colIdx >= 0 ? colIdx : idx;
                    const fSpec = resolveDisplayOrCoverSpec(colItem, imgUrl, isLoading, state.artErrors.get(colItem.id) || '');
                    const sealedArt = fSpec.isReal && isArtWaitingToOpen(colItem.id);
                    return `
                    <div class="nmf-gacha-card nmf-unpacked-card-enter nmf-stars-${colItem.stars || 3}">
                        <div class="nmf-hero-visual ${fSpec.src ? 'nmf-has-photo' : 'nmf-rendering-stage'} ${(fSpec.isReal && !sealedArt) ? 'nmf-tappable-photo' : ''}${fSpec.croppedCls}" style="${fSpec.croppedStyle}${fSpec.src ? '' : 'min-height:190px'}" data-act="${(fSpec.isReal && !sealedArt) ? 'open-cand-lightbox' : ''}" data-pool="${poolKey}" data-idx="${poolIdx}">
                            ${fSpec.src ? `<img class="nmf-hero-photo${fSpec.isReal ? consumeFreshArtClass(colItem.id) : ''}" src="${esc(fSpec.src)}" alt="${esc(colItem.name)}"/>` : `<div style="font-family:var(--nmf-font-mono);font-size:11px;color:var(--nmf-accent)">${esc(tx('РЕНДЕР АРТА...', 'RENDERING ARTWORK...'))}</div>`}
                            ${fSpec.isReal ? renderSealedArtVeilHtml(colItem.id) : ''}
                            <div class="nmf-hero-topbadges">
                                <span class="nmf-star-pill">${renderStarsRowHtml(colItem.stars)}</span>
                                <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end">
                                    <button type="button" class="nmf-art-chip-btn" data-act="trigger-cand-upload" data-pool="${poolKey}" data-idx="${poolIdx}" title="${esc(tx('Загрузить свой арт', 'Upload custom photo'))}">${NMF_ICONS.upload} ${esc(tx('Своё фото', 'Photo'))}</button>
                                    ${fSpec.isReal ? `<button type="button" class="nmf-art-chip-btn" data-act="open-crop-cand" data-pool="${poolKey}" data-idx="${poolIdx}" title="${esc(tx('Кадрировать арт', 'Crop art'))}">${NMF_ICONS.crop} ${esc(tx('Кадр', 'Crop'))}</button>` : ''}
                                    ${canArt ? (isLoading
                                        ? `<button type="button" class="nmf-art-chip-btn" style="border-color:#ff6b86;color:#ff8fa0" data-act="stop-cand-art" data-id="${esc(colItem.id)}">${esc(tx('Стоп', 'Stop'))}</button>`
                                        : `<button type="button" class="nmf-art-chip-btn" data-act="gen-gacha-item-art" data-id="${esc(colItem.id)}">${NMF_ICONS.image} ${esc(fSpec.isReal ? tx('Перерисовать', 'Redraw') : tx('Сделать арт', 'Render Art'))}</button>`) : ''}
                                </div>
                            </div>
                            <div class="nmf-hero-scrim">
                                ${colItem.epithet ? `<div style="font-family:var(--nmf-font-mono);font-size:10px;text-transform:uppercase;letter-spacing:0.8px;color:${colItem.stars >= 5 ? '#f5c25b' : 'var(--nmf-accent-2)'}">${esc(colItem.epithet)}</div>` : ''}
                                <div class="nmf-hero-name">${esc(colItem.name)}</div>
                            </div>
                        </div>

                        <div class="nmf-profile-body">
                            ${colItem.archetype ? `<div class="nmf-hero-arch">${esc(colItem.archetype)}</div>` : ''}
                            ${canArt ? (() => {
                                const cardAspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
                                const curCardOv = colItem.gachaAspectOverride
                                    ? coerceAspectToSupported(colItem.gachaAspectOverride, cardAspectInfo.supportedIds)
                                    : '';
                                return `
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                                <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Формат арта этой карты:', 'Art format for this card:'))}</span>
                                <select class="nmf-select" style="width:auto;max-width:190px;height:28px;font-size:11px;padding:0 8px" data-gacha-card-aspect="${esc(colItem.id)}">
                                    <option value="" ${!curCardOv ? 'selected' : ''}>${esc(tx('По настройке Гачи', 'Use Gacha Setting'))}</option>
                                    <option value="sillyimages_default" ${curCardOv === 'sillyimages_default' || curCardOv === 'native' ? 'selected' : ''}>${esc(tx(`Наследовать (${isEn() ? cardAspectInfo.inheritedSummaryEn : cardAspectInfo.inheritedSummaryRu})`, `Inherit (${isEn() ? cardAspectInfo.inheritedSummaryEn : cardAspectInfo.inheritedSummaryRu})`))}</option>
                                    <option value="random" ${curCardOv === 'random' ? 'selected' : ''}>${esc(tx('Случайный (из модели)', 'Random (model list)'))}</option>
                                    ${cardAspectInfo.options.map((opt) => `<option value="${esc(opt.id)}" ${curCardOv === opt.id ? 'selected' : ''}>${esc(isEn() ? opt.labelEn : opt.label)}</option>`).join('')}
                                </select>
                            </div>`;
                            })() : ''}
                            ${colItem.quote ? `<div class="nmf-profile-quote">«${esc(parseCleanQuote(colItem.quote))}»</div>` : ''}
                            <div class="nmf-profile-bio">${esc(colItem.pitch)}</div>
                            ${colItem.appearance ? `
                            <details class="nmf-spoiler">
                                <summary><span>${esc(tx('Детали внешности и образа', 'Appearance & Visual Details'))}</span>${NMF_ICONS.chevronDown}</summary>
                                <div class="nmf-spoiler-body" style="font-size:12px;color:var(--nmf-text-muted)">${esc(colItem.appearance)}</div>
                            </details>` : ''}
                            <div class="nmf-chip-wrap">
                                ${(colItem.tags || []).map((t) => `<span class="nmf-mini-tag">${esc(t)}</span>`).join('')}
                            </div>
                            <div class="nmf-btn-row" style="margin-top:2px;flex-wrap:wrap">
                                ${colItem.fusedFromNames?.length ? `
                                <button type="button" class="nmf-btn-secondary" data-act="regen-altar-char" data-id="${esc(colItem.id)}" ${state.busy || sess.frozen ? 'disabled' : ''} title="${esc(tx('Перегенерировать героя Алтаря заново', 'Regenerate this Altar-born hero'))}">
                                    ${NMF_ICONS.rework} ${esc(tx('Перегенерировать', 'Regenerate'))}
                                </button>` : ''}
                                <button type="button" class="nmf-btn-secondary" data-act="sacrifice-gacha-id" data-id="${esc(colItem.id)}" title="${esc(tx(`Пожертвовать карту ради +${computeSacrificeWishGain(colItem.stars)} Молитв`, `Sacrifice card for +${computeSacrificeWishGain(colItem.stars)} Prayers`))}">
                                    ${NMF_ICONS.sacrifice} +${computeSacrificeWishGain(colItem.stars)} ${esc(tx('молитв', 'prayers'))}
                                </button>
                                <button type="button" class="nmf-btn-secondary" data-act="send-cand-to-concept" data-ref="gacha:${esc(colItem.id)}" title="${esc(tx('Отправить в Концепт-арт Бюро', 'Send to Concept Art Lab'))}">
                                    ${NMF_ICONS.conceptBoard} ${esc(tx('В Концепт', 'To Concept'))}
                                </button>
                                <button type="button" class="nmf-btn-primary" style="flex:1;min-width:150px" data-act="expand-gacha-id" data-id="${esc(colItem.id)}" ${state.busy ? 'disabled' : ''}>
                                    ${NMF_ICONS.spark} ${esc(tx('Собрать Карточку V2', 'Build Full V2 Card'))}
                                </button>
                            </div>
                        </div>
                    </div>`;
                }).join('')}
            </div>

            <div class="nmf-btn-row" style="margin-top:12px;justify-content:space-between;flex-wrap:wrap">
                <button type="button" class="nmf-btn-secondary" data-act="open-gacha-ban-from-reveal">
                    ${NMF_ICONS.dislike} ${esc(tx('Стоп-теги', 'Ban Tags'))}
                </button>
                <button type="button" class="nmf-btn-secondary" style="flex:1" data-act="close-wish-reveal">${esc(tx('Назад к Баннеру', 'Back to Banner'))}</button>
                <button type="button" class="nmf-btn-primary" style="flex:1" data-act="open-gacha-collection">${NMF_ICONS.alchemy} ${esc(tx('В Коллекцию', 'Open Collection'))}</button>
            </div>
        </div>
    </div>`;
}

// 1. SWIPE DECK & GACHA WISH SCREEN
export function renderSwipeTab(sess) {
    const isGachaMode = state.discoverSubMode === 'gacha';
    const batchBadge = Number(sess?.tinder?.batchSize) || 1;
    const rightRoomTools = isGachaMode
        ? `<button type="button" class="nmf-chip" data-act="open-gacha-collection-tab">${NMF_ICONS.alchemy} <span>${esc(tx('Коллекция и Алтарь', 'Collection & Altar'))} (${(sess.gacha?.collection || []).length})</span></button>`
        : `<button type="button" class="nmf-chip" data-act="open-swipe-start-modal" title="${esc(tx('Настройки пачки и выход из поиска', 'Batch settings & exit search'))}">${NMF_ICONS.gear} <span>×${batchBadge}</span></button>
           <button type="button" class="nmf-chip" data-act="open-intake-sheet">${NMF_ICONS.sliders} <span>${esc(tx('Сюжетная анкета', 'Story Questionnaire'))}</span></button>
           <button type="button" class="nmf-chip" data-act="open-passed-archive">${NMF_ICONS.undo} <span>${esc(tx('Мимо', 'Passed'))} (${(sess.tinder?.passed || []).length})</span></button>`;

    const modeSwitchBar = renderStudioRoomBar(
        isGachaMode ? 'Гача-призыв' : 'Свайпы',
        isGachaMode ? 'Gacha Summon' : 'Swipes',
        rightRoomTools,
    );

    if (isGachaMode) {
        return `
        ${modeSwitchBar}
        ${renderGachaSummonSubScreen(sess)}`;
    }

    consolidateLegacyStoryIntakeFields(sess);
    const td = sess.tinder;
    const cfg = getSettings();
    const imgCaps = detectImageExtensions();
    const canArt = imgCaps.hasAny && cfg.imageSource !== 'off';
    const current = td.queue[0] || null;
    const currentAvatarUrl = resolveEntityDisplayUrl(current);
    const hasNext = td.queue.length > 1;
    const isArtLoading = current ? state.loadingArtIds.has(current.id) : false;
    const artErrText = current ? (state.artErrors.get(current.id) || '') : '';
    const worldMode = isWorldOrRpgMode(sess.intake);
    const storyFilled = isSessionStoryQuestionnaireFilled(sess.intake) || Boolean(td.promptHint?.trim());

    return `
    ${modeSwitchBar}

    ${current ? `
    <div class="nmf-deck-stage">
        ${hasNext ? `<div class="nmf-deck-backcard" id="nmf-deck-backcard"></div>` : ''}
        <div class="nmf-swipe-card${state.justSwipedCardEnter ? ' nmf-swipe-enter' : ''}" id="nmf-active-swipe-card">
            <div class="nmf-stamp nmf-stamp-like" id="nmf-stamp-like">ЛАЙК</div>
            <div class="nmf-stamp nmf-stamp-nope" id="nmf-stamp-nope">МИМО</div>

            ${(() => {
                const fSpec = resolveDisplayOrCoverSpec(current, currentAvatarUrl, isArtLoading, artErrText);
                const sealedArt = fSpec.isReal && isArtWaitingToOpen(current.id);
                return `
            <div class="nmf-hero-visual ${fSpec.src ? 'nmf-has-photo' : 'nmf-rendering-stage'} ${(fSpec.isReal && !sealedArt) ? 'nmf-tappable-photo' : ''}${fSpec.croppedCls}" style="${fSpec.croppedStyle}${fSpec.src ? '' : 'min-height:210px'}" data-act="${(fSpec.isReal && !sealedArt) ? 'open-cand-lightbox' : ''}" data-pool="queue" data-idx="0">
                ${fSpec.src ? `<img class="nmf-hero-photo${fSpec.isReal ? consumeFreshArtClass(current.id) : ''}" src="${esc(fSpec.src)}" alt="Portrait"/>` : `<div style="font-family:var(--nmf-font-mono);font-size:11px;color:var(--nmf-accent)">${esc(tx('РЕНДЕР АРТА...', 'RENDERING ART...'))}</div>`}
                ${fSpec.isReal ? renderSealedArtVeilHtml(current.id) : ''}
                <div class="nmf-hero-topbadges">
                    <div style="display:inline-flex;align-items:center;gap:5px">
                        <span class="nmf-match-badge">${Number(current.compatibility) || 91}% MATCH</span>
                        ${td.queue.length > 1 ? `<span class="nmf-match-badge" style="opacity:0.88">${esc(tx(`Ещё ${td.queue.length}`, `${td.queue.length} left`))}</span>` : ''}
                    </div>
                    <div class="nmf-hero-art-menu-wrap">
                        ${isArtLoading ? `<button type="button" class="nmf-art-chip-btn" style="border-color:#ff6b86;color:#ff8fa0" data-act="stop-cand-art" data-id="${esc(current.id)}">${esc(tx('Стоп', 'Stop'))}</button>` : ''}
                        <button type="button" class="nmf-hero-art-trigger" data-act="toggle-art-overlay-menu" data-menu-key="swipe_${esc(current.id)}" title="${esc(tx('Меню карточки и фото', 'Card & photo actions'))}">
                            ${NMF_ICONS.moreDots}
                        </button>
                        ${state.openArtMenuKey === `swipe_${current.id}` ? `
                        <div class="nmf-hero-art-dropdown">
                            ${canArt && !isArtLoading ? `<button type="button" class="nmf-hero-art-item" data-act="gen-cand-art">${NMF_ICONS.image} <span>${esc(fSpec.isReal ? tx('Переснять арт', 'Regenerate Art') : tx('Сделать арт', 'Generate Art'))}</span></button>` : ''}
                            <button type="button" class="nmf-hero-art-item" data-act="trigger-cand-upload" data-pool="queue" data-idx="0">${NMF_ICONS.upload} <span>${esc(tx('Загрузить своё фото', 'Upload Own Photo'))}</span></button>
                            ${fSpec.isReal ? `<button type="button" class="nmf-hero-art-item" data-act="open-crop-cand" data-pool="queue" data-idx="0">${NMF_ICONS.crop} <span>${esc(tx('Кадрировать', 'Crop Photo'))}</span></button>` : ''}
                            <button type="button" class="nmf-hero-art-item" data-act="edit-cand" data-pool="queue" data-idx="0">${NMF_ICONS.editSmall} <span>${esc(tx('Править превью', 'Edit Preview'))}</span></button>
                            <button type="button" class="nmf-hero-art-item" data-act="send-cand-to-blitz" data-source="tinder" data-ref="queue:${esc(current.id)}">${NMF_ICONS.blitz} <span>${esc(tx('Раскрыть в Блице', 'Send to Blitz'))}</span></button>
                            <button type="button" class="nmf-hero-art-item" data-act="send-cand-to-concept" data-ref="queue:${esc(current.id)}">${NMF_ICONS.conceptBoard} <span>${esc(tx('В Концепт-арт', 'Send to Concept Lab'))}</span></button>
                        </div>` : ''}
                    </div>
                </div>`;
            })()}
                <div class="nmf-hero-scrim">
                    <div class="nmf-hero-name">${esc(current.name)}</div>
                </div>
            </div>

            <div class="nmf-profile-body">
                ${current.archetype ? `<div class="nmf-hero-arch">${esc(current.archetype)}</div>` : ''}
                ${(!isArtLoading && artErrText) ? `
                <div class="nmf-warn-box" style="border-color:#ff5c77;font-size:11px">
                    ${NMF_ICONS.warn}
                    <span><strong>Сбой фото:</strong> ${esc(artErrText)}</span>
                </div>` : ''}
                ${current.quote ? `<div class="nmf-profile-quote">«${esc(parseCleanQuote(current.quote))}»</div>` : ''}
                <div class="nmf-profile-bio">${esc(current.pitch)}</div>
                ${current.appearance ? `
                <details class="nmf-spoiler">
                    <summary><span>Внешность / Визуал</span>${NMF_ICONS.chevronDown}</summary>
                    <div class="nmf-spoiler-body" style="font-size:12px;color:var(--nmf-text-muted)">${esc(current.appearance)}</div>
                </details>` : ''}
                <div class="nmf-chip-wrap">
                    ${(current.tags || []).map((t) => `<span class="nmf-mini-tag">${esc(t)}</span>`).join('')}
                </div>
            </div>
        </div>
    </div>

    <div class="nmf-dating-dock">
        <button type="button" class="nmf-dock-btn nmf-dock-nope" data-act="tinder-dislike" ${sess.frozen ? 'disabled' : ''}>${NMF_ICONS.dislike} Мимо</button>
        <button type="button" class="nmf-dock-btn nmf-dock-super" data-act="tinder-expand-now" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.spark} Собрать</button>
        <button type="button" class="nmf-dock-btn nmf-dock-like" data-act="tinder-like" ${sess.frozen ? 'disabled' : ''}>${NMF_ICONS.heart} В Мэтчи</button>
    </div>` : `
    <div class="nmf-empty-deck">
        <div style="color:var(--nmf-accent)">${NMF_ICONS.flame}</div>
        <div style="font-family:var(--nmf-font-title);font-size:17px;font-weight:700">${esc(worldMode ? tx('Лента миров и РПГ', 'World & RPG Match Deck') : tx('Лента знакомств', 'Character Match Deck'))}</div>
        <div style="font-size:12px;color:var(--nmf-text-muted);max-width:310px;line-height:1.45">${esc(storyFilled
            ? tx('Сюжетная анкета готова — выберите параметры пачки и запускайте живой поток анкет.', 'Story Questionnaire is set — configure your batch and launch the live stream.')
            : tx('Заполните Сюжетную анкету под свой сеттинг или сразу начните случайный поиск.', 'Fill out the Story Questionnaire for your setting or jump straight into random search.'))}</div>
        <div class="nmf-btn-row" style="justify-content:center;margin-top:6px;flex-wrap:wrap">
            ${!storyFilled ? `<button type="button" class="nmf-btn-secondary" data-act="open-intake-sheet" ${sess.frozen ? 'disabled' : ''}>${NMF_ICONS.sliders} ${esc(tx('Сюжетная анкета', 'Story Questionnaire'))}</button>` : ''}
            <button type="button" class="nmf-btn-primary" data-act="open-swipe-start-modal" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.spark} ${esc(tx('Начать поиск', 'Start Search'))}</button>
        </div>
    </div>`}`;
}

export function renderSwipeStartModal(sess) {
    if (!state.swipeStartModalOpen || !sess?.tinder) return '';
    const td = sess.tinder;
    const worldMode = isWorldOrRpgMode(sess.intake);
    const hasActiveCards = Array.isArray(td.queue) && td.queue.length > 0;
    const batchSize = [1, 3, 5].includes(Number(td.batchSize)) ? Number(td.batchSize) : 1;

    return `
    <div class="nmf-loading-overlay" id="nmf-swipe-start-backdrop" style="z-index:54">
        <div class="nmf-pc-win" style="width:min(100%, 378px)">
            <div class="nmf-pc-titlebar">
                <span class="nmf-pc-title-text" style="color:var(--nmf-accent)">${esc(hasActiveCards ? tx('ПАРАМЕТРЫ ПОИСКА', 'SEARCH SETTINGS') : tx('ЗАПУСК ПОИСКА', 'START SEARCH'))}</span>
                <div class="nmf-pc-win-btns">
                    <button type="button" class="nmf-pc-win-btn nmf-pc-close" data-act="close-swipe-start-modal" title="${esc(tx('Закрыть', 'Close'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
            </div>
            <div class="nmf-pc-body" style="padding:14px;gap:10px;align-items:stretch;text-align:left">
                <div class="nmf-toggle-line" data-act="toggle-swipe-infinite">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(tx('Бесконечный Тиндер (по умолчанию)', 'Infinite Swipe Stream (Default)'))}</strong>
                        <small>${esc(tx('Сразу печатать следующую карточку после Мэтча без пауз и таблиц итогов', 'Immediately generate the next profile after a Match with zero summary popups'))}</small>
                    </div>
                    <div class="nmf-switch ${td.infiniteMode !== false ? 'nmf-on' : ''}"></div>
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Сколько карт в одной пачке', 'Cards per Batch'))}</label>
                    <div class="nmf-seg-bar" style="grid-template-columns:repeat(3, minmax(0, 1fr))">
                        ${[1, 3, 5].map((sz) => `
                        <button type="button" class="nmf-seg-btn ${batchSize === sz ? 'nmf-active' : ''}" data-act="set-swipe-batch-size" data-size="${sz}" ${sess.frozen ? 'disabled' : ''}>
                            ${esc(tx(`По ${sz}`, `${sz} ${sz === 1 ? 'Card' : 'Cards'}`))}
                        </button>`).join('')}
                    </div>
                </div>

                <div class="nmf-field" style="margin:0">
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-tinder="promptHint"',
                        value: td.promptHint || '',
                        placeholder: worldMode ? tx('Свободно опишите деталь или атмосферу...', 'Freely describe a detail or mood...') : tx('Напишите своими словами, кого хотите или чего избегать в ленте...', 'Write in your own words what you want or want to avoid...'),
                        minHeight: 54,
                        disabled: sess.frozen,
                        fsKind: 'tinder',
                        fsField: 'promptHint',
                        fsTitle: tx('Пожелание к ленте Свайпов', 'Swipe Feed Wish'),
                        showFsBtn: true,
                        labelText: tx('Пожелание к ленте (текстом или тегами, необязательно)', 'Feed Wish (free text or tags, optional)'),
                    })}
                </div>

                <div class="nmf-toggle-line" data-act="toggle-swipe-ask-reject">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(tx('Указывать, что не зашло на «Мимо»', 'Ask What Disliked on "Pass"'))}</strong>
                        <small>${esc(tx('Открывать быстрые стоп-слова только если в пачке были отклонённые анкеты', 'Prompt for disliked elements only when a profile was passed'))}</small>
                    </div>
                    <div class="nmf-switch ${td.askReasonOnPass !== false ? 'nmf-on' : ''}"></div>
                </div>

                <div class="nmf-toggle-line" data-act="toggle-swipe-anti-matches">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(tx('Отправлять отклонённые анкеты', 'Send Skipped Profiles'))}</strong>
                        <small>${esc(tx('Передавать ИИ последние отклонённые анкеты, чтобы он не повторял неподходящие образы', 'Pass recent skipped profiles to AI so it steers away from unwanted patterns'))}</small>
                    </div>
                    <div class="nmf-switch ${td.sendPassedAntiMatches !== false ? 'nmf-on' : ''}"></div>
                </div>

                ${td.sendPassedAntiMatches !== false ? `
                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx(`Сколько отклонённых анкет отправлять (в архиве: ${(td.passed || []).length})`, `Recent skipped profiles to send (in archive: ${(td.passed || []).length})`))}</label>
                    <select class="nmf-select" data-tinder="passedAntiMatchesCount" ${sess.frozen ? 'disabled' : ''}>
                        ${[3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option value="${n}" ${(Number(td.passedAntiMatchesCount) || 3) === n ? 'selected' : ''}>${esc(n === 3 ? tx('Последние 3 анкеты (по умолчанию)', 'Last 3 profiles (default)') : tx(`Последние ${n} анкет`, `Last ${n} profiles`))}</option>`).join('')}
                    </select>
                </div>` : ''}

                <div class="nmf-toggle-line" data-act="toggle-swipe-same-names">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(tx('Разные имена (без повторов)', 'Unique Names (No Repeats)'))}</strong>
                        <small>${esc(tx('Выключите, если хотите искать вариации одного конкретного персонажа', 'Turn off to search for one specific named character'))}</small>
                    </div>
                    <div class="nmf-switch ${!td.allowSameNames ? 'nmf-on' : ''}"></div>
                </div>

                <div class="nmf-toggle-line" data-act="toggle-swipe-same-archetypes">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(tx('Разные архетипы (новые роли и миры)', 'Unique Archetypes (Fresh Roles & Worlds)'))}</strong>
                        <small>${esc(tx('Каждый раз новые роли и вселенные — ИИ видит до 25 прошлых архетипов (даже с одним именем)', 'Fresh roles & AU worlds — AI sees up to 25 recent archetypes (even with the same name)'))}</small>
                    </div>
                    <div class="nmf-switch ${!(typeof td.allowSameArchetypes === 'boolean' ? td.allowSameArchetypes : Boolean(td.allowSameNames)) ? 'nmf-on' : ''}"></div>
                </div>

                <div style="display:flex;gap:7px;padding-top:4px;flex-wrap:wrap">
                    ${hasActiveCards ? `
                    <button type="button" class="nmf-btn-secondary" data-act="exit-swipe-search" style="height:36px;padding:0 12px;font-size:12px;flex:1">
                        ${NMF_ICONS.close} ${esc(tx('Выйти из поиска', 'Exit Search'))}
                    </button>
                    <button type="button" class="nmf-btn-primary" data-act="close-swipe-start-modal" style="height:36px;padding:0 14px;font-size:12px;flex:1">
                        ${esc(tx('Продолжить', 'Continue'))}
                    </button>` : `
                    <button type="button" class="nmf-btn-secondary" data-act="start-modal-open-intake" style="height:36px;padding:0 12px;font-size:12px">
                        ${NMF_ICONS.sliders} ${esc(tx('Анкета', 'Questionnaire'))}
                    </button>
                    <button type="button" class="nmf-btn-primary" data-act="start-swipe-search" style="height:36px;padding:0 16px;font-size:12.5px;flex:1" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.spark} ${esc(tx('Поехали', "Let's Go"))}
                    </button>`}
                </div>
            </div>
        </div>
    </div>`;
}

export function renderSwipeRejectModal(sess) {
    if (!state.swipeRejectModalOpen || !sess?.tinder) return '';
    const td = sess.tinder;
    if (Array.isArray(td.queue) && td.queue.length > 0) return '';

    const batchRej = Array.isArray(state.swipeBatchRejected) && state.swipeBatchRejected.length > 0
        ? state.swipeBatchRejected
        : (td.lastDislikedCandidate ? [td.lastDislikedCandidate] : []);
    const showAntiTags = (td.askReasonOnPass !== false) && batchRej.length > 0;

    const dislikedTagList = Array.isArray(td.dislikedTags) ? td.dislikedTags : [];
    const dislikedNoteList = Array.isArray(td.dislikedNotes) ? td.dislikedNotes : [];
    const hardBanTokens = splitCommaFieldItems(sess.intake?.hardBans || '');

    const isItemBanned = (phrase) => {
        const low = String(phrase || '').trim().toLowerCase();
        if (!low) return false;
        return dislikedTagList.some((x) => String(x || '').trim().toLowerCase() === low)
            || dislikedNoteList.some((x) => String(x || '').trim().toLowerCase() === low)
            || hasPhraseInCommaField(sess.intake?.hardBans || '', phrase);
    };

    const seenTags = new Set();
    const collectedTags = [];
    for (const c of batchRej) {
        const cTags = Array.isArray(c?.tags) && c.tags.length > 0
            ? c.tags
            : (c?.archetype ? [c.archetype] : []);
        for (const rawT of cTags) {
            const cleanT = String(rawT || '').trim();
            if (!cleanT) continue;
            const low = cleanT.toLowerCase();
            if (seenTags.has(low)) continue;
            seenTags.add(low);
            collectedTags.push(cleanT);
            if (collectedTags.length >= 14) break;
        }
        if (collectedTags.length >= 14) break;
    }

    const activeBansMerged = [];
    const seenBanSet = new Set();
    const pushActiveBan = (txt, kind, idx = -1) => {
        const clean = String(txt || '').trim();
        if (!clean) return;
        const low = clean.toLowerCase();
        if (seenBanSet.has(low)) return;
        seenBanSet.add(low);
        activeBansMerged.push({ text: clean, kind, idx });
    };
    dislikedNoteList.forEach((n, idx) => pushActiveBan(n, 'note', idx));
    dislikedTagList.forEach((t, idx) => pushActiveBan(t, 'tag', idx));
    hardBanTokens.forEach((h) => pushActiveBan(h, 'hard', -1));

    const lastRejName = batchRej[0]?.name || '...';
    const nextBtnLabel = (Number(td.batchSize) || 1) > 1
        ? tx('Следующая пачка', 'Next Batch')
        : tx('Следующая карточка', 'Next Card');

    return `
    <div class="nmf-loading-overlay" id="nmf-reject-pop-backdrop" style="z-index:54;padding:10px">
        <div class="nmf-pc-win" style="width:min(96vw, 520px);max-height:86vh;display:flex;flex-direction:column">
            <div class="nmf-pc-titlebar" style="padding:10px 14px">
                <span class="nmf-pc-title-text" style="color:var(--nmf-accent);font-size:12.5px">${esc(tx('АНКЕТА ОТКЛОНЕНА', 'CARD PASSED'))}</span>
                <div class="nmf-pc-win-btns" style="gap:8px">
                    ${td.lastDislikedCandidate ? `
                    <button type="button" class="nmf-chip" style="height:28px;padding:0 10px;font-size:11.5px" data-act="undo-last-pass">
                        ${NMF_ICONS.undo} ${esc(tx('Вернуть', 'Undo'))}
                    </button>` : ''}
                    <button type="button" class="nmf-pc-win-btn nmf-pc-close" data-act="exit-swipe-search" title="${esc(tx('Остановить поиск', 'Stop search'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
            </div>
            <div class="nmf-pc-body" style="padding:18px 16px;gap:14px;align-items:stretch;text-align:left;overflow-y:auto">
                ${showAntiTags ? `
                <div style="font-size:13px;line-height:1.48;color:var(--nmf-text-muted)">
                    <strong style="color:var(--nmf-text)">«${esc(lastRejName)}»</strong> — ${esc(tx('отметьте лишние теги или напишите ниже своими словами, чего больше не предлагать:', 'tap tags or write freely below what AI should avoid next:'))}
                </div>

                ${collectedTags.length > 0 ? `
                <div class="nmf-chip-wrap" style="gap:7px">
                    ${collectedTags.map((tg) => {
                        const banned = isItemBanned(tg);
                        return `
                        <button type="button" class="nmf-chip ${banned ? 'nmf-ban' : ''}" style="min-height:30px;padding:4px 10px;font-size:12px;${banned ? 'background:rgba(255,92,119,0.18);border-color:#ff5c77;color:#ff9cae;font-weight:600' : ''}" data-act="quick-ban-tag" data-tag="${esc(tg)}" ${sess.frozen ? 'disabled' : ''}>
                            ${banned ? `${esc(tx('В бане:', 'Blocked:'))} ${esc(tg)} ×` : esc(tg)}
                        </button>`;
                    }).join('')}
                </div>` : ''}

                <div style="display:flex;flex-direction:column;gap:8px">
                    <textarea class="nmf-textarea" data-auto-grow="1" data-reject-ban-draft="1" rows="3" placeholder="${esc(tx('Напишите своими словами (от пары слов до целого сообщения), что не понравилось и чего избегать...', 'Write freely in your own words what you disliked and want AI to avoid...'))}" style="width:100%;min-height:88px;padding:10px 12px;font-size:13px;line-height:1.45" ${sess.frozen ? 'disabled' : ''}>${esc(state.rejectBanDraft || '')}</textarea>
                    <div style="display:flex;justify-content:flex-end">
                        <button type="button" class="nmf-btn-secondary" data-act="add-reject-ban-note" style="height:34px;padding:0 14px;font-size:12px" ${sess.frozen ? 'disabled' : ''}>${esc(tx('+ Добавить в стоп-лист', '+ Add to Ban List'))}</button>
                    </div>
                </div>

                ${activeBansMerged.length > 0 ? `
                <div style="padding:10px 12px;border-radius:var(--nmf-radius);border:1px solid rgba(255,92,119,0.32);background:rgba(255,92,119,0.06);display:flex;flex-direction:column;gap:7px">
                    <span style="font-size:11.5px;font-weight:600;color:#ff9cae">${esc(tx(`Сейчас в стоп-листе (${activeBansMerged.length}):`, `Active Ban List (${activeBansMerged.length}):`))}</span>
                    <div class="nmf-chip-wrap" style="gap:6px;max-height:176px;overflow-y:auto;-webkit-overflow-scrolling:touch">
                        ${activeBansMerged.map((b) => `
                        <button type="button" class="nmf-chip nmf-ban" style="height:auto;min-height:28px;padding:5px 10px;font-size:12px;line-height:1.38;white-space:normal;text-align:left;background:rgba(255,92,119,0.16);border-color:#ff5c77;color:#ffd0d9" data-act="remove-swipe-ban-item" data-ban-text="${esc(b.text)}" title="${esc(tx('Убрать из стоп-листа', 'Remove from ban list'))}">
                            ${esc(b.text)} ×
                        </button>`).join('')}
                    </div>
                </div>` : ''}` : `
                <div style="font-size:13px;line-height:1.5;color:var(--nmf-text)">
                    ${esc(tx('Пачка просмотрена — можно сразу открыть следующую или заглянуть в Анкету.', 'Batch finished — continue to the next cards or open your Questionnaire.'))}
                </div>`}

                <div style="display:flex;gap:8px;padding-top:4px;align-items:center">
                    <button type="button" class="nmf-btn-secondary" data-act="batch-end-open-intake" style="height:42px;padding:0 13px;font-size:12.5px;flex-shrink:0">
                        ${NMF_ICONS.sliders} ${esc(tx('Анкета', 'Prefs'))}
                    </button>
                    <button type="button" class="nmf-btn-primary" data-act="confirm-reject-and-gen" style="height:42px;padding:0 16px;font-size:13px;flex:1" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.spark} ${esc(nextBtnLabel)}
                    </button>
                </div>
            </div>
        </div>
    </div>`;
}

export function renderGachaBanModal(sess) {
    const modal = state.gachaBanModal;
    if (!modal || !sess?.gacha) return '';
    consolidateLegacyGachaBans(sess);
    const gc = sess.gacha;
    const wp = normalizeGachaWishPrefs(gc.wishPrefs);
    const cards = Array.isArray(modal.cards) ? modal.cards : [];
    const dislikedTagList = Array.isArray(gc.dislikedTags) ? gc.dislikedTags : [];
    const dislikedNoteList = Array.isArray(gc.dislikedNotes) ? gc.dislikedNotes : [];
    const hardBanTokens = splitCommaFieldItems(wp.hardBans || '');

    const isSinglePartBanned = (part) => {
        const low = String(part || '').trim().toLowerCase();
        if (!low) return false;
        return dislikedTagList.some((x) => String(x || '').trim().toLowerCase() === low)
            || dislikedNoteList.some((x) => String(x || '').trim().toLowerCase() === low)
            || hasPhraseInCommaField(wp.hardBans || '', part);
    };
    const isItemBanned = (phrase) => {
        const parts = splitCommaFieldItems(phrase);
        if (!parts.length) return false;
        return parts.every((p) => isSinglePartBanned(p));
    };

    const seenTags = new Set();
    const collectedTags = [];
    for (const c of cards) {
        const cTags = [
            ...(Array.isArray(c?.tags) ? c.tags : []),
            c?.archetype || '',
        ];
        for (const rawT of cTags) {
            const cleanT = String(rawT || '').trim();
            if (!cleanT || cleanT.length > 96) continue;
            const low = cleanT.toLowerCase();
            if (seenTags.has(low)) continue;
            seenTags.add(low);
            collectedTags.push(cleanT);
            if (collectedTags.length >= 24) break;
        }
        if (collectedTags.length >= 24) break;
    }

    const activeBansMerged = [];
    const seenBanSet = new Set();
    const pushBan = (txt) => {
        const clean = String(txt || '').trim();
        if (!clean) return;
        const low = clean.toLowerCase();
        if (seenBanSet.has(low)) return;
        seenBanSet.add(low);
        activeBansMerged.push(clean);
    };
    for (const t of dislikedTagList) pushBan(t);
    for (const n of dislikedNoteList) pushBan(n);
    for (const h of hardBanTokens) pushBan(h);

    const cardNames = cards.map((c) => String(c?.name || '').split(',')[0].trim()).filter(Boolean).join(', ');

    return `
    <div class="nmf-loading-overlay" id="nmf-gacha-ban-backdrop" style="z-index:59;padding:10px">
        <div class="nmf-pc-win" style="width:min(96vw, 500px);max-height:86vh;display:flex;flex-direction:column">
            <div class="nmf-pc-titlebar" style="padding:10px 14px;flex-shrink:0">
                <span class="nmf-pc-title-text" style="color:var(--nmf-accent);font-size:12.5px">${esc(tx('СТОП-ТЕГИ БАННЕРА ГАЧИ', 'GACHA BANNER STOP TAGS'))}</span>
                <div class="nmf-pc-win-btns">
                    <button type="button" class="nmf-pc-win-btn nmf-pc-close" data-act="close-gacha-ban-modal" title="${esc(tx('Закрыть', 'Close'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
            </div>
            <div class="nmf-pc-body" style="padding:16px;gap:12px;align-items:stretch;text-align:left;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;min-height:0">
                <div style="font-size:12.5px;line-height:1.46;color:var(--nmf-text-muted)">
                    ${cardNames ? `<strong style="color:var(--nmf-text)">«${esc(cardNames)}»</strong> — ` : ''}${esc(tx('если в крутке попались лишние теги или типажи, отметьте их ниже или просто нажмите «Готово»:', 'tap any unwanted tags/tropes from this pull to block them in future Gacha rolls, or tap "Done":'))}
                </div>

                ${collectedTags.length > 0 ? `
                <div class="nmf-chip-wrap" style="gap:7px">
                    ${collectedTags.map((tg) => {
                        const banned = isItemBanned(tg);
                        return `
                        <button type="button" class="nmf-chip ${banned ? 'nmf-ban' : ''}" style="min-height:30px;padding:4px 10px;font-size:12px;${banned ? 'background:rgba(255,92,119,0.18);border-color:#ff5c77;color:#ff9cae;font-weight:600' : ''}" data-act="quick-gacha-ban-tag" data-tag="${esc(tg)}" ${sess.frozen ? 'disabled' : ''}>
                            ${banned ? `${esc(tx('В бане:', 'Blocked:'))} ${esc(tg)} ×` : esc(tg)}
                        </button>`;
                    }).join('')}
                </div>` : ''}

                <div style="display:flex;flex-direction:column;gap:8px">
                    <textarea class="nmf-textarea" data-gacha-ban-draft="1" rows="2" placeholder="${esc(tx('Или напишите своими словами, чего больше не выдавать в Гаче...', 'Or type freely in your own words what Gacha should avoid...'))}" style="width:100%;min-height:72px;padding:10px 12px;font-size:13px;line-height:1.45" ${sess.frozen ? 'disabled' : ''}>${esc(modal.draft || '')}</textarea>
                    <div style="display:flex;justify-content:flex-end">
                        <button type="button" class="nmf-btn-secondary" data-act="add-gacha-ban-note" style="height:32px;padding:0 12px;font-size:12px" ${sess.frozen ? 'disabled' : ''}>${esc(tx('+ В стоп-лист Гачи', '+ Add to Gacha Bans'))}</button>
                    </div>
                </div>

                ${activeBansMerged.length > 0 ? `
                <div style="padding:10px 12px;border-radius:var(--nmf-radius);border:1px solid rgba(255,92,119,0.32);background:rgba(255,92,119,0.06);display:flex;flex-direction:column;gap:7px">
                    <span style="font-size:11.5px;font-weight:600;color:#ff9cae">${esc(tx(`Активные запреты Баннера Гачи (${activeBansMerged.length}):`, `Active Gacha Banner Bans (${activeBansMerged.length}):`))}</span>
                    <div class="nmf-chip-wrap" style="gap:6px;max-height:176px;overflow-y:auto;-webkit-overflow-scrolling:touch">
                        ${activeBansMerged.map((b) => `
                        <button type="button" class="nmf-chip nmf-ban" style="height:auto;min-height:28px;padding:4px 10px;font-size:12px;line-height:1.36;white-space:normal;text-align:left;background:rgba(255,92,119,0.16);border-color:#ff5c77;color:#ffd0d9" data-act="remove-gacha-ban-item" data-ban-text="${esc(b)}" title="${esc(tx('Убрать из запретов Гачи', 'Remove from Gacha bans'))}">
                            ${esc(b)} ×
                        </button>`).join('')}
                    </div>
                </div>` : ''}
            </div>
            <div class="nmf-sheet-foot" style="gap:8px;padding:10px 16px;flex-shrink:0">
                <button type="button" class="nmf-btn-secondary" data-act="gacha-ban-open-prefs" style="height:40px;padding:0 12px;font-size:12px">
                    ${NMF_ICONS.sliders} ${esc(tx('Анкета Гачи', 'Gacha Prefs'))}
                </button>
                <button type="button" class="nmf-btn-primary" data-act="confirm-gacha-ban-modal" style="height:40px;padding:0 16px;font-size:13px;flex:1">
                    ${NMF_ICONS.check} ${esc(tx('Готово', 'Done'))}
                </button>
            </div>
        </div>
    </div>`;
}

export function renderAltarTwoStageArtModal(sess) {
    const stg = state.altarArtStageModal;
    if (!stg || !stg.card || !sess) return '';
    const cfg = getSettings();
    const canArt = detectImageExtensions().hasAny && cfg.imageSource !== 'off';
    const c = stg.card;
    const isFusion = stg.kind === 'fusion';
    const hasRefSource = isFusion
        ? (Array.isArray(stg.donorRefUrls) && stg.donorRefUrls.length > 0)
        : Boolean(stg.prevPortraitUrl);

    return `
    <div class="nmf-loading-overlay" id="nmf-altar-stage2-backdrop" style="z-index:59;padding:10px">
        <div class="nmf-pc-win" style="width:min(96vw, 510px);max-height:88vh;display:flex;flex-direction:column">
            <div class="nmf-pc-titlebar" style="padding:10px 14px;flex-shrink:0">
                <span class="nmf-pc-title-text" style="color:var(--nmf-accent);font-size:12.5px">
                    ${esc(isFusion ? tx('ЭТАП 2 · ВНЕШНОСТЬ И ФОТО АЛТАРЯ', 'STAGE 2 · ALTAR APPEARANCE & ART') : tx('ЭТАП 2 · ВНЕШНОСТЬ И ФОТО ВОЗВЫШЕНИЯ', 'STAGE 2 · UPGRADED APPEARANCE & ART'))}
                </span>
                <div class="nmf-pc-win-btns">
                    <button type="button" class="nmf-pc-win-btn nmf-pc-close" data-act="altar-stage-save-no-art" title="${esc(tx('Сохранить без нового фото', 'Save without rendering art'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
            </div>
            <div class="nmf-pc-body" style="padding:14px 16px;gap:12px;align-items:stretch;text-align:left;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;min-height:0">
                <div style="padding:10px 12px;border-radius:var(--nmf-radius);border:1px solid var(--nmf-border);background:var(--nmf-bg);display:flex;flex-direction:column;gap:4px">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                        <strong style="font-family:var(--nmf-font-title);font-size:15px;color:var(--nmf-text)">${esc(c.name)}</strong>
                        <span class="nmf-star-pill">${renderStarsRowHtml(c.stars || 4)}</span>
                    </div>
                    ${c.epithet ? `<div style="font-family:var(--nmf-font-mono);font-size:10.5px;color:var(--nmf-accent);text-transform:uppercase">${esc(c.epithet)}</div>` : ''}
                    ${c.archetype ? `<div style="font-size:12px;font-weight:600;color:var(--nmf-text-muted)">${esc(c.archetype)}</div>` : ''}
                    <div style="font-size:12.5px;line-height:1.45;color:var(--nmf-text);margin-top:2px">${esc(c.pitch || '')}</div>
                </div>

                <div style="font-size:12px;color:var(--nmf-text-muted);line-height:1.42">
                    ${esc(tx('Этап 1 готов! Проверьте или подправьте описание внешности и английский промпт ниже перед созданием нового фото:', 'Stage 1 complete! Review or tweak the appearance text and English art prompt below before rendering the photo:'))}
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Описание внешности и деталей костюма', 'Appearance & Outfit Details'))}</label>
                    <textarea class="nmf-textarea" data-altar-stage-field="appearance" rows="3" style="width:100%;min-height:76px;padding:9px 11px;font-size:12.5px;line-height:1.44">${esc(c.appearance || '')}</textarea>
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Промпт для генерации фото (English)', 'Visual Prompt for Photo Generation (English)'))}</label>
                    <textarea class="nmf-textarea" data-altar-stage-field="imagePrompt" rows="4" style="width:100%;min-height:92px;padding:9px 11px;font-family:var(--nmf-font-mono);font-size:11.5px;line-height:1.42">${esc(c.imagePrompt || '')}</textarea>
                </div>

                ${canArt && hasRefSource ? `
                <div class="nmf-toggle-line" data-act="toggle-altar-stage-ref">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(isFusion ? tx('Опираться на портреты доноров', 'Use Donor Portraits as Reference') : tx('Опираться на старое фото для лица', 'Use Previous Portrait as Face Reference'))}</strong>
                        <small>${esc(isFusion
                            ? tx('Смешать черты исходных портретов при генерации', 'Blend visual cues from donor portraits')
                            : tx('Выключено по умолчанию, чтобы одежда, поза и детали менялись максимально ярко и свободно', 'Off by default so new attire, pose, and details change freely without locking to the old image'))}</small>
                    </div>
                    <div class="nmf-switch ${stg.useRef ? 'nmf-on' : ''}"></div>
                </div>` : ''}
            </div>
            <div class="nmf-sheet-foot" style="gap:8px;padding:10px 16px;flex-shrink:0;flex-wrap:wrap">
                <button type="button" class="nmf-btn-secondary" data-act="altar-stage-save-no-art" style="height:40px;padding:0 12px;font-size:12px" ${state.busy ? 'disabled' : ''}>
                    ${esc(canArt ? tx('Без нового фото', 'Skip Photo') : tx('Сохранить', 'Save'))}
                </button>
                ${canArt ? `
                <button type="button" class="nmf-btn-primary" data-act="altar-stage-generate-art" style="height:40px;padding:0 16px;font-size:13px;flex:1" ${state.busy ? 'disabled' : ''}>
                    ${NMF_ICONS.image} ${esc(tx('Сделать фото по промпту', 'Render Photo from Prompt'))}
                </button>` : ''}
            </div>
        </div>
    </div>`;
}

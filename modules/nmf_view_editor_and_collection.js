import {
    NMF_ICONS,
} from './nmf_themes_and_icons.js?v=2.0.0-beta.11-my8r7jkx';
import {
    getUiLang,
    isEn,
    tx,
    localizeOptionLabel,
} from './nmf_i18n.js?v=2.0.0-beta.11-my8r7jkx';
import {
    CARD_SLOT_DEFS,
    CARD_FORMAT_HUMAN_GUIDES,
    WORD_BUDGETS,
    getAllCardFormats,
    resolveCardFormat,
    formatHumanRecommendedWords,
    LANGUAGE_PRESET_OPTIONS,
    BLITZ_COUNT_OPTIONS,
    AU_QUESTION_COUNT_OPTIONS,
    detectUserLocaleLanguage,
    stripAccidentalLanguageBraces,
    isWorldOrRpgMode,
    createDefaultSession,
    formatQuestionUserDecision,
    computeSacrificeWishGain,
    evaluateGachaAscensionProgress,
    listBlitzSelectableCandidates,
    resolveBlitzEffectiveSourceMode,
    resolveBlitzSeedCandidate,
    CARD_REFINEMENT_SCOPES,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.11-my8r7jkx';
import {
    getSupportedAspectRatiosForImageConfig,
    parseAspectRatioNumber,
    detectPocketCodex,
    detectImageExtensions,
    computeLosslessCropGeometry,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.11-my8r7jkx';
import {
    resolveEntityAvatarUrl,
    resolveOriginalEntityMediaUrl,
    resolveEntityDisplayUrl,
} from './nmf_media_vault.js?v=2.0.0-beta.11-my8r7jkx';
import {
    renderTemplateManagerWidgetHtml,
    renderPhotoLabTabHtml,
    renderConceptLabTabHtml,
    renderMusicLabTabHtml,
    renderMusicVaultCollectionHtml,
    renderConceptCollectionViewHtml,
    renderPhotoCollectionViewHtml,
} from './nmf_labs_and_templates.js?v=2.0.0-beta.11-my8r7jkx';
import {
    REVEAL_ASSET_URLS,
    state,
    esc,
    safeImgSrc,
    formatCounterStat,
    describeQuestionnaireSourceClarification,
    renderPinnedMusicBannerHtml,
    getSettings,
    syncSessionActiveSlot,
    notifyToast,
    resolvePuzzleTileSpec,
    consumeFreshArtClass,
    isArtWaitingToOpen,
    renderSealedArtVeilHtml,
    renderStudioRoomBar,
    renderPromptRefineBox,
    resolveDisplayOrCoverSpec,
    resolveHeroTruePortraitEntity,
    helpBtn,
    resolveLangPresetUiValue,
    resolveEntityFromPoolRef,
    renderStarsRowHtml,
    syncGachaWallClockCooldown,
    renderWindow,
    renderFsExpandBtnHtml,
    renderExpandableTextareaHtml,
} from './nmf_core_state.js?v=2.0.0-beta.11-my8r7jkx';
import {
    isSessionStoryQuestionnaireFilled,
} from './nmf_view_home_and_art.js?v=2.0.0-beta.11-my8r7jkx';

export async function openArtCropperForTarget(sess, targetKind, pool = '', idx = 0) {
    const cfg = getSettings();
    const entity = targetKind === 'editor' ? sess.card : resolveEntityFromPoolRef(sess, pool, idx);
    if (!entity) return;
    const masterUrl = resolveOriginalEntityMediaUrl(entity);
    if (!masterUrl) {
        notifyToast('У этой анкеты пока нет изображения для кадрирования.', true);
        return;
    }

    let imgW = 1024;
    let imgH = 1024;
    if (typeof Image !== 'undefined') {
        try {
            const dims = await new Promise((resolve) => {
                const im = new Image();
                im.onload = () => resolve({ w: im.naturalWidth || 1024, h: im.naturalHeight || 1024 });
                im.onerror = () => resolve({ w: 1024, h: 1024 });
                im.src = masterUrl;
            });
            imgW = dims.w;
            imgH = dims.h;
        } catch {}
    }

    const existingCrop = String(entity.croppedAspect || '').trim();
    const studioPref = (cfg.imageAspectRatio && cfg.imageAspectRatio !== 'native' && cfg.imageAspectRatio !== 'random') ? cfg.imageAspectRatio : '';
    const candidateRatio = existingCrop || studioPref || '1:1';
    state.cropModalInfo = {
        targetKind,
        pool,
        idx,
        name: entity.name || 'Персонаж',
        sourceDataUrl: masterUrl,
        displayUrl: safeImgSrc(masterUrl),
        imgW,
        imgH,
        aspectRatio: parseAspectRatioNumber(candidateRatio) !== null ? candidateRatio : '1:1',
        zoom: 1,
        panX: 50,
        panY: cfg.imageCropFocus === 'center' ? 50 : 8,
        hasOriginalBackup: Boolean(entity.originalAvatarId),
    };
    renderWindow();
}

export function syncLiveCropperDom() {
    if (typeof document === 'undefined' || !state.cropModalInfo) return;
    const ci = state.cropModalInfo;
    const geom = computeLosslessCropGeometry(ci.imgW, ci.imgH, ci);
    const vp = document.getElementById('nmf-crop-vp');
    const img = document.getElementById('nmf-crop-img');
    if (vp) vp.style.aspectRatio = ci.aspectRatio.replace(':', ' / ');
    if (img) {
        img.style.width = `${geom.cssWidthPct.toFixed(3)}%`;
        img.style.height = `${geom.cssHeightPct.toFixed(3)}%`;
        img.style.left = `${geom.cssLeftPct.toFixed(3)}%`;
        img.style.top = `${geom.cssTopPct.toFixed(3)}%`;
    }
    const zLbl = document.getElementById('nmf-crop-zoom-val');
    if (zLbl) zLbl.textContent = `${Math.round(ci.zoom * 100)}% (${geom.outW}×${geom.outH}px)`;
    const pxSlider = document.getElementById('nmf-crop-panx');
    if (pxSlider && Number(pxSlider.value) !== Math.round(ci.panX)) pxSlider.value = String(Math.round(ci.panX));
    const pySlider = document.getElementById('nmf-crop-pany');
    if (pySlider && Number(pySlider.value) !== Math.round(ci.panY)) pySlider.value = String(Math.round(ci.panY));
}

export function attachCropperDragGestures(win) {
    const vp = win.querySelector('#nmf-crop-vp');
    if (!vp || !state.cropModalInfo) return;

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    vp.addEventListener('pointerdown', (e) => {
        if (!state.cropModalInfo) return;
        dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        try { vp.setPointerCapture(e.pointerId); } catch {}
    });

    vp.addEventListener('pointermove', (e) => {
        if (!dragging || !state.cropModalInfo) return;
        const ci = state.cropModalInfo;
        const rect = vp.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        const geom = computeLosslessCropGeometry(ci.imgW, ci.imgH, ci);
        if (geom.maxSX > 0.5) {
            const deltaPanX = -(dx / rect.width) * (geom.cropW / geom.maxSX) * 100;
            ci.panX = Math.max(0, Math.min(100, ci.panX + deltaPanX));
        }
        if (geom.maxSY > 0.5) {
            const deltaPanY = -(dy / rect.height) * (geom.cropH / geom.maxSY) * 100;
            ci.panY = Math.max(0, Math.min(100, ci.panY + deltaPanY));
        }
        syncLiveCropperDom();
    });

    const endDrag = () => { dragging = false; };
    vp.addEventListener('pointerup', endDrag);
    vp.addEventListener('pointercancel', endDrag);
}

export function renderArtCropperModal() {
    const ci = state.cropModalInfo;
    if (!ci) return '';
    const geom = computeLosslessCropGeometry(ci.imgW, ci.imgH, ci);
    const cfgForCrop = getSettings();
    const activeCropProviderIds = getSupportedAspectRatiosForImageConfig(cfgForCrop.imageSource, cfgForCrop.imageProfileId).supportedIds || [];
    const baseCropRatios = ['1:1', '2:3', '3:4', '4:5', '9:16', '3:2', '4:3', '5:4', '16:9', '21:9'];
    const mergedCropRatios = [...new Set([...baseCropRatios, ...activeCropProviderIds])];
    const ratios = mergedCropRatios.includes(ci.aspectRatio) ? mergedCropRatios : [ci.aspectRatio, ...mergedCropRatios];

    return `
    <div class="nmf-sheet-backdrop" id="nmf-cropper-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent);display:flex;align-items:center;gap:6px">
                    ${NMF_ICONS.crop} <span>Кадрирование арта · ${esc(ci.name)}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-cropper">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                <div class="nmf-panel">
                    <div class="nmf-chip-wrap" style="justify-content:center">
                        ${ratios.map((r) => `
                            <button type="button" class="nmf-chip ${ci.aspectRatio === r ? 'nmf-on' : ''}" data-act="crop-set-ratio" data-ratio="${r}">${r}</button>
                        `).join('')}
                    </div>

                    <div class="nmf-crop-wrap">
                        <div class="nmf-crop-viewport" id="nmf-crop-vp" style="aspect-ratio:${ci.aspectRatio.replace(':', ' / ')}">
                            <img id="nmf-crop-img" src="${esc(ci.displayUrl)}" alt="Crop" style="width:${geom.cssWidthPct.toFixed(3)}%;height:${geom.cssHeightPct.toFixed(3)}%;left:${geom.cssLeftPct.toFixed(3)}%;top:${geom.cssTopPct.toFixed(3)}%"/>
                            <div class="nmf-crop-grid-overlay"></div>
                        </div>
                        <div style="font-size:11px;color:var(--nmf-text-muted);text-align:center">
                            Двигайте арт пальцем прямо внутри рамки или ползунками ниже (без потери качества!)
                        </div>
                    </div>

                    <div class="nmf-field">
                        <label class="nmf-label"><span>Приближение (Zoom)</span><span id="nmf-crop-zoom-val">${Math.round(ci.zoom * 100)}% (${geom.outW}×${geom.outH}px)</span></label>
                        <input type="range" min="100" max="300" step="2" value="${Math.round(ci.zoom * 100)}" data-crop-range="zoom" style="width:100%;accent-color:var(--nmf-accent)"/>
                    </div>

                    <div class="nmf-grid-2-compact">
                        <div class="nmf-field">
                            <label class="nmf-label">Верх / Низ</label>
                            <input type="range" id="nmf-crop-pany" min="0" max="100" step="1" value="${Math.round(ci.panY)}" data-crop-range="panY" style="width:100%;accent-color:var(--nmf-accent)"/>
                        </div>
                        <div class="nmf-field">
                            <label class="nmf-label">Лево / Право</label>
                            <input type="range" id="nmf-crop-panx" min="0" max="100" step="1" value="${Math.round(ci.panX)}" data-crop-range="panX" style="width:100%;accent-color:var(--nmf-accent)"/>
                        </div>
                    </div>

                    <div class="nmf-btn-row" style="justify-content:center">
                        <button type="button" class="nmf-chip" data-act="crop-preset-face">Фокус на лицо</button>
                        <button type="button" class="nmf-chip" data-act="crop-preset-center">По центру</button>
                        ${ci.hasOriginalBackup ? `<button type="button" class="nmf-chip" style="border-color:var(--nmf-accent);color:var(--nmf-accent)" data-act="restore-uncropped-art">Вернуть полный оригинал</button>` : ''}
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot" style="justify-content:space-between;gap:8px">
                <button type="button" class="nmf-btn-secondary" data-act="close-cropper" ${state.cropSaving ? 'disabled' : ''}>Отмена</button>
                <button type="button" class="nmf-btn-primary" id="nmf-apply-crop-btn" style="flex:1" data-act="apply-art-crop" ${state.cropSaving ? 'disabled' : ''}>
                    ${NMF_ICONS.crop} ${state.cropSaving ? 'Сохраняем кадр без потери качества, подождите...' : 'Применить кадрирование'}
                </button>
            </div>
        </div>
    </div>`;
}


export function renderTranslateModal(sess) {
    if (!state.translateModalOpen) return '';
    const c = sess.card;
    const tr = c.savedTranslation;
    const defaultTarget = stripAccidentalLanguageBraces(sess.intake?.userLanguage) === '{{language}}'
        ? detectUserLocaleLanguage()
        : (stripAccidentalLanguageBraces(sess.intake?.userLanguage) || 'Русский');
    const curTarget = state.translateTargetLang || tr?.lang || defaultTarget;
    const presetVal = resolveLangPresetUiValue(curTarget);

    return `
    <div class="nmf-sheet-backdrop" id="nmf-translate-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent);display:flex;align-items:center;gap:6px">
                    ${NMF_ICONS.translate} <span>ИИ-Перевод карточки · ${esc(c.name || 'Черновик')}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-translate-modal">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                <div class="nmf-panel">
                    <div class="nmf-field">
                        <label class="nmf-label">На какой язык перевести карточку?</label>
                        <div class="nmf-grid-2-compact">
                            <select class="nmf-select" data-tr-preset="1">
                                ${LANGUAGE_PRESET_OPTIONS.filter((o) => !o.id.includes('Описание EN')).map((o) => `<option value="${esc(o.id)}" ${presetVal === o.id ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
                            </select>
                            <button type="button" class="nmf-btn-primary" style="height:36px" data-act="run-card-translation" ${state.busy ? 'disabled' : ''}>
                                ${NMF_ICONS.translate} Перевести
                            </button>
                        </div>
                        ${presetVal === '__custom__' ? `<input type="text" class="nmf-input" style="margin-top:5px!important" data-tr-custom="1" value="${esc(curTarget)}" placeholder="Впишите язык перевода..."/>` : ''}
                    </div>

                    ${tr ? `
                    <div class="nmf-warn-box" style="border-color:var(--nmf-accent);background:rgba(128,128,128,0.08)">
                        <span>Готов сохранённый перевод (<strong>${esc(tr.lang)}</strong>)! Сейчас он хранится отдельно и <strong>не затронул</strong> оригинал вашей карточки — выберите ниже: просто читать его здесь, заменить им карточку или сохранить переведённую копию в Хранилище.</span>
                    </div>

                    <div class="nmf-field">
                        <label class="nmf-label">Имя (${esc(tr.lang)})</label>
                        <input type="text" class="nmf-input" value="${esc(tr.name)}" readonly/>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Описание (Description)</label>
                        <textarea class="nmf-textarea" style="min-height:130px" readonly>${esc(tr.description)}</textarea>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Первое сообщение (First Message)</label>
                        <textarea class="nmf-textarea" style="min-height:130px" readonly>${esc(tr.first_mes)}</textarea>
                    </div>
                    ${(tr.personality || tr.scenario || tr.mes_example || tr.creator_notes) ? `
                    <details class="nmf-spoiler">
                        <summary><span>Остальные переведённые поля (Характер, Сценарий, Заметки)</span>${NMF_ICONS.chevronDown}</summary>
                        <div class="nmf-spoiler-body">
                            ${tr.personality ? `<div class="nmf-field"><label class="nmf-label">Характер</label><textarea class="nmf-textarea" style="min-height:60px" readonly>${esc(tr.personality)}</textarea></div>` : ''}
                            ${tr.scenario ? `<div class="nmf-field"><label class="nmf-label">Сценарий</label><textarea class="nmf-textarea" style="min-height:60px" readonly>${esc(tr.scenario)}</textarea></div>` : ''}
                            ${tr.creator_notes ? `<div class="nmf-field"><label class="nmf-label">Заметки автора</label><textarea class="nmf-textarea" style="min-height:54px" readonly>${esc(tr.creator_notes)}</textarea></div>` : ''}
                        </div>
                    </details>` : ''}
                    ` : `
                    <div class="nmf-empty-deck" style="padding:20px">
                        ${NMF_ICONS.translate}
                        <div style="font-size:12.5px;color:var(--nmf-text-muted)">Нажмите «Перевести» выше — ИИ бережно переведёт всю карточку и сохранит перевод здесь для просмотра, не трогая английский оригинал без вашего решения.</div>
                    </div>`}
                </div>
            </div>
            ${tr ? `
            <div class="nmf-sheet-foot" style="flex-wrap:wrap;justify-content:space-between">
                <button type="button" class="nmf-btn-secondary" data-act="close-translate-modal">Оставить только для чтения</button>
                <div class="nmf-btn-row">
                    <button type="button" class="nmf-btn-secondary" data-act="save-translation-to-vault">${NMF_ICONS.vault} Копию в Хранилище</button>
                    <button type="button" class="nmf-btn-primary" data-act="apply-translation-to-card">Сделать карточкой (${esc(tr.lang)})</button>
                </div>
            </div>` : ''}
        </div>
    </div>`;
}


// Pre-overwrite diff & backup confirmation sheet (fixes NMF-001 & Phase A diff requirement)
export function renderOverwriteConfirmModal() {
    const info = state.overwriteConfirmInfo;
    if (!info) return '';
    const { targetAvatar, diff, externalWarning } = info;

    return `
    <div class="nmf-sheet-backdrop" id="nmf-overwrite-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:14.5px;font-weight:700;color:var(--nmf-accent)">
                    Безопасное обновление оригинала · ${esc(targetAvatar)}
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="cancel-overwrite-confirm">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                <div class="nmf-panel">
                    ${externalWarning ? `
                    <div class="nmf-warn-box" style="border-color:#ff5c77;margin-bottom:8px">
                        ${NMF_ICONS.warn}
                        <span><strong>Внимание:</strong> файл «${esc(targetAvatar)}» был изменён в SillyTavern после его открытия в редакторе. Подтвердите запись только если вы уверены.</span>
                    </div>` : ''}

                    <div class="nmf-field">
                        <label class="nmf-label" style="color:var(--nmf-accent)">Будут обновлены только выбранные поля (${diff.changedFields.length}):</label>
                        <div class="nmf-chip-wrap" style="margin-top:4px">
                            ${diff.changedFields.map((f) => `<span class="nmf-chip nmf-on">${esc(f)}</span>`).join('')}
                        </div>
                    </div>

                    <div class="nmf-field" style="margin-top:8px">
                        <label class="nmf-label">Останутся строго без изменений:</label>
                        <div class="nmf-chip-wrap" style="margin-top:4px">
                            ${diff.preservedProtected.map((p) => `<span class="nmf-chip">${esc(p)}</span>`).join('')}
                        </div>
                    </div>

                    <div class="nmf-warn-box" style="margin-top:8px;font-size:11px">
                        ${NMF_ICONS.save}
                        <span>Перед записью исходный PNG и полный V2 JSON автоматически сохраняются в локальный сейф резервных копий NexusMatch Forge.</span>
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot" style="justify-content:flex-end">
                <div class="nmf-btn-row">
                    <button type="button" class="nmf-btn-secondary" data-act="cancel-overwrite-confirm">Отмена</button>
                    <button type="button" class="nmf-btn-primary" data-act="confirm-overwrite-execute" ${state.busy ? 'disabled' : ''}>
                        ${NMF_ICONS.save} Создать бэкап и обновить
                    </button>
                </div>
            </div>
        </div>
    </div>`;
}

export function renderPortraitLightboxModal() {
    const info = state.lightboxInfo;
    if (!info) return '';
    const safeSrc = safeImgSrc(info.displayUrl || info.imageUrl);
    const hasAppearance = Boolean(String(info.appearance || '').trim());
    const hasPrompt = Boolean(String(info.imagePrompt || '').trim());

    return `
    <div class="nmf-sheet-backdrop" id="nmf-lightbox-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:14.5px;font-weight:700;color:var(--nmf-accent);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                    Осмотр внешности и арта · ${esc(info.name || 'Персонаж')}
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-lightbox" title="Закрыть">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body">
                ${safeSrc ? `
                <div class="nmf-lightbox-stage">
                    <img src="${esc(safeSrc)}" alt="${esc(info.name || 'Portrait')}"/>
                </div>` : `
                <div class="nmf-empty-deck" style="padding:18px">
                    ${NMF_ICONS.image}
                    <div style="font-size:12px;color:var(--nmf-text-muted)">Портрет ещё не сгенерирован, но вы можете сохранить описание внешности и промпт ниже.</div>
                </div>`}

                <div class="nmf-panel">
                    <div class="nmf-field">
                        <label class="nmf-label">Описание внешности (можно подправить перед сохранением)</label>
                        <textarea class="nmf-textarea" id="nmf-lightbox-appearance" style="min-height:74px" placeholder="Черты лица, телосложение, одежда, детали образа...">${esc(info.appearance || '')}</textarea>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Визуальный промпт арта (EN)</label>
                        <textarea class="nmf-textarea" id="nmf-lightbox-prompt" style="min-height:58px" placeholder="Английский промпт внешности для генератора...">${esc(info.imagePrompt || '')}</textarea>
                    </div>
                    ${(detectImageExtensions().hasAny && getSettings().imageSource !== 'off') ? renderPromptRefineBox('lightbox', state.busy) : ''}
                    <div class="nmf-btn-row">
                        ${safeSrc ? `
                        <button type="button" class="nmf-btn-primary" style="flex:1" data-act="lightbox-download-img">
                            ${NMF_ICONS.download} ${esc(tx('Скачать арт', 'Download Art'))}
                        </button>
` : ''}
                        <button type="button" class="nmf-btn-secondary" style="flex:1" data-act="lightbox-copy-looks">
                            ${NMF_ICONS.copy} ${esc(tx('Копировать внешность', 'Copy Appearance'))}
                        </button>
                        <button type="button" class="nmf-btn-secondary" data-act="lightbox-save-txt">
                            ${NMF_ICONS.doc} .TXT
                        </button>
                    </div>
                    ${(safeSrc || hasAppearance || hasPrompt) ? `
                    <button type="button" class="nmf-btn-secondary" style="width:100%" data-act="lightbox-apply-to-editor" title="Перенести только этот портрет и внешность в текущий Профиль без чужого сюжета">
                        ${NMF_ICONS.editor} Забрать только эту внешность и арт в Профиль
                    </button>` : ''}
                </div>
            </div>
        </div>
    </div>`;
}


export function filterAndSortGridEntries(items = [], { isGacha = false, isVault = false } = {}) {
    const sortMode = state.gridSortMode || (isGacha ? 'stars_desc' : 'art_first');
    const filterMode = state.gridFilterMode || 'all';

    const indexed = items.map((item, origIdx) => {
        const hasArt = Boolean(resolveEntityDisplayUrl(item));
        const pSpec = resolvePuzzleTileSpec(item, hasArt);
        const shapeRank = pSpec.cls === 'nmf-tile-wide' ? 0 : (pSpec.cls === 'nmf-tile-tall' ? 1 : (hasArt ? 2 : 3));
        return { item, origIdx, hasArt, shapeRank };
    });

    const filtered = indexed.filter(({ item, hasArt }) => {
        if (filterMode === 'with_art') return hasArt;
        if (isGacha) {
            const st = Number(item?.stars) || 3;
            if (filterMode === 's5') return st >= 5;
            if (filterMode === 's4plus') return st >= 4;
            if (filterMode === 'fused') return Boolean(item?.fusedFromNames?.length);
        }
        return true;
    });

    filtered.sort((a, b) => {
        if (sortMode === 'stars_desc' && isGacha) {
            const sd = (Number(b.item?.stars) || 3) - (Number(a.item?.stars) || 3);
            if (sd !== 0) return sd;
            if (a.shapeRank !== b.shapeRank) return a.shapeRank - b.shapeRank;
            return a.origIdx - b.origIdx;
        }
        if (sortMode === 'art_first' || (sortMode === 'stars_desc' && !isGacha)) {
            if (a.hasArt !== b.hasArt) return a.hasArt ? -1 : 1;
            if (a.shapeRank !== b.shapeRank) return a.shapeRank - b.shapeRank;
            if (!isVault) {
                const cd = (Number(b.item?.compatibility) || 0) - (Number(a.item?.compatibility) || 0);
                if (cd !== 0) return cd;
            }
            return a.origIdx - b.origIdx;
        }
        if (sortMode === 'name_asc') {
            return String(a.item?.name || '').localeCompare(String(b.item?.name || ''), getUiLang() === 'en' ? 'en' : 'ru');
        }
        // 'newest' keeps natural chronological insertion order, pairing wide tiles cleanly
        return a.origIdx - b.origIdx;
    });

    return filtered;
}

export function renderGridSortFilterBar({ isGacha = false, totalCount = 0, shownCount = 0 } = {}) {
    if (totalCount < 2) return '';
    const sortVal = state.gridSortMode || (isGacha ? 'stars_desc' : 'art_first');
    const flt = state.gridFilterMode || 'all';
    const validForTab = isGacha ? flt : (flt === 'with_art' ? 'with_art' : 'all');

    return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:4px 0 2px">
        <div class="nmf-chip-wrap" style="gap:4px">
            <button type="button" class="nmf-chip ${validForTab === 'all' ? 'nmf-on' : ''}" data-act="set-grid-filter" data-flt="all">${esc(tx('Все', 'All'))} (${totalCount})</button>
            ${isGacha ? `
            <button type="button" class="nmf-chip ${validForTab === 's5' ? 'nmf-on' : ''}" data-act="set-grid-filter" data-flt="s5">${NMF_ICONS.star} ${esc(tx('5 зв.', '5 Stars'))}</button>
            <button type="button" class="nmf-chip ${validForTab === 's4plus' ? 'nmf-on' : ''}" data-act="set-grid-filter" data-flt="s4plus">${NMF_ICONS.star} ${esc(tx('4+ зв.', '4+ Stars'))}</button>
            <button type="button" class="nmf-chip ${validForTab === 'fused' ? 'nmf-on' : ''}" data-act="set-grid-filter" data-flt="fused">${esc(tx('Синтез', 'Fused'))}</button>` : ''}
            <button type="button" class="nmf-chip ${validForTab === 'with_art' ? 'nmf-on' : ''}" data-act="set-grid-filter" data-flt="with_art">${esc(tx('С артом', 'With Art'))}</button>
        </div>
        <select class="nmf-select" style="width:auto;max-width:168px;height:27px;font-size:10.5px;padding:0 7px" data-grid-sort="1">
            ${isGacha ? `<option value="stars_desc" ${sortVal === 'stars_desc' ? 'selected' : ''}>${esc(tx('По звёздам (5 -> 1)', 'By Stars (5 -> 1)'))}</option>` : ''}
            <option value="art_first" ${(sortVal === 'art_first' || (!isGacha && sortVal === 'stars_desc')) ? 'selected' : ''}>${esc(tx('С артом и по размеру', 'Art & Shape Grouped'))}</option>
            <option value="newest" ${sortVal === 'newest' ? 'selected' : ''}>${esc(tx('Сначала новые', 'Newest First'))}</option>
            <option value="name_asc" ${sortVal === 'name_asc' ? 'selected' : ''}>${esc(tx('По имени (А–Я)', 'By Name (A-Z)'))}</option>
        </select>
    </div>
    ${shownCount === 0 ? `<div style="padding:14px;text-align:center;font-size:12px;color:var(--nmf-text-muted);border:1px dashed var(--nmf-border);border-radius:6px">${esc(tx('По выбранному фильтру пока нет карточек.', 'No cards match the selected filter yet.'))}</div>` : ''}`;
}

// 2. MATCHES, GACHA COLLECTION (+ SACRIFICE & ALCHEMY), SAVED VAULT & PASSED ARCHIVE
export function renderGachaCollectionView(sess) {
    const gc = sess.gacha || (sess.gacha = createDefaultSession(1).gacha);
    const col = gc.collection || [];
    const slotIds = Array.isArray(gc.fusionSlotIds) ? gc.fusionSlotIds : [];
    const donors = slotIds.map((id) => col.find((x) => x.id === id)).filter(Boolean);
    const cfg = getSettings();
    const canArt = detectImageExtensions().hasAny && cfg.imageSource !== 'off';
    const altarBgStyle = REVEAL_ASSET_URLS.altar
        ? `background-image:url('${esc(REVEAL_ASSET_URLS.altar)}');`
        : '';

    const slotsHtml = [0, 1, 2].map((slotIdx) => {
        const d = donors[slotIdx] || null;
        if (!d) {
            return `
            <div class="nmf-fusion-slot">
                <span style="color:var(--nmf-text-muted)">${NMF_ICONS.plus}</span>
                <span style="font-family:var(--nmf-font-mono);font-size:9.5px;color:var(--nmf-text-muted)">${esc(slotIdx < 2 ? tx(`Слот #${slotIdx + 1}`, `Slot #${slotIdx + 1}`) : tx('Слот #3 (опц.)', 'Slot #3 (opt.)'))}</span>
            </div>`;
        }
        const dThumb = safeImgSrc(resolveEntityDisplayUrl(d));
        return `
        <div class="nmf-fusion-slot nmf-filled">
            <button type="button" style="position:absolute;top:2px;right:4px;background:none;border:none;color:var(--nmf-text-muted);cursor:pointer;font-weight:700" data-act="gacha-toggle-fusion-slot" data-id="${esc(d.id)}" title="${esc(tx('Убрать из слота', 'Remove from slot'))}">×</button>
            ${dThumb ? `<img class="nmf-fusion-thumb" src="${esc(dThumb)}" alt="Donor"/>` : `<span style="color:var(--nmf-accent)">${NMF_ICONS.primogem}</span>`}
            <div style="font-size:10.5px;font-weight:700;line-height:1.15;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.name.split(',')[0])}</div>
        </div>`;
    }).join('');

    const walletInfo = syncGachaWallClockCooldown(sess, cfg);
    const isFusingNow = Boolean(state.altarFusionBusy);
    const activeDonorsForAnim = state.altarDonorSnapshot?.length ? state.altarDonorSnapshot : donors;
    const altarMode = gc.altarMode === 'ascend' ? 'ascend' : 'fusion';
    const ascendTarget = col.find((x) => x.id === gc.ascendTargetId) || null;
    const ascendSacIds = Array.isArray(gc.ascendSacrificeIds)
        ? gc.ascendSacrificeIds.filter((id) => id !== gc.ascendTargetId)
        : [];
    const ascendSacrifices = ascendSacIds.map((id) => col.find((x) => x.id === id)).filter(Boolean);
    const ascendProg = evaluateGachaAscensionProgress(ascendTarget, ascendSacrifices);
    const eligibleTargets = col.filter((x) => (Number(x.stars) || 1) < 5);
    const eligibleSacrifices = col.filter((x) => (!ascendTarget || x.id !== ascendTarget.id) && !ascendSacIds.includes(x.id));
    const meterPct = ascendProg.requiredPoints > 0
        ? Math.min(100, Math.round((ascendProg.currentPoints / ascendProg.requiredPoints) * 100))
        : 0;
    const hasAscendActive = Boolean(ascendTarget || ascendSacrifices.length > 0);
    const altarSummaryTitle = altarMode === 'ascend'
        ? tx(`Алтарь · Возвышение${ascendTarget ? ` (${ascendProg.curStars} -> ${ascendProg.nextStars} зв.)` : ''}`, `Altar · Ascension${ascendTarget ? ` (${ascendProg.curStars} -> ${ascendProg.nextStars} st.)` : ''}`)
        : tx(`Алтарь · Слияние (${donors.length}/3)`, `Altar · Fusion (${donors.length}/3)`);

    return `
    ${state.lastSacrificeFailAlert ? `
    <div class="nmf-warn-box" style="border-color:#e63950;background:rgba(230,57,80,0.14);justify-content:space-between;align-items:center">
        <span style="color:#ffd5dc;font-weight:600">${esc(state.lastSacrificeFailAlert)}</span>
        <button type="button" class="nmf-chip nmf-ban" data-act="dismiss-sacrifice-fail">${esc(tx('Понятно', 'Dismiss'))}</button>
    </div>` : ''}

    <details class="nmf-spoiler" ${(donors.length > 0 || hasAscendActive || isFusingNow) ? 'open' : ''}>
        <summary><span>${NMF_ICONS.alchemy} ${esc(altarSummaryTitle)} · ${esc(tx('Молитв', 'Prayers'))}: ${cfg.gachaTimerEnabled === false ? '∞' : walletInfo.totalWishes}</span>${NMF_ICONS.chevronDown}</summary>
        <div class="nmf-spoiler-body" style="padding:0">
            <div class="nmf-altar-shrine ${isFusingNow ? 'nmf-altar-working' : ''}" style="${altarBgStyle}">
                <div class="nmf-altar-shrine-overlay">
                    ${isFusingNow ? `
                    <div class="nmf-altar-ritual-stage">
                        <div class="nmf-altar-ring-wrap">
                            <div class="nmf-altar-ring-outer"></div>
                            <div class="nmf-altar-ring-inner"></div>
                            <div class="nmf-altar-core-gem">${NMF_ICONS.alchemy}</div>
                        </div>
                        <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:#f5c25b">
                            ${esc(altarMode === 'ascend' ? tx('Алтарь возвышает звезду героя...', 'The Altar is ascending the card star...') : tx('Алтарь сплетает карточки воедино...', 'The Altar is weaving cards into a new soul...'))}
                        </div>
                        <div class="nmf-altar-donor-converge">
                            ${activeDonorsForAnim.map((dn) => `<span class="nmf-altar-donor-orb">${esc(String(dn.name || '').split(',')[0])}</span>`).join('')}
                        </div>
                        <button type="button" class="nmf-btn-secondary nmf-btn-danger" style="height:30px;font-size:11px" data-act="cancel-busy">
                            ${NMF_ICONS.close} ${esc(tx('Прервать ритуал', 'Abort Ritual'))}
                        </button>
                    </div>` : `
                    <div class="nmf-seg-bar" style="margin-bottom:4px">
                        <button type="button" class="nmf-seg-btn ${altarMode === 'fusion' ? 'nmf-active' : ''}" data-act="set-gacha-altar-mode" data-amode="fusion">
                            ${NMF_ICONS.alchemy} ${esc(tx('Слияние (2–3 карты)', 'Fusion (2-3 Cards)'))}
                        </button>
                        <button type="button" class="nmf-seg-btn ${altarMode === 'ascend' ? 'nmf-active' : ''}" data-act="set-gacha-altar-mode" data-amode="ascend">
                            ${NMF_ICONS.ascendStar} ${esc(tx('Возвышение (+1 зв.)', 'Ascension (+1 st.)'))}
                        </button>
                    </div>

                    ${altarMode === 'ascend' ? `
                    <div style="display:flex;flex-direction:column;gap:8px;text-align:left">
                        <div style="font-size:11.5px;line-height:1.42;color:var(--nmf-text-muted)">
                            ${esc(tx('Пошаговое возвышение ровно на 1 звезду за ритуал: для подъёма с S на (S+1) зв. нужно S очков жертв (1 зв. даёт 1 очко, 2 зв. — 2 очка и т.д.). Жертвенные карты исчезают навсегда.', 'Step-by-step +1 star per ritual: raising S to (S+1) stars requires S sacrifice points (1 st. = 1 pt, 2 st. = 2 pts, etc.). Sacrificed cards are consumed permanently.'))}
                        </div>

                        <div class="nmf-field" style="margin:0">
                            <label class="nmf-label">${esc(tx('1. Кого возвышаем (1–4 зв.)', '1. Card to Ascend (1-4 st.)'))}</label>
                            <select class="nmf-select" data-gacha-ascend="target" ${sess.frozen ? 'disabled' : ''}>
                                <option value="">${esc(eligibleTargets.length ? tx('— Выберите карту (или нажмите «+ Алтарь» ниже) —', '— Pick a card (or tap "+ Altar" below) —') : tx('Нет карт 1–4 зв. для возвышения', 'No 1-4 st. cards available to ascend'))}</option>
                                ${eligibleTargets.map((et) => `<option value="${esc(et.id)}" ${gc.ascendTargetId === et.id ? 'selected' : ''}>${esc(et.name)} (${et.stars || 1} -> ${(Number(et.stars) || 1) + 1} ${esc(tx('зв.', 'st.'))})</option>`).join('')}
                            </select>
                        </div>

                        ${ascendTarget ? `
                        <div style="padding:8px 10px;border:1px solid var(--nmf-border-active);border-radius:var(--nmf-radius);background:rgba(8,10,16,0.72);display:flex;flex-direction:column;gap:6px">
                            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12px">
                                <strong style="color:var(--nmf-accent)">${esc(ascendTarget.name.split(',')[0])} · ${ascendProg.curStars} -> ${ascendProg.nextStars} ${esc(tx('зв.', 'st.'))}</strong>
                                <span style="font-family:var(--nmf-font-mono);font-size:11px;color:${ascendProg.canAscend ? '#8ce99a' : 'var(--nmf-text-muted)'}">
                                    ${esc(tx(`Очки жертв: ${ascendProg.currentPoints} / ${ascendProg.requiredPoints}`, `Sacrifice pts: ${ascendProg.currentPoints} / ${ascendProg.requiredPoints}`))}
                                </span>
                            </div>
                            <div class="nmf-ascend-meter"><div class="nmf-ascend-meter-fill" style="width:${meterPct}%"></div></div>
                            ${ascendSacrifices.length > 0 ? `
                            <div class="nmf-chip-wrap" style="margin-top:2px">
                                ${ascendSacrifices.map((sc) => `
                                <button type="button" class="nmf-chip nmf-ban" data-act="remove-ascend-sacrifice" data-id="${esc(sc.id)}" title="${esc(tx('Убрать из жертв', 'Remove sacrifice'))}">
                                    ${esc(sc.name.split(',')[0])} (${sc.stars || 1} ${esc(tx('зв.', 'st.'))}) ×
                                </button>`).join('')}
                            </div>` : `<span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx(`Отметьте карты в жертву ниже («+ Алтарь») или добавьте из списка — нужно ещё ${ascendProg.missingPoints} очк.`, `Select sacrifice cards below ("+ Altar") or pick from list — need ${ascendProg.missingPoints} more pt(s).`))}</span>`}

                            ${!ascendProg.canAscend && eligibleSacrifices.length > 0 ? `
                            <select class="nmf-select" data-gacha-ascend="addSacrifice" ${sess.frozen ? 'disabled' : ''}>
                                <option value="">${esc(tx('+ Добавить карту в жертву...', '+ Add sacrifice card...'))}</option>
                                ${eligibleSacrifices.map((es) => `<option value="${esc(es.id)}">${esc(es.name)} (+${es.stars || 1} ${esc(tx('очк.', 'pt'))})</option>`).join('')}
                            </select>` : ''}
                        </div>

                        <div class="nmf-toggle-line" data-act="toggle-gacha-ascend-ai">
                            <div class="nmf-toggle-copy">
                                <strong>${esc(tx('Чистое улучшение карты с ИИ', 'Clean AI Tier Upgrade'))}</strong>
                                <small>${esc(gc.ascendWithAi !== false
                                    ? tx('ИИ сразу обогащает описание, костюм и образ карты под новую звезду (без «спустя время»)', 'AI enriches card description, outfit & visual presence right here and now (zero timeskip)')
                                    : tx('Режим экономии (0 токенов): мгновенно поднимает звезду за жертвы без переписывания текста', 'Quota-saver (0 tokens): upgrades star rank immediately without rewriting text'))}</small>
                            </div>
                            <div class="nmf-switch ${gc.ascendWithAi !== false ? 'nmf-on' : ''}"></div>
                        </div>

                        ${gc.ascendWithAi !== false ? `
                        ${canArt ? `
                        <div class="nmf-toggle-line" data-act="toggle-gacha-ascend-art">
                            <div class="nmf-toggle-copy">
                                <strong>${esc(tx('Сразу нарисовать новый арт', 'Automatically Render New Art'))}</strong>
                                <small>${esc(tx('Сразу выдать готовую возвышенную карту с новой обложкой в 1 нажатие без лишних окон', 'Deliver the upgraded card with its brand-new cover in one tap with zero extra popups'))}</small>
                            </div>
                            <div class="nmf-switch ${gc.ascendUpdateArt !== false ? 'nmf-on' : ''}"></div>
                        </div>
                        <div class="nmf-toggle-line" data-act="toggle-gacha-altar-review-modal">
                            <div class="nmf-toggle-copy">
                                <strong>${esc(tx('Ручная правка промпта перед фото (по желанию)', 'Review Visual Prompt Before Art (Optional)'))}</strong>
                                <small>${esc(tx('Выключено по умолчанию — включите, только если хотите сами править английский промпт до рендера', 'Off by default — turn on only if you want to manually edit the English visual prompt first'))}</small>
                            </div>
                            <div class="nmf-switch ${gc.altarReviewPromptModal ? 'nmf-on' : ''}"></div>
                        </div>` : ''}
                        ${renderExpandableTextareaHtml({
                            dataAttr: 'data-gacha="ascendHint"',
                            value: gc.ascendHint || '',
                            placeholder: tx('Пожелания к улучшению и образу (по желанию: детали одежды, атмосфера, поза)...', 'Optional upgrade & outfit wishes (attire details, mood, pose)...'),
                            minHeight: 48,
                            disabled: sess.frozen,
                            fsKind: 'gacha',
                            fsField: 'ascendHint',
                            fsTitle: tx('Пожелания к Возвышению карты', 'Card Upgrade Wishes'),
                        })}` : ''}` : ''}

                        <div class="nmf-toggle-line" data-act="toggle-gacha-ascend-portref">
                            <div class="nmf-toggle-copy">
                                <strong>${esc(tx('Отправлять прежний портрет', 'Send Previous Portrait'))}</strong>
                                <small>${esc(tx('Сохраняет узнаваемые черты героя при перерисовке (если у карты есть арт и выбранная модель поддерживает референсы)', 'Preserves recognizable features when redrawing (if the card has art and the active model supports image inputs)'))}</small>
                            </div>
                            <div class="nmf-switch ${gc.ascendKeepPortraitRef ? 'nmf-on' : ''}"></div>
                        </div>

                        <div class="nmf-btn-row">
                            ${hasAscendActive ? `<button type="button" class="nmf-btn-secondary" data-act="gacha-clear-ascend">${esc(tx('Очистить', 'Clear'))}</button>` : ''}
                            <button type="button" class="nmf-btn-primary" style="flex:1" data-act="gacha-run-ascend" ${state.busy || sess.frozen || !ascendProg.canAscend ? 'disabled' : ''}>
                                ${NMF_ICONS.ascendStar} ${esc(ascendTarget
                                    ? (ascendProg.canAscend
                                        ? tx(`Возвысить до ${ascendProg.nextStars} зв.`, `Ascend to ${ascendProg.nextStars} st.`)
                                        : tx(`Нужно ещё ${ascendProg.missingPoints} очк. жертв`, `Need ${ascendProg.missingPoints} more pt(s)`))
                                    : tx('Выберите карту 1–4 зв.', 'Select a 1-4 st. card'))}
                            </button>
                        </div>
                    </div>` : `
                    <div class="nmf-fusion-slots">${slotsHtml}</div>
                    ${donors.length >= 2 ? `
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-gacha="fusionHint"',
                        value: gc.fusionHint || '',
                        placeholder: tx('Направление синтеза по желанию (текстом или тегами)...', 'Optional fusion direction (free text or tags)...'),
                        minHeight: 50,
                        disabled: sess.frozen,
                        fsKind: 'gacha',
                        fsField: 'fusionHint',
                        fsTitle: tx('Направление Алтаря Слияния', 'Altar Fusion Direction'),
                    })}
                    ${canArt && donors.some((d) => Boolean(resolveEntityAvatarUrl(d))) ? `
                    <div class="nmf-toggle-line" data-act="toggle-gacha-fusion-artrefs">
                        <span style="font-size:11.5px;font-weight:600">${esc(tx('Учесть портреты доноров при генерации арта', 'Blend donor portraits when generating art'))}</span>
                        <div class="nmf-switch ${gc.fusionArtRefs ? 'nmf-on' : ''}"></div>
                    </div>` : ''}` : ''}
                    <div class="nmf-btn-row">
                        ${donors.length > 0 ? `<button type="button" class="nmf-btn-secondary" data-act="gacha-clear-fusion">${esc(tx('Очистить', 'Clear'))}</button>` : ''}
                        <button type="button" class="nmf-btn-primary" style="flex:1" data-act="gacha-run-fusion" ${state.busy || sess.frozen || donors.length < 2 ? 'disabled' : ''}>
                            ${NMF_ICONS.alchemy} ${esc(donors.length >= 2 ? tx(`Синтезировать нового героя (${donors.length})`, `Synthesize New Hero (${donors.length})`) : tx('Отметьте 2–3 карты ниже', 'Select 2-3 cards below'))}
                        </button>
                    </div>`}
                    `}
                </div>
            </div>
        </div>
    </details>

    ${col.length === 0 ? `
    <div class="nmf-empty-deck">
        <div style="color:var(--nmf-accent)">${NMF_ICONS.primogem}</div>
        <div style="font-family:var(--nmf-font-title);font-size:16px;font-weight:700">${esc(tx('Коллекция Гачи пока пуста', 'Gacha Collection is empty'))}</div>
        <button type="button" class="nmf-btn-primary" data-act="go-to-gacha-banner">${NMF_ICONS.primogem} ${esc(tx('Перейти к Баннеру Гачи', 'Go to Gacha Banner'))}</button>
    </div>` : (() => {
        const sortedCol = filterAndSortGridEntries(col, { isGacha: true });
        return `
    ${renderGridSortFilterBar({ isGacha: true, totalCount: col.length, shownCount: sortedCol.length })}
    <div class="nmf-mosaic-grid">
        ${sortedCol.map(({ item: c, origIdx: idx }) => {
            const thumbUrl = safeImgSrc(resolveEntityDisplayUrl(c));
            const isLoading = state.loadingArtIds.has(c.id);
            const fSpec = resolveDisplayOrCoverSpec(c, thumbUrl, isLoading, state.artErrors.get(c.id) || '');
            const pSpec = resolvePuzzleTileSpec(c, Boolean(thumbUrl));
            const tileCls = fSpec.isReal ? pSpec.cls : 'nmf-tile-square';
            const inSlot = altarMode === 'ascend'
                ? (gc.ascendTargetId === c.id || ascendSacIds.includes(c.id))
                : slotIds.includes(c.id);
            const altarBtnLabel = altarMode === 'ascend'
                ? (gc.ascendTargetId === c.id
                    ? tx('Цель', 'Target')
                    : (ascendSacIds.includes(c.id) ? tx('Жертва', 'Sacrifice') : tx('+ Алтарь', '+ Altar')))
                : (inSlot ? tx('В Алтаре', 'In Altar') : tx('+ Алтарь', '+ Altar'));
            const sacGain = computeSacrificeWishGain(c.stars);
            const sealedArt = fSpec.isReal && isArtWaitingToOpen(c.id);
            return `
        <div class="nmf-match-tile ${tileCls}" style="${fSpec.isReal ? pSpec.style : ''}border-color:${inSlot ? 'var(--nmf-accent)' : (c.stars >= 5 ? 'rgba(245,194,91,0.68)' : (c.stars === 4 ? 'rgba(192,132,252,0.55)' : 'var(--nmf-border)'))}">
            <div class="nmf-match-click-zone" data-act="${sealedArt ? '' : 'open-cand-dossier'}" data-pool="gacha_collection" data-idx="${idx}" title="${esc(tx('Открыть полную анкету персонажа', 'Open full character dossier'))}">
                <div class="nmf-match-thumb nmf-tappable-photo">
                    ${fSpec.src ? `<img class="${fSpec.isReal ? consumeFreshArtClass(c.id).trim() : ''}" src="${esc(fSpec.src)}" alt="Card"/>` : ''}
                    ${fSpec.isReal ? renderSealedArtVeilHtml(c.id) : ''}
                    <div style="position:absolute;top:6px;left:6px;right:6px;display:flex;justify-content:space-between;align-items:center;z-index:2">
                        <span class="nmf-star-pill">${renderStarsRowHtml(c.stars)}</span>
                        ${c.fusedFromNames?.length ? `<span style="font-family:var(--nmf-font-mono);font-size:8.5px;padding:2px 5px;border-radius:3px;background:rgba(5,8,14,0.84);border:1px solid var(--nmf-accent);color:var(--nmf-accent)">${esc(tx('СИНТЕЗ', 'FUSION'))}</span>` : ''}
                    </div>
                    <div class="nmf-match-thumb-ov">
                        <div style="font-family:var(--nmf-font-title);font-size:13.5px;font-weight:700;line-height:1.2">${esc(c.name)}</div>
                        <div class="nmf-tile-arch" style="color:${c.stars >= 5 ? '#f5c25b' : 'var(--nmf-accent-2)'}">${esc(c.epithet || c.archetype || '')}</div>
                    </div>
                </div>
                <div class="nmf-tile-pitch">
                    ${esc(c.pitch || '')}
                </div>
            </div>
            <div style="padding:0 8px 8px;display:flex;flex-direction:column;gap:5px">
                <div class="nmf-tile-actions" style="padding:0">
                    <button type="button" class="nmf-btn-primary" style="flex:1;font-size:10.5px;padding:0 6px" data-act="expand-gacha" data-idx="${idx}" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${esc(tx('Собрать', 'Build'))}
                    </button>
                    <button type="button" class="nmf-btn-secondary ${inSlot ? 'nmf-active' : ''}" style="font-size:10px;padding:0 7px" data-act="gacha-toggle-fusion-slot" data-id="${esc(c.id)}" title="${esc(tx('Добавить/убрать в Алтаре', 'Toggle Altar slot'))}">
                        ${esc(altarBtnLabel)}
                    </button>
                </div>
                <div class="nmf-tile-actions" style="padding:0">
                    <button type="button" class="nmf-icon-btn" style="flex:1;font-size:10px;padding:0 5px" data-act="sacrifice-gacha-idx" data-idx="${idx}" title="${esc(tx(`Принести карту в жертву ради +${sacGain} Молитв`, `Sacrifice card for +${sacGain} Prayers`))}">
                        ${NMF_ICONS.sacrifice} +${sacGain}
                    </button>
                    ${canArt ? (isLoading
                        ? `<button type="button" class="nmf-icon-btn nmf-sq" style="border-color:#ff6b86;color:#ff8fa0" data-act="stop-cand-art" data-id="${esc(c.id)}" title="${esc(tx('Остановить рендер', 'Stop art'))}">${NMF_ICONS.close}</button>`
                        : `<button type="button" class="nmf-icon-btn nmf-sq" data-act="gen-gacha-item-art" data-id="${esc(c.id)}" title="${esc(tx('Сделать/переснять арт', 'Generate art'))}">${NMF_ICONS.image}</button>`) : ''}
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="open-gacha-ban-card" data-id="${esc(c.id)}" title="${esc(tx('Заблокировать теги из этой карты', 'Block tags from this card'))}">${NMF_ICONS.dislike}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="edit-cand" data-pool="gacha_collection" data-idx="${idx}" title="${esc(tx('Править', 'Edit'))}">${NMF_ICONS.editSmall}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="del-gacha" data-idx="${idx}" title="${esc(tx('Удалить', 'Delete'))}">${NMF_ICONS.trash}</button>
                </div>
            </div>
        </div>`;
        }).join('')}
    </div>`;
    })()}`;
}

export function renderSavedVaultView(sess) {
    const cfg = getSettings();
    const vault = cfg.savedVault || [];

    const vaultNotice = `
    <div class="nmf-panel nmf-panel-sub" style="padding:8px 10px;font-size:11px;line-height:1.42;color:var(--nmf-text-muted)">
        <strong style="color:var(--nmf-accent)">${esc(tx('Хранилище внутри расширения:', 'Internal Extension Vault:'))}</strong>
        ${esc(tx(
            ' здесь бережно хранятся ваши отложенные карточки с артами внутри NexusMatch Forge. Любую карточку можно сразу отправить в SillyTavern или распаковать обратно в Профиль.',
            ' safely stores your shelved cards & artworks inside NexusMatch Forge. Send any card directly to SillyTavern or unpack it back into Profile anytime.',
        ))}
    </div>`;

    if (vault.length === 0) {
        return `
        ${vaultNotice}
        <div class="nmf-empty-deck">
            <div style="color:var(--nmf-accent)">${NMF_ICONS.vault}</div>
            <div style="font-family:var(--nmf-font-title);font-size:16px;font-weight:700">${esc(tx('Хранилище пока пусто', 'Vault is Empty'))}</div>
            <div style="font-size:12px;color:var(--nmf-text-muted);max-width:320px">
                ${esc(tx(
                    'В «Профиле» нажмите «В Хранилище», чтобы сохранить готовую карточку (текст + арт) внутри расширения и освободить лист под нового героя!',
                    'In Profile, tap "To Vault" to store your finished card (text + art) inside the extension and clear the sheet for a new character!',
                ))}
            </div>
        </div>`;
    }

    const sortedVault = filterAndSortGridEntries(vault, { isGacha: false, isVault: true });

    return `
    ${vaultNotice}
    ${renderGridSortFilterBar({ isGacha: false, totalCount: vault.length, shownCount: sortedVault.length })}
    <div class="nmf-mosaic-grid">
        ${sortedVault.map(({ item: v, origIdx: idx }) => {
            const thumbUrl = safeImgSrc(resolveEntityDisplayUrl(v));
            const fSpec = resolveDisplayOrCoverSpec(v, thumbUrl, false, '');
            const pSpec = resolvePuzzleTileSpec(v, Boolean(thumbUrl));
            const tileCls = fSpec.isReal ? pSpec.cls : 'nmf-tile-square';
            return `
            <div class="nmf-match-tile ${tileCls}" style="${fSpec.isReal ? pSpec.style : ''}">
                <div class="nmf-match-click-zone">
                    <div class="nmf-match-thumb nmf-tappable-photo" data-act="open-vault-lightbox" data-idx="${idx}">
                        ${fSpec.src ? `<img src="${esc(fSpec.src)}" alt="Vault"/>` : ''}
                        <div class="nmf-match-thumb-ov">
                            <div style="font-family:var(--nmf-font-title);font-size:13.5px;font-weight:700;line-height:1.2">${esc(v.name || tx('Без имени', 'Untitled'))}</div>
                            <div class="nmf-tile-arch" style="color:var(--nmf-accent)">${esc(formatCounterStat(v.description, cfg, { compact: true }))} · ${v.savedTranslation ? `${esc(tx('Перевод:', 'Translated:'))} ${esc(v.savedTranslation.lang)}` : esc(tx('В Хранилище', 'In Vault'))}</div>
                        </div>
                    </div>
                    <div class="nmf-tile-pitch">
                        ${esc(v.description || v.first_mes || '')}
                    </div>
                </div>
                <div class="nmf-tile-actions">
                    <button type="button" class="nmf-btn-primary" style="flex:1;font-size:10.5px;padding:0 5px" data-act="save-vault-to-tavern" data-idx="${idx}" ${state.busy ? 'disabled' : ''}>${esc(tx('В Таверну', 'To Tavern'))}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="load-vault-to-editor" data-idx="${idx}" ${sess.frozen ? 'disabled' : ''} title="${esc(tx('Открыть в Редакторе', 'Open in Editor'))}">${NMF_ICONS.editSmall}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="export-vault-png" data-idx="${idx}" title="${esc(tx('Скачать PNG V2', 'Download V2 PNG'))}">${NMF_ICONS.download}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="del-vault-item" data-idx="${idx}" title="${esc(tx('Удалить', 'Delete'))}">${NMF_ICONS.trash}</button>
                </div>
            </div>`;
        }).join('')}
    </div>`;
}

export function renderMatchesTab(sess) {
    const cfg = getSettings();
    const liked = sess.tinder.liked || [];
    const gachaCol = sess.gacha?.collection || [];
    const conceptCol = sess.conceptLab?.vault || [];
    const photoCol = sess.photoLab?.drafts || [];
    const musicCol = cfg.savedAudioVibes || [];
    const passed = sess.tinder.passed || [];
    const vault = cfg.savedVault || [];
    const sub = ['liked', 'gacha_collection', 'concept_collection', 'photo_collection', 'music_collection', 'passed', 'vault'].includes(state.matchesSubTab)
        ? state.matchesSubTab
        : 'liked';

    const colHead = `
    <div class="nmf-page-head" style="padding-bottom:2px">
        <h1 class="nmf-page-h1" style="font-size:clamp(22px,4.8vw,28px)">${esc(tx('Коллекция и Хранилище', 'Collection & Vault'))}</h1>
        <p class="nmf-page-lead" style="margin-top:4px;font-size:12.5px">${esc(tx('Мэтчи, Гача, Концепт-арты, Образы, Музыка с плеером, архив и Хранилище карточек.', 'Matches, Gacha, Concept Arts, Images, Music Vault with player, archive, and Card Vault.'))}</p>
    </div>
    <nav class="nmf-underline-tabs" aria-label="${esc(tx('Разделы коллекции', 'Collection tabs'))}">
        <button type="button" class="nmf-utab ${sub === 'liked' ? 'nmf-active' : ''}" data-act="matches-sub" data-sub="liked">${esc(tx('Мэтчи', 'Matches'))}<em>${liked.length}</em></button>
        <button type="button" class="nmf-utab ${sub === 'gacha_collection' ? 'nmf-active' : ''}" data-act="matches-sub" data-sub="gacha_collection">${esc(tx('Гача', 'Gacha'))}<em>${gachaCol.length}</em></button>
        <button type="button" class="nmf-utab ${sub === 'concept_collection' ? 'nmf-active' : ''}" data-act="matches-sub" data-sub="concept_collection">${esc(tx('Концепт Арты', 'Concept Arts'))}<em>${conceptCol.length}</em></button>
        <button type="button" class="nmf-utab ${sub === 'photo_collection' ? 'nmf-active' : ''}" data-act="matches-sub" data-sub="photo_collection">${esc(tx('Образы', 'Images'))}<em>${photoCol.length}</em></button>
        <button type="button" class="nmf-utab ${sub === 'music_collection' ? 'nmf-active' : ''}" data-act="matches-sub" data-sub="music_collection">${esc(tx('Музыка', 'Music'))}<em>${musicCol.length}</em></button>
        <button type="button" class="nmf-utab ${sub === 'passed' ? 'nmf-active' : ''}" data-act="matches-sub" data-sub="passed">${esc(tx('Мимо', 'Passed'))}<em>${passed.length}</em></button>
        <button type="button" class="nmf-utab ${sub === 'vault' ? 'nmf-active' : ''}" data-act="matches-sub" data-sub="vault">${esc(tx('Хранилище', 'Vault'))}<em>${vault.length}</em></button>
    </nav>`;

    if (sub === 'gacha_collection') return `${colHead}${renderGachaCollectionView(sess)}`;
    if (sub === 'concept_collection') {
        return `${colHead}${renderConceptCollectionViewHtml({ sess, state, esc, safeImgSrc, resolveDisplayOrCoverSpec, resolvePuzzleTileSpec })}`;
    }
    if (sub === 'photo_collection') {
        return `${colHead}${renderPhotoCollectionViewHtml({ sess, state, esc, safeImgSrc, resolveDisplayOrCoverSpec, resolvePuzzleTileSpec })}`;
    }
    if (sub === 'music_collection') {
        return `${colHead}${renderMusicVaultCollectionHtml({ sess, cfg, state, esc, rosterChars: state.rosterChars || [] })}`;
    }
    if (sub === 'vault') return `${colHead}${renderSavedVaultView(sess)}`;

    const isPassedView = sub === 'passed';
    const items = isPassedView ? passed : liked;
    const sortedItems = filterAndSortGridEntries(items, { isGacha: false });

    return `
    ${colHead}
    ${items.length === 0 ? `
    <div class="nmf-empty-deck">
        <div style="color:var(--nmf-accent)">${isPassedView ? NMF_ICONS.undo : NMF_ICONS.heart}</div>
        <div style="font-family:var(--nmf-font-title);font-size:16px;font-weight:700">${isPassedView ? 'В архиве «Мимо» пусто' : 'Пока нет сохранённых Мэтчей'}</div>
    </div>` : `
    ${renderGridSortFilterBar({ isGacha: false, totalCount: items.length, shownCount: sortedItems.length })}
    <div class="nmf-mosaic-grid">
        ${sortedItems.map(({ item: c, origIdx: idx }) => {
            const thumbUrl = safeImgSrc(resolveEntityDisplayUrl(c));
            const isLoading = state.loadingArtIds.has(c.id);
            const fSpec = resolveDisplayOrCoverSpec(c, thumbUrl, isLoading, state.artErrors.get(c.id) || '');
            const pSpec = resolvePuzzleTileSpec(c, Boolean(thumbUrl));
            const tileCls = fSpec.isReal ? pSpec.cls : 'nmf-tile-square';
            const sealedArt = fSpec.isReal && isArtWaitingToOpen(c.id);
            return `
        <div class="nmf-match-tile ${tileCls}" style="${fSpec.isReal ? pSpec.style : ''}">
            <div class="nmf-match-click-zone" data-act="${sealedArt ? '' : 'open-cand-dossier'}" data-pool="${isPassedView ? 'passed' : 'liked'}" data-idx="${idx}" title="${esc(tx('Открыть полную анкету персонажа', 'Open full character dossier'))}">
                <div class="nmf-match-thumb nmf-tappable-photo">
                    ${fSpec.src ? `<img class="${fSpec.isReal ? consumeFreshArtClass(c.id).trim() : ''}" src="${esc(fSpec.src)}" alt="Card"/>` : ''}
                    ${fSpec.isReal ? renderSealedArtVeilHtml(c.id) : ''}
                    <div class="nmf-match-thumb-ov">
                        <div style="font-family:var(--nmf-font-title);font-size:13.5px;font-weight:700;line-height:1.2">${esc(c.name)}</div>
                        ${c.archetype ? `<div class="nmf-tile-arch">${esc(c.archetype)}</div>` : ''}
                    </div>
                </div>
                <div class="nmf-tile-pitch">
                    ${esc(c.pitch || '')}
                </div>
            </div>
            <div class="nmf-tile-actions">
                <button type="button" class="nmf-btn-primary" style="flex:1;font-size:10.5px;padding:0 6px" data-act="${isPassedView ? 'expand-passed' : 'expand-liked'}" data-idx="${idx}" ${state.busy || sess.frozen ? 'disabled' : ''}>${esc(tx('Собрать', 'Build'))}</button>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="edit-cand" data-pool="${isPassedView ? 'passed' : 'liked'}" data-idx="${idx}" title="${esc(tx('Править', 'Edit'))}">${NMF_ICONS.editSmall}</button>
                ${isPassedView
                    ? `<button type="button" class="nmf-icon-btn nmf-sq" data-act="restore-passed-to-deck" data-idx="${idx}" title="${esc(tx('Вернуть в ленту Свайпов', 'Restore to Swipe Deck'))}">${NMF_ICONS.undo}</button>`
                    : `<button type="button" class="nmf-icon-btn nmf-sq" data-act="send-cand-to-blitz" data-source="tinder" data-ref="liked:${esc(c.id)}" title="${esc(tx('Раскрыть в Блице', 'Send to Blitz'))}">${NMF_ICONS.blitz}</button>`}
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="${isPassedView ? 'del-passed' : 'del-liked'}" data-idx="${idx}" title="${esc(tx('Удалить', 'Delete'))}">${NMF_ICONS.trash}</button>
            </div>
        </div>`;
        }).join('')}
    </div>`}`;
}

// Shared clean Question Card renderer (checkable option rows that do NOT overwrite custom input!)
export function renderCheckableQuestionCard(q, idx, { skipAct, regenAct, optAct, ansAttr, disabled = false }) {
    const picked = Array.isArray(q.selectedOptions) ? q.selectedOptions : [];
    const hasDecision = !q.skipped && (picked.length > 0 || Boolean(String(q.answer || '').trim()));
    return `
    <div class="nmf-q-card ${q.skipped ? 'nmf-q-skipped' : ''} ${hasDecision ? 'nmf-q-answered' : ''}">
        <div class="nmf-q-topbar">
            <span class="nmf-q-num">ВОПРОС #${idx + 1}${picked.length ? ` · ОТМЕЧЕНО: ${picked.length}` : ''}</span>
            <div class="nmf-btn-row">
                <button type="button" class="nmf-chip ${q.skipped ? 'nmf-on' : ''}" data-act="${skipAct}" data-idx="${idx}">${q.skipped ? 'Пропущен' : 'Скип'}</button>
                <button type="button" class="nmf-chip" data-act="${regenAct}" data-idx="${idx}" ${disabled ? 'disabled' : ''}>Другой</button>
            </div>
        </div>
        <div class="nmf-q-title">${esc(q.question)}</div>
        ${(!q.skipped && Array.isArray(q.options) && q.options.length > 0) ? `
        <div class="nmf-q-opt-list">
            ${q.options.map((opt, optIdx) => {
                const isChecked = picked.includes(opt);
                return `
                <button type="button" class="nmf-q-opt-item ${isChecked ? 'nmf-checked' : ''}" data-act="${optAct}" data-idx="${idx}" data-opt-idx="${optIdx}">
                    <span class="nmf-q-check-box">${isChecked ? NMF_ICONS.check : ''}</span>
                    <span style="flex:1">${esc(opt)}</span>
                </button>`;
            }).join('')}
        </div>` : ''}
        ${!q.skipped ? (() => {
            const fsKindForQ = ansAttr === 'data-blitz-ans'
                ? 'blitzAns'
                : (ansAttr === 'data-au-ans' ? 'auAns' : 'conceptAns');
            return renderExpandableTextareaHtml({
                dataAttr: `${ansAttr}="${idx}"`,
                value: q.answer || '',
                placeholder: tx('Свой ответ или дополнение своими словами...', 'Your custom answer or extra details in your own words...'),
                minHeight: 50,
                disabled,
                fsKind: fsKindForQ,
                fsField: String(idx),
                fsTitle: `${tx('Вопрос', 'Question')} #${idx + 1}: ${q.question || ''}`,
            });
        })() : ''}
    </div>`;
}

// 3. BLITZ QUIZ SCREEN (CLEAN QUESTION CARDS + REAL TINDER/GACHA CANDIDATE SELECTION)
export function renderBlitzTab(sess) {
    const bz = sess.blitz;
    const qTargetCount = Number(bz.questionCount) || 10;
    const answeredCount = bz.questions.filter((q) => Boolean(formatQuestionUserDecision(q))).length;
    const bMode = resolveBlitzEffectiveSourceMode(sess);
    const worldMode = bMode === 'gacha'
        ? (sess.gacha?.wishPrefs?.targetType === 'world_rpg' || sess.gacha?.wishPrefs?.targetType === 'artifact')
        : isWorldOrRpgMode(sess.intake);
    const candidatesList = listBlitzSelectableCandidates(sess, { includeAll: true });
    const seedHit = resolveBlitzSeedCandidate(sess);
    const seedEntity = seedHit?.entity || null;
    const seedPortraitEnt = seedEntity ? resolveHeroTruePortraitEntity(sess, seedEntity) : null;
    const seedThumb = seedPortraitEnt ? safeImgSrc(resolveEntityDisplayUrl(seedPortraitEnt)) : '';
    const curSelRef = seedHit?.ref || '__none__';

    const modeSummaryMap = {
        story: `${describeQuestionnaireSourceClarification(sess, 'story')}${seedEntity ? ` + «${seedEntity.name}»` : ''}`,
        gacha: `${describeQuestionnaireSourceClarification(sess, 'gacha')}${seedEntity ? ` + «${seedEntity.name}»` : ''}`,
        none: seedEntity
            ? tx(`Источник данных: только досье героя «${seedEntity.name}» (обе анкеты отключены)`, `Data source: only "${seedEntity.name}" dossier (both questionnaires off)`)
            : tx('Источник данных: чистый лист — только ваша тема ниже без анкет', 'Data source: clean slate — only your topic below, zero questionnaires'),
    };

    return `
    ${renderStudioRoomBar('Блиц-опрос', 'Blitz Quiz')}
    ${renderPinnedMusicBannerHtml(sess, seedEntity)}
    <div class="nmf-panel">
        <div class="nmf-field">
            <div class="nmf-label">
                <span>${esc(tx('1. Из какой анкеты брать данные', '1. Which Questionnaire to Use'))}</span>
                ${helpBtn('isolation')}
            </div>
            <div class="nmf-seg-bar nmf-seg-3">
                <button type="button" class="nmf-seg-btn ${bMode === 'story' ? 'nmf-active' : ''}" data-act="set-blitz-source-mode" data-bmode="story" ${sess.frozen ? 'disabled' : ''}>
                    ${esc(tx('Сюжетная анкета', 'Story'))}
                </button>
                <button type="button" class="nmf-seg-btn ${bMode === 'gacha' ? 'nmf-active' : ''}" data-act="set-blitz-source-mode" data-bmode="gacha" ${sess.frozen ? 'disabled' : ''}>
                    ${esc(tx('Анкета Гачи', 'Gacha'))}
                </button>
                <button type="button" class="nmf-seg-btn ${bMode === 'none' ? 'nmf-active' : ''}" data-act="set-blitz-source-mode" data-bmode="none" ${sess.frozen ? 'disabled' : ''}>
                    ${esc(tx('Без анкет', 'None'))}
                </button>
            </div>
            <div style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35;margin-top:3px">${esc(modeSummaryMap[bMode] || modeSummaryMap.story)}</div>
        </div>

        <div class="nmf-field">
            <div class="nmf-label">
                <span>${esc(tx(`2. Персонаж (новый или из коллекции: ${candidatesList.length})`, `2. Target Character (New or from Collection: ${candidatesList.length})`))}</span>
                ${seedEntity ? `<button type="button" class="nmf-chip" data-act="clear-blitz-hero" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Сбросить героя', 'Clear Hero'))}</button>` : ''}
            </div>
            <select class="nmf-select" data-blitz-cand="1" ${sess.frozen ? 'disabled' : ''}>
                <option value="__none__" ${curSelRef === '__none__' ? 'selected' : ''}>${esc(tx('Новый персонаж (создать по анкете / теме)', 'New Character (build from questionnaire / topic)'))}</option>
                ${candidatesList.map((item) => `
                    <option value="${esc(item.ref)}" ${curSelRef === item.ref ? 'selected' : ''}>
                        [${esc(item.badge)}] ${esc(item.entity.name)}${item.entity.archetype || item.entity.epithet ? ` — ${esc(item.entity.archetype || item.entity.epithet)}` : ''}
                    </option>
                `).join('')}
            </select>
            ${seedEntity ? `
            <div class="nmf-blitz-seed-card">
                <div class="nmf-blitz-seed-ava">
                    ${seedThumb ? `<img src="${esc(seedThumb)}" alt="${esc(seedEntity.name)}"/>` : NMF_ICONS.flame}
                </div>
                <div style="min-width:0;flex:1">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <span style="font-family:var(--nmf-font-title);font-size:13.5px;font-weight:700;color:var(--nmf-text)">${esc(seedEntity.name)}</span>
                        <span style="font-family:var(--nmf-font-mono);font-size:9.5px;padding:1px 6px;border-radius:3px;border:1px solid var(--nmf-accent);color:var(--nmf-accent)">${esc(seedHit.badge)}</span>
                    </div>
                    <div class="nmf-tile-pitch" style="padding:3px 0 0;font-size:11.5px">
                        ${esc(seedEntity.pitch || seedEntity.archetype || seedEntity.epithet || '')}
                    </div>
                </div>
            </div>` : ''}
        </div>

        <div class="nmf-field">
            ${renderExpandableTextareaHtml({
                dataAttr: 'data-blitz="topic"',
                value: bz.topic || '',
                placeholder: seedEntity ? `Оставьте пустым для полного раскрытия «${seedEntity.name}» или опишите нужный акцент...` : tx('Свободно опишите идею или оставьте пустым, если выбрана анкета...', 'Freely describe a topic/focus or leave blank if using a questionnaire...'),
                minHeight: 56,
                disabled: sess.frozen,
                fsKind: 'blitz',
                fsField: 'topic',
                fsTitle: tx('Тема и фокус Блица', 'Blitz Topic & Focus'),
                showFsBtn: true,
                labelText: seedEntity ? `Уточняющий фокус вопросов для «${seedEntity.name}» (по желанию)` : (worldMode ? 'Тема Блиц-конструктора мира / РПГ' : 'Тема Блиц-анкеты персонажа'),
            })}
        </div>

        <details class="nmf-spoiler">
            <summary><span>${esc(tx(`Параметры вопросов (${qTargetCount} вопр.${bz.includeChoices ? ' · С вариантами' : ''})`, `Question Options (${qTargetCount} Qs${bz.includeChoices ? ' · With Choices' : ''})`))}</span>${NMF_ICONS.chevronDown}</summary>
            <div class="nmf-spoiler-body">
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Количество вопросов', 'Number of Questions'))}</label>
                    <div class="nmf-chip-wrap">
                        ${BLITZ_COUNT_OPTIONS.map((n) => `
                            <button type="button" class="nmf-chip ${qTargetCount === n ? 'nmf-on' : ''}" data-act="set-blitz-count" data-count="${n}" ${sess.frozen ? 'disabled' : ''}>${n} ${esc(tx('вопр.', 'Qs'))}</button>
                        `).join('')}
                    </div>
                </div>
                <div class="nmf-toggle-line" data-act="toggle-blitz-choices">
                    <span style="font-size:12px;font-weight:600">${esc(tx('Предлагать варианты ответов с галочками', 'Include checkable answer suggestions'))}</span>
                    <div class="nmf-switch ${bz.includeChoices ? 'nmf-on' : ''}"></div>
                </div>
            </div>
        </details>

        <div class="nmf-btn-row">
            <button type="button" class="nmf-btn-primary" style="flex:1" data-act="gen-blitz-10" ${state.busy || sess.frozen ? 'disabled' : ''}>
                ${NMF_ICONS.blitz} ${bz.questions.length ? `Пересоздать вопросы (${qTargetCount} шт.)` : (seedEntity ? `Задать вопросы по «${esc(seedEntity.name)}» (${qTargetCount} шт.)` : `Сгенерировать вопросы (${qTargetCount} шт.)`)}
            </button>
            ${(bz.questions.length > 0 || (bz.topic && bz.topic.trim())) ? `
            <button type="button" class="nmf-btn-secondary nmf-btn-danger" data-act="clear-blitz-all" title="${esc(tx('Очистить тему и все вопросы Блица', 'Clear Blitz topic and all questions'))}" ${state.busy || sess.frozen ? 'disabled' : ''}>
                ${NMF_ICONS.trash} ${esc(tx('Очистить Блиц', 'Clear Blitz'))}
            </button>` : ''}
        </div>
    </div>

    ${bz.questions.length > 0 ? `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:0 2px">
        <span class="nmf-label" style="color:var(--nmf-accent)">Отвечено вопросов: ${answeredCount} / ${bz.questions.length}</span>
        <div style="display:inline-flex;gap:5px">
            ${answeredCount > 0 ? `<button type="button" class="nmf-chip" data-act="reset-blitz-answers" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.undo} ${esc(tx('Сбросить ответы', 'Reset Answers'))}</button>` : ''}
            <button type="button" class="nmf-chip" data-act="clear-blitz-all" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.trash} ${esc(tx('Очистить опрос', 'Clear Quiz'))}</button>
        </div>
    </div>
    ${bz.questions.map((q, idx) => renderCheckableQuestionCard(q, idx, {
        skipAct: 'blitz-skip',
        regenAct: 'blitz-regen-one',
        optAct: 'blitz-pick-opt',
        ansAttr: 'data-blitz-ans',
        disabled: state.busy || sess.frozen,
    })).join('')}

    <button type="button" class="nmf-btn-primary" style="width:100%" data-act="build-from-blitz" ${state.busy || sess.frozen ? 'disabled' : ''}>
        ${NMF_ICONS.spark} ${seedEntity ? `Собрать карточку «${esc(seedEntity.name)}» по ответам` : 'Собрать карточку в слот «Блиц»'}
    </button>` : ''}`;
}

export function renderCardAiRegenAndEditBox(sess, { targetSlot = 'architect', originKind = 'idea' } = {}) {
    syncSessionActiveSlot(sess);
    const slotKey = targetSlot || sess.activeCardSlot || 'manual';
    const targetCard = sess.cardSlots?.[slotKey] || sess.card;
    const hasCard = Boolean(targetCard && (targetCard.name || targetCard.description || targetCard.first_mes));
    const isOpen = Boolean(state.profileOpenCards.ai_regen) && hasCard;
    const rMode = state.cardRefineMode === 'full_regen' ? 'full_regen' : 'surgical';
    const undoKey = `${sess.id}:${slotKey}`;
    const hasUndo = state.cardUndoSnapshots.has(undoKey);

    return `
    <div style="display:flex;flex-direction:column;gap:7px">
        <button type="button" class="nmf-home-mode-btn ${isOpen ? 'nmf-active' : ''}" style="width:100%;${!hasCard ? 'opacity:0.72' : ''}" data-act="${hasCard ? 'toggle-profile-card' : ''}" data-pcard="ai_regen" ${!hasCard ? 'disabled' : ''}>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%">
                <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:12.5px;color:var(--nmf-accent)">
                    ${NMF_ICONS.rework} ${esc(tx('Перегенерировать / Исправить ИИ', 'Regenerate / AI Fix'))}
                </span>
                ${hasCard ? `<span style="font-family:var(--nmf-font-mono);font-size:10px;color:var(--nmf-text-muted)">${esc(isOpen ? tx('Свернуть', 'Close') : tx('Открыть', 'Open'))}</span>` : ''}
            </div>
            <span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35">
                ${esc(hasCard
                    ? tx('1) Мягкая правка нужного пункта с возвратом всей карточки целиком или 2) полная пересборка с нуля.', '1) Soft edit of a specific section returning the complete card, or 2) full rewrite from scratch.')
                    : tx('Станет активно, когда на листе появится готовая или открытая карточка.', 'Activates once a card is generated or loaded into Profile.'))}
            </span>
        </button>

        ${isOpen ? `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:8px">
                ${hasUndo ? `
                <div style="display:flex;justify-content:flex-end">
                    <button type="button" class="nmf-chip" data-act="undo-card-ai-refine" data-slot="${esc(slotKey)}" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.undo} ${esc(tx('Вернуть до правки ИИ', 'Undo AI Edit'))}
                    </button>
                </div>` : ''}

                <div class="nmf-seg-bar">
                    <button type="button" class="nmf-seg-btn ${rMode === 'surgical' ? 'nmf-active' : ''}" data-act="set-card-refine-mode" data-rmode="surgical">
                        ${esc(tx('1. Мягкая правка (целостность)', '1. Soft Fix (Keep Integrity)'))}
                    </button>
                    <button type="button" class="nmf-seg-btn ${rMode === 'full_regen' ? 'nmf-active' : ''}" data-act="set-card-refine-mode" data-rmode="full_regen">
                        ${esc(tx('2. Полностью заново (с правками)', '2. Full Rewrite (With Edits)'))}
                    </button>
                </div>

                <div style="font-size:11px;color:var(--nmf-text-muted);line-height:1.4">
                    ${esc(rMode === 'surgical'
                        ? tx('ИИ перепишет только нужный пункт (уберёт слоп, поправит сцену) и вернёт ВСЮ карточку целиком без потери остального текста.', 'AI edits ONLY what you requested and returns the COMPLETE card verbatim with zero lost sections.')
                        : tx('ИИ полностью перепишет всю карточку с нуля свежим языком, строго учитывая ваши замечания ниже.', 'AI rewrites the entire card completely from scratch while strictly following your feedback below.'))}
                </div>

                ${rMode === 'surgical' ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Какой раздел обновлять', 'Target Section to Update'))}</label>
                    <select class="nmf-select" data-card-refine-scope="1" ${sess.frozen ? 'disabled' : ''}>
                        ${CARD_REFINEMENT_SCOPES.map((sc) => `<option value="${sc.id}" ${(state.cardRefineScope || 'auto') === sc.id ? 'selected' : ''}>${esc(isEn() ? sc.labelEn : sc.label)}</option>`).join('')}
                    </select>
                </div>` : ''}

                <div class="nmf-field">
                    <label class="nmf-label">${esc(rMode === 'surgical'
                        ? tx('Что именно исправить, убрать или переписать?', 'What should AI fix, remove, or rewrite?')
                        : tx('Ваши правки и пожелания для полной пересборки (по желанию)', 'Your feedback & corrections for the full rewrite (optional)'))}</label>
                    <textarea class="nmf-textarea" style="min-height:68px" data-card-refine-prompt="1" placeholder="${esc(rMode === 'surgical'
                        ? tx('Например: убери пафосный слоп про «хищный взгляд», сделай манеру речи суше и перепиши пункт 15 без клише...', 'e.g. Remove melodramatic slop, make dialogue drier, and rewrite point 15 without clichés...')
                        : tx('Например: сделай героя старше и спокойнее, а встречу перенеси из бара в ночной поезд (или оставьте пустым для нового дубля)...', 'e.g. Make the character older and calmer, move the opening scene to a night train (or leave blank for a fresh take)...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(state.cardRefinePrompt || '')}</textarea>
                </div>

                ${rMode === 'surgical' ? `
                <div class="nmf-toggle-line" data-act="toggle-card-refine-art">
                    <span style="font-size:11.5px;font-weight:600">${esc(tx('Также обновить отдельный промпт Арта (не попадает в текст карточки)', 'Also update separate Art prompt (never enters card text)'))}</span>
                    <div class="nmf-switch ${state.cardRefineUpdateArt ? 'nmf-on' : ''}"></div>
                </div>` : ''}

                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="run-card-ai-refine" data-slot="${esc(slotKey)}" data-origin="${esc(originKind)}" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.spark} ${esc(rMode === 'surgical'
                        ? tx('Применить правку (сохранить всю карточку)', 'Apply Soft Fix (Keep Full Card)')
                        : tx('Перегенерировать карточку полностью', 'Regenerate Entire Card Fresh'))}
                </button>
            </div>
        </div>` : ''}
    </div>`;
}

// 4. CREATE & MANUAL WORKFLOWS — 4 UNIFIED MODE CARDS (AU / AI IDEA / MANUAL NEW / MANUAL EDIT)
export function renderCreateTab(sess) {
    const mode = sess.architect.subMode || 'idea';
    const rw = sess.rework;
    const worldMode = isWorldOrRpgMode(sess.intake);
    const hasCreateDeskDirty = (mode === 'idea' && Boolean(String(sess.architect?.freeConcept || '').trim()))
        || (mode === 'rework' && Boolean(
            rw.sourceAvatar
            || String(rw.targetSettingEra || '').trim()
            || String(rw.moodTone || '').trim()
            || String(rw.encounterIdea || '').trim()
            || (Array.isArray(rw.questions) && rw.questions.length > 0),
        ));
    const roomHeaderHtml = renderStudioRoomBar(
        'Задумка и перенос AU',
        'Idea & AU Shift',
        `<div style="display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end">
            ${hasCreateDeskDirty ? `<button type="button" class="nmf-chip" data-act="clear-create-desk" title="${esc(tx('Очистить текущий черновик под нового персонажа', 'Clear current draft for a new character'))}" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.trash} <span>${esc(tx('Очистить стол', 'Clear Desk'))}</span></button>` : ''}
            <button type="button" class="nmf-chip" data-act="open-intake-sheet">${NMF_ICONS.sliders} <span>${esc(tx('Сюжетная анкета', 'Story Questionnaire'))}</span></button>
        </div>`,
    );

    let modeBodyHtml = '';
    if (mode === 'rework') {
        modeBodyHtml = `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:10px">
                <div class="nmf-field">
                    <div class="nmf-label"><span>${esc(tx('Участие Сюжетной анкеты', 'Story Questionnaire Source'))}</span>${helpBtn('isolation')}</div>
                    <div class="nmf-seg-bar">
                        <button type="button" class="nmf-seg-btn ${rw.useIntake !== false ? 'nmf-active' : ''}" data-act="set-rework-intake" data-val="1">
                            ${esc(tx('AU + Сюжетная анкета', 'AU + Story Questionnaire'))}
                        </button>
                        <button type="button" class="nmf-seg-btn ${rw.useIntake === false ? 'nmf-active' : ''}" data-act="set-rework-intake" data-val="0">
                            ${esc(tx('Без Сюжетной анкеты', 'Without Questionnaire'))}
                        </button>
                    </div>
                    <div style="margin-top:4px;font-size:11px;color:var(--nmf-text-muted)">
                        ${esc(rw.useIntake !== false
                            ? describeQuestionnaireSourceClarification(sess, 'story')
                            : tx('Чистая изоляция от обеих анкет — работает строго от исходного персонажа и полей новой вселенной AU ниже.', '100% isolated from questionnaires — uses strictly the source character and target AU fields below.'))}
                    </div>
                </div>

                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(tx('Исходная карточка из Таверны', 'Source Card from SillyTavern'))}</span>
                        <button type="button" class="nmf-chip" data-act="refresh-roster">${esc(tx('Обновить', 'Refresh'))}</button>
                    </div>
                    <select class="nmf-select" data-rework="sourceAvatar" ${sess.frozen ? 'disabled' : ''}>
                        <option value="">${esc(tx(`— Выберите карточку (${state.rosterChars.length}) —`, `— Select Tavern Card (${state.rosterChars.length}) —`))}</option>
                        ${state.rosterChars.map((c) => `<option value="${esc(c.avatar)}" ${rw.sourceAvatar === c.avatar ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
                    </select>
                    <div class="nmf-toggle-line" style="margin-top:6px" data-act="toggle-rework-lorebook">
                        <span style="font-size:11.5px;font-weight:600">${esc(tx('Унаследовать прикреплённый Лорбук исходного персонажа', 'Inherit source character\'s attached Lorebook'))}</span>
                        <div class="nmf-switch ${rw.inheritLorebook ? 'nmf-on' : ''}"></div>
                    </div>
                </div>

                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Новая вселенная / эпоха', 'New Universe / Era'))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-rework="targetSettingEra"',
                        value: rw.targetSettingEra || '',
                        placeholder: tx('Опишите мир, эпоху или декорации переноса...', 'Describe target universe, era, or setting...'),
                        minHeight: 50,
                        disabled: sess.frozen,
                        fsKind: 'rework',
                        fsField: 'targetSettingEra',
                        fsTitle: tx('Новая вселенная / эпоха (AU)', 'New Universe / Era (AU)'),
                    })}
                </div>
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Атмосфера встречи', 'Encounter Mood'))}</label>
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-rework="moodTone"',
                        value: rw.moodTone || '',
                        placeholder: tx('Настроение, обстановка или тон сцены...', 'Mood, atmosphere, or tone...'),
                        minHeight: 48,
                        disabled: sess.frozen,
                        fsKind: 'rework',
                        fsField: 'moodTone',
                        fsTitle: tx('Атмосфера встречи (AU)', 'Encounter Mood (AU)'),
                    })}
                </div>

                <details class="nmf-spoiler">
                    <summary><span>${esc(tx('Режим переноса, завязка и уточняющий опрос AU', 'AU Mode, Premise & Adaptation Quiz'))}</span>${NMF_ICONS.chevronDown}</summary>
                    <div class="nmf-spoiler-body">
                        <div class="nmf-field">
                            <label class="nmf-label">${esc(tx('Режим адаптации', 'Adaptation Mode'))}</label>
                            <select class="nmf-select" data-rework="reworkMode" ${sess.frozen ? 'disabled' : ''}>
                                <option value="au_shift" ${rw.reworkMode === 'au_shift' ? 'selected' : ''}>${esc(tx('Перевод всех реалий под новую эпоху + сохранить вёрстку', 'Translate all lore to new era + preserve author layout'))}</option>
                                <option value="full_rebuild" ${(rw.reworkMode === 'full_rebuild' || rw.reworkMode === 'full_rework') ? 'selected' : ''}>${esc(tx('Полная пересборка под выбранный Формат карточки', 'Full rebuild using selected Card Template'))}</option>
                            </select>
                        </div>
                        ${(rw.reworkMode === 'full_rebuild' || rw.reworkMode === 'full_rework') ? `
                        <div class="nmf-field">
                            <label class="nmf-label">${esc(tx('Формат структуры карточки (V2)', 'Card Structure Template (V2)'))}</label>
                            ${renderTemplateManagerWidgetHtml({ sess, cfg: getSettings(), state, esc, rosterChars: state.rosterChars || [] })}
                        </div>` : ''}
                        <div class="nmf-field">
                            ${renderExpandableTextareaHtml({
                                dataAttr: 'data-rework="encounterIdea"',
                                value: rw.encounterIdea || '',
                                placeholder: tx('Короткая завязка первого сообщения...', 'Short hook for the first message...'),
                                minHeight: 56,
                                disabled: sess.frozen,
                                fsKind: 'rework',
                                fsField: 'encounterIdea',
                                fsTitle: tx('Идея первой встречи (AU)', 'Opening Scene Premise (AU)'),
                                showFsBtn: true,
                                labelText: tx('Идея первой встречи (опционально)', 'Opening Scene Premise (optional)'),
                            })}
                        </div>
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                            <div class="nmf-chip-wrap">
                                ${AU_QUESTION_COUNT_OPTIONS.map((n) => `
                                    <button type="button" class="nmf-chip ${(Number(rw.questionCount) || 5) === n ? 'nmf-on' : ''}" data-act="set-au-q-count" data-count="${n}" ${sess.frozen ? 'disabled' : ''}>${n} ${esc(tx('вопр.', 'q.'))}</button>
                                `).join('')}
                            </div>
                            <button type="button" class="nmf-btn-secondary" style="min-height:30px;font-size:11px" data-act="gen-au-questions" ${state.busy || sess.frozen ? 'disabled' : ''}>
                                ${NMF_ICONS.blitz} ${esc(tx('Вопросы по переносу', 'AU Quiz'))}
                            </button>
                        </div>
                    </div>
                </details>

                ${Array.isArray(rw.questions) && rw.questions.length > 0 ? `
                <div style="display:flex;flex-direction:column;gap:7px">
                    <div style="display:flex;align-items:center;justify-content:space-between">
                        <span class="nmf-label" style="color:var(--nmf-accent)">${esc(tx('Решений AU:', 'AU Decisions:'))} ${rw.questions.filter((q) => Boolean(formatQuestionUserDecision(q))).length} / ${rw.questions.length}</span>
                        <button type="button" class="nmf-chip" data-act="clear-au-questions">${esc(tx('Очистить опрос', 'Clear Quiz'))}</button>
                    </div>
                    ${rw.questions.map((q, idx) => renderCheckableQuestionCard(q, idx, {
                        skipAct: 'au-q-skip',
                        regenAct: 'au-q-regen-one',
                        optAct: 'au-q-pick-opt',
                        ansAttr: 'data-au-ans',
                        disabled: state.busy || sess.frozen,
                    })).join('')}
                </div>` : ''}

                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="run-rework" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.rework} ${esc(tx('Перенести в новый мир (AU)', 'Transplant into New Universe (AU)'))}
                </button>
            </div>
        </div>`;
    } else if (mode === 'manual_new') {
        modeBodyHtml = `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:10px">
                <div style="font-size:12px;line-height:1.45;color:var(--nmf-text-muted)">
                    ${esc(tx(
                        'Откроется чистый слот «Ручной» во вкладке «Профиль», где вы сможете самостоятельно вписать все разделы карточки, прикрепить своё фото и подключить Лорбук без участия ИИ.',
                        'Opens a clean "Manual" slot inside the Profile tab where you can write every card section yourself, upload your own photo, and attach a Lorebook without AI.',
                    ))}
                </div>
                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="start-manual-new-card" ${sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.plus} ${esc(tx('Начать чистую карточку вручную в Профиле', 'Start Blank Manual Card in Profile'))}
                </button>
            </div>
        </div>`;
    } else if (mode === 'manual_edit') {
        modeBodyHtml = `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:10px">
                <div style="font-size:12px;line-height:1.45;color:var(--nmf-text-muted)">
                    ${esc(tx(
                        'Выберите любого установленного персонажа из вашей SillyTavern — его полная карточка и портрет откроются в «Профиле» для удобной ручной редактуры (с возможностью обновить оригинал или сохранить новую копию).',
                        'Pick any installed character from SillyTavern — its full V2 card and portrait will open in Profile for manual editing (with safe original update or new copy export).',
                    ))}
                </div>
                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(tx('Карточка из SillyTavern для редактуры', 'SillyTavern Card to Edit'))}</span>
                        <button type="button" class="nmf-chip" data-act="refresh-roster">${esc(tx('Обновить список', 'Refresh'))}</button>
                    </div>
                    <select class="nmf-select" data-rework="sourceAvatar" ${sess.frozen ? 'disabled' : ''}>
                        <option value="">${esc(tx(`— Выберите карточку (${state.rosterChars.length}) —`, `— Select Tavern Card (${state.rosterChars.length}) —`))}</option>
                        ${state.rosterChars.map((c) => `<option value="${esc(c.avatar)}" ${rw.sourceAvatar === c.avatar ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
                    </select>
                </div>
                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="load-char-to-editor" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.editor} ${esc(tx('Открыть карточку в Профиле для редактуры', 'Open Card in Profile for Editing'))}
                </button>
            </div>
        </div>`;
    } else {
        modeBodyHtml = `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:10px">
                <div class="nmf-field">
                    <div class="nmf-label"><span>${esc(tx('Из какой анкеты брать данные', 'Questionnaire Data Source'))}</span>${helpBtn('isolation')}</div>
                    <div class="nmf-seg-bar">
                        <button type="button" class="nmf-seg-btn ${sess.architect.useIntake !== false ? 'nmf-active' : ''}" data-act="set-arch-intake" data-val="1">
                            ${esc(tx('Задумка + Сюжетная анкета', 'Idea + Story Questionnaire'))}
                        </button>
                        <button type="button" class="nmf-seg-btn ${sess.architect.useIntake === false ? 'nmf-active' : ''}" data-act="set-arch-intake" data-val="0">
                            ${esc(tx('Только задумка (без анкет)', 'Idea Only (No Questionnaire)'))}
                        </button>
                    </div>
                    <div style="margin-top:4px;font-size:11px;color:var(--nmf-text-muted)">
                        ${esc(sess.architect.useIntake !== false
                            ? describeQuestionnaireSourceClarification(sess, 'story')
                            : tx('Чистый лист: ИИ возьмёт 100% сюжета только из текста ниже (обе анкеты отключены).', 'Clean slate: AI uses 100% only your text below (both questionnaires off).'))}
                    </div>
                </div>
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Шаблон структуры карточки', 'Card Structure Template'))}</label>
                    ${renderTemplateManagerWidgetHtml({ sess, cfg: getSettings(), state, esc, rosterChars: state.rosterChars || [] })}
                </div>
                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(worldMode && sess.architect.useIntake !== false ? tx('Опишите мир, систему или артефакт', 'Describe the world, system, or artifact') : tx('Опишите задумку своими словами', 'Describe your idea in your own words'))}</span>
                        ${renderFsExpandBtnHtml({
                            fsKind: 'arch',
                            fsField: 'freeConcept',
                            fsTitle: tx('Ваша задумка для ИИ', 'Your AI Concept'),
                            placeholder: tx('Свободно опишите персонажа, сцену или мир...', 'Freely describe character, scene, or world...'),
                        })}
                    </div>
                    <textarea class="nmf-textarea" style="min-height:145px" data-arch="freeConcept" placeholder="${esc(sess.architect.useIntake !== false ? tx('Добавьте ключевую задумку, внешность, характер и завязку — остальное дополнит Сюжетная анкета...', 'Write your core idea, appearance, personality & hook — Story Questionnaire fills the rest...') : tx('Полное свободное описание героя или мира с нуля (без привязки к анкетам)...', 'Complete freeform description of the character or world from scratch...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(sess.architect.freeConcept)}</textarea>
                </div>
                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="build-from-architect" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.spark} ${esc(sess.architect.useIntake !== false ? tx('Собрать с ИИ (Задумка + Сюжетная анкета)', 'Build with AI (Idea + Story Questionnaire)') : tx('Собрать карточку с ИИ только по задумке', 'Build Card with AI (Idea Only)'))}
                </button>
            </div>
        </div>`;
    }

    return `
    ${roomHeaderHtml}
    ${renderPinnedMusicBannerHtml(sess)}
    <div class="nmf-home-stack">
        <span class="nmf-section-kicker">${esc(tx('Выберите режим работы с карточкой:', 'Choose card workflow:'))}</span>
        <div class="nmf-home-card-grid">
            <button type="button" class="nmf-home-mode-btn ${mode === 'rework' ? 'nmf-active' : ''}" data-act="create-submode" data-sub="rework">
                <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:12.5px;color:var(--nmf-accent)">${NMF_ICONS.rework} ${esc(tx('Перенести AU', 'AU Shift'))}</span>
                <span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35">${esc(tx('Адаптировать чара из Таверны в другой мир или эпоху.', 'Transplant a Tavern character into a new world or era.'))}</span>
            </button>
            <button type="button" class="nmf-home-mode-btn ${mode === 'idea' ? 'nmf-active' : ''}" data-act="create-submode" data-sub="idea">
                <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:12.5px;color:var(--nmf-accent)">${NMF_ICONS.spark} ${esc(tx('Создать с ИИ', 'Create with AI'))}</span>
                <span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35">${esc(tx('Собрать полную карточку по вашей задумке (+ Анкета).', 'Generate a full card from your concept (+ Questionnaire).'))}</span>
            </button>
            <button type="button" class="nmf-home-mode-btn ${mode === 'manual_new' ? 'nmf-active' : ''}" data-act="create-submode" data-sub="manual_new">
                <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:12.5px;color:var(--nmf-accent)">${NMF_ICONS.plus} ${esc(tx('Создать вручную', 'Create Manually'))}</span>
                <span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35">${esc(tx('Чистый лист в Профиле для написания карточки без ИИ.', 'Blank sheet in Profile to write a card yourself without AI.'))}</span>
            </button>
            <button type="button" class="nmf-home-mode-btn ${mode === 'manual_edit' ? 'nmf-active' : ''}" data-act="create-submode" data-sub="manual_edit">
                <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:12.5px;color:var(--nmf-accent)">${NMF_ICONS.editor} ${esc(tx('Редактировать чара', 'Edit Tavern Card'))}</span>
                <span style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35">${esc(tx('Открыть карточку из Таверны и отредактировать вручную.', 'Load an existing Tavern card into Profile for manual editing.'))}</span>
            </button>
        </div>
        ${modeBodyHtml}
    </div>`;
}

export function summarizeProfileFieldSub(rawText = '', emptyRu = 'Пусто · нажмите для ввода', emptyEn = 'Empty · tap to write') {
    const txt = String(rawText || '').trim();
    if (!txt) return tx(emptyRu, emptyEn);
    const stat = formatCounterStat(txt, null, { compact: true });
    const cleanOneLine = txt.replace(/\s+/g, ' ').slice(0, 42);
    return `${stat} · ${cleanOneLine}${txt.length > 42 ? '…' : ''}`;
}

export function renderFullscreenFieldEditorModal(sess) {
    const fs = state.fullscreenFieldEditor;
    if (!fs || !sess) return '';
    syncSessionActiveSlot(sess);
    const c = sess.card;
    let curVal = '';
    if (fs.kind === 'alt') {
        curVal = String(c.alternate_greetings?.[fs.altIdx] ?? '');
    } else if (fs.kind === 'imagePrompt') {
        curVal = String(c.imagePrompt ?? '');
    } else if (fs.kind === 'intake' && fs.field) {
        curVal = String(sess.intake?.[fs.field] ?? '');
    } else if (fs.kind === 'gachaPref' && fs.field) {
        curVal = String(sess.gacha?.wishPrefs?.[fs.field] ?? '');
    } else if (fs.kind === 'gacha' && fs.field) {
        curVal = String(sess.gacha?.[fs.field] ?? '');
    } else if (fs.kind === 'tinder' && fs.field) {
        curVal = String(sess.tinder?.[fs.field] ?? '');
    } else if (fs.kind === 'blitz' && fs.field) {
        curVal = String(sess.blitz?.[fs.field] ?? '');
    } else if (fs.kind === 'blitzAns') {
        curVal = String(sess.blitz?.questions?.[Number(fs.field)]?.answer ?? '');
    } else if (fs.kind === 'auAns') {
        curVal = String(sess.rework?.questions?.[Number(fs.field)]?.answer ?? '');
    } else if (fs.kind === 'conceptAns') {
        curVal = String(sess.conceptLab?.questions?.[Number(fs.field)]?.answer ?? '');
    } else if (fs.kind === 'photoLab' && fs.field) {
        curVal = String(sess.photoLab?.[fs.field] ?? '');
    } else if (fs.kind === 'musicLab' && fs.field) {
        curVal = String(sess.musicLab?.[fs.field] ?? '');
    } else if (fs.kind === 'conceptLab' && fs.field) {
        curVal = String(sess.conceptLab?.[fs.field] ?? '');
    } else if (fs.kind === 'arch' && fs.field) {
        curVal = String(sess.architect?.[fs.field] ?? '');
    } else if (fs.kind === 'rework' && fs.field) {
        curVal = String(sess.rework?.[fs.field] ?? '');
    } else if (fs.kind === 'promptVault' && fs.field) {
        const cfg = getSettings();
        const pvHit = (cfg.promptVaultItems || []).find((x) => x.id === fs.field);
        curVal = String(pvHit?.text ?? '');
    } else {
        curVal = String(c[fs.field] ?? '');
    }
    const isFsDisabled = fs.kind === 'promptVault' ? false : Boolean(sess.frozen);

    return `
    <div class="nmf-sheet-backdrop" id="nmf-fs-field-backdrop">
        <div class="nmf-fs-editor-panel">
            <div class="nmf-sheet-head">
                <div style="min-width:0;flex:1">
                    <div style="font-family:var(--nmf-font-title);font-size:14.5px;font-weight:700;color:var(--nmf-accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                        ${esc(fs.title || tx('Полноэкранный редактор поля', 'Fullscreen Field Editor'))}
                    </div>
                    <div id="nmf-fs-live-counter" style="font-family:var(--nmf-font-mono);font-size:10px;color:var(--nmf-text-muted)">
                        ${esc(formatCounterStat(curVal))}
                    </div>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-fs-field" title="${esc(tx('Закрыть', 'Close'))}">${NMF_ICONS.close}</button>
            </div>
            <div style="flex:1;min-height:0;padding:10px;display:flex;flex-direction:column;background:var(--nmf-bg)">
                <textarea
                    id="nmf-fs-field-textarea"
                    class="nmf-textarea nmf-fs-editor-textarea"
                    placeholder="${esc(fs.placeholder || '')}"
                    ${isFsDisabled ? 'disabled' : ''}
                >${esc(curVal)}</textarea>
            </div>
            <div class="nmf-sheet-foot" style="justify-content:stretch;gap:8px">
                <button type="button" class="nmf-btn-primary" style="flex:1;min-height:36px" data-act="close-fs-field">
                    ${esc(tx('Готово (сохранено)', 'Done (Saved)'))}
                </button>
            </div>
        </div>
    </div>`;
}

// COMPACT PC-STYLE FLOATING WINDOW (LIKE LOADER!) — ASKS USER BEFORE CLEARING SHEET OR QUESTIONNAIRE!
export function renderPostCardSavedModal(sess) {
    const info = state.postSavePromptInfo;
    if (!info || !sess) return '';
    const it = sess.intake || {};
    const hasStoryFilled = isSessionStoryQuestionnaireFilled(it);

    let titleText = tx('СОХРАНЕНО В ТАВЕРНУ', 'SAVED TO TAVERN');
    let explainText = tx(
        `«${info.cardName}» добавлена как новая карточка в SillyTavern! Хотите очистить рабочий лист в Профиле под следующего персонажа?`,
        `"${info.cardName}" was added to SillyTavern! Would you like to clear the Profile sheet for your next character?`,
    );
    if (info.destination === 'tavern_overwrite') {
        titleText = tx('КАРТОЧКА ОБНОВЛЕНА', 'CARD UPDATED');
        explainText = tx(
            `Оригинал «${info.cardName}» обновлён в SillyTavern (бэкап сохранён). Очистить рабочий лист в Профиле?`,
            `Original "${info.cardName}" updated in SillyTavern (backup saved). Clear the Profile sheet?`,
        );
    } else if (info.destination === 'vault') {
        titleText = tx('СОХРАНЕНО В ХРАНИЛИЩЕ', 'SAVED TO VAULT');
        explainText = tx(
            `«${info.cardName}» с артом сохранена внутри расширения во вкладке «Хранилище» (оттуда её можно отправить в Таверну или распаковать обратно). Очистить текущий лист Профиля?`,
            `"${info.cardName}" & its art are stored inside the Vault tab (send to Tavern or unpack anytime). Clear the current Profile sheet?`,
        );
    }

    return `
    <div class="nmf-loading-overlay" id="nmf-post-save-backdrop" style="z-index:55">
        <div class="nmf-pc-win" style="width:min(100%, 358px)">
            <div class="nmf-pc-titlebar">
                <span class="nmf-pc-title-text" style="color:var(--nmf-accent)">${esc(titleText)}</span>
                <div class="nmf-pc-win-btns">
                    <button type="button" class="nmf-pc-win-btn nmf-pc-close" data-act="close-post-save-modal" title="${esc(tx('Оставить карточку на листе', 'Keep card on sheet'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
            </div>
            <div class="nmf-pc-body" style="padding:15px 14px;gap:10px;align-items:stretch;text-align:left">
                <div style="font-size:12px;line-height:1.46;color:var(--nmf-text)">
                    ${esc(explainText)}
                </div>
                <div style="display:flex;flex-direction:column;gap:6px">
                    <button type="button" class="nmf-btn-primary" style="width:100%" data-act="close-post-save-modal">
                        ${esc(tx('Оставить карточку на листе', 'Keep Card on Sheet'))}
                    </button>
                    <button type="button" class="nmf-btn-secondary" style="width:100%" data-act="post-save-clear-sheet">
                        ${NMF_ICONS.trash} ${esc(tx('Очистить лист карточки в Профиле', 'Clear Profile Card Sheet'))}
                    </button>
                    ${hasStoryFilled ? `
                    <button type="button" class="nmf-btn-secondary nmf-btn-danger" style="width:100%" data-act="post-save-clear-both">
                        ${NMF_ICONS.trash} ${esc(tx('Очистить лист + Сюжетную анкету', 'Clear Sheet + Story Questionnaire'))}
                    </button>` : ''}
                    ${info.destination === 'vault' ? `
                    <button type="button" class="nmf-btn-secondary" style="width:100%" data-act="post-save-open-vault">
                        ${NMF_ICONS.vault} ${esc(tx('Перейти во вкладку «Хранилище»', 'Go to Vault Tab'))}
                    </button>` : ''}
                </div>
            </div>
        </div>
    </div>`;
}



// 5. PROFILE EDITOR — 2-COLUMN ACCENT CARDS (.nmf-home-mode-btn) MATCHING START SCREEN + SINGLE [ ] INSIDE OPENED SPOILER
export function renderEditorTab(sess) {
    syncSessionActiveSlot(sess);
    const c = sess.card;
    const cfg = getSettings();
    const canArt = detectImageExtensions().hasAny && cfg.imageSource !== 'off';
    const hasCodex = detectPocketCodex();
    const combinedCardText = [c.description, c.first_mes, c.personality, c.scenario, c.system_prompt].filter(Boolean).join('\n');
    const totalStatLabel = formatCounterStat(combinedCardText, cfg, { compact: true });
    const canOverwriteOriginal = Boolean(c.sourceAvatarId && c.sourceLoadedFromTavern);
    const cardAvatarUrl = resolveEntityDisplayUrl(c);
    const hasAnyCardContent = Boolean(c.name || c.description || c.first_mes || c.personality || c.scenario || cardAvatarUrl);
    const latestBackupForCard = canOverwriteOriginal
        ? state.recentBackups.find((b) => b.avatarFileName === c.sourceAvatarId)
        : state.recentBackups[0] || null;

    const altList = Array.isArray(c.alternate_greetings) ? c.alternate_greetings : [];
    const pOpen = state.profileOpenCards || {};

    const renderModeFieldCardBtn = (key, icon, titleText, subText, subDataField = '') => {
        const isOpen = Boolean(pOpen[key]);
        return `
        <button type="button" class="nmf-home-mode-btn ${isOpen ? 'nmf-active' : ''}" data-act="toggle-profile-card" data-pcard="${esc(key)}">
            <span style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:12px;color:var(--nmf-accent)">
                ${icon} <span>${esc(titleText)}</span>
            </span>
            <span ${subDataField ? `data-pcard-sub="${esc(subDataField)}"` : ''} style="font-size:11px;color:var(--nmf-text-muted);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">
                ${esc(subText)}
            </span>
        </button>`;
    };

    const renderOpenedTextSpoiler = ({ key, field, titleRu, titleEn, placeholderRu, placeholderEn, minHeight = 145, extraTopHtml = '' }) => {
        if (!pOpen[key]) return '';
        const val = String(c[field] ?? '');
        const title = tx(titleRu, titleEn);
        const placeholder = tx(placeholderRu, placeholderEn);
        return `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:8px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                    <span class="nmf-label" style="color:var(--nmf-accent)">${esc(title)} · ${esc(formatCounterStat(val, cfg, { compact: true }))}</span>
                    <div style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0">
                        ${renderFsExpandBtnHtml({ fsKind: 'card', fsField: field, fsTitle: title, placeholder })}
                        <button type="button" class="nmf-chip" data-act="toggle-profile-card" data-pcard="${esc(key)}">${esc(tx('Свернуть', 'Close'))}</button>
                    </div>
                </div>
                ${extraTopHtml}
                <textarea class="nmf-textarea" style="min-height:${minHeight}px" data-card="${esc(field)}" placeholder="${esc(placeholder)}" ${sess.frozen ? 'disabled' : ''}>${esc(val)}</textarea>
            </div>
        </div>`;
    };

    const slotStripHtml = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
        <div class="nmf-slot-strip" style="flex:1">
            ${CARD_SLOT_DEFS.map((sl) => {
                const slotCard = sess.cardSlots?.[sl.id];
                const hasData = Boolean(slotCard && (slotCard.name || slotCard.description || slotCard.first_mes));
                return `
                <button type="button" class="nmf-slot-btn ${sess.activeCardSlot === sl.id ? 'nmf-active' : ''}" data-act="switch-card-slot" data-slot="${sl.id}">
                    <span>${esc(sl.label)}</span>
                    ${hasData ? `<span class="nmf-slot-dot" title="${esc(slotCard.name || 'Заполнено')}"></span>` : ''}
                </button>`;
            }).join('')}
        </div>
        ${helpBtn('vault_slots')}
    </div>`;

    const greetingLangShortcutHtml = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:6px 8px;border:1px dashed var(--nmf-border-active);border-radius:var(--nmf-radius);background:var(--nmf-bg)">
        <span style="font-size:10.5px;color:var(--nmf-text-muted)">
            ${esc(tx(`Из Сюжетной анкеты: альтов — ${sess.intake.altGreetingsCount ?? 1}`, `From Story Questionnaire: alts — ${sess.intake.altGreetingsCount ?? 1}`))}
        </span>
        <div style="display:inline-flex;gap:5px;flex-wrap:wrap">
            <button type="button" class="nmf-chip" data-act="open-scene-photo-modal" ${sess.frozen ? 'disabled' : ''}>
                ${NMF_ICONS.scenePhoto} ${esc(tx('Вписать фото в сцену', 'Insert Photo into Scene'))}
            </button>
            <button type="button" class="nmf-chip" data-act="open-intake-greeting-langs">
                ${NMF_ICONS.sliders} ${esc(tx('Языки сцен', 'Scene Languages'))}
            </button>
        </div>
    </div>`;

    const altSubSummary = altList.length === 0
        ? tx('0 доп. сцен · добавить или языки', '0 alt scenes · add or languages')
        : tx(`Сцен: ${altList.length} · ${formatCounterStat(altList.join(' '), cfg, { compact: true })}`, `Scenes: ${altList.length} · ${formatCounterStat(altList.join(' '), cfg, { compact: true })}`);

    const metaSubSummary = [
        c.creator_notes ? formatCounterStat(c.creator_notes, cfg, { compact: true }) : '',
        c.tags ? `${String(c.tags).slice(0, 22)}` : '',
        c.creator ? `${c.creator}` : '',
    ].filter(Boolean).join(' · ') || tx('Creator Notes, теги и автор', 'Creator Notes, tags & author');

    const loreSubSummary = [
        c.world ? `${c.world}` : tx('Без Лорбука', 'No Lorebook'),
        (c.system_prompt || c.post_history_instructions) ? tx('+ Sys/Post', '+ Sys/Post') : '',
    ].filter(Boolean).join(' · ');

    const isActualAuCard = (sess.activeCardSlot === 'architect' && sess.architect?.subMode === 'rework')
        || (Boolean(c.sourceLoadedFromTavern) && Boolean(sess.rework?.targetUniverse?.trim()));
    const effectiveOriginKind = sess.activeCardSlot === 'blitz' || c.originMethod === 'blitz'
        ? 'blitz'
        : ((sess.activeCardSlot === 'gacha' || c.originMethod === 'gacha')
            ? 'gacha'
            : ((sess.activeCardSlot === 'swipe' || c.originMethod === 'swipe')
                ? 'swipe'
                : (isActualAuCard
                    ? 'au_rework'
                    : (sess.activeCardSlot === 'photo'
                        ? 'photo'
                        : (sess.activeCardSlot === 'concept'
                            ? 'concept'
                            : (['manual', 'vault'].includes(sess.activeCardSlot) ? 'standalone' : 'idea'))))));

    const selectedPickAvatar = state.profilePickAvatar || sess.rework?.sourceAvatar || '';

    return `
    <div class="nmf-home-stack">
        ${slotStripHtml}
        ${renderPinnedMusicBannerHtml(sess, c)}

        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:0 2px">
            <span class="nmf-label" id="nmf-editor-slot-summary" style="color:var(--nmf-accent)">
                ${esc(tx('Слот:', 'Slot:'))} ${esc(CARD_SLOT_DEFS.find((d) => d.id === sess.activeCardSlot)?.label || tx('Профиль', 'Profile'))}${canOverwriteOriginal ? ` · ${esc(c.sourceAvatarId)}` : ''} · ${esc(totalStatLabel)}
            </span>
            <div style="display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap">
                <button type="button" class="nmf-chip ${state.profileTavernPickerOpen ? 'nmf-on' : ''}" data-act="toggle-profile-tavern-picker" ${sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.editor} ${esc(tx('Открыть из Таверны', 'Load Tavern Card'))}
                </button>
                ${hasAnyCardContent ? `
                <button type="button" class="nmf-chip" data-act="clear-active-profile-slot" title="${esc(tx('Очистить текущий слот карточки', 'Clear current card slot'))}" ${sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.trash} ${esc(tx('Очистить', 'Clear'))}
                </button>` : ''}
            </div>
        </div>

        ${state.profileTavernPickerOpen ? `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:8px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
                    <span class="nmf-label" style="color:var(--nmf-accent)">${esc(tx('Открыть карточку из Таверны для редактуры', 'Load Tavern Card into Profile'))}</span>
                    <button type="button" class="nmf-chip" data-act="refresh-roster">${esc(tx('Обновить', 'Refresh'))}</button>
                </div>
                <div style="display:flex;gap:6px;align-items:center">
                    <select class="nmf-select" style="flex:1;min-width:0" id="nmf-profile-tavern-select" ${sess.frozen ? 'disabled' : ''}>
                        <option value="">${esc(tx(`— Выберите персонажа (${state.rosterChars.length}) —`, `— Select Character (${state.rosterChars.length}) —`))}</option>
                        ${state.rosterChars.map((ch) => `<option value="${esc(ch.avatar)}" ${selectedPickAvatar === ch.avatar ? 'selected' : ''}>${esc(ch.name)}</option>`).join('')}
                    </select>
                    <button type="button" class="nmf-btn-primary" style="min-height:36px;flex-shrink:0" data-act="profile-open-tavern-char" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${esc(tx('Открыть', 'Load'))}
                    </button>
                </div>
            </div>
        </div>` : ''}

        <!-- TOP IDENTITY & ARTWORK -->
        <div class="nmf-panel">
            <div style="display:grid;grid-template-columns:104px minmax(0,1fr);gap:11px;align-items:start">
                ${(() => {
                    const edArtKey = sess.id + ':' + sess.activeCardSlot;
                    const edSpec = resolveDisplayOrCoverSpec(c, cardAvatarUrl, state.editorArtLoading, state.editorArtError);
                    const sealedEd = edSpec.isReal && isArtWaitingToOpen(edArtKey);
                    const hasManualCrop = Boolean(c.croppedAspect);
                    const boxStyle = (edSpec.isReal && !hasManualCrop)
                        ? 'position:relative;border:1px solid var(--nmf-border-active);border-radius:var(--nmf-radius);background:var(--nmf-bg);overflow:hidden;display:block'
                        : `position:relative;aspect-ratio:${hasManualCrop ? c.croppedAspect.replace(':', ' / ') : '1 / 1'};border:1px solid var(--nmf-border-active);border-radius:var(--nmf-radius);background:var(--nmf-bg);overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:10px;color:var(--nmf-text-muted);text-align:center`;
                    return `
                <div class="${(edSpec.isReal && !sealedEd) ? 'nmf-tappable-photo' : ''}" data-act="${(edSpec.isReal && !sealedEd) ? 'open-editor-lightbox' : ''}" style="${boxStyle}">
                    ${edSpec.src
                        ? `<img class="${edSpec.isReal ? consumeFreshArtClass(edArtKey).trim() : ''}" src="${esc(edSpec.src)}" style="${(edSpec.isReal && !hasManualCrop) ? 'width:100%;height:auto;display:block' : 'width:100%;height:100%;object-fit:cover;object-position:50% 50%'}" alt="Avatar"/>
                           ${edSpec.isReal ? renderSealedArtVeilHtml(edArtKey) : ''}
                           ${(edSpec.isReal && !sealedEd) ? `<span style="position:absolute;right:4px;bottom:4px;padding:2px 4px;border-radius:3px;background:rgba(5,7,12,0.82);border:1px solid var(--nmf-border-active);color:var(--nmf-accent);display:inline-flex">${NMF_ICONS.zoom}</span>` : ''}`
                        : `<span style="font-family:var(--nmf-font-mono);font-size:9.5px;color:var(--nmf-accent)">${esc(tx('Рендер...', 'Rendering...'))}</span>`}
                </div>`;
                })()}
                <div style="display:flex;flex-direction:column;gap:7px;min-width:0">
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Имя / Название карточки', 'Card Name / Title'))}</label>
                        <input type="text" class="nmf-input" data-card="name" value="${esc(c.name)}" placeholder="${esc(tx('Название карточки...', 'Character or world name...'))}" ${sess.frozen ? 'disabled' : ''}/>
                    </div>
                    <div class="nmf-btn-row" style="flex-wrap:wrap">
                        <label class="nmf-btn-secondary" style="min-height:29px;font-size:10.5px;cursor:pointer">
                            ${NMF_ICONS.upload} ${esc(tx('Фото', 'Photo'))}
                            <input type="file" id="nmf-avatar-upload" accept="image/*" style="display:none" ${sess.frozen ? 'disabled' : ''}/>
                        </label>
                        ${cardAvatarUrl ? `<button type="button" class="nmf-btn-secondary" style="min-height:29px;font-size:10.5px" data-act="open-crop-editor" title="${esc(tx('Интерактивно кадрировать арт карточки', 'Crop card artwork'))}">${NMF_ICONS.crop} ${esc(tx('Кадр', 'Crop'))}</button>` : ''}
                        <button type="button" class="nmf-btn-secondary" style="min-height:29px;font-size:10.5px" data-act="open-translate-modal" title="${esc(tx('Перевести карточку на другой язык', 'Translate card'))}">
                            ${NMF_ICONS.translate} ${c.savedTranslation ? `${esc(tx('Перевод', 'Translated'))} (${esc(c.savedTranslation.lang)})` : esc(tx('Перевод ИИ', 'AI Translate'))}
                        </button>
                        <button type="button" class="nmf-btn-secondary" style="min-height:29px;font-size:10.5px" data-act="toggle-counter-unit" title="${esc(tx('Переключить единицу счётчика: Токены или Символы', 'Toggle counter unit: Tokens or Characters'))}">
                            ${NMF_ICONS.counter} ${esc(cfg.counterUnit === 'chars' ? tx('Символы', 'Chars') : tx('Токены', 'Tokens'))}
                        </button>
                        <button type="button" class="nmf-btn-secondary" style="min-height:29px;font-size:10.5px" data-act="open-scene-photo-modal" title="${esc(tx('Вписать готовое фото с диска в первое сообщение', 'Insert disk photo into opening scene'))}" ${sess.frozen ? 'disabled' : ''}>
                            ${NMF_ICONS.scenePhoto} ${esc(tx('Фото в 1-е сообщ.', 'Photo in 1st Msg'))}
                        </button>
                        ${cardAvatarUrl ? `<button type="button" class="nmf-btn-secondary nmf-btn-danger" style="min-height:29px;font-size:10.5px" data-act="clear-avatar">${esc(tx('Сброс', 'Reset'))}</button>` : ''}
                    </div>
                </div>
            </div>
            ${canArt ? `
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;padding-top:8px;border-top:1px dashed var(--nmf-border)">
                <div style="display:flex;flex-direction:column;gap:6px">
                    ${renderExpandableTextareaHtml({
                        dataAttr: 'data-card="imagePrompt"',
                        value: c.imagePrompt || '',
                        placeholder: tx('Английский промпт внешности и сцены обложки...', 'English visual prompt for portrait & scene...'),
                        minHeight: 52,
                        disabled: sess.frozen,
                        fsKind: 'imagePrompt',
                        fsField: 'imagePrompt',
                        fsTitle: tx('Промпт обложки (EN)', 'Cover Visual Prompt (EN)'),
                        showFsBtn: true,
                        labelText: tx('Промпт обложки (EN)', 'Cover Visual Prompt (EN)'),
                    })}
                    <div style="display:flex;gap:5px;align-items:center;justify-content:flex-end">
                        ${cardAvatarUrl ? `<button type="button" class="nmf-chip ${state.useAttachedPhotoAsRef ? 'nmf-on' : ''}" style="min-height:34px;flex-shrink:0" data-act="toggle-attached-photo-as-ref" title="${esc(tx('Отправить текущее прикреплённое фото этой карточки как референс при нажатии «Арт»', 'Send this card\'s attached photo as a visual reference when generating Art'))}">${NMF_ICONS.refFrame} ${esc(tx('Фото = Реф', 'Photo = Ref'))}</button>` : ''}
                        ${state.editorArtLoading
                            ? `<button type="button" class="nmf-btn-secondary nmf-btn-danger" style="min-height:34px;flex-shrink:0" data-act="stop-editor-art">${esc(tx('Стоп', 'Stop'))}</button>`
                            : `<button type="button" class="nmf-btn-primary" style="min-height:34px;padding:0 14px;flex-shrink:0" data-act="gen-editor-art">${esc(tx('Арт', 'Art'))}</button>`}
                    </div>
                </div>
                ${renderPromptRefineBox('editor', state.busy || state.editorArtLoading || sess.frozen)}
                ${(!state.editorArtLoading && state.editorArtError) ? `
                <div class="nmf-warn-box" style="border-color:#ff5c77;font-size:10.5px;padding:6px 8px">
                    ${NMF_ICONS.warn}
                    <span><strong>${esc(tx('Сбой арта:', 'Art error:'))}</strong> ${esc(state.editorArtError)}</span>
                </div>` : ''}
            </div>` : ''}
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 2px">
            <span class="nmf-section-kicker">${esc(tx('Все поля карточки:', 'All Card Fields:'))}</span>
            <button type="button" class="nmf-chip" style="flex-shrink:0;white-space:nowrap" data-act="toggle-all-profile-cubes">
                ${esc(Object.values(pOpen).some(Boolean) ? tx('Свернуть все', 'Collapse All') : tx('Раскрыть все', 'Expand All'))}
            </button>
        </div>

        <!-- ROW 1: DESCRIPTION & FIRST MESSAGE -->
        <div class="nmf-home-card-grid">
            ${renderModeFieldCardBtn('description', NMF_ICONS.editor, tx('Описание', 'Description'), summarizeProfileFieldSub(c.description), 'description')}
            ${renderModeFieldCardBtn('first_mes', NMF_ICONS.spark, tx('Первое сообщение', 'First Message'), summarizeProfileFieldSub(c.first_mes), 'first_mes')}
        </div>
        ${renderOpenedTextSpoiler({
            key: 'description',
            field: 'description',
            titleRu: 'Описание (Description)',
            titleEn: 'Description',
            placeholderRu: 'Внешность, биография, психология, детали мира...',
            placeholderEn: 'Appearance, biography, psychology, world lore...',
            minHeight: 165,
        })}
        ${renderOpenedTextSpoiler({
            key: 'first_mes',
            field: 'first_mes',
            titleRu: 'Первое сообщение (First Message)',
            titleEn: 'First Message (Opening Scene)',
            placeholderRu: 'Стартовая сцена ролевой игры...',
            placeholderEn: 'Opening roleplay scene...',
            minHeight: 155,
            extraTopHtml: greetingLangShortcutHtml,
        })}

        <!-- ROW 2: ALTERNATE GREETINGS & PERSONALITY -->
        <div class="nmf-home-card-grid">
            ${renderModeFieldCardBtn('alt_greetings', NMF_ICONS.layers, tx(`Альт-приветствия (${altList.length})`, `Alt Greetings (${altList.length})`), altSubSummary, 'alternate_greetings')}
            ${renderModeFieldCardBtn('personality', NMF_ICONS.heart, tx('Персоналити', 'Personality'), summarizeProfileFieldSub(c.personality), 'personality')}
        </div>
        ${pOpen.alt_greetings ? `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:8px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                    <span class="nmf-label" style="color:var(--nmf-accent)">${esc(tx(`Альтернативные приветствия (${altList.length})`, `Alternate Greetings (${altList.length})`))}</span>
                    <button type="button" class="nmf-chip" data-act="toggle-profile-card" data-pcard="alt_greetings">${esc(tx('Свернуть', 'Close'))}</button>
                </div>
                ${greetingLangShortcutHtml}
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                    <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Дополнительные стартовые сцены или переводы:', 'Extra opening scenes or translations:'))}</span>
                    <button type="button" class="nmf-btn-secondary" style="min-height:29px;font-size:11px" data-act="add-alt-greeting" ${sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.plus} ${esc(tx('Добавить альт', 'Add Alt'))}
                    </button>
                </div>
                ${altList.length === 0 ? `
                <div style="padding:10px;border:1px dashed var(--nmf-border);border-radius:var(--nmf-radius);font-size:11.5px;color:var(--nmf-text-muted);text-align:center">
                    ${esc(tx('Альтернативных приветствий сейчас нет (0). Нажмите «Добавить альт» или задайте количество в Анкете.', 'No alternate greetings right now (0). Tap "Add Alt" or set count in Questionnaire.'))}
                </div>` : altList.map((ag, idx) => {
                    const altTitle = tx(`Альт-приветствие #${idx + 1}`, `Alt Greeting #${idx + 1}`);
                    const altPh = tx(`Текст альтернативного приветствия #${idx + 1}...`, `Alternate greeting #${idx + 1} text...`);
                    return `
                    <div class="nmf-editor-field-card">
                        <div class="nmf-editor-field-head">
                            <span class="nmf-editor-field-title">${esc(altTitle)} · ${esc(formatCounterStat(ag, cfg, { compact: true }))}</span>
                            <div style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0">
                                ${renderFsExpandBtnHtml({
                                    fsKind: 'alt',
                                    fsTitle: altTitle,
                                    placeholder: altPh,
                                    extraFsAttrs: `data-fs-alt-idx="${idx}"`,
                                })}
                                <button type="button" class="nmf-icon-btn nmf-sq" style="width:26px;height:26px" data-act="del-alt-greeting" data-idx="${idx}" title="${esc(tx('Удалить сцену', 'Delete scene'))}" ${sess.frozen ? 'disabled' : ''}>
                                    ${NMF_ICONS.trash}
                                </button>
                            </div>
                        </div>
                        <textarea class="nmf-textarea" style="min-height:92px" data-alt-idx="${idx}" placeholder="${esc(altPh)}" ${sess.frozen ? 'disabled' : ''}>${esc(ag)}</textarea>
                    </div>`;
                }).join('')}
            </div>
        </div>` : ''}
        ${renderOpenedTextSpoiler({
            key: 'personality',
            field: 'personality',
            titleRu: 'Персоналити / Характер (Personality)',
            titleEn: 'Personality Summary',
            placeholderRu: 'Краткая выжимка характера, темперамента и манер...',
            placeholderEn: 'Concise temperament, traits & demeanor summary...',
            minHeight: 100,
        })}

        <!-- ROW 3: SCENARIO & EXAMPLE DIALOGUE -->
        <div class="nmf-home-card-grid">
            ${renderModeFieldCardBtn('scenario', NMF_ICONS.architect, tx('Сценарий', 'Scenario'), summarizeProfileFieldSub(c.scenario), 'scenario')}
            ${renderModeFieldCardBtn('mes_example', NMF_ICONS.blitz, tx('Примеры диалогов', 'Example Dialogue'), summarizeProfileFieldSub(c.mes_example), 'mes_example')}
        </div>
        ${renderOpenedTextSpoiler({
            key: 'scenario',
            field: 'scenario',
            titleRu: 'Сценарий (Scenario)',
            titleEn: 'Scenario & Premise',
            placeholderRu: 'Обстоятельства старта, расстановка сил и завязка...',
            placeholderEn: 'Starting circumstances, relationship & plot setup...',
            minHeight: 100,
        })}
        ${renderOpenedTextSpoiler({
            key: 'mes_example',
            field: 'mes_example',
            titleRu: 'Примеры диалогов (mes_example)',
            titleEn: 'Example Dialogue (mes_example)',
            placeholderRu: '<START>\\n{{user}}: ...\\n{{char}}: ...',
            placeholderEn: '<START>\\n{{user}}: ...\\n{{char}}: ...',
            minHeight: 115,
        })}

        <!-- ROW 4: CREATOR NOTES/TAGS & LOREBOOK/SYSTEM -->
        <div class="nmf-home-card-grid">
            ${renderModeFieldCardBtn('meta_notes', NMF_ICONS.editSmall, tx('Заметки и Теги', 'Notes & Tags'), metaSubSummary, 'creator_notes')}
            ${renderModeFieldCardBtn('lore_sys', NMF_ICONS.book, tx('Лорбук и System', 'Lorebook & System'), loreSubSummary)}
        </div>
        ${pOpen.meta_notes ? `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:8px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                    <span class="nmf-label" style="color:var(--nmf-accent)">${esc(tx('Заметки автора, Теги и Автор', 'Creator Notes, Tags & Author'))}</span>
                    <button type="button" class="nmf-chip" data-act="toggle-profile-card" data-pcard="meta_notes">${esc(tx('Свернуть', 'Close'))}</button>
                </div>
                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(tx('Заметки для игрока (Creator Notes)', 'Creator Notes'))}</span>
                        ${renderFsExpandBtnHtml({
                            fsKind: 'card',
                            fsField: 'creator_notes',
                            fsTitle: tx('Заметки для игрока (Creator Notes)', 'Creator Notes'),
                            placeholder: tx('Описание карточки и советы для игрока...', 'Card notes & tips for the player...'),
                        })}
                    </div>
                    <textarea class="nmf-textarea" style="min-height:86px" data-card="creator_notes" placeholder="${esc(tx('Описание карточки и советы для игрока...', 'Card notes & tips for the player...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(c.creator_notes)}</textarea>
                </div>
                <div class="nmf-grid-2-compact">
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Теги (через запятую)', 'Tags (comma-separated)'))}</label>
                        <input type="text" class="nmf-input" data-card="tags" value="${esc(c.tags)}" ${sess.frozen ? 'disabled' : ''}/>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Автор (Creator)', 'Creator'))}</label>
                        <input type="text" class="nmf-input" data-card="creator" value="${esc(c.creator)}" ${sess.frozen ? 'disabled' : ''}/>
                    </div>
                </div>
            </div>
        </div>` : ''}
        ${pOpen.lore_sys ? `
        <div class="nmf-hcard nmf-hcard-open">
            <div class="nmf-hcard-body" style="border-top:none;display:flex;flex-direction:column;gap:8px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                    <span class="nmf-label" style="color:var(--nmf-accent)">${esc(tx('Лорбук, System Prompt и Post-History', 'Lorebook, System Prompt & Post-History'))}</span>
                    <button type="button" class="nmf-chip" data-act="toggle-profile-card" data-pcard="lore_sys">${esc(tx('Свернуть', 'Close'))}</button>
                </div>
                <div class="nmf-grid-2-compact">
                    <div class="nmf-field">
                        <div class="nmf-label"><span>${esc(tx('Лорбук Таверны', 'Tavern Lorebook'))}</span><button type="button" class="nmf-chip" data-act="refresh-roster">${esc(tx('Обн.', 'Sync'))}</button></div>
                        <select class="nmf-select" data-card="world" ${sess.frozen ? 'disabled' : ''}>
                            <option value="">${esc(tx('— Без Лорбука —', '— No Lorebook —'))}</option>
                            ${state.worldNames.map((w) => `<option value="${esc(w)}" ${c.world === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">Pocket Codex</label>
                        ${hasCodex
                            ? `<button type="button" class="nmf-btn-secondary" style="min-height:36px;width:100%" data-act="open-codex-forge">${NMF_ICONS.book} ${esc(tx('Кодекс', 'Codex'))}</button>`
                            : `<div style="height:36px;display:flex;align-items:center;padding:0 8px;border:1px dashed var(--nmf-border);border-radius:var(--nmf-radius);font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Выберите слева', 'Select on the left'))}</div>`}
                    </div>
                </div>
                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>System Prompt · ${esc(formatCounterStat(c.system_prompt, cfg, { compact: true }))}</span>
                        ${renderFsExpandBtnHtml({
                            fsKind: 'card',
                            fsField: 'system_prompt',
                            fsTitle: 'System Prompt',
                            placeholder: tx('Системная роль ведущего / особые правила...', 'Optional narrator / RPG system prompt...'),
                        })}
                    </div>
                    <textarea class="nmf-textarea" style="min-height:74px" data-card="system_prompt" placeholder="${esc(tx('Системная роль ведущего / особые правила для РПГ или мира...', 'Optional narrator / RPG system prompt...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(c.system_prompt)}</textarea>
                </div>
                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>Post-History Instructions · ${esc(formatCounterStat(c.post_history_instructions, cfg, { compact: true }))}</span>
                        ${renderFsExpandBtnHtml({
                            fsKind: 'card',
                            fsField: 'post_history_instructions',
                            fsTitle: 'Post-History Instructions',
                            placeholder: tx('Инструкции после истории чата...', 'Post-history instructions...'),
                        })}
                    </div>
                    <textarea class="nmf-textarea" style="min-height:74px" data-card="post_history_instructions" placeholder="${esc(tx('Инструкции после истории чата (HUD, удержание роли)...', 'Post-history instructions (HUD, anti-drift)...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(c.post_history_instructions)}</textarea>
                </div>
            </div>
        </div>` : ''}

        <!-- UNDER FINISHED CARD: AI REGENERATE & SOFT EDIT -->
        ${renderCardAiRegenAndEditBox(sess, {
            targetSlot: sess.activeCardSlot || 'manual',
            originKind: effectiveOriginKind,
        })}

        ${state.lastOverwriteAlert ? `
        <div class="nmf-warn-box" style="border-color:#ff5c77;flex-direction:column;align-items:stretch;gap:7px">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
                <span><strong>[${esc(state.lastOverwriteAlert.code || 'SAVE_ERROR')}]</strong> ${esc(state.lastOverwriteAlert.message)}</span>
                <button type="button" class="nmf-chip" data-act="dismiss-overwrite-alert">${esc(tx('Скрыть', 'Dismiss'))}</button>
            </div>
            <div class="nmf-btn-row">
                ${state.lastOverwriteAlert.backupId ? (state.lastOverwriteAlert.restoreConflictWarning ? `
                <button type="button" class="nmf-btn-primary nmf-btn-danger" style="min-height:28px;font-size:11px" data-act="force-restore-card-backup" data-bid="${esc(state.lastOverwriteAlert.backupId)}" ${state.busy ? 'disabled' : ''}>${esc(tx('Принудительно восстановить', 'Force Restore'))}</button>` : `
                <button type="button" class="nmf-btn-primary" style="min-height:28px;font-size:11px" data-act="restore-card-backup" data-bid="${esc(state.lastOverwriteAlert.backupId)}" data-ehash="${esc(state.lastOverwriteAlert.observedSnapshotHash || '')}" ${state.busy ? 'disabled' : ''}>${esc(tx('Восстановить из бэкапа', 'Restore Backup'))}</button>`) : ''}
                ${state.lastOverwriteAlert.backupId ? `<button type="button" class="nmf-btn-secondary" style="min-height:28px;font-size:11px" data-act="download-card-backup" data-bid="${esc(state.lastOverwriteAlert.backupId)}">${NMF_ICONS.download} ${esc(tx('Бэкап PNG', 'Backup PNG'))}</button>` : ''}
            </div>
        </div>` : ''}

        <!-- SAVE TO TAVERN / EXTENSION VAULT / EXPORT -->
        <div class="nmf-panel nmf-panel-sub" style="display:flex;flex-direction:column;gap:7px">
            <div class="nmf-btn-row" style="align-items:center">
                <button type="button" class="nmf-btn-primary" style="flex:1" data-act="save-to-tavern-new" ${state.busy ? 'disabled' : ''}>
                    ${NMF_ICONS.save} ${esc(tx('В Таверну (новая)', 'To Tavern (New)'))}
                </button>
                <button type="button" class="nmf-btn-secondary" data-act="save-card-to-vault" title="${esc(tx('Сохранить карточку внутри расширения в Хранилище', 'Save card inside Extension Vault'))}">
                    ${NMF_ICONS.vault} ${esc(tx('В Хранилище', 'To Vault'))}
                </button>
                ${helpBtn('vault_slots')}
                ${canOverwriteOriginal ? `<button type="button" class="nmf-btn-secondary" data-act="save-to-tavern-overwrite" ${state.busy ? 'disabled' : ''}>${esc(tx('Обновить в Таверне', 'Update in Tavern'))}</button>` : ''}
            </div>
            <div class="nmf-btn-row" style="margin-top:2px">
                <button type="button" class="nmf-btn-secondary" style="flex:1;min-height:30px;font-size:11px" data-act="export-png">${NMF_ICONS.download} PNG</button>
                <button type="button" class="nmf-btn-secondary" style="flex:1;min-height:30px;font-size:11px" data-act="export-json">JSON</button>
                <label class="nmf-btn-secondary" style="flex:1;min-height:30px;font-size:11px;cursor:pointer">
                    ${esc(tx('Импорт', 'Import'))}
                    <input type="file" id="nmf-json-import" accept=".json,application/json" style="display:none"/>
                </label>
            </div>
            ${latestBackupForCard ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:4px;padding-top:6px;border-top:1px dashed var(--nmf-border);font-size:11px;color:var(--nmf-text-muted)">
                <span>${esc(tx('Бэкап:', 'Backup:'))} <strong>${esc(latestBackupForCard.characterName || latestBackupForCard.avatarFileName)}</strong></span>
                <div style="display:flex;gap:5px">
                    <button type="button" class="nmf-chip" data-act="restore-card-backup" data-bid="${esc(latestBackupForCard.id)}" data-ehash="${esc(c.sourceSnapshotHash || '')}">${esc(tx('Откатить', 'Restore'))}</button>
                    <button type="button" class="nmf-chip" data-act="download-card-backup" data-bid="${esc(latestBackupForCard.id)}">${NMF_ICONS.download} PNG</button>
                </div>
            </div>` : ''}
        </div>
    </div>`;
}


export function renderPhotoLabTab(sess) {
    return renderPhotoLabTabHtml({
        sess,
        cfg: getSettings(),
        state,
        esc,
        safeImgSrc,
        renderStudioRoomBar,
        rosterChars: state.rosterChars || [],
    });
}

export function renderConceptLabTab(sess) {
    return renderConceptLabTabHtml({
        sess,
        cfg: getSettings(),
        state,
        esc,
        safeImgSrc,
        renderStudioRoomBar,
        renderCheckableQuestionCard,
    });
}

export function renderMusicLabTab(sess) {
    return renderMusicLabTabHtml({
        sess,
        cfg: getSettings(),
        state,
        esc,
        renderStudioRoomBar,
        rosterChars: state.rosterChars || [],
    });
}

export function renderScenePhotoInsertModal(sess) {
    if (!state.scenePhotoModalOpen || !sess) return '';
    syncSessionActiveSlot(sess);
    const c = sess.card || {};
    const cfg = getSettings();
    const altList = Array.isArray(c.alternate_greetings) ? c.alternate_greetings : [];
    const imgCaps = detectImageExtensions();
    const canGenArt = Boolean(imgCaps.hasAny && cfg.imageSource !== 'off');

    const sourceOptions = [];
    const cardUrl = safeImgSrc(resolveEntityDisplayUrl(c));
    if (cardUrl) {
        sourceOptions.push({ key: 'card_avatar', label: tx('Обложка этой карточки', 'Current Card Portrait'), previewUrl: cardUrl });
    }
    const photoLabUrl = safeImgSrc(resolveEntityDisplayUrl(sess.photoLab?.photo));
    if (photoLabUrl && photoLabUrl !== cardUrl) {
        sourceOptions.push({ key: 'photo_lab', label: tx('Исходный арт со стола «Образ»', 'Source Artwork from Image Lab'), previewUrl: photoLabUrl });
    }
    const conceptSheetUrl = safeImgSrc(resolveEntityDisplayUrl(sess.conceptLab?.singleSheet));
    if (conceptSheetUrl) {
        sourceOptions.push({ key: 'concept_sheet', label: tx('Концепт-лист', 'Concept Sheet'), previewUrl: conceptSheetUrl });
    }
    if (Array.isArray(sess.conceptLab?.seriesFrames)) {
        sess.conceptLab.seriesFrames.forEach((fr, idx) => {
            const fUrl = safeImgSrc(resolveEntityDisplayUrl(fr));
            if (fUrl) {
                sourceOptions.push({
                    key: `concept_frame:${idx}`,
                    label: tx(`Кадр Концепта #${idx + 1}: ${fr.title || ''}`, `Concept Frame #${idx + 1}: ${fr.title || ''}`),
                    previewUrl: fUrl,
                });
            }
        });
    }
    if (state.scenePhotoCustomDataUrl) {
        sourceOptions.push({
            key: 'custom_upload',
            label: tx('Загруженный файл с устройства', 'Uploaded Device File'),
            previewUrl: safeImgSrc(state.scenePhotoCustomDataUrl),
        });
    }

    const activeTab = state.scenePhotoTab === 'ready' || !canGenArt ? 'ready' : 'generate';
    const subjMode = state.scenePhotoSubject === 'location' ? 'location' : 'character';
    const useRef = Boolean(state.scenePhotoUseRef) && Boolean(cardUrl) && subjMode === 'character';
    const posMode = state.scenePhotoPosition === 'bottom' ? 'bottom' : 'top';
    const targetField = state.scenePhotoTargetField || 'first_mes';

    const activeSrcKey = sourceOptions.some((o) => o.key === state.scenePhotoSourceKey)
        ? state.scenePhotoSourceKey
        : (sourceOptions[0]?.key || 'custom_upload');
    const pickedSrcObj = sourceOptions.find((o) => o.key === activeSrcKey) || null;

    return `
    <div class="nmf-sheet-backdrop" id="nmf-scene-photo-backdrop">
        <div class="nmf-sheet-panel">
            <div class="nmf-sheet-head">
                <div style="font-family:var(--nmf-font-title);font-size:15px;font-weight:700;color:var(--nmf-accent);display:flex;align-items:center;gap:7px">
                    ${NMF_ICONS.scenePhoto}
                    <span>${esc(tx('Иллюстрация в 1-е сообщение', '1st Message Illustration'))}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="close-scene-photo-modal">${NMF_ICONS.close}</button>
            </div>
            <div class="nmf-sheet-body" style="display:flex;flex-direction:column;gap:10px">
                <div style="display:flex;gap:6px">
                    <button type="button" class="nmf-chip ${activeTab === 'generate' ? 'nmf-on' : ''}" style="flex:1;justify-content:center;height:34px;font-size:12px" data-act="set-scene-photo-tab" data-tab="generate" ${!canGenArt ? 'disabled' : ''}>
                        ${NMF_ICONS.spark} <span>${esc(tx('Нарисовать новую', 'Generate New'))}</span>
                    </button>
                    <button type="button" class="nmf-chip ${activeTab === 'ready' ? 'nmf-on' : ''}" style="flex:1;justify-content:center;height:34px;font-size:12px" data-act="set-scene-photo-tab" data-tab="ready">
                        ${NMF_ICONS.upload} <span>${esc(tx('Готовый файл (0 ток.)', 'Ready File (0 tok.)'))}</span>
                    </button>
                </div>

                ${!canGenArt ? `
                <div style="font-size:11.5px;color:var(--nmf-text-muted);padding:8px;border:1px dashed var(--nmf-border);border-radius:var(--nmf-radius)">
                    ${esc(tx('Генератор артов (SillyImages / SD) сейчас отключён — можно прикрепить готовый файл с устройства.', 'Art engine (SillyImages / SD) is currently off — you can attach a ready image file.'))}
                </div>` : ''}

                ${altList.length > 0 ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('В какое приветствие вставить', 'Target Greeting'))}</label>
                    <select class="nmf-select" data-scene-photo="targetField">
                        <option value="first_mes" ${targetField === 'first_mes' ? 'selected' : ''}>${esc(tx('Основное 1-е сообщение', 'Main First Message'))}</option>
                        ${altList.map((_, idx) => `<option value="alt:${idx}" ${targetField === `alt:${idx}` ? 'selected' : ''}>${esc(tx(`Альт-приветствие #${idx + 1}`, `Alt Greeting #${idx + 1}`))}</option>`).join('')}
                    </select>
                </div>` : ''}

                ${activeTab === 'generate' ? `
                <div class="nmf-sub-group" style="display:flex;flex-direction:column;gap:8px">
                    <span class="nmf-label" style="margin:0">${esc(tx('1. Что изобразить по 1-му сообщению', '1. What to Illustrate from 1st Message'))}</span>
                    <div style="display:flex;gap:6px">
                        <button type="button" class="nmf-chip ${subjMode === 'character' ? 'nmf-on' : ''}" style="flex:1;justify-content:center;height:34px;font-size:12px" data-act="set-scene-photo-subject" data-subj="character">
                            <span>${esc(tx('Персонаж в сцене', 'Character in Scene'))}</span>
                        </button>
                        <button type="button" class="nmf-chip ${subjMode === 'location' ? 'nmf-on' : ''}" style="flex:1;justify-content:center;height:34px;font-size:12px" data-act="set-scene-photo-subject" data-subj="location">
                            <span>${esc(tx('Только локация', 'Location Only'))}</span>
                        </button>
                    </div>
                    <div style="font-size:11px;line-height:1.4;color:var(--nmf-text-muted)">
                        ${esc(subjMode === 'location'
                            ? tx('ИИ прочитает 1-е сообщение, составит арт-промпт места/атмосферы без людей и отправит его в генератор артов.', 'AI reads the 1st message, composes a pure environment prompt with no people, and sends it to the art engine.')
                            : tx('ИИ прочитает 1-е сообщение, составит арт-промпт персонажа в нужной позе и обстановке сцены и отправит его в генератор артов.', 'AI reads the 1st message, composes a scene prompt with the character in action, and sends it to the art engine.'))}
                    </div>

                    ${(subjMode === 'character' && cardUrl) ? `
                    <button type="button" class="nmf-home-mode-btn ${useRef ? 'nmf-active' : ''}" style="flex-direction:row;align-items:center;gap:9px;padding:7px 9px" data-act="toggle-scene-photo-ref">
                        <img src="${esc(cardUrl)}" style="width:34px;height:34px;object-fit:cover;border-radius:6px;border:1px solid var(--nmf-border);flex-shrink:0" alt="Ref"/>
                        <div style="display:flex;flex-direction:column;gap:2px;text-align:left;flex:1;min-width:0">
                            <strong style="font-size:11.5px;color:${useRef ? 'var(--nmf-accent)' : 'var(--nmf-text)'}">
                                ${esc(useRef ? tx('Портрет как референс внешности: ВКЛ', 'Portrait as Appearance Ref: ON') : tx('Портрет как референс внешности: ВЫКЛ', 'Portrait as Appearance Ref: OFF'))}
                            </strong>
                            <span style="font-size:10.5px;color:var(--nmf-text-muted);line-height:1.3">
                                ${esc(useRef ? tx('Лицо и черты возьмутся с портрета, а поза и ракурс — новые из сцены.', 'Keeps face & design from portrait while drawing a fresh scene pose.') : tx('Рисует чисто по текстовому описанию без прикрепления портрета.', 'Draws purely from text prompt without attaching portrait image.'))}
                            </span>
                        </div>
                    </button>` : ''}

                    <div class="nmf-field" style="margin-top:2px">
                        <label class="nmf-label">${esc(tx('Уточнение от себя (поза, ракурс, деталь — необязательно)', 'Your Visual Direction (pose, angle, detail — optional)'))}</label>
                        <input type="text" class="nmf-input" data-scene-photo="note" value="${esc(state.scenePhotoNote || '')}" placeholder="${esc(tx('Оставьте пустым для авто-выбора по 1-му сообщению или уточните...', 'Leave blank for auto-scene or specify pose / focus...'))}"/>
                    </div>
                </div>` : `
                <div class="nmf-sub-group" style="display:flex;flex-direction:column;gap:7px">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                        <span class="nmf-label" style="margin:0">${esc(tx('Выберите готовое изображение', 'Choose Ready Image'))}</span>
                        <button type="button" class="nmf-chip" data-act="trigger-scene-photo-upload">
                            ${NMF_ICONS.upload} <span>${esc(tx('+ С устройства', '+ Upload File'))}</span>
                        </button>
                    </div>
                    ${sourceOptions.length > 0 ? `
                    <select class="nmf-select" data-scene-photo="sourceKey">
                        ${sourceOptions.map((o) => `<option value="${esc(o.key)}" ${activeSrcKey === o.key ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
                    </select>` : `
                    <div style="padding:10px;border:1px dashed var(--nmf-border);border-radius:var(--nmf-radius);font-size:11.5px;color:var(--nmf-text-muted);text-align:center">
                        ${esc(tx('Нажмите «+ С устройства» выше, чтобы выбрать картинку.', 'Tap "+ Upload File" above to pick an image.'))}
                    </div>`}
                    ${pickedSrcObj?.previewUrl ? `
                    <div style="max-height:140px;overflow:hidden;border-radius:var(--nmf-radius);border:1px solid var(--nmf-border);background:var(--nmf-bg);display:flex;justify-content:center">
                        <img src="${esc(pickedSrcObj.previewUrl)}" style="max-height:138px;width:auto;object-fit:contain;display:block" alt="Preview"/>
                    </div>` : ''}
                </div>`}

                <div class="nmf-sub-group" style="display:flex;flex-direction:column;gap:6px">
                    <span class="nmf-label" style="margin:0">${esc(tx('Куда поставить иллюстрацию', 'Where to Place Image'))}</span>
                    <div style="display:flex;gap:6px">
                        <button type="button" class="nmf-chip ${posMode === 'top' ? 'nmf-on' : ''}" style="flex:1;justify-content:center;height:32px;font-size:11.5px" data-act="set-scene-photo-pos" data-pos="top">
                            <span>${esc(tx('В начало сцены', 'At Top of Scene'))}</span>
                        </button>
                        <button type="button" class="nmf-chip ${posMode === 'bottom' ? 'nmf-on' : ''}" style="flex:1;justify-content:center;height:32px;font-size:11.5px" data-act="set-scene-photo-pos" data-pos="bottom">
                            <span>${esc(tx('В конец сцены', 'At End of Scene'))}</span>
                        </button>
                    </div>
                </div>
            </div>
            <div class="nmf-sheet-foot" style="gap:8px">
                <button type="button" class="nmf-btn-secondary" data-act="close-scene-photo-modal">${esc(tx('Отмена', 'Cancel'))}</button>
                ${activeTab === 'generate' ? `
                <button type="button" class="nmf-btn-primary" style="flex:1" data-act="generate-and-insert-scene-photo" ${state.busy ? 'disabled' : ''}>
                    ${NMF_ICONS.spark} ${esc(tx('Нарисовать и вставить', 'Generate & Insert'))}
                </button>` : `
                <button type="button" class="nmf-btn-primary" style="flex:1" data-act="execute-scene-photo-insert" ${state.busy || !pickedSrcObj ? 'disabled' : ''}>
                    ${NMF_ICONS.scenePhoto} ${esc(tx('Вставить (0 токенов)', 'Insert (0 tokens)'))}
                </button>`}
            </div>
        </div>
    </div>`;
}

export function renderPreBuildCardModal(sess) {
    const modal = state.preBuildModal;
    if (!modal || !sess) return '';
    const cfg = getSettings();
    const it = sess.intake || {};
    const allFormats = getAllCardFormats(cfg.customCardFormats);
    const activeFmtId = String(modal.selectedFormatId || it.cardFormat || 'dossier_19').trim();
    const curFmt = allFormats.find((f) => f.id === activeFmtId) || resolveCardFormat(activeFmtId, cfg.customCardFormats, it);
    const isCustom = Boolean(curFmt?.isCustom);
    const fmtGuideRu = CARD_FORMAT_HUMAN_GUIDES[curFmt.id] || {
        shortBtn: curFmt.shortBtn || curFmt.name,
        explain: curFmt.desc || '',
        recommendedWords: curFmt.recommendedWords || '',
    };
    const fmtFullTitle = isCustom ? curFmt.name : localizeOptionLabel('cardFormatName', curFmt.id, curFmt.name);
    const fmtExplain = isCustom ? (curFmt.desc || '') : localizeOptionLabel('cardFormatExplain', curFmt.id, fmtGuideRu.explain);
    const fmtRecWords = isCustom
        ? formatHumanRecommendedWords(curFmt, isEn())
        : localizeOptionLabel('cardFormatRecWords', curFmt.id, fmtGuideRu.recommendedWords || formatHumanRecommendedWords(curFmt, false));

    const subjTitle = String(modal.subjectTitle || '').trim();

    return `
    <div class="nmf-loading-overlay" id="nmf-prebuild-card-backdrop" style="z-index:58;padding:10px">
        <div class="nmf-pc-win" style="width:min(96vw, 480px);max-height:86vh;display:flex;flex-direction:column">
            <div class="nmf-pc-titlebar" style="padding:10px 14px;flex-shrink:0">
                <span class="nmf-pc-title-text" style="color:var(--nmf-accent);font-size:12.5px">${esc(tx('ПЕРЕД СБОРКОЙ КАРТОЧКИ', 'BEFORE BUILDING CARD'))}</span>
                <div class="nmf-pc-win-btns">
                    <button type="button" class="nmf-pc-win-btn nmf-pc-close" data-act="prebuild-cancel" title="${esc(tx('Отмена', 'Cancel'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
            </div>
            <div class="nmf-pc-body" style="padding:14px 16px;gap:12px;align-items:stretch;text-align:left;overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;min-height:0">
                <div style="font-size:12.5px;line-height:1.45;color:var(--nmf-text-muted)">
                    ${subjTitle ? `<strong style="color:var(--nmf-text)">«${esc(subjTitle)}»</strong> — ` : ''}${esc(tx('проверьте анкету и объём слов или сразу нажмите «Пропустить». Все пожелания ниже необязательны.', 'check the template & word count or tap "Skip" right away. Wishes below are completely optional.'))}
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Формат анкеты описания', 'Description Template'))}</label>
                    <select class="nmf-select" data-prebuild-format="1" ${sess.frozen ? 'disabled' : ''}>
                        ${allFormats.map((f) => {
                            const gRu = CARD_FORMAT_HUMAN_GUIDES[f.id] || { shortBtn: f.shortBtn || f.name };
                            const optLabel = f.isCustom
                                ? `${f.shortBtn || f.name} (${tx('Свой', 'Custom')})`
                                : localizeOptionLabel('cardFormatShort', f.id, gRu.shortBtn || f.name);
                            return `<option value="${esc(f.id)}" ${curFmt.id === f.id ? 'selected' : ''}>${esc(optLabel)}</option>`;
                        }).join('')}
                    </select>
                    <div style="margin-top:6px;padding:8px 10px;border-left:2px solid var(--nmf-accent);background:var(--nmf-bg);border-radius:6px;font-size:11.5px;line-height:1.42">
                        <div style="font-weight:700;color:var(--nmf-accent);margin-bottom:2px">${esc(fmtFullTitle)}</div>
                        <div style="color:var(--nmf-text-muted)">${esc(fmtExplain)}</div>
                        ${fmtRecWords ? `<div style="margin-top:4px;font-style:italic;color:var(--nmf-accent)">${esc(tx('Рекомендуемое количество слов для этой Анкеты:', 'Recommended word count for this Template:'))} ${esc(fmtRecWords)}</div>` : ''}
                    </div>
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Количество слов для описания', 'Card Description Word Count'))}</label>
                    <select class="nmf-select" data-prebuild-word-budget="1" ${sess.frozen ? 'disabled' : ''}>
                        ${WORD_BUDGETS.map((b) => `<option value="${esc(b.id)}" ${it.wordBudgetId === b.id ? 'selected' : ''}>${esc(localizeOptionLabel('wordBudget', b.id, b.label))}</option>`).join('')}
                    </select>
                    ${it.wordBudgetId === 'custom' ? `<input type="number" min="100" max="4000" class="nmf-input" style="margin-top:6px!important" data-prebuild-custom-words="1" value="${Number(it.customWords) || 800}"/>` : ''}
                </div>

                <div class="nmf-field" style="margin:0">
                    <label class="nmf-label">${esc(tx('Ваши пожелания (по желанию — можно оставить пустым)', 'Your Wishes (optional — feel free to leave blank)'))}</label>
                    <textarea class="nmf-textarea" data-prebuild-wishes="1" rows="3" placeholder="${esc(tx('Например: добавь свои теги под особенности героя, убери лишние разделы или уточни деталь...', 'e.g. Add custom tags/sections for unique traits, omit unneeded blocks, or add a detail...'))}" style="width:100%;min-height:78px;padding:10px 12px;font-size:13px;line-height:1.45" ${sess.frozen ? 'disabled' : ''}>${esc(modal.wishes || '')}</textarea>
                </div>
            </div>
            <div class="nmf-sheet-foot" style="gap:8px;padding:10px 16px;flex-shrink:0">
                <button type="button" class="nmf-btn-secondary" data-act="prebuild-skip" style="height:40px;padding:0 14px;font-size:12.5px" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${esc(tx('Пропустить', 'Skip'))}
                </button>
                <button type="button" class="nmf-btn-primary" data-act="prebuild-confirm" style="height:40px;padding:0 16px;font-size:13px;flex:1" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.spark} ${esc(tx('Собрать карточку', 'Build Card'))}
                </button>
            </div>
        </div>
    </div>`;
}

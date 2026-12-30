// ═══════════════════════════════════════════════════════════════════════════
// NEXUSMATCH FORGE v2.1.0 — TEMPLATE MANAGER, PHOTO-TO-CHAR LAB & CONCEPT ART LAB
// Strictly zero emojis in code/UI/prompts, zero pill radius, explicit SVG dimensions.
// ═══════════════════════════════════════════════════════════════════════════

import { NMF_ICONS } from './nmf_themes_and_icons.js?v=2.0.0-beta.13-my98wj3l';
import { tx, isEn, localizeOptionLabel } from './nmf_i18n.js?v=2.0.0-beta.13-my98wj3l';
import {
    CARD_FORMAT_HUMAN_GUIDES,
    CONCEPT_SERIES_COUNT_OPTIONS,
    CONCEPT_QUESTION_COUNT_OPTIONS,
    getAllCardFormats,
    resolveCardFormat,
    formatHumanRecommendedWords,
    listConceptSelectableCandidates,
    resolveConceptSeedCandidate,
    hasActiveConceptCaptions,
    formatQuestionUserDecision,
    listMusicSelectableTargets,
    resolveMusicSelectableTarget,
} from './nmf_templates_and_prompts.js?v=2.0.0-beta.13-my98wj3l';
import { resolveEntityDisplayUrl, resolveAudioPlayableUrl } from './nmf_media_vault.js?v=2.0.0-beta.13-my98wj3l';
import {
    detectImageExtensions,
    listImageExtensionBuckets,
    getSupportedAspectRatiosForImageConfig,
    getAvailableModelsForImageProfile,
} from './nmf_card_io_and_art.js?v=2.0.0-beta.13-my98wj3l';

function renderLabHelpBtn(cfg, esc, key) {
    if (cfg && cfg.showHelpButtons === false) return '';
    return `<button type="button" class="nmf-help-q" data-act="open-help" data-help="${esc(key)}" title="${esc(tx('Подробная подсказка', 'Detailed tip'))}">?</button>`;
}

function renderLabAudioPlayer(esc, trackOrVibe) {
    const playUrl = resolveAudioPlayableUrl(trackOrVibe);
    if (!playUrl) return '';
    return `<div class="nmf-custom-player" data-nmf-player="1">
        <audio preload="metadata" class="nmf-raw-audio" src="${esc(playUrl)}"></audio>
        <button type="button" class="nmf-player-play-btn" data-player-act="toggle-play" title="${esc(tx('Воспроизвести / Пауза', 'Play / Pause'))}">
            <span class="nmf-ico-play">${NMF_ICONS.play}</span>
            <span class="nmf-ico-pause">${NMF_ICONS.pause}</span>
        </button>
        <div class="nmf-player-mid">
            <div class="nmf-player-rail-hit" data-player-rail="1">
                <div class="nmf-player-rail">
                    <div class="nmf-player-rail-fill"></div>
                    <div class="nmf-player-rail-thumb"></div>
                </div>
            </div>
            <div class="nmf-player-meta">
                <span class="nmf-player-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                <span class="nmf-player-time"><span data-player-cur>0:00</span> / <span data-player-dur>--:--</span></span>
            </div>
        </div>
        <button type="button" class="nmf-player-mute-btn" data-player-act="toggle-mute" title="${esc(tx('Звук Вкл / Выкл', 'Mute / Unmute'))}">
            <span class="nmf-ico-vol">${NMF_ICONS.volumeOn}</span>
            <span class="nmf-ico-mute">${NMF_ICONS.volumeOff}</span>
        </button>
    </div>`;
}

function renderCollapsibleMusicDescHtml({ esc, state, item, scope, idx = 0 }) {
    const uid = String(item?.id || `${scope}_${idx}`);
    const enText = String(item?.vibeText ?? item?.text ?? '').trim();
    const trText = String(item?.translatedText || '').trim();
    const hasTr = Boolean(trText);
    const viewLangMap = state?.musicDescLangMap || {};
    const showTr = hasTr && viewLangMap[uid] !== 'en';
    const shownText = showTr ? trText : enText;
    const isOpen = Boolean(state?.openMusicDescMap?.[uid]);
    const isTrMenuOpen = state?.openMusicTrMenuId === uid;

    return `
    <div data-music-desc-wrap="${esc(uid)}" style="display:flex;flex-direction:column;gap:5px">
        <div class="nmf-music-desc-bar">
            <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">
                ${hasTr ? `
                <button type="button" class="nmf-chip ${showTr ? 'nmf-on' : ''}" style="height:24px;padding:0 7px;font-size:10.5px" data-act="toggle-music-desc-lang" data-uid="${esc(uid)}" title="${esc(tx('Переключить язык просмотра (в промпты к ИИ всегда идёт оригинал EN)', 'Switch display language (AI prompts always receive English original)'))}">
                    <span data-music-lang-label="${esc(uid)}">${esc(showTr ? tx('Показан: Перевод', 'Shown: Translated') : 'Shown: EN')}</span>
                </button>` : `<span style="font-family:var(--nmf-font-mono);font-size:10px;color:var(--nmf-text-muted);padding:0 2px">EN</span>`}
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">
                <button type="button" class="nmf-chip ${isTrMenuOpen ? 'nmf-on' : ''}" style="height:24px;padding:0 8px;font-size:10.5px" data-act="toggle-music-tr-menu" data-uid="${esc(uid)}" title="${esc(tx('Перевести описание через ИИ или скопировать в переводчик', 'Translate with AI or copy to external translator'))}">
                    ${NMF_ICONS.translate} <span>${esc(tx('Перевод', 'Translate'))}</span>
                </button>
                <button type="button" class="nmf-icon-btn nmf-sq" style="width:24px;height:24px" data-act="copy-music-vibe-text" data-scope="${esc(scope)}" data-idx="${idx}" data-uid="${esc(uid)}" title="${esc(tx('Скопировать описание (0 токенов)', 'Copy description (0 tokens)'))}">
                    ${NMF_ICONS.copy}
                </button>
            </div>
        </div>
        <div class="nmf-music-tr-drawer" data-music-tr-drawer="${esc(uid)}" style="${isTrMenuOpen ? '' : 'display:none'}">
            <button type="button" class="nmf-btn-primary" style="min-height:27px;padding:0 10px;font-size:11px" data-act="run-music-ai-translate" data-scope="${esc(scope)}" data-idx="${idx}" data-uid="${esc(uid)}" ${state?.busy ? 'disabled' : ''}>
                ${NMF_ICONS.translate} ${esc(hasTr ? tx('Обновить перевод ИИ', 'Re-translate with AI') : tx('Перевести через ИИ', 'Translate with AI'))}
            </button>
            <button type="button" class="nmf-btn-secondary" style="min-height:27px;padding:0 10px;font-size:11px" data-act="copy-music-vibe-text" data-scope="${esc(scope)}" data-idx="${idx}" data-uid="${esc(uid)}" data-raw-en="1">
                ${NMF_ICONS.copy} ${esc(tx('Скопировать в переводчик (0 ток.)', 'Copy to Translator (0 tok.)'))}
            </button>
        </div>
        <details class="nmf-music-desc-details" data-music-desc-uid="${esc(uid)}" ${isOpen ? 'open' : ''}>
            <summary>
                <span>${esc(tx('О чём песня и музыкальный разбор', 'Song Meaning & Musical Breakdown'))}</span>
                <span class="nmf-chev">${NMF_ICONS.chevronDown}</span>
            </summary>
            <div class="nmf-music-desc-body" data-en-text="${esc(enText)}" data-tr-text="${esc(trText)}">${esc(shownText)}</div>
        </details>
    </div>`;
}

function renderLabPinnedMusicBar({ sess, state, esc, seedEntity = null }) {
    const entityVibe = seedEntity?.musicVibe?.text ? seedEntity.musicVibe : null;
    const sessionVibe = sess?.pinnedMusicVibe?.text ? sess.pinnedMusicVibe : null;
    const activeVibe = entityVibe || sessionVibe;
    if (!activeVibe) return '';
    const isFromEntity = Boolean(entityVibe);
    const title = activeVibe.title || tx('Композиция', 'Track');
    const playHtml = renderLabAudioPlayer(esc, activeVibe);
    const isExpanded = Boolean(state?.musicPinExpanded);
    return `
    <div class="nmf-music-pin-banner">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div style="display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1">
                <span style="color:var(--nmf-accent);display:inline-flex;flex-shrink:0">${NMF_ICONS.musicWave}</span>
                <span style="font-size:11.5px;font-weight:700;color:var(--nmf-accent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
                    ${esc(isFromEntity ? tx(`Песня героя: «${title}»`, `Hero song: "${title}"`) : tx(`Закреплена песня: «${title}»`, `Pinned song: "${title}"`))}
                </span>
            </div>
            <div style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0">
                <button type="button" class="nmf-chip" style="height:24px;padding:0 7px;font-size:10.5px" data-act="toggle-music-pin-expand">
                    ${esc(isExpanded ? tx('Скрыть смысл', 'Hide meaning') : tx('О чём песня', 'Song meaning'))}
                </button>
                ${!isFromEntity ? `
                <button type="button" class="nmf-icon-btn nmf-sq" style="width:24px;height:24px" data-act="unpin-session-music" title="${esc(tx('Открепить песню от сессии', 'Unpin song'))}">
                    ${NMF_ICONS.close}
                </button>` : ''}
            </div>
        </div>
        ${playHtml}
        ${isExpanded ? `
        <div style="font-size:11.5px;line-height:1.45;color:var(--nmf-text-muted);white-space:pre-wrap;padding-top:4px;border-top:1px dashed var(--nmf-border)">${esc(activeVibe.text)}</div>` : ''}
    </div>`;
}

export function renderTemplateManagerWidgetHtml({
    sess,
    cfg,
    state,
    esc,
    rosterChars = [],
}) {
    const it = sess.intake || {};
    const allFormats = getAllCardFormats(cfg.customCardFormats);
    const curFmt = resolveCardFormat(it.cardFormat, cfg.customCardFormats, it);
    const isCustom = Boolean(curFmt.isCustom);
    const fmtGuideRu = CARD_FORMAT_HUMAN_GUIDES[curFmt.id] || {
        shortBtn: curFmt.shortBtn || curFmt.name,
        explain: curFmt.desc || '',
    };
    const fmtFullTitle = isCustom ? curFmt.name : localizeOptionLabel('cardFormatName', curFmt.id, curFmt.name);
    const fmtExplain = isCustom ? (curFmt.desc || '') : localizeOptionLabel('cardFormatExplain', curFmt.id, fmtGuideRu.explain);
    const fmtRecWords = isCustom
        ? formatHumanRecommendedWords(curFmt, isEn())
        : localizeOptionLabel('cardFormatRecWords', curFmt.id, fmtGuideRu.recommendedWords || formatHumanRecommendedWords(curFmt, false));

    const inspectorOpen = Boolean(state.tplInspectorOpen);
    const newTplOpen = Boolean(state.tplCreatorOpen);
    const extractorOpen = Boolean(state.tplExtractorOpen);
    const qLower = String(state.tplExtractFilter || '').trim().toLowerCase();
    const filteredRoster = qLower
        ? rosterChars.filter((c) => String(c.name || '').toLowerCase().includes(qLower) || String(c.avatar || '').toLowerCase().includes(qLower))
        : rosterChars;

    return `
    <div style="display:flex;flex-direction:column;gap:8px">
        <div class="nmf-chip-wrap">
            ${allFormats.map((f) => {
                const gRu = CARD_FORMAT_HUMAN_GUIDES[f.id] || { shortBtn: f.shortBtn || f.name };
                const btnText = f.isCustom ? (f.shortBtn || f.name) : localizeOptionLabel('cardFormatShort', f.id, gRu.shortBtn);
                return `<button type="button" class="nmf-chip ${curFmt.id === f.id ? 'nmf-on' : ''}" data-act="pick-home-format" data-fmt="${esc(f.id)}" ${sess.frozen ? 'disabled' : ''}>${esc(btnText)}</button>`;
            }).join('')}
        </div>

        <div style="padding:8px 10px;border-left:2px solid var(--nmf-accent);background:var(--nmf-bg);border-radius:6px;font-size:12px;line-height:1.45">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:2px">
                <span style="font-weight:700;color:var(--nmf-accent)">${esc(fmtFullTitle)}</span>
                ${isCustom ? `<span style="font-family:var(--nmf-font-mono);font-size:9.5px;padding:1px 6px;border-radius:4px;border:1px solid var(--nmf-accent);color:var(--nmf-accent)">${esc(tx('СВОЙ ШАБЛОН', 'CUSTOM'))}</span>` : ''}
            </div>
            <div style="color:var(--nmf-text-muted)">${esc(fmtExplain)}</div>
            ${fmtRecWords ? `<div style="margin-top:4px;font-size:11.5px;font-style:italic;color:var(--nmf-accent)">${esc(tx('Рекомендуемое количество слов для этой Анкеты:', 'Recommended word count for this Template:'))} ${esc(fmtRecWords)}</div>` : ''}
        </div>

        <div class="nmf-chip-wrap">
            <button type="button" class="nmf-chip ${inspectorOpen ? 'nmf-on' : ''}" data-act="toggle-tpl-inspector">
                ${NMF_ICONS.eyeOpen} <span>${esc(inspectorOpen ? tx('Скрыть промпт анкеты', 'Hide Template Prompt') : tx('Промпт анкеты', 'View Template Prompt'))}</span>
            </button>
            <button type="button" class="nmf-chip ${newTplOpen ? 'nmf-on' : ''}" data-act="toggle-tpl-creator" ${sess.frozen ? 'disabled' : ''}>
                ${NMF_ICONS.plus} <span>${esc(tx('Своя анкета', 'Add Custom Template'))}</span>
            </button>
            <button type="button" class="nmf-chip ${extractorOpen ? 'nmf-on' : ''}" data-act="toggle-tpl-extractor" ${sess.frozen ? 'disabled' : ''}>
                ${NMF_ICONS.templateExtract} <span>${esc(tx('Шаблон из чара (ИИ)', 'Extract from Char (AI)'))}</span>
            </button>
        </div>

        ${inspectorOpen ? `
        <div class="nmf-tpl-inspector">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                <span style="font-size:11.5px;font-weight:700;color:var(--nmf-text)">
                    ${esc(isCustom
                        ? tx('Редактирование вашего шаблона анкеты', 'Edit Your Custom Template')
                        : tx('Промпт шаблона анкеты (можно свободно редактировать)', 'Template Prompt (freely editable)'))}
                </span>
                <div style="display:inline-flex;gap:5px;flex-wrap:wrap">
                    ${!isCustom && curFmt.hasOverride ? `
                    <button type="button" class="nmf-chip" data-act="reset-builtin-tpl" data-fmt="${esc(curFmt.id)}" ${sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.undo} <span>${esc(tx('Сбросить к стандарту', 'Reset Default'))}</span>
                    </button>` : ''}
                    ${!isCustom ? `
                    <button type="button" class="nmf-chip" data-act="clone-builtin-tpl" data-fmt="${esc(curFmt.id)}" ${sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.copy} <span>${esc(tx('Дублировать отдельно', 'Duplicate as New'))}</span>
                    </button>` : `
                    <button type="button" class="nmf-chip" style="border-color:#e05a6d;color:#e05a6d" data-act="delete-custom-tpl" data-fmt="${esc(curFmt.id)}" ${sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.trash} <span>${esc(tx('Удалить шаблон', 'Delete'))}</span>
                    </button>`}
                </div>
            </div>
            ${isCustom ? `
            <div class="nmf-grid-2-compact">
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Короткая кнопка', 'Short Chip Label'))}</label>
                    <input type="text" class="nmf-input" data-custom-tpl-field="shortBtn" data-fmt="${esc(curFmt.id)}" value="${esc(curFmt.shortBtn || '')}"/>
                </div>
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Полное название', 'Full Title'))}</label>
                    <input type="text" class="nmf-input" data-custom-tpl-field="name" data-fmt="${esc(curFmt.id)}" value="${esc(curFmt.name || '')}"/>
                </div>
            </div>
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Краткое пояснение', 'Short Description'))}</label>
                <input type="text" class="nmf-input" data-custom-tpl-field="desc" data-fmt="${esc(curFmt.id)}" value="${esc(curFmt.desc || '')}"/>
            </div>
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Рекомендуемое количество слов (подсказка для себя, в ИИ не уходит)', 'Recommended Word Count (human hint only, never sent to AI)'))}</label>
                <input type="text" class="nmf-input" data-custom-tpl-field="recommendedWords" data-fmt="${esc(curFmt.id)}" value="${esc(curFmt.recommendedWords || '')}" placeholder="${esc(tx('Например: ~600–900', 'e.g. ~600–900'))}"/>
            </div>
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Промпт структуры анкеты для ИИ', 'AI Template Structure Prompt'))}</label>
                <textarea class="nmf-textarea" style="min-height:130px;font-family:var(--nmf-font-mono);font-size:11px" data-custom-tpl-field="instructions" data-fmt="${esc(curFmt.id)}" ${sess.frozen ? 'disabled' : ''}>${esc(curFmt.instructions || '')}</textarea>
            </div>` : `
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Промпт структуры анкеты для ИИ (изменения сохраняются автоматически)', 'AI Template Structure Prompt (saved automatically)'))}</label>
                <textarea class="nmf-textarea" style="min-height:130px;font-family:var(--nmf-font-mono);font-size:11px" data-builtin-tpl-instr="${esc(curFmt.id)}" ${sess.frozen ? 'disabled' : ''}>${esc(curFmt.instructions || '')}</textarea>
            </div>`}
        </div>` : ''}

        ${newTplOpen ? `
        <div class="nmf-tpl-inspector">
            <div style="font-size:12px;font-weight:700;color:var(--nmf-accent)">${esc(tx('Новая пользовательская анкета', 'Create New Custom Template'))}</div>
            <div class="nmf-grid-2-compact">
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Название кнопки', 'Short Chip Name'))}</label>
                    <input type="text" class="nmf-input" data-new-tpl="shortBtn" value="${esc(state.newTplDraft?.shortBtn || '')}" placeholder="${esc(tx('Например: Моё досье', 'e.g. My Dossier'))}"/>
                </div>
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Краткое описание', 'Brief Note'))}</label>
                    <input type="text" class="nmf-input" data-new-tpl="desc" value="${esc(state.newTplDraft?.desc || '')}" placeholder="${esc(tx('Для каких карточек этот шаблон...', 'What kind of cards is this for...'))}"/>
                </div>
            </div>
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Рекомендуемое количество слов (по желанию — подсказка для вас)', 'Recommended Word Count (optional — human hint only)'))}</label>
                <input type="text" class="nmf-input" data-new-tpl="recommendedWords" value="${esc(state.newTplDraft?.recommendedWords || '')}" placeholder="${esc(tx('Например: ~600–900 (оценится автоматически, если оставить пустым)', 'e.g. ~600–900 (estimated automatically if left blank)'))}"/>
            </div>
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Промпт структуры анкеты (используйте ## Заголовок, {{char}} и {{user}})', 'Template Instructions (use ## Heading, {{char}} & {{user}})'))}</label>
                <textarea class="nmf-textarea" style="min-height:120px;font-family:var(--nmf-font-mono);font-size:11px" data-new-tpl="instructions" placeholder="${esc(tx('## ЛИЧНОСТЬ\n- Имя, возраст, роль...\n## ВНЕШНОСТЬ\n...\n## ХАРАКТЕР И РЕЧЬ\n...', '## CORE IDENTITY\n...\n## APPEARANCE\n...\n## PERSONALITY & VOICE\n...'))}">${esc(state.newTplDraft?.instructions || '')}</textarea>
            </div>
            <div class="nmf-btn-row" style="justify-content:flex-end">
                <button type="button" class="nmf-btn-secondary" data-act="toggle-tpl-creator">${esc(tx('Отмена', 'Cancel'))}</button>
                <button type="button" class="nmf-btn-primary" data-act="save-new-custom-tpl">${NMF_ICONS.check} ${esc(tx('Сохранить и выбрать', 'Save & Select'))}</button>
            </div>
        </div>` : ''}

        ${extractorOpen ? `
        <div class="nmf-tpl-inspector">
            <div style="font-size:12px;font-weight:700;color:var(--nmf-accent)">${esc(tx('Сделать универсальный шаблон на основе готового чара', 'Extract Reusable Template from Character Card'))}</div>
            <div style="font-size:11.5px;color:var(--nmf-text-muted);line-height:1.4">
                ${esc(tx('ИИ прочитает анкету выбранного персонажа, уберёт чужие имена и сюжет, приведет заголовки к чистому виду «## Заголовок» и сохранит готовый шаблон для будущих генераций.', 'AI analyzes the selected character card, removes specific names/lore, converts headers to clean "## Heading" style, and saves a reusable template.'))}
            </div>
            <div class="nmf-field">
                <div class="nmf-label">
                    <span>${esc(tx('Выберите персонажа из Таверны', 'Pick Character from Tavern'))}</span>
                    <button type="button" class="nmf-chip" data-act="trigger-tpl-card-upload">${NMF_ICONS.upload} <span>${esc(tx('Или файл PNG/JSON', 'Or Upload PNG/JSON'))}</span></button>
                </div>
                ${rosterChars.length > 6 ? `
                <input type="text" class="nmf-input" data-tpl-roster-filter="1" value="${esc(state.tplExtractFilter || '')}" placeholder="${esc(tx('Поиск по имени карточки...', 'Filter characters by name...'))}"/>` : ''}
                <select class="nmf-select" data-tpl-extract-avatar="1">
                    <option value="">${esc(tx('— Выберите карточку из списка Таверны —', '— Choose a character from Tavern —'))}</option>
                    ${filteredRoster.slice(0, 250).map((c) => `<option value="${esc(c.avatar)}" ${state.tplExtractAvatar === c.avatar ? 'selected' : ''}>${esc(c.name)} (${esc(c.avatar)})</option>`).join('')}
                </select>
                ${state.tplExtractUploadedCard?.name ? `
                <div style="font-size:11.5px;color:var(--nmf-accent);font-weight:600">
                    ${esc(tx('Загружен файл карточки:', 'Uploaded card file:'))} ${esc(state.tplExtractUploadedCard.name)}
                </div>` : ''}
            </div>
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Пожелания к шаблону (по желанию)', 'Optional Tweaks for Extracted Template'))}</label>
                <input type="text" class="nmf-input" data-tpl-extract-hint="1" value="${esc(state.tplExtractHint || '')}" placeholder="${esc(tx('Например: оставь разделы, но сделай пункты внешности списком...', 'e.g. Keep sections, make appearance concise bullets...'))}"/>
            </div>
            <div class="nmf-btn-row" style="justify-content:flex-end">
                <button type="button" class="nmf-btn-secondary" data-act="toggle-tpl-extractor">${esc(tx('Закрыть', 'Close'))}</button>
                <button type="button" class="nmf-btn-primary" data-act="run-extract-tpl-from-char" ${state.busy ? 'disabled' : ''}>
                    ${NMF_ICONS.spark} ${esc(tx('Извлечь шаблон ИИ', 'Extract Template with AI'))}
                </button>
            </div>
        </div>` : ''}
    </div>`;
}

export function renderPhotoLabTabHtml({
    sess,
    cfg,
    state,
    esc,
    safeImgSrc,
    renderStudioRoomBar,
    rosterChars = [],
}) {
    const pl = sess.photoLab || {};
    const subTab = pl.subTab === 'music' ? 'music' : 'photo';
    const photoUrl = safeImgSrc(resolveEntityDisplayUrl(pl.photo));
    const drafts = Array.isArray(pl.drafts) ? pl.drafts : [];
    const savedVibes = Array.isArray(cfg.savedAudioVibes) ? cfg.savedAudioVibes : [];
    const latestDraft = pl.lastCreatedId ? (drafts.find((d) => d.id === pl.lastCreatedId) || null) : null;
    const conceptSheetUrl = safeImgSrc(resolveEntityDisplayUrl(sess.conceptLab?.anchorPhoto)) || safeImgSrc(resolveEntityDisplayUrl(sess.conceptLab?.singleSheet));
    const activePhotoMusic = pl.attachedMusic?.text
        ? pl.attachedMusic
        : (sess.pinnedMusicVibe?.text ? sess.pinnedMusicVibe : null);
    const hasPhotoDeskDirty = Boolean(
        photoUrl
        || pl.attachedMusic?.text
        || String(pl.roleVibeHint || '').trim()
        || String(pl.charName || '').trim()
        || String(pl.extraNotes || '').trim()
        || latestDraft,
    );
    const ml = sess.musicLab || { tracks: [], extraNotes: '', linkedCandidateRef: '__none__' };
    const hasMusicDeskDirty = Boolean(
        (Array.isArray(ml.tracks) && ml.tracks.length > 0)
        || String(ml.extraNotes || '').trim()
        || (ml.linkedCandidateRef && ml.linkedCandidateRef !== '__none__'),
    );

    const topTabsHtml = `
    <div class="nmf-seg-bar">
        <button type="button" class="nmf-seg-btn ${subTab === 'photo' ? 'nmf-active' : ''}" data-act="set-photo-lab-subtab" data-sub="photo">
            ${NMF_ICONS.camera} <span>${esc(tx('По арту и образу', 'From Art & Image'))}</span>
        </button>
        <button type="button" class="nmf-seg-btn ${subTab === 'music' ? 'nmf-active' : ''}" data-act="set-photo-lab-subtab" data-sub="music">
            ${NMF_ICONS.musicWave} <span>${esc(tx('Добавить музыку', 'Add Music'))}${(sess.pinnedMusicVibe?.text || pl.attachedMusic?.text) ? ' · ●' : ''}</span>
        </button>
    </div>`;

    if (subTab === 'music') {
        return `
        ${renderStudioRoomBar(
            'Образ по арту и музыке',
            'Image & Music Lab',
            `<div style="display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;align-items:center">
                ${hasMusicDeskDirty ? `<button type="button" class="nmf-chip" data-act="clear-music-desk" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.trash} <span>${esc(tx('Очистить стол', 'Clear Desk'))}</span></button>` : ''}
                <button type="button" class="nmf-chip" data-act="open-music-collection">${NMF_ICONS.musicWave} <span>${esc(tx(`Хранилище музыки (${savedVibes.length})`, `Music Vault (${savedVibes.length})`))}</span></button>
                <button type="button" class="nmf-chip" data-act="open-intake-sheet">${NMF_ICONS.sliders} <span>${esc(tx('Сюжетная анкета', 'Story Questionnaire'))}</span></button>
                ${renderLabHelpBtn(cfg, esc, 'music_vibe_guide')}
            </div>`,
        )}
        ${topTabsHtml}
        ${renderMusicLabBodyHtml({ sess, cfg, state, esc, rosterChars })}`;
    }

    return `
    ${renderStudioRoomBar(
        'Образ по арту и музыке',
        'Image & Music Lab',
        `<div style="display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;align-items:center">
            ${hasPhotoDeskDirty ? `<button type="button" class="nmf-chip" data-act="clear-photo-lab-desk" title="${esc(tx('Очистить стол под нового персонажа (Коллекция сохранится)', 'Clear desk for a new character (Collection stays safe)'))}" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.trash} <span>${esc(tx('Очистить стол', 'Clear Desk'))}</span></button>` : ''}
            ${drafts.length > 0 ? `<button type="button" class="nmf-chip" data-act="open-photo-collection">${NMF_ICONS.matches} <span>${esc(tx(`Образы (${drafts.length})`, `Images (${drafts.length})`))}</span></button>` : ''}
            <button type="button" class="nmf-chip" data-act="open-intake-sheet">${NMF_ICONS.sliders} <span>${esc(tx('Сюжетная анкета', 'Story Questionnaire'))}</span></button>
        </div>`,
    )}
    ${topTabsHtml}

    <div class="nmf-panel">
        <div class="nmf-lab-photo-box">
            ${photoUrl ? `
            <div class="nmf-lab-photo-frame nmf-tappable-photo" data-act="open-raw-lightbox" data-src="${esc(photoUrl)}" data-title="${esc(pl.charName || tx('Исходное фото', 'Source Photo'))}">
                <img src="${esc(photoUrl)}" alt="Uploaded Reference"/>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <span style="font-size:11.5px;color:var(--nmf-text-muted)">${esc(tx('Исходная иллюстрация', 'Source Artwork'))}</span>
                <div class="nmf-chip-wrap">
                    <button type="button" class="nmf-chip" data-act="trigger-photo-lab-upload" ${sess.frozen ? 'disabled' : ''}>${NMF_ICONS.upload} <span>${esc(tx('Сменить', 'Replace'))}</span></button>
                    <button type="button" class="nmf-chip" data-act="clear-photo-lab-image" ${sess.frozen ? 'disabled' : ''}>${NMF_ICONS.trash}</button>
                </div>
            </div>` : `
            <button type="button" class="nmf-btn-secondary" style="height:88px;border-style:dashed;flex-direction:column;gap:5px" data-act="trigger-photo-lab-upload" ${sess.frozen ? 'disabled' : ''}>
                ${NMF_ICONS.camera}
                <span>${esc(tx('Прикрепить портрет или арт без потери качества', 'Attach portrait or artwork (lossless)'))}</span>
            </button>
            ${conceptSheetUrl ? `
            <button type="button" class="nmf-chip" style="align-self:flex-start" data-act="photo-lab-use-concept" ${sess.frozen ? 'disabled' : ''}>
                ${NMF_ICONS.conceptBoard} <span>${esc(tx('Взять фото из Концепт-бюро', 'Use Photo from Concept Lab'))}</span>
            </button>` : ''}`}
        </div>

        <!-- EMOTIONAL MUSIC PAIRING FOR PHOTO -->
        <div class="nmf-sub-group" style="display:flex;flex-direction:column;gap:7px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                <span class="nmf-label" style="margin:0;display:inline-flex;align-items:center;gap:5px">
                    ${NMF_ICONS.musicWave}
                    <span>${esc(tx('Музыка и смысл песни к образу (необязательно)', 'Song Meaning & Soundtrack for This Image (Optional)'))}</span>
                    ${renderLabHelpBtn(cfg, esc, 'music_vibe_guide')}
                </span>
                <div style="display:inline-flex;gap:5px;flex-wrap:wrap">
                    <button type="button" class="nmf-chip" data-act="trigger-photo-music-upload" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.upload} <span>${esc(tx('+ Песня', '+ Song'))}</span>
                    </button>
                    ${savedVibes.length > 0 ? `
                    <button type="button" class="nmf-chip" data-act="open-music-collection">
                        <span>${esc(tx(`Хранилище (${savedVibes.length})`, `Vault (${savedVibes.length})`))}</span>
                    </button>` : ''}
                </div>
            </div>

            ${activePhotoMusic ? `
            <div class="nmf-music-pin-banner" style="padding:7px 9px">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                    <span style="font-size:11.5px;font-weight:700;color:var(--nmf-accent)">
                        ${esc(pl.attachedMusic?.text ? tx(`К арту прикреплена песня: «${activePhotoMusic.title || 'Трек'}»`, `Attached to art: "${activePhotoMusic.title || 'Track'}"`) : tx(`Закреплена на сессию: «${activePhotoMusic.title || 'Трек'}»`, `Session pinned: "${activePhotoMusic.title || 'Track'}"`))}
                    </span>
                    <button type="button" class="nmf-icon-btn nmf-sq" style="width:24px;height:24px" data-act="${pl.attachedMusic?.text ? 'clear-photo-attached-music' : 'unpin-session-music'}" title="${esc(tx('Открепить музыку', 'Detach music'))}">
                        ${NMF_ICONS.close}
                    </button>
                </div>
                ${renderLabAudioPlayer(esc, activePhotoMusic)}
                ${renderCollapsibleMusicDescHtml({ esc, state, item: activePhotoMusic, scope: pl.attachedMusic?.text ? 'photo' : 'pinned', idx: 0 })}
            </div>` : (savedVibes.length > 0 ? `
            <select class="nmf-select" data-photo-pick-saved-music="1" ${sess.frozen ? 'disabled' : ''}>
                <option value="">${esc(tx(`— Или выбрать готовую песню из Хранилища музыки (${savedVibes.length}) —`, `— Or pick a saved song from Music Vault (${savedVibes.length}) —`))}</option>
                ${savedVibes.map((sv, sIdx) => `<option value="${sIdx}">${esc(sv.title)}</option>`).join('')}
            </select>` : `
            <span style="font-size:11px;color:var(--nmf-text-muted)">${esc(tx('Можно загрузить композицию: ИИ соединит визуальный образ с арта и глубокий смысл песни.', 'Upload a song to blend the visual artwork with the song\'s emotional story and subtext.'))}</span>`)}
        </div>

        <div class="nmf-field">
            <div class="nmf-label">
                <span>${esc(tx('Кем сделать героя, характер и завязка (несколько штрихов)', 'Role, Personality & Opening Hook (Optional)'))}</span>
                <button type="button" class="nmf-label-fs-btn" data-act="open-fs-field" data-fs-kind="photoLab" data-fs-field="roleVibeHint" data-fs-title="${esc(tx('Роль, характер и завязка (Образ)', 'Role, Personality & Hook (Image Lab)'))}" data-fs-ph="${esc(tx('Опишите вайб и роль героя...', 'Describe character role & vibe...'))}" title="${esc(tx('Раскрыть на весь экран [ ]', 'Expand fullscreen [ ]'))}">${NMF_ICONS.expandField}</button>
            </div>
            <textarea class="nmf-textarea" style="min-height:64px" data-photo-lab="roleVibeHint" placeholder="${esc(tx('Опишите вайб и роль героя или оставьте пустым на усмотрение ИИ...', 'Add a few character hints or leave blank for AI...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(pl.roleVibeHint || '')}</textarea>
        </div>

        <details class="nmf-spoiler">
            <summary><span>${esc(tx('Шаблон анкеты, имя и связь с Сюжетной анкетой', 'Template, Name & Story Questionnaire'))}</span>${NMF_ICONS.chevronDown}</summary>
            <div class="nmf-spoiler-body">
                ${renderTemplateManagerWidgetHtml({ sess, cfg, state, esc, rosterChars })}
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Имя (необязательно)', 'Name (Optional)'))}</label>
                    <input type="text" class="nmf-input" data-photo-lab="charName" value="${esc(pl.charName || '')}" placeholder="${esc(tx('Пусто = ИИ подберёт имя под образ...', 'Blank = AI picks a name...'))}" ${sess.frozen ? 'disabled' : ''}/>
                </div>
                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(tx('Дополнительные детали', 'Extra Notes'))}</span>
                        <button type="button" class="nmf-label-fs-btn" data-act="open-fs-field" data-fs-kind="photoLab" data-fs-field="extraNotes" data-fs-title="${esc(tx('Дополнительные детали (Образ)', 'Extra Notes (Image Lab)'))}" data-fs-ph="${esc(tx('Сеттинг, рейтинг, стиль...', 'Setting, rating, style...'))}" title="${esc(tx('Раскрыть на весь экран [ ]', 'Expand fullscreen [ ]'))}">${NMF_ICONS.expandField}</button>
                    </div>
                    <textarea class="nmf-textarea" style="min-height:54px" data-photo-lab="extraNotes" placeholder="${esc(tx('Сеттинг, рейтинг, стиль или любые пожелания...', 'Setting, rating, style, or any extra notes...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(pl.extraNotes || '')}</textarea>
                </div>
                <div class="nmf-toggle-line" data-act="toggle-photo-use-intake">
                    <div class="nmf-toggle-copy">
                        <strong>${esc(tx('Брать данные из Главной Сюжетной анкеты сессии', 'Pull data from Main Session Story Questionnaire'))}</strong>
                        <small>${esc(pl.useIntake
                            ? tx('Активно: учитываются пол, возраст, тропы и стоп-лист из Сюжетной анкеты на стартовом экране (Анкета Гачи не задействована).', 'Active: includes gender, age, tropes & ban list from the Main Story Questionnaire (Gacha Questionnaire excluded).')
                            : tx('Выключено: карточка строится строго по арту, прикреплённой песне и заметкам выше без анкет.', 'Off: builds strictly from the artwork, attached song & notes above without questionnaires.'))}</small>
                    </div>
                    <div class="nmf-switch ${pl.useIntake ? 'nmf-on' : ''}"></div>
                </div>
            </div>
        </details>

        <button type="button" class="nmf-btn-primary" style="width:100%" data-act="run-photo-to-card" ${state.busy || sess.frozen || !photoUrl ? 'disabled' : ''}>
            ${NMF_ICONS.spark} ${esc(activePhotoMusic ? tx('Создать карточку по арту и музыке', 'Create Card from Art & Music') : tx('Создать карточку по арту', 'Create Card from Art'))}
        </button>
    </div>

    ${latestDraft ? `
    <div class="nmf-concept-card">
        <div class="nmf-concept-plate-head">
            <div class="nmf-concept-plate-title">
                <span class="nmf-concept-plate-num">${esc(tx('ГОТОВО', 'READY'))}</span>
                <strong>${esc(latestDraft.name)}</strong>
            </div>
            <button type="button" class="nmf-icon-btn nmf-sq" data-act="dismiss-photo-desk-draft" title="${esc(tx('Убрать со стола (останется в Коллекции)', 'Dismiss from desk (stays in Collection)'))}" ${sess.frozen ? 'disabled' : ''}>${NMF_ICONS.close}</button>
        </div>
        <div class="nmf-caption-table">
            <div class="nmf-caption-row" style="grid-template-columns:1fr">
                <div class="nmf-caption-cell-text">${esc((latestDraft.pitch || latestDraft.cardDraft?.description || '').slice(0, 280))}${(latestDraft.pitch || '').length > 280 ? '...' : ''}</div>
            </div>
        </div>
        <div style="padding:10px 12px;border-top:1px solid var(--nmf-border);display:flex;flex-wrap:wrap;gap:6px">
            <button type="button" class="nmf-btn-secondary" style="flex:1;min-width:115px" data-act="send-cand-to-blitz" data-source="photo" data-ref="photo:${esc(latestDraft.id)}">
                ${NMF_ICONS.blitz} ${esc(tx('В Блиц', 'To Blitz'))}
            </button>
            <button type="button" class="nmf-btn-secondary" style="flex:1;min-width:115px" data-act="send-cand-to-concept" data-ref="photo:${esc(latestDraft.id)}">
                ${NMF_ICONS.conceptBoard} ${esc(tx('В Концепт', 'To Concept'))}
            </button>
            <button type="button" class="nmf-btn-primary" style="flex:1;min-width:160px" data-act="open-photo-draft-v2" data-id="${esc(latestDraft.id)}">
                ${NMF_ICONS.editor} ${esc(tx('В Редактор V2', 'Open V2 Card'))}
            </button>
        </div>
    </div>` : ''}`;
}

export function renderConceptLabTabHtml({
    sess,
    cfg,
    state,
    esc,
    safeImgSrc,
    renderStudioRoomBar,
    renderCheckableQuestionCard,
}) {
    const cl = sess.conceptLab || {};
    const candidatesList = listConceptSelectableCandidates(sess);
    const seedHit = resolveConceptSeedCandidate(sess);
    const seedEntity = seedHit?.entity || null;
    const curSelRef = cl.linkedCandidateRef === '__none__' ? '__none__' : (seedHit?.ref || '__none__');

    const imgExt = detectImageExtensions();
    const buckets = listImageExtensionBuckets();
    const activeBucket = buckets.find((b) => cfg.imageSource === 'auto' ? b.enabled : b.key === cfg.imageSource) || buckets[0] || null;
    const profiles = Array.isArray(activeBucket?.cfg?.connectionProfiles) ? activeBucket.cfg.connectionProfiles : [];
    const aspectInfo = getSupportedAspectRatiosForImageConfig(cfg.imageSource, cfg.imageProfileId);
    const supportedAspectOpts = aspectInfo.options || [];
    const effectiveConceptAspect = aspectInfo.supportedIds.includes(cl.aspectRatio)
        ? cl.aspectRatio
        : (aspectInfo.supportedIds.includes('3:2') ? '3:2' : (aspectInfo.supportedIds[0] || '1:1'));
    const effectiveAnchorAspect = aspectInfo.supportedIds.includes(cl.anchorAspect)
        ? cl.anchorAspect
        : (aspectInfo.supportedIds.includes('2:3') ? '2:3' : (aspectInfo.supportedIds[0] || '1:1'));

    const anchorUrl = safeImgSrc(resolveEntityDisplayUrl(cl.anchorPhoto));
    const seedAvatarUrl = seedEntity ? safeImgSrc(resolveEntityDisplayUrl(seedEntity)) : '';
    const singleSheetUrl = safeImgSrc(resolveEntityDisplayUrl(cl.singleSheet));
    const answeredCount = Array.isArray(cl.questions)
        ? cl.questions.filter((q) => Boolean(formatQuestionUserDecision(q))).length
        : 0;
    const hasCaptions = hasActiveConceptCaptions(sess);
    const conceptVaultCount = Array.isArray(cl.vault) ? cl.vault.length : 0;

    const hasSingleOutput = Boolean(singleSheetUrl || cl.singleSheet?.masterCaption || cl.singleSheet?.visualPrompt);
    const hasSeriesOutput = Array.isArray(cl.seriesFrames) && cl.seriesFrames.length > 0;
    const hasAnyConceptOutput = hasSingleOutput || hasSeriesOutput;
    const editSingleOpen = state.editingConceptKey === 'single';
    const appendOpen = Boolean(state.conceptAppendOpen);
    const appendMode = state.conceptAppendMode === 'single' || state.conceptAppendMode === 'series'
        ? state.conceptAppendMode
        : (!hasSingleOutput ? 'single' : 'series');
    const appendCnt = Math.min(6, Math.max(1, Number(state.conceptAppendCount) || 1));
    const hasConceptDeskDirty = Boolean(
        curSelRef !== '__none__'
        || anchorUrl
        || String(cl.anchorPrompt || '').trim()
        || String(cl.themeBrief || '').trim()
        || (Array.isArray(cl.questions) && cl.questions.length > 0)
        || hasAnyConceptOutput
        || appendOpen
        || String(state.conceptAppendBrief || '').trim(),
    );

    return `
    ${renderStudioRoomBar(
        'Концепт-арт Бюро',
        'Concept Art Lab',
        `<div style="display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end">
            ${hasConceptDeskDirty ? `<button type="button" class="nmf-chip" data-act="clear-concept-desk" title="${esc(tx('Очистить стол под нового персонажа (Коллекция сохранится)', 'Clear desk for a new character (Collection stays safe)'))}" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.trash} <span>${esc(tx('Очистить стол', 'Clear Desk'))}</span></button>` : ''}
            ${conceptVaultCount > 0 ? `<button type="button" class="nmf-chip" data-act="open-concept-collection">${NMF_ICONS.matches} <span>${esc(tx(`Коллекция (${conceptVaultCount})`, `Collection (${conceptVaultCount})`))}</span></button>` : ''}
            <button type="button" class="nmf-chip" data-act="open-intake-sheet">${NMF_ICONS.sliders} <span>${esc(tx('Сюжетная анкета', 'Story Questionnaire'))}</span></button>
        </div>`,
    )}

    ${renderLabPinnedMusicBar({ sess, state, esc, seedEntity })}

    <!-- COMPACT SUBJECT & ANCHOR CARD -->
    <div class="nmf-panel" style="gap:10px">
        <div class="nmf-field">
            <div class="nmf-label">
                <span>${esc(tx('Основа концепта', 'Subject Source'))}</span>
                ${seedEntity ? `<button type="button" class="nmf-chip" data-act="open-concept-seed-card">${NMF_ICONS.eyeOpen} <span>${esc(tx('Открыть карточку', 'View Card'))}</span></button>` : ''}
            </div>
            <select class="nmf-select" data-concept-cand="1" ${sess.frozen ? 'disabled' : ''}>
                <option value="__none__" ${curSelRef === '__none__' ? 'selected' : ''}>${esc(tx('— С нуля (новый персонаж или мир) —', '— From scratch (new character or world) —'))}</option>
                ${candidatesList.map((item) => `
                    <option value="${esc(item.ref)}" ${curSelRef === item.ref ? 'selected' : ''}>
                        [${esc(item.badge)}] ${esc(item.entity.name)}${item.entity.archetype || item.entity.epithet ? ` — ${esc((item.entity.archetype || item.entity.epithet).slice(0, 32))}` : ''}
                    </option>
                `).join('')}
            </select>
        </div>

        ${seedEntity ? `
        <div class="nmf-toggle-line" data-act="toggle-concept-send-bio">
            <span style="font-size:12px;font-weight:500">${esc(tx('Отправлять описание персонажа в ИИ', 'Send character description to AI'))}</span>
            <div class="nmf-switch ${cl.sendSeedBio !== false ? 'nmf-on' : ''}"></div>
        </div>` : `
        <div class="nmf-seg-bar">
            <button type="button" class="nmf-seg-btn ${cl.subjectKind !== 'world' ? 'nmf-active' : ''}" data-act="set-concept-subject" data-kind="character">${esc(tx('Персонаж', 'Character'))}</button>
            <button type="button" class="nmf-seg-btn ${cl.subjectKind === 'world' ? 'nmf-active' : ''}" data-act="set-concept-subject" data-kind="world">${esc(tx('Мир / Сеттинг', 'World / Setting'))}</button>
        </div>`}

        ${anchorUrl ? `
        <div class="nmf-lab-photo-frame nmf-tappable-photo" data-act="open-raw-lightbox" data-src="${esc(anchorUrl)}" data-title="${esc(seedEntity?.name || tx('Опорное фото', 'Anchor Photo'))}">
            <img src="${esc(anchorUrl)}" alt="Anchor Photo"/>
        </div>` : ''}

        <!-- HIDDEN CANVAS, ANCHOR & MODEL SETTINGS -->
        <details class="nmf-spoiler" ${(!anchorUrl && cl.anchorMode === 'generate') ? 'open' : ''}>
            <summary>
                <span>${esc(tx(`Холст и опорное фото · ${effectiveConceptAspect} · ${cl.onArtLanguage || 'English'}`, `Canvas & Anchor · ${effectiveConceptAspect} · ${cl.onArtLanguage || 'English'}`))}</span>
                ${NMF_ICONS.chevronDown}
            </summary>
            <div class="nmf-spoiler-body">
                <div class="nmf-seg-bar">
                    <button type="button" class="nmf-seg-btn ${cl.anchorMode !== 'generate' ? 'nmf-active' : ''}" data-act="set-concept-anchor-mode" data-amode="upload">${esc(tx('Своё фото', 'Own Photo'))}</button>
                    <button type="button" class="nmf-seg-btn ${cl.anchorMode === 'generate' ? 'nmf-active' : ''}" data-act="set-concept-anchor-mode" data-amode="generate">${esc(tx('Создать главное фото', 'Render Main Photo'))}</button>
                </div>

                ${cl.anchorMode === 'generate' ? `
                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(tx('Описание опорного фото', 'Anchor Photo Description'))}</span>
                        <button type="button" class="nmf-label-fs-btn" data-act="open-fs-field" data-fs-kind="conceptLab" data-fs-field="anchorPrompt" data-fs-title="${esc(tx('Описание опорного фото', 'Anchor Photo Description'))}" data-fs-ph="${esc(tx('Описание главного портрета или вида мира...', 'Main portrait or world view description...'))}" title="${esc(tx('Раскрыть на весь экран [ ]', 'Expand fullscreen [ ]'))}">${NMF_ICONS.expandField}</button>
                    </div>
                    <textarea class="nmf-textarea" style="min-height:56px" data-concept="anchorPrompt" placeholder="${esc(tx('Описание главного портрета или вида мира...', 'Main portrait or world view description...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(cl.anchorPrompt || (seedEntity?.imagePrompt || seedEntity?.appearance || ''))}</textarea>
                </div>
                <div class="nmf-grid-2-compact" style="align-items:end">
                    <select class="nmf-select" data-concept="anchorAspect" ${sess.frozen ? 'disabled' : ''}>
                        ${supportedAspectOpts.map((o) => `<option value="${esc(o.id)}" ${effectiveAnchorAspect === o.id ? 'selected' : ''}>${esc(isEn() ? o.labelEn : o.label)}</option>`).join('')}
                    </select>
                    <button type="button" class="nmf-btn-secondary" data-act="gen-concept-anchor-photo" ${state.busy || sess.frozen || !imgExt.hasAny ? 'disabled' : ''}>
                        ${NMF_ICONS.image} ${esc(anchorUrl ? tx('Переснять', 'Redraw') : tx('Создать фото', 'Render'))}
                    </button>
                </div>` : `
                <div class="nmf-chip-wrap">
                    <button type="button" class="nmf-chip" data-act="trigger-concept-anchor-upload" ${sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.upload} <span>${esc(anchorUrl ? tx('Сменить опорное фото', 'Replace Anchor') : tx('Прикрепить фото', 'Attach Photo'))}</span>
                    </button>
                    ${(seedAvatarUrl && !anchorUrl) ? `<button type="button" class="nmf-chip" data-act="concept-adopt-seed-avatar">${NMF_ICONS.image} <span>${esc(tx('Взять арт карточки', 'Use Card Art'))}</span></button>` : ''}
                    ${anchorUrl ? `<button type="button" class="nmf-chip" data-act="clear-concept-anchor">${NMF_ICONS.trash} <span>${esc(tx('Убрать', 'Clear'))}</span></button>` : ''}
                </div>`}

                ${profiles.length > 0 ? `
                <div class="nmf-field">
                    <label class="nmf-label">${esc(tx('Профиль генератора (SillyImages)', 'Generator Profile'))}</label>
                    <select class="nmf-select" data-cfg-live="imageProfileId">
                        <option value="" ${!cfg.imageProfileId ? 'selected' : ''}>${esc(tx('Активный профиль SillyImages', 'Active SillyImages Profile'))}</option>
                        ${profiles.map((p) => `<option value="${esc(p.id)}" ${cfg.imageProfileId === p.id ? 'selected' : ''}>${esc(p.name || p.id)} (${esc(p.apiType || '')})</option>`).join('')}
                    </select>
                </div>
                ${(() => {
                    const labModelInfo = getAvailableModelsForImageProfile(cfg.imageSource, cfg.imageProfileId);
                    if (!labModelInfo.supported) return '';
                    return `
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Модель генерации', 'Generation Model'))}</label>
                        ${state.siModelManualOpen ? `
                        <div style="display:flex;align-items:center;gap:6px;width:100%">
                            <input type="text" class="nmf-input" data-nmf-si-model-in="1" value="${esc(state.siModelManualDraft || labModelInfo.currentModel || '')}" placeholder="${esc(tx('Введите ID модели...', 'Enter model ID...'))}" style="flex:1;min-width:0" />
                            <button type="button" class="nmf-chip nmf-active" data-act="save-si-manual-model" style="min-height:36px;padding:0 11px;flex-shrink:0">${NMF_ICONS.check}</button>
                            <button type="button" class="nmf-chip" data-act="cancel-si-manual-model" style="min-height:36px;padding:0 10px;flex-shrink:0">${NMF_ICONS.close}</button>
                        </div>
                        ` : `
                        <div style="display:flex;align-items:center;gap:6px;width:100%">
                            <select class="nmf-select" data-nmf-si-model="1" style="flex:1;min-width:0">
                                ${labModelInfo.models.length === 0 ? `<option value="">${esc(tx('Модель не выбрана', 'No model selected'))}</option>` : ''}
                                ${labModelInfo.models.map((m) => `<option value="${esc(m.id)}" ${labModelInfo.currentModel === m.id ? 'selected' : ''}>${esc(m.label || m.id)}</option>`).join('')}
                            </select>
                            <button type="button" class="nmf-chip" data-act="fetch-si-models" style="min-height:36px;padding:0 10px;flex-shrink:0" ${state.siModelsFetching ? 'disabled' : ''}>${NMF_ICONS.rework}</button>
                            <button type="button" class="nmf-chip" data-act="open-si-manual-model" style="min-height:36px;padding:0 10px;flex-shrink:0">${NMF_ICONS.editSmall}</button>
                        </div>
                        `}
                    </div>`;
                })()}` : ''}

                <div class="nmf-grid-2-compact">
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Формат концепта', 'Aspect Ratio'))}</label>
                        <select class="nmf-select" data-concept="aspectRatio" ${sess.frozen ? 'disabled' : ''}>
                            ${supportedAspectOpts.map((o) => `<option value="${esc(o.id)}" ${effectiveConceptAspect === o.id ? 'selected' : ''}>${esc(isEn() ? o.labelEn : o.label)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Язык надписей на арте', 'On-Art Label Language'))}</label>
                        <input type="text" class="nmf-input" data-concept="onArtLanguage" value="${esc(cl.onArtLanguage ?? 'English')}" placeholder="${esc(tx('English, Русский, Без текста', 'English, Русский, None'))}" ${sess.frozen ? 'disabled' : ''}/>
                    </div>
                </div>
                ${(aspectInfo.noteRu || aspectInfo.noteEn) ? `<div style="font-size:11px;color:var(--nmf-text-muted)">${esc(aspectInfo.model || aspectInfo.apiType)}: ${esc(isEn() ? aspectInfo.noteEn : aspectInfo.noteRu)}</div>` : ''}
            </div>
        </details>

        <!-- CREATION CONTROLS (COLLAPSES AUTOMATICALLY ONCE ALBUM IS GENERATED!) -->
        <details class="nmf-spoiler" ${!hasAnyConceptOutput ? 'open' : ''}>
            <summary>
                <span>${esc(hasAnyConceptOutput
                    ? tx('Пересоздать концепт с нуля', 'Recreate Concept from Scratch')
                    : (cl.conceptMode === 'series'
                        ? tx(`Замысел серии (${Number(cl.seriesCount) || 4} кадр.)`, `Series Direction (${Number(cl.seriesCount) || 4} frames)`)
                        : tx('Замысел концепт-листа', 'Concept Sheet Direction')))}</span>
                ${NMF_ICONS.chevronDown}
            </summary>
            <div class="nmf-spoiler-body">
                <div class="nmf-seg-bar">
                    <button type="button" class="nmf-seg-btn ${cl.conceptMode !== 'series' ? 'nmf-active' : ''}" data-act="set-concept-mode" data-cmode="single">${esc(tx('Единый лист', 'Single Sheet'))}</button>
                    <button type="button" class="nmf-seg-btn ${cl.conceptMode === 'series' ? 'nmf-active' : ''}" data-act="set-concept-mode" data-cmode="series">${esc(tx('Серия кадров', 'Photo Series'))}</button>
                </div>

                ${cl.conceptMode === 'series' ? `
                <div class="nmf-chip-wrap">
                    ${CONCEPT_SERIES_COUNT_OPTIONS.map((cnt) => `
                        <button type="button" class="nmf-chip ${(Number(cl.seriesCount) || 4) === cnt ? 'nmf-on' : ''}" data-act="set-concept-series-count" data-cnt="${cnt}" ${sess.frozen ? 'disabled' : ''}>${cnt} ${esc(tx('фото', 'photos'))}</button>
                    `).join('')}
                </div>` : ''}

                <div class="nmf-field">
                    <div class="nmf-label">
                        <span>${esc(tx('Замысел Концепт-арта', 'Concept Art Direction'))}</span>
                        <button type="button" class="nmf-label-fs-btn" data-act="open-fs-field" data-fs-kind="conceptLab" data-fs-field="themeBrief" data-fs-title="${esc(tx('Замысел Концепт-арта', 'Concept Art Direction'))}" data-fs-ph="${esc(tx('Что включить в концепт-арт...', 'What to include in the concept art...'))}" title="${esc(tx('Раскрыть на весь экран [ ]', 'Expand fullscreen [ ]'))}">${NMF_ICONS.expandField}</button>
                    </div>
                    <textarea class="nmf-textarea" style="min-height:66px" data-concept="themeBrief" placeholder="${esc(cl.conceptMode === 'series'
                        ? tx('Кратко опишите, что показать на кадрах (вещи, быт, локации, ракурсы)...', 'Briefly describe what to show across the frames...')
                        : tx('Что включить в концепт-лист (разворот, палитра, эмоции, личные вещи)...', 'What to include on the concept sheet...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(cl.themeBrief || '')}</textarea>
                </div>

                ${cl.conceptMode === 'series' ? `
                <details class="nmf-spoiler" ${cl.questions?.length ? 'open' : ''}>
                    <summary><span>${esc(tx(`Помощь ИИ: наводящие вопросы к серии${cl.questions?.length ? ` (${answeredCount}/${cl.questions.length})` : ''}`, `AI Guided Series Questions${cl.questions?.length ? ` (${answeredCount}/${cl.questions.length})` : ''}`))}</span>${NMF_ICONS.chevronDown}</summary>
                    <div class="nmf-spoiler-body">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
                            <div class="nmf-chip-wrap">
                                ${CONCEPT_QUESTION_COUNT_OPTIONS.map((qn) => `<button type="button" class="nmf-chip ${(Number(cl.questionCount) || 4) === qn ? 'nmf-on' : ''}" data-act="set-concept-q-count" data-cnt="${qn}">${qn}</button>`).join('')}
                            </div>
                            <div class="nmf-chip-wrap">
                                <button type="button" class="nmf-chip nmf-on" data-act="gen-concept-questions" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.blitz} <span>${esc(tx('Спросить ИИ', 'Ask AI'))}</span></button>
                                ${cl.questions?.length ? `<button type="button" class="nmf-chip" data-act="clear-concept-questions">${NMF_ICONS.trash}</button>` : ''}
                            </div>
                        </div>
                        ${(cl.questions || []).map((q, idx) => renderCheckableQuestionCard(q, idx, {
                            skipAct: 'concept-q-skip',
                            regenAct: 'concept-q-regen-one',
                            optAct: 'concept-q-pick-opt',
                            ansAttr: 'data-concept-q-ans',
                            disabled: state.busy || sess.frozen,
                        })).join('')}
                    </div>
                </details>

                <div class="nmf-btn-row" style="flex-wrap:wrap">
                    <button type="button" class="nmf-btn-primary" style="flex:1;min-width:170px" data-act="run-concept-series-all" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.conceptBoard} ${esc(tx(`Создать серию (${Number(cl.seriesCount) || 4} фото)`, `Create Series (${Number(cl.seriesCount) || 4})`))}
                    </button>
                    <button type="button" class="nmf-btn-secondary" data-act="run-concept-series-plan" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${esc(tx('Только план', 'Plan Only'))}
                    </button>
                </div>` : `
                <div class="nmf-btn-row" style="flex-wrap:wrap">
                    <button type="button" class="nmf-btn-primary" style="flex:1;min-width:170px" data-act="run-concept-single-full" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.conceptBoard} ${esc(tx('Создать Концепт-лист', 'Create Concept Sheet'))}
                    </button>
                    <button type="button" class="nmf-btn-secondary" data-act="run-concept-single-plan" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${esc(tx('Только план', 'Plan Only'))}
                    </button>
                </div>`}
            </div>
        </details>
    </div>

    <!-- CLEAN EDITORIAL ALBUM PLATES + PENCIL CAPTION TABLE -->
    ${hasSingleOutput ? `
    <div class="nmf-concept-card">
        <div class="nmf-concept-plate-head">
            <div class="nmf-concept-plate-title">
                <span class="nmf-concept-plate-num">${esc(hasSeriesOutput ? tx('ЛИСТ', 'SHEET') : '01')}</span>
                <span>${esc(cl.singleSheet?.title || seedEntity?.name || tx('Личное дело и концепт образа', 'Concept Sheet'))}</span>
            </div>
            <div style="display:inline-flex;gap:4px">
                <button type="button" class="nmf-icon-btn nmf-sq ${editSingleOpen ? 'nmf-active' : ''}" data-act="toggle-concept-edit" data-ekey="single" title="${esc(tx('Редактировать подпись и параметры', 'Edit caption & settings'))}">${NMF_ICONS.editSmall}</button>
                ${singleSheetUrl ? `<button type="button" class="nmf-icon-btn nmf-sq" data-act="download-concept-single" title="PNG">${NMF_ICONS.download}</button>` : ''}
            </div>
        </div>

        ${singleSheetUrl ? `
        <div class="nmf-concept-sheet-view nmf-tappable-photo" data-act="open-raw-lightbox" data-src="${esc(singleSheetUrl)}" data-title="${esc(cl.singleSheet?.title || tx('Концепт-лист', 'Concept Sheet'))}">
            <img src="${esc(singleSheetUrl)}" alt="Concept Sheet"/>
        </div>` : ''}

        <div class="nmf-caption-table" style="padding:4px 8px">
            <details class="nmf-spoiler">
                <summary><span>${esc(tx('Заметка о персонаже', 'Character Story Note'))}</span>${NMF_ICONS.chevronDown}</summary>
                <div class="nmf-spoiler-body">
                    <div class="nmf-caption-cell-text">${esc(cl.singleSheet?.masterCaption || tx('Подпись ещё не задана.', 'No caption yet.'))}</div>
                </div>
            </details>
        </div>

        ${editSingleOpen ? `
        <div class="nmf-caption-edit-drawer">
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Заголовок концепт-листа', 'Concept Sheet Title'))}</label>
                <input type="text" class="nmf-input" data-concept-single="title" value="${esc(cl.singleSheet?.title || '')}" ${sess.frozen ? 'disabled' : ''}/>
            </div>
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('Заметка-рассказ о персонаже (для вдохновения ИИ)', 'Character Story Note (for AI synthesis)'))}</label>
                <textarea class="nmf-textarea" style="min-height:110px;font-size:12px" data-concept-single="masterCaption" ${sess.frozen ? 'disabled' : ''}>${esc(cl.singleSheet?.masterCaption || '')}</textarea>
            </div>
            <details class="nmf-spoiler">
                <summary><span>${esc(tx('Промпт иллюстрации (EN)', 'Visual Prompt (EN)'))}</span>${NMF_ICONS.chevronDown}</summary>
                <div class="nmf-spoiler-body">
                    <textarea class="nmf-textarea" style="min-height:76px;font-family:var(--nmf-font-mono);font-size:11px" data-concept-single="visualPrompt" ${sess.frozen ? 'disabled' : ''}>${esc(cl.singleSheet?.visualPrompt || '')}</textarea>
                </div>
            </details>
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <div style="display:inline-flex;gap:6px;flex-wrap:wrap">
                    <button type="button" class="nmf-btn-secondary" data-act="render-concept-single-art-only" ${state.busy || sess.frozen || !imgExt.hasAny ? 'disabled' : ''}>
                        ${NMF_ICONS.image} ${esc(singleSheetUrl ? tx('Перерисовать лист', 'Redraw Sheet') : tx('Нарисовать лист', 'Render Sheet'))}
                    </button>
                    <button type="button" class="nmf-icon-btn nmf-sq" style="border-color:#e05a6d;color:#e05a6d" data-act="delete-concept-single" title="${esc(tx('Удалить концепт-лист', 'Delete Concept Sheet'))}" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.trash}
                    </button>
                </div>
                <button type="button" class="nmf-btn-primary" data-act="toggle-concept-edit" data-ekey="single">${esc(tx('Готово', 'Done'))}</button>
            </div>
        </div>` : ''}
    </div>` : ''}

    ${hasSeriesOutput ? `
    <div style="display:flex;flex-direction:column;gap:12px">
        ${cl.seriesFrames.map((fr, idx) => {
            const frUrl = safeImgSrc(resolveEntityDisplayUrl(fr));
            const frAspect = aspectInfo.supportedIds.includes(fr.aspectRatio) ? fr.aspectRatio : effectiveConceptAspect;
            const eKey = `frame_${idx}`;
            const isEdit = state.editingConceptKey === eKey;
            const plateNum = String(idx + 1).padStart(2, '0');
            return `
            <div class="nmf-concept-card">
                <div class="nmf-concept-plate-head">
                    <div class="nmf-concept-plate-title">
                        <span class="nmf-concept-plate-num">${plateNum}</span>
                        <span style="overflow:hidden;text-overflow:ellipsis">${esc(fr.title || `Кадр #${idx + 1}`)}</span>
                    </div>
                    <div style="display:inline-flex;gap:4px;flex-shrink:0">
                        ${!frUrl ? `<button type="button" class="nmf-chip nmf-on" data-act="render-concept-frame-one" data-idx="${idx}" ${state.busy || sess.frozen || !imgExt.hasAny ? 'disabled' : ''}>${NMF_ICONS.image} <span>${esc(tx('Арт', 'Render'))}</span></button>` : ''}
                        <button type="button" class="nmf-icon-btn nmf-sq ${isEdit ? 'nmf-active' : ''}" data-act="toggle-concept-edit" data-ekey="${eKey}" title="${esc(tx('Исправить или перерисовать', 'Edit or redraw'))}">${NMF_ICONS.editSmall}</button>
                        ${frUrl ? `<button type="button" class="nmf-icon-btn nmf-sq" data-act="download-concept-frame" data-idx="${idx}" title="PNG">${NMF_ICONS.download}</button>` : ''}
                    </div>
                </div>

                ${frUrl ? `
                <div class="nmf-concept-sheet-view nmf-tappable-photo" data-act="open-raw-lightbox" data-src="${esc(frUrl)}" data-title="${esc(fr.title || `Кадр #${idx + 1}`)}">
                    <img src="${esc(frUrl)}" alt="${esc(fr.title || '')}"/>
                </div>` : ''}

                <div class="nmf-caption-table">
                    <div class="nmf-caption-row" style="grid-template-columns:1fr">
                        <div class="nmf-caption-cell-text">${esc(fr.caption || tx('Без подписи.', 'No caption.'))}</div>
                    </div>
                </div>

                ${isEdit ? `
                <div class="nmf-caption-edit-drawer">
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Заголовок кадра', 'Frame Title'))}</label>
                        <input type="text" class="nmf-input" data-concept-frame-title="${idx}" value="${esc(fr.title || '')}" ${sess.frozen ? 'disabled' : ''}/>
                    </div>
                    <div class="nmf-field">
                        <label class="nmf-label">${esc(tx('Подпись кадра (участвует при сборке чара)', 'Frame Caption (used in card synthesis)'))}</label>
                        <textarea class="nmf-textarea" style="min-height:84px;font-size:12px" data-concept-frame-cap="${idx}" ${sess.frozen ? 'disabled' : ''}>${esc(fr.caption || '')}</textarea>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
                        <div class="nmf-chip-wrap">
                            <select class="nmf-select" style="width:auto;height:30px;font-size:11px;padding:0 8px" data-concept-frame-aspect="${idx}" ${sess.frozen ? 'disabled' : ''}>
                                ${supportedAspectOpts.map((o) => `<option value="${esc(o.id)}" ${frAspect === o.id ? 'selected' : ''}>${esc(o.id)}</option>`).join('')}
                            </select>
                            <button type="button" class="nmf-chip ${fr.needsAnchorRef !== false ? 'nmf-on' : ''}" data-act="toggle-concept-frame-ref" data-idx="${idx}">
                                ${NMF_ICONS.refFrame} <span>${esc(fr.needsAnchorRef !== false ? tx('С опорой', 'Ref ON') : tx('Без опоры', 'Ref OFF'))}</span>
                            </button>
                            <button type="button" class="nmf-chip" data-act="render-concept-frame-one" data-idx="${idx}" ${state.busy || sess.frozen || !imgExt.hasAny ? 'disabled' : ''}>
                                ${NMF_ICONS.image} <span>${esc(frUrl ? tx('Перерисовать', 'Redraw') : tx('Нарисовать', 'Render'))}</span>
                            </button>
                            <button type="button" class="nmf-icon-btn nmf-sq" style="border-color:#e05a6d;color:#e05a6d" data-act="delete-concept-frame" data-idx="${idx}" title="${esc(tx('Удалить этот кадр', 'Delete frame'))}" ${state.busy || sess.frozen ? 'disabled' : ''}>
                                ${NMF_ICONS.trash}
                            </button>
                        </div>
                        <button type="button" class="nmf-chip nmf-on" data-act="toggle-concept-edit" data-ekey="${eKey}">${esc(tx('Готово', 'Done'))}</button>
                    </div>
                    <details class="nmf-spoiler">
                        <summary><span>${esc(tx('Промпт кадра (EN)', 'Visual Prompt (EN)'))}</span>${NMF_ICONS.chevronDown}</summary>
                        <div class="nmf-spoiler-body">
                            <textarea class="nmf-textarea" style="min-height:64px;font-family:var(--nmf-font-mono);font-size:11px" data-concept-frame-prompt="${idx}" ${sess.frozen ? 'disabled' : ''}>${esc(fr.visualPrompt || '')}</textarea>
                        </div>
                    </details>
                </div>` : ''}
            </div>`;
        }).join('')}
    </div>` : ''}

    <!-- SIMPLE "+" AI EXPANSION CARD (JUST LIKE THE START!) -->
    ${hasAnyConceptOutput ? (
        !appendOpen ? `
        <button type="button" class="nmf-btn-secondary" style="width:100%;min-height:44px;border-style:dashed;justify-content:center;gap:8px;color:var(--nmf-accent);border-color:var(--nmf-accent)" data-act="toggle-concept-append" ${state.busy || sess.frozen ? 'disabled' : ''}>
            ${NMF_ICONS.plus}
            <span>${esc(tx('Дополнить концепт-арты', 'Add More Concept Art'))}</span>
        </button>` : `
        <div class="nmf-panel" style="gap:10px;border-color:var(--nmf-accent)">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <div style="display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:13px;color:var(--nmf-accent)">
                    ${NMF_ICONS.plus}
                    <span>${esc(tx('Дополнить концепт-арты с ИИ', 'Add More Concept Art with AI'))}</span>
                </div>
                <button type="button" class="nmf-icon-btn nmf-sq" data-act="toggle-concept-append" title="${esc(tx('Свернуть', 'Collapse'))}">${NMF_ICONS.close}</button>
            </div>

            <div class="nmf-seg-bar">
                <button type="button" class="nmf-seg-btn ${appendMode !== 'series' ? 'nmf-active' : ''}" data-act="set-concept-append-mode" data-amode="single">${esc(tx('Большой лист', 'Single Sheet'))}</button>
                <button type="button" class="nmf-seg-btn ${appendMode === 'series' ? 'nmf-active' : ''}" data-act="set-concept-append-mode" data-amode="series">${esc(tx('Ещё арты', 'More Frames'))}</button>
            </div>

            ${appendMode === 'series' ? `
            <div class="nmf-chip-wrap">
                ${CONCEPT_SERIES_COUNT_OPTIONS.map((cnt) => `
                    <button type="button" class="nmf-chip ${appendCnt === cnt ? 'nmf-on' : ''}" data-act="set-concept-append-count" data-cnt="${cnt}" ${sess.frozen ? 'disabled' : ''}>+${cnt} ${esc(tx('фото', 'photos'))}</button>
                `).join('')}
            </div>` : ''}

            <textarea class="nmf-textarea" style="min-height:60px" data-concept-append-brief="1" placeholder="${esc(appendMode === 'series'
                ? tx('Что показать на новых кадрах (необязательно — если пусто, ИИ сам придумает новые ракурсы без повторов)...', 'Optional wish for the new frames (if empty, AI invents fresh facets without repeating)...')
                : tx('Пожелание к большому Концепт-листу (необязательно)...', 'Optional wish for the master Concept Sheet...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(state.conceptAppendBrief || '')}</textarea>

            ${appendMode === 'series' ? `
            <div class="nmf-btn-row" style="flex-wrap:wrap">
                <button type="button" class="nmf-btn-primary" style="flex:1;min-width:170px" data-act="run-concept-append-series" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.plus} ${esc(tx(`Добавить с ИИ (+${appendCnt} фото)`, `Add with AI (+${appendCnt})`))}
                </button>
                <button type="button" class="nmf-btn-secondary" data-act="run-concept-append-series-plan" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${esc(tx('Только план', 'Plan Only'))}
                </button>
            </div>` : `
            <div class="nmf-btn-row" style="flex-wrap:wrap">
                <button type="button" class="nmf-btn-primary" style="flex:1;min-width:170px" data-act="run-concept-append-single" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${NMF_ICONS.conceptBoard} ${esc(hasSingleOutput ? tx('Обновить Концепт-лист', 'Regenerate Concept Sheet') : tx('Добавить Концепт-лист', 'Add Concept Sheet'))}
                </button>
                <button type="button" class="nmf-btn-secondary" data-act="run-concept-append-single-plan" ${state.busy || sess.frozen ? 'disabled' : ''}>
                    ${esc(tx('Только план', 'Plan Only'))}
                </button>
            </div>`}
        </div>`
    ) : ''}

    <!-- CALM BOTTOM ACTION BAR -->
    ${hasCaptions ? `
    <div class="nmf-btn-row" style="padding-top:2px;flex-wrap:wrap">
        <button type="button" class="nmf-btn-secondary" style="flex:1;min-width:130px" data-act="send-concept-to-blitz" ${state.busy || sess.frozen ? 'disabled' : ''}>
            ${NMF_ICONS.blitz} ${esc(tx('В Блиц', 'To Blitz'))}
        </button>
        <button type="button" class="nmf-btn-primary" style="flex:1.4;min-width:170px" data-act="build-card-from-concept" ${state.busy || sess.frozen ? 'disabled' : ''}>
            ${NMF_ICONS.spark} ${esc(tx('Создать Карточку V2', 'Build V2 Card'))}
        </button>
    </div>` : ''}`;
}

export function renderConceptCollectionViewHtml({
    sess,
    state,
    esc,
    safeImgSrc,
    resolveDisplayOrCoverSpec,
    resolvePuzzleTileSpec,
}) {
    const items = Array.isArray(sess.conceptLab?.vault) ? sess.conceptLab.vault : [];
    if (items.length === 0) {
        return `
        <div class="nmf-panel" style="align-items:center;text-align:center;padding:28px 16px;border-style:dashed">
            <span style="color:var(--nmf-accent)">${NMF_ICONS.conceptBoard}</span>
            <div style="font-family:var(--nmf-font-title);font-size:16px;font-weight:700">${esc(tx('Концепт-артов пока нет', 'No Concept Arts Yet'))}</div>
            <div style="font-size:12px;color:var(--nmf-text-muted);max-width:340px;line-height:1.45">
                ${esc(tx('Создайте концепт-лист или серию в «Концепт-арт Бюро» либо нажмите «Концепт» на любой карточке из Тиндера, Гачи или По фото.', 'Create a concept sheet or series in Concept Art Lab, or tap "Concept" on any card from Swipes, Gacha, or Photo.'))}
            </div>
            <button type="button" class="nmf-btn-primary" style="margin-top:6px" data-act="launch-mode-from-home" data-mode="concept">
                ${NMF_ICONS.conceptBoard} ${esc(tx('Открыть Концепт-арт Бюро', 'Open Concept Art Lab'))}
            </button>
        </div>`;
    }

    const selectableMap = new Map(listConceptSelectableCandidates(sess).map((x) => [x.ref, x.entity]));

    return `
    <div class="nmf-mosaic-grid">
        ${items.map((cv, idx) => {
            const linkedHero = (cv.sourceRef && cv.sourceRef !== '__none__') ? (selectableMap.get(cv.sourceRef) || null) : null;
            const heroFaceUrl = linkedHero ? safeImgSrc(resolveEntityDisplayUrl(linkedHero)) : '';
            const anchorUrl = safeImgSrc(resolveEntityDisplayUrl(cv.anchorPhoto));
            const singleUrl = safeImgSrc(resolveEntityDisplayUrl(cv.singleSheet));
            const firstSeriesUrl = Array.isArray(cv.seriesFrames)
                ? cv.seriesFrames.map((f) => safeImgSrc(resolveEntityDisplayUrl(f))).find(Boolean) || ''
                : '';
            const thumbUrl = heroFaceUrl || anchorUrl || singleUrl || firstSeriesUrl || safeImgSrc(resolveEntityDisplayUrl(cv));
            const specEntity = linkedHero || cv;
            const fSpec = resolveDisplayOrCoverSpec(specEntity, thumbUrl, false, '');
            const pSpec = resolvePuzzleTileSpec(specEntity, Boolean(thumbUrl));
            const tileCls = fSpec.isReal ? pSpec.cls : 'nmf-tile-square';
            const hasSingleInVault = Boolean(singleUrl || String(cv.singleSheet?.masterCaption || '').trim());
            const seriesLen = Array.isArray(cv.seriesFrames) ? cv.seriesFrames.length : 0;
            const seriesJoined = Array.isArray(cv.seriesFrames)
                ? cv.seriesFrames.map((f) => f.caption).filter(Boolean).join(' · ')
                : '';
            const captionPreview = (linkedHero?.pitch || cv.pitch || '').trim()
                || (cv.singleSheet?.masterCaption || '').trim()
                || seriesJoined
                || (cv.themeBrief || '');
            const archLine = linkedHero?.archetype || cv.archetype || '';
            const modeTag = (hasSingleInVault && seriesLen > 0)
                ? tx(`Лист + ${seriesLen} кадр.`, `Sheet + ${seriesLen}`)
                : (seriesLen > 0
                    ? tx(`Серия (${seriesLen})`, `Series (${seriesLen})`)
                    : tx('Концепт-лист', 'Concept Sheet'));
            return `
            <div class="nmf-match-tile ${tileCls}" style="${fSpec.isReal ? pSpec.style : ''}">
                <div class="nmf-match-click-zone" data-act="open-cand-dossier" data-pool="concept_collection" data-idx="${idx}" title="${esc(tx('Открыть анкету персонажа и концепт-арт', 'Open character dossier & concept art'))}">
                    <div class="nmf-match-thumb nmf-tappable-photo">
                        ${fSpec.src ? `<img src="${esc(fSpec.src)}" alt="Concept"/>` : ''}
                        <div style="position:absolute;top:6px;left:6px;right:6px;display:flex;justify-content:space-between;gap:4px;z-index:2">
                            <span style="font-family:var(--nmf-font-mono);font-size:9px;padding:2px 6px;border-radius:4px;background:rgba(10,12,16,0.82);border:1px solid var(--nmf-accent);color:var(--nmf-accent)">${esc(modeTag)}</span>
                            ${cv.sourceBadge ? `<span style="font-family:var(--nmf-font-mono);font-size:9px;padding:2px 6px;border-radius:4px;background:rgba(10,12,16,0.82);border:1px solid var(--nmf-border);color:var(--nmf-text)">${esc(cv.sourceBadge)}</span>` : ''}
                        </div>
                        <div class="nmf-match-thumb-ov">
                            <div style="font-family:var(--nmf-font-title);font-size:13.5px;font-weight:700;line-height:1.2">${esc(linkedHero?.name || cv.name)}</div>
                            ${archLine ? `<div class="nmf-tile-arch">${esc(archLine)}</div>` : ''}
                        </div>
                    </div>
                    <div class="nmf-tile-pitch">
                        ${esc(captionPreview)}
                    </div>
                </div>
                <div class="nmf-tile-actions">
                    <button type="button" class="nmf-btn-primary" style="flex:1;font-size:10.5px;padding:0 6px" data-act="expand-concept-vault" data-idx="${idx}" ${state.busy || sess.frozen ? 'disabled' : ''}>${esc(tx('Собрать', 'Build'))}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="open-concept-vault-item" data-idx="${idx}" title="${esc(tx('Редактировать концепт', 'Edit Concept'))}">${NMF_ICONS.editSmall}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="del-concept-vault-item" data-idx="${idx}" title="${esc(tx('Удалить', 'Delete'))}">${NMF_ICONS.trash}</button>
                </div>
            </div>`;
        }).join('')}
    </div>`;
}

export function renderPhotoCollectionViewHtml({
    sess,
    state,
    esc,
    safeImgSrc,
    resolveDisplayOrCoverSpec,
    resolvePuzzleTileSpec,
}) {
    const items = Array.isArray(sess.photoLab?.drafts) ? sess.photoLab.drafts : [];
    if (items.length === 0) {
        return `
        <div class="nmf-panel" style="align-items:center;text-align:center;padding:28px 16px;border-style:dashed">
            <span style="color:var(--nmf-accent)">${NMF_ICONS.camera}</span>
            <div style="font-family:var(--nmf-font-title);font-size:16px;font-weight:700">${esc(tx('Сохранённых образов пока нет', 'No Saved Image Profiles Yet'))}</div>
            <div style="font-size:12px;color:var(--nmf-text-muted);max-width:340px;line-height:1.45">
                ${esc(tx('Загрузите иллюстрацию (и при желании добавьте песню) в разделе «Образ по арту и музыке», чтобы создать первую карточку.', 'Upload artwork (and optionally pair a song) in Image & Music Lab to build your first profile.'))}
            </div>
            <button type="button" class="nmf-btn-primary" style="margin-top:6px" data-act="launch-mode-from-home" data-mode="photo">
                ${NMF_ICONS.camera} ${esc(tx('Открыть «Образ по арту и музыке»', 'Open Image & Music Lab'))}
            </button>
        </div>`;
    }

    return `
    <div class="nmf-mosaic-grid">
        ${items.map((pd, idx) => {
            const thumbUrl = safeImgSrc(resolveEntityDisplayUrl(pd));
            const fSpec = resolveDisplayOrCoverSpec(pd, thumbUrl, false, '');
            const pSpec = resolvePuzzleTileSpec(pd, Boolean(thumbUrl));
            const tileCls = fSpec.isReal ? pSpec.cls : 'nmf-tile-tall';
            return `
            <div class="nmf-match-tile ${tileCls}" style="${fSpec.isReal ? pSpec.style : ''}">
                <div class="nmf-match-click-zone" data-act="open-cand-dossier" data-pool="photo_collection" data-idx="${idx}" title="${esc(tx('Открыть анкету персонажа', 'Open character dossier'))}">
                    <div class="nmf-match-thumb nmf-tappable-photo">
                        ${fSpec.src ? `<img src="${esc(fSpec.src)}" alt="Photo Hero"/>` : ''}
                        <div class="nmf-match-thumb-ov">
                            <div style="font-family:var(--nmf-font-title);font-size:13.5px;font-weight:700;line-height:1.2">${esc(pd.name)}</div>
                            ${pd.archetype ? `<div class="nmf-tile-arch">${esc(pd.archetype)}</div>` : ''}
                        </div>
                    </div>
                    <div class="nmf-tile-pitch">
                        ${esc(pd.pitch || pd.cardDraft?.description || '')}
                    </div>
                </div>
                <div class="nmf-tile-actions">
                    <button type="button" class="nmf-btn-primary" style="flex:1;font-size:10.5px;padding:0 6px" data-act="open-photo-draft-v2" data-id="${esc(pd.id)}" ${state.busy || sess.frozen ? 'disabled' : ''}>${esc(tx('Редактор', 'Editor'))}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="send-cand-to-blitz" data-source="photo" data-ref="photo:${esc(pd.id)}" title="${esc(tx('В Блиц', 'To Blitz'))}">${NMF_ICONS.blitz}</button>
                    <button type="button" class="nmf-icon-btn nmf-sq" data-act="del-photo-draft-item" data-idx="${idx}" title="${esc(tx('Удалить', 'Delete'))}">${NMF_ICONS.trash}</button>
                </div>
            </div>`;
        }).join('')}
    </div>`;
}

// ═══════════════════════════════════════════════════════════════════════════
// MUSICAL VIBE LAB — ONE-TIME AUDIO TRACK VIBE EXTRACTION, PHONOTHEQUE & HERO ATTACHMENT
// ═══════════════════════════════════════════════════════════════════════════

function renderMusicLabBodyHtml({
    sess,
    cfg,
    state,
    esc,
    rosterChars = [],
}) {
    const ml = sess.musicLab || { mode: 'create', useIntake: true, linkedCandidateRef: '__none__', extraNotes: '', tracks: [] };
    const mode = ml.mode === 'attach' ? 'attach' : 'create';
    const tracks = Array.isArray(ml.tracks) ? ml.tracks : [];
    const savedVibes = Array.isArray(cfg.savedAudioVibes) ? cfg.savedAudioVibes : [];
    const hasTracks = tracks.length > 0;
    const pinnedVibe = sess.pinnedMusicVibe?.text ? sess.pinnedMusicVibe : null;

    const targets = listMusicSelectableTargets(sess, cfg.savedVault || [], rosterChars);
    const selectedTarget = resolveMusicSelectableTarget(sess, ml.linkedCandidateRef, cfg.savedVault || [], rosterChars);
    const targetAttachedVibe = selectedTarget?.entity?.musicVibe || null;

    const tracksListHtml = tracks.length === 0
        ? `<div style="padding:14px 10px;border:1px dashed var(--nmf-border);border-radius:var(--nmf-radius);text-align:center;font-size:12px;color:var(--nmf-text-muted);line-height:1.45">
            ${esc(tx('Загрузите песню или выберите её из Хранилища музыки — ИИ прослушает файл один раз, раскроет настоящий смысл песни (о чём поётся и какая в ней метафора) и сохранит композицию с плеером.', 'Upload a song or pick one from the Music Vault — AI listens once, unpacks what the song is truly singing about, and saves it with an audio player.'))}
        </div>`
        : `<div style="display:flex;flex-direction:column;gap:8px">
            ${tracks.map((tr, idx) => {
                const isEditing = state.editingVibeId === tr.id;
                const isPinnedNow = Boolean(pinnedVibe && (pinnedVibe.id === tr.id || (pinnedVibe.title === tr.title && pinnedVibe.text === tr.vibeText)));
                const playerHtml = renderLabAudioPlayer(esc, tr);
                return `
                <div class="nmf-vibe-card" style="${isPinnedNow ? 'border-color:var(--nmf-accent)' : ''}">
                    <div class="nmf-vibe-head">
                        <span class="nmf-vibe-title">#${idx + 1} · ${esc(tr.title || tx('Трек', 'Track'))}</span>
                        <div style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;flex-wrap:wrap">
                            <button type="button" class="nmf-chip ${isPinnedNow ? 'nmf-on' : ''}" style="height:24px;padding:0 8px;font-size:10.5px" data-act="pin-desk-music-track" data-idx="${idx}" title="${esc(tx('Закрепить описание смысла песни для Блица, Концепт-арта и V2', 'Pin song meaning across Blitz, Concept Art & V2'))}">
                                ${NMF_ICONS.pin} <span>${esc(isPinnedNow ? tx('Закреплено', 'Pinned') : tx('Закрепить', 'Pin'))}</span>
                            </button>
                            <button type="button" class="nmf-chip" style="height:24px;padding:0 7px;font-size:10.5px" data-act="send-desk-music-to-photo" data-idx="${idx}" title="${esc(tx('Прикрепить эту песню к вкладке «По арту и образу»', 'Attach this song to the Art & Image tab'))}">
                                ${NMF_ICONS.camera} <span>${esc(tx('К арту', 'To Art'))}</span>
                            </button>
                            <button type="button" class="nmf-icon-btn nmf-sq" style="width:24px;height:24px" data-act="toggle-edit-music-track" data-id="${esc(tr.id)}" title="${esc(tx('Подправить описание вручную', 'Edit description'))}">
                                ${NMF_ICONS.editSmall}
                            </button>
                            <button type="button" class="nmf-icon-btn nmf-sq" style="width:24px;height:24px" data-act="remove-music-desk-track" data-idx="${idx}" title="${esc(tx('Убрать со стола (останется в Хранилище музыки)', 'Remove from desk (stays in Music Vault)'))}">
                                ${NMF_ICONS.close}
                            </button>
                        </div>
                    </div>
                    ${playerHtml}
                    ${isEditing ? `
                    <div style="display:flex;flex-direction:column;gap:5px">
                        <input type="text" class="nmf-input" data-music-track-title="${idx}" value="${esc(tr.title || '')}" placeholder="${esc(tx('Название песни...', 'Song title...'))}" ${sess.frozen ? 'disabled' : ''}/>
                        <textarea class="nmf-textarea" style="min-height:88px;font-size:12px" data-music-track-text="${idx}" ${sess.frozen ? 'disabled' : ''}>${esc(tr.vibeText || '')}</textarea>
                    </div>` : renderCollapsibleMusicDescHtml({ esc, state, item: tr, scope: 'desk', idx })}
                </div>`;
            }).join('')}
        </div>`;

    return `
    ${renderLabPinnedMusicBar({ sess, state, esc })}

    <div class="nmf-panel" style="display:flex;flex-direction:column;gap:10px">
        <div class="nmf-seg-bar">
            <button type="button" class="nmf-seg-btn ${mode === 'create' ? 'nmf-active' : ''}" data-act="set-music-lab-mode" data-mmode="create">
                ${esc(tx('Создать героя из песни', 'Create Hero from Song'))}
            </button>
            <button type="button" class="nmf-seg-btn ${mode === 'attach' ? 'nmf-active' : ''}" data-act="set-music-lab-mode" data-mmode="attach">
                ${esc(tx('Прикрепить к герою', 'Attach to Hero'))}
            </button>
        </div>

        <div class="nmf-sub-group">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                <span class="nmf-label" style="margin:0;display:inline-flex;align-items:center;gap:5px">
                    <span>${esc(tx(`1. Композиции на столе (${tracks.length})`, `1. Songs on Desk (${tracks.length})`))}</span>
                    ${renderLabHelpBtn(cfg, esc, 'music_vibe_guide')}
                </span>
                <div style="display:inline-flex;gap:5px;flex-wrap:wrap">
                    <button type="button" class="nmf-btn-secondary" style="height:31px;padding:0 10px;font-size:11.5px" data-act="trigger-music-lab-upload" ${state.busy || sess.frozen ? 'disabled' : ''}>
                        ${NMF_ICONS.upload} ${esc(hasTracks ? tx('+ Ещё песня', '+ Add Song') : tx('+ Загрузить песню', '+ Upload Song'))}
                    </button>
                    <button type="button" class="nmf-chip" style="height:31px" data-act="open-music-collection">
                        ${NMF_ICONS.vault} <span>${esc(tx(`В Хранилище (${savedVibes.length})`, `Music Vault (${savedVibes.length})`))}</span>
                    </button>
                </div>
            </div>
            ${tracksListHtml}
            ${savedVibes.length > 0 ? `
            <select class="nmf-select" data-music-pick-saved-to-desk="1" ${sess.frozen ? 'disabled' : ''}>
                <option value="">${esc(tx(`— Быстро добавить песню из Хранилища музыки (${savedVibes.length}) —`, `— Quickly add a song from Music Vault (${savedVibes.length}) —`))}</option>
                ${savedVibes.map((sv, sIdx) => `<option value="${sIdx}">${esc(sv.title)}</option>`).join('')}
            </select>` : ''}
        </div>

        ${mode === 'attach' ? `
        <div class="nmf-sub-group">
            <div class="nmf-field">
                <label class="nmf-label">${esc(tx('2. Кому передать смысл и вайб песни', '2. Choose Target Character / Card'))}</label>
                <select class="nmf-select" data-music-lab="linkedCandidateRef" ${sess.frozen ? 'disabled' : ''}>
                    <option value="__none__">${esc(tx('— Выберите героя из Свайпов, Гачи, Концепта, Образа, Хранилища или Таверны —', '— Pick a hero from Swipes, Gacha, Concept, Image, Vault, or Tavern —'))}</option>
                    ${targets.map((t) => `<option value="${esc(t.ref)}" ${ml.linkedCandidateRef === t.ref ? 'selected' : ''}>[${esc(isEn() ? t.badgeEn : t.badge)}] ${esc(t.name)}${t.entity?.musicVibe?.text ? ` · ${esc(tx('Песня', 'Song'))}` : ''}</option>`).join('')}
                </select>
            </div>

            ${selectedTarget && targetAttachedVibe?.text ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--nmf-border-active);border-radius:var(--nmf-radius);background:var(--nmf-bg)">
                <div style="min-width:0;flex:1">
                    <div style="font-size:11.5px;font-weight:700;color:var(--nmf-accent)">${esc(tx('Уже прикреплена песня:', 'Attached song:'))} ${esc(targetAttachedVibe.title || tx('Трек', 'Track'))}</div>
                    <div style="font-size:11px;color:var(--nmf-text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(targetAttachedVibe.text)}</div>
                </div>
                <button type="button" class="nmf-chip nmf-ban" data-act="detach-music-from-target" ${sess.frozen ? 'disabled' : ''}>${esc(tx('Открепить', 'Detach'))}</button>
            </div>` : ''}

            <div class="nmf-field">
                <div class="nmf-label">
                    <span>${esc(tx('Штрих от себя при вплетении (необязательно)', 'Optional Direction Note'))}</span>
                    <button type="button" class="nmf-label-fs-btn" data-act="open-fs-field" data-fs-kind="musicLab" data-fs-field="extraNotes" data-fs-title="${esc(tx('Пожелание к музыкальному вайбу', 'Musical Vibe Note'))}" data-fs-ph="${esc(tx('Как именно отразить эту песню в образе или первой сцене...', 'How this song should color the character or opening scene...'))}">${NMF_ICONS.expandField}</button>
                </div>
                <textarea class="nmf-textarea" style="min-height:54px" data-music-lab="extraNotes" placeholder="${esc(tx('По желанию уточните, как смысл песни должен повлиять на характер или первую сцену...', 'Optionally note how the song meaning should shape their demeanor or opening scene...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(ml.extraNotes || '')}</textarea>
            </div>

            <div style="display:flex;flex-direction:column;gap:7px">
                ${selectedTarget?.source !== 'tavern' ? `
                <button type="button" class="nmf-btn-secondary" style="width:100%" data-act="attach-music-vibe-quiet" ${state.busy || sess.frozen || !hasTracks || !selectedTarget ? 'disabled' : ''}>
                    ${NMF_ICONS.musicWave} ${esc(tx('Прикрепить песню к герою (0 токенов · для Блица, Концепта и V2)', 'Attach Song to Hero (0 tokens · for Blitz, Concept & V2)'))}
                </button>` : ''}
                <button type="button" class="nmf-btn-primary" style="width:100%" data-act="build-v2-with-music" ${state.busy || sess.frozen || !hasTracks || !selectedTarget ? 'disabled' : ''}>
                    ${NMF_ICONS.spark} ${esc(tx('Собрать / обновить V2-карточку героя под эту песню', 'Build / Update Hero V2 Card with This Song'))}
                </button>
            </div>
        </div>` : `
        <div class="nmf-sub-group">
            <div class="nmf-seg-bar">
                <button type="button" class="nmf-seg-btn ${ml.useIntake !== false ? 'nmf-active' : ''}" data-act="set-music-use-intake" data-val="1">
                    ${esc(tx('Из Главной Сюжетной анкеты', 'With Main Story Questionnaire'))}
                </button>
                <button type="button" class="nmf-seg-btn ${ml.useIntake === false ? 'nmf-active' : ''}" data-act="set-music-use-intake" data-val="0">
                    ${esc(tx('Без анкеты (чисто по песне)', 'No Questionnaire (Song Only)'))}
                </button>
            </div>
            <div style="font-size:11px;color:var(--nmf-text-muted)">
                ${esc(ml.useIntake !== false
                    ? tx('Данные берутся из Главной Сюжетной анкеты сессии на стартовом экране (Анкета Гачи изолирована).', 'Pulls gender, role & tropes from the Main Session Story Questionnaire (Gacha Questionnaire isolated).')
                    : tx('Карточка создаётся на 100% из смысла песни и вашей заметки ниже без участия анкет.', 'Builds 100% from the song meaning and your note below without any questionnaire.'))}
            </div>

            <div class="nmf-field">
                <div class="nmf-label">
                    <span>${esc(tx('Штрих от себя: сеттинг, роль или деталь (необязательно)', 'Optional Hint: Setting, Role or Detail'))}</span>
                    <button type="button" class="nmf-label-fs-btn" data-act="open-fs-field" data-fs-kind="musicLab" data-fs-field="extraNotes" data-fs-title="${esc(tx('Заметка к созданию из песни', 'Song Creation Note'))}" data-fs-ph="${esc(tx('Любая деталь по желанию или оставьте пустым для полной свободы ИИ...', 'Any optional detail, or leave blank for pure musical inspiration...'))}">${NMF_ICONS.expandField}</button>
                </div>
                <textarea class="nmf-textarea" style="min-height:58px" data-music-lab="extraNotes" placeholder="${esc(tx('Оставьте пустым, чтобы ИИ сам создал героя из смысла песни, или добавьте пару штрихов...', 'Leave blank for AI to create a hero from the song meaning, or add a hint...'))}" ${sess.frozen ? 'disabled' : ''}>${esc(ml.extraNotes || '')}</textarea>
            </div>

            <details class="nmf-spoiler">
                <summary><span>${esc(tx('Шаблон структуры карточки V2', 'V2 Card Structure Template'))}</span>${NMF_ICONS.chevronDown}</summary>
                <div class="nmf-spoiler-body">
                    ${renderTemplateManagerWidgetHtml({ sess, cfg, state, esc, rosterChars })}
                </div>
            </details>

            <button type="button" class="nmf-btn-primary" style="width:100%" data-act="create-card-from-music" ${state.busy || sess.frozen || !hasTracks ? 'disabled' : ''}>
                ${NMF_ICONS.spark} ${esc(tx('Создать карточку героя из смысла песни', 'Forge Character Card from Song Meaning'))}
            </button>
        </div>`}
    </div>`;
}

export function renderMusicLabTabHtml({
    sess,
    cfg,
    state,
    esc,
    renderStudioRoomBar,
    rosterChars = [],
}) {
    const ml = sess.musicLab || { tracks: [], extraNotes: '', linkedCandidateRef: '__none__' };
    const savedVibes = Array.isArray(cfg.savedAudioVibes) ? cfg.savedAudioVibes : [];
    const hasDeskData = Boolean(
        (Array.isArray(ml.tracks) && ml.tracks.length > 0)
        || String(ml.extraNotes || '').trim()
        || (ml.linkedCandidateRef && ml.linkedCandidateRef !== '__none__'),
    );
    const rightHtml = `<div style="display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;align-items:center">
        ${hasDeskData ? `<button type="button" class="nmf-chip" data-act="clear-music-desk" ${state.busy || sess.frozen ? 'disabled' : ''}>${NMF_ICONS.trash} <span>${esc(tx('Очистить стол', 'Clear Desk'))}</span></button>` : ''}
        <button type="button" class="nmf-chip" data-act="open-music-collection">${NMF_ICONS.vault} <span>${esc(tx(`Хранилище музыки (${savedVibes.length})`, `Music Vault (${savedVibes.length})`))}</span></button>
        ${renderLabHelpBtn(cfg, esc, 'music_vibe_guide')}
    </div>`;
    return `
    ${renderStudioRoomBar('Музыка и смысл песни', 'Music & Song Meaning', rightHtml)}
    ${renderMusicLabBodyHtml({ sess, cfg, state, esc, rosterChars })}`;
}

export function renderMusicVaultCollectionHtml({
    sess,
    cfg,
    state,
    esc,
    rosterChars = [],
}) {
    const savedVibes = Array.isArray(cfg.savedAudioVibes) ? cfg.savedAudioVibes : [];
    const pinnedVibe = sess?.pinnedMusicVibe?.text ? sess.pinnedMusicVibe : null;
    const targets = listMusicSelectableTargets(sess, cfg.savedVault || [], rosterChars).filter((t) => t.source !== 'tavern');
    const attachMap = state.musicAttachTargetMap || {};

    return `
    <div style="display:flex;flex-direction:column;gap:10px">
        <div class="nmf-panel" style="display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:10px 12px">
            <div style="display:inline-flex;align-items:center;gap:7px">
                <span style="color:var(--nmf-accent);display:inline-flex">${NMF_ICONS.musicWave}</span>
                <span style="font-family:var(--nmf-font-title);font-size:14px;font-weight:700">${esc(tx(`Хранилище музыки (${savedVibes.length})`, `Music Vault (${savedVibes.length})`))}</span>
                ${renderLabHelpBtn(cfg, esc, 'music_vibe_guide')}
            </div>
            <button type="button" class="nmf-btn-primary" style="min-height:32px;padding:0 12px;font-size:11.5px" data-act="trigger-music-vault-upload" ${state.busy ? 'disabled' : ''}>
                ${NMF_ICONS.upload} ${esc(tx('+ Загрузить песню', '+ Upload Song'))}
            </button>
        </div>

        ${renderLabPinnedMusicBar({ sess, state, esc })}

        ${savedVibes.length === 0 ? `
        <div class="nmf-panel" style="align-items:center;text-align:center;padding:28px 16px;border-style:dashed">
            <span style="color:var(--nmf-accent)">${NMF_ICONS.musicWave}</span>
            <div style="font-family:var(--nmf-font-title);font-size:16px;font-weight:700">${esc(tx('В Хранилище музыки пока пусто', 'Music Vault Is Empty'))}</div>
            <div style="font-size:12px;color:var(--nmf-text-muted);max-width:360px;line-height:1.45">
                ${esc(tx('Загрузите любую композицию — ИИ расскажет, о чём поётся в песне и какой у неё истинный смысл, а трек сохранится здесь со встроенным аудиоплеером.', 'Upload any track — AI explains what the song is truly singing about, and your track stays here with a built-in player.'))}
            </div>
            <button type="button" class="nmf-btn-primary" style="margin-top:6px" data-act="trigger-music-vault-upload" ${state.busy ? 'disabled' : ''}>
                ${NMF_ICONS.upload} ${esc(tx('Загрузить первую композицию', 'Upload First Song'))}
            </button>
        </div>` : `
        <div style="display:flex;flex-direction:column;gap:9px">
            ${savedVibes.map((sv, sIdx) => {
                const isEditing = state.editingVibeId === sv.id;
                const isPinned = Boolean(pinnedVibe && (pinnedVibe.id === sv.id || (pinnedVibe.title === sv.title && pinnedVibe.text === sv.vibeText)));
                const playerHtml = renderLabAudioPlayer(esc, sv);
                const pickedRef = attachMap[sv.id] || '';
                return `
                <div class="nmf-vibe-card" style="${isPinned ? 'border-color:var(--nmf-accent)' : ''}">
                    <div class="nmf-vibe-head">
                        <div style="display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1">
                            <span class="nmf-vibe-title">${esc(sv.title || tx('Трек', 'Track'))}</span>
                            ${isPinned ? `<span style="font-family:var(--nmf-font-mono);font-size:9px;padding:2px 5px;border-radius:4px;border:1px solid var(--nmf-accent);color:var(--nmf-accent);flex-shrink:0">${esc(tx('ЗАКРЕПЛЕНА', 'PINNED'))}</span>` : ''}
                        </div>
                        <div style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;flex-wrap:wrap">
                            <button type="button" class="nmf-chip ${isPinned ? 'nmf-on' : ''}" style="height:25px;padding:0 8px;font-size:10.5px" data-act="pin-vault-music" data-idx="${sIdx}" title="${esc(tx('Закрепить на сессию (кочует в Блиц, Концепт-арт и V2)', 'Pin to session (flows into Blitz, Concept Art & V2)'))}">
                                ${NMF_ICONS.pin} <span>${esc(isPinned ? tx('Открепить', 'Unpin') : tx('Закрепить', 'Pin'))}</span>
                            </button>
                            <button type="button" class="nmf-chip" style="height:25px;padding:0 7px;font-size:10.5px" data-act="use-vault-music-in-photo" data-idx="${sIdx}" title="${esc(tx('Открыть в «Образ по арту и музыке»', 'Use in Image & Music Lab'))}">
                                ${NMF_ICONS.camera} <span>${esc(tx('К образу', 'To Image'))}</span>
                            </button>
                            <button type="button" class="nmf-icon-btn nmf-sq" style="width:25px;height:25px" data-act="toggle-edit-vault-music" data-id="${esc(sv.id)}" title="${esc(tx('Редактировать название и смысл', 'Edit title & meaning'))}">
                                ${NMF_ICONS.editSmall}
                            </button>
                            <button type="button" class="nmf-icon-btn nmf-sq" style="width:25px;height:25px" data-act="del-saved-vibe-lib" data-idx="${sIdx}" title="${esc(tx('Удалить композицию из Хранилища', 'Delete from Music Vault'))}">
                                ${NMF_ICONS.trash}
                            </button>
                        </div>
                    </div>
                    ${playerHtml}
                    ${isEditing ? `
                    <div style="display:flex;flex-direction:column;gap:5px">
                        <input type="text" class="nmf-input" data-vault-music-title="${sIdx}" value="${esc(sv.title || '')}" placeholder="${esc(tx('Название композиции...', 'Song title...'))}"/>
                        <textarea class="nmf-textarea" style="min-height:90px;font-size:12px" data-vault-music-text="${sIdx}">${esc(sv.vibeText || '')}</textarea>
                    </div>` : renderCollapsibleMusicDescHtml({ esc, state, item: sv, scope: 'vault', idx: sIdx })}

                    ${targets.length > 0 ? `
                    <div style="display:flex;gap:5px;align-items:center;padding-top:6px;border-top:1px dashed var(--nmf-border);flex-wrap:wrap">
                        <select class="nmf-select" style="flex:1;min-width:150px;height:30px;font-size:11px;padding:0 8px" data-vault-music-target="${esc(sv.id)}">
                            <option value="">${esc(tx('— Привязать к герою в Хранилище / сессии —', '— Attach to a hero in Vault / session —'))}</option>
                            ${targets.map((t) => `<option value="${esc(t.ref)}" ${pickedRef === t.ref ? 'selected' : ''}>[${esc(isEn() ? t.badgeEn : t.badge)}] ${esc(t.name)}${t.entity?.musicVibe?.text ? ` · ●` : ''}</option>`).join('')}
                        </select>
                        <button type="button" class="nmf-btn-secondary" style="min-height:30px;padding:0 10px;font-size:11px" data-act="attach-vault-music-to-hero" data-idx="${sIdx}" data-vid="${esc(sv.id)}">
                            ${esc(tx('Прикрепить (0 ток.)', 'Attach (0 tok.)'))}
                        </button>
                    </div>` : ''}
                </div>`;
            }).join('')}
        </div>`}
    </div>`;
}


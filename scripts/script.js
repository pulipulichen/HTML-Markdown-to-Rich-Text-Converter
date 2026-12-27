import { bindAppearance } from "./modules/editor/appearance.js";
import { onLanguageChange, t } from "./modules/i18n.js?v=20261228-structure";
import {
    loadInitialContent,
    loadTopHeadingLevel,
    loadPasteMode,
    loadRichTextFormat,
    updateRichTextFormatUI,
    loadCodeBlockToTable,
    loadBlankLineAfterTables,
    loadRemoveHeadingBold,
    loadSlideLineHeight,
    loadSlideTableFontSize,
    loadSlideTextFontSize,
    loadSlideApplyTableColorsToText,
    loadSlideHeaderType,
    loadParagraphLineHeight,
    loadPreviewFont,
    MARKDOWN_CONTENT_KEY
} from "./modules/editor/settings.js?v=20261228-structure";
import { getEditorElements } from "./modules/editor/dom.js";
import { createEditorSync } from "./modules/editor/preview-sync.js";
import { bindEditorActions } from "./modules/editor/actions.js?v=20261228-structure";
import { bindMarkdownFileDrop } from "./modules/editor/drag-drop.js?v=20261228-structure";
import { bindSopSettingsModal } from "./modules/editor/sop-settings-modal.js";
import { bindRenderSettingsTabs } from "./modules/editor/render-settings-tabs.js";
import { loadPasteCleanOptions } from "./modules/editor/paste-clean-settings.js";


const elements = getEditorElements();
const {
    markdownInput,
    topHeadingLevelSelect,
    richTextFormatSelect,
    pasteModeSelect,
    pasteCleanSettingsBtn,
    pasteCleanModal,
    pasteCleanCloseBtn,
    pasteCleanCloseIconBtn,
    pasteCleanCheckboxes,
    codeBlockToTableCheckbox,
    blankLineAfterTablesCheckbox,
    removeHeadingBoldCheckbox,
    slideLineHeightSelect,
    slideTableFontSizeSelect,
    slideTextFontSizeSelect,
    slideApplyTableColorsToTextCheckbox,
    slideHeaderTypeSelect,
    paragraphLineHeightSelect,
    previewFontSelect,
    sopSettingsBtn,
    sopSettingsModal,
    sopSettingsCloseBtn,
    sopSettingsCloseIconBtn,
    renderSettingsElements
} = elements;

const {
    updateEditorPreview,
    getSmartArtFigures,
    showEditorToast,
    refreshLocalizedRuntimeText
} = createEditorSync({
    getAppearance: () => getAppearance(),
    markdownInput: elements.markdownInput,
    previewArea: elements.previewArea,
    copyBtn: elements.copyBtn,
    downloadSmartArtBtn: elements.downloadSmartArtBtn,
    topHeadingLevelSelect: elements.topHeadingLevelSelect,
    richTextFormatSelect: elements.richTextFormatSelect,
    codeBlockToTableCheckbox: elements.codeBlockToTableCheckbox,
    blankLineAfterTablesCheckbox: elements.blankLineAfterTablesCheckbox,
    removeHeadingBoldCheckbox: elements.removeHeadingBoldCheckbox,
    slideLineHeightSelect: elements.slideLineHeightSelect,
    slideTableFontSizeSelect: elements.slideTableFontSizeSelect,
    slideTextFontSizeSelect: elements.slideTextFontSizeSelect,
    slideApplyTableColorsToTextCheckbox: elements.slideApplyTableColorsToTextCheckbox,
    slideHeaderTypeSelect: elements.slideHeaderTypeSelect,
    paragraphLineHeightSelect: elements.paragraphLineHeightSelect,
    messageBox: elements.messageBox,
    t
});

const getAppearance = bindAppearance(t, updateEditorPreview);
const resetRenderSettingsTabs = bindRenderSettingsTabs(sopSettingsModal);

bindSopSettingsModal({
    modal: sopSettingsModal,
    openBtn: sopSettingsBtn,
    closeBtn: sopSettingsCloseBtn,
    closeIconBtn: sopSettingsCloseIconBtn,
    onOpen: () => {
        document.getElementById("output-settings-modal-slot")
            .append(document.getElementById("output-settings-controls"));
        resetRenderSettingsTabs();
    },
    onClose: () => {
        document.getElementById("output-settings-toolbar").append(document.getElementById("output-settings-controls"));
        sopSettingsBtn.focus();
    }
});

bindSopSettingsModal({
    modal: pasteCleanModal,
    openBtn: pasteCleanSettingsBtn,
    closeBtn: pasteCleanCloseBtn,
    closeIconBtn: pasteCleanCloseIconBtn
});

window.addEventListener("load", async () => {
    loadTopHeadingLevel(topHeadingLevelSelect);
    loadRichTextFormat(richTextFormatSelect, renderSettingsElements);
    loadCodeBlockToTable(codeBlockToTableCheckbox);
    loadBlankLineAfterTables(blankLineAfterTablesCheckbox);
    loadRemoveHeadingBold(removeHeadingBoldCheckbox);
    loadSlideLineHeight(slideLineHeightSelect);
    loadSlideTableFontSize(slideTableFontSizeSelect);
    loadSlideTextFontSize(slideTextFontSizeSelect);
    loadSlideApplyTableColorsToText(slideApplyTableColorsToTextCheckbox);
    loadSlideHeaderType(slideHeaderTypeSelect);
    loadParagraphLineHeight(paragraphLineHeightSelect, elements.previewArea);
    loadPreviewFont(previewFontSelect, elements.previewArea);
    loadPasteMode(pasteModeSelect);
    loadPasteCleanOptions(pasteCleanCheckboxes);
    await loadInitialContent(markdownInput, t);
    updateEditorPreview();
    refreshLocalizedRuntimeText();
});

bindEditorActions({
    elements,
    t,
    updateEditorPreview,
    getSmartArtFigures,
    showEditorToast
});

bindMarkdownFileDrop({
    markdownInput: elements.markdownInput,
    markdownDropOverlay: elements.markdownDropOverlay,
    t,
    updateEditorPreview,
    showEditorToast
});

onLanguageChange(() => {
    updateRichTextFormatUI(richTextFormatSelect, renderSettingsElements);
    updateEditorPreview();
    refreshLocalizedRuntimeText();
});

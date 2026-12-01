import {
    TOP_HEADING_LEVEL_KEY,
    RICH_TEXT_FORMAT_KEY,
    PASTE_MODE_KEY,
    TABLE_STYLE_KEY,
    CODE_BLOCK_TO_TABLE_KEY,
    BLANK_LINE_AFTER_TABLES_KEY,
    REMOVE_HEADING_BOLD_KEY,
    SLIDE_LINE_HEIGHT_KEY,
    SLIDE_TABLE_FONT_SIZE_KEY,
    SLIDE_TEXT_FONT_SIZE_KEY,
    SLIDE_APPLY_TABLE_COLORS_TO_TEXT_KEY,
    SLIDE_HEADER_TYPE_KEY,
    SLIDE_TABLE_WIDTH_KEY,
    SLIDE_TABLE_HEIGHT_KEY,
    PARAGRAPH_LINE_HEIGHT_KEY,
    PREVIEW_FONT_KEY,
    MARKDOWN_CONTENT_KEY,
    DEFAULT_SLIDE_TABLE_FONT_SIZE,
    DEFAULT_SLIDE_TEXT_FONT_SIZE,
    fetchDefaultMarkdown,
    updateRichTextFormatUI,
    applyParagraphLineHeight,
    applyPreviewFont,
    normalizeSlideLineHeight,
    normalizeSlideFontSize,
    normalizeSlideHeaderType,
    normalizeSlideTableWidth,
    normalizeSlideTableHeight
} from "./settings.js";
import { applyGmailPrintableSourceConversion, pasteRichTextAsMarkdown } from "./paste.js";
import { bindDrawioImport } from "./drawio-import.js";
import { bindDemoPicker } from "./demo-picker.js";
import { parseSizeRatio } from "../../preview/diagram-model.js";
import { PALETTES } from "../../preview/smartart-palettes.js";
import { downloadSmartArtPptx } from "../../export/smartart-pptx.js";
import {
    getPasteCleanOptions,
    savePasteCleanOptions,
    readPasteCleanOptionsFromCheckboxes,
    setAllPasteCleanCheckboxes
} from "./paste-clean-settings.js";

export function bindEditorActions({ elements, t, updateEditorPreview, getSmartArtFigures, showEditorToast }) {
    const {
        markdownInput,
        previewArea,
        copyBtn,
        downloadSmartArtBtn,
        pasteRichBtn,
        clearBtn,
        removeEmptyLinesBtn,
        loadDefaultMarkdownBtn,
        topHeadingLevelSelect,
        richTextFormatSelect,
        pasteModeSelect,
        pasteCleanCheckboxes,
        pasteCleanSelectAllBtn,
        pasteCleanDeselectAllBtn,
        tableStyleSelect,
        codeBlockToTableCheckbox,
        blankLineAfterTablesCheckbox,
        removeHeadingBoldCheckbox,
        slideLineHeightSelect,
        slideTableFontSizeSelect,
        slideTextFontSizeSelect,
        slideApplyTableColorsToTextCheckbox,
        slideHeaderTypeSelect,
        slideTableWidthSelect,
        slideTableHeightSelect,
        paragraphLineHeightSelect,
        previewFontSelect,
        renderSettingsElements
    } = elements;

    markdownInput.addEventListener("input", () => {
        updateEditorPreview();
        localStorage.setItem(MARKDOWN_CONTENT_KEY, markdownInput.value);
    });

    bindDrawioImport(markdownInput, t, () => {
        localStorage.setItem(MARKDOWN_CONTENT_KEY, markdownInput.value);
        updateEditorPreview();
    });

    topHeadingLevelSelect.addEventListener("change", () => {
        updateEditorPreview();
        localStorage.setItem(TOP_HEADING_LEVEL_KEY, topHeadingLevelSelect.value);
    });

    for (const mode of ["doc", "slide"]) {
        document.getElementById("output-" + mode)?.addEventListener("click", () => {
            const current = richTextFormatSelect.value;
            if (OutputProfiles.profiles[current]?.mode === mode) return;
            const saved = localStorage.getItem("output_profile_" + mode);
            richTextFormatSelect.value = OutputProfiles.profiles[saved]?.mode === mode ? saved :
                (mode === "slide" ? "slide-16-9" : "sop");
            localStorage.setItem(RICH_TEXT_FORMAT_KEY, richTextFormatSelect.value);
            updateRichTextFormatUI(richTextFormatSelect, renderSettingsElements);
            updateEditorPreview();
        });
    }
    const palette = document.getElementById("smartart-color");
    for (const color of Object.keys(PALETTES)) {
        const option = new Option(t("diagramPalette." + color), color);
        option.dataset.i18n = "diagramPalette." + color;
        palette.add(option);
    }
    const diagramDefaults = { color: "blue", width: "100%", height: "auto" };
    for (const [setting, fallback] of Object.entries(diagramDefaults)) {
        const control = document.getElementById("smartart-" + setting);
        const normalize = value => {
            if (setting === "color") return Object.hasOwn(PALETTES, value) ? value : fallback;
            return value === "auto" || parseSizeRatio(value.endsWith("%") ? value : Number(value))
                ? value : fallback;
        };
        const key = "smartart_" + setting;
        control.value = normalize(localStorage.getItem(key) || fallback);
        control.addEventListener("change", () => {
            control.value = normalize(control.value.trim().toLowerCase());
            localStorage.setItem(key, control.value);
            updateEditorPreview();
        });
    }
    document.getElementById("smartart-reset").addEventListener("click", () => {
        for (const [setting, fallback] of Object.entries(diagramDefaults)) {
            document.getElementById("smartart-" + setting).value = fallback;
            localStorage.removeItem("smartart_" + setting);
        }
        updateEditorPreview();
    });

    richTextFormatSelect.addEventListener("change", () => {
        updateRichTextFormatUI(richTextFormatSelect, renderSettingsElements);
        localStorage.setItem(RICH_TEXT_FORMAT_KEY, richTextFormatSelect.value);
        localStorage.setItem("output_profile_" + OutputProfiles.profiles[richTextFormatSelect.value].mode, richTextFormatSelect.value);

        if (richTextFormatSelect.value === "gmail-printable"
            && applyGmailPrintableSourceConversion(markdownInput, MARKDOWN_CONTENT_KEY)) {
            showEditorToast(t("toast.gmailPrintConverted"));
        }

        updateEditorPreview();
    });

    codeBlockToTableCheckbox.addEventListener("change", () => {
        updateEditorPreview();
        localStorage.setItem(CODE_BLOCK_TO_TABLE_KEY, codeBlockToTableCheckbox.checked ? "true" : "false");
    });

    blankLineAfterTablesCheckbox?.addEventListener("change", () => {
        updateEditorPreview();
        localStorage.setItem(BLANK_LINE_AFTER_TABLES_KEY, blankLineAfterTablesCheckbox.checked ? "true" : "false");
    });

    removeHeadingBoldCheckbox?.addEventListener("change", () => {
        updateEditorPreview();
        localStorage.setItem(REMOVE_HEADING_BOLD_KEY, removeHeadingBoldCheckbox.checked ? "true" : "false");
    });

    slideLineHeightSelect?.addEventListener("change", () => {
        const lineHeight = normalizeSlideLineHeight(slideLineHeightSelect.value);
        slideLineHeightSelect.value = lineHeight;
        updateEditorPreview();
        localStorage.setItem(SLIDE_LINE_HEIGHT_KEY, lineHeight);
    });

    slideTableFontSizeSelect?.addEventListener("change", () => {
        const fontSize = normalizeSlideFontSize(slideTableFontSizeSelect.value, DEFAULT_SLIDE_TABLE_FONT_SIZE);
        slideTableFontSizeSelect.value = fontSize;
        updateEditorPreview();
        localStorage.setItem(SLIDE_TABLE_FONT_SIZE_KEY, fontSize);
    });

    slideTextFontSizeSelect?.addEventListener("change", () => {
        const fontSize = normalizeSlideFontSize(slideTextFontSizeSelect.value, DEFAULT_SLIDE_TEXT_FONT_SIZE);
        slideTextFontSizeSelect.value = fontSize;
        updateEditorPreview();
        localStorage.setItem(SLIDE_TEXT_FONT_SIZE_KEY, fontSize);
    });

    slideApplyTableColorsToTextCheckbox?.addEventListener("change", () => {
        updateEditorPreview();
        localStorage.setItem(
            SLIDE_APPLY_TABLE_COLORS_TO_TEXT_KEY,
            slideApplyTableColorsToTextCheckbox.checked ? "true" : "false"
        );
    });

    slideHeaderTypeSelect?.addEventListener("change", () => {
        const headerType = normalizeSlideHeaderType(slideHeaderTypeSelect.value);
        slideHeaderTypeSelect.value = headerType;
        updateEditorPreview();
        localStorage.setItem(SLIDE_HEADER_TYPE_KEY, headerType);
    });

    slideTableWidthSelect?.addEventListener("change", () => {
        const tableWidth = normalizeSlideTableWidth(slideTableWidthSelect.value);
        slideTableWidthSelect.value = tableWidth;
        updateEditorPreview();
        localStorage.setItem(SLIDE_TABLE_WIDTH_KEY, tableWidth);
    });

    slideTableHeightSelect?.addEventListener("change", () => {
        const tableHeight = normalizeSlideTableHeight(slideTableHeightSelect.value);
        slideTableHeightSelect.value = tableHeight;
        updateEditorPreview();
        localStorage.setItem(SLIDE_TABLE_HEIGHT_KEY, tableHeight);
    });

    paragraphLineHeightSelect?.addEventListener("change", () => {
        const lineHeight = applyParagraphLineHeight(previewArea, paragraphLineHeightSelect.value);
        paragraphLineHeightSelect.value = lineHeight;
        updateEditorPreview();
        localStorage.setItem(PARAGRAPH_LINE_HEIGHT_KEY, lineHeight);
    });

    previewFontSelect?.addEventListener("change", () => {
        const font = applyPreviewFont(previewArea, previewFontSelect.value);
        previewFontSelect.value = font;
        updateEditorPreview();
        localStorage.setItem(PREVIEW_FONT_KEY, font);
    });

    pasteModeSelect.addEventListener("change", () => {
        localStorage.setItem(PASTE_MODE_KEY, pasteModeSelect.value);
    });

    tableStyleSelect.addEventListener("change", () => {
        const tableStyle = tableStyleSelect.value;
        if (typeof window.setTableStyleTheme === "function") {
            window.setTableStyleTheme(tableStyle);
        }
        updateEditorPreview();
        localStorage.setItem(TABLE_STYLE_KEY, tableStyle);
    });

    pasteRichBtn.addEventListener("click", async () => {
        await pasteRichTextAsMarkdown({
            markdownInput,
            pasteModeSelect,
            previewArea,
            markdownContentKey: MARKDOWN_CONTENT_KEY,
            updateEditorPreview,
            showEditorToast,
            pasteCleanOptions: getPasteCleanOptions(),
            richTextFormat: richTextFormatSelect.value,
            t
        });
    });

    Object.values(pasteCleanCheckboxes).forEach(checkbox => {
        checkbox?.addEventListener("change", () => {
            savePasteCleanOptions(readPasteCleanOptionsFromCheckboxes(pasteCleanCheckboxes));
        });
    });

    pasteCleanSelectAllBtn?.addEventListener("click", () => {
        setAllPasteCleanCheckboxes(pasteCleanCheckboxes, true);
    });

    pasteCleanDeselectAllBtn?.addEventListener("click", () => {
        setAllPasteCleanCheckboxes(pasteCleanCheckboxes, false);
    });

    copyBtn.addEventListener("click", () => {
        if (markdownInput.value.trim() === "") return;

        if (copyRichText(previewArea)) {
            showEditorToast(t("toast.richCopiedSuccess"));
        } else {
            showEditorToast(t("toast.copyFailed"));
        }
    });

    downloadSmartArtBtn?.addEventListener("click", async () => {
        const figures = getSmartArtFigures();
        if (figures.length === 0) {
            return;
        }
        downloadSmartArtBtn.disabled = true;
        try {
            await downloadSmartArtPptx(figures);
        } catch (error) {
            console.error("SmartArt export failed:", error);
            showEditorToast(t("toast.smartArtDownloadFailed"));
        } finally {
            downloadSmartArtBtn.disabled = false;
        }
    });

    clearBtn.addEventListener("click", () => {
        if (!confirm(t("confirm.clearAll"))) return;
        markdownInput.value = "";
        updateEditorPreview();
        localStorage.removeItem(MARKDOWN_CONTENT_KEY);
    });

    bindDemoPicker(loadDefaultMarkdownBtn, t, async (content, isCurrent) => {
        if (markdownInput.value.trim() && !confirm(t("confirm.loadDefaultMarkdown"))) return false;
        const markdown = content ?? await fetchDefaultMarkdown(t);
        if (!isCurrent()) return false;
        markdownInput.value = markdown;
        updateEditorPreview();
        localStorage.setItem(MARKDOWN_CONTENT_KEY, markdownInput.value);
        showEditorToast(t("toast.defaultMarkdownLoaded"));
        return true;
    });

    removeEmptyLinesBtn.addEventListener("click", () => {
        const lines = markdownInput.value.split("\n");
        const compacted = lines.filter(line => line.trim() !== "").join("\n");

        if (compacted === markdownInput.value) {
            showEditorToast(t("toast.noEmptyLines"));
            return;
        }

        markdownInput.value = compacted;
        updateEditorPreview();
        localStorage.setItem(MARKDOWN_CONTENT_KEY, markdownInput.value);
        showEditorToast(t("toast.removedEmptyLines"));
    });
}

import { renderSmartArtFigures } from "../../preview/render-smartart.js";

export function createEditorSync({
    markdownInput,
    previewArea,
    downloadSmartArtBtn,
    topHeadingLevelSelect,
    richTextFormatSelect,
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
    messageBox,
    t
}) {
    let smartArtFigures = [];

    function updateEditorPreview() {
        const richTextFormat = richTextFormatSelect.value;
        const isSlideFormat = richTextFormat === "slide-16-9";

        updatePreview(
            markdownInput,
            previewArea,
            topHeadingLevelSelect.value,
            richTextFormat,
            isSlideFormat ? false : codeBlockToTableCheckbox.checked,
            isSlideFormat ? false : (removeHeadingBoldCheckbox?.checked ?? true),
            isSlideFormat
                ? (slideLineHeightSelect?.value ?? "1.15")
                : (paragraphLineHeightSelect?.value ?? "1.5"),
            isSlideFormat ? false : (blankLineAfterTablesCheckbox?.checked ?? true),
            {
                headerType: slideHeaderTypeSelect?.value ?? "both-primary",
                tableFontSize: slideTableFontSizeSelect?.value ?? "18",
                textFontSize: slideTextFontSizeSelect?.value ?? "20",
                applyTableColorsToText: slideApplyTableColorsToTextCheckbox?.checked ?? false,
                lineHeight: slideLineHeightSelect?.value ?? "1.15",
                tableWidth: slideTableWidthSelect?.value ?? "full",
                tableHeight: slideTableHeightSelect?.value ?? "full"
            }
        );
        smartArtFigures = renderSmartArtFigures(previewArea);
        if (downloadSmartArtBtn) {
            downloadSmartArtBtn.hidden = smartArtFigures.length === 0;
        }
    }

    function showEditorToast(msg) {
        showToast(messageBox, msg);
    }

    function refreshLocalizedRuntimeText() {
        messageBox.textContent = t("toast.copiedToClipboard");
    }

    return {
        updateEditorPreview,
        getSmartArtFigures: () => smartArtFigures,
        showEditorToast,
        refreshLocalizedRuntimeText
    };
}

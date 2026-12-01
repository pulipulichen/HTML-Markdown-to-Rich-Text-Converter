import { renderSmartArtFigures } from "../../preview/render-smartart.js";

export function createEditorSync({
    markdownInput,
    previewArea,
    downloadSmartArtBtn,
    copyBtn,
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
    let previewRevision = 0;

    function setFigures(figures, pending = false) {
        smartArtFigures = figures;
        downloadSmartArtBtn.hidden = !figures.length;
        copyBtn.hidden = pending || figures.length > 0;
    }

    function updateEditorPreview() {
        const richTextFormat = richTextFormatSelect.value;
        const isSlideFormat = OutputProfiles.isSlide(richTextFormat);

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
                tableHeight: slideTableHeightSelect?.value ?? "full",
                profile: richTextFormat
            }
        );
        const size = axis => {
            const value = document.getElementById("smartart-" + axis)?.value;
            return value === "auto" ? undefined : value?.endsWith("%") ? value : Number(value);
        };
        const revision = ++previewRevision;
        const result = renderSmartArtFigures(previewArea, {
            ...(isSlideFormat ? OutputProfiles.profiles[richTextFormat] : {}),
            figureWidth: size("width"),
            figureHeight: size("height"),
            figureColor: document.getElementById("smartart-color").value
        }, t);
        if (result instanceof Promise) {
            setFigures([], true);
            result.then(figures => {
                if (revision === previewRevision) setFigures(figures);
            });
        } else {
            setFigures(result);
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

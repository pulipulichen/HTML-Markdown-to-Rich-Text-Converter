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
    getAppearance,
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

        const appearance = getAppearance();
        const profile = OutputProfiles.profiles[richTextFormat];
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
                tableWidth: appearance.width,
                tableHeight: appearance.height,
                palette: appearance.palette,
                profile: richTextFormat
            }
        );
        const revision = ++previewRevision;
        const result = renderSmartArtFigures(previewArea, {
            ...profile,
            figureWidth: appearance.width ?? profile.figureWidth,
            figureHeight: appearance.height ?? profile.figureHeight,
            figureColor: appearance.palette || OutputProfiles.defaultPalette,
            figureProgression: appearance.progression,
            figureFontSize: appearance.fontSize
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

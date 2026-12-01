export const EN_TRANSLATIONS = {
    meta: {
        title: "Markdown to Rich Text",
        description: "A tool for real-time conversion and visualization of Markdown syntax into HTML preview."
    },
    app: {
        title: "Markdown Editor"
    },
    language: {
        label: "Language"
    },
    controls: {
        clearContent: "Clear",
        removeEmptyLines: "Remove Empty Lines",
        loadDefaultMarkdown: "Load Demo",
        pasteMode: "Rich Paste Mode",
        pasteModeReplace: "Replace",
        pasteModeAppend: "Append",
        pasteModePrepend: "Prepend",
        richTextFormat: "Copy Rich Text Format",
        richTextFormatSop: "SOP Manual",
        richTextFormatPlain: "Plain",
        profile: "Profile",
        outputMode: "Output mode",
        outputDoc: "Doc",
        outputSlide: "Slide",
        richTextFormatSlide43: "Slide 4:3",
        smartArtWidth: "Diagram width (ratio or percentage)",
        smartArtHeight: "Diagram height (ratio, percentage or auto)",
        aspectConflict: "Requested aspect {requested} differs from output; using {aspectRatio}.",
        richTextFormatSlide169: "Slide 16:9",
        richTextFormatGmailPrintable: "Gmail Printable",
        gmailPrintableHint: "Converts Gmail Print pages into archive Markdown: removes the Gmail header and signatures, and flattens message tables.",
        codeBlockToTable: "Convert code blocks to single-cell table",
        blankLineAfterTables: "Add blank line after tables",
        removeHeadingBold: "Remove bold formatting in headings",
        slideFontSize: "Font Size",
        slideTableFontSize: "Table Font Size",
        slideTextFontSize: "Text Font Size",
        slideApplyTableColorsToText: "Apply table colors to other text",
        slideHeaderType: "Header Type",
        slideHeaderTypeBothPrimary: "Both Primary",
        slideHeaderTypeColumnPrimary: "Column Primary",
        slideHeaderTypeRowPrimary: "Row Primary",
        slideTableWidth: "Table Width",
        slideTableWidthFull: "Full (960)",
        slideTableWidthHalf: "Half (450)",
        slideTableWidthAuto: "Auto",
        slideTableHeight: "Table Height",
        slideTableHeightFull: "Full (420)",
        slideTableHeightHalf: "Half (210)",
        slideTableHeightAuto: "Auto",
        sopSettings: "SOP Settings",
        renderSettings: "Render Settings",
        renderSettingsTitle: "Render Settings",
        sopTopHeadingHint: "For SOP manuals, h2 is recommended as the top heading level.",
        sopSettingsTitle: "SOP Manual Settings",
        sopSettingsConfirm: "Done",
        close: "Close",
        paragraphLineHeight: "Paragraph Line Height",
        previewFont: "Font",
        previewFontNotoSansTc: "Noto Sans TC",
        previewFontMicrosoftJhengHei: "Microsoft JhengHei",
        tableStyle: "Table Style",
        tableStyleGray: "Gray",
        tableStyleBlue: "Blue",
        tableStyleYellow: "Yellow",
        tableStyleRed: "Red",
        tableStyleGreen: "Green",
        tableStylePurple: "Purple",
        tableStyleBrown: "Brown",
        pasteRichText: "Paste Rich Text",
        copyRichText: "Copy Rich Text",
        downloadSmartArt: "Download SmartArt PPTX",
        pasteCleanSettings: "Clean Rich Text Paste",
        pasteCleanSettingsTitle: "Clean Rich Text Paste Format",
        pasteCleanSettingsHint: "Choose which formatting to remove when pasting rich text from the clipboard.",
        pasteCleanFont: "Remove font family and size (font/span/div tags and style)",
        pasteCleanColor: "Remove text and background colors",
        pasteCleanBold: "Remove bold",
        pasteCleanItalic: "Remove italic",
        pasteCleanLinks: "Remove hyperlinks",
        pasteCleanTableMetadata: "Remove table metadata (xmlns, dir, data-*)",
        pasteCleanTableStyle: "Remove table styles (border, cellpadding, cellspacing, width, bordercolor, etc.)",
        pasteCleanSelectAll: "Select All",
        pasteCleanDeselectAll: "Deselect All"
    },
    panels: {
        markdownInput: "Markdown Input",
        previewRichText: "Live Preview (Rich Text)"
    },
    overlay: {
        dropMarkdownTitle: "Drop Markdown file to load",
        dropMarkdownHint: "Supports .md and .markdown files"
    },
    editor: {
        placeholder: "Type or paste Markdown content here...",
        topHeadingLevel: "Top Heading Level"
    },
    toast: {
        copiedToClipboard: "Copied to clipboard!",
        richCopiedSuccess: "Rich text copied successfully!",
        copyFailed: "Copy failed, please select manually.",
        smartArtDownloadFailed: "Could not download the SmartArt PPTX. Please try again.",
        noEmptyLines: "No empty lines to remove.",
        removedEmptyLines: "Empty lines removed.",
        defaultMarkdownLoaded: "Demo Markdown loaded.",
        clipboardEmpty: "Clipboard has no content to paste.",
        clipboardBlank: "Clipboard content is blank, nothing changed.",
        pasteAndCopied: "Rich text converted to Markdown in {mode} mode and copied!",
        pasteCopyFailed: "Rich text converted to Markdown in {mode} mode, but copy failed.",
        clipboardPermissionDenied: "Unable to read clipboard. Please check browser permissions.",
        onlyMarkdownFileAllowed: "Only .md or .markdown files can be dropped.",
        markdownFileLoaded: "Loaded Markdown file: {fileName}",
        markdownFileReadFailed: "Failed to read the dropped Markdown file.",
        gmailPrintConverted: "Gmail Print converted into archive Markdown."
    },
    demos: {
        markdown: "General Markdown",
        smartArtBasic: "SmartArt: Basic list",
        smartArtColor: "SmartArt: Colors",
        smartArtWidth: "SmartArt: Width",
        smartArtCombined: "SmartArt: Color and width",
        smartArtAspect: "SmartArt: 4:3 and percentages",
        smartArtHeight: "SmartArt: 16:9 and height",
        smartArtColumn: "SmartArt: Columns"
    },
    confirm: {
        clearAll: "Are you sure you want to clear all content?",
        loadDefaultMarkdown: "Replace current content with the selected demo?"
    },
    error: {
        loadDefaultContent: "Unable to load default content:"
    },
    fallback: {
        defaultMarkdownTitle: "# Markdown Editor"
    }
};

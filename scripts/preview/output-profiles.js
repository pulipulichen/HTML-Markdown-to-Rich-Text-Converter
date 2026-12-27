// Shared by the classic Markdown renderer and ES module editor/exporter.
const OutputProfiles = (() => {
    const tableWidth = Object.freeze({ full: "960", half: "450" });
    const make = (aspectRatio, height) => Object.freeze({
        mode: "slide", aspectRatio, widthIn: 10, heightIn: height,
        tableWidth, tableHeight: Object.freeze({ full: String(height * 96 - 120), half: String((height * 96 - 120) / 2) }),
        figureWidth: 1, figureHeight: undefined
    });
    const profiles = Object.freeze({
        sop: { mode: "doc" }, plain: { mode: "doc" }, "structure-only": { mode: "doc" },
        "gmail-printable": { mode: "doc" },
        "slide-16-9": make("16:9", 5.625), "slide-4-3": make("4:3", 7.5)
    });
    return Object.freeze({
        profiles,
        defaultPalette: "gray",
        isSlide: id => profiles[id]?.mode === "slide",
        forAspect: aspect => profiles[aspect === "4:3" ? "slide-4-3" : "slide-16-9"]
    });
})();

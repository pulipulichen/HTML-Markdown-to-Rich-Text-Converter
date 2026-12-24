import { parseSizeRatio } from "../../preview/diagram-model.js";
import { COLOR_PROGRESSIONS, getTableColors, normalizePalette, PALETTES } from "../../preview/smartart-palettes.js";

const STORAGE_KEY = "render_appearance";
const DEFAULTS = { palette: "", width: "", height: "", progression: "light-to-dark", fontSize: "" };

function sizeRatio(value) {
    return parseSizeRatio(value.endsWith("%") ? value : Number(value));
}

function sizeValue(value) {
    if (typeof value !== "string") return "";
    const text = value.trim().toLowerCase();
    if (text === "auto") return text;
    return sizeRatio(text) ? text : "";
}

function normalize(settings) {
    return {
        palette: normalizePalette(settings?.palette, ""),
        width: sizeValue(settings?.width),
        height: sizeValue(settings?.height),
        progression: COLOR_PROGRESSIONS.includes(settings?.progression) ? settings.progression : DEFAULTS.progression,
        fontSize: ["12", "16", "20", "24", "28", "32"].includes(settings?.fontSize) ? settings.fontSize : "",
        migrationConflict: settings?.migrationConflict === true
    };
}

function load() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
        try {
            return normalize(JSON.parse(saved));
        } catch {
            return { ...DEFAULTS };
        }
    }

    const diagramWidth = sizeValue(localStorage.getItem("smartart_width"));
    const diagramHeight = sizeValue(localStorage.getItem("smartart_height"));
    const diagramPalette = normalizePalette(localStorage.getItem("smartart_color"));
    const oldSize = (axis, half) => {
        const savedSize = localStorage.getItem("slide_table_" + axis);
        const sizes = { full: "100%", half, auto: "auto" };
        return Object.hasOwn(sizes, savedSize) ? sizes[savedSize] : undefined;
    };
    const tableWidth = oldSize("width", "46.875%");
    const tableHeight = oldSize("height", "50%");
    const tablePalette = normalizePalette(localStorage.getItem("table_style"));
    const settings = normalize({
        migrationConflict: Boolean(
            diagramPalette && tablePalette && diagramPalette !== tablePalette ||
            diagramWidth && tableWidth && (sizeRatio(diagramWidth) ?? diagramWidth) !== (sizeRatio(tableWidth) ?? tableWidth) ||
            diagramHeight && tableHeight && (sizeRatio(diagramHeight) ?? diagramHeight) !== (sizeRatio(tableHeight) ?? tableHeight)
        ),
        palette: diagramPalette && diagramPalette !== "blue"
            ? diagramPalette : tablePalette ?? diagramPalette,
        width: diagramWidth && sizeRatio(diagramWidth) !== 1 ? diagramWidth : tableWidth ?? diagramWidth,
        height: diagramHeight && diagramHeight !== "auto" ? diagramHeight : tableHeight ?? diagramHeight
    });
    // Keep the old values for reference. Saving even an empty migration prevents a reset from reimporting them.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return settings;
}

export function bindAppearance(t, updatePreview) {
    const controls = {
        palette: document.getElementById("appearance-palette"),
        width: document.getElementById("appearance-width"),
        height: document.getElementById("appearance-height"),
        progression: document.getElementById("smartart-progression"),
        fontSize: document.getElementById("smartart-font-size")
    };
    for (const name of Object.keys(PALETTES)) {
        const key = "diagramPalette." + name;
        const option = new Option(t(key), name);
        option.dataset.i18n = key;
        controls.palette.add(option);
    }

    let settings = load();
    const swatches = document.getElementById("appearance-swatches");
    const migrationNotice = document.getElementById("appearance-migration-notice");
    function display() {
        for (const [key, control] of Object.entries(controls)) control.value = settings[key];
        const palette = settings.palette || OutputProfiles.defaultPalette;
        window.setTableStyleTheme(getTableColors(palette));
        migrationNotice.hidden = !settings.migrationConflict;
        swatches.replaceChildren(...PALETTES[palette].map(color => {
            const swatch = document.createElement("span");
            swatch.className = "h-4 flex-1 rounded-sm border border-black/10";
            swatch.style.backgroundColor = "#" + color;
            return swatch;
        }));
    }

    function save(next) {
        settings = normalize(next);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        display();
        updatePreview();
    }

    for (const [key, control] of Object.entries(controls)) {
        control.addEventListener("change", () => save({ ...settings, [key]: control.value, migrationConflict: false }));
    }
    document.getElementById("appearance-reset").addEventListener("click", () => save({
        ...settings,
        palette: DEFAULTS.palette,
        width: DEFAULTS.width,
        height: DEFAULTS.height,
        migrationConflict: false
    }));
    document.getElementById("smartart-reset").addEventListener("click", () => save({
        ...settings,
        progression: DEFAULTS.progression,
        fontSize: DEFAULTS.fontSize,
        migrationConflict: false
    }));
    display();

    const effectiveSize = value => value === "auto" ? value : sizeRatio(value);
    return () => ({
        ...settings,
        width: effectiveSize(settings.width),
        height: effectiveSize(settings.height),
        fontSize: settings.fontSize ? Number(settings.fontSize) * .75 : undefined
    });
}

// Google Docs/Sheets/Slides standard picker: six shades per hue, light to dark.
// Reference: https://kierandixon.com/google-sheets-colors/
export const PALETTES = {
    "dark-red": ["e6b8af", "dd7e6b", "cc4125", "a61c00", "85200c", "5b0f00"],
    red: ["f4cccc", "ea9999", "e06666", "cc0000", "990000", "660000"],
    orange: ["fce5cd", "f9cb9c", "f6b26b", "e69138", "b45f06", "783f04"],
    yellow: ["fff2cc", "ffe599", "ffd966", "f1c232", "bf9000", "7f6000"],
    green: ["d9ead3", "b6d7a8", "93c47d", "6aa84f", "38761d", "274e13"],
    cyan: ["d0e0e3", "a2c4c9", "76a5af", "45818e", "134f5c", "0c343d"],
    "cornflower-blue": ["c9daf8", "a4c2f4", "6d9eeb", "3c78d8", "1155cc", "1c4587"],
    blue: ["cfe2f3", "9fc5e8", "6fa8dc", "3d85c6", "0b5394", "073763"],
    purple: ["d9d2e9", "b4a7d6", "8e7cc3", "674ea7", "351c75", "20124d"],
    magenta: ["ead1dc", "d5a6bd", "c27ba0", "a64d79", "741b47", "4c1130"],
    gray: ["f3f3f3", "d9d9d9", "b7b7b7", "999999", "666666", "434343"],
    // Pale background and foreground shades from AppsScript-Google-Slide-Template-Lib.
    brown: ["f5ede8", "a5673f", "835232", "613c26", "3f261a", "2e1b13"],
    black: ["efefef", "cccccc", "999999", "666666", "434343", "000000"]
};
const ALIASES = { grey: "gray", olive: "green", teal: "cyan", violet: "purple", pink: "magenta", "red-berry": "dark-red" };

function luminance(hex) {
    const channels = hex.match(/../g).map(value => {
        const c = parseInt(value, 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
function contrast(a, b) {
    const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (values[0] + 0.05) / (values[1] + 0.05);
}
function readable(background, preferred) {
    if (contrast(background, preferred) >= 4.5) return preferred;
    return contrast(background, "000000") >= contrast(background, "ffffff") ? "000000" : "ffffff";
}
export const COLOR_PROGRESSIONS = ["light-to-dark", "dark-to-light", "uniform"];

function paletteKey(raw) {
    const name = typeof raw === "string" ? raw.toLowerCase().trim().replace(/\s+/g, "-") : "";
    const key = Object.hasOwn(ALIASES, name) ? ALIASES[name] : name;
    return Object.hasOwn(PALETTES, key) ? key : undefined;
}

export function normalizePalette(name, fallback) {
    return paletteKey(name) ?? fallback;
}

function interpolate(left, right, fraction) {
    return left.match(/../g).map((channel, i) => {
        const start = parseInt(channel, 16);
        const end = parseInt(right.slice(i * 2, i * 2 + 2), 16);
        return Math.round(start + (end - start) * fraction).toString(16).padStart(2, "0");
    }).join("");
}

function shadeAt(shades, index, count, reverse, sequential) {
    const last = shades.length - 1;
    const directedIndex = reverse ? count - index - 1 : index;
    const step = index % shades.length;
    const position = sequential ? (reverse ? last - step : step) : count === 1 ? last / 2 : last * directedIndex / (count - 1);
    if (count <= shades.length || sequential) return shades[Math.round(position)];
    const start = Math.floor(position);
    return interpolate(shades[start], shades[Math.ceil(position)], position - start);
}

export function getTableColors(name) {
    const [pale, light, , , secondary, primary] = PALETTES[normalizePalette(name, "gray")];
    const odd = interpolate(pale, "ffffff", .78);
    const hex = value => "#" + value.toUpperCase();
    return {
        borderColor: hex(light),
        headerBackground: hex(primary),
        secondaryHeaderBackground: hex(secondary),
        evenRowBackground: hex(pale),
        oddRowBackground: hex(odd),
        headerTextColor: hex(readable(primary, "ffffff")),
        secondaryHeaderTextColor: hex(readable(secondary, "ffffff")),
        bodyTextColor: hex(readable(pale, primary))
    };
}

export function getCardColors(colorOptions, index, count, highlighted = false, progression = "light-to-dark") {
    const raw = typeof colorOptions === "string" ? colorOptions : colorOptions?.palette;
    const palette = PALETTES[normalizePalette(raw, "blue")];
    const [pale, ...accents] = palette;
    const reverse = colorOptions?.reverse ?? (progression === "dark-to-light");
    const sequential = colorOptions?.sequential === true;
    const uniform = progression === "uniform" && !sequential && colorOptions?.reverse === undefined;
    const accent = uniform ? accents[2] : shadeAt(accents, index, count, reverse, sequential);
    // An explicit invert retains the Apps Script board's established fill/accent convention.
    const fill = highlighted ? "f4cccc" : colorOptions?.invert === true ? pale
        : colorOptions?.invert === false ? accent
        : uniform ? palette[2] : shadeAt(palette, index, count, reverse, sequential);
    const badgeFill = colorOptions?.invert === false ? pale : accent;
    return {
        stroke: accent,
        fill,
        textColor: readable(fill, accent),
        badgeFill,
        badgeColor: readable(badgeFill, "ffffff")
    };
}

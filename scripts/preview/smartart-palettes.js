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
    black: ["efefef", "cccccc", "999999", "666666", "434343", "000000"]
};
const ALIASES = { grey: "gray", olive: "green", teal: "cyan", violet: "purple", pink: "magenta", brown: "orange", "red-berry": "dark-red" };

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
export function getCardColors(colorOptions, index, count, highlighted) {
    const raw = typeof colorOptions === "string" ? colorOptions : colorOptions?.palette;
    const name = typeof raw === "string" ? raw.toLowerCase().trim().replace(/\s+/g, "-") : "blue";
    const key = Object.hasOwn(ALIASES, name) ? ALIASES[name] : name;
    const palette = Object.hasOwn(PALETTES, key) ? PALETTES[key] : PALETTES.blue;
    const [pale, ...shades] = palette;
    const last = shades.length - 1;
    const step = colorOptions?.sequential === true ? index % shades.length : Math.round(last * Math.min(1, index / Math.max(1, count - 1)));
    const accent = shades[colorOptions?.reverse === true ? last - step : step];
    // Preserve the original Apps Script-compatible invert=false convention.
    const inverted = colorOptions?.invert === false;
    const fill = highlighted ? "f4cccc" : inverted ? accent : pale;
    const badgeFill = inverted ? pale : accent;
    return {
        stroke: accent,
        fill,
        textColor: readable(fill, inverted && !highlighted ? pale : accent),
        badgeFill,
        badgeColor: readable(badgeFill, inverted ? accent : "ffffff")
    };
}

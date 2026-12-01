import { DRAWIO_MAX_SIZE, readDrawio } from "../../preview/drawio.js";

export function bindDrawioImport(input, t, update) {
    const dialog = document.getElementById("drawio-dialog");
    const opener = document.getElementById("drawio-import");
    const file = document.getElementById("drawio-file");
    const xml = document.getElementById("drawio-xml");
    const status = document.getElementById("drawio-status");
    const apply = document.getElementById("drawio-apply");

    let dialogRevision = 0;

    opener.addEventListener("click", () => {
        dialogRevision++;
        file.value = "";
        xml.value = "";
        status.textContent = "";
        dialog.showModal();
    });
    dialog.addEventListener("close", () => opener.focus());
    file.addEventListener("change", async () => {
        const revision = dialogRevision;
        const [selected] = file.files;
        if (!selected) return;
        apply.disabled = true;
        try {
            if (!/\.(drawio|xml)$/i.test(selected.name) || selected.size > DRAWIO_MAX_SIZE) throw new Error();
            const content = await selected.text();
            if (revision !== dialogRevision) return;
            xml.value = content;
            status.textContent = "";
        } catch {
            xml.value = "";
            status.textContent = t("controls.drawioInvalid");
        } finally {
            apply.disabled = false;
        }
    });
    apply.addEventListener("click", async () => {
        apply.disabled = true;
        const revision = dialogRevision;
        const source = xml.value.trim();
        try {
            await readDrawio(source);
            if (!dialog.open || revision !== dialogRevision) return;
            let fenceLength = 3;
            for (const match of source.matchAll(/^ {0,3}(`{3,})[ \t]*$/gm)) {
                fenceLength = Math.max(fenceLength, match[1].length + 1);
            }
            const fence = "`".repeat(fenceLength);
            const block = fence + "drawio\n" + source + "\n" + fence;
            const start = input.selectionStart, end = input.selectionEnd;
            const before = input.value.slice(0, start).trimEnd();
            const after = input.value.slice(end).trimStart();
            input.value = [before, block, after].filter(Boolean).join("\n\n");
            update();
            dialog.close();
        } catch {
            status.textContent = t("controls.drawioInvalid");
        } finally {
            apply.disabled = false;
        }
    });
}

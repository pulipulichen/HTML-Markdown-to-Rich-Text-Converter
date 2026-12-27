import { MARKDOWN_DEMOS } from "./demo-markdown.js";
import { onLanguageChange } from "../i18n.js?v=20261228-structure";

export function bindDemoPicker(openButton, t, load) {
    const dialog = document.getElementById("demo-dialog");
    const search = document.getElementById("demo-search");
    const category = document.getElementById("demo-category");
    const results = document.getElementById("demo-results");
    const status = document.getElementById("demo-status");
    const categories = ["all", ...new Set(MARKDOWN_DEMOS.map(demo => demo.category))];
    let loading = false;
    let session = 0;

    function render() {
        const selected = category.value;
        category.replaceChildren(...categories.map(id => new Option(t("demoPicker." + id), id)));
        category.value = categories.includes(selected) ? selected : "all";
        const terms = search.value.trim().toLowerCase().split(/\s+/);
        results.replaceChildren();
        for (const demo of MARKDOWN_DEMOS) {
            if (category.value !== "all" && category.value !== demo.category) continue;
            const title = t("demos." + demo.id);
            const description = t("demoDescriptions." + demo.id);
            const group = t("demoPicker." + demo.category);
            const searchable = [title, description, group, demo.keywords].join(" ").toLowerCase();
            if (!terms.every(term => searchable.includes(term))) continue;
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.demo = demo.id;
            const name = document.createElement("strong");
            name.textContent = title;
            const detail = document.createElement("small");
            detail.className = "block text-gray-600";
            detail.textContent = group + " · " + description;
            button.append(name, detail);
            button.addEventListener("click", async () => {
                if (loading) return;
                loading = true;
                const selectedSession = session;
                const isCurrent = () => dialog.open && selectedSession === session;
                try {
                    if (await load(demo.content, isCurrent) && isCurrent()) dialog.close();
                } finally {
                    loading = false;
                }
            });
            results.append(button);
        }
        status.textContent = results.childElementCount ? "" : t("demoPicker.empty");
    }

    openButton.addEventListener("click", () => {
        session++;
        search.value = "";
        category.value = "all";
        render();
        dialog.showModal();
        search.focus();
    });
    dialog.addEventListener("close", () => openButton.focus());
    dialog.querySelector("form").addEventListener("submit", event => {
        if (!event.submitter) event.preventDefault();
    });
    search.addEventListener("input", render);
    search.addEventListener("keydown", event => {
        if (event.key === "Enter") event.preventDefault();
    });
    category.addEventListener("change", render);
    document.getElementById("demo-clear-search").addEventListener("click", () => {
        search.value = "";
        render();
        search.focus();
    });
    onLanguageChange(() => { if (dialog.open) render(); });
}

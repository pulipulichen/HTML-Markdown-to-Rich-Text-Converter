const DEFAULT_TAB = "document";

export function bindRenderSettingsTabs(modal) {
    const tabs = Array.from(modal.querySelectorAll("[role=tab][data-render-settings-tab]"));
    const panels = Array.from(modal.querySelectorAll("[role=tabpanel][data-render-settings-panel]"));

    function activate(tabName, focus = false) {
        const selectedTab = tabs.find(tab => tab.dataset.renderSettingsTab === tabName);
        if (!selectedTab) return;

        for (const tab of tabs) {
            const isSelected = tab === selectedTab;
            tab.setAttribute("aria-selected", String(isSelected));
            tab.tabIndex = isSelected ? 0 : -1;
        }

        for (const panel of panels) {
            panel.hidden = panel.dataset.renderSettingsPanel !== tabName;
        }

        if (focus) selectedTab.focus();
    }

    tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => activate(tab.dataset.renderSettingsTab));
        tab.addEventListener("keydown", event => {
            if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;

            event.preventDefault();
            let nextIndex = index;
            if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
            if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
            if (event.key === "Home") nextIndex = 0;
            if (event.key === "End") nextIndex = tabs.length - 1;
            activate(tabs[nextIndex].dataset.renderSettingsTab, true);
        });
    });

    activate(DEFAULT_TAB);
    return () => activate(DEFAULT_TAB, true);
}

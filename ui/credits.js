/* Credits navigation 1.0 */
export class CreditsUI {
    constructor(navigation) { this.navigation = navigation; }
    init() {
        const open = document.getElementById("creditsOpen");
        const back = document.getElementById("creditsBack");
        const title = document.getElementById("creditsTitle");
        const panel = title.closest("[data-module-panel]");
        let previous = "home";
        let previousScroll = 0;
        const close = () => {
            this.navigation.openModule(previous);
            open.focus({preventScroll:true});
            window.scrollTo(0, previousScroll);
        };
        open.addEventListener("click", () => {
            if (!panel.hidden) { close(); return; }
            previous = this.navigation.getState().module || "home";
            previousScroll = window.scrollY;
            this.navigation.openModule("credits");
            title.focus({preventScroll:true});
            window.scrollTo(0, 0);
        });
        back.addEventListener("click", close);
        new MutationObserver(() => open.setAttribute("aria-expanded", String(!panel.hidden))).observe(panel, {attributes:true, attributeFilter:["hidden"]});
    }
}

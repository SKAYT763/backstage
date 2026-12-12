
/* ========================================
   BACKSTAGE by SKAYT
   Personalization Engine 1.0
   ======================================== */

import {
    PreferencesEngine
} from "./preferences.js";


/* 1. THEME LIBRARY */

const THEMES = {

    "Signature": {

        background: "#111116",
        surface: "#202027",
        glass: "#201B2C",
        start: "#30263F",
        end: "#251D34",
        accent: "#A78BFA",
        border: "#33333D",
        glassBorder: "#554469"

    },

    "Deep Purple": {

        background: "#0B0911",
        surface: "#191322",
        glass: "#1C1228",
        start: "#38234C",
        end: "#20132D",
        accent: "#B18BF7",
        border: "#332640",
        glassBorder: "#59406F"

    },

    "Midnight": {

        background: "#08080D",
        surface: "#15151D",
        glass: "#15121D",
        start: "#211B2D",
        end: "#121019",
        accent: "#B2A1DF",
        border: "#292733",
        glassBorder: "#42394F"

    },

    "Pure Black": {

        background: "#000000",
        surface: "#101014",
        glass: "#0D0D11",
        start: "#17171D",
        end: "#09090C",
        accent: "#A78BFA",
        border: "#26262C",
        glassBorder: "#393342"

    }

};


const MATERIALS = {

    "Crystal": "crystal",
    "Purple Glass": "purple",
    "Frosted": "frosted",
    "Deep Glass": "deep"

};


/* 2. COLOR DARKENING */

function darken(hex, amount) {

    const color = hex.slice(1);

    const rgb = [0, 2, 4].map(index => {

        const value = parseInt(
            color.slice(index, index + 2),
            16
        );

        return Math.round(
            value * (1 - amount)
        );

    });

    return `rgb(${rgb.join(", ")})`;

}


/* 3. PERSONALIZATION ENGINE */

export class PersonalizationEngine {

    constructor() {

        this.preferences =
            new PreferencesEngine();

        this.root =
            document.documentElement;

        this.originalMaterials =
            new WeakMap();

    }

   
    init() {

        this.registerGlassSurfaces();

        this.apply();

        const observer = new MutationObserver(() => {

            const help = document.querySelector(
                ".smart-help:not([data-glass])"
            );

            if (help) {

                this.applyMaterials(
                    this.preferences.get()
                );

            }

        });

        observer.observe(document.body, {

            childList: true,

            subtree: true

        });

        window.matchMedia("(max-width: 768px)")
            .addEventListener("change", () => {

                this.applyMaterials(
                    this.preferences.get()
                );

            });

    }

    registerGlassSurfaces() {

        const surfaces = {

            ".header": "crystal",

            ".workspace-sidebar": "deep",

            ".home-card": "purple",

            ".home-card-info": "frosted",

            ".audio-lab": "purple",

           ".inspector-panel": "purple",

            ".module-tabs": "crystal",

            ".module-placeholder": "deep",

            ".credits-author": "purple",

            ".credits-social": "deep",

            ".credits-project": "deep",

            ".settings-dialog": "frosted",

            ".settings-group": "crystal",

            ".settings-trigger": "crystal",

            ".settings-close": "crystal",

            ".settings-reset": "crystal",

            ".smart-help": "frosted"

        };

        for (const [selector, material]
            of Object.entries(surfaces)) {

            document.querySelectorAll(selector)
                .forEach(element => {

                    element.dataset.glass = material;

                });

        }

    }

    update(patch) {

        this.preferences.update(patch);

        this.apply();

        return this.preferences.get();

    }

    reset() {

        this.preferences.reset();

        this.apply();

        return this.preferences.get();

    }

    apply() {

        const state = this.preferences.get();

        this.applyTheme(state);
        this.applyInterface(state);
        this.applyMaterials(state);

    }


    /* 4. THEME ENGINE */

    applyTheme(state) {

        const theme = THEMES[state.theme];

        const darkness =
            state.darkness / 100;

        const style = this.root.style;

        style.setProperty(
            "--background",
            darken(theme.background, darkness)
        );

        style.setProperty(
            "--surface",
            darken(theme.surface, darkness * .85)
        );

        style.setProperty(
            "--glass-surface",
            darken(theme.glass, darkness * .9)
        );

        style.setProperty(
            "--accent",
            theme.accent
        );

        style.setProperty(
            "--border",
            darken(theme.border, darkness * .45)
        );

        style.setProperty(
            "--glass-border",
            darken(theme.glassBorder, darkness * .45)
        );

        const start = darken(
            theme.start, darkness * .9
        );

        const end = darken(
            theme.end, darkness * .9
        );

        style.setProperty(

            "--glass-background",

            `linear-gradient(
                145deg,
                ${start},
                var(--glass-surface) 65%,
                ${end}
            )`

        );

        style.setProperty(
            "--glass-darkness",
            String(darkness * .9)
        );

        const themeMeta =
            document.querySelector(
                'meta[name="theme-color"]'
            );

        if (themeMeta) {

            themeMeta.content =
                darken(theme.background, darkness);

        }

    }


    /* 5. INTERFACE ENGINE */

    applyInterface(state) {

        this.root.dataset.interface =
            state.interface;

        this.root.dataset.glassPerformance =
            state.performance.toLowerCase();

        this.root.style.setProperty(

            "--glass-blur-scale",

            String(state.blur / 100)

        );

    }


    /* 6. MATERIAL ENGINE */

    applyMaterials(state) {

        this.registerMissingGlassSurfaces();

        const elements =
            document.querySelectorAll("[data-glass]");

        const mobile = window.matchMedia(
            "(max-width: 768px)"
        ).matches;

        elements.forEach(element => {

            if (!this.originalMaterials.has(element)) {

                this.originalMaterials.set(
                    element,
                    element.dataset.glass
                );

            }

            let original =
                this.originalMaterials.get(element);

            if (
                element.matches(".workspace-sidebar")
            ) {

                original = mobile
                    ? "crystal"
                    : "deep";

            }

            element.dataset.glass =

                state.interface === "legacy" ||
                state.material === "Adaptive"

                    ? original

                    : MATERIALS[state.material] ||
                      original;

        });

    }


    registerMissingGlassSurfaces() {

        document.querySelectorAll(
            ".smart-help:not([data-glass])"
        ).forEach(element => {

            element.dataset.glass = "frosted";

        });

    }

}


/* 7. SETTINGS CENTER */

class SettingsCenter {

    constructor(engine) {

        this.engine = engine;

        this.dialog =
            document.getElementById(
                "settingsDialog"
            );

        this.trigger =
            document.getElementById(
                "settingsTrigger"
            );

    }

    init() {

        if (!this.dialog || !this.trigger) {
            return;
        }

        this.trigger.addEventListener(
            "click",
            () => {

                this.sync();

                if (!this.dialog.open) {
                    this.dialog.showModal();
                }

            }
        );

        this.dialog
            .querySelector("[data-settings-close]")
            .addEventListener(
                "click",
                () => this.dialog.close()
            );

        this.dialog
            .querySelector("[data-settings-reset]")
            .addEventListener(
                "click",
                () => {

                    this.engine.reset();

                    this.sync();

                }
            );

        this.dialog.addEventListener(
            "input",
            event => this.handleInput(event)
        );

        this.dialog.addEventListener(
            "close",
            () => this.trigger.focus()
        );

        this.sync();

    }

    handleInput(event) {

        const control = event.target;

        const key =
            control.dataset.preference;

        if (!key) {
            return;
        }

        const value =

            control.type === "range"

                ? Number(control.value)

                : control.value;

        this.engine.update({

            [key]: value

        });

        this.sync();

    }

    sync() {

        const state =
            this.engine.preferences.get();

        this.dialog
            .querySelectorAll("[data-preference]")
            .forEach(control => {

                const key =
                    control.dataset.preference;

                control.value = state[key];

            });

        this.dialog
            .querySelectorAll("[data-preference-output]")
            .forEach(output => {

                const key =
                    output.dataset.preferenceOutput;

                output.textContent =
                    `${state[key]}%`;

            });

        const glassOptions =
            this.dialog.querySelector(
                "[data-glass-options]"
            );

        glassOptions.hidden =
            state.interface === "legacy";

    }

}


/* 8. INITIALIZATION */

const personalization =
    new PersonalizationEngine();

personalization.init();

const settings =
    new SettingsCenter(personalization);

settings.init();

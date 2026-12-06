
/* ========================================
   BACKSTAGE by SKAYT
   Preferences Engine 1.0
   ======================================== */

export const STORAGE_KEY =
    "backstagePreferences.v1";


/* 1. DEFAULT PREFERENCES */

export const DEFAULT_PREFERENCES = Object.freeze({

    interface: "glass",
    theme: "Signature",
    darkness: 0,
    material: "Adaptive",
    blur: 100,
    performance: "Full"

});


/* 2. VALIDATION */

const OPTIONS = {

    interface: ["legacy", "glass"],

    theme: [
        "Signature",
        "Deep Purple",
        "Midnight",
        "Pure Black"
    ],

    material: [
        "Adaptive",
        "Crystal",
        "Purple Glass",
        "Frosted",
        "Deep Glass"
    ],

    performance: ["Full", "Lite"]

};

function clamp(value, min, max, fallback) {

    if (
        typeof value !== "number" ||
        !Number.isFinite(value)
    ) {
        return fallback;
    }

    return Math.round(
        Math.min(max, Math.max(min, value))
    );

}

export function normalizePreferences(input) {

    const result = {
        ...DEFAULT_PREFERENCES
    };

    if (!input || typeof input !== "object") {
        return result;
    }

    for (const key of Object.keys(OPTIONS)) {

        if (OPTIONS[key].includes(input[key])) {
            result[key] = input[key];
        }

    }

    result.darkness = clamp(
        input.darkness, 0, 100, 0
    );

    result.blur = clamp(
        input.blur, 0, 200, 100
    );

    return result;

}


/* 3. PERSISTENT STORAGE */

export class PreferencesEngine {

    constructor() {

        this.state = this.load();

    }

    load() {

        try {

            const saved =
                localStorage.getItem(STORAGE_KEY);

            return normalizePreferences(
                saved ? JSON.parse(saved) : null
            );

        } catch {

            return {
                ...DEFAULT_PREFERENCES
            };

        }

    }

    get() {

        return { ...this.state };

    }

    update(patch) {

        this.state = normalizePreferences({

            ...this.state,
            ...patch

        });

        this.save();

        return this.get();

    }

    save() {

        try {

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(this.state)
            );

            return true;

        } catch {

            return false;

        }

    }

    reset() {

        this.state = {
            ...DEFAULT_PREFERENCES
        };

        this.save();

        return this.get();

    }

}

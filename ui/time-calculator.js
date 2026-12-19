
/* ========================================
   BACKSTAGE by SKAYT
   Time Calculator 1.0
   Delay & Reverb Engine
   ======================================== */

import { SpringPhysics } from "./spring.js";
export class TimeCalculator {

    constructor(root = document) {

        this.root = root.querySelector("#timeCalculator");

        this.bpmInput = null;
this.bpmReadout = null;

this.tapButton = null;
this.tapSurface = null;

this.status = null;
this.tapSpring = null;

this.tapPointerId = null;

        this.tapTimes = [];
        this.tapResetTimer = null;

        this.abortController = null;
        this.initialized = false;

    }


    /* 1. Initialization */

    init() {

        if (!this.root || this.initialized) {
            return;
        }

        this.bpmInput = this.root.querySelector("#tcBpm");
this.bpmReadout = this.root.querySelector("#tcBpmReadout");

this.tapButton = this.root.querySelector("#tcTapTempo");
this.tapSurface = this.root.querySelector(".tc-tap-surface");

this.status = this.root.querySelector("#tcStatus");

        if (!this.bpmInput || !this.tapButton || !this.status) {
            console.warn("BACKSTAGE Time Calculator: Missing elements");
            return;
        }

       
      /* TAP BUTTON SPRING — LIQUID PHYSICS */

this.tapSpring = new SpringPhysics((x, y) => {

    if (!this.tapSurface) return;

    this.tapSurface.style.transform =
        `scale(${x}, ${y})`;

});

this.tapSurface.style.transformOrigin = "center";

       
       /* LIQUID SPRING — POINTER */

this.tapButton.addEventListener(
    "pointerdown",
    event => {

        if (
            !event.isPrimary ||
            event.button !== 0
        ) return;

        this.tapPointerId = event.pointerId;

        try {
            this.tapButton.setPointerCapture(
                event.pointerId
            );
        } catch (error) {
            this.tapPointerId = null;
            return;
        }

        this.pressTapSurface();

    },
    options
);


this.tapButton.addEventListener(
    "pointerup",
    event => {

        if (event.pointerId !== this.tapPointerId) return;

        this.tapPointerId = null;

        this.releaseTapSurface();

    },
    options
);


this.tapButton.addEventListener(
    "pointercancel",
    () => {

        this.tapPointerId = null;

        this.releaseTapSurface();

    },
    options
);


this.tapButton.addEventListener(
    "lostpointercapture",
    () => {

        if (this.tapPointerId === null) return;

        this.tapPointerId = null;

        this.releaseTapSurface();

    },
    options
);


/* KEYBOARD */

this.tapButton.addEventListener(
    "keydown",
    event => {

        if (
            event.repeat ||
            (event.key !== "Enter" && event.key !== " ")
        ) return;

        this.pressTapSurface();

    },
    options
);


this.tapButton.addEventListener(
    "keyup",
    event => {

        if (
            event.key === "Enter" ||
            event.key === " "
        ) {
            this.releaseTapSurface();
        }

    },
    options
);

}


/* ========================================
   2. BPM
   ======================================== */

get bpm() {

    const value = Number(this.bpmInput?.value);

    if (!Number.isFinite(value)) {
        return 120;
    }

    return Math.max(
        20,
        Math.min(300, Math.round(value))
    );

}

   
/* BPM NORMALIZATION */

normalizeBpm() {

    if (!this.bpmInput) return;

    const value = Number(this.bpmInput.value);

    if (!Number.isFinite(value)) {

        this.bpmInput.value = "120";
        return;

    }

    const bpm = Math.max(
        20,
        Math.min(300, Math.round(value))
    );

    this.bpmInput.value = String(bpm);

}

       
/* BPM LIQUID PULSE */

pulseBpm() {

    if (!this.bpmReadout) return;

    this.bpmReadout.classList.remove(
        "tc-bpm-pulse"
    );

    void this.bpmReadout.offsetWidth;

    this.bpmReadout.classList.add(
        "tc-bpm-pulse"
    );

}


/* TAP FEEDBACK */

updateTapFeedback() {

    this.pulseBpm();

}


resetTapFeedback() {

    this.bpmReadout?.classList.remove(
        "tc-bpm-pulse"
    );

}


/* LIQUID SPRING — PRESS */

pressTapSurface() {

    if (
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
    ) return;

    this.tapSpring?.setTarget(
        0.82,
        0.82,
        550,
        44
    );

}


/* LIQUID SPRING — RELEASE */

releaseTapSurface() {

    if (
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
    ) {

        this.tapSpring?.reset(1, 1);

        return;
    }

    this.tapSpring?.setTarget(
        1,
        1,
        170,
        21
    );

}

       
    /* 5. Copy */

    async copyValue(value) {

        try {

            await navigator.clipboard.writeText(value);

            this.status.textContent =
                `${value} copied`;

        } catch (error) {

            console.warn(
                "BACKSTAGE Clipboard Error:",
                error
            );

        }

    }


    /* 6. Value Markup */

    valueMarkup(label, rawValue) {

        const copyValue = this.format(rawValue);

        return `
            <span class="tc-value-wrap">

                <span>${label}</span>

                <button
                    type="button"
                    class="tc-copy"
                    data-tc-copy="${copyValue}"
                    aria-label="Copy ${copyValue}"
                    title="Copy value"
                >

                    <svg viewBox="0 0 24 24" aria-hidden="true">

                        <rect
                            x="8"
                            y="8"
                            width="12"
                            height="12"
                            rx="2"
                        />

                        <path d="
                            M16 8V5
                            a2 2 0 0 0-2-2H5
                            a2 2 0 0 0-2 2v9
                            a2 2 0 0 0 2 2h3
                        "/>

                    </svg>

                </button>

            </span>
        `;

    }


    /* 7. Delay Calculator */

    renderDelay() {

        const body = this.root.querySelector("#tcDelayRows");

        if (!body) return;

        const beat = 60000 / this.bpm;

        const notes = [1, 2, 4, 8, 16, 32];

        body.innerHTML = notes.map(denominator => {

            const normal = beat * (4 / denominator);

            const dotted = normal * 1.5;

            const triplet = normal * (2 / 3);

            const cell = value => {

                const label =
                    `${this.format(value)} ms / ${this.format(1000 / value)} Hz`;

                return `
                    <td>
                        ${this.valueMarkup(label, value)}
                    </td>
                `;

            };

            return `
                <tr>

                    <th scope="row">1/${denominator}</th>

                    ${cell(normal)}
                    ${cell(dotted)}
                    ${cell(triplet)}

                </tr>
            `;

        }).join("");

    }


    /* 8. Reverb Calculator */

    renderReverb() {

        const body = this.root.querySelector("#tcReverbRows");

        if (!body) return;

        const beat = 60000 / this.bpm;

        const presets = [

            {
                name: "Hall",
                size: "2 Bars",
                beats: 8,
                preDelay: 1 / 64
            },

            {
                name: "Large Room",
                size: "1 Bar",
                beats: 4,
                preDelay: 1 / 64
            },

            {
                name: "Small Room",
                size: "1/2 Note",
                beats: 2,
                preDelay: 1 / 64
            },

            {
                name: "Tight Ambience",
                size: "1/4 Note",
                beats: 1,
                preDelay: 1 / 128
            }

        ];

        body.innerHTML = presets.map(preset => {

            const total = beat * preset.beats;

            const preDelay =
                total * preset.preDelay;

            const decay =
                total - preDelay;

            return `
                <tr>

                    <th scope="row">

                        <span class="tc-preset-name">
                            ${preset.name}
                        </span>

                        <span class="tc-preset-size">
                            ${preset.size}
                        </span>

                    </th>

                    <td>
                        ${this.valueMarkup(
                            `${this.format(preDelay)} ms`,
                            preDelay
                        )}
                    </td>

                    <td>
                        ${this.valueMarkup(
                            `${this.format(decay)} ms`,
                            decay
                        )}
                    </td>

                    <td>
                        ${this.valueMarkup(
                            `${this.format(total)} ms`,
                            total
                        )}
                    </td>

                </tr>
            `;

        }).join("");

    }


    /* 9. Render */

    render() {

        if (!this.initialized && !this.bpmInput) {
            return;
        }

        const bpmLabel =
            this.root.querySelector("#tcBpmLabel");

        if (bpmLabel) {

            bpmLabel.textContent = `${this.bpm} BPM`;

        }

        this.renderDelay();

        this.renderReverb();

    }


    /* 10. Cleanup */

    destroy() {

        this.abortController?.abort();
       this.tapSpring?.destroy();
this.tapSpring = null;

        clearTimeout(this.tapResetTimer);

        this.tapTimes = [];

        this.initialized = false;

        console.log("BACKSTAGE Time Calculator: Destroyed");

    }

}

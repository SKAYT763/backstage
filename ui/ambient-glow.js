
/* ========================================
   BACKSTAGE by SKAYT
   Deep Glass 1.0
   Signature Mobile Audio Visualization
   ======================================== */

export class AmbientGlowUI {

    /* 1. Constructor */

    constructor(engine, miniPlayer) {

        this.engine = engine;
        this.miniPlayer = miniPlayer;
        this.controller = miniPlayer.controller;

        this.host = document.querySelector(
            ".workspace-sidebar"
        );

        this.layer = null;
        this.context = null;

        this.mobile = window.matchMedia(
            "(max-width: 768px)"
        );

        this.motion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        this.frameId = null;
        this.lastFrame = null;
        this.lastBuffer = null;

        this.energy = 0;
        this.bass = 0;
        this.mid = 0;
        this.high = 0;

        this.bassAverage = 0;
        this.bassInitialized = false;
        this.beatPulse = 0;

        this.segmentCount = 64;

        this.segments = new Float32Array(
            this.segmentCount
        );

        this.deepEnergy = new Float32Array(8);

        this.referencePeak = .65;

        this.accent = "";
        this.lightSprite = null;
        this.accentSprite = null;

        this.initialized = false;

        this.abortController = null;
        this.observer = null;
        this.unsubscribe = null;

        this.update = this.update.bind(this);
        this.frame = this.frame.bind(this);

    }


    /* 2. Initialization */

    init() {

        if (this.initialized || !this.host) return;

        this.layer = document.createElement("canvas");

        this.layer.className =
            "mobile-ambient-glow";

        this.layer.setAttribute(
            "aria-hidden", "true"
        );

        this.layer.hidden = true;

        this.context =
            this.layer.getContext("2d");

        if (!this.context) {

            this.layer = null;
            return;

        }

        this.host.prepend(this.layer);

        this.initialized = true;

        this.abortController =
            new AbortController();

        const options = {
            signal: this.abortController.signal
        };

        this.mobile.addEventListener(
            "change", this.update, options
        );

        this.motion.addEventListener(
            "change", this.update, options
        );

        document.addEventListener(
            "visibilitychange",
            this.update,
            options
        );

        this.observer = new MutationObserver(
            this.update
        );

        this.observer.observe(
            this.miniPlayer.reveal,
            {
                attributes: true,
                attributeFilter: ["hidden"]
            }
        );

        this.observer.observe(
            document.documentElement,
            {
                attributes: true,
                attributeFilter: [
                    "data-glass-performance",
                    "data-interface",
                    "style",
                    "class"
                ]
            }
        );

        this.unsubscribe =
            this.controller.subscribe(
                this.update
            );

        this.update();

    }


    /* 3. Rendering Permissions */

    canRender(state) {

        const settings =
            document.documentElement.dataset;

        return Boolean(

            this.initialized &&

            this.mobile.matches &&

            !this.motion.matches &&

            !document.hidden &&

            !this.miniPlayer.reveal.hidden &&

            this.host.contains(
                this.miniPlayer.reveal
            ) &&

            settings.glassPerformance !== "lite" &&

            settings.interface === "glass" &&

            state.available &&

            state.ready &&

            this.engine.hasAudio()

        );

    }

    isActive(state) {

        const audio =
            this.controller.engine.audio;

        return Boolean(

            state.playing &&

            !state.muted &&

            state.volume > 0 &&

            !audio.seeking &&

            audio.readyState >= 2

        );

    }

    hasEnergy() {

        return this.energy > .002;

    }


    /* 4. Lifecycle Synchronization */

    update() {

        if (!this.initialized) return;

        const state =
            this.controller.getState();

        if (this.engine.buffer !== this.lastBuffer) {

            this.stop();

            this.lastBuffer =
                this.engine.buffer;

            this.reset();

        }

        if (!this.canRender(state)) {

            this.stop();
            this.reset();

            return;

        }

        if (
            this.isActive(state) ||
            this.hasEnergy()
        ) {

            this.updatePalette();
            this.start();

        } else {

            this.stop();
            this.reset();

        }

    }


    /* 5. Animation Lifecycle */

    start() {

        if (this.frameId !== null) return;

        this.layer.hidden = false;

        this.lastFrame = null;

        this.frameId =
            requestAnimationFrame(this.frame);

    }

    stop() {

        if (this.frameId !== null) {

            cancelAnimationFrame(this.frameId);

        }

        this.frameId = null;
        this.lastFrame = null;

    }

    frame(now) {

        this.frameId = null;

        const state =
            this.controller.getState();

        if (!this.canRender(state)) {

            this.stop();
            this.reset();

            return;

        }

        try {

            const delta =
                this.lastFrame === null
                    ? 1000 / 60
                    : Math.min(
                        50,
                        now - this.lastFrame
                    );

            this.lastFrame = now;

            const active =
                this.isActive(state);

            const result = active
                ? this.engine.analyze(
                    state.currentTime
                )
                : null;

            this.smooth(
                result,
                state.volume,
                delta
            );

            if (!active && !this.hasEnergy()) {

                this.stop();
                this.reset();

                return;

            }

            this.render();

            this.frameId =
                requestAnimationFrame(this.frame);

        } catch (error) {

            this.stop();
            this.reset();

            console.warn(
                "BACKSTAGE Deep Glass:",
                error
            );

        }

    }


    /* 6. Audio Dynamics */

    clamp(value) {

        return Number.isFinite(value)
            ? Math.max(0, Math.min(1, value))
            : 0;

    }

    approach(current, target, delta, attack, release) {

        const duration =
            target > current
                ? attack
                : release;

        return current +

            (target - current) *

            (1 - Math.exp(-delta / duration));

    }

    smooth(result, volume, delta) {

        const gain =
            Math.sqrt(this.clamp(volume));

        const energy = result
            ? this.clamp(
                (result.energy - .03) / .85
            ) * gain
            : 0;

        const rawBass = result
            ? this.clamp(result.bass)
            : 0;

        const bass = rawBass * gain;

        const mid = result
            ? this.clamp(result.mid) * gain
            : 0;

        const high = result
            ? this.clamp(result.high) * gain
            : 0;

        this.energy = this.approach(
            this.energy, energy,
            delta, 55, 240
        );

        this.bass = this.approach(
            this.bass, bass,
            delta, 45, 190
        );

        this.mid = this.approach(
            this.mid, mid,
            delta, 100, 240
        );

        this.high = this.approach(
            this.high, high,
            delta, 45, 170
        );


        /* Bass Transient Detection */

        if (result) {

            if (!this.bassInitialized) {

                this.bassAverage = rawBass;
                this.bassInitialized = true;

            }

            const transient = this.clamp(

                (rawBass - this.bassAverage)
                * 4

            );

            this.bassAverage = this.approach(
                this.bassAverage,
                rawBass,
                delta,
                240,
                240
            );

            this.beatPulse = Math.max(

                transient,

                this.beatPulse *
                Math.exp(-delta / 150)

            );

        } else {

            this.beatPulse *=
                Math.exp(-delta / 150);

            this.bassInitialized = false;

        }


        /* Adaptive Frequency Reference */

        let peak = 0;

        if (result?.segments) {

            for (
                let i = 0;
                i < this.segmentCount;
                i++
            ) {

                peak = Math.max(
                    peak,
                    this.clamp(result.segments[i])
                );

            }

        }

        this.referencePeak = this.approach(

            this.referencePeak,

            Math.max(.35, peak),

            delta,

            120,

            1800

        );


        /* Independent Frequency Smoothing */

        for (
            let i = 0;
            i < this.segmentCount;
            i++
        ) {

            let target = 0;

            if (result?.segments) {

                const left =
                    Math.max(0, i - 1);

                const right =
                    Math.min(
                        this.segmentCount - 1,
                        i + 1
                    );

                const spatial =

                    this.clamp(
                        result.segments[left]
                    ) * .2 +

                    this.clamp(
                        result.segments[i]
                    ) * .6 +

                    this.clamp(
                        result.segments[right]
                    ) * .2;

                target = Math.pow(

                    this.clamp(
                        spatial /
                        this.referencePeak
                    ),

                    1.3

                );

            }

            this.segments[i] = this.approach(

                this.segments[i],

                target,

                delta,

                65,

                210

            );

        }


        /* Slow Deep Layer */

        for (let i = 0; i < 8; i++) {

            const index = Math.round(

                i * 19 / 7

            );

            const target = result
                ? this.segments[index] * .4
                    + this.bass * .6
                : 0;

            this.deepEnergy[i] = this.approach(

                this.deepEnergy[i],

                target,

                delta,

                160,

                380

            );

        }

    }


    /* 7. Theme Palette & Light Sprites */

    updatePalette() {

        const accent = getComputedStyle(
            this.host
        ).getPropertyValue(
            "--accent"
        ).trim() || "#A78BFA";

        if (
            accent === this.accent &&
            this.accentSprite &&
            this.lightSprite
        ) return;

        this.accent = accent;

        this.accentSprite =
            this.createSprite(accent, false);

        this.lightSprite =
            this.createSprite(accent, true);

    }

    createSprite(color, light) {

        const sprite =
            document.createElement("canvas");

        sprite.width = 128;
        sprite.height = 128;

        const context =
            sprite.getContext("2d");

        const gradient =
            context.createRadialGradient(
                64, 64, 0,
                64, 64, 64
            );

        gradient.addColorStop(0, color);
        gradient.addColorStop(1, color);

        context.fillStyle = gradient;

        context.fillRect(0, 0, 128, 128);

        if (light) {

            context.fillStyle =
                "rgba(255,255,255,.32)";

            context.fillRect(
                0, 0, 128, 128
            );

        }

        context.globalCompositeOperation =
            "destination-in";

        const mask =
            context.createRadialGradient(
                64, 64, 0,
                64, 64, 64
            );

        mask.addColorStop(
            0, "rgba(0,0,0,1)"
        );

        mask.addColorStop(
            .32, "rgba(0,0,0,.55)"
        );

        mask.addColorStop(
            .7, "rgba(0,0,0,.12)"
        );

        mask.addColorStop(
            1, "rgba(0,0,0,0)"
        );

        context.fillStyle = mask;

        context.fillRect(
            0, 0, 128, 128
        );

        return sprite;

    }


    /* 8. Canvas Resolution */

    resizeCanvas() {

        const width =
            this.layer.clientWidth;

        const height =
            this.layer.clientHeight;

        if (!width || !height) return null;

        const ratio = Math.min(

            window.devicePixelRatio || 1,

            1.5

        );

        const pixelWidth = Math.max(
            1,
            Math.round(width * ratio)
        );

        const pixelHeight = Math.max(
            1,
            Math.round(height * ratio)
        );

        if (
            this.layer.width !== pixelWidth ||
            this.layer.height !== pixelHeight
        ) {

            this.layer.width = pixelWidth;
            this.layer.height = pixelHeight;

        }

        this.context.setTransform(

            pixelWidth / width,
            0,
            0,
            pixelHeight / height,
            0,
            0

        );

        return { width, height };

    }


    /* 9. Soft Light Primitive */

    drawGlow(x, y, rx, ry, alpha, angle = 0, light = false) {

        if (alpha < .001) return;

        const context = this.context;

        const sprite = light
            ? this.lightSprite
            : this.accentSprite;

        if (!sprite) return;

        context.save();

        context.translate(x, y);
        context.rotate(angle);

        context.globalAlpha =
            this.clamp(alpha);

        context.drawImage(

            sprite,

            -rx,

            -ry,

            rx * 2,

            ry * 2

        );

        context.restore();

    }


    /* 10. Deep Glass Renderer */

    render() {

        const size = this.resizeCanvas();

        if (!size) return;

        const { width, height } = size;

        const context = this.context;

        context.clearRect(
            0, 0, width, height
        );

        const scale = width / 345;

        const e = this.energy;

        const beat =
            this.beatPulse * .65;

        const strength = 1;


        /* Layer A — Deep Light */

        for (let i = 0; i < 8; i++) {

            const v =
                this.deepEnergy[i];

            this.drawGlow(

                width * (i + .5) / 8,

                24 + Math.sin(i * 1.8) * 12,

                (28 + e * (
                    v * 12 + beat * 14
                )) * scale,

                20 + e * (
                    v * 17 + beat * 16
                ),

                e * strength * (
                    v * .075 + beat * .065
                ),

                Math.sin(i) * .35

            );

        }


        /* Layer B — Silk Light */

        for (let i = 0; i < 24; i++) {

            const index = Math.round(

                i * (this.segmentCount - 1) / 23

            );

            const v =
                this.segments[index];

            this.drawGlow(

                width * (i + .5) / 24,

                5,

                (7 + v * 6) * scale,

                17 + e * (
                    v * 39 + beat * 13
                ),

                e * strength * (
                    v * .105 + beat * .045
                ),

                Math.sin(i * .8) * .12,

                i % 5 === 0

            );

        }


        /* Layer C — Glass Reflection */

        for (let i = 0; i < 28; i++) {

            const index = Math.round(

                i * (this.segmentCount - 1) / 27

            );

            const v =
                this.segments[index];

            this.drawGlow(

                width * (i + .5) / 28,

                0,

                13 * scale,

                4 + e * (
                    v * 3 + beat * 6
                ),

                e * strength * (
                    v * .06 + beat * .08
                ),

                0,

                true

            );

        }

    }


    /* 11. Reset */

    reset() {

        this.energy = 0;
        this.bass = 0;
        this.mid = 0;
        this.high = 0;

        this.bassAverage = 0;
        this.bassInitialized = false;
        this.beatPulse = 0;

        this.referencePeak = .65;

        this.segments.fill(0);
        this.deepEnergy.fill(0);

        if (this.layer && this.context) {

            this.context.setTransform(
                1, 0, 0, 1, 0, 0
            );

            this.context.clearRect(

                0,
                0,
                this.layer.width,
                this.layer.height

            );

            this.layer.hidden = true;

        }

    }


    /* 12. Cleanup */

    destroy() {

        this.stop();
        this.reset();

        this.abortController?.abort();
        this.observer?.disconnect();
        this.unsubscribe?.();

        this.layer?.remove();

        this.layer = null;
        this.context = null;

        this.accentSprite = null;
        this.lightSprite = null;
        this.accent = "";

        this.abortController = null;
        this.observer = null;
        this.unsubscribe = null;

        this.lastBuffer = null;

        this.initialized = false;

    }

}

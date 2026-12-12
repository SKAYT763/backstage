
/* ========================================
   BACKSTAGE by SKAYT
   Spectrum UI 1.0
   Rounded Orbital Renderer
   ======================================== */

export class SpectrumUI {

    /* 1. Constructor */

    constructor(engine, miniPlayer) {

        this.engine = engine;
        this.miniPlayer = miniPlayer;
        this.controller = miniPlayer.controller;

        this.canvas = miniPlayer.radial;
        this.context = null;

        this.segmentCount = 64;

        this.values = new Float32Array(
            this.segmentCount
        );

this.attack = 18;
this.release = 85;

        this.frameId = null;
        this.lastFrame = null;

        this.lastTrack = null;
        this.lastBuffer = null;

        this.initialized = false;

        this.abortController = null;
        this.unsubscribe = null;
        this.observer = null;

        this.desktop = window.matchMedia(
            "(min-width: 769px)"
        );

        this.motion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        this.update = this.update.bind(this);
        this.frame = this.frame.bind(this);

    }


    /* 2. Initialization */

    init() {

        if (this.initialized) return;

        this.context =
            this.canvas.getContext("2d");

        if (!this.context) return;

        this.initialized = true;

        this.abortController =
            new AbortController();

        const options = {

            signal: this.abortController.signal

        };

        this.desktop.addEventListener(
            "change",
            this.update,
            options
        );

        this.motion.addEventListener(
            "change",
            this.update,
            options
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
                    "data-interface"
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

        return Boolean(

            this.initialized &&

            this.desktop.matches &&

            !this.motion.matches &&

            !document.hidden &&

            !this.miniPlayer.reveal.hidden &&

            document.documentElement
                .dataset.glassPerformance !== "lite" &&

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

        return this.values.some(
            value => value > .002
        );

    }


    /* 4. Lifecycle Synchronization */

    update() {

        if (!this.initialized) return;

        const state =
            this.controller.getState();

        if (

            state.track !== this.lastTrack ||

            this.engine.buffer !== this.lastBuffer

        ) {

            this.lastTrack = state.track;
            this.lastBuffer = this.engine.buffer;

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

            this.start();

        } else {

            this.stop();
            this.reset();

        }

    }


    /* 5. Animation Lifecycle */

    start() {

        if (this.frameId !== null) return;

        this.canvas.hidden = false;

        this.lastFrame = null;

        this.frameId =
            requestAnimationFrame(this.frame);

    }

    stop() {

        if (this.frameId !== null) {

            cancelAnimationFrame(
                this.frameId
            );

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

            this.draw();

            this.frameId =
                requestAnimationFrame(
                    this.frame
                );

        } catch (error) {

            this.stop();
            this.reset();

            console.warn(
                "BACKSTAGE Spectrum UI:",
                error
            );

        }

    }


    /* 6. Attack & Release */

smooth(result, volume, delta) {

    for (
        let i = 0;
        i < this.segmentCount;
        i++
    ) {

        const raw = result

            ? result.segments[i]

            : 0;

        /* Dynamic Noise Gate */

        const gated = Math.max(

            0,

            Math.min(
                1,
                (raw - .32) / .68
            )

        );

        /* Dynamic Contrast */

        const target =

            Math.pow(gated, 2.2) *

            Math.sqrt(volume);

        const current = this.values[i];

        const duration =

            target > current

                ? this.attack

                : this.release;

        const factor =

            1 - Math.exp(
                -delta / duration
            );

        this.values[i] =

            current +

            (target - current) * factor;

    }

}


    /* 7. Canvas Resolution */

    resizeCanvas() {

        const width =
            this.canvas.clientWidth;

        const height =
            this.canvas.clientHeight;

        if (!width || !height) {

            return null;

        }

        const ratio = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        const pixelWidth =
            Math.round(width * ratio);

        const pixelHeight =
            Math.round(height * ratio);

        if (

            this.canvas.width !== pixelWidth ||

            this.canvas.height !== pixelHeight

        ) {

            this.canvas.width = pixelWidth;
            this.canvas.height = pixelHeight;

        }

        this.context.setTransform(
            ratio, 0,
            0, ratio,
            0, 0
        );

        return { width, height };

    }


    /* 8. Rounded Orbital Renderer */

    draw() {

        const size = this.resizeCanvas();

        if (!size) return;

        const ctx = this.context;

        const { width, height } = size;

        ctx.clearRect(
            0, 0,
            width, height
        );

        const centerX = width / 2;
        const centerY = height / 2;

        const scale =
            Math.min(width, height) / 52;

        const innerRadius = 16 * scale;

const maxLength = 9 * scale;

        const accent = getComputedStyle(
            this.miniPlayer.play
        ).color;

        ctx.strokeStyle = accent;

        ctx.lineWidth = .85 * scale;

        ctx.lineCap = "round";

        for (
            let i = 0;
            i < this.segmentCount;
            i++
        ) {

            const value = this.values[i];

            if (value < .002) continue;

            const angle =

                i * Math.PI * 2 /
                this.segmentCount -

                Math.PI / 2;

            const length =

    (.3 + value * 8.7) * scale;

            const outerRadius =

                innerRadius +

                Math.min(
                    maxLength,
                    length
                );

            const cos = Math.cos(angle);
            const sin = Math.sin(angle);

            ctx.globalAlpha =

    Math.min(
        1,
        value * 3
    );

            ctx.beginPath();

            ctx.moveTo(

                centerX + cos * innerRadius,

                centerY + sin * innerRadius

            );

            ctx.lineTo(

                centerX + cos * outerRadius,

                centerY + sin * outerRadius

            );

            ctx.stroke();

        }

        ctx.globalAlpha = 1;

    }


    /* 9. Reset */

    reset() {

        this.values.fill(0);

        if (this.context) {

            this.context.setTransform(
                1, 0,
                0, 1,
                0, 0
            );

            this.context.clearRect(

                0, 0,

                this.canvas.width,

                this.canvas.height

            );

        }

        this.canvas.hidden = true;

    }


    /* 10. Cleanup */

    destroy() {

        this.stop();
        this.reset();

        this.abortController?.abort();
        this.observer?.disconnect();
        this.unsubscribe?.();

        this.abortController = null;
        this.observer = null;
        this.unsubscribe = null;

        this.lastTrack = null;
        this.lastBuffer = null;

        this.initialized = false;

    }

}

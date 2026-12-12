
/* ========================================
   BACKSTAGE by SKAYT
   Real Waveform Engine 1.0
   ======================================== */


/* 1. Peak Extraction */

export function extractPeaks(buffer, resolution = 2048) {

    const count = Math.min(
        buffer.length,
        Math.max(1, Math.floor(resolution))
    );

    const peaks = new Float32Array(count);

    for (let channel = 0;
         channel < buffer.numberOfChannels;
         channel++) {

        const samples = buffer.getChannelData(channel);

        for (let i = 0; i < count; i++) {

            const start = Math.floor(
                i * samples.length / count
            );

            const end = Math.floor(
                (i + 1) * samples.length / count
            );

            let peak = peaks[i];

            for (let j = start; j < end; j++) {

                const value = Math.abs(samples[j]);

                if (value > peak) {
                    peak = value;
                }

            }

            peaks[i] = peak;

        }

    }

    return peaks;

}


/* 2. Waveform Controller */

export class WaveformUI {

    constructor(engine, root = document) {

        this.engine = engine;

        this.canvas = root.querySelector("#waveform");

        this.timeline = root.querySelector(
            ".player-timeline"
        );

        this.seek = root.querySelector("#playerSeek");

        this.ctx = this.canvas.getContext("2d");

        this.peaks = null;

        this.progress = 0;

        this.frame = null;

        this.pointerId = null;

        this.abortController = new AbortController();

        const options = {
            signal: this.abortController.signal
        };


        /* Responsive Rendering */

        this.resizeObserver = new ResizeObserver(
            () => this.scheduleDraw()
        );

        this.resizeObserver.observe(this.timeline);


        /* Theme Integration */

        this.themeObserver = new MutationObserver(
            () => this.scheduleDraw()
        );

        this.themeObserver.observe(
            document.documentElement,
            { attributes: true }
        );


        /* Playback Synchronization */

        this.unsubscribe = this.engine.subscribe(
            state => {

                this.progress = state.progress;

                this.scheduleDraw();

            }
        );


        /* Pointer Interaction */

        this.canvas.addEventListener(
            "pointerdown",
            event => this.handlePointerDown(event),
            options
        );

        this.canvas.addEventListener(
            "pointermove",
            event => {

                if (event.pointerId === this.pointerId) {
                    this.seekFromPointer(event);
                }

            },
            options
        );

        [
            "pointerup",
            "pointercancel",
            "lostpointercapture"
        ].forEach(type => {

            this.canvas.addEventListener(
                type,
                event => {

                    if (event.pointerId === this.pointerId) {
                        this.pointerId = null;
                    }

                },
                options
            );

        });


        /* Visibility */

        document.addEventListener(
            "visibilitychange",
            () => this.scheduleDraw(),
            options
        );

    }


    /* 3. Load Waveform */

    load(buffer) {

        this.clear();

        if (!this.ctx || !buffer || !buffer.length) {
            return false;
        }

        this.peaks = extractPeaks(buffer);

        this.progress = this.engine.getState().progress;

        this.canvas.hidden = false;

        this.timeline.classList.add(
            "has-waveform"
        );

        this.scheduleDraw();

        return true;

    }


    /* 4. Schedule Rendering */

    scheduleDraw() {

        if (
            !this.peaks ||
            this.frame !== null ||
            document.hidden
        ) {
            return;
        }

        this.frame = requestAnimationFrame(() => {

            this.frame = null;

            this.draw();

        });

    }


    /* 5. Canvas Rendering */

    draw() {

        if (!this.peaks || !this.ctx) {
            return;
        }

        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        if (width <= 0 || height <= 0) {
            return;
        }

        const dpr = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        const pixelWidth = Math.round(width * dpr);
        const pixelHeight = Math.round(height * dpr);

        if (
            this.canvas.width !== pixelWidth ||
            this.canvas.height !== pixelHeight
        ) {

            this.canvas.width = pixelWidth;
            this.canvas.height = pixelHeight;

        }

        const ctx = this.ctx;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        ctx.clearRect(0, 0, width, height);


        /* Theme Colors */

        const styles = getComputedStyle(this.canvas);

        const accent = styles.getPropertyValue(
            "--accent"
        ).trim() || "#A78BFA";

        const muted = styles.getPropertyValue(
            "--muted"
        ).trim() || "#92929F";


        /* Adaptive Bar Density */

        const count = Math.min(
            this.peaks.length,
            Math.max(1, Math.floor(width / 4))
        );

        const step = width / count;

        const barWidth = Math.max(
            1,
            step * 0.62
        );

        const progressX = width * this.progress;


        /* Draw Real Audio Peaks */

        for (let i = 0; i < count; i++) {

            const start = Math.floor(
                i * this.peaks.length / count
            );

            const end = Math.floor(
                (i + 1) * this.peaks.length / count
            );

            let peak = 0;

            for (let j = start; j < end; j++) {

                peak = Math.max(
                    peak,
                    this.peaks[j]
                );

            }

            const amplitude = Math.min(1, peak);

            const barHeight = Math.max(
                2,
                amplitude * (height - 8)
            );

            const x = i * step + (step - barWidth) / 2;

            const y = (height - barHeight) / 2;

            ctx.fillStyle = muted;
            ctx.globalAlpha = 0.32;

            this.drawBar(
                x, y, barWidth, barHeight
            );

            if (progressX > x) {

                ctx.save();

                ctx.beginPath();

                ctx.rect(
                    x,
                    0,
                    Math.min(barWidth, progressX - x),
                    height
                );

                ctx.clip();

                ctx.fillStyle = accent;
                ctx.globalAlpha = 1;

                this.drawBar(
                    x, y, barWidth, barHeight
                );

                ctx.restore();

            }

        }

        ctx.globalAlpha = 1;


        /* Playback Cursor */

        if (this.progress > 0) {

            const x = Math.min(
                width - 0.5,
                progressX
            );

            ctx.fillStyle = accent;

            ctx.fillRect(
                x - 0.5,
                2,
                1,
                height - 4
            );

        }

    }


    /* 6. Rounded Bars */

    drawBar(x, y, width, height) {

        const ctx = this.ctx;

        if (typeof ctx.roundRect === "function") {

            ctx.beginPath();

            ctx.roundRect(
                x,
                y,
                width,
                height,
                Math.min(width / 2, height / 2)
            );

            ctx.fill();

        } else {

            ctx.fillRect(x, y, width, height);

        }

    }


    /* 7. Waveform Seeking */

    handlePointerDown(event) {

        if (
            !this.peaks ||
            !this.engine.getState().ready ||
            event.button !== 0 ||
            !event.isPrimary
        ) {
            return;
        }

        this.pointerId = event.pointerId;

        this.canvas.setPointerCapture(
            event.pointerId
        );

        this.seek.focus({
            preventScroll: true
        });

        this.seekFromPointer(event);

    }

    seekFromPointer(event) {

        const rect = this.canvas.getBoundingClientRect();

        if (rect.width <= 0) {
            return;
        }

        const progress = Math.max(
            0,
            Math.min(
                1,
                (event.clientX - rect.left) / rect.width
            )
        );

        this.engine.seekProgress(progress);

    }


    /* 8. Reset */

    clear() {

        if (this.frame !== null) {

            cancelAnimationFrame(this.frame);

            this.frame = null;

        }

        if (
            this.pointerId !== null &&
            this.canvas.hasPointerCapture(this.pointerId)
        ) {

            this.canvas.releasePointerCapture(
                this.pointerId
            );

        }

        this.pointerId = null;

        this.peaks = null;

        this.progress = 0;

        this.canvas.hidden = true;

        this.timeline.classList.remove(
            "has-waveform"
        );

        this.ctx?.clearRect(
            0,
            0,
            this.canvas.width,
            this.canvas.height
        );

    }


    /* 9. Cleanup */

    destroy() {

        this.clear();

        this.unsubscribe?.();

        this.resizeObserver.disconnect();

        this.themeObserver.disconnect();

        this.abortController.abort();

    }

}

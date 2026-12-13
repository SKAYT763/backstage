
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

   
/* Orbital Spring Physics */

this.velocities = new Float32Array(
    this.segmentCount
);

this.stiffness = 650;

this.damping = 38;

this.physicsStep = .004;


this.attack = 25;
this.release = 100;

       
       /* Adaptive Spectrum Dynamics */

this.referencePeak = .65;

this.orbitEnergy = 0;
       

       /* Contained Orbital Dynamics V2 */

this.bassAverage = 0;
this.bassInitialized = false;
this.beatPulse = 0;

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

    return (

        this.orbitEnergy > .002 ||

        this.values.some(
            value => value > .002
        ) ||

        this.velocities.some(
            value => Math.abs(value) > .01
        )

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


    /* 6. Adaptive Attack & Release */

integrateSpring(index, target, delta) {

    let position = this.values[index];

    let velocity = this.velocities[index];

    const duration = Math.min(
        .05,
        Math.max(0, delta / 1000)
    );

    const steps = Math.max(

        1,

        Math.ceil(
            duration / this.physicsStep
        )

    );

    const dt = duration / steps;

    for (let step = 0; step < steps; step++) {

        const force =

            this.stiffness *
            (target - position);

        const resistance =

            this.damping * velocity;

        const acceleration =

            force - resistance;

        velocity += acceleration * dt;

        position += velocity * dt;

        if (position < 0) {

            position = 0;

            velocity = Math.max(
                0,
                velocity
            );

        }

        if (position > 1) {

            position = 1;

            velocity = Math.min(
                0,
                velocity
            );

        }

    }

    this.values[index] = position;

    this.velocities[index] = velocity;

}
   
smooth(result, volume, delta) {

    const clamp = value =>
        Math.max(0, Math.min(1, value));

    const peak = result
        ? Math.max(...result.segments)
        : 0;

    /* Adaptive Sensitivity */

    if (result) {

        const reference = Math.max(.35, peak);

        const duration =
            reference > this.referencePeak
                ? 120
                : 1800;

        this.referencePeak +=
            (reference - this.referencePeak) *
            (1 - Math.exp(-delta / duration));

    }

    /* Global Energy */

    const gain = Math.sqrt(clamp(volume));

    const energy = result
        ? clamp((result.energy - .03) / .85) * gain
        : 0;

    this.orbitEnergy +=
        (energy - this.orbitEnergy) *
        (1 - Math.exp(
            -delta / (
                energy > this.orbitEnergy
                    ? 20
                    : 140
            )
        ));

    /* Bass Transient Response */

    if (result) {

        const bass = clamp(result.bass);

        if (!this.bassInitialized) {

            this.bassAverage = bass;
            this.bassInitialized = true;

        }

        const transient = clamp(
            (bass - this.bassAverage) * 4
        );

        this.bassAverage +=
            (bass - this.bassAverage) *
            (1 - Math.exp(-delta / 220));

        this.beatPulse = Math.max(
            transient,
            this.beatPulse *
            Math.exp(-delta / 110)
        );

    } else {

        this.beatPulse *=
            Math.exp(-delta / 110);

        this.bassInitialized = false;

    }

    /* Spatial Segment Dynamics */

    const count = this.segmentCount;

    for (let i = 0; i < count; i++) {

        let target = 0;

        if (result) {

            const segments = result.segments;

            const previous =
                segments[(i + count - 1) % count];

            const current = segments[i];

            const next =
                segments[(i + 1) % count];

            const spatial =

                previous * .2 +

                current * .6 +

                next * .2;

            const normalized = clamp(
                spatial / this.referencePeak
            );

            const frequency =
                Math.pow(normalized, .8);

            target = clamp(

                frequency *
                Math.sqrt(energy) +

                frequency *
                this.beatPulse * .35 * gain

            );

        }

        this.integrateSpring(
            i,
            target,
            delta
        );

    }

}


        /* Global Energy Envelope */

        const targetEnergy = result

            ? Math.max(
                0,
                Math.min(
                    1,
                    (result.energy - .08) / .82
                )
            ) * Math.sqrt(volume)

            : 0;

        const energyDuration =

            targetEnergy > this.orbitEnergy

                ? 25

                : 100;

        this.orbitEnergy +=

            (targetEnergy - this.orbitEnergy) *

            (1 - Math.exp(
                -delta / energyDuration
            ));

        /* Individual Segment Dynamics */

        for (
            let i = 0;
            i < this.segmentCount;
            i++
        ) {

            const raw = result

                ? result.segments[i]

                : 0;

            const normalized = Math.max(

                0,

                Math.min(
                    1,
                    raw / this.referencePeak
                )

            );

            const target =

                Math.pow(normalized, 1.2) *

                targetEnergy;

            this.integrateSpring(
    i,
    target,
    delta
);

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

    
    /* 8. Adaptive Orbital Renderer */

draw() {

    const size = this.resizeCanvas();

    if (!size) return;

    const ctx = this.context;

    const { width, height } = size;

    ctx.clearRect(0, 0, width, height);

    const centerX = width / 2;
    const centerY = height / 2;

    const scale =
        Math.min(width, height) / 52;

    /* Strict Orbital Boundaries */

    const innerRadius = 16 * scale;
    const outerLimit = 24.5 * scale;

    const maxLength =
        outerLimit - innerRadius;

    const accent = getComputedStyle(
        this.miniPlayer.play
    ).color;

    ctx.strokeStyle = accent;

    ctx.lineWidth = 1 * scale;

    ctx.lineCap = "round";

    /* Unified Orbit Opacity */

    ctx.globalAlpha = Math.min(
        1,
        this.orbitEnergy * 2.5
    );

    ctx.beginPath();

    for (
        let i = 0;
        i < this.segmentCount;
        i++
    ) {

        const value = this.values[i];

        const angle =

            i * Math.PI * 2 /
            this.segmentCount -

            Math.PI / 2;

        const length = Math.min(

            maxLength,

            (
                .5 * this.orbitEnergy +

                value * 8
            ) * scale

        );

        if (length < .02) continue;

        const outerRadius =
            innerRadius + length;

        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        ctx.moveTo(

            centerX + cos * innerRadius,

            centerY + sin * innerRadius

        );

        ctx.lineTo(

            centerX + cos * outerRadius,

            centerY + sin * outerRadius

        );

    }

    ctx.stroke();

    ctx.globalAlpha = 1;

}

   
    /* 9. Reset */

    reset() {

        this.values.fill(0);

       this.velocities.fill(0);
       
       this.referencePeak = .65;

this.orbitEnergy = 0;

       this.bassAverage = 0;
this.bassInitialized = false;
this.beatPulse = 0;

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

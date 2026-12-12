
/* ========================================
   BACKSTAGE by SKAYT
   Player UI Controller 1.0
   Studio Interface
   ======================================== */

export class PlayerUI {

    /* 1. Constructor */

    constructor(engine, root = document) {

        this.engine = engine;

        this.root = root.querySelector(
            "#signaturePlayer"
        );

        this.trackInfo =
            root.querySelector("#playerFileInfo");

        this.fileName =
            root.querySelector("#fileName");

        this.play =
            root.querySelector("#playerPlay");

        this.restart =
            root.querySelector("#playerRestart");

        this.loop =
            root.querySelector("#playerLoop");

        this.mute =
            root.querySelector("#playerMute");

        this.seek =
            root.querySelector("#playerSeek");

        this.volume =
            root.querySelector("#playerVolume");

        this.volumeValue =
            root.querySelector("#playerVolumeValue");

        this.currentTime =
            root.querySelector("#playerCurrentTime");

        this.duration =
            root.querySelector("#playerDuration");

        this.message =
            root.querySelector("#playerMessage");

        this.initialized = false;

        this.requestId = 0;

        this.abortController = null;

        this.unsubscribe = null;

    }


    /* 2. Initialization */

    init() {

        if (this.initialized) {
            return;
        }

        this.abortController =
            new AbortController();

        const options = {

            signal: this.abortController.signal

        };

        this.play.addEventListener(
            "click",
            () => this.togglePlayback(),
            options
        );

        this.restart.addEventListener(
            "click",
            () => this.engine.restart(),
            options
        );

        this.loop.addEventListener(
            "click",
            () => this.engine.toggleLoop(),
            options
        );

        this.mute.addEventListener(
            "click",
            () => this.engine.toggleMute(),
            options
        );

        this.seek.addEventListener(
            "input",
            () => {

                this.engine.seekProgress(
                    Number(this.seek.value) / 1000
                );

            },
            options
        );

        this.volume.addEventListener(
            "input",
            () => {

                this.engine.setVolume(
                    Number(this.volume.value) / 100
                );

            },
            options
        );

        this.unsubscribe =
            this.engine.subscribe(
                state => this.render(state)
            );

        this.root.classList.add("is-enhanced");

        this.engine.audio.controls = false;

        this.initialized = true;

    }


    /* 3. Track Information */

    setTrack(file) {

        this.requestId++;

        this.clearMessage();

        const extension = file.name
            .split(".")
            .pop()
            .toUpperCase();

        const title = file.name.replace(
            /\.[^.]+$/,
            ""
        );

        const size = (
            file.size / 1024 / 1024
        ).toFixed(2);

        this.fileName.textContent = title;

        this.fileName.title = title;

        this.trackInfo.textContent =
            `${extension} · ${size} МБ`;

        this.render(
            this.engine.getState()
        );

    }


    /* 4. Playback Request */

    async togglePlayback() {

        const requestId = ++this.requestId;

        this.clearMessage();

        try {

            await this.engine.togglePlayback();

        } catch (error) {

            if (requestId !== this.requestId) {
                return;
            }

            if (error.name === "AbortError") {
                return;
            }

            this.showMessage(
                "Не удалось начать воспроизведение."
            );

            console.warn(
                "BACKSTAGE Player Error:",
                error
            );

        }

    }


    /* 5. Time Formatting */

    formatTime(seconds) {

        if (
            !Number.isFinite(seconds) ||
            seconds < 0
        ) {

            return "0:00";

        }

        const total = Math.floor(seconds);

        const hours = Math.floor(total / 3600);

        const minutes = Math.floor(
            (total % 3600) / 60
        );

        const remainder = String(
            total % 60
        ).padStart(2, "0");

        if (hours > 0) {

            return `${hours}:${
                String(minutes).padStart(2, "0")
            }:${remainder}`;

        }

        return `${minutes}:${remainder}`;

    }


    /* 6. Render State */

    render(state) {

        const available =
            state.hasSource && !state.error;

        this.play.disabled = !available;

        this.restart.disabled = !state.ready;

        this.seek.disabled =
            !state.ready || state.duration <= 0;

        this.loop.disabled = !available;

        this.mute.disabled = !available;

        this.volume.disabled = !available;


        /* Playback Icon */

        this.play.querySelector(
            '[data-player-icon="play"]'
        ).hidden = state.playing;

        this.play.querySelector(
            '[data-player-icon="pause"]'
        ).hidden = !state.playing;

        this.play.setAttribute(
            "aria-label",
            state.playing
                ? "Пауза"
                : "Воспроизвести"
        );


        /* Timeline */

        this.seek.value = Math.round(
            state.progress * 1000
        );

        this.seek.style.setProperty(
            "--player-fill",
            `${state.progress * 100}%`
        );

        this.currentTime.textContent =
            this.formatTime(state.currentTime);

        this.duration.textContent =
            this.formatTime(state.duration);

        this.seek.setAttribute(
            "aria-valuetext",
            `${this.formatTime(state.currentTime)} / ${
                this.formatTime(state.duration)
            }`
        );


        /* Loop */

        this.loop.classList.toggle(
            "is-active",
            state.loop
        );

        this.loop.setAttribute(
            "aria-pressed",
            String(state.loop)
        );


        /* Volume */

        const volume = Math.round(
            state.volume * 100
        );

        this.volume.value = volume;

        this.volumeValue.textContent =
            `${volume}%`;

        this.volume.style.setProperty(
            "--player-fill",
            `${volume}%`
        );

        this.volume.setAttribute(
            "aria-valuetext",
            `${volume}%`
        );


        /* Mute */

        const silent =
            state.muted || state.volume === 0;

        this.mute.querySelector(
            '[data-player-icon="volume"]'
        ).hidden = silent;

        this.mute.querySelector(
            '[data-player-icon="muted"]'
        ).hidden = !silent;

        this.mute.classList.toggle(
            "is-active",
            state.muted
        );

        this.mute.setAttribute(
            "aria-pressed",
            String(state.muted)
        );

        this.mute.setAttribute(
            "aria-label",
            state.muted
                ? "Включить звук"
                : "Выключить звук"
        );

    }


    /* 7. Messages */

    showMessage(message) {

        this.message.textContent = message;

        this.message.hidden = false;

    }

    clearMessage() {

        this.message.textContent = "";

        this.message.hidden = true;

    }


    /* 8. Reset */

    reset() {

        this.requestId++;

        this.trackInfo.textContent = "";

        this.fileName.textContent = "";

        this.fileName.removeAttribute("title");

        this.clearMessage();

        this.render(
            this.engine.getState()
        );

    }


    /* 9. Cleanup */

    destroy() {

        this.requestId++;

        this.abortController?.abort();

        this.unsubscribe?.();

        this.root.classList.remove(
            "is-enhanced"
        );

        this.engine.audio.controls = true;

        this.initialized = false;

    }

}

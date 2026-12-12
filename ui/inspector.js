
/* ========================================
   BACKSTAGE by SKAYT
   Audio Inspector UI 1.0
   ======================================== */

export class InspectorUI {

    constructor(root = document) {

        this.panel = root.querySelector(
            "#audioInspectorPanel"
        );

        this.message = this.panel.querySelector(
            "#inspectorMessage"
        );

        this.content = this.panel.querySelector(
            "#inspectorContent"
        );

        this.details = this.panel.querySelector(
            ".inspector-details"
        );

        this.fields = new Map();

        this.panel.querySelectorAll(
            "[data-inspector-value]"
        ).forEach(element => {

            this.fields.set(
                element.dataset.inspectorValue,
                element
            );

        });

    }

    /* 1. STATE MANAGEMENT */

    setState(state, message = "") {

        this.panel.dataset.state = state;

        this.panel.setAttribute(
            "aria-busy",
            String(state === "analyzing")
        );

        this.message.textContent = message;

        this.message.hidden = message === "";

        this.content.hidden = state !== "ready";

    }

    clear() {

        this.fields.forEach(element => {
            element.textContent = "—";
        });

        this.details.open = false;

    }

    reset() {

        this.clear();

        this.setState(
            "idle",
            "Загрузи аудиофайл, чтобы узнать его характеристики."
        );

    }

    loading() {

        this.clear();

        this.setState(
            "analyzing",
            "Анализируем характеристики трека…"
        );

    }

    error() {

        this.clear();

        this.setState(
            "error",
            "Не удалось определить характеристики файла."
        );

    }

    /* 2. FORMATTING */

    formatNumber(value, unit, divisor = 1) {

        if (!Number.isFinite(value) || value < 0) {
            return "—";
        }

        const number = Number(
            (value / divisor).toFixed(2)
        );

        return `${number} ${unit}`;

    }

    formatDuration(seconds) {

        if (!Number.isFinite(seconds) || seconds < 0) {
            return "—";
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

    formatChannels(channels) {

        if (!Number.isInteger(channels) || channels < 1) {
            return "—";
        }

        if (channels === 1) return "Mono";

        if (channels === 2) return "Stereo";

        return `${channels} ch`;

    }

    /* 3. RESULT RENDERING */

    render(result) {

        const values = {

            duration: this.formatDuration(
                result.duration
            ),

            fileSize: Number.isFinite(result.fileSize)
                && result.fileSize >= 0
                ? `${(
                    result.fileSize / 1024 / 1024
                ).toFixed(2)} МБ`
                : "—",

            sampleRate: this.formatNumber(
                result.sampleRate, "kHz", 1000
            ),

            bitDepth: this.formatNumber(
                result.bitDepth, "bit"
            ),

            bitrate: this.formatNumber(
                result.bitrate, "kbps", 1000
            ),

            channels: this.formatChannels(
                result.channels
            ),

            format: result.format === "UNKNOWN"
                ? "Не определён"
                : result.format ?? "—",

            codec: result.codec ?? "—",

            bitrateMode: result.bitrateMode ?? "—",

            lossless: result.lossless === true
                ? "Без потерь"
                : result.lossless === false
                    ? "С потерями"
                    : "—",

            pcmBitrate: this.formatNumber(
                result.pcmBitrate, "kbps", 1000
            )

        };

        for (const [key, value] of Object.entries(values)) {

            const element = this.fields.get(key);

            if (element) {
                element.textContent = value;
            }

        }

        const hasWarnings =
            result.warnings?.length > 0;

        this.setState(
            "ready",
            hasWarnings
                ? "Некоторые характеристики файла могут быть недоступны или неточны."
                : ""
        );

    }

}

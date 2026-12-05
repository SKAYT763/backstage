
/* ========================================
   BACKSTAGE by SKAYT
   Audio Inspector Engine 1.0
   Foundation
   ======================================== */

export class AudioInspector {

    /* =====================================
       1. Основной метод анализа
       ===================================== */

    async inspect(file) {

        if (!(file instanceof Blob)) {

            throw new TypeError(
                "Audio Inspector: invalid file"
            );

        }

        const result = this.createResult(file);

        if (file.size === 0) {

            result.warnings.push("EMPTY_FILE");

            return result;

        }

        const header = await this.readBytes(
            file,
            0,
            64
        );

        result.format = this.detectFormat(header);

        if (result.format === "UNKNOWN") {

            result.warnings.push(
                "UNRECOGNIZED_FORMAT"
            );

        }

        return result;

    }


    /* =====================================
       2. Единая структура результата
       ===================================== */

    createResult(file) {

        return {

            fileName: file.name ?? null,
            fileSize: file.size,

            format: "UNKNOWN",
            codec: null,

            duration: null,
            sampleRate: null,
            bitDepth: null,
            bitrate: null,
            channels: null,

            bitrateMode: null,
            lossless: null,

            warnings: []

        };

    }


    /* =====================================
       3. Чтение бинарных данных
       ===================================== */

    async readBytes(file, offset, length) {

        if (
            !Number.isSafeInteger(offset) ||
            !Number.isSafeInteger(length) ||
            offset < 0 ||
            length < 0 ||
            offset > file.size
        ) {

            throw new RangeError(
                "Audio Inspector: invalid byte range"
            );

        }

        const end = offset + Math.min(
            length,
            file.size - offset
        );

        const buffer = await file
            .slice(offset, end)
            .arrayBuffer();

        return new DataView(buffer);

    }


    /* =====================================
       4. Чтение ASCII-строк
       ===================================== */

    readASCII(view, offset, length) {

        if (
            !Number.isSafeInteger(offset) ||
            !Number.isSafeInteger(length) ||
            offset < 0 ||
            length < 0 ||
            offset > view.byteLength ||
            length > view.byteLength - offset
        ) {

            return null;

        }

        let result = "";

        for (let i = 0; i < length; i++) {

            result += String.fromCharCode(
                view.getUint8(offset + i)
            );

        }

        return result;

    }


    /* =====================================
       5. Определение формата
       ===================================== */

    detectFormat(view) {

        /* WAV */

        if (
            this.readASCII(view, 0, 4) === "RIFF" &&
            this.readASCII(view, 8, 4) === "WAVE"
        ) {

            return "WAV";

        }


        /* FLAC */

        if (
            this.readASCII(view, 0, 4) === "fLaC"
        ) {

            return "FLAC";

        }


        /* Возможный MP3 с ID3-тегом */

        if (
            view.byteLength >= 10 &&
            this.readASCII(view, 0, 3) === "ID3"
        ) {

            return "MP3_CANDIDATE";

        }


        /* Возможный MP3 без ID3-тега */

        if (this.hasMPEGHeader(view)) {

            return "MP3_CANDIDATE";

        }


        return "UNKNOWN";

    }


    /* =====================================
       6. Предварительная проверка MPEG
       ===================================== */

    hasMPEGHeader(view) {

        if (view.byteLength < 4) {

            return false;

        }

        const byte1 = view.getUint8(0);
        const byte2 = view.getUint8(1);
        const byte3 = view.getUint8(2);
        const byte4 = view.getUint8(3);

        const sync =
            byte1 === 0xFF &&
            (byte2 & 0xE0) === 0xE0;

        const version = (byte2 >> 3) & 0x03;
        const layer = (byte2 >> 1) & 0x03;

        const bitrateIndex =
            (byte3 >> 4) & 0x0F;

        const sampleRateIndex =
            (byte3 >> 2) & 0x03;

        const emphasis = byte4 & 0x03;

        return (

            sync &&
            version !== 1 &&
            layer === 1 &&
            bitrateIndex !== 15 &&
            sampleRateIndex !== 3 &&
            emphasis !== 2

        );

    }

}

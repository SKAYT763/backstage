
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

       if (result.format === "WAV") {

    await this.parseWAV(file, result);

}

       if (result.format === "FLAC") {

    await this.parseFLAC(file, result);

}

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
           pcmBitrate: null,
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

   
    /* =====================================
       7. WAV Parser 1.0
       ===================================== */

    async parseWAV(file, result) {

        const header = await this.readBytes(
            file, 0, 12
        );

        const riffEnd =
            header.getUint32(4, true) + 8;

        if (riffEnd < 12) {

            result.warnings.push(
                "INVALID_RIFF_SIZE"
            );

            return;

        }

        if (riffEnd > file.size) {

            result.warnings.push(
                "TRUNCATED_RIFF"
            );

        }

        const limit = Math.min(
            riffEnd, file.size
        );

        let offset = 12;
        let fmt = null;
        let dataSize = null;
        let chunkCount = 0;


        /* Обход блоков RIFF */

        while (offset + 8 <= limit) {

            if (++chunkCount > 4096) {

                result.warnings.push(
                    "CHUNK_LIMIT_REACHED"
                );

                break;

            }

            const chunk = await this.readBytes(
                file, offset, 8
            );

            const chunkId = this.readASCII(
                chunk, 0, 4
            );

            const chunkSize =
                chunk.getUint32(4, true);

            const dataOffset = offset + 8;
            const dataEnd = dataOffset + chunkSize;

            if (dataEnd > limit) {

                result.warnings.push(
                    "TRUNCATED_CHUNK"
                );

                break;

            }


            /* Блок описания формата */

            if (chunkId === "fmt " && fmt === null) {

                if (chunkSize < 16) {

                    result.warnings.push(
                        "INVALID_FMT_CHUNK"
                    );

                    return;

                }

                fmt = await this.readBytes(
                    file,
                    dataOffset,
                    Math.min(chunkSize, 40)
                );

            }


            /* Блок аудиоданных */

            if (chunkId === "data") {

                if (dataSize !== null) {

                    result.warnings.push(
                        "MULTIPLE_DATA_CHUNKS"
                    );

                    return;

                }

                dataSize = chunkSize;

            }


            /* Переход к следующему блоку */

            offset =
                dataEnd + (chunkSize % 2);

            if (offset > limit) {

                result.warnings.push(
                    "MISSING_CHUNK_PADDING"
                );

                break;

            }

        }


        /* Проверяем наличие fmt */

        if (fmt === null) {

            result.warnings.push(
                "MISSING_FMT_CHUNK"
            );

            return;

        }


        /* Читаем основные характеристики */

        let audioFormat =
            fmt.getUint16(0, true);

        const channels =
            fmt.getUint16(2, true);

        const sampleRate =
            fmt.getUint32(4, true);

        const byteRate =
            fmt.getUint32(8, true);

        const blockAlign =
            fmt.getUint16(12, true);

        const containerBits =
            fmt.getUint16(14, true);

        let bitDepth = containerBits;


        /* WAVE_FORMAT_EXTENSIBLE */

        if (audioFormat === 0xFFFE) {

            if (
                fmt.byteLength < 40 ||
                fmt.getUint16(16, true) < 22
            ) {

                result.warnings.push(
                    "INVALID_EXTENSIBLE_FORMAT"
                );

                return;

            }

            bitDepth = fmt.getUint16(18, true);

            const guidTail = [
                0x00, 0x00, 0x10, 0x00,
                0x80, 0x00, 0x00, 0xAA,
                0x00, 0x38, 0x9B, 0x71
            ];

            const standardGuid =
                guidTail.every(
                    (value, index) =>
                        fmt.getUint8(28 + index)
                            === value
                );

            if (!standardGuid) {

                result.warnings.push(
                    "UNSUPPORTED_WAV_SUBFORMAT"
                );

                return;

            }

            audioFormat =
                fmt.getUint32(24, true);

        }


        /* Проверяем базовые параметры */

        if (
            channels === 0 ||
            sampleRate === 0 ||
            blockAlign === 0
        ) {

            result.warnings.push(
                "INVALID_WAV_PARAMETERS"
            );

            return;

        }

        result.channels = channels;
        result.sampleRate = sampleRate;


        /* Определяем кодек */

        if (audioFormat === 1) {

            result.codec = "PCM";
            result.lossless = true;

        } else if (audioFormat === 3) {

            result.codec = "IEEE Float";
            result.lossless = true;

        } else {

            result.warnings.push(
                "UNSUPPORTED_WAV_CODEC"
            );

            return;

        }


        /* Проверяем битность */

        const supportedBits =
            audioFormat === 1
                ? [8, 16, 24, 32]
                : [32, 64];

        if (
            !supportedBits.includes(containerBits) ||
            bitDepth === 0 ||
            bitDepth > containerBits ||
            (
                audioFormat === 3 &&
                bitDepth !== containerBits
            )
        ) {

            result.warnings.push(
                "INVALID_OR_UNSUPPORTED_BIT_DEPTH"
            );

            return;

        }

        result.bitDepth = bitDepth;


        /* Проверяем размер аудиофрейма */

        const expectedBlockAlign =
            channels * (containerBits / 8);

        if (blockAlign !== expectedBlockAlign) {

            result.warnings.push(
                "INVALID_BLOCK_ALIGN"
            );

            return;

        }


        /* Рассчитываем битрейт */

        const expectedByteRate =
            sampleRate * blockAlign;

        result.bitrate = expectedByteRate * 8;

        if (byteRate !== expectedByteRate) {

            result.warnings.push(
                "BYTE_RATE_MISMATCH"
            );

        }


        /* Проверяем наличие аудиоданных */

        if (dataSize === null) {

            result.warnings.push(
                "MISSING_DATA_CHUNK"
            );

            return;

        }

        if (dataSize === 0) {

            result.warnings.push(
                "EMPTY_AUDIO_DATA"
            );

        }

        if (dataSize % blockAlign !== 0) {

            result.warnings.push(
                "INCOMPLETE_AUDIO_FRAME"
            );

        }


        /* Рассчитываем длительность */

        const totalFrames = Math.floor(
            dataSize / blockAlign
        );

        result.duration =
            totalFrames / sampleRate;

    }


    /* =====================================
       8. FLAC Parser 1.0
       ===================================== */

    async parseFLAC(file, result) {

        /* Читаем STREAMINFO */

        const header = await this.readBytes(
            file, 0, 42
        );

        if (header.byteLength < 8) {

            result.warnings.push(
                "TRUNCATED_FLAC_HEADER"
            );

            return;

        }


        /* Проверяем тип первого блока */

        const blockHeader = header.getUint8(4);

        const blockType = blockHeader & 0x7F;

        const blockLength =

            (header.getUint8(5) << 16) |
            (header.getUint8(6) << 8) |
             header.getUint8(7);


        if (blockType !== 0) {

            result.warnings.push(
                "MISSING_STREAMINFO"
            );

            return;

        }


        /* STREAMINFO всегда занимает 34 байта */

        if (blockLength !== 34) {

            result.warnings.push(
                "INVALID_STREAMINFO_LENGTH"
            );

            return;

        }

        if (header.byteLength < 42) {

            result.warnings.push(
                "TRUNCATED_STREAMINFO"
            );

            return;

        }


        /* Читаем упакованные характеристики */

        const packed = header.getBigUint64(
            18, false
        );


        /* Частота дискретизации: 20 бит */

        const sampleRate = Number(
            (packed >> 44n) & 0xFFFFFn
        );


        /* Количество каналов: 3 бита */

        const channels = Number(
            (packed >> 41n) & 0x7n
        ) + 1;


        /* Битность: 5 бит */

        const bitDepth = Number(
            (packed >> 36n) & 0x1Fn
        ) + 1;


        /* Количество сэмплов: 36 бит */

        const totalSamples = Number(
            packed & 0xFFFFFFFFFn
        );


        /* Проверяем параметры */

        if (
            sampleRate === 0 ||
            sampleRate > 655350 ||
            bitDepth < 4 ||
            bitDepth > 32
        ) {

            result.warnings.push(
                "INVALID_FLAC_PARAMETERS"
            );

            return;

        }


        /* Сохраняем характеристики */

        result.codec = "FLAC";
        result.lossless = true;

        result.sampleRate = sampleRate;
        result.channels = channels;
        result.bitDepth = bitDepth;

        result.pcmBitrate =
            sampleRate * bitDepth * channels;


        /* Проверяем количество сэмплов */

        if (totalSamples === 0) {

            result.warnings.push(
                "UNKNOWN_TOTAL_SAMPLES"
            );

            return;

        }


        /* Рассчитываем длительность */

        result.duration =
            totalSamples / sampleRate;


        /* Средний битрейт всего файла */

        result.bitrate = Math.round(

            file.size * 8 / result.duration

        );

    }

   
}

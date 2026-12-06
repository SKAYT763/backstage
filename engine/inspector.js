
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


        /* Маршрутизация форматов */

        switch (result.format) {

            case "WAV":

                await this.parseWAV(file, result);

                break;


            case "FLAC":

                await this.parseFLAC(file, result);

                break;


            case "MP3_CANDIDATE":

                await this.parseMP3(file, result);

                break;


            default:

                result.warnings.push(
                    "UNRECOGNIZED_FORMAT"
                );

                break;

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


    /* =====================================
       9. MPEG Frame Engine 1.0
       ===================================== */

    readMPEGFrameHeader(view, offset = 0) {

        /* Проверяем границы данных */

        if (
            !Number.isSafeInteger(offset) ||
            offset < 0 ||
            offset + 4 > view.byteLength
        ) {

            return null;

        }


        /* Читаем четыре байта заголовка */

        const byte1 = view.getUint8(offset);
        const byte2 = view.getUint8(offset + 1);
        const byte3 = view.getUint8(offset + 2);
        const byte4 = view.getUint8(offset + 3);


        /* Проверяем синхронизацию */

        const sync =
            byte1 === 0xFF &&
            (byte2 & 0xE0) === 0xE0;

        if (!sync) {

            return null;

        }


        /* Извлекаем индексы */

        const versionIndex =
            (byte2 >> 3) & 0x03;

        const layerIndex =
            (byte2 >> 1) & 0x03;

        const bitrateIndex =
            (byte3 >> 4) & 0x0F;

        const sampleRateIndex =
            (byte3 >> 2) & 0x03;

        const padding =
            (byte3 >> 1) & 0x01;

        const channelModeIndex =
            (byte4 >> 6) & 0x03;

        const emphasis =
            byte4 & 0x03;


        /* Проверяем допустимость значений */

        if (
            versionIndex === 1 ||
            layerIndex !== 1 ||
            bitrateIndex === 0 ||
            bitrateIndex === 15 ||
            sampleRateIndex === 3 ||
            emphasis === 2
        ) {

            return null;

        }


        /* Версии MPEG */

        const versions = {

            0: "2.5",
            2: "2",
            3: "1"

        };

        const version = versions[versionIndex];

        const isMPEG1 = version === "1";


        /* Таблицы битрейтов Layer III */

        const bitrateTableMPEG1 = [

            0, 32, 40, 48,
            56, 64, 80, 96,
            112, 128, 160, 192,
            224, 256, 320, 0

        ];

        const bitrateTableMPEG2 = [

            0, 8, 16, 24,
            32, 40, 48, 56,
            64, 80, 96, 112,
            128, 144, 160, 0

        ];

        const bitrateTable = isMPEG1

            ? bitrateTableMPEG1
            : bitrateTableMPEG2;

        const bitrate =
            bitrateTable[bitrateIndex] * 1000;


        /* Таблицы частот дискретизации */

        const sampleRateTables = {

            "1": [44100, 48000, 32000],

            "2": [22050, 24000, 16000],

            "2.5": [11025, 12000, 8000]

        };

        const sampleRate =

            sampleRateTables[version][
                sampleRateIndex
            ];


        /* Режим каналов */

        const channelModes = [

            "Stereo",
            "Joint Stereo",
            "Dual Channel",
            "Mono"

        ];

        const channelMode =
            channelModes[channelModeIndex];

        const channels =
            channelModeIndex === 3 ? 1 : 2;


        /* Количество сэмплов во фрейме */

        const samplesPerFrame =
            isMPEG1 ? 1152 : 576;


        /* Размер фрейма в байтах */

        const coefficient =
            isMPEG1 ? 144 : 72;

        const frameLength = Math.floor(

            coefficient * bitrate / sampleRate

        ) + padding;


        /* Наличие CRC */

        const hasCRC =
            (byte2 & 0x01) === 0;


        /* Размер Side Information */

        const sideInfoLength = isMPEG1

            ? (channels === 1 ? 17 : 32)

            : (channels === 1 ? 9 : 17);


        /* Проверяем минимальный размер */

        const minimumFrameLength =

            4 +
            (hasCRC ? 2 : 0) +
            sideInfoLength;

        if (frameLength < minimumFrameLength) {

            return null;

        }


        /* Возвращаем характеристики фрейма */

        return {

            version,
            layer: 3,

            bitrate,
            sampleRate,

            channels,
            channelMode,

            padding,
            samplesPerFrame,
            frameLength,

            hasCRC,
            sideInfoLength

        };

    }

   
    /* =====================================
       10. ID3 & MPEG Frame Detection 1.0
       ===================================== */

    readSynchsafeInteger(view, offset = 0) {

        if (
            !Number.isSafeInteger(offset) ||
            offset < 0 ||
            offset + 4 > view.byteLength
        ) {

            return null;

        }

        let value = 0;

        for (let i = 0; i < 4; i++) {

            const byte = view.getUint8(offset + i);

            if ((byte & 0x80) !== 0) {

                return null;

            }

            value = (value << 7) | byte;

        }

        return value;

    }


    /* Определяем размер ID3v2 */

    async readID3v2(file, result) {

        const header = await this.readBytes(
            file, 0, 10
        );

        if (
            this.readASCII(header, 0, 3) !== "ID3"
        ) {

            return 0;

        }

        if (header.byteLength < 10) {

            result.warnings.push(
                "TRUNCATED_ID3_HEADER"
            );

            return null;

        }

        const version = header.getUint8(3);
        const revision = header.getUint8(4);
        const flags = header.getUint8(5);

        if (
            ![2, 3, 4].includes(version) ||
            revision === 255
        ) {

            result.warnings.push(
                "UNSUPPORTED_ID3_VERSION"
            );

            return null;

        }

        const allowedFlags = {

            2: 0xC0,
            3: 0xE0,
            4: 0xF0

        };

        if ((flags & ~allowedFlags[version]) !== 0) {

            result.warnings.push(
                "INVALID_ID3_FLAGS"
            );

            return null;

        }

        const tagSize = this.readSynchsafeInteger(
            header, 6
        );

        if (tagSize === null) {

            result.warnings.push(
                "INVALID_ID3_SIZE"
            );

            return null;

        }

        const hasFooter =

            version === 4 &&
            (flags & 0x10) !== 0;

        const audioOffset =

            10 + tagSize + (hasFooter ? 10 : 0);

        if (audioOffset > file.size) {

            result.warnings.push(
                "TRUNCATED_ID3_TAG"
            );

            return null;

        }

        return audioOffset;

    }


    /* Сравниваем параметры MPEG-фреймов */

    areMPEGFramesCompatible(first, next) {

        return (

            first !== null &&
            next !== null &&

            first.version === next.version &&
            first.layer === next.layer &&
            first.sampleRate === next.sampleRate &&
            first.channels === next.channels

        );

    }


    /* Поиск начала аудиопотока */

    async findMPEGFrame(file, startOffset = 0) {

        if (
            !Number.isSafeInteger(startOffset) ||
            startOffset < 0 ||
            startOffset > file.size
        ) {

            return null;

        }

        /* Ограничиваем область поиска */

        const scanLimit = 256 * 1024;

        const scanLength = Math.min(
            scanLimit,
            file.size - startOffset
        );

        if (scanLength < 4) {

            return null;

        }

        /* Запас для проверки соседних фреймов */

        const view = await this.readBytes(

            file,
            startOffset,
            scanLength + 8192

        );

        for (
            let offset = 0;
            offset < scanLength &&
            offset + 4 <= view.byteLength;
            offset++
        ) {

            if (view.getUint8(offset) !== 0xFF) {

                continue;

            }

            const first = this.readMPEGFrameHeader(
                view, offset
            );

            if (first === null) {

                continue;

            }

            const secondOffset =

                offset + first.frameLength;

            const second = this.readMPEGFrameHeader(
                view, secondOffset
            );

            if (
                !this.areMPEGFramesCompatible(
                    first, second
                )
            ) {

                continue;

            }

            const thirdOffset =

                secondOffset + second.frameLength;

            const third = this.readMPEGFrameHeader(
                view, thirdOffset
            );

            if (
                !this.areMPEGFramesCompatible(
                    first, third
                )
            ) {

                continue;

            }

            if (
                thirdOffset + third.frameLength >
                view.byteLength
            ) {

                continue;

            }

            return {

                offset: startOffset + offset,

                header: first,

                confirmedFrames: 3

            };

        }

        return null;

    }

   
    /* =====================================
       11. VBR Header Engine 1.0
       ===================================== */

    readXingHeader(view, header) {

        const offset =

            4 +
            (header.hasCRC ? 2 : 0) +
            header.sideInfoLength;

        const limit = Math.min(
            view.byteLength,
            header.frameLength
        );

        if (offset + 8 > limit) {

            return null;

        }

        const signature = this.readASCII(
            view, offset, 4
        );

        if (
            signature !== "Xing" &&
            signature !== "Info"
        ) {

            return null;

        }

        const flags = view.getUint32(
            offset + 4, false
        );

        if ((flags & ~0x0F) !== 0) {

            return null;

        }

        let cursor = offset + 8;

        let frameCount = null;
        let byteCount = null;
        let quality = null;


        /* Frame Count */

        if (flags & 0x01) {

            if (cursor + 4 > limit) {

                return null;

            }

            frameCount = view.getUint32(
                cursor, false
            );

            cursor += 4;

        }


        /* Byte Count */

        if (flags & 0x02) {

            if (cursor + 4 > limit) {

                return null;

            }

            byteCount = view.getUint32(
                cursor, false
            );

            cursor += 4;

        }


        /* Seek Table */

        if (flags & 0x04) {

            if (cursor + 100 > limit) {

                return null;

            }

            cursor += 100;

        }


        /* Quality */

        if (flags & 0x08) {

            if (cursor + 4 > limit) {

                return null;

            }

            quality = view.getUint32(
                cursor, false
            );

        }


        /* Проверяем значения */

        if (
            frameCount === 0 ||
            byteCount === 0
        ) {

            return null;

        }

        return {

            type: signature,

            bitrateModeHint:

                signature === "Info"
                    ? "CBR"
                    : "VBR",

            frameCount,
            byteCount,
            quality

        };

    }


    /* Читаем заголовок VBRI */

    readVBRIHeader(view, header) {

        const offset = 36;

        const limit = Math.min(
            view.byteLength,
            header.frameLength
        );

        if (offset + 26 > limit) {

            return null;

        }

        if (
            this.readASCII(
                view, offset, 4
            ) !== "VBRI"
        ) {

            return null;

        }

        const version = view.getUint16(
            offset + 4, false
        );

        if (version !== 1) {

            return null;

        }

        const quality = view.getUint16(
            offset + 8, false
        );

        const byteCount = view.getUint32(
            offset + 10, false
        );

        const frameCount = view.getUint32(
            offset + 14, false
        );

        if (
            frameCount === 0 ||
            byteCount === 0
        ) {

            return null;

        }

        return {

            type: "VBRI",

            bitrateModeHint: "VBR",

            frameCount,
            byteCount,
            quality

        };

    }


    /* Поиск специальных MPEG-заголовков */

    async readVBRHeader(file, frame) {

        if (
            !frame ||
            !frame.header ||
            !Number.isSafeInteger(frame.offset) ||
            frame.offset < 0 ||
            !Number.isSafeInteger(
                frame.header.frameLength
            ) ||
            frame.header.frameLength < 4 ||
            frame.offset +
                frame.header.frameLength > file.size
        ) {

            return null;

        }

        const view = await this.readBytes(

            file,
            frame.offset,
            frame.header.frameLength

        );

        const xing = this.readXingHeader(
            view, frame.header
        );

        if (xing !== null) {

            return xing;

        }

        return this.readVBRIHeader(
            view, frame.header
        );

    }

   
    /* =====================================
       12. MPEG Stream Analysis 1.0
       ===================================== */

    /* Определяем конец аудиопотока */

    async getMPEGAudioEnd(file) {

        let audioEnd = file.size;

        /* Проверяем наличие ID3v1 */

        if (file.size >= 128) {

            const tag = await this.readBytes(

                file,
                file.size - 128,
                3

            );

            if (
                this.readASCII(tag, 0, 3) === "TAG"
            ) {

                audioEnd -= 128;

            }

        }

        return audioEnd;

    }


    /* Анализируем последовательность фреймов */

    async scanMPEGStream(file, frame) {

        if (
            !frame ||
            !frame.header ||
            !Number.isSafeInteger(frame.offset) ||
            frame.offset < 0 ||
            frame.offset >= file.size
        ) {

            return null;

        }

        const audioEnd =
            await this.getMPEGAudioEnd(file);

        if (frame.offset >= audioEnd) {

            return null;

        }


        /* Настройки чтения */

        const chunkSize = 256 * 1024;

        let chunk = null;
        let chunkOffset = 0;

        let position = frame.offset;


        /* Статистика аудиопотока */

        let frameCount = 0;
        let totalSamples = 0;
        let audioBytes = 0;

        let minBitrate = Infinity;
        let maxBitrate = 0;

       /* Статистика без первого MPEG-фрейма */

let tailMinBitrate = Infinity;
let tailMaxBitrate = 0;

let firstFrameBytes = 0;
let firstFrameSamples = 0;

        let complete = true;

        const warnings = [];


        /* Последовательный анализ */

        while (position < audioEnd) {

            /* Проверяем остаток данных */

            if (audioEnd - position < 4) {

                warnings.push(
                    "TRUNCATED_MPEG_HEADER"
                );

                complete = false;

                break;

            }


            /* Загружаем новый блок при необходимости */

            if (
                chunk === null ||
                position < chunkOffset ||
                position + 4 >
                    chunkOffset + chunk.byteLength
            ) {

                chunkOffset = position;

                chunk = await this.readBytes(

                    file,
                    chunkOffset,

                    Math.min(
                        chunkSize,
                        audioEnd - chunkOffset
                    )

                );

            }


            /* Читаем MPEG-заголовок */

            const localOffset =
                position - chunkOffset;

            const header =
                this.readMPEGFrameHeader(
                    chunk,
                    localOffset
                );

            if (header === null) {

                warnings.push(
                    "INVALID_MPEG_FRAME"
                );

                complete = false;

                break;

            }


            /* Проверяем совместимость фреймов */

            if (
                !this.areMPEGFramesCompatible(
                    frame.header,
                    header
                )
            ) {

                warnings.push(
                    "INCOMPATIBLE_MPEG_FRAME"
                );

                complete = false;

                break;

            }


            /* Проверяем границы фрейма */

            if (
                position + header.frameLength >
                audioEnd
            ) {

                warnings.push(
                    "TRUNCATED_MPEG_FRAME"
                );

                complete = false;

                break;

            }


            /* Обновляем статистику */

            frameCount++;

           if (frameCount === 1) {

    firstFrameBytes = header.frameLength;

    firstFrameSamples = header.samplesPerFrame;

} else {

    tailMinBitrate = Math.min(
        tailMinBitrate,
        header.bitrate
    );

    tailMaxBitrate = Math.max(
        tailMaxBitrate,
        header.bitrate
    );

}

            totalSamples +=
                header.samplesPerFrame;

            audioBytes +=
                header.frameLength;

            minBitrate = Math.min(

                minBitrate,
                header.bitrate

            );

            maxBitrate = Math.max(

                maxBitrate,
                header.bitrate

            );


            /* Переходим к следующему фрейму */

            position += header.frameLength;

        }


        /* Проверяем наличие аудиоданных */

        if (frameCount === 0) {

            return null;

        }


        /* Определяем длительность */

        const duration =

            totalSamples /
            frame.header.sampleRate;


        /* Рассчитываем средний битрейт */

        const averageBitrate = Math.round(

            audioBytes * 8 / duration

        );


        /* Определяем режим битрейта */

        const bitrateMode =

            minBitrate !== maxBitrate

                ? "VBR"

                : complete
                    ? "CBR"
                    : "Unknown";


        /* Возвращаем результат анализа */

        return {

            frameCount,
            totalSamples,

            audioStart: frame.offset,
            audioEnd,

            scannedEnd: position,

            audioBytes,

            unscannedBytes:
                audioEnd - position,

            duration,

            averageBitrate,

            minBitrate,
            maxBitrate,
           
           firstFrameBytes,
firstFrameSamples,

tailMinBitrate:
    frameCount > 1
        ? tailMinBitrate
        : null,

tailMaxBitrate:
    frameCount > 1
        ? tailMaxBitrate
        : null,

            bitrateMode,

            complete,

            warnings

        };

    }


    /* =====================================
       13. MP3 Metadata Resolver 1.0
       ===================================== */

    resolveMP3Metadata(frame, vbr, stream, result) {

        if (!frame || !frame.header) {

            result.warnings.push(
                "MPEG_FRAME_NOT_FOUND"
            );

            return result;

        }

        const header = frame.header;


        /* Исходные характеристики */

        result.format = "MP3";
        result.codec = "MP3";
        result.lossless = false;

        result.sampleRate = header.sampleRate;
        result.channels = header.channels;

        result.bitDepth = null;
        result.pcmBitrate = null;

        result.duration = null;
        result.bitrate = null;
        result.bitrateMode = null;


        /* Проверяем наличие аудиопотока */

        if (!stream) {

            result.warnings.push(
                "MPEG_STREAM_NOT_FOUND"
            );

            return result;

        }


        /* Переносим предупреждения */

        for (const warning of stream.warnings) {

            if (!result.warnings.includes(warning)) {

                result.warnings.push(warning);

            }

        }


        /* Неполный анализ */

        if (!stream.complete) {

            result.warnings.push(
                "INCOMPLETE_MPEG_STREAM"
            );

            return result;

        }

       
/* Корректировка служебного фрейма */

const resolvedStream = this.reconcileMPEGStream(
    frame,
    vbr,
    stream
);
       

        /* Измеренные характеристики */

result.duration = resolvedStream.duration;
result.bitrate = resolvedStream.averageBitrate;
result.bitrateMode = resolvedStream.bitrateMode;


        /* Проверяем специальные заголовки */

        if (vbr) {

            if (
                vbr.frameCount !== null &&
                vbr.frameCount !== resolvedStream.frameCount
            ) {

                result.warnings.push(
                    "MPEG_FRAME_COUNT_MISMATCH"
                );

            }

            if (
                vbr.byteCount !== null &&
                vbr.byteCount !== stream.audioBytes
            ) {

                result.warnings.push(
                    "MPEG_BYTE_COUNT_MISMATCH"
                );

            }

        }

        return result;

    }

   
    /* =====================================
       14. MPEG Frame Reconciliation 1.0
       ===================================== */

    reconcileMPEGStream(frame, vbr, stream) {

        if (!frame?.header || !stream) {

            return stream;

        }

        if (!stream.complete || !vbr) {

            return stream;

        }


        /* Проверяем тип заголовка */

        const isXingInfo =

            vbr.type === "Xing" ||
            vbr.type === "Info";


        /* Проверяем согласованность данных */

        const separateMetadataFrame =

            isXingInfo &&

            Number.isSafeInteger(vbr.frameCount) &&

            stream.frameCount > 1 &&

            vbr.frameCount ===
                stream.frameCount - 1 &&

            (
                vbr.byteCount === null ||
                vbr.byteCount === stream.audioBytes
            );


        if (!separateMetadataFrame) {

            return stream;

        }


        /* Проверяем статистику первого фрейма */

        if (

            !Number.isSafeInteger(
                stream.firstFrameBytes
            ) ||

            stream.firstFrameBytes <= 0 ||

            stream.firstFrameBytes >=
                stream.audioBytes ||

            !Number.isSafeInteger(
                stream.firstFrameSamples
            ) ||

            stream.firstFrameSamples <= 0 ||

            stream.firstFrameSamples >=
                stream.totalSamples ||

            !Number.isFinite(
                stream.tailMinBitrate
            ) ||

            !Number.isFinite(
                stream.tailMaxBitrate
            ) ||

            stream.tailMinBitrate <= 0 ||

            stream.tailMaxBitrate <
                stream.tailMinBitrate

        ) {

            return stream;

        }


        /* Исключаем предполагаемый
           служебный фрейм */

        const frameCount =
            stream.frameCount - 1;

        const totalSamples =

            stream.totalSamples -
            stream.firstFrameSamples;

        const audioBytes =

            stream.audioBytes -
            stream.firstFrameBytes;

        const duration =

            totalSamples /
            frame.header.sampleRate;

        if (
            !Number.isFinite(duration) ||
            duration <= 0
        ) {

            return stream;

        }

        const averageBitrate = Math.round(

            audioBytes * 8 / duration

        );


        /* Возвращаем скорректированную копию */

        return {

            ...stream,

            rawFrameCount: stream.frameCount,
            rawTotalSamples: stream.totalSamples,
            rawAudioBytes: stream.audioBytes,

            metadataFrameExcluded: true,

            frameCount,
            totalSamples,
            audioBytes,
            duration,
            averageBitrate,

            minBitrate:
                stream.tailMinBitrate,

            maxBitrate:
                stream.tailMaxBitrate,

            bitrateMode:

                stream.tailMinBitrate ===
                stream.tailMaxBitrate

                    ? "CBR"
                    : "VBR"

        };

    }


    /* =====================================
       15. MP3 Parser 1.0
       ===================================== */

    async parseMP3(file, result) {

        /* Определяем границу ID3v2 */

        const audioOffset =
            await this.readID3v2(file, result);

        if (audioOffset === null) {

            result.format = "UNKNOWN";

            return result;

        }


        /* Подтверждаем MPEG-поток */

        const frame = await this.findMPEGFrame(
            file,
            audioOffset
        );

        if (frame === null) {

            result.format = "UNKNOWN";

            result.warnings.push(
                "MPEG_FRAME_NOT_FOUND"
            );

            return result;

        }


        /* Читаем специальные заголовки */

        const vbr = await this.readVBRHeader(
            file,
            frame
        );


        /* Анализируем аудиопоток */

        const stream = await this.scanMPEGStream(
            file,
            frame
        );


        /* Формируем итоговые характеристики */

        return this.resolveMP3Metadata(
            frame,
            vbr,
            stream,
            result
        );

    }

   
}

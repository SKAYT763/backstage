
/* ========================================
   BACKSTAGE by SKAYT
   Spectrum Engine 1.0
   Independent PCM Frequency Analysis
   ======================================== */

export class SpectrumEngine {

    /* 1. Constructor */

    constructor() {

        this.fftSize = 2048;

        this.segmentCount = 64;

        this.buffer = null;

        this.channels = [];

        this.sampleRate = 0;

        this.real = new Float32Array(
            this.fftSize
        );

        this.imag = new Float32Array(
            this.fftSize
        );

        this.magnitudes = new Float32Array(
            this.fftSize / 2
        );

        this.window = new Float32Array(
            this.fftSize
        );

        this.bitReverse = new Uint32Array(
            this.fftSize
        );

        this.cosTable = new Float32Array(
            this.fftSize / 2
        );

        this.sinTable = new Float32Array(
            this.fftSize / 2
        );

        this.segments = new Float32Array(
            this.segmentCount
        );

        this.segmentRanges = [];

        this.result = {

            segments: this.segments,

            bass: 0,

            mid: 0,

            high: 0,

            energy: 0

        };

        this.prepareFFT();

    }


    /* 2. FFT Preparation */

    prepareFFT() {

        const size = this.fftSize;

        const bits = Math.log2(size);

        this.windowSum = 0;

        for (let i = 0; i < size; i++) {

            this.window[i] =

                .5 - .5 * Math.cos(
                    2 * Math.PI * i /
                    (size - 1)
                );

            this.windowSum += this.window[i];

            let reversed = 0;

            let value = i;

            for (let bit = 0; bit < bits; bit++) {

                reversed =
                    (reversed << 1) |
                    (value & 1);

                value >>= 1;

            }

            this.bitReverse[i] = reversed;

        }

        for (let i = 0; i < size / 2; i++) {

            const angle =
                -2 * Math.PI * i / size;

            this.cosTable[i] = Math.cos(angle);

            this.sinTable[i] = Math.sin(angle);

        }

    }


    /* 3. Audio Buffer Lifecycle */

    load(buffer) {

        this.clear();

        if (

            !buffer ||

            typeof buffer.getChannelData !==
                "function" ||

            !Number.isFinite(buffer.sampleRate) ||

            buffer.sampleRate <= 0 ||

            buffer.numberOfChannels < 1 ||

            buffer.length < 1

        ) {

            return false;

        }

        this.buffer = buffer;

        this.sampleRate = buffer.sampleRate;

        for (
            let channel = 0;
            channel < buffer.numberOfChannels;
            channel++
        ) {

            this.channels.push(
                buffer.getChannelData(channel)
            );

        }

        this.prepareSegments();

        return true;

    }

    hasAudio() {

        return this.buffer !== null;

    }


    /* 4. Logarithmic Frequency Mapping */

    prepareSegments() {

        const minimum = 30;

        const maximum = Math.min(
            18000,
            this.sampleRate / 2
        );

        const binWidth =
            this.sampleRate / this.fftSize;

        this.segmentRanges = [];

        for (
            let i = 0;
            i < this.segmentCount;
            i++
        ) {

            const low = minimum * Math.pow(

                maximum / minimum,

                i / this.segmentCount

            );

            const high = minimum * Math.pow(

                maximum / minimum,

                (i + 1) / this.segmentCount

            );

            const start = Math.min(

                this.magnitudes.length - 1,

                Math.max(
                    1,
                    Math.floor(low / binWidth)
                )

            );

            const end = Math.min(

                this.magnitudes.length,

                Math.max(
                    start + 1,
                    Math.ceil(high / binWidth)
                )

            );

            this.segmentRanges.push({

                start,

                end

            });

        }

    }


    /* 5. PCM Sample Extraction */

    extractSamples(center, channel) {

        const size = this.fftSize;

        const start = center - size / 2;

        const samples = this.channels[channel];

        let energy = 0;

        for (let i = 0; i < size; i++) {

            const index = start + i;

            const sample =

                index >= 0 &&
                index < samples.length

                    ? samples[index]

                    : 0;

            energy += sample * sample;

            const target = this.bitReverse[i];

            this.real[target] =
                sample * this.window[i];

            this.imag[target] = 0;

        }

        return energy / size;

    }


    /* 6. Fast Fourier Transform */

    transform() {

        const size = this.fftSize;

        for (
            let length = 2;
            length <= size;
            length *= 2
        ) {

            const half = length / 2;

            const stride = size / length;

            for (
                let start = 0;
                start < size;
                start += length
            ) {

                for (let j = 0; j < half; j++) {

                    const a = start + j;

                    const b = a + half;

                    const index = j * stride;

                    const cos = this.cosTable[index];

                    const sin = this.sinTable[index];

                    const real =

                        this.real[b] * cos -

                        this.imag[b] * sin;

                    const imag =

                        this.real[b] * sin +

                        this.imag[b] * cos;

                    this.real[b] =
                        this.real[a] - real;

                    this.imag[b] =
                        this.imag[a] - imag;

                    this.real[a] += real;

                    this.imag[a] += imag;

                }

            }

        }

    }


    /* 7. Frequency Magnitudes */

    accumulateMagnitudes() {

        const scale = 2 / this.windowSum;

        for (
            let i = 1;
            i < this.magnitudes.length;
            i++
        ) {

            const real = this.real[i];

            const imag = this.imag[i];

            this.magnitudes[i] +=

                (real * real + imag * imag) *

                scale * scale;

        }

    }


    /* 8. Visual Normalization */

    normalize(amplitude) {

        const decibels = 20 * Math.log10(

            Math.max(amplitude, 1e-10)

        );

        return Math.max(

            0,

            Math.min(
                1,
                (decibels + 65) / 60
            )

        );

    }


    /* 9. Frequency Segment Analysis */

    analyzeSegments() {

        for (
            let i = 0;
            i < this.segmentCount;
            i++
        ) {

            const range =
                this.segmentRanges[i];

            let peak = 0;

            for (
                let bin = range.start;
                bin < range.end;
                bin++
            ) {

                peak = Math.max(
                    peak,
                    this.magnitudes[bin]
                );

            }

            this.segments[i] =
                this.normalize(peak);

        }

    }


    /* 10. Frequency Band Energy */

    getBandEnergy(low, high) {

        const binWidth =
            this.sampleRate / this.fftSize;

        const start = Math.max(

            1,

            Math.ceil(low / binWidth)

        );

        const end = Math.min(

            this.magnitudes.length,

            Math.ceil(high / binWidth)

        );

        let sum = 0;

        for (let i = start; i < end; i++) {

            const magnitude =
                this.magnitudes[i];

            sum += magnitude * magnitude;

        }

        return this.normalize(
            Math.sqrt(sum)
        );

    }


    /* 11. Public Analysis API */

    analyze(seconds) {

        if (

            !this.hasAudio() ||

            !Number.isFinite(seconds)

        ) {

            return this.resetResult();

        }

        const time = Math.max(

            0,

            Math.min(
                seconds,
                this.buffer.duration
            )

        );

        const center = Math.floor(
            time * this.sampleRate
        );

        this.magnitudes.fill(0);

        let energy = 0;

        const channelCount =
            this.channels.length;

        for (
            let channel = 0;
            channel < channelCount;
            channel++
        ) {

            energy += this.extractSamples(
                center,
                channel
            );

            this.transform();

            this.accumulateMagnitudes();

        }

        for (
            let i = 1;
            i < this.magnitudes.length;
            i++
        ) {

            this.magnitudes[i] = Math.sqrt(

                this.magnitudes[i] /
                channelCount

            );

        }

        this.analyzeSegments();

        this.result.bass =
            this.getBandEnergy(30, 250);

        this.result.mid =
            this.getBandEnergy(250, 4000);

        this.result.high =
            this.getBandEnergy(4000, 18000);

        this.result.energy = this.normalize(

            Math.sqrt(
                energy / channelCount
            )

        );

        return this.result;

    }


    /* 12. Reset & Cleanup */

    resetResult() {

        this.segments.fill(0);

        this.result.bass = 0;

        this.result.mid = 0;

        this.result.high = 0;

        this.result.energy = 0;

        return this.result;

    }

    clear() {

        this.buffer = null;

        this.channels = [];

        this.sampleRate = 0;

        this.segmentRanges = [];

        this.real.fill(0);

        this.imag.fill(0);

        this.magnitudes.fill(0);

        this.resetResult();

    }

}

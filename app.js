import { CreditsUI } from "./ui/credits.js";


/* =====================================
   BACKSTAGE by SKAYT
   v0.2.3 ALPHA
   Основная логика приложения
   ===================================== */

import { AudioCore } from "./engine/core.js";
import { AudioInspector } from "./engine/inspector.js";
import { NavigationEngine } from "./ui/navigation.js";
import { LiquidUI } from "./ui/liquid.js";
import { DesktopUI } from "./ui/desktop.js";
import { HomeUI } from "./ui/home.js";
import { SmartHelp } from "./ui/help.js";


/* =====================================
   AUDIO ENGINES
   ===================================== */

const audioCore = new AudioCore();

const audioInspector = new AudioInspector();

console.log("BACKSTAGE Audio Inspector 1.0: Ready");

/* 1. Получаем HTML-элементы */

const audioInput = document.getElementById("audioInput");
const audioResults = document.getElementById("audioResults");
const fileName = document.getElementById("fileName");
const audioPlayer = document.getElementById("audioPlayer");
const audioStats = document.getElementById("audioStats");
const waveform = document.getElementById("waveform");


/* =====================================
   2. Настройки и состояние приложения
   ===================================== */

const allowedFormats = ["wav", "mp3", "flac"];


/* Audio Playback State */

let currentAudioURL = null;

let currentAudioFile = null;

let currentAudioDuration = null;


/* Audio Playback Status */

let playbackStatus = "idle";


/* Analysis Request Protection */

let analysisRequestId = 0;


/* Audio Inspector State */

let currentInspectorResult = null;

let inspectorStatus = "idle";


/* =====================================
   3. Очистка предыдущего файла
   ===================================== */

function resetAudio() {

    /* Инвалидация предыдущих запросов */

    analysisRequestId++;


    /* Очистка Audio Core */

    audioCore.clear();


    /* Очистка Audio Inspector */

    currentInspectorResult = null;

    inspectorStatus = "idle";
   

   /* Очистка состояния текущего файла */

currentAudioFile = null;

currentAudioDuration = null;

   playbackStatus = "idle";
   

    /* Очистка аудиоплеера */

    audioPlayer.pause();

    audioPlayer.removeAttribute("src");

    audioPlayer.load();


    /* Освобождение объектной ссылки */

    if (currentAudioURL !== null) {

        URL.revokeObjectURL(currentAudioURL);

        currentAudioURL = null;

    }


    /* Очистка интерфейса */

    audioResults.hidden = true;

    audioStats.textContent = "";

    fileName.textContent = "";

}


/* 4. Форматирование длительности */

function formatDuration(seconds) {

    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);

    return `${minutes}:${String(remainder).padStart(2, "0")}`;
}


/* =====================================
   4.1. Audio Inspector Pipeline
   ===================================== */

async function runAudioInspector(
    file,
    requestId,
    inspectorInfo
) {

    if (requestId !== analysisRequestId) {
        return;
    }

    inspectorStatus = "analyzing";

    currentInspectorResult = null;

    const startTime = performance.now();

    inspectorInfo.textContent =
        "Audio Inspector: анализ...";

    try {

        const result =
            await audioInspector.inspect(file);

        /* Проверяем актуальность запроса */

        if (requestId !== analysisRequestId) {
            return;
        }

        /* Сохраняем результат */

        currentInspectorResult = result;

        inspectorStatus = "ready";

       updateAudioSummary();

        const elapsed =
            performance.now() - startTime;

        inspectorInfo.textContent =
            result.warnings.length > 0
                ? "Audio Inspector: Ready (warnings)"
                : "Audio Inspector: Ready";

        console.log(
            "BACKSTAGE Audio Inspector",
            {
                ...result,

                analysisTimeMs:
                    Number(elapsed.toFixed(2))
            }
        );

    } catch (error) {

        /* Игнорируем устаревшие ошибки */

        if (requestId !== analysisRequestId) {
            return;
        }

        currentInspectorResult = null;

        inspectorStatus = "error";

        inspectorInfo.textContent =
            "Audio Inspector: ошибка анализа";

        console.error(
            "BACKSTAGE Audio Inspector Error:",
            error
        );

    }

}


/* =====================================
   4.2. Audio Summary
   ===================================== */

function updateAudioSummary() {

    if (currentAudioFile === null) {
        return;
    }

    const summary =
        audioStats.querySelector(
            "[data-audio-summary]"
        );

    if (summary === null) {
        return;
    }

    const extension = currentAudioFile.name
        .split(".")
        .pop()
        .toUpperCase();

    const format =
        currentInspectorResult !== null
            ? currentInspectorResult.format
            : extension;

    const fileSize = (
        currentAudioFile.size / 1024 / 1024
    ).toFixed(2);

    const parts = [
        `Формат: ${format}`,
        `Размер: ${fileSize} МБ`
    ];

    if (
        Number.isFinite(currentAudioDuration) &&
        currentAudioDuration >= 0
    ) {

        parts.push(
            `Длительность: ${
                formatDuration(currentAudioDuration)
            }`
        );

    }

    summary.textContent = parts.join(" | ");

}


/* =====================================
   4.3. Audio Playback Status
   ===================================== */

function updatePlaybackStatus() {

    const playbackInfo =
        audioStats.querySelector(
            "[data-audio-playback]"
        );

    if (playbackInfo === null) {
        return;
    }

    const messages = {

        idle: "Audio Playback: Idle",

        loading: "Audio Playback: загрузка...",

        ready: "Audio Playback: Ready",

        error: "Audio Playback: ошибка воспроизведения"

    };

    playbackInfo.textContent =
        messages[playbackStatus];

}


/* 5. Обработка выбранного файла */

audioInput.addEventListener("change", async function () {

    const file = audioInput.files[0];

    // Проверяем, выбран ли файл

    if (!file) {
        return;
    }

    // Получаем расширение файла

    const extension = file.name
        .split(".")
        .pop()
        .toLowerCase();

    // Проверяем допустимый формат

    if (!allowedFormats.includes(extension)) {

        alert("Поддерживаются только WAV, MP3 и FLAC.");

        audioInput.value = "";

        return;
    }

   
    // Очищаем предыдущий трек

    resetAudio();

   // Сохраняем текущий аудиофайл

currentAudioFile = file;

   playbackStatus = "loading";

    // Создаём локальную ссылку на аудиофайл

    currentAudioURL = URL.createObjectURL(file);

    // Передаём файл аудиоплееру

    audioPlayer.src = currentAudioURL;

    // Отображаем название файла

    fileName.textContent = file.name;

    // Показываем блок результатов

    audioResults.hidden = false;

    // Пока скрываем звуковую волну

    waveform.hidden = true;

   
    /* Выводим информацию о файле */

    const summaryInfo =
        document.createElement("div");

    summaryInfo.setAttribute(
        "data-audio-summary",
        ""
    );

    audioStats.appendChild(summaryInfo);

    updateAudioSummary();

   
/* Создаём статус аудиоплеера */

const playbackInfo =
    document.createElement("div");

playbackInfo.setAttribute(
    "data-audio-playback",
    ""
);

audioStats.appendChild(playbackInfo);

updatePlaybackStatus();

   
    // Позволяем повторно выбрать тот же файл

    audioInput.value = "";

    // Запускаем Audio Core

    const requestId = analysisRequestId;

    const engineInfo = document.createElement("div");

    engineInfo.textContent =
        "Audio Engine: декодирование...";

    
    audioStats.appendChild(engineInfo);


    /* Запускаем Audio Inspector */

    const inspectorInfo =
        document.createElement("div");

    audioStats.appendChild(inspectorInfo);

    void runAudioInspector(
        file,
        requestId,
        inspectorInfo
    );

   
    /* Запускаем Audio Core */

    try {

        const buffer = await audioCore.load(file);

        if (
            requestId !== analysisRequestId ||
            buffer === null
        ) {
            return;
        }

        engineInfo.textContent =
            "Audio Engine: Ready";

        console.log("BACKSTAGE Audio Core", {
            fileName: file.name,
            duration: buffer.duration,
            sampleRate: buffer.sampleRate,
            channels: buffer.numberOfChannels,
            samplesPerChannel: buffer.length,
            totalSamples:
                buffer.length * buffer.numberOfChannels,
            memoryMiB:
                (
                    buffer.length *
                    buffer.numberOfChannels *
                    4 / 1024 / 1024
                ).toFixed(2)
        });

    } catch (error) {

        if (requestId !== analysisRequestId) {
            return;
        }

        engineInfo.textContent =
            "Audio Engine: ошибка декодирования";

        console.error(
            "BACKSTAGE Audio Core Error:",
            error
        );
    }
});


/* =====================================
   6. Получаем длительность трека
   ===================================== */

audioPlayer.addEventListener(
    "loadedmetadata",
    function () {

        if (
            currentAudioFile === null ||
            currentAudioURL === null
        ) {
            return;
        }

        if (
            audioPlayer.currentSrc !== currentAudioURL
        ) {
            return;
        }

        if (
            !Number.isFinite(audioPlayer.duration) ||
            audioPlayer.duration < 0
        ) {
            return;
        }

        currentAudioDuration =
            audioPlayer.duration;

        updateAudioSummary();

    }
);


/* Готовность аудиоплеера */

audioPlayer.addEventListener(
    "canplay",
    function () {

        if (
            currentAudioFile === null ||
            currentAudioURL === null
        ) {
            return;
        }

        if (
            audioPlayer.currentSrc !== currentAudioURL
        ) {
            return;
        }

        if (
            audioPlayer.error !== null ||
            audioPlayer.readyState < 3
        ) {
            return;
        }

        playbackStatus = "ready";

        updatePlaybackStatus();

    }
);


/* =====================================
   7. Обработка ошибок воспроизведения
   ===================================== */

audioPlayer.addEventListener(
    "error",
    function () {

        if (
            currentAudioFile === null ||
            currentAudioURL === null
        ) {
            return;
        }

        if (
            audioPlayer.currentSrc !== currentAudioURL
        ) {
            return;
        }

        const mediaError = audioPlayer.error;

        if (mediaError === null) {
            return;
        }

        playbackStatus = "error";

        updatePlaybackStatus();

        console.warn(
            "BACKSTAGE Audio Playback Error",
            {

                fileName: currentAudioFile.name,

                code: mediaError.code,

                message: mediaError.message

            }
        );

    }
);


/* 8. Анимация фирменного логотипа */

const brandSymbol = document.getElementById("brandSymbol");

const logoBars = brandSymbol.querySelectorAll(".logo-bars rect");

const originalHeights = [15, 28, 46, 68];

let logoPlaying = false;
let animationFrame = null;
let animationMix = 0;
let lastFrameTime = 0;

const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);


/* Отрисовка анимации */

function animateLogo(time) {

    const deltaTime = lastFrameTime
        ? Math.min((time - lastFrameTime) / 1000, 0.05)
        : 0.016;

    lastFrameTime = time;

    const target = logoPlaying ? 1 : 0;

    animationMix += (target - animationMix)
        * (1 - Math.exp(-deltaTime * 6));


    logoBars.forEach((bar, index) => {

        const originalHeight = originalHeights[index];

        const waveHeight = 37 + 29 * Math.sin(
            time / 210 - index * 1.45
        );

        const height = reducedMotion.matches
            ? originalHeight
            : originalHeight +
              (waveHeight - originalHeight) * animationMix;

        bar.setAttribute("height", height);
        bar.setAttribute("y", 50 - height / 2);

    });


    if (logoPlaying || animationMix > 0.001) {

        animationFrame = requestAnimationFrame(animateLogo);

    } else {

        logoBars.forEach((bar, index) => {

            bar.setAttribute("height", originalHeights[index]);
            bar.setAttribute("y", 50 - originalHeights[index] / 2);

        });

        animationMix = 0;
        animationFrame = null;
        lastFrameTime = 0;

    }

}


/* Плавный запуск */

function startLogoAnimation() {

    logoPlaying = true;

    if (animationFrame === null) {

        animationFrame = requestAnimationFrame(animateLogo);

    }

}


/* Плавная остановка */

function stopLogoAnimation() {

    logoPlaying = false;

}


/* События аудиоплеера */

audioPlayer.addEventListener("playing", startLogoAnimation);

audioPlayer.addEventListener("pause", stopLogoAnimation);

audioPlayer.addEventListener("ended", stopLogoAnimation);

audioPlayer.addEventListener("waiting", stopLogoAnimation);

audioPlayer.addEventListener("emptied", stopLogoAnimation);

audioPlayer.addEventListener("error", stopLogoAnimation);


/* =====================================
   9. Навигация приложения
   ===================================== */

const navigation = new NavigationEngine();

navigation.init("audio-lab");

console.log(
    "BACKSTAGE Navigation Engine:",
    navigation.getState()
);


/* ========================================
   10. Liquid UI Engine 1.1
   ======================================== */

const liquidUI = new LiquidUI();

liquidUI.init();

console.log("BACKSTAGE Liquid UI 1.1: Ready");


/* ========================================
   11. DESKTOP STUDIO ENGINE
   ======================================== */

const desktopUI = new DesktopUI();

desktopUI.init();

console.log(
    "BACKSTAGE Desktop Studio 1.0: Ready"
);


/* ========================================
   12. BACKSTAGE HOME ENGINE 1.1
   ======================================== */

const homeUI = new HomeUI(navigation);

homeUI.init();

console.log(
    "BACKSTAGE Home 1.1: Ready"
);


/* ========================================
   13. SMART HELP ENGINE 1.0
   ======================================== */

const smartHelp = new SmartHelp();

smartHelp.init();

console.log(
    "BACKSTAGE Smart Help 1.0: Ready"
);

/* 14. Credits 1.0 */
const creditsUI = new CreditsUI(navigation);
creditsUI.init();

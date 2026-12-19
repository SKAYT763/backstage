import { CreditsUI } from "./ui/credits.js";


/* =====================================
   BACKSTAGE by SKAYT
   v0.2.3 ALPHA
   Основная логика приложения
   ===================================== */

import { AudioCore } from "./engine/core.js";
import { SpectrumEngine } from "./engine/spectrum.js";
import { AudioInspector } from "./engine/inspector.js";
import { NavigationEngine } from "./ui/navigation.js";
import { LiquidUI } from "./ui/liquid.js";
import { DesktopUI } from "./ui/desktop.js";
import { HomeUI } from "./ui/home.js";
import { SmartHelp } from "./ui/help.js";
import { InspectorUI } from "./ui/inspector.js";
import { PlayerEngine } from "./engine/player.js";
import { GlobalPlayerController } from "./engine/global-player.js";
import { PlayerUI } from "./ui/player.js";
import { WaveformUI } from "./ui/waveform.js";
import { PlayerMorph } from "./ui/player-morph.js";
import { MiniPlayerUI } from "./ui/mini-player.js";
import { SpectrumUI } from "./ui/spectrum.js";
import { AmbientGlowUI } from "./ui/ambient-glow.js";
import { MiniDockIntegration } from "./ui/mini-dock.js";
import { TimeCalculator } from "./ui/time-calculator.js";


/* =====================================
   AUDIO ENGINES
   ===================================== */

const audioCore = new AudioCore();
const spectrumEngine = new SpectrumEngine();

const audioInspector = new AudioInspector();
const inspectorUI = new InspectorUI();

console.log("BACKSTAGE Audio Inspector 1.0: Ready");


/* 1. Получаем HTML-элементы */

const audioInput = document.getElementById("audioInput");
const audioResults = document.getElementById("audioResults");
const fileName = document.getElementById("fileName");
const audioPlayer = document.getElementById("audioPlayer");
const audioStats = document.getElementById("audioStats");
const waveform = document.getElementById("waveform");

/* =====================================
   BACKSTAGE LIQUID PLAYER 1.0
   ===================================== */

const playerEngine = new PlayerEngine(audioPlayer);

const globalPlayer = new GlobalPlayerController(
    playerEngine
);

const playerUI = new PlayerUI(playerEngine);

playerUI.init();

const waveformUI = new WaveformUI(playerEngine);

/* BACKSTAGE Liquid Morph Engine 1.0 */

const playerMorph = new PlayerMorph();

playerMorph.init();

const miniPlayerUI = new MiniPlayerUI(
    globalPlayer
);

miniPlayerUI.init();

console.log(
    "BACKSTAGE Dual Ambient Player 1.0: Ready"
);

console.log(
    "BACKSTAGE Liquid Morph Engine 1.0: Ready"
);

console.log(
    "BACKSTAGE Real Waveform Engine 1.0: Ready"
);

console.log(
    "BACKSTAGE Liquid Player 1.0: Ready"
);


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

   spectrumEngine.clear();
   spectrumUI.update();


    /* Очистка Audio Inspector */

    currentInspectorResult = null;

    inspectorStatus = "idle";
   inspectorUI.reset();
   

   /* Очистка состояния текущего файла */

currentAudioFile = null;

currentAudioDuration = null;

   playbackStatus = "idle";
   

    /* Очистка аудиоплеера */

    audioPlayer.pause();

    audioPlayer.removeAttribute("src");

    audioPlayer.load();

   playerUI.reset();

   globalPlayer.clearTrack();

   waveformUI.clear();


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

async function runAudioInspector(file, requestId) {

    if (requestId !== analysisRequestId) {
        return;
    }

    inspectorStatus = "analyzing";

    currentInspectorResult = null;

    inspectorUI.loading();

    const startTime = performance.now();

    try {

        const result =
            await audioInspector.inspect(file);

        if (requestId !== analysisRequestId) {
            return;
        }

        currentInspectorResult = result;

        inspectorStatus = "ready";

        updateAudioSummary();

        inspectorUI.render(result);

        console.log(
            "BACKSTAGE Audio Inspector",
            {
                ...result,

                analysisTimeMs:
                    Number(
                        (performance.now() - startTime)
                            .toFixed(2)
                    )
            }
        );

    } catch (error) {

        if (requestId !== analysisRequestId) {
            return;
        }

        currentInspectorResult = null;

        inspectorStatus = "error";

        inspectorUI.error();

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

    playbackInfo.hidden =
        playbackStatus !== "error";

    playbackInfo.textContent =
        playbackStatus === "error"
            ? "Не удалось воспроизвести аудиофайл."
            : "";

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

   /* Передаём информацию в Signature Player */

playerUI.setTrack(file);
   
   globalPlayer.setTrack(file);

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

    engineInfo.hidden = true;
    
    audioStats.appendChild(engineInfo);


   /* Запускаем Audio Inspector */

void runAudioInspector(
    file,
    requestId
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

       
        /* BACKSTAGE Spectrum Engine 1.0 */

        try {

            if (spectrumEngine.load(buffer)) {

               spectrumUI.update();

                console.log(

                    "BACKSTAGE Spectrum Engine 1.0: Ready",

                    {

                        fftSize:
                            spectrumEngine.fftSize,

                        segments:
                            spectrumEngine.segmentCount,

                        sampleRate:
                            spectrumEngine.sampleRate,

                        channels:
                            buffer.numberOfChannels

                    }

                );

            }

        } catch (spectrumError) {

            spectrumEngine.clear();

            console.warn(

                "BACKSTAGE Spectrum Engine Error:",

                spectrumError

            );

        }

       
       /* BACKSTAGE Real Waveform */

try {

    waveformUI.load(buffer);

} catch (waveformError) {

    waveformUI.clear();

    console.warn(
        "BACKSTAGE Waveform Error:",
        waveformError
    );

}

       engineInfo.hidden = true;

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
    "Некоторые инструменты анализа недоступны.";

engineInfo.hidden = false;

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


/* =====================================
   BACKSTAGE TIME CALCULATOR 1.0
   ===================================== */

const timeCalculator = new TimeCalculator();

timeCalculator.init();

console.log(
    "BACKSTAGE Time Calculator 1.0: Ready"
);


/* =====================================
   BACKSTAGE Time Calculator 1.0
   ===================================== */

const timeCalculator = new TimeCalculator();

timeCalculator.init();

console.log(
    "BACKSTAGE Time Calculator 1.0: Ready"
);


/* =====================================
   BACKSTAGE SECTION TRANSITIONS 1.0
   ===================================== */

const sectionMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

const sectionPanels = document.querySelectorAll(
    "[data-module-panel]"
);

const sectionObserver = new MutationObserver(records => {

    if (sectionMotion.matches) return;

    const activatedPanel = records
        .map(record => record.target)
        .find(panel =>
            panel.matches("[data-module-panel]") &&
            !panel.hidden
        );

    if (!activatedPanel) return;

    activatedPanel.classList.remove(
        "backstage-section-enter"
    );

    /* Перезапускаем анимацию при каждом переходе */
    void activatedPanel.offsetWidth;

    activatedPanel.classList.add(
        "backstage-section-enter"
    );

    activatedPanel.addEventListener(
        "animationend",
        () => {
            activatedPanel.classList.remove(
                "backstage-section-enter"
            );
        },
        { once: true }
    );

});

sectionPanels.forEach(panel => {

    sectionObserver.observe(panel, {
        attributes: true,
        attributeFilter: ["hidden"]
    });

});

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


/* =====================================
   BACKSTAGE Mini Dock Integration 1.0
   ===================================== */

const miniDock = new MiniDockIntegration(
    miniPlayerUI,
    navigation
);

miniDock.init();


/* ========================================
   BACKSTAGE Orbital Spectrum 1.0
   ======================================== */

const spectrumUI = new SpectrumUI(
    spectrumEngine,
    miniPlayerUI
);

spectrumUI.init();

console.log(
    "BACKSTAGE Orbital Spectrum 1.0: Ready"
);


console.log(
    "BACKSTAGE Mini Dock Integration 1.0: Ready"
);


/* ========================================
   Mobile Reactive Ambient Glow
   ======================================== */

const ambientGlowUI = new AmbientGlowUI(

    spectrumEngine,

    miniPlayerUI

);

ambientGlowUI.init();

console.log(
    "BACKSTAGE Reactive Ambient Glow 1.0: Ready"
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

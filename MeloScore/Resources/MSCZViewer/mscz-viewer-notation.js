/*
 * MSCZ Viewer Core -> responsive inline SVG renderer for WordPress.
 * Adapted engraving engine; original copyright and license notices are in LICENSE.
 * This entry module deliberately does not load the original Viewer or Editor UI.
 * The compact toolbar is authored for this WordPress integration and sits in
 * the reserved top margin of #notation. The SVG lives in a separate child so
 * page redraws never remove the toolbar.
 */
import * as MSCZViewer from "./core/index.js?ver=1.1.0";
import { createCoreAudioPlayer } from "./mscz-viewer-synth.js";
import { playbackCursorRectInViewBox } from "./mscz-viewer-cursor.js";

let fontsReady = null;
const mounted = new WeakMap();
const DEFAULT_TEXT_FONT_FAMILY = "jf open 粉圓 2.1";
const loadedUserFontFiles = new Set();

const SCORE_TEXT_STYLE_IDS = [
    MSCZViewer.Sid.titleFontFace,
    MSCZViewer.Sid.subTitleFontFace,
    MSCZViewer.Sid.composerFontFace,
    MSCZViewer.Sid.lyricistFontFace,
    MSCZViewer.Sid.lyricsOddFontFace,
    MSCZViewer.Sid.lyricsEvenFontFace,
];

async function ensureUserTextFonts(options) {
    const fonts = Array.isArray(options.uploadedFonts) ? options.uploadedFonts : [];
    const availableFamilies = new Set();

    for (const font of fonts) {
        if (!font || typeof font.family !== "string" || typeof font.url !== "string") continue;
        const family = font.family.trim();
        const url = new URL(font.url, document.baseURI).href;
        if (!family || !url) continue;

        const cacheKey = `${url}|${family}|${Boolean(font.bold)}|${Boolean(font.italic)}`;
        try {
            if (!loadedUserFontFiles.has(cacheKey)) {
                const response = await fetch(url, { credentials: "omit" });
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const bytes = new Uint8Array(await response.arrayBuffer());
                if (!bytes.length) throw new Error("The font file is empty");
                MSCZViewer.fontsDatabase().addFont(family, bytes, {
                    bold: Boolean(font.bold),
                    italic: Boolean(font.italic)
                });
                loadedUserFontFiles.add(cacheKey);
            }
            availableFamilies.add(family);
        } catch (error) {
            console.warn("Could not load uploaded score font:", family, error);
        }
    }

    options.loadedUserFontFamilies = [...availableFamilies];
}

function applyScoreTextFont(score, options) {
    const fallbackFamily = options.textFontFamily || DEFAULT_TEXT_FONT_FAMILY;
    const uploadedFamilies = Array.isArray(options.loadedUserFontFamilies)
        ? options.loadedUserFontFamilies
        : [];
    const uploadedSet = new Set(uploadedFamilies.map(name => String(name).trim().toLocaleLowerCase()));
    const style = score.style();

    // Keep the family saved in the score only when that family is installed by the user.
    // Otherwise use the selected built-in fallback family.
    for (const styleId of SCORE_TEXT_STYLE_IDS) {
        const scoreFamily = String(style.styleSt(styleId) || "").trim();
        style.set(styleId, uploadedSet.has(scoreFamily.toLocaleLowerCase()) ? scoreFamily : fallbackFamily);
    }
    MSCZViewer.setScoreTextFontFamilyOverride(fallbackFamily, uploadedFamilies);
}

function asElement(target) {
    if (typeof target === "string") {
        const el = document.querySelector(target);
        if (!el) throw new Error("找不到樂譜容器：" + target);
        return el;
    }
    if (!(target instanceof Element)) throw new TypeError("target 必須係 HTML element 或 CSS selector");
    return target;
}

// Shared fullscreen-state helper. Keep this at module scope so both the layout
// controller and the outer page-rendering function can safely use it during
// the initial render (before any page navigation occurs).
function isElementFullscreen(element) {
    return Boolean(element && (
        document.fullscreenElement === element
        || document.webkitFullscreenElement === element
    ));
}

function findSource(element, explicitSource) {
    if (explicitSource) return String(explicitSource);
    const nestedLink = element.querySelector?.("a[href]");
    const ownHref = element.matches?.("a[href]") ? element.getAttribute("href") : null;
    const candidates = [
        element.dataset.msczViewerScoreUrl,
        element.dataset.scoreUrl,
        element.getAttribute("data-score-url"),
        ownHref,
        nestedLink?.getAttribute("href"),
        (element.textContent || "").trim(),
    ];
    const value = candidates.find(v => typeof v === "string" && v.trim());
    if (!value) throw new Error("#notation 未有 MSCZ URL。請設定 data-score-url，或在容器內放一條連結。");
    return value.trim();
}

function trailingSlash(value) {
    return value.endsWith("/") ? value : value + "/";
}

async function ensureFonts(options) {
    if (MSCZViewer.fontsInitialized()) return;
    if (!fontsReady) {
        const defaultFontsUrl = new URL("./fonts/", import.meta.url).href;
        const fontsUrl = trailingSlash(new URL(options.fontsUrl || defaultFontsUrl, document.baseURI).href);
        fontsReady = MSCZViewer.initEngravingFonts(async relativePath => {
            const url = new URL(relativePath, fontsUrl).href;
            const response = await fetch(url, { credentials: options.credentials || "same-origin" });
            if (!response.ok) throw new Error("載入樂譜字體資源失敗：" + url + " (HTTP " + response.status + ")");
            return await response.arrayBuffer();
        }).catch(error => {
            fontsReady = null;
            throw error;
        });
    }
    await fontsReady;
}

function iconSvg(name) {
    const common = 'viewBox="0 0 24 24" aria-hidden="true" focusable="false"';
    const paths = {
        play: `<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>`,
        pause: `<path d="M7 5.5h4v13H7zM14 5.5h4v13h-4z" fill="currentColor"/>`,
        stop: `<rect x="6.5" y="6.5" width="11" height="11" rx="1" fill="currentColor"/>`,
        metronome: `<path d="M9 3.5h6l4.4 16H4.6L9 3.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m12 16 3.8-8M12 16l-1.4-1.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8 19.5h8" stroke="currentColor" stroke-width="1.5"/>`,
        reset: `<path d="M3.5 11a8.5 8.5 0 1 1 2.2 5.7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M3.5 4.8v6.1h6.1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
        print: `<path d="M7 8V3.8h10V8M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 14h10v6.2H7z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M18 11.5h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
        fullscreen: `<path d="M8.5 3.8H4v4.5M15.5 3.8H20v4.5M20 15.5V20h-4.5M4 15.5V20h4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
        fullscreenExit: `<path d="M4 8.5h4.5V4M20 8.5h-4.5V4M20 15.5h-4.5V20M4 15.5h4.5V20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    };
    return `<svg ${common}>${paths[name] || ""}</svg>`;
}

function scoreFilename(url) {
    try {
        const pathname = new URL(url, document.baseURI).pathname;
        const last = pathname.split("/").filter(Boolean).pop() || "score.mscz";
        return decodeURIComponent(last);
    } catch {
        return "score.mscz";
    }
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[character]);
}

function createNotationLayout(element, options, getApi) {
    const scoreHost = document.createElement("div");
    scoreHost.className = "mscz-viewer-score";
    scoreHost.setAttribute("aria-live", "off");

    // Touch devices can turn horizontal swipes over the score into page changes.
    // Vertical gestures remain native so long scores can still scroll inside fullscreen.
    let swipeStart = null;
    const swipeThreshold = 52;
    const swipeMaxDuration = 1100;
    const shouldIgnoreSwipe = target => Boolean(target && target.closest && target.closest(
        "button, a, input, select, textarea, [contenteditable=\"true\"], [role=\"button\"]"
    ));
    const onScoreTouchStart = event => {
        if (event.touches.length !== 1 || shouldIgnoreSwipe(event.target)) {
            swipeStart = null;
            return;
        }
        const touch = event.touches[0];
        swipeStart = { x: touch.clientX, y: touch.clientY, at: Date.now() };
    };
    const onScoreTouchEnd = event => {
        if (!swipeStart || event.changedTouches.length !== 1) {
            swipeStart = null;
            return;
        }
        const touch = event.changedTouches[0];
        const deltaX = touch.clientX - swipeStart.x;
        const deltaY = touch.clientY - swipeStart.y;
        const elapsed = Date.now() - swipeStart.at;
        swipeStart = null;
        if (elapsed > swipeMaxDuration
            || Math.abs(deltaX) < swipeThreshold
            || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

        const viewer = getApi();
        if (!viewer) return;
        if (deltaX < 0) {
            if (viewer.currentPage < viewer.pageCount) {
                viewer.nextPage();
            } else {
                window.webkit?.messageHandlers?.viewerState?.postMessage({ type: "pageBoundary", direction: "next" });
            }
        } else if (deltaX > 0) {
            if (viewer.currentPage > 1) {
                viewer.previousPage();
            } else {
                window.webkit?.messageHandlers?.viewerState?.postMessage({ type: "pageBoundary", direction: "previous" });
            }
        }
    };
    const onScoreTouchCancel = () => { swipeStart = null; };
    scoreHost.addEventListener("touchstart", onScoreTouchStart, { passive: true });
    scoreHost.addEventListener("touchend", onScoreTouchEnd, { passive: true });
    scoreHost.addEventListener("touchcancel", onScoreTouchCancel, { passive: true });

    let toolbar = null;
    let pageCurrent = null;
    let pageTotal = null;
    let prevButton = null;
    let nextButton = null;
    let barInput = null;
    let playButton = null;
    let stopButton = null;
    let fullscreenButton = null;
    let metronomeButton = null;
    let tempoButton = null;
    let tempoPopover = null;
    let tempoSlider = null;
    let tempoValueLabel = null;
    let tempoReadout = null;
    let tempoResetButton = null;
    let tempoBaseBpm = 0;
    let tempoMinBpm = 0;
    let tempoMaxBpm = 0;
    let playbackStatus = "stopped";
    let playbackReady = false;
    let transpositionSemitones = 0;
    let transpositionReady = false;
    const buttons = new Map();
    const handlers = Object.assign({}, options.menuActions || {});
    const cleanups = [];

    const legacyAliases = {
        playMIDIHandler: "playMIDI",
        stopMIDIHandler: "stopMIDI",
        toggleMetronome: "metronome",
        transDownHandler: "transDown",
        transResetHandler: "transReset",
        transUpHandler: "transUp",
        gotoBarHandler: "gotoBarInput",
        prevPage: "prePage",
        nextPage: "nextPage",
        printPDF: "printPDF",
        toggleFullScreen: "fullScrnBtn",
    };

    function makeButton(id, title, content, extraClass = "") {
        const button = document.createElement("button");
        button.type = "button";
        button.id = id;
        button.className = `btn-tool ${extraClass}`.trim();
        button.title = title;
        button.setAttribute("aria-label", title);
        button.innerHTML = content;
        buttons.set(id, button);
        return button;
    }

    function separator() {
        const line = document.createElement("span");
        line.className = "mscz-viewer-menu-divider";
        line.setAttribute("aria-hidden", "true");
        return line;
    }

    function invokeAction(id, event, value) {
        const handler = handlers[id];
        if (typeof handler === "function") return handler(getApi(), event, value);
        return undefined;
    }

    function invokeToolbarActionSafely(id, event, value) {
        try {
            const result = invokeAction(id, event, value);
            if (result && typeof result.then === "function") {
                result.catch(error => {
                    console.error(`MSCZ Viewer ${id} 操作失敗：`, error);
                    window.alert("樂譜操作失敗：" + (error?.message || String(error)));
                });
            }
            return result;
        } catch (error) {
            console.error(`MSCZ Viewer ${id} 操作失敗：`, error);
            window.alert("樂譜操作失敗：" + (error?.message || String(error)));
            return false;
        }
    }

    async function toggleFullscreen() {
        const isFullscreen = document.fullscreenElement === element || document.webkitFullscreenElement === element;
        try {
            if (isFullscreen) {
                const exit = document.exitFullscreen || document.webkitExitFullscreen;
                if (exit) await exit.call(document);
            } else {
                const request = element.requestFullscreen || element.webkitRequestFullscreen;
                if (request) await request.call(element);
            }
        } catch (error) {
            console.warn("MSCZ Viewer 全螢幕切換失敗：", error);
        }
        updateFullscreenButton();
    }

    function updateFullscreenButton() {
        if (!fullscreenButton) return;
        const isFullscreen = document.fullscreenElement === element || document.webkitFullscreenElement === element;
        fullscreenButton.innerHTML = iconSvg(isFullscreen ? "fullscreenExit" : "fullscreen");
        const title = isFullscreen ? "離開全螢幕" : "全螢幕";
        fullscreenButton.title = title;
        fullscreenButton.setAttribute("aria-label", title);
    }

    function positionTempoPopover() {
        if (!tempoPopover || tempoPopover.hidden || !tempoButton) return;
        const rootRect = element.getBoundingClientRect();
        const buttonRect = tempoButton.getBoundingClientRect();
        const popoverWidth = tempoPopover.offsetWidth || 270;
        const popoverHeight = tempoPopover.offsetHeight || 78;
        const maxLeft = Math.max(8, rootRect.width - popoverWidth - 8);
        const left = Math.max(8, Math.min(buttonRect.left - rootRect.left, maxLeft));
        let top = buttonRect.bottom - rootRect.top + 8;
        if (top + popoverHeight > rootRect.height - 8) {
            top = Math.max(8, buttonRect.top - rootRect.top - popoverHeight - 8);
        }
        tempoPopover.style.left = `${left}px`;
        tempoPopover.style.top = `${top}px`;
    }

    function setTempoPopoverOpen(open) {
        if (!tempoPopover || !tempoButton) return;
        const shouldOpen = Boolean(open);
        tempoPopover.hidden = !shouldOpen;
        tempoButton.setAttribute("aria-expanded", String(shouldOpen));
        if (shouldOpen) {
            positionTempoPopover();
            tempoSlider?.focus({ preventScroll: true });
        }
    }

    function setTempoState(baseBpm, currentBpm, minBpm, maxBpm) {
        tempoBaseBpm = Math.max(0, Math.round(Number(baseBpm) || 0));
        tempoMinBpm = Math.max(1, Math.round(Number(minBpm) || tempoBaseBpm || 1));
        tempoMaxBpm = Math.max(tempoMinBpm, Math.round(Number(maxBpm) || tempoBaseBpm || tempoMinBpm));
        const current = Math.max(tempoMinBpm, Math.min(tempoMaxBpm, Math.round(Number(currentBpm) || tempoBaseBpm || tempoMinBpm)));
        if (tempoSlider) {
            tempoSlider.min = String(tempoMinBpm);
            tempoSlider.max = String(tempoMaxBpm);
            tempoSlider.value = String(current);
            tempoSlider.disabled = !tempoBaseBpm;
        }
        if (tempoValueLabel) tempoValueLabel.textContent = String(current);
        if (tempoReadout) tempoReadout.textContent = `${current} BPM`;
        if (tempoButton) {
            tempoButton.disabled = !tempoBaseBpm;
            tempoButton.title = tempoBaseBpm
                ? `調整速度：${current} BPM（原譜 ${tempoBaseBpm} BPM）`
                : "等待樂譜載入速度資料";
            tempoButton.setAttribute("aria-label", tempoButton.title);
        }
        if (tempoResetButton) {
            tempoResetButton.disabled = !tempoBaseBpm || current === tempoBaseBpm;
            tempoResetButton.title = `回復樂譜原本速度（${tempoBaseBpm || "—"} BPM）`;
            tempoResetButton.setAttribute("aria-label", tempoResetButton.title);
        }
    }

    function setMetronomeActive(active) {
        if (!metronomeButton) return;
        const isActive = Boolean(active);
        metronomeButton.classList.toggle("is-active", isActive);
        metronomeButton.setAttribute("aria-pressed", String(isActive));
        const title = isActive ? "關閉拍子機（跟隨樂譜速度）" : "拍子機（跟隨樂譜速度）";
        metronomeButton.title = title;
        metronomeButton.setAttribute("aria-label", title);
    }

    function refreshActionStates() {
        const actionRequired = ["playMIDI", "stopMIDI", "metronome", "transDown", "transReset", "transUp"];
        for (const id of actionRequired) {
            const button = buttons.get(id);
            if (button) {
                button.disabled = typeof handlers[id] !== "function"
                    || (!transpositionReady && id.startsWith("trans"))
                    || (id === "transReset" && transpositionSemitones === 0)
                    || (id === "playMIDI" && (!playbackReady || playbackStatus === "starting"))
                    || (id === "stopMIDI" && (!playbackReady || playbackStatus === "stopped"));
            }
        }
        if (barInput) {
            barInput.disabled = typeof handlers.gotoBarInput !== "function"
                || !playbackReady || playbackStatus !== "stopped";
        }
    }

    function setAction(name, handler) {
        const normalized = legacyAliases[name] || name;
        if (typeof handler === "function") handlers[normalized] = handler;
        else delete handlers[normalized];
        refreshActionStates();
    }

    function bindLegacy(legacyHandlers = {}) {
        for (const [legacyName, targetName] of Object.entries(legacyAliases)) {
            if (typeof legacyHandlers[legacyName] === "function") handlers[targetName] = legacyHandlers[legacyName];
        }
        refreshActionStates();
    }

    function setTranspositionState(semitones, ready = true) {
        transpositionSemitones = Number.isInteger(semitones) ? semitones : 0;
        transpositionReady = Boolean(ready);
        const description = transpositionSemitones === 0
            ? "原調"
            : `${transpositionSemitones > 0 ? "升高" : "降低"} ${Math.abs(transpositionSemitones)} 個半音`;
        const labels = {
            transDown: `降 Key 一個半音（目前：${description}）`,
            transReset: `回復原調（目前：${description}）`,
            transUp: `升 Key 一個半音（目前：${description}）`,
        };
        for (const [id, title] of Object.entries(labels)) {
            const button = buttons.get(id);
            if (button) {
                button.title = title;
                button.setAttribute("aria-label", title);
                button.setAttribute("aria-pressed", String(id === "transReset" && transpositionSemitones !== 0));
            }
        }
        if (toolbar) toolbar.dataset.transpositionSemitones = String(transpositionSemitones);
        refreshActionStates();
    }

    function setPageState(current, total, pageEnd = current) {
        if (pageCurrent) pageCurrent.textContent = pageEnd > current ? `${current}–${pageEnd}` : String(current || 1);
        if (pageTotal) pageTotal.textContent = String(total || 0);
        if (prevButton) prevButton.disabled = !total || current <= 1;
        if (nextButton) nextButton.disabled = !total || pageEnd >= total;
    }

    let lastNotifiedBar = null;
    let lastNotifiedMaxBar = null;
    let lastNotifiedReady = null;

    function setPlaybackState(status, barNumber = 1, maxBar = 0, ready = playbackReady) {
        const previousStatus = playbackStatus;
        playbackStatus = status;
        playbackReady = Boolean(ready);
        const normalizedBar = Math.max(1, Math.trunc(Number(barNumber) || 1));
        const normalizedMaxBar = Math.max(0, Math.trunc(Number(maxBar) || 0));
        const playbackStateChanged = previousStatus !== status
            || lastNotifiedBar !== normalizedBar
            || lastNotifiedMaxBar !== normalizedMaxBar
            || lastNotifiedReady !== playbackReady;
        if (playbackStateChanged && typeof options.onPlaybackStateChange === "function") {
            options.onPlaybackStateChange(status, {
                isPlaying: status === "playing",
                barNumber: normalizedBar,
                maxBar: normalizedMaxBar,
            });
            lastNotifiedBar = normalizedBar;
            lastNotifiedMaxBar = normalizedMaxBar;
            lastNotifiedReady = playbackReady;
        }
        if (barInput) {
            if (maxBar > 0) barInput.max = String(maxBar);
            barInput.value = String(Math.max(1, Math.min(maxBar || Number.MAX_SAFE_INTEGER, Math.trunc(Number(barNumber) || 1))));
            barInput.title = maxBar > 0 ? `播放起始／目前小節（1–${maxBar}）` : "播放起始／目前小節";
        }
        if (playButton) {
            const playing = status === "playing";
            const title = status === "starting" ? "正在準備播放" : playing ? "暫停播放" : status === "paused" ? "繼續播放" : "播放";
            playButton.innerHTML = iconSvg(playing ? "pause" : "play");
            playButton.title = title;
            playButton.setAttribute("aria-label", title);
            playButton.setAttribute("aria-pressed", String(playing));
            playButton.classList.toggle("is-active", playing);
        }
        if (stopButton) {
            stopButton.title = "停止播放並回到第 1 小節";
            stopButton.setAttribute("aria-label", "停止播放並回到第 1 小節");
        }
        refreshActionStates();
    }

    // Draw the Core's playback-cursor rectangle over the currently displayed SVG page.
    // Core coordinates are returned in inches relative to the page; map them through
    // the SVG viewBox so the cursor stays aligned at every responsive display size.
    function setPlaybackCursor(bounds, pageDimensions, pageNumber = null) {
        const svg = pageNumber
            ? scoreHost.querySelector(`svg[data-score-page="${Number(pageNumber)}"]`)
            : scoreHost.querySelector(".mscz-page-sheet svg");
        if (!bounds || !pageDimensions || !(pageDimensions.width > 0) || !(pageDimensions.height > 0) || !svg) {
            svg?.querySelector(".mscz-viewer-playback-cursor-layer")?.remove();
            return;
        }

        let viewBox = svg.viewBox?.baseVal;
        // While fullscreen, the SVG viewBox is cropped to the visible notation.
        // Playback cursor coordinates are still page-relative, so map them using
        // the original full-page viewBox retained before the crop.
        if (isElementFullscreen(element)) {
            const original = fullscreenSvgOriginals.get(svg);
            if (original?.viewBox) {
                const values = original.viewBox.trim().split(/[\s,]+/).map(Number);
                if (values.length === 4 && values.every(Number.isFinite)
                    && values[2] > 0 && values[3] > 0) {
                    viewBox = { x: values[0], y: values[1], width: values[2], height: values[3] };
                }
            }
        }
        const cursorRect = playbackCursorRectInViewBox(bounds, pageDimensions, viewBox);
        if (!cursorRect) return;

        let layer = svg.querySelector(".mscz-viewer-playback-cursor-layer");
        if (!layer) {
            const svgNs = "http://www.w3.org/2000/svg";
            layer = document.createElementNS(svgNs, "g");
            layer.setAttribute("class", "mscz-viewer-playback-cursor-layer");
            layer.setAttribute("aria-hidden", "true");
            layer.setAttribute("pointer-events", "none");
            const rect = document.createElementNS(svgNs, "rect");
            rect.setAttribute("class", "mscz-viewer-playback-cursor");
            rect.setAttribute("fill", "#168fe5");
            rect.setAttribute("fill-opacity", "0.92");
            layer.appendChild(rect);
            svg.appendChild(layer);
        }

        const rect = layer.firstElementChild;
        rect.setAttribute("x", String(cursorRect.x));
        rect.setAttribute("y", String(cursorRect.y));
        rect.setAttribute("width", String(cursorRect.width));
        rect.setAttribute("height", String(cursorRect.height));
    }


    function buildToolbar() {
        toolbar = document.createElement("div");
        toolbar.className = "modern-menu mscz-viewer-toolbar";
        toolbar.setAttribute("role", "toolbar");
        toolbar.setAttribute("aria-label", "樂譜控制工具列");

        playButton = makeButton("playMIDI", "播放", iconSvg("play"));
        playButton.setAttribute("aria-pressed", "false");
        playButton.addEventListener("click", event => invokeToolbarActionSafely("playMIDI", event));
        toolbar.appendChild(playButton);

        const barLabel = document.createElement("label");
        barLabel.htmlFor = "gotoBarInput";
        barLabel.className = "mscz-viewer-bar-label";
        barLabel.textContent = "Bar:";
        toolbar.appendChild(barLabel);
        barInput = document.createElement("input");
        barInput.type = "number";
        barInput.id = "gotoBarInput";
        barInput.className = "mscz-viewer-bar-input";
        barInput.value = "1";
        barInput.min = "1";
        barInput.step = "1";
        barInput.inputMode = "numeric";
        barInput.title = "播放起始／目前小節";
        barInput.setAttribute("aria-label", "跳至小節");
        barInput.addEventListener("change", event => {
            if (typeof handlers.gotoBarInput === "function") {
                handlers.gotoBarInput(getApi(), event, Math.max(1, Math.trunc(Number(barInput.value) || 1)));
            }
        });
        barInput.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                barInput.dispatchEvent(new Event("change", { bubbles: true }));
            }
        });
        toolbar.appendChild(barInput);

        stopButton = makeButton("stopMIDI", "停止播放並回到第 1 小節", iconSvg("stop"));
        stopButton.addEventListener("click", event => invokeToolbarActionSafely("stopMIDI", event));
        toolbar.appendChild(stopButton);
        toolbar.appendChild(separator());

        tempoButton = document.createElement("button");
        tempoButton.type = "button";
        tempoButton.className = "btn-tool mscz-viewer-tempo-button";
        tempoButton.title = "等待樂譜載入速度資料";
        tempoButton.setAttribute("aria-label", tempoButton.title);
        tempoButton.setAttribute("aria-haspopup", "dialog");
        tempoButton.setAttribute("aria-expanded", "false");
        tempoButton.disabled = true;
        tempoButton.innerHTML = '<span class="mscz-viewer-tempo-note" aria-hidden="true">♩</span><span class="mscz-viewer-tempo-equals" aria-hidden="true">=</span><span class="mscz-viewer-tempo-value">—</span>';
        tempoValueLabel = tempoButton.querySelector(".mscz-viewer-tempo-value");
        tempoButton.addEventListener("click", event => {
            event.preventDefault();
            setTempoPopoverOpen(tempoPopover?.hidden);
        });
        toolbar.appendChild(tempoButton);

        tempoPopover = document.createElement("div");
        tempoPopover.className = "mscz-viewer-tempo-popover";
        tempoPopover.hidden = true;
        tempoPopover.setAttribute("role", "dialog");
        tempoPopover.setAttribute("aria-label", "調整樂譜速度");
        tempoPopover.innerHTML = `
            <div class="mscz-viewer-tempo-popover-heading">
                <span>播放速度</span>
                <output class="mscz-viewer-tempo-readout">— BPM</output>
            </div>
            <div class="mscz-viewer-tempo-slider-row">
                <span class="mscz-viewer-tempo-edge">慢</span>
                <input class="mscz-viewer-tempo-slider" type="range" min="40" max="180" step="1" value="73" aria-label="播放速度 BPM">
                <span class="mscz-viewer-tempo-edge">快</span>
                <button class="mscz-viewer-tempo-reset" type="button" title="回復樂譜原本速度" aria-label="回復樂譜原本速度">${iconSvg("reset")}</button>
            </div>`;
        tempoSlider = tempoPopover.querySelector(".mscz-viewer-tempo-slider");
        tempoReadout = tempoPopover.querySelector(".mscz-viewer-tempo-readout");
        tempoResetButton = tempoPopover.querySelector(".mscz-viewer-tempo-reset");
        tempoSlider.addEventListener("input", event => {
            invokeToolbarActionSafely("tempoChange", event, Number(tempoSlider.value));
        });
        tempoResetButton.addEventListener("click", event => {
            if (!tempoBaseBpm) return;
            tempoSlider.value = String(tempoBaseBpm);
            invokeToolbarActionSafely("tempoChange", event, tempoBaseBpm);
        });
        const onTempoOutsidePointer = event => {
            if (tempoPopover.hidden) return;
            if (tempoPopover.contains(event.target) || tempoButton.contains(event.target)) return;
            setTempoPopoverOpen(false);
        };
        const onTempoEscape = event => {
            if (event.key === "Escape" && !tempoPopover.hidden) {
                setTempoPopoverOpen(false);
                tempoButton.focus({ preventScroll: true });
            }
        };
        const onTempoPositionChange = () => positionTempoPopover();
        document.addEventListener("pointerdown", onTempoOutsidePointer, true);
        document.addEventListener("keydown", onTempoEscape);
        window.addEventListener("resize", onTempoPositionChange, { passive: true });
        cleanups.push(() => document.removeEventListener("pointerdown", onTempoOutsidePointer, true));
        cleanups.push(() => document.removeEventListener("keydown", onTempoEscape));
        cleanups.push(() => window.removeEventListener("resize", onTempoPositionChange));

        metronomeButton = makeButton("metronome", "拍子機（跟隨樂譜速度）", iconSvg("metronome"));
        metronomeButton.setAttribute("aria-pressed", "false");
        metronomeButton.addEventListener("click", event => {
            const result = invokeAction("metronome", event);
            if (result && typeof result.then === "function") {
                result.catch(error => console.error("MSCZ Viewer 拍子機啟動失敗：", error));
            }
        });
        toolbar.appendChild(metronomeButton);
        toolbar.appendChild(separator());
        const transDownButton = makeButton("transDown", "降 Key 一個半音", '<span class="mscz-viewer-accidental-label">♭</span>', "symbol-btn");
        transDownButton.addEventListener("click", event => invokeToolbarActionSafely("transDown", event));
        const transResetButton = makeButton("transReset", "回復原調", '<span class="mscz-viewer-accidental-label">♮</span>', "symbol-btn");
        transResetButton.addEventListener("click", event => invokeToolbarActionSafely("transReset", event));
        const transUpButton = makeButton("transUp", "升 Key 一個半音", '<span class="mscz-viewer-accidental-label">♯</span>', "symbol-btn");
        transUpButton.addEventListener("click", event => invokeToolbarActionSafely("transUp", event));
        toolbar.append(transDownButton, transResetButton, transUpButton);
        toolbar.appendChild(separator());

        const pagination = document.createElement("div");
        pagination.className = "mscz-viewer-pagination";
        prevButton = makeButton("prePage", "上一頁", '<span class="mscz-viewer-nav-arrow">‹</span>', "nav-btn");
        prevButton.addEventListener("click", event => {
            if (typeof handlers.prePage === "function") handlers.prePage(getApi(), event);
            else getApi()?.previousPage();
        });
        const indicator = document.createElement("span");
        indicator.className = "page-indicator";
        indicator.innerHTML = 'Page <span id="currentPage">1</span> / <span id="totalPage">—</span>';
        pageCurrent = indicator.querySelector("#currentPage");
        pageTotal = indicator.querySelector("#totalPage");
        nextButton = makeButton("nextPage", "下一頁", '<span class="mscz-viewer-nav-arrow">›</span>', "nav-btn");
        nextButton.addEventListener("click", event => {
            if (typeof handlers.nextPage === "function") handlers.nextPage(getApi(), event);
            else getApi()?.nextPage();
        });
        pagination.append(prevButton, indicator, nextButton);
        toolbar.appendChild(pagination);
        toolbar.appendChild(separator());

        const printButton = makeButton("printPDF", "輸出 PDF 並列印", iconSvg("print"));
        printButton.disabled = false;
        printButton.addEventListener("click", event => {
            if (typeof handlers.printPDF === "function") handlers.printPDF(getApi(), event);
            else getApi()?.printAllPages();
        });
        toolbar.appendChild(printButton);

        fullscreenButton = makeButton("fullScrnBtn", "全螢幕", iconSvg("fullscreen"));
        fullscreenButton.disabled = false;
        fullscreenButton.addEventListener("click", event => {
            if (typeof handlers.fullScrnBtn === "function") handlers.fullScrnBtn(getApi(), event);
            else toggleFullscreen();
        });
        toolbar.appendChild(fullscreenButton);


        refreshActionStates();
        setPageState(1, 0);
    }

    if (options.showMenu !== false) buildToolbar();
    if (toolbar && tempoPopover) element.replaceChildren(toolbar, scoreHost, tempoPopover);
    else if (toolbar) element.replaceChildren(toolbar, scoreHost);
    else element.replaceChildren(scoreHost);

    cleanups.push(() => scoreHost.removeEventListener("touchstart", onScoreTouchStart));
    cleanups.push(() => scoreHost.removeEventListener("touchend", onScoreTouchEnd));
    cleanups.push(() => scoreHost.removeEventListener("touchcancel", onScoreTouchCancel));

    // Keep the fullscreen player within the real visible viewport, then crop the
    // score SVG to its painted notation bounds. MuseScore page SVGs include large
    // paper margins; fitting the whole paper makes the music unnecessarily small.
    const fullscreenSvgOriginals = new WeakMap();

    // During a page turn the outgoing SVG is deliberately the first child in the
    // temporary stage. Layout and fullscreen fitting must target the incoming
    // page, otherwise the new page briefly keeps its un-fitted 100% CSS size and
    // only shrinks after the outgoing page is removed.
    const getCurrentPageSvg = () => scoreHost.querySelector(
        ".mscz-page-turn-stage .mscz-page-turn-incoming svg"
    ) || scoreHost.querySelector(":scope > .mscz-page-sheet svg") || scoreHost.querySelector("svg");

    const restoreFullscreenScoreView = () => {
        const svg = getCurrentPageSvg();
        if (!svg) return;
        const original = fullscreenSvgOriginals.get(svg);
        if (!original) return;
        if (original.viewBox) svg.setAttribute("viewBox", original.viewBox);
        if (original.width) svg.setAttribute("width", original.width);
        if (original.height) svg.setAttribute("height", original.height);
        if (original.preserveAspectRatio) {
            svg.setAttribute("preserveAspectRatio", original.preserveAspectRatio);
        }
        fullscreenSvgOriginals.delete(svg);
    };

    const fitFullscreenScoreToContent = (targetSvg = null) => {
        if (!isElementFullscreen(element)) return;
        const svg = targetSvg || getCurrentPageSvg();
        if (!svg || !svg.isConnected) return;

        if (!fullscreenSvgOriginals.has(svg)) {
            fullscreenSvgOriginals.set(svg, {
                viewBox: svg.getAttribute("viewBox"),
                width: svg.getAttribute("width"),
                height: svg.getAttribute("height"),
                preserveAspectRatio: svg.getAttribute("preserveAspectRatio"),
            });
        }

        // The renderer wraps all visible items for a page in this group.
        // Rendering without a paper background keeps the page-sized white rect
        // out of getBBox(), so only notation, text, and symbols are measured.
        const pageGroup = svg.querySelector('g[class^="page_"]') || svg.querySelector("g");
        if (!pageGroup || typeof pageGroup.getBBox !== "function") return;

        let bounds;
        try {
            bounds = pageGroup.getBBox();
        } catch (_) {
            return;
        }
        if (!bounds || !Number.isFinite(bounds.x) || !Number.isFinite(bounds.y)
            || !(bounds.width > 0) || !(bounds.height > 0)) return;

        // A small safety margin protects noteheads, ledger lines, lyrics and
        // articulation marks from being clipped by their exact geometric bounds.
        const padX = Math.max(8, bounds.width * 0.018);
        const padY = Math.max(10, bounds.height * 0.018);
        const x = bounds.x - padX;
        const y = bounds.y - padY;
        const width = bounds.width + padX * 2;
        const height = bounds.height + padY * 2;

        svg.setAttribute("viewBox", `${x} ${y} ${width} ${height}`);
        // Give the cropped SVG the cropped aspect ratio. CSS sizes it into the
        // available screen area; preserveAspectRatio prevents any distortion.
        svg.setAttribute("width", `${width}px`);
        svg.setAttribute("height", `${height}px`);
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    };

    const syncFullscreenViewport = () => {
        if (!isElementFullscreen(element)) {
            element.classList.remove("mscz-viewer-is-fullscreen");
            element.style.removeProperty("--mscz-viewer-fullscreen-height");
            element.style.removeProperty("--mscz-viewer-fullscreen-score-inset");
            restoreFullscreenScoreView();
            return;
        }

        element.classList.add("mscz-viewer-is-fullscreen");
        const visualHeight = window.visualViewport && Number(window.visualViewport.height) > 0
            ? Number(window.visualViewport.height)
            : Number(window.innerHeight || document.documentElement.clientHeight || 0);
        if (visualHeight > 0) {
            element.style.setProperty(
                "--mscz-viewer-fullscreen-height",
                `${Math.round(visualHeight)}px`
            );
        }

        // Keep the score clear of the overlaid toolbar while using the rest of
        // the screen. Measure it instead of hard-coding an iPad-specific height.
        const toolbarRect = toolbar?.getBoundingClientRect();
        const scoreInset = toolbarRect && toolbarRect.height > 0
            ? Math.ceil(toolbarRect.bottom + 8)
            : 12;
        element.style.setProperty("--mscz-viewer-fullscreen-score-inset", `${scoreInset}px`);
        fitFullscreenScoreToContent();
    };

    const refreshFullscreenLayout = () => {
        syncFullscreenViewport();
        if (typeof window.requestAnimationFrame === "function") {
            window.requestAnimationFrame(() => {
                syncFullscreenViewport();
                window.requestAnimationFrame(syncFullscreenViewport);
            });
        }
        updateFullscreenButton();
    };

    const onFullscreenChange = () => refreshFullscreenLayout();
    const onViewportResize = () => syncFullscreenViewport();
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    window.addEventListener("resize", onViewportResize, { passive: true });
    window.addEventListener("orientationchange", onViewportResize, { passive: true });
    if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", onViewportResize, { passive: true });
    }
    cleanups.push(() => document.removeEventListener("fullscreenchange", onFullscreenChange));
    cleanups.push(() => document.removeEventListener("webkitfullscreenchange", onFullscreenChange));
    cleanups.push(() => window.removeEventListener("resize", onViewportResize));
    cleanups.push(() => window.removeEventListener("orientationchange", onViewportResize));
    if (window.visualViewport) {
        cleanups.push(() => window.visualViewport.removeEventListener("resize", onViewportResize));
    }
    cleanups.push(() => {
        element.classList.remove("mscz-viewer-is-fullscreen");
        element.style.removeProperty("--mscz-viewer-fullscreen-height");
    });

    return {
        toolbar,
        scoreHost,
        setPageState,
        setTranspositionState,
        setAction,
        bindLegacy,
        setMetronomeActive,
        setTempoState,
        setPlaybackState,
        setPlaybackCursor,
        destroy() {
            for (const cleanup of cleanups) cleanup();
        },
    };
}

function showError(scoreHost, error) {
    scoreHost.classList.add("mscz-viewer-score-error");
    scoreHost.textContent = "樂譜載入失敗：" + (error?.message || String(error));
}

/**
 * Render a MuseScore .mscz/.mscx file with MSCZ Viewer Core into the target element as SVG.
 * The toolbar is overlaid inside the top margin; the SVG is kept in a separate child.
 * @param {HTMLElement|string} target Target element or selector (e.g. '#notation').
 * @param {string|undefined} source Score URL. If omitted, read from data-score-url, href, or text.
 * @param {{fontsUrl?:string, textFontFamily?:string, credentials?:RequestCredentials, background?:boolean, showMenu?:boolean, menuActions?:Object, onPageChange?:Function, onPageWillChange?:Function, onPageTransitionStart?:Function, onPageRendered?:Function, onReady?:Function, spessaModuleUrl?:string, spessaWorkletUrl?:string, soundFontUrl?:string, soundFontCredentials?:RequestCredentials, cacheSoundFont?:boolean, pianoSamplesBaseUrl?:string, pianoReleaseSeconds?:number, playbackVolumeDb?:number, pianoVolumeDb?:number}} options
 */
export async function applyMSCZViewerNotation(target = "#notation", source, options = {}) {
    const element = asElement(target);
    const url = findSource(element, source);
    element.dataset.msczViewerScoreUrl = url;
    element.classList.add("mscz-viewer-notation");
    element.classList.remove("mscz-viewer-error");
    element.setAttribute("aria-busy", "true");

    const state = {
        element, url, score: null, page: 1, pages: 0, destroyed: false,
        sourceBytes: null,
        sourceFiles: null,
        transpositionSemitones: 0,
        playbackBar: 1,
        measureCount: 0,
        tempoBaseBpm: 0,
        tempoBaseExactBpm: 0,
        tempoBpm: 0,
        tempoMultiplier: 1,
        tempoMinBpm: 0,
        tempoMaxBpm: 0,
        mixerPreferences: new Map(),
        mixerInstruments: null,
        mixerRowIDs: [],
    };
    let twoPageMode = window.innerWidth > window.innerHeight;

    function normalizePageNumber(pageNumber) {
        const requested = Math.max(1, Math.min(state.pages || 1, Math.trunc(Number(pageNumber) || 1)));
        if (!twoPageMode || state.pages <= 1) return requested;
        return Math.floor((requested - 1) / 2) * 2 + 1;
    }

    function displayedPageEnd() {
        return twoPageMode && state.pages > 1 ? Math.min(state.pages, state.page + 1) : state.page;
    }
    let api = null;
    let layout = null;
    let metronomeRuntime = null;
    let playbackRuntime = null;
    // Score playback and the metronome must share one AudioContext. Creating a
    // second context from a native WKWebView button callback can leave it
    // suspended because evaluateJavaScript is not itself a trusted DOM gesture.
    let sharedAudioContext = null;
    let audioUnlockButton = null;
    let audioUnlockWaiter = null;
    const AUDIO_UNLOCK_FALLBACK_DELAY_MS = 1000;

    function getSharedAudioContext() {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
            throw new Error("呢個瀏覽器未支援 Web Audio，無法播放聲音。");
        }
        if (!sharedAudioContext || sharedAudioContext.state === "closed") {
            // Both MIDI playback and the metronome are interactive audio, so use
            // one low-latency context for both instead of creating/closing contexts
            // whenever the user switches between the two features.
            try {
                sharedAudioContext = new AudioContextClass({ latencyHint: "interactive" });
            } catch (_) {
                sharedAudioContext = new AudioContextClass();
            }
            console.info("MSCZ Viewer audio: shared AudioContext created", {
                state: sharedAudioContext.state,
                sampleRate: sharedAudioContext.sampleRate,
            });
        }
        return sharedAudioContext;
    }

    function removeAudioUnlockButton() {
        if (audioUnlockButton) {
            audioUnlockButton.remove();
            audioUnlockButton = null;
        }
    }

    function settleAudioUnlockWaiter(context, error = null) {
        const waiter = audioUnlockWaiter;
        if (!waiter || waiter.context !== context) return;
        if (!error && context.state !== "running") return;

        audioUnlockWaiter = null;
        context.removeEventListener("statechange", waiter.onStateChange);
        if (waiter.fallbackTimer !== null) {
            window.clearTimeout(waiter.fallbackTimer);
            waiter.fallbackTimer = null;
        }
        removeAudioUnlockButton();
        if (error) {
            console.warn("MSCZ Viewer audio: AudioContext unlock ended", error);
            waiter.reject(error);
        } else {
            console.info("MSCZ Viewer audio: AudioContext is running", {
                currentTime: context.currentTime,
                sampleRate: context.sampleRate,
            });
            waiter.resolve(true);
        }
    }

    function requestAudioContextResume(context) {
        try {
            // The unlock button calls this directly inside its trusted click
            // handler. A programmatic attempt may remain pending on iOS; the
            // visible button lets the user resume this same context from a
            // genuine WebView interaction.
            const resumePromise = context.resume();
            Promise.resolve(resumePromise).then(() => {
                if (context.state === "running") {
                    settleAudioUnlockWaiter(context);
                }
            }).catch(error => {
                console.warn("MSCZ Viewer AudioContext resume attempt failed:", error);
                const waiter = audioUnlockWaiter;
                if (waiter?.context === context && context.state !== "running") {
                    if (waiter.fallbackTimer !== null) {
                        window.clearTimeout(waiter.fallbackTimer);
                        waiter.fallbackTimer = null;
                    }
                    showAudioUnlockButton(context);
                }
            });
        } catch (error) {
            console.warn("MSCZ Viewer AudioContext resume threw:", error);
            const waiter = audioUnlockWaiter;
            if (waiter?.context === context && context.state !== "running") {
                if (waiter.fallbackTimer !== null) {
                    window.clearTimeout(waiter.fallbackTimer);
                    waiter.fallbackTimer = null;
                }
                showAudioUnlockButton(context);
            }
        }
    }

    function showAudioUnlockButton(context) {
        if (audioUnlockButton || !document.body) return;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Click to play";
        button.setAttribute("aria-label", "Click to play");
        button.style.cssText = [
            "position:fixed",
            "left:50%",
            "bottom:calc(env(safe-area-inset-bottom, 0px) + 22px)",
            "transform:translateX(-50%)",
            "z-index:2147483647",
            "min-height:48px",
            "padding:0 22px",
            "border:1px solid rgba(255,255,255,.35)",
            "border-radius:999px",
            "background:#007aff",
            "color:#fff",
            "font:600 16px -apple-system,BlinkMacSystemFont,sans-serif",
            "box-shadow:0 3px 14px rgba(0,0,0,.28)",
            "touch-action:manipulation",
            "cursor:pointer"
        ].join(";");
        button.addEventListener("click", event => {
            if (!event.isTrusted) return;
            event.preventDefault();
            event.stopPropagation();
            console.info("MSCZ Viewer audio: trusted in-WebView unlock tap", {
                userActivation: navigator.userActivation?.isActive ?? "unavailable",
            });
            // Call resume() synchronously within the trusted click event.
            requestAudioContextResume(context);
        });
        audioUnlockButton = button;
        document.body.appendChild(button);
    }

    function ensureAudioContextRunning(context) {
        if (!context || context.state === "closed") {
            return Promise.reject(new Error("AudioContext 已關閉，請重新開啟樂譜。"));
        }
        if (context.state === "running") return Promise.resolve(true);

        if (!audioUnlockWaiter || audioUnlockWaiter.context !== context) {
            let resolveWaiter;
            let rejectWaiter;
            const promise = new Promise((resolve, reject) => {
                resolveWaiter = resolve;
                rejectWaiter = reject;
            });
            const onStateChange = () => {
                if (context.state === "running") settleAudioUnlockWaiter(context);
                else if (context.state === "closed") {
                    settleAudioUnlockWaiter(context, new Error("AudioContext closed before playback could start."));
                }
            };
            const waiter = {
                context,
                promise,
                resolve: resolveWaiter,
                reject: rejectWaiter,
                onStateChange,
                fallbackTimer: null,
            };
            audioUnlockWaiter = waiter;
            context.addEventListener("statechange", onStateChange);

            // Try the native Play button first. Show the WebView fallback only
            // if WebKit has not resumed this context after the grace period.
            waiter.fallbackTimer = window.setTimeout(() => {
                if (audioUnlockWaiter !== waiter || context.state === "running") return;
                waiter.fallbackTimer = null;
                console.info("MSCZ Viewer audio: native activation did not resume AudioContext; showing fallback.", {
                    state: context.state,
                });
                showAudioUnlockButton(context);
            }, AUDIO_UNLOCK_FALLBACK_DELAY_MS);

            console.info("MSCZ Viewer audio: attempting native audio activation", {
                state: context.state,
                fallbackDelayMs: AUDIO_UNLOCK_FALLBACK_DELAY_MS,
            });
            requestAudioContextResume(context);
        }

        return audioUnlockWaiter.promise;
    }

    function cancelAudioUnlockWaiterIfIdle() {
        const waiter = audioUnlockWaiter;
        if (!waiter || playbackRuntime || metronomeRuntime) return;
        audioUnlockWaiter = null;
        waiter.context.removeEventListener("statechange", waiter.onStateChange);
        if (waiter.fallbackTimer !== null) {
            window.clearTimeout(waiter.fallbackTimer);
            waiter.fallbackTimer = null;
        }
        removeAudioUnlockButton();
        waiter.resolve(false);
    }

    function closeSharedAudioContext() {
        const context = sharedAudioContext;
        if (!context) {
            removeAudioUnlockButton();
            return;
        }
        if (audioUnlockWaiter?.context === context) {
            cancelAudioUnlockWaiterIfIdle();
        }
        removeAudioUnlockButton();
        sharedAudioContext = null;
        if (context.state !== "closed") {
            context.close().catch(() => {});
        }
    }

    function stopMetronome() {
        const runtime = metronomeRuntime;
        metronomeRuntime = null;
        if (runtime) {
            if (runtime.timer !== null) window.clearInterval(runtime.timer);
            for (const source of runtime.sources) {
                try { source.stop(); } catch (_) {}
                try { source.disconnect(); } catch (_) {}
            }
            runtime.sources.clear();
        }
        layout?.setMetronomeActive(false);
        cancelAudioUnlockWaiterIfIdle();
        return false;
    }

    function normalizeTranspositionSemitones(value) {
        // Keep the signed interval, not just pitch class: +7 and -5 differ by an octave in sounding pitch.
        let normalized = value;
        while (normalized > 11) normalized -= 12;
        while (normalized < -11) normalized += 12;
        return normalized;
    }

    function setTransposition(value) {
        if (!state.score || (!state.sourceBytes && !state.sourceFiles)) return false;
        if (playbackRuntime) stopPlayback(true);
        const nextOffset = normalizeTranspositionSemitones(value);
        const previousPage = state.page;

        // Always rebuild from the original MSCZ bytes. This prevents pitch spelling and chord text
        // from accumulating changes after repeated button presses, and makes Neutral an exact reset.
        const nextScore = state.sourceFiles
            ? MSCZViewer.loadScoreFromFiles(new Map([...state.sourceFiles].map(([name, bytes]) => [name, bytes.slice()])))
            : MSCZViewer.loadScore(state.sourceBytes.slice());
        applyScoreTextFont(nextScore, options);
        if (nextOffset !== 0) {
            const transpositionCompleted = MSCZViewer.transposeEntireScoreBySemitones(nextScore, nextOffset);
            // MuseScore Core returns false when one or more notes would fall outside
            // its supported MIDI pitch range (0–127). It still transposes every note
            // that is in range, and leaves only those out-of-range notes unchanged.
            // This is a partial-note warning, not a score-rendering failure: keep the
            // successfully transposed score and continue to layout/render it.
            if (transpositionCompleted === false) {
                console.warn(
                    "MSCZ Viewer: one or more notes were outside the supported MIDI pitch range and were left at their original pitch."
                );
            }
        }
        MSCZViewer.layoutScore(nextScore);
        const nextPages = MSCZViewer.pageCount(nextScore);
        if (!nextPages) throw new Error("移調後未能重新產生樂譜頁面。");

        state.score = nextScore;
        state.transpositionSemitones = nextOffset;
        state.pages = nextPages;
        state.page = Math.max(1, Math.min(previousPage, nextPages));
        state.page = normalizePageNumber(state.page);
        layout?.setTranspositionState(nextOffset);
        renderPage(null, true);
        options.onTranspositionChange?.(nextOffset, api);
        return true;
    }

    function adjustTransposition(delta) {
        return setTransposition(state.transpositionSemitones + delta);
    }

    function buildMetronomeConfig(score) {
        // The metronome is intentionally independent of the score's playback timeline:
        // ignore anacrusis/pickup length, repeats, jumps and section pauses. It starts
        // immediately on beat 1 and keeps cycling until the user stops it.
        const firstMeasure = typeof score.firstMeasure === "function" ? score.firstMeasure() : null;
        if (!firstMeasure || typeof firstMeasure.tick !== "function") {
            throw new Error("未能讀取樂譜第一小節。");
        }

        const tick = firstMeasure.tick();
        const sigMap = typeof score.sigmap === "function" ? score.sigmap() : null;
        const sigEvent = sigMap && typeof sigMap.timesig === "function"
            ? sigMap.timesig(tick)
            : null;
        // IMPORTANT: SigEvent.timesig() may be the *actual length* of the first
        // measure (e.g. 2/4 or 1/4 for a pickup), not the notated meter. The
        // nominal() field is the score's real time signature (e.g. 4/4 or 3/4).
        // Read nominal() so anacrusis length never changes the metronome cycle.
        const timeSig = sigEvent && typeof sigEvent.nominal === "function"
            ? sigEvent.nominal()
            : (typeof firstMeasure.timesig === "function" ? firstMeasure.timesig() : null);

        const numerator = Number(timeSig && typeof timeSig.numerator === "function"
            ? timeSig.numerator() : NaN);
        const denominator = Number(timeSig && typeof timeSig.denominator === "function"
            ? timeSig.denominator() : NaN);

        if (!(numerator > 0) || !(denominator > 0)) {
            throw new Error("未能讀取樂譜嘅正式拍號。");
        }

        // Prefer MSCZ Viewer's own meter semantics. In compound meters such as
        // 6/8, 9/8 and 12/8, a beat is normally three denominator units.
        const fallbackCompound = numerator > 3 && numerator % 3 === 0;
        const denominatorUnitsPerBeat = Number(
            timeSig && typeof timeSig.dUnitsPerBeat === "function"
                ? timeSig.dUnitsPerBeat()
                : (fallbackCompound ? 3 : 1)
        );
        const beatsPerMeasure = Number(
            timeSig && typeof timeSig.beatsPerMeasure === "function"
                ? timeSig.beatsPerMeasure()
                : Math.floor(numerator / denominatorUnitsPerBeat)
        );
        const quarterNotesPerBeat = (4 / denominator) * denominatorUnitsPerBeat;

        if (!(denominatorUnitsPerBeat > 0) || !(beatsPerMeasure > 0)
            || !Number.isFinite(denominatorUnitsPerBeat) || !Number.isFinite(beatsPerMeasure)) {
            throw new Error("樂譜拍號無法轉換成有效拍子分組。");
        }

        const tempo = Number(typeof score.tempo === "function" ? score.tempo(tick) : NaN);
        if (!(tempo > 0) || !Number.isFinite(tempo)) {
            throw new Error("未能讀取樂譜開首嘅速度。");
        }

        const secondsPerBeat = quarterNotesPerBeat / tempo;
        if (!(secondsPerBeat > 0) || !Number.isFinite(secondsPerBeat)) {
            throw new Error("樂譜速度或拍號無效，無法設定拍子機。");
        }

        return { beatsPerMeasure, secondsPerBeat, tempo, numerator, denominator };
    }

    function configureScoreTempo(score) {
        const firstMeasure = typeof score.firstMeasure === "function" ? score.firstMeasure() : null;
        const tick = firstMeasure && typeof firstMeasure.tick === "function" ? firstMeasure.tick() : null;
        const quarterNotesPerSecond = tick && typeof score.tempo === "function"
            ? Number(score.tempo(tick))
            : NaN;
        const baseExactBpm = Number.isFinite(quarterNotesPerSecond) && quarterNotesPerSecond > 0
            ? quarterNotesPerSecond * 60
            : 120;
        const baseBpm = Math.max(1, Math.round(baseExactBpm));
        // The native tempo slider is defined relative to the score's original BPM:
        // exactly 50% at the left edge and 150% at the right edge.
        const minBpm = Math.max(1, Math.round(baseBpm * 0.5));
        const maxBpm = Math.max(minBpm, Math.round(baseBpm * 1.5));

        state.tempoBaseBpm = baseBpm;
        state.tempoBaseExactBpm = baseExactBpm;
        state.tempoBpm = baseBpm;
        state.tempoMultiplier = 1;
        state.tempoMinBpm = minBpm;
        state.tempoMaxBpm = maxBpm;
        layout?.setTempoState(baseBpm, baseBpm, state.tempoMinBpm, state.tempoMaxBpm);
    }

    function playbackElapsedAtAudioTime(runtime, audioTime) {
        const segments = runtime.tempoSegments;
        if (!Array.isArray(segments) || !segments.length) return 0;
        let active = segments[0];
        for (let index = 1; index < segments.length; index += 1) {
            if (segments[index].audioStartTime <= audioTime) active = segments[index];
            else break;
        }
        return Math.max(0, active.scoreOffset + (audioTime - active.audioStartTime) * active.multiplier);
    }

    function playbackAudioTimeAtElapsed(runtime, scoreElapsed) {
        const segments = runtime.tempoSegments;
        if (!Array.isArray(segments) || !segments.length) return runtime.audioStartTime || 0;
        let active = segments[0];
        for (let index = 1; index < segments.length; index += 1) {
            if (segments[index].scoreOffset <= scoreElapsed) active = segments[index];
            else break;
        }
        return active.audioStartTime + (scoreElapsed - active.scoreOffset) / active.multiplier;
    }

    function setPlaybackTempo(runtime, nextMultiplier) {
        runtime.tempoMultiplier = nextMultiplier;
        if (runtime.status === "starting" || !Array.isArray(runtime.tempoSegments) || !runtime.tempoSegments.length) {
            return;
        }

        const now = runtime.context.currentTime;
        const currentScoreTime = playbackElapsedAtAudioTime(runtime, now);
        // MIDI events are queued slightly ahead of the audio clock. Keep that
        // already-scheduled portion on its original timing, then start the new
        // tempo continuously at the end of the queued window. This avoids
        // reordering notes when the user drags the slider quickly while playing.
        const scheduledThrough = Math.max(
            currentScoreTime,
            Number(runtime.scheduledThroughScoreTime) || currentScoreTime
        );
        const audioLeadInPending = currentScoreTime <= 1e-9 && now < (runtime.audioStartTime || 0);
        const anchorAudioTime = scheduledThrough > currentScoreTime + 1e-9 || audioLeadInPending
            ? playbackAudioTimeAtElapsed(runtime, scheduledThrough)
            : now;
        runtime.tempoSegments = runtime.tempoSegments.filter(segment => segment.scoreOffset < scheduledThrough - 1e-9);
        runtime.tempoSegments.push({
            scoreOffset: scheduledThrough,
            audioStartTime: anchorAudioTime,
            multiplier: nextMultiplier,
        });
        updatePlaybackBar(runtime);
    }

    function setTempoBpm(requestedBpm) {
        if (!state.score || !(state.tempoBaseBpm > 0)) return false;
        const bpm = Math.max(
            state.tempoMinBpm,
            Math.min(state.tempoMaxBpm, Math.round(Number(requestedBpm) || state.tempoBaseBpm))
        );
        const nextMultiplier = bpm === state.tempoBaseBpm
            ? 1
            : bpm / (state.tempoBaseExactBpm || state.tempoBaseBpm);
        if (!(nextMultiplier > 0) || !Number.isFinite(nextMultiplier)) return false;

        if (playbackRuntime) setPlaybackTempo(playbackRuntime, nextMultiplier);

        if (metronomeRuntime) {
            const runtime = metronomeRuntime;
            runtime.tempoMultiplier = nextMultiplier;
            runtime.secondsPerBeat = runtime.baseSecondsPerBeat / nextMultiplier;
            // Apply the new tempo from the next complete beat instead of shortening
            // or lengthening a click that has already been scheduled.
            runtime.nextBeatTime = runtime.context.currentTime + runtime.secondsPerBeat;
        }

        state.tempoBpm = bpm;
        state.tempoMultiplier = nextMultiplier;
        layout?.setTempoState(state.tempoBaseBpm, bpm, state.tempoMinBpm, state.tempoMaxBpm);
        return bpm;
    }

    function getMeasureCount(score) {
        let count = 0;
        while (count < 10000 && typeof score.crMeasure === "function" && score.crMeasure(count)) count += 1;
        return count;
    }

    function stopPlayback(resetBar = true) {
        const runtime = playbackRuntime;
        playbackRuntime = null;
        if (runtime) {
            if (runtime.timer !== null) window.clearInterval(runtime.timer);
            try {
                if (typeof runtime.synth?.dispose === "function") runtime.synth.dispose();
                else runtime.synth?.stopAll?.();
            } catch (_) {}
        }
        layout?.setPlaybackCursor(null);
        if (state.score) {
            layout?.setPlaybackState("stopped", resetBar ? 1 : state.playbackBar || 1, state.measureCount || 0, true);
            if (resetBar) state.playbackBar = 1;
        } else {
            layout?.setPlaybackState("stopped", 1, 0, false);
        }
        cancelAudioUnlockWaiterIfIdle();
        return false;
    }

    function updatePlaybackBar(runtime) {
        if (playbackRuntime !== runtime || !runtime.playback) return;
        const elapsed = playbackElapsedAtAudioTime(runtime, runtime.context.currentTime);
        const absoluteTime = Math.min(runtime.startTime + elapsed, runtime.scoreEndTime);
        // secToTick() maps the repeat-expanded playback clock back to the raw score
        // tick, so the cursor correctly jumps back when a repeated section restarts.
        const rawTick = runtime.playback.secToTick(absoluteTime);
        const beat = MSCZViewer.findBeat(runtime.score, rawTick);
        const bar = Math.max(1, Math.min(runtime.measureCount, Math.trunc(Number(beat.measureIndex) || 0) + 1));
        if (bar !== state.playbackBar) {
            state.playbackBar = bar;
            layout?.setPlaybackState("playing", bar, runtime.measureCount, true);
        }

        const cursor = MSCZViewer.playbackCursorBounds(runtime.score, rawTick);
        if (cursor && Number.isInteger(cursor.page) && cursor.page >= 0 && cursor.page < state.pages) {
            const pageNumber = cursor.page + 1;
            const displayPage = normalizePageNumber(pageNumber);
            if (displayPage !== state.page) {
                const previousPage = state.page;
                // Playback page jumps use the same outgoing-save / incoming-load
                // lifecycle as a manual page turn, including the page slide.
                options.onPageWillChange?.(previousPage, displayPage, state.pages, api);
                state.page = displayPage;
                renderPage({ direction: displayPage > previousPage ? 1 : -1 });
                element.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
            }
            layout?.setPlaybackCursor(cursor, MSCZViewer.pageSize(runtime.score, cursor.page), pageNumber);
        }
    }

    function playbackPump(runtime) {
        if (playbackRuntime !== runtime || runtime.context.state !== "running") return;
        const now = runtime.context.currentTime;
        const elapsed = playbackElapsedAtAudioTime(runtime, now);
        // Schedule about 120 ms of real audio ahead, using the active tempo
        // segment so tempo changes remain continuous and queued notes stay ordered.
        const horizon = playbackElapsedAtAudioTime(runtime, now + 0.12);
        let guard = 0;
        while (runtime.nextEvent < runtime.events.length && guard < 10000) {
            const event = runtime.events[runtime.nextEvent];
            const relativeTime = event.time - runtime.startTime;
            if (relativeTime > horizon) break;
            runtime.nextEvent += 1;
            if (relativeTime >= -0.0001) {
                const when = playbackAudioTimeAtElapsed(runtime, Math.max(0, relativeTime));
                runtime.synth.processEvent(event, when);
            }
            guard += 1;
        }
        runtime.scheduledThroughScoreTime = Math.max(
            Number(runtime.scheduledThroughScoreTime) || 0,
            horizon
        );
        updatePlaybackBar(runtime);
        if (elapsed >= runtime.duration) {
            stopPlayback(true);
        }
    }

    async function resumePlayback() {
        const runtime = playbackRuntime;
        if (!runtime || runtime.status !== "paused") return false;
        const audioReady = await ensureAudioContextRunning(runtime.context);
        if (!audioReady || playbackRuntime !== runtime) return false;
        if (runtime.context.state !== "running") throw new Error("瀏覽器未能繼續播放音訊。");
        runtime.status = "playing";
        runtime.timer = window.setInterval(() => playbackPump(runtime), 25);
        layout?.setPlaybackState("playing", state.playbackBar || runtime.startBar, runtime.measureCount, true);
        return true;
    }

    async function pausePlayback() {
        const runtime = playbackRuntime;
        if (!runtime || runtime.status !== "playing") return false;
        updatePlaybackBar(runtime);
        if (runtime.timer !== null) window.clearInterval(runtime.timer);
        runtime.timer = null;
        runtime.status = "paused";
        await runtime.context.suspend();
        if (playbackRuntime === runtime) {
            layout?.setPlaybackState("paused", state.playbackBar || runtime.startBar, runtime.measureCount, true);
        }
        return true;
    }

    function normalizedMixerState(rowID, fallbackMuted = false) {
        const saved = state.mixerPreferences.get(rowID);
        return {
            isMuted: Boolean(saved?.isMuted ?? fallbackMuted),
            isSolo: Boolean(saved?.isSolo ?? false),
            volumeDb: Math.max(-60, Math.min(12, Number.isFinite(Number(saved?.volumeDb)) ? Number(saved.volumeDb) : 0)),
        };
    }

    function applyMixerPreferences(rendered) {
        for (const channel of rendered.channels || []) {
            channel.mixerState = normalizedMixerState(channel.mixerRowId, Boolean(channel.muted));
        }
        if (Array.isArray(rendered.mixerInstruments)) {
            state.mixerInstruments = rendered.mixerInstruments.map(instrument => ({
                ...instrument,
                voices: instrument.voices.map(voice => ({ ...voice, ...normalizedMixerState(voice.id, voice.isMuted) })),
            }));
            state.mixerRowIDs = state.mixerInstruments.flatMap(instrument => instrument.voices.map(voice => voice.id));
        }
        return rendered;
    }

    function publishMixerLayout() {
        if (!state.score) return false;
        if (!state.mixerInstruments) {
            const mixerPlayback = MSCZViewer.notationPlayback(state.score);
            mixerPlayback.playRepeats = true;
            mixerPlayback.playChordSymbols = true;
            try {
                const rendered = mixerPlayback.renderMidiEvents();
                applyMixerPreferences(rendered);
            } finally {
                mixerPlayback.dispose();
            }
        }
        const instruments = (state.mixerInstruments || []).map(instrument => ({
            ...instrument,
            voices: instrument.voices.map(voice => ({ ...voice, ...normalizedMixerState(voice.id, voice.isMuted) })),
        }));
        window.webkit?.messageHandlers?.viewerState?.postMessage({ type: 'mixerLayout', instruments });
        return true;
    }

    function setMixerRowState(rowID, patch = {}, fadeSeconds = 0.3) {
        if (typeof rowID !== 'string' || !rowID) return false;
        const next = { ...normalizedMixerState(rowID), ...patch };
        const normalized = {
            isMuted: Boolean(next.isMuted),
            isSolo: Boolean(next.isSolo),
            volumeDb: Math.max(-60, Math.min(12, Number.isFinite(Number(next.volumeDb)) ? Number(next.volumeDb) : 0)),
        };
        state.mixerPreferences.set(rowID, normalized);
        playbackRuntime?.synth?.setMixerRowState?.(rowID, normalized, fadeSeconds);
        return true;
    }

    function setMixerAllOnOff(isOn) {
        const rowIDs = new Set([...(state.mixerRowIDs || []), '__global__']);
        for (const rowID of rowIDs) {
            const current = normalizedMixerState(rowID);
            state.mixerPreferences.set(rowID, { ...current, isMuted: !Boolean(isOn), isSolo: false });
        }
        playbackRuntime?.synth?.setMixerAllOnOff?.(Boolean(isOn));
        return true;
    }

    async function startPlayback() {
        if (!state.score) throw new Error("請先等樂譜載入完成，再開始播放。");
        if (playbackRuntime?.status === "playing") {
            // iOS may suspend Web Audio while the app is backgrounded. In that
            // case, the next Play tap should resume instead of pausing a silent clock.
            if (playbackRuntime.context.state !== "running") return resumePlayback();
            return pausePlayback();
        }
        if (playbackRuntime?.status === "paused") return resumePlayback();
        if (playbackRuntime?.status === "starting") return false;

        // Only one audio feature may own the output at a time. Stopping the
        // metronome releases its oscillators, but keeps the shared context alive.
        stopMetronome();
        const context = getSharedAudioContext();
        // A native SwiftUI button calling evaluateJavaScript is not a trusted
        // WebView click. If iOS keeps this context suspended, the helper displays
        // a one-time in-WebView unlock button and resumes this same context from
        // its trusted click before allowing playback initialization to continue.
        const audioReadyPromise = ensureAudioContextRunning(context);
        let runtime = null;

        try {
            const playback = MSCZViewer.notationPlayback(state.score);
            playback.playRepeats = true;
            playback.playChordSymbols = true;
            const rendered = applyMixerPreferences(playback.renderMidiEvents());
            const measureCount = getMeasureCount(state.score);
            if (!measureCount) throw new Error("未能讀取樂譜小節資料。");
            const requestedBar = Math.max(1, Math.min(measureCount, Math.trunc(Number(state.playbackBar) || 1)));
            const measure = state.score.crMeasure(requestedBar - 1);
            if (!measure) throw new Error(`找不到第 ${requestedBar} 小節。`);
            const startUtick = playback.playPositionTickByRawTick(measure.tick().ticks());
            const startTime = playback.playedTickToSec(startUtick);
            if (!Number.isFinite(startTime) || startTime < 0 || startTime >= rendered.totalPlayTime) {
                throw new Error(`無法由第 ${requestedBar} 小節開始播放。`);
            }

            runtime = {
                context,
                synth: null,
                playback,
                score: state.score,
                // The event renderer guarantees score-tick order. Playback is pumped by
                // seconds, so make the time-order requirement explicit as well.
                events: rendered.events.slice().sort((a, b) => a.time - b.time),
                nextEvent: 0,
                startBar: requestedBar,
                startTime,
                startUtick,
                scoreEndTime: playback.playedTickToSec(rendered.endUtick),
                duration: Math.max(0, rendered.totalPlayTime - startTime),
                tempoMultiplier: state.tempoMultiplier || 1,
                measureCount,
                audioStartTime: 0,
                timer: null,
                status: "starting",
            };
            playbackRuntime = runtime;
            state.measureCount = measureCount;
            state.playbackBar = requestedBar;
            layout?.setPlaybackState("starting", requestedBar, measureCount, true);

            const audioReady = await audioReadyPromise;
            if (!audioReady || playbackRuntime !== runtime) return false;
            if (context.state !== "running") throw new Error("瀏覽器未能啟動 AudioContext。");
            runtime.synth = await createCoreAudioPlayer(context, rendered.channels, {
                ...options,
                prewarmEvents: runtime.events,
            });
            if (playbackRuntime !== runtime) {
                runtime.synth.dispose();
                return false;
            }

            // Restore controller and instrument state from the beginning up to the selected bar.
            // Also carry notes that began before this bar but are still held across its boundary
            // (for example, tied notes) into the start position.
            const heldBeforeStart = new Map();
            const chasedState = new Map();
            for (const event of runtime.events) {
                if (event.time >= startTime) break;
                if (event.type === 0x90 || event.type === 0x80) {
                    const key = `${event.channel}:${event.dataA}`;
                    if (event.type === 0x90 && event.dataB > 0) {
                        if (!heldBeforeStart.has(key)) heldBeforeStart.set(key, []);
                        heldBeforeStart.get(key).push(event);
                    } else {
                        const queue = heldBeforeStart.get(key);
                        if (queue?.length) queue.shift();
                    }
                } else if (event.type === 0xc0) {
                    chasedState.set(`${event.channel}:program`, event);
                } else if (event.type === 0xb0) {
                    chasedState.set(`${event.channel}:cc:${event.dataA}`, event);
                } else if (event.type === 0xe0) {
                    chasedState.set(`${event.channel}:pb`, event);
                }
                runtime.nextEvent += 1;
            }

            // Give the AudioWorklet a short lead-in so the first events are queued
            // before their timestamps, including on slower mobile devices. Restore
            // only the last pre-roll value of each controller / pitch-bend lane.
            runtime.audioStartTime = Math.max(context.currentTime, runtime.synth.schedulingTime?.() || 0) + 0.04;
            runtime.tempoSegments = [{
                scoreOffset: 0,
                audioStartTime: runtime.audioStartTime,
                multiplier: runtime.tempoMultiplier || 1,
            }];
            runtime.scheduledThroughScoreTime = 0;
            for (const event of chasedState.values()) {
                runtime.synth.primeEvent(event, runtime.audioStartTime);
            }
            for (const queue of heldBeforeStart.values()) {
                for (const held of queue) {
                    runtime.synth.processEvent({ ...held, time: startTime }, runtime.audioStartTime);
                }
            }
            runtime.status = "playing";
            layout?.setPlaybackState("playing", requestedBar, measureCount, true);
            playbackPump(runtime);
            runtime.timer = window.setInterval(() => playbackPump(runtime), 25);
            return true;
        } catch (error) {
            if (runtime && playbackRuntime === runtime) stopPlayback(false);
            else cancelAudioUnlockWaiterIfIdle();
            throw error;
        }
    }

    async function togglePlayback() {
        try {
            return await startPlayback();
        } catch (error) {
            console.error("MSCZ Viewer 樂譜播放失敗：", error);
            window.alert("無法播放樂譜：" + (error?.message || String(error)));
            return false;
        }
    }

    async function startMetronome() {
        // The metronome and score playback share the browser's audio output.
        // Starting the metronome explicitly stops any active/paused score playback.
        if (playbackRuntime) stopPlayback(true);
        if (!state.score) {
            window.alert("請先等樂譜載入完成，再開啟拍子機。");
            return false;
        }

        let context;
        try {
            context = getSharedAudioContext();
        } catch (error) {
            window.alert(error?.message || "呢個瀏覽器未支援 Web Audio，暫時無法使用拍子機。");
            return false;
        }

        const config = buildMetronomeConfig(state.score);
        const runtime = {
            context,
            timer: null,
            sources: new Set(),
            baseSecondsPerBeat: config.secondsPerBeat,
            tempoMultiplier: state.tempoMultiplier || 1,
            secondsPerBeat: config.secondsPerBeat / (state.tempoMultiplier || 1),
            beatsPerMeasure: config.beatsPerMeasure,
            beatIndex: 0,
            nextBeatTime: 0,
        };
        metronomeRuntime = runtime;

        try {
            // Use the same context as score playback. If iOS requires a trusted
            // WebView gesture, the shared unlock prompt resumes this exact context.
            const audioReady = await ensureAudioContextRunning(context);
            if (!audioReady || metronomeRuntime !== runtime) return false;
            if (context.state !== "running") {
                throw new Error("瀏覽器未能啟動 AudioContext。請確認網站允許播放音效，再按一次拍子機。");
            }

            runtime.nextBeatTime = context.currentTime + 0.07;

            const scheduleClick = (when, accented) => {
                const oscillator = context.createOscillator();
                const gain = context.createGain();
                oscillator.type = "triangle";
                oscillator.frequency.setValueAtTime(accented ? 1760 : 1320, when);
                oscillator.frequency.exponentialRampToValueAtTime(accented ? 1120 : 850, when + 0.028);
                gain.gain.setValueAtTime(0.0001, when);
                // Raise output to roughly 2.1x the previous peak amplitude,
                // while keeping a clear but comfortable accent-to-beat ratio.
                // Both peaks stay below 0.5 to leave headroom and avoid clipping.
                gain.gain.exponentialRampToValueAtTime(accented ? 0.48 : 0.32, when + 0.002);
                gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
                oscillator.connect(gain);
                gain.connect(context.destination);
                runtime.sources.add(oscillator);
                oscillator.onended = () => {
                    runtime.sources.delete(oscillator);
                    try { oscillator.disconnect(); } catch (_) {}
                    try { gain.disconnect(); } catch (_) {}
                };
                oscillator.start(when);
                oscillator.stop(when + 0.05);
            };

            const pump = () => {
                if (metronomeRuntime !== runtime || context.state !== "running") return;
                const now = context.currentTime;
                const horizon = now + 0.16;
                let guard = 0;
                while (runtime.nextBeatTime <= horizon && guard < 1000) {
                    const when = runtime.nextBeatTime;
                    if (when >= now - 0.025) {
                        const accented = runtime.beatIndex % runtime.beatsPerMeasure === 0;
                        scheduleClick(when, accented);
                    }
                    runtime.beatIndex += 1;
                    runtime.nextBeatTime += runtime.secondsPerBeat;
                    guard += 1;
                }
            };

            pump();
            runtime.timer = window.setInterval(pump, 25);
            layout?.setMetronomeActive(true);
            return true;
        } catch (error) {
            stopMetronome();
            throw error;
        }
    }

    async function toggleMetronome() {
        if (metronomeRuntime) {
            if (metronomeRuntime.context.state === "running") return stopMetronome();
            // If iOS suspended the shared context in the background, restart the
            // metronome through the same trusted-gesture unlock path.
            stopMetronome();
        }
        try {
            return await startMetronome();
        } catch (error) {
            console.error("MSCZ Viewer 拍子機啟動失敗：", error);
            window.alert("無法啟動拍子機：" + (error?.message || String(error)));
            return false;
        }
    }

    const menuActions = Object.assign({}, options.menuActions || {});
    if (typeof menuActions.playMIDI !== "function") {
        menuActions.playMIDI = () => togglePlayback();
    }
    if (typeof menuActions.stopMIDI !== "function") {
        menuActions.stopMIDI = () => stopPlayback(true);
    }
    if (typeof menuActions.gotoBarInput !== "function") {
        menuActions.gotoBarInput = (_viewer, _event, value) => {
            const maxBar = state.measureCount || getMeasureCount(state.score);
            const nextBar = Math.max(1, Math.min(maxBar || 1, Math.trunc(Number(value) || 1)));
            state.playbackBar = nextBar;
            layout?.setPlaybackState("stopped", nextBar, maxBar, Boolean(state.score));
            return nextBar;
        };
    }
    if (typeof menuActions.metronome !== "function") {
        menuActions.metronome = () => toggleMetronome();
    }
    if (typeof menuActions.tempoChange !== "function") {
        menuActions.tempoChange = (_viewer, _event, bpm) => setTempoBpm(bpm);
    }
    if (typeof menuActions.transDown !== "function") {
        menuActions.transDown = () => adjustTransposition(-1);
    }
    if (typeof menuActions.transReset !== "function") {
        menuActions.transReset = () => setTransposition(0);
    }
    if (typeof menuActions.transUp !== "function") {
        menuActions.transUp = () => adjustTransposition(1);
    }
    layout = createNotationLayout(element, { ...options, menuActions }, () => api);
    layout.setPlaybackState("stopped", 1, 0, false);

    async function printAllScorePages() {
        if (!state.score || !state.pages) {
            window.alert("樂譜尚未載入完成，暫時未能輸出 PDF。");
            return false;
        }

        // Open synchronously inside the toolbar click so popup blockers allow the tab.
        const printWindow = window.open("about:blank", "_blank");
        if (!printWindow) {
            window.alert("瀏覽器阻擋咗 PDF 分頁。請允許此網站開啟彈出視窗，再按一次列印。");
            return false;
        }

        let pdfUrl = "";
        let printStarted = false;
        let printFinished = false;

        const revokePdfUrl = () => {
            if (!pdfUrl) return;
            try { URL.revokeObjectURL(pdfUrl); } catch (_) {}
            pdfUrl = "";
        };

        const closePdfTab = () => {
            if (printFinished) return;
            printFinished = true;
            try {
                if (!printWindow.closed) {
                    printWindow.setTimeout(() => {
                        try {
                            if (!printWindow.closed) printWindow.close();
                        } catch (_) {}
                        window.setTimeout(revokePdfUrl, 800);
                    }, 500);
                } else {
                    window.setTimeout(revokePdfUrl, 800);
                }
            } catch (_) {
                try { printWindow.close(); } catch (__) {}
                window.setTimeout(revokePdfUrl, 800);
            }
        };

        const onPrintMediaChange = event => {
            if (printStarted && !event.matches) closePdfTab();
        };

        try {
            printWindow.document.open();
            printWindow.document.write(`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>正在產生 PDF…</title><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#f5f6f8}#pdf-container{width:100%;height:100%}#mscz-viewer-pdf{display:block;width:100%;height:100%;border:0;background:#fff}@media print{html,body,#pdf-container{width:100%;height:100%;margin:0;padding:0;overflow:visible;background:#fff}#mscz-viewer-pdf{position:fixed;inset:0;width:100vw;height:100vh;border:0}}</style></head><body><main id="pdf-container" aria-label="樂譜 PDF"></main></body></html>`);
            printWindow.document.close();
            printWindow.focus();

            const exportConfig = MSCZViewer.defaultExportConfiguration();
            const projectName = scoreFilename(state.url).replace(/\.mscz?$/i, "") || "MSCZ Viewer";
            const exportModel = MSCZViewer.createExportDialogModel(
                state.score,
                exportConfig,
                projectName
            );
            exportModel.init();

            const pdfType = exportModel.exportTypeList().find(type =>
                Array.isArray(type.suffixes) && type.suffixes.includes("pdf")
            );
            if (!pdfType) throw new Error("MuseEncore Core 未提供 PDF 匯出功能。");

            exportModel.setExportType(pdfType);
            exportModel.setUnitType(MSCZViewer.UnitType.PER_PART);
            const files = await exportModel.exportScores();
            if (!Array.isArray(files) || files.length !== 1 || !files[0]?.data) {
                throw new Error("未能產生完整樂譜 PDF。");
            }

            const pdfBytes = files[0].data instanceof Uint8Array
                ? files[0].data
                : new Uint8Array(files[0].data);
            const pdfHeader = String.fromCharCode(...pdfBytes.subarray(0, 5));
            if (pdfBytes.length < 5 || pdfHeader !== "%PDF-") {
                throw new Error("PDF 匯出結果格式不正確。");
            }

            const pdfBlob = new Blob([pdfBytes], { type: "application/pdf" });
            pdfUrl = URL.createObjectURL(pdfBlob);
            const pdfFrame = printWindow.document.createElement("iframe");
            pdfFrame.id = "mscz-viewer-pdf";
            pdfFrame.title = projectName + " PDF";
            pdfFrame.setAttribute("aria-label", projectName + " PDF");

            const startPdfPrint = () => {
                if (printStarted || printFinished || printWindow.closed) return;
                printStarted = true;
                try {
                    const pdfFrameWindow = pdfFrame.contentWindow;
                    if (pdfFrameWindow && typeof pdfFrameWindow.print === "function") {
                        pdfFrameWindow.focus();
                        pdfFrameWindow.print();
                    } else {
                        printWindow.focus();
                        printWindow.print();
                    }
                } catch (frameError) {
                    // Some built-in PDF viewers do not expose their own print() method.
                    // Printing the wrapper prints only the full-page PDF frame.
                    try {
                        printWindow.focus();
                        printWindow.print();
                    } catch (windowError) {
                        console.error("MSCZ Viewer PDF 自動列印失敗：", frameError, windowError);
                        window.alert("PDF 已經開啟，但瀏覽器未能自動開啟列印視窗。請在新分頁使用 PDF 檢視器的列印功能。");
                    }
                }
            };

            printWindow.addEventListener("afterprint", closePdfTab, { once: true });
            if (typeof printWindow.matchMedia === "function") {
                const printMedia = printWindow.matchMedia("print");
                if (typeof printMedia.addEventListener === "function") {
                    printMedia.addEventListener("change", onPrintMediaChange);
                } else if (typeof printMedia.addListener === "function") {
                    printMedia.addListener(onPrintMediaChange);
                }
            }

            pdfFrame.addEventListener("load", () => {
                // Give the browser's built-in PDF viewer time to finish laying out pages.
                printWindow.setTimeout(startPdfPrint, 900);
            }, { once: true });
            pdfFrame.src = pdfUrl;
            printWindow.document.getElementById("pdf-container").appendChild(pdfFrame);
            try {
                pdfFrame.contentWindow?.addEventListener("afterprint", closePdfTab, { once: true });
            } catch (_) {
                // Some built-in PDF viewers expose the frame but not its print events.
            }

            // Fallback for browsers whose built-in PDF iframe does not bubble a load event.
            printWindow.setTimeout(startPdfPrint, 6500);
            return true;
        } catch (error) {
            console.error("MSCZ Viewer PDF 匯出失敗：", error);
            try { if (!printWindow.closed) printWindow.close(); } catch (_) {}
            window.setTimeout(revokePdfUrl, 800);
            window.alert("產生樂譜 PDF 失敗：" + (error?.message || String(error)));
            return false;
        }
    }

    const scoreHost = layout.scoreHost;

    // Resolve the active SVG in this function's scope. The similarly named helper
    // used by the fullscreen layout lives inside createNotationLayout and is not
    // visible here. Keeping this resolver local prevents a ReferenceError during
    // the final render notification, which would otherwise leave Setlist
    // preloading waiting forever for its first pageRendered message.
    const getActiveNativeScoreSvg = () => {
        const stage = Array.from(scoreHost.children).find(child =>
            child.classList && child.classList.contains("mscz-page-turn-stage")
        );
        const incomingSheet = stage?.querySelector(".mscz-page-turn-incoming");
        return incomingSheet?.querySelector("svg")
            || scoreHost.querySelector(":scope > .mscz-page-sheet svg")
            || scoreHost.querySelector("svg");
    };

    async function load(nextSource = state.url) {
        stopPlayback(true);
        stopMetronome();
        const nextUrl = String(nextSource);
        state.url = nextUrl;
        element.dataset.msczViewerScoreUrl = nextUrl;
        scoreHost.classList.remove("mscz-viewer-score-error");
        scoreHost.classList.add("mscz-viewer-score-loading");
        scoreHost.textContent = "正在載入樂譜…";
        element.setAttribute("aria-busy", "true");
        try {
            await ensureFonts(options);
            await ensureUserTextFonts(options);
            // Apply before loading/layout: the Core uses a score-specified family only
            // when that family has been uploaded; all other target text uses the fallback.
            MSCZViewer.setScoreTextFontFamilyOverride(
                options.textFontFamily || DEFAULT_TEXT_FONT_FAMILY,
                options.loadedUserFontFamilies || []
            );
            let bytes = null;
            let extractedFiles = null;
            if (options.scoreFilesBase64 && typeof options.scoreFilesBase64 === "object") {
                // iPadOS native path: Swift extracts the ZIP with the system zlib implementation.
                // Only the uncompressed MSCZ members cross the bridge; JavaScript does not unzip.
                const encodedFiles = options.scoreFilesBase64;
                options.scoreFilesBase64 = null;
                extractedFiles = new Map();
                for (const [name, encoded] of Object.entries(encodedFiles)) {
                    const binary = atob(encoded);
                    const data = new Uint8Array(binary.length);
                    for (let index = 0; index < binary.length; index += 1) data[index] = binary.charCodeAt(index);
                    extractedFiles.set(name, data);
                }
            } else {
                const response = await fetch(nextUrl, { credentials: options.credentials || "same-origin" });
                if (!response.ok) throw new Error("下載樂譜失敗 (HTTP " + response.status + ")：" + nextUrl);
                bytes = new Uint8Array(await response.arrayBuffer());
            }
            if ((!bytes || !bytes.length) && (!extractedFiles || !extractedFiles.size)) throw new Error("樂譜檔案係空嘅。");
            const score = extractedFiles ? MSCZViewer.loadScoreFromFiles(extractedFiles) : MSCZViewer.loadScore(bytes);
            // Apply the site's text face without touching either chord-symbol font style.
            applyScoreTextFont(score, options);
            MSCZViewer.layoutScore(score);
            const pages = MSCZViewer.pageCount(score);
            if (!pages) throw new Error("MSCZ Viewer 未能為呢份樂譜產生頁面。");
            state.sourceBytes = bytes ? bytes.slice() : null;
            state.sourceFiles = extractedFiles ? new Map([...extractedFiles].map(([name, data]) => [name, data.slice()])) : null;
            state.transpositionSemitones = 0;
            state.score = score;
            state.pages = pages;
            state.page = 1;
            state.measureCount = getMeasureCount(score);
            state.playbackBar = 1;
            configureScoreTempo(score);
            layout?.setTranspositionState(0);
            layout?.setPlaybackState("stopped", 1, state.measureCount, true);
            renderPage();
            element.setAttribute("aria-busy", "false");
            options.onReady?.(api);
            return api;
        } catch (error) {
            element.setAttribute("aria-busy", "false");
            showError(scoreHost, error);
            throw error;
        }
    }

    function fitNativeScoreToViewport(targetSvg = null) {
        if (options.fitToViewport !== true || state.destroyed) return;
        try {
            const isSvgTarget = targetSvg
                && targetSvg.nodeType === 1
                && targetSvg.tagName
                && targetSvg.tagName.toLowerCase() === "svg";
            const targets = isSvgTarget
                ? [targetSvg]
                : Array.from(scoreHost.querySelectorAll(".mscz-page-sheet svg"));
            for (const svg of targets) {
                if (!svg || !svg.isConnected) continue;
                let viewBoxWidth = 0;
                let viewBoxHeight = 0;
                try {
                    const box = svg.viewBox && svg.viewBox.baseVal;
                    if (box && box.width > 0 && box.height > 0) {
                        viewBoxWidth = box.width;
                        viewBoxHeight = box.height;
                    }
                } catch (_) { }

                if (!(viewBoxWidth > 0) || !(viewBoxHeight > 0)) {
                    const raw = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
                    if (raw.length === 4 && raw.every(Number.isFinite)) {
                        viewBoxWidth = raw[2];
                        viewBoxHeight = raw[3];
                    }
                }
                if (!(viewBoxWidth > 0) || !(viewBoxHeight > 0)) continue;

                const cell = svg.closest(".mscz-page-cell") || scoreHost;
                const style = window.getComputedStyle(cell);
                const paddingLeft = Number.parseFloat(style.paddingLeft) || 0;
                const paddingRight = Number.parseFloat(style.paddingRight) || 0;
                const paddingTop = Number.parseFloat(style.paddingTop) || 0;
                const paddingBottom = Number.parseFloat(style.paddingBottom) || 0;
                const availableWidth = Math.max(1, cell.clientWidth - paddingLeft - paddingRight);
                const availableHeight = Math.max(1, cell.clientHeight - paddingTop - paddingBottom);
                const scale = Math.min(availableWidth / viewBoxWidth, availableHeight / viewBoxHeight);
                if (!(scale > 0) || !Number.isFinite(scale)) continue;

                svg.style.width = `${Math.floor(viewBoxWidth * scale)}px`;
                svg.style.height = `${Math.floor(viewBoxHeight * scale)}px`;
                svg.style.maxWidth = "none";
                svg.style.maxHeight = "none";
                svg.style.flex = "0 0 auto";
                svg.setAttribute("preserveAspectRatio", "xMidYMin meet");
            }
        } catch (error) {
            console.warn("MSCZ Viewer: unable to fit the current page to the viewport.", error);
        }
    }

    const invalidateNativePageLayout = () => {
        try {
            window.webkit?.messageHandlers?.viewerState?.postMessage({
                type: "scorePageLayoutInvalidated"
            });
        } catch (_) { }
    };

    const publishNativePageLayout = () => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
            const rects = api && typeof api.getVisiblePageRects === "function"
                ? api.getVisiblePageRects() : [];
            if (!rects.length) return;
            try {
                window.webkit?.messageHandlers?.viewerState?.postMessage({
                    type: "scorePageLayout", rects
                });
            } catch (_) { }
        }));
    };

    const onNativeViewportResize = () => window.requestAnimationFrame(() => {
        const nextTwoPageMode = window.innerWidth > window.innerHeight;
        if (nextTwoPageMode !== twoPageMode) {
            const previousPage = state.page;
            twoPageMode = nextTwoPageMode;
            if (state.score && state.pages > 1) {
                state.page = normalizePageNumber(state.page);
                // Orientation changes can keep the first page number unchanged while
                // adding/removing the facing page. Persist both annotation canvases
                // before the native overlay is re-laid out in the new spread geometry.
                options.onPageWillChange?.(previousPage, state.page, state.pages, api);
                // Do not allow pageRendered to activate annotations against the old
                // single-page SVG rects. Native code retains them for saving, then
                // waits for this render's fresh page-layout message.
                invalidateNativePageLayout();
                renderPage(null, true);
                // onPageRendered can reach the native side before WebKit has
                // completed the final two-page SVG sizing pass. Publish the full
                // left/right SVG bounds once the new spread has settled, so the
                // native overlay can create and enable the secondary-page canvas.
                window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
                    fitNativeScoreToViewport();
                    publishNativePageLayout();
                }));
            } else {
                fitNativeScoreToViewport();
                publishNativePageLayout();
            }
        } else {
            fitNativeScoreToViewport();
            publishNativePageLayout();
        }
    });
    if (options.fitToViewport === true) {
        window.addEventListener("resize", onNativeViewportResize, { passive: true });
        window.addEventListener("orientationchange", onNativeViewportResize, { passive: true });
        if (window.visualViewport) {
            window.visualViewport.addEventListener("resize", onNativeViewportResize, { passive: true });
        }
    }

    let hasRenderedAnyPage = false;
    let renderPageToken = 0;
    let activePageTurnStage = null;

    function settleActivePageTurn() {
        if (!activePageTurnStage) return;
        const stage = activePageTurnStage;
        const incoming = stage.querySelector(":scope > .mscz-page-turn-incoming");
        if (incoming) {
            incoming.classList.remove("mscz-page-turn-incoming", "mscz-page-turn-incoming-forward", "mscz-page-turn-incoming-backward");
            stage.replaceWith(incoming);
        } else {
            stage.remove();
        }
        activePageTurnStage = null;
    }

    function makePageSheet() {
        const pageNumbers = twoPageMode && state.pages > 1
            ? [state.page, state.page + 1].filter(page => page <= state.pages)
            : [state.page];
        const sheet = document.createElement("div");
        const isLandscapeSingle = twoPageMode && state.pages > 1 && pageNumbers.length === 1;
        sheet.className = "mscz-page-sheet " + (pageNumbers.length > 1
            ? "mscz-page-spread"
            : (isLandscapeSingle ? "mscz-page-left-only" : "mscz-page-single"));
        for (const pageNumber of pageNumbers) {
            const cell = document.createElement("div");
            cell.className = "mscz-page-cell";
            cell.dataset.page = String(pageNumber);
            const svgMarkup = MSCZViewer.drawPageSvg(state.score, pageNumber - 1, {
                background: false,
                printing: true,
            });
            const svgContainer = document.createElement("div");
            svgContainer.innerHTML = svgMarkup;
            const svg = svgContainer.querySelector("svg");
            if (!svg) throw new Error("MSCZ Viewer 未能產生樂譜 SVG。");
            svg.dataset.scorePage = String(pageNumber);
            svg.setAttribute("role", "img");
            svg.setAttribute("aria-label", "樂譜第 " + pageNumber + " 頁，共 " + state.pages + " 頁");
            svg.setAttribute("preserveAspectRatio", "xMidYMin meet");
            cell.appendChild(svg);
            sheet.appendChild(cell);
        }
        return sheet;
    }

    function renderPage(transition = null, forceNotifyRendered = false) {
        if (!state.score || state.destroyed) return;
        settleActivePageTurn();

        const shouldNotifyRendered = Boolean(transition) || !hasRenderedAnyPage || forceNotifyRendered;
        const thisRenderToken = ++renderPageToken;
        const previousSheet = transition ? scoreHost.querySelector(":scope > .mscz-page-sheet") : null;
        const outgoingSheet = previousSheet ? previousSheet.cloneNode(true) : null;
        const incomingSheet = makePageSheet();
        const pageEnd = displayedPageEnd();

        scoreHost.classList.remove("mscz-viewer-score-loading", "mscz-viewer-score-error");
        let pageTurnStage = null;
        if (transition && outgoingSheet) {
            const direction = transition.direction >= 0 ? "forward" : "backward";
            pageTurnStage = document.createElement("div");
            pageTurnStage.className = "mscz-page-turn-stage";
            outgoingSheet.classList.add("mscz-page-turn-outgoing-" + direction);
            incomingSheet.classList.add("mscz-page-turn-incoming", "mscz-page-turn-incoming-" + direction);
            pageTurnStage.append(outgoingSheet, incomingSheet);
            options.onPageTransitionStart?.(
                state.page,
                state.pages,
                transition.direction >= 0 ? 1 : -1,
                api
            );
            scoreHost.replaceChildren(pageTurnStage);
            activePageTurnStage = pageTurnStage;
        } else {
            scoreHost.replaceChildren(incomingSheet);
        }

        if (options.fitToViewport === true) {
            fitNativeScoreToViewport();
        }
        if (isElementFullscreen(element)) {
            fitFullscreenScoreToContent(incomingSheet.querySelector("svg"));
        }

        element.dataset.msczViewerPage = String(state.page);
        layout.setPageState(state.page, state.pages, pageEnd);
        options.onPageChange?.(state.page, state.pages, api);
        if (options.fitToViewport === true) {
            window.requestAnimationFrame(() => fitNativeScoreToViewport());
        }
        if (isElementFullscreen(element)) {
            window.requestAnimationFrame(() => {
                fitFullscreenScoreToContent();
                const toolbarRect = toolbar?.getBoundingClientRect();
                if (toolbarRect && toolbarRect.height > 0) {
                    element.style.setProperty(
                        "--mscz-viewer-fullscreen-score-inset",
                        `${Math.ceil(toolbarRect.bottom + 8)}px`
                    );
                }
            });
        }

        hasRenderedAnyPage = true;
        if (shouldNotifyRendered) {
            const notifyRendered = () => {
                if (state.destroyed || thisRenderToken !== renderPageToken) return;
                window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
                    if (state.destroyed || thisRenderToken !== renderPageToken) return;
                    if (options.fitToViewport === true) fitNativeScoreToViewport();
                    options.onPageRendered?.(state.page, state.pages, api);
                }));
            };
            if (pageTurnStage && incomingSheet) {
                let finished = false;
                const finish = () => {
                    if (finished) return;
                    finished = true;
                    incomingSheet.classList.remove(
                        "mscz-page-turn-incoming",
                        "mscz-page-turn-incoming-forward",
                        "mscz-page-turn-incoming-backward"
                    );
                    if (activePageTurnStage === pageTurnStage) {
                        pageTurnStage.replaceWith(incomingSheet);
                        activePageTurnStage = null;
                    }
                    notifyRendered();
                };
                incomingSheet.addEventListener("animationend", finish, { once: true });
                window.setTimeout(finish, 380);
            } else {
                notifyRendered();
            }
        }
    }

    function goToPage(pageNumber) {
        if (!state.score) return 0;
        const n = normalizePageNumber(pageNumber);
        if (n !== state.page) {
            const previousPage = state.page;
            options.onPageWillChange?.(previousPage, n, state.pages, api);
            state.page = n;
            renderPage({ direction: n > previousPage ? 1 : -1 });
        }
        return state.page;
    }

    api = {
        get currentPage() { return state.page; },
        get pageCount() { return state.pages; },
        get displayPageEnd() { return displayedPageEnd(); },
        getVisiblePageRects() {
            // The native PencilKit overlay must follow the SVG element itself,
            // not the larger page-cell/half-screen slot. Use the incoming sheet
            // while a turn is settling, otherwise the active direct page sheet.
            const incoming = scoreHost.querySelector(".mscz-page-turn-stage .mscz-page-turn-incoming");
            const sheet = incoming || scoreHost.querySelector(":scope > .mscz-page-sheet");
            if (!sheet) return [];
            return Array.from(sheet.querySelectorAll(".mscz-page-cell > svg")).map(svg => {
                const rect = svg.getBoundingClientRect();
                return {
                    page: Number(svg.dataset.scorePage || 0),
                    x: rect.left,
                    y: rect.top,
                    width: rect.width,
                    height: rect.height
                };
            }).filter(rect => rect.page > 0 && rect.width > 0 && rect.height > 0);
        },
        get isTwoPageMode() { return twoPageMode; },
        get scoreUrl() { return state.url; },
        get score() { return state.score; },
        get transpositionSemitones() { return state.transpositionSemitones; },
        get menuElement() { return layout.toolbar; },
        get metronomeActive() { return Boolean(metronomeRuntime); },
        get playbackStatus() { return playbackRuntime?.status || "stopped"; },
        get playbackActive() { return Boolean(playbackRuntime); },
        get currentBar() { return state.playbackBar || 1; },
        get measureCount() { return state.measureCount || 0; },
        get tempoBpm() { return state.tempoBpm || state.tempoBaseBpm || 0; },
        get originalTempoBpm() { return state.tempoBaseBpm || 0; },
        setTempoBpm,
        publishMixerLayout,
        setMixerRowState,
        setMixerAllOnOff,
        goToBar(barNumber) {
            if (!state.score) return 0;
            const maxBar = state.measureCount || getMeasureCount(state.score);
            const nextBar = Math.max(1, Math.min(maxBar || 1, Math.trunc(Number(barNumber) || 1)));
            state.playbackBar = nextBar;
            layout?.setPlaybackState("stopped", nextBar, maxBar, true);
            return nextBar;
        },
        load,
        goToPage,
        nextPage() { return goToPage(state.page + (twoPageMode && state.pages > 1 ? 2 : 1)); },
        previousPage() { return goToPage(state.page - (twoPageMode && state.pages > 1 ? 2 : 1)); },
        toggleMetronome,
        stopMetronome,
        play: togglePlayback,
        pause: pausePlayback,
        stop: () => stopPlayback(true),
        setTransposition(value) { return setTransposition(value); },
        transposeUp() { return adjustTransposition(1); },
        transposeDown() { return adjustTransposition(-1); },
        resetTransposition() { return setTransposition(0); },
        printAllPages: printAllScorePages,
        setMenuAction(name, handler) { layout.setAction(name, handler); },
        bindMenuEvents(legacyHandlers) { layout.bindLegacy(legacyHandlers); },
        destroy() {
            stopPlayback(true);
            stopMetronome();
            closeSharedAudioContext();
            state.destroyed = true;
            if (options.fitToViewport === true) {
                window.removeEventListener("resize", onNativeViewportResize);
                window.removeEventListener("orientationchange", onNativeViewportResize);
                if (window.visualViewport) {
                    window.visualViewport.removeEventListener("resize", onNativeViewportResize);
                }
            }
            element.removeAttribute("aria-busy");
            layout.destroy();
            element.innerHTML = "";
            mounted.delete(element);
        },
    };

    mounted.set(element, api);
    await load(url);
    return api;
}

export function getMSCZViewerNotation(target = "#notation") {
    const element = asElement(target);
    return mounted.get(element) || null;
}

// Make the Core API discoverable to existing WordPress scripts without imposing the original Viewer UI.
if (typeof window !== "undefined") {
    window.MSCZViewerNotation = Object.assign(window.MSCZViewerNotation || {}, {
        apply: applyMSCZViewerNotation,
        get: getMSCZViewerNotation,
        coreVersion: "1.5.3",
    });
}

export { MSCZViewer };
export default applyMSCZViewerNotation;

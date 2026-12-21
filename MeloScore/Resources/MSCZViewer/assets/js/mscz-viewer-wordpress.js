import { applyMSCZViewerNotation } from "../../mscz-viewer-notation.js?ver=1.1.0-toolbar-frame";

const mountedPlayers = [];

async function mountPlayer(root) {
    if (root.dataset.msczViewerMounted === "yes") return;

    const host = root.querySelector("[data-mscz-viewer-viewer]");
    const selector = root.querySelector("[data-mscz-viewer-selector]");
    if (!host) return;

    root.dataset.msczViewerMounted = "yes";
    let viewer = null;
    const options = {
        fontsUrl: host.dataset.fontsUrl,
        playbackVolumeDb: Number(host.dataset.playbackVolumeDb || -4),
        credentials: "same-origin",
        soundFontCredentials: "omit",
    };

    const loadScore = async url => {
        if (!url) return;
        if (selector) selector.disabled = true;
        try {
            if (viewer) {
                await viewer.load(url);
            } else {
                viewer = await applyMSCZViewerNotation(host, url, options);
                mountedPlayers.push(viewer);
                if (!window.notationViewer) window.notationViewer = viewer;
                window.MSCZViewerPlayers = mountedPlayers;
            }
            host.dataset.scoreUrl = url;
        } catch (error) {
            console.error("MSCZ Viewer 樂譜載入失敗：", error);
        } finally {
            if (selector) selector.disabled = false;
        }
    };

    if (selector) {
        selector.addEventListener("change", () => loadScore(selector.value));
    }

    await loadScore(host.dataset.scoreUrl || (selector ? selector.value : ""));
}

function start() {
    document.querySelectorAll("[data-mscz-viewer-root]").forEach(root => {
        mountPlayer(root).catch(error => console.error("MSCZ Viewer 初始化失敗：", error));
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
    start();
}

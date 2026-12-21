/*
 * MSCZ Viewer playback-cursor geometry helpers.
 * The Core exposes cursor bounds in page-relative inches; this module maps them
 * to the user coordinates of the currently rendered page SVG.
 */
export function playbackCursorRectInViewBox(bounds, pageDimensions, viewBox) {
    if (!bounds || !pageDimensions || !viewBox
        || !(pageDimensions.width > 0) || !(pageDimensions.height > 0)
        || !(viewBox.width > 0) || !(viewBox.height > 0)) {
        return null;
    }

    const scaleX = viewBox.width / pageDimensions.width;
    const scaleY = viewBox.height / pageDimensions.height;
    return {
        x: viewBox.x + bounds.x * scaleX,
        y: viewBox.y + bounds.y * scaleY,
        width: Math.max(1, bounds.width * scaleX),
        height: Math.max(1, bounds.height * scaleY),
    };
}

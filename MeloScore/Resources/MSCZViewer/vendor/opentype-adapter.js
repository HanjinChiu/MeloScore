/*
 * Local OpenType.js-compatible facade backed by the bundled Fontkit browser build.
 * It implements the subset consumed by MSCZ Viewer fontprovider.js.
 */
function pathForGlyph(glyph) {
  const commands = glyph?.path?.commands || [];
  return {
    commands: commands.map(command => {
      const a = command.args || [];
      switch (command.command) {
        case "moveTo": return { type: "M", x: a[0], y: a[1] };
        case "lineTo": return { type: "L", x: a[0], y: a[1] };
        case "quadraticCurveTo": return { type: "Q", x1: a[0], y1: a[1], x: a[2], y: a[3] };
        case "bezierCurveTo": return { type: "C", x1: a[0], y1: a[1], x2: a[2], y2: a[3], x: a[4], y: a[5] };
        case "closePath": return { type: "Z" };
        default: return null;
      }
    }).filter(Boolean)
  };
}

function adaptGlyph(glyph, advanceWidth = glyph?.advanceWidth) {
  if (!glyph) return null;
  return {
    index: glyph.id,
    advanceWidth: Number(advanceWidth ?? 0),
    path: pathForGlyph(glyph)
  };
}

function parse(buffer) {
  if (!globalThis.FontkitLocal?.create) {
    throw new Error("本地 Fontkit 字體引擎未載入。");
  }
  const bytes = buffer instanceof Uint8Array
    ? buffer
    : buffer instanceof ArrayBuffer
      ? new Uint8Array(buffer)
      : new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const font = globalThis.FontkitLocal.create(bytes);
  const os2Source = font["OS/2"] || {};
  const os2 = {
    sTypoAscender: os2Source.typoAscender || 0,
    sTypoDescender: os2Source.typoDescender || 0,
    sTypoLineGap: os2Source.typoLineGap || 0,
    sxHeight: os2Source.xHeight || 0,
    sCapHeight: os2Source.capHeight || 0,
    panose: os2Source.panose || null
  };
  const adapted = {
    unitsPerEm: font.unitsPerEm,
    ascender: font.ascent,
    descender: font.descent,
    tables: { os2, hhea: font.hhea || null },
    charToGlyphIndex(character) {
      const codePoint = String(character).codePointAt(0);
      return codePoint == null ? 0 : (font.glyphForCodePoint(codePoint)?.id || 0);
    },
    getKerningValue() { return 0; },
    stringToGlyphs(text) {
      const run = font.layout(String(text), { features: { liga: true, rlig: true, kern: true } });
      return run.glyphs.map((glyph, index) => adaptGlyph(glyph, run.positions?.[index]?.xAdvance ?? glyph.advanceWidth));
    },
    position: {
      getDefaultScriptName() { return "DFLT"; },
      getKerningTables() { return null; },
      getKerningValue() { return 0; }
    },
    glyphs: {
      get(index) {
        const glyph = font.getGlyph(Number(index));
        return adaptGlyph(glyph);
      }
    }
  };
  return adapted;
}

const opentype = { parse };
export { parse };
export default opentype;

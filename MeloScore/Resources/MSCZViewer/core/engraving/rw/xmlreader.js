/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/global/serialization/xmlstreamreader.h/.cpp and
 * src/engraving/rw/xmlreader.h/.cpp
 *
 * The document is tokenized up front into a flat list of tokens; the reader then
 * walks this list with the (QXmlStreamReader like) pull API used by MuseScore.
 */
import { Color } from '../../framework/draw/types/color.js';
import { PointF, RectF, ScaleF, SizeF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
export var TokenType;
(function (TokenType) {
    TokenType[TokenType["NoToken"] = 0] = "NoToken";
    TokenType[TokenType["Invalid"] = 1] = "Invalid";
    TokenType[TokenType["StartDocument"] = 2] = "StartDocument";
    TokenType[TokenType["EndDocument"] = 3] = "EndDocument";
    TokenType[TokenType["StartElement"] = 4] = "StartElement";
    TokenType[TokenType["EndElement"] = 5] = "EndElement";
    TokenType[TokenType["Characters"] = 6] = "Characters";
    TokenType[TokenType["Comment"] = 7] = "Comment";
    TokenType[TokenType["DTD"] = 8] = "DTD";
    TokenType[TokenType["Unknown"] = 9] = "Unknown";
})(TokenType || (TokenType = {}));
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
export function decodeEntities(s) {
    if (s.indexOf('&') < 0) {
        return s;
    }
    return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (m, e) => {
        if (e[0] === '#') {
            const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : m;
        }
        return ENTITIES[e] ?? m;
    });
}
/** muse::String::toXmlEscaped(): escapes <, >, & and " (not the apostrophe) and drops invalid xml 1.0 characters */
export function toXmlEscaped(s) {
    let r = '';
    for (const c of s) {
        switch (c) {
            case '<':
                r += '&lt;';
                break;
            case '>':
                r += '&gt;';
                break;
            case '&':
                r += '&amp;';
                break;
            case '"':
                r += '&quot;';
                break;
            default: {
                const code = c.charCodeAt(0);
                if (code < 0x20 && code !== 0x09 && code !== 0x0A && code !== 0x0D) {
                    break;
                }
                r += c;
            }
        }
    }
    return r;
}
/** the document's text: pugixml's encoding_auto (UTF-8, UTF-16 with or without BOM, Latin-1 named in the declaration) */
function decodeXml(d) {
    if (d.length >= 2) {
        if (d[0] === 0xFF && d[1] === 0xFE) {
            return new TextDecoder('utf-16le').decode(d);
        }
        if (d[0] === 0xFE && d[1] === 0xFF) {
            return new TextDecoder('utf-16be').decode(d);
        }
        if (d[0] === 0x3C && d[1] === 0x00) {
            return new TextDecoder('utf-16le').decode(d);
        }
        if (d[0] === 0x00 && d[1] === 0x3C) {
            return new TextDecoder('utf-16be').decode(d);
        }
    }
    if (d.length >= 5 && d[0] === 0x3C && d[1] === 0x3F) {
        // <?xml ... encoding="latin1"/"ISO-8859-1" ?>
        let end = 0;
        while (end < d.length && end < 256 && d[end] !== 0x3E) {
            ++end;
        }
        const decl = String.fromCharCode(...d.subarray(0, end));
        const m = /encoding\s*=\s*["']([^"']+)["']/.exec(decl);
        if (m && /^(iso-8859-1|latin1)$/i.test(m[1])) {
            return new TextDecoder('latin1').decode(d);
        }
    }
    return new TextDecoder('utf-8').decode(d);
}
function isXmlWhitespace(s) {
    return /^[ \t\r\n]*$/.test(s);
}
function tokenize(src) {
    const tokens = [];
    const n = src.length;
    let i = 0;
    const attrRe = /([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
    while (i < n) {
        const lt = src.indexOf('<', i);
        if (lt < 0) {
            const text = src.slice(i);
            if (text.length && !isXmlWhitespace(text)) {
                tokens.push({ type: TokenType.Characters, name: '', attrs: [], text: decodeEntities(text), selfClosing: false });
            }
            break;
        }
        // pugixml (parse_default without parse_ws_pcdata) drops text that is only white space
        if (lt > i && !isXmlWhitespace(src.slice(i, lt))) {
            tokens.push({ type: TokenType.Characters, name: '', attrs: [], text: decodeEntities(src.slice(i, lt)), selfClosing: false });
        }
        if (src.startsWith('<!--', lt)) {
            const end = src.indexOf('-->', lt + 4);
            i = end < 0 ? n : end + 3;
            continue;
        }
        if (src.startsWith('<![CDATA[', lt)) {
            const end = src.indexOf(']]>', lt + 9);
            const text = src.slice(lt + 9, end < 0 ? n : end);
            tokens.push({ type: TokenType.Characters, name: '', attrs: [], text, selfClosing: false });
            i = end < 0 ? n : end + 3;
            continue;
        }
        if (src.startsWith('<?', lt)) {
            const end = src.indexOf('?>', lt + 2);
            i = end < 0 ? n : end + 2;
            continue;
        }
        if (src.startsWith('<!', lt)) {
            const end = src.indexOf('>', lt + 2);
            i = end < 0 ? n : end + 1;
            continue;
        }
        // find end of tag, respecting quoted attribute values
        let j = lt + 1;
        let quote = '';
        for (; j < n; ++j) {
            const c = src[j];
            if (quote) {
                if (c === quote) {
                    quote = '';
                }
            }
            else if (c === '"' || c === '\'') {
                quote = c;
            }
            else if (c === '>') {
                break;
            }
        }
        const inner = src.slice(lt + 1, j);
        i = j + 1;
        if (inner[0] === '/') {
            tokens.push({ type: TokenType.EndElement, name: inner.slice(1).trim(), attrs: [], text: '', selfClosing: false });
            continue;
        }
        const selfClosing = inner.endsWith('/');
        const body = selfClosing ? inner.slice(0, -1) : inner;
        const m = body.match(/^\s*([^\s/>]+)/);
        const name = m ? m[1] : '';
        const attrs = [];
        attrRe.lastIndex = m ? m[0].length : 0;
        let am;
        while ((am = attrRe.exec(body)) !== null) {
            attrs.push({ name: am[1], value: decodeEntities(am[3] ?? am[4] ?? '') });
        }
        tokens.push({ type: TokenType.StartElement, name, attrs, text: '', selfClosing, offset: lt });
        if (selfClosing) {
            tokens.push({ type: TokenType.EndElement, name, attrs: [], text: '', selfClosing: false });
        }
    }
    return tokens;
}
function isWhitespaceStr(s) {
    return /^\s*$/.test(s);
}
export class XmlStreamReader {
    m_tokens = [];
    m_pos = -1;
    m_error = '';
    constructor(data) {
        if (data !== undefined) {
            this.setData(data);
        }
    }
    setData(data) {
        let s = typeof data === 'string' ? data : decodeXml(data instanceof Uint8Array ? data : new Uint8Array(data));
        // end-of-line handling of XML parsers (QXmlStreamReader too): \r\n and \r are read as \n
        if (s.indexOf('\r') >= 0) {
            s = s.replace(/\r\n?/g, '\n');
        }
        this.m_tokens = tokenize(s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s);
        this.m_pos = -1;
    }
    cur() { return this.m_tokens[this.m_pos]; }
    tokenType() {
        if (this.m_pos < 0) {
            return TokenType.StartDocument;
        }
        const t = this.cur();
        return t ? t.type : TokenType.EndDocument;
    }
    tokenString() { return TokenType[this.tokenType()]; }
    isStartElement() { return this.tokenType() === TokenType.StartElement; }
    isEndElement() { return this.tokenType() === TokenType.EndElement; }
    isCharacters() { return this.tokenType() === TokenType.Characters; }
    isWhitespace() {
        const t = this.cur();
        return !!t && t.type === TokenType.Characters && isWhitespaceStr(t.text);
    }
    atEnd() { return this.m_pos >= this.m_tokens.length; }
    readNext() {
        if (this.m_pos < this.m_tokens.length) {
            this.m_pos++;
        }
        return this.tokenType();
    }
    readNextStartElement() {
        for (;;) {
            const t = this.readNext();
            if (t === TokenType.StartElement) {
                return true;
            }
            if (t === TokenType.EndElement || t === TokenType.EndDocument || t === TokenType.Invalid) {
                return false;
            }
        }
    }
    skipCurrentElement() {
        let depth = 1;
        while (depth) {
            const t = this.readNext();
            if (t === TokenType.StartElement) {
                ++depth;
            }
            else if (t === TokenType.EndElement) {
                --depth;
            }
            else if (t === TokenType.EndDocument) {
                return;
            }
        }
    }
    name() {
        const t = this.cur();
        return t ? t.name : '';
    }
    attributes() {
        const t = this.cur();
        return t ? t.attrs : [];
    }
    hasAttribute(name) {
        return this.attributes().some(a => a.name === name);
    }
    attribute(name, def = '') {
        const a = this.attributes().find(x => x.name === name);
        return a ? a.value : def;
    }
    asciiAttribute(name, def = '') {
        return this.attribute(name, def);
    }
    intAttribute(name, def = 0) {
        const a = this.attributes().find(x => x.name === name);
        if (!a) {
            return def;
        }
        const v = parseInt(a.value, 10);
        return Number.isNaN(v) ? def : v;
    }
    doubleAttribute(name, def = 0) {
        const a = this.attributes().find(x => x.name === name);
        if (!a) {
            return def;
        }
        const v = parseFloat(a.value);
        return Number.isNaN(v) ? def : v;
    }
    noChildren() {
        const t = this.cur();
        if (!t || t.type !== TokenType.StartElement) {
            return true;
        }
        if (t.selfClosing) {
            return true;
        }
        const next = this.m_tokens[this.m_pos + 1];
        return !!next && next.type === TokenType.EndElement;
    }
    text() {
        const t = this.cur();
        return t && t.type === TokenType.Characters ? t.text : '';
    }
    /** Reads the text of the current element and moves to its end element */
    readText() {
        if (this.tokenType() !== TokenType.StartElement) {
            return '';
        }
        let result = '';
        let depth = 1;
        while (depth) {
            const t = this.readNext();
            if (t === TokenType.Characters) {
                if (depth === 1) {
                    result += this.text();
                }
            }
            else if (t === TokenType.StartElement) {
                ++depth;
            }
            else if (t === TokenType.EndElement) {
                --depth;
            }
            else if (t === TokenType.EndDocument) {
                break;
            }
        }
        return result;
    }
    readAsciiText() { return this.readText(); }
    /** C++ AsciiStringView::toInt (strtol): 0 unless the whole text is an integer (e.g. "13/4" is 0) */
    readInt() {
        const m = /^\s*([+-]?\d+)$/.exec(this.readText());
        return m ? parseInt(m[1], 10) : 0;
    }
    readDouble() {
        const v = parseFloat(this.readText().trim());
        return Number.isNaN(v) ? 0 : v;
    }
    /** C++ byteOffset(): the offset of the current start element in the document (characters here) */
    byteOffset() {
        return this.cur()?.offset ?? 0;
    }
    error() { return this.m_error !== ''; }
    isError() { return this.m_error !== ''; }
    errorString() { return this.m_error; }
    raiseError(message) { this.m_error = message; }
}
export class XmlReader extends XmlStreamReader {
    m_docName = '';
    setDocName(s) { this.m_docName = s; }
    docName() { return this.m_docName; }
    /** unknown tag read */
    unknown() {
        // LOGD() << "tag in <" << m_docName << ">: " << name();
        this.skipCurrentElement();
    }
    readBool() { return this.readInt() !== 0; }
    readDoubleClamped(min, max) {
        let val = this.readDouble();
        if (val < min) {
            val = min;
        }
        else if (val > max) {
            val = max;
        }
        return val;
    }
    readPoint() {
        const x = this.doubleAttribute('x', 0.0);
        const y = this.doubleAttribute('y', 0.0);
        this.skipCurrentElement();
        return new PointF(x, y);
    }
    readColor() {
        const c = new Color();
        c.setRed(this.intAttribute('r'));
        c.setGreen(this.intAttribute('g'));
        c.setBlue(this.intAttribute('b'));
        c.setAlpha(this.intAttribute('a', 255));
        this.skipCurrentElement();
        return c;
    }
    readSize() {
        const p = new SizeF(this.doubleAttribute('w', 0.0), this.doubleAttribute('h', 0.0));
        this.skipCurrentElement();
        return p;
    }
    readScale() {
        const p = new ScaleF(this.doubleAttribute('w', 0.0), this.doubleAttribute('h', 0.0));
        this.skipCurrentElement();
        return p;
    }
    readRect() {
        const p = new RectF();
        p.setLeft(this.doubleAttribute('x', 0.0));
        p.setTop(this.doubleAttribute('y', 0.0));
        p.setWidth(this.doubleAttribute('w', 0.0));
        p.setHeight(this.doubleAttribute('h', 0.0));
        this.skipCurrentElement();
        return p;
    }
    /**
     * recognizes this two styles:
     *    <move z="2" n="4"/>     (old style)
     *    <move>2/4</move>        (new style)
     */
    readFraction() {
        let z = this.intAttribute('z', 0);
        let n = this.intAttribute('n', 1);
        const s = this.readText().trim();
        if (s.length) {
            const i = s.indexOf('/');
            if (i < 0) {
                return Fraction.fromTicks(parseInt(s, 10) || 0);
            }
            z = parseInt(s.slice(0, i), 10) || 0;
            n = parseInt(s.slice(i + 1), 10) || 0;
        }
        return new Fraction(z, n);
    }
    htmlToString(level, out) {
        const selfClosing = this.noChildren();
        out.s += '<' + this.name();
        for (const a of this.attributes()) {
            out.s += ' ' + a.name + '="' + a.value + '"';
        }
        out.s += selfClosing ? '/>' : '>';
        ++level;
        for (;;) {
            const t = this.readNext();
            switch (t) {
                case TokenType.StartElement:
                    this.htmlToString(level, out);
                    break;
                case TokenType.EndElement:
                    if (!selfClosing) {
                        out.s += '</' + this.name() + '>';
                    }
                    --level;
                    return;
                case TokenType.Characters:
                    if (out.s.length || !this.isWhitespace()) {
                        out.s += toXmlEscaped(this.text());
                    }
                    break;
                default:
                    return;
            }
        }
    }
    /**
     * read206 TextReaderContext206: returns a reader for the current element (positioned at its start tag)
     * and the element's inner xml; this reader continues after the element
     */
    readSubReader() {
        const start = this.m_pos;
        const xml = this.readXml();
        const r = new XmlReader();
        r.m_tokens = this.m_tokens.slice(start, this.m_pos + 1);
        r.m_pos = 0;
        r.setDocName(this.docName());
        return { reader: r, xml };
    }
    /** read verbatim until end tag of current level is reached */
    readXml() {
        const out = { s: '' };
        for (let t = this.readNext(); t !== TokenType.EndElement; t = this.readNext()) {
            switch (t) {
                case TokenType.StartElement:
                    this.htmlToString(1, out);
                    break;
                case TokenType.Characters:
                    if (!this.isWhitespace()) {
                        out.s += toXmlEscaped(this.text());
                    }
                    break;
                default:
                    return out.s;
            }
        }
        return out.s;
    }
}

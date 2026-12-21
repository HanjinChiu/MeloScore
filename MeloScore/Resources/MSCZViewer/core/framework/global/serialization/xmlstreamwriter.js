/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/global/serialization/xmlstreamwriter.h/.cpp (and the number formatting of TextStream)
 *
 * The C++ Value is a variant of integer types, double and strings. TypeScript only has `number`: integral numbers are
 * written like C++ integers, all others like a double (TextStream: std::to_chars general format, precision 6).
 * Booleans are written as 0/1 (in C++ they convert to int).
 */
/** TextStream::operator<<(double): like printf("%g") (std::to_chars general, precision 6) */
export function formatDouble(v) {
    if (Number.isNaN(v)) {
        return 'nan';
    }
    if (!Number.isFinite(v)) {
        return v < 0 ? '-inf' : 'inf';
    }
    if (v === 0) {
        return Object.is(v, -0) ? '-0' : '0';
    }
    const precision = 6;
    const exp = v.toExponential(precision - 1); // d.ddddde±x, rounded like %g
    const ePos = exp.indexOf('e');
    const x = parseInt(exp.slice(ePos + 1), 10);
    if (x < -4 || x >= precision) {
        let mantissa = exp.slice(0, ePos);
        if (mantissa.includes('.')) {
            mantissa = mantissa.replace(/0+$/, '').replace(/\.$/, '');
        }
        const ax = Math.abs(x);
        return `${mantissa}e${x < 0 ? '-' : '+'}${ax < 10 ? '0' : ''}${ax}`;
    }
    let s = v.toFixed(precision - 1 - x);
    if (s.includes('.')) {
        s = s.replace(/0+$/, '').replace(/\.$/, '');
    }
    return s;
}
/** TextStream output of a Value */
export function formatValue(v) {
    if (v === null || v === undefined) {
        return '';
    }
    if (typeof v === 'boolean') {
        return v ? '1' : '0';
    }
    if (typeof v === 'number') {
        if (Number.isInteger(v) && !Object.is(v, -0)) {
            return String(v);
        }
        return formatDouble(v);
    }
    return v;
}
export class XmlStreamWriter {
    m_stack = [];
    m_chunks = [];
    /** the written text (C++ writes into an IODevice) */
    text() {
        return this.m_chunks.join('');
    }
    flush() {
    }
    write(s) {
        this.m_chunks.push(s);
    }
    putLevel() {
        this.m_chunks.push(' '.repeat(this.m_stack.length * 2));
    }
    startDocument() {
        this.write('<?xml version="1.0" encoding="UTF-8"?>\n');
    }
    writeDoctype(type) {
        this.write(`<!DOCTYPE ${type}>\n`);
    }
    static escapeCodePoint(c) {
        switch (c) {
            case 0x3C: return '&lt;';
            case 0x3E: return '&gt;';
            case 0x26: return '&amp;';
            case 0x22: return '&quot;';
            default:
                // ignore invalid characters in xml 1.0
                if (c < 0x20 && c !== 0x09 && c !== 0x0A && c !== 0x0D) {
                    return '';
                }
                return String.fromCodePoint(c);
        }
    }
    static escapeString(str) {
        // fast path: nothing to escape
        if (!/[<>&"\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(str)) {
            return str;
        }
        let escaped = '';
        for (const ch of str) {
            escaped += XmlStreamWriter.escapeCodePoint(ch.codePointAt(0));
        }
        return escaped;
    }
    writeValue(v) {
        if (typeof v === 'string') {
            this.write(XmlStreamWriter.escapeString(v));
        }
        else {
            this.write(formatValue(v));
        }
    }
    writeAttributes(attrs) {
        for (const [name, value] of attrs) {
            this.write(` ${name}="`);
            this.writeValue(value);
            this.write('"');
        }
    }
    startElement(name, attrs = []) {
        this.putLevel();
        this.write('<' + name);
        this.writeAttributes(attrs);
        this.write('>\n');
        this.m_stack.push(name);
    }
    startElementRaw(name) {
        this.putLevel();
        this.write(`<${name}>\n`);
        this.m_stack.push(name.split(' ')[0]);
    }
    endElement() {
        this.putLevel();
        this.write(`</${this.m_stack.pop()}>\n`);
    }
    /** <element attr="value" /> */
    elementAttrs(name, attrs) {
        this.putLevel();
        this.write('<' + name);
        this.writeAttributes(attrs);
        this.write('/>\n');
    }
    /** <element>body</element> */
    element(name, body) {
        this.putLevel();
        this.write(`<${name}>`);
        this.writeValue(body);
        this.write(`</${name}>\n`);
    }
    elementAttrsBody(name, attrs, body) {
        this.putLevel();
        this.write('<' + name);
        this.writeAttributes(attrs);
        this.write('>');
        this.writeValue(body);
        this.write(`</${name}>\n`);
    }
    elementRaw(nameWithAttributes, body = undefined) {
        this.putLevel();
        if (body === undefined || body === null) {
            this.write(`<${nameWithAttributes}/>\n`);
        }
        else {
            const ename = nameWithAttributes.split(' ')[0];
            this.write(`<${nameWithAttributes}>`);
            this.writeValue(body);
            this.write(`</${ename}>\n`);
        }
    }
    elementStringRaw(nameWithAttributes, body) {
        this.putLevel();
        if (!body) {
            this.write(`<${nameWithAttributes}/>\n`);
        }
        else {
            const ename = nameWithAttributes.split(' ')[0];
            this.write(`<${nameWithAttributes}>${body}</${ename}>\n`);
        }
    }
    comment(text) {
        this.putLevel();
        this.write(`<!-- ${text} -->\n`);
    }
}

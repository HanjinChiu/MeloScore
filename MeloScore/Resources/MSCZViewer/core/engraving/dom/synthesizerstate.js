/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/synthesizerstate.h/.cpp
 */
export class SynthesizerGroup {
    m_name;
    values = [];
    constructor(m_name = '') {
        this.m_name = m_name;
    }
    name() { return this.m_name; }
    setName(n) { this.m_name = n; }
}
export class SynthesizerState {
    groups = [];
    m_isDefault = true;
    group(name) {
        for (const g of this.groups) {
            if (g.name() === name) {
                return g;
            }
        }
        return new SynthesizerGroup();
    }
    /** check if synthesizer state uses default synth and default font only */
    isDefaultSynthSoundfont() {
        const fluid = this.group('Fluid');
        if (fluid.values.length === 1) {
            if (fluid.values[0].data === 'MS Basic.sf3') {
                return true;
            }
        }
        return false;
    }
    ccToUse() {
        const g = this.group('master');
        let method = 1;
        let cc = -1;
        for (const idVal of g.values) {
            if (idVal.id === 4) {
                method = parseInt(idVal.data, 10) || 0;
            }
            else if (idVal.id === 5) {
                switch (parseInt(idVal.data, 10) || 0) {
                    case 0:
                        cc = 1;
                        break;
                    case 1:
                        cc = 2;
                        break;
                    case 2:
                        cc = 4;
                        break;
                    case 3:
                        cc = 11;
                        break;
                    default:
                        break;
                }
            }
        }
        if (method === 0) { // velocity only
            return -1;
        }
        return cc;
    }
    method() {
        const g = this.group('master');
        let method = -1;
        for (const idVal of g.values) {
            if (idVal.id === 4) {
                method = parseInt(idVal.data, 10) || 0;
                break;
            }
        }
        return method;
    }
    isDefault() { return this.m_isDefault; }
    setIsDefault(v) { this.m_isDefault = v; }
    write(xml, force = false) {
        if (this.isDefault() && !force) {
            return;
        }
        xml.startElement('Synthesizer');
        for (const g of this.groups) {
            if (g.name()) {
                xml.startElement(g.name());
                for (const v of g.values) {
                    xml.tag('val', [['id', v.id]], v.data);
                }
                xml.endElement();
            }
        }
        xml.endElement();
    }
    read(e) {
        const tempGroups = [];
        while (e.readNextStartElement()) {
            const group = new SynthesizerGroup(e.name());
            while (e.readNextStartElement()) {
                if (e.name() === 'val') {
                    const id = e.intAttribute('id', 0);
                    group.values.push({ id, data: e.readText() });
                }
                else {
                    e.unknown();
                }
            }
            tempGroups.push(group);
        }
        if (tempGroups.length) {
            // Replace any previously set state if we have read a new state
            this.groups = tempGroups;
            this.setIsDefault(false);
        }
    }
}

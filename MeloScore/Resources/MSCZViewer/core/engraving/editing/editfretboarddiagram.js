/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editfretboarddiagram.h/.cpp
 */
import { CommandType, UndoCommand } from './undo.js';
/** C++ FretUndoData: the old barres, markers, dots and properties, since predicting how adding dots, markers, barres
 * etc. will change things is too difficult */
export class FretUndoData {
    m_diagram = null;
    m_data = null;
    constructor(fd = null) {
        if (fd) {
            this.m_diagram = fd;
            this.m_data = fd.fretUndoData();
        }
    }
    updateDiagram() {
        if (!this.m_diagram || !this.m_data) {
            // C++ ASSERT_X("Tried to undo fret diagram change without ever setting diagram!")
            return;
        }
        // Reset every fret diagram property of the changed diagram
        this.m_diagram.restoreFretUndoData(this.m_data);
    }
}
export class FretDataChange extends UndoCommand {
    m_diagram;
    m_harmonyName;
    m_undoData = new FretUndoData();
    constructor(m_diagram, m_harmonyName) {
        super();
        this.m_diagram = m_diagram;
        this.m_harmonyName = m_harmonyName;
    }
    redo(_ed) {
        this.m_undoData = new FretUndoData(this.m_diagram);
        this.m_diagram.updateDiagram(this.m_harmonyName);
    }
    undo(_ed) {
        this.m_undoData.updateDiagram();
    }
    type() { return CommandType.FretDataChange; }
    name() { return 'FretDataChange'; }
    objectItems() { return [this.m_diagram]; }
}
export class FretDot extends UndoCommand {
    diagram;
    string;
    fret;
    add;
    dtype;
    undoData = new FretUndoData();
    constructor(diagram, string, fret, add = false, dtype = 0) {
        super();
        this.diagram = diagram;
        this.string = string;
        this.fret = fret;
        this.add = add;
        this.dtype = dtype;
    }
    redo(_ed) {
        this.undoData = new FretUndoData(this.diagram);
        this.diagram.setDot(this.string, this.fret, this.add, this.dtype);
        this.diagram.triggerLayout();
    }
    undo(_ed) {
        this.undoData.updateDiagram();
        this.diagram.triggerLayout();
    }
    type() { return CommandType.FretDot; }
    name() { return 'FretDot'; }
    objectItems() { return [this.diagram]; }
}
export class FretMarker extends UndoCommand {
    diagram;
    string;
    mtype;
    undoData = new FretUndoData();
    constructor(diagram, string, mtype) {
        super();
        this.diagram = diagram;
        this.string = string;
        this.mtype = mtype;
    }
    redo(_ed) {
        this.undoData = new FretUndoData(this.diagram);
        this.diagram.setMarker(this.string, this.mtype);
        this.diagram.triggerLayout();
    }
    undo(_ed) {
        this.undoData.updateDiagram();
        this.diagram.triggerLayout();
    }
    type() { return CommandType.FretMarker; }
    name() { return 'FretMarker'; }
    objectItems() { return [this.diagram]; }
}
export class FretBarre extends UndoCommand {
    diagram;
    string;
    fret;
    add;
    undoData = new FretUndoData();
    constructor(diagram, string, fret, add = false) {
        super();
        this.diagram = diagram;
        this.string = string;
        this.fret = fret;
        this.add = add;
    }
    redo(_ed) {
        this.undoData = new FretUndoData(this.diagram);
        this.diagram.setBarreForString(this.string, this.fret);
        this.diagram.triggerLayout();
    }
    undo(_ed) {
        this.undoData.updateDiagram();
        this.diagram.triggerLayout();
    }
    type() { return CommandType.FretBarre; }
    name() { return 'FretBarre'; }
    objectItems() { return [this.diagram]; }
}
export class FretClear extends UndoCommand {
    diagram;
    undoData = new FretUndoData();
    constructor(diagram) {
        super();
        this.diagram = diagram;
    }
    redo(_ed) {
        this.undoData = new FretUndoData(this.diagram);
        this.diagram.clear();
        this.diagram.triggerLayout();
    }
    undo(_ed) {
        this.undoData.updateDiagram();
        this.diagram.triggerLayout();
    }
    type() { return CommandType.FretClear; }
    name() { return 'FretClear'; }
    objectItems() { return [this.diagram]; }
}
export class AddFretDiagramToFretBox extends UndoCommand {
    m_fretDiagram;
    m_idx;
    constructor(m_fretDiagram, m_idx) {
        super();
        this.m_fretDiagram = m_fretDiagram;
        this.m_idx = m_idx;
    }
    redo(_ed) {
        const fbox = this.m_fretDiagram.parent();
        fbox.addAtIdx(this.m_fretDiagram, this.m_idx);
    }
    undo(_ed) {
        const fbox = this.m_fretDiagram.parent();
        fbox.remove(this.m_fretDiagram);
    }
    type() { return CommandType.AddFretDiagramToFretBox; }
    name() { return 'AddFretDiagramToFretBox'; }
    objectItems() { return [this.m_fretDiagram]; }
}
export class RemoveFretDiagramFromFretBox extends UndoCommand {
    m_fretDiagram;
    m_idx;
    constructor(m_fretDiagram) {
        super();
        this.m_fretDiagram = m_fretDiagram;
        const fbox = m_fretDiagram.parent();
        this.m_idx = fbox.el().indexOf(m_fretDiagram);
    }
    redo(_ed) {
        const fbox = this.m_fretDiagram.parent();
        fbox.remove(this.m_fretDiagram);
    }
    undo(_ed) {
        const fbox = this.m_fretDiagram.parent();
        fbox.addAtIdx(this.m_fretDiagram, this.m_idx);
    }
    type() { return CommandType.RemoveFretDiagramFromFretBox; }
    name() { return 'RemoveFretDiagramFromFretBox'; }
    objectItems() { return [this.m_fretDiagram]; }
}

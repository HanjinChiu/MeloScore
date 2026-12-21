/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of the parts of src/playback/iplaybackcontroller.h that the notation scene uses (play and seek elements while
 * editing). The implementation with the sound output is the application's (editor/playback): it is set with
 * setPlaybackController() (C++: dependency injection, modularity::ioc()).
 */
/** C++ mpe::INFINITE_DURATION: play the note on only (a duration of 0: the note off only) */
export const INFINITE_DURATION = Infinity;
/** C++ mpe::ControllerChangeEvent::Type */
export var ControllerChangeType;
(function (ControllerChangeType) {
    ControllerChangeType[ControllerChangeType["Modulation"] = 0] = "Modulation";
    ControllerChangeType[ControllerChangeType["SustainPedalOnOff"] = 1] = "SustainPedalOnOff";
    ControllerChangeType[ControllerChangeType["PitchBend"] = 2] = "PitchBend";
})(ControllerChangeType || (ControllerChangeType = {}));
let s_playbackController = null;
/** C++ inject<IPlaybackController>: null if the application has no sound output */
export function playbackController() {
    return s_playbackController;
}
export function setPlaybackController(controller) {
    s_playbackController = controller;
}

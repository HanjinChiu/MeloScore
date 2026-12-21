/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/engravingerrors.h: the error codes of reading files; errText is the text of make_ret (the
 * failed muse::Ret).
 */
import { mtrc } from '../framework/global/translation.js';
export var Err;
(function (Err) {
    Err[Err["Undefined"] = -1] = "Undefined";
    Err[Err["NoError"] = 0] = "NoError";
    Err[Err["UnknownError"] = 2000] = "UnknownError";
    // file
    Err[Err["FileUnknownError"] = 2001] = "FileUnknownError";
    Err[Err["FileNotFound"] = 2002] = "FileNotFound";
    Err[Err["FileOpenError"] = 2003] = "FileOpenError";
    Err[Err["FileBadFormat"] = 2004] = "FileBadFormat";
    Err[Err["FileUnknownType"] = 2005] = "FileUnknownType";
    Err[Err["FileTooOld"] = 2006] = "FileTooOld";
    Err[Err["FileTooNew"] = 2007] = "FileTooNew";
    Err[Err["FileOld300Format"] = 2008] = "FileOld300Format";
    Err[Err["FileCorrupted"] = 2009] = "FileCorrupted";
    Err[Err["FileCriticallyCorrupted"] = 2010] = "FileCriticallyCorrupted";
    Err[Err["UserAbort"] = 2011] = "UserAbort";
    Err[Err["IgnoreError"] = 2012] = "IgnoreError";
})(Err || (Err = {}));
/** the text of make_ret(err, filePath) */
export function errText(err, filePath = '') {
    switch (err) {
        case Err.NoError:
            return '';
        case Err.FileUnknownError:
            return mtrc('engraving', 'Unknown error');
        case Err.FileNotFound:
            return mtrc('engraving', 'File “%1” not found').replace('%1', filePath);
        case Err.FileOpenError:
            return mtrc('engraving', 'File open error');
        case Err.FileBadFormat:
            return mtrc('engraving', 'Bad format');
        case Err.FileUnknownType:
            return mtrc('engraving', 'Unknown filetype');
        case Err.FileTooOld:
            return mtrc('engraving', 'This file was last saved in a version older than 2.0.0. '
                + 'You can convert this score by opening and then '
                + 'saving in MuseScore version 2.x. '
                + 'Visit the <a href="%1">MuseScore download page</a> to obtain such a 2.x version.')
                .replace('%1', 'https://musescore.org/download#older-versions');
        case Err.FileTooNew:
            return mtrc('engraving', 'This file was saved using a newer version of MuseScore Studio. '
                + 'Please visit <a href="%1">MuseScore.org</a> to obtain the latest version.')
                .replace('%1', 'https://musescore.org');
        case Err.FileOld300Format:
            return mtrc('engraving', 'This file was last saved in a development version of 3.0.');
        case Err.FileCorrupted:
            return mtrc('engraving', 'File “%1” is corrupted.').replace('%1', filePath);
        case Err.FileCriticallyCorrupted:
            return mtrc('engraving', 'File “%1” is critically corrupted and cannot be processed.').replace('%1', filePath);
        default:
            return '';
    }
}

/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/guitarproconfiguration.h/.cpp (IGuitarProConfiguration) with
 * MuseScore's defaults; guitarProConfiguration() is the module's instance (C++ the injected configuration).
 */
import { EngravingConfiguration } from '../../../engraving/internal/engravingconfiguration.js';
export class GuitarProConfiguration {
    m_linkedTabStaffCreated = null;
    m_experimental = null;
    linkedTabStaffCreated() {
        return this.m_linkedTabStaffCreated ?? false;
    }
    setLinkedTabStaffCreated(created) {
        this.m_linkedTabStaffCreated = created;
    }
    experimental() {
        return this.m_experimental ?? false;
    }
    setExperimental(experimental) {
        this.m_experimental = experimental;
        // C++ EngravingConfiguration::guitarProImportExperimental() asks this configuration
        EngravingConfiguration.setGuitarProImportExperimental(this.experimental());
    }
}
const s_configuration = new GuitarProConfiguration();
export function guitarProConfiguration() {
    return s_configuration;
}

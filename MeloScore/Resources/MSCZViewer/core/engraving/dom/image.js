/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/image.h/.cpp
 *
 * The image data comes from the ImageStore (images of the .mscz Pictures/ folder, or added with loadFromData()).
 * Raster images are kept encoded (Pixmap) and decoded by the paint provider; SVG images are drawn as images too
 * (svgrenderer.ts). loadFromFile() is not available (no file system; C++ only reads files outside of the .mscz if
 * allowReadingImagesFromOutsideMscz(), which is false).
 */
import { PointF, SizeF } from '../../framework/draw/types/geometry.js';
import { ImageProvider } from '../../framework/draw/internal/imageprovider.js';
import { SvgRenderer } from '../../framework/draw/svgrenderer.js';
import { DPMM, ElementType } from '../types/types.js';
import { Grip } from '../editing/editdata.js';
import { BSymbol } from './bsymbol.js';
import { ElementFlag } from './engravingitem.js';
import { imageStore } from './imagestore.js';
import { Pid } from './property.js';
export var ImageType;
(function (ImageType) {
    ImageType[ImageType["NONE"] = 0] = "NONE";
    ImageType[ImageType["RASTER"] = 1] = "RASTER";
    ImageType[ImageType["SVG"] = 2] = "SVG";
})(ImageType || (ImageType = {}));
const defaultAutoScale = false;
const defaultLockAspectRatio = true;
const defaultSizeIsSpatium = true;
function suffix(path) {
    const name = path.substring(path.lastIndexOf('/') + 1);
    const i = name.lastIndexOf('.');
    return i >= 0 ? name.substring(i + 1) : '';
}
export class Image extends BSymbol {
    m_storeItem = null;
    m_storePath = ''; // the path of the img in the ImageStore
    m_size = new SizeF(0.0, 0.0); // in mm or spatium units
    m_lockAspectRatio = defaultLockAspectRatio;
    m_autoScale = defaultAutoScale; // fill parent frame
    m_sizeIsSpatium = defaultSizeIsSpatium;
    m_dirty = false;
    m_rasterDoc = null;
    m_svgDoc = null;
    m_imageType = ImageType.NONE;
    constructor(parent) {
        super(ElementType.IMAGE, parent, ElementFlag.MOVABLE);
    }
    /** C++ copy constructor */
    onCloned(original) {
        super.onCloned(original);
        this.m_size = original.m_size.clone();
        if (this.m_storeItem) {
            this.m_storeItem.reference(this);
        }
        if (this.m_imageType === ImageType.SVG) {
            this.m_svgDoc = original.m_svgDoc ? new SvgRenderer(this.m_storeItem.buffer(), this.m_storeItem.hashName()) : null;
        }
        this.setZ(original.z());
    }
    setImageType(t) {
        this.m_imageType = t;
        if (this.m_imageType === ImageType.SVG) {
            this.m_svgDoc = null;
        }
        else if (this.m_imageType === ImageType.RASTER) {
            this.m_rasterDoc = null;
        }
        // else C++ LOGD("illegal image type")
    }
    imageType() { return this.m_imageType; }
    isValid() { return !!this.m_rasterDoc || !!this.m_svgDoc; }
    svgRenderer() { return this.m_svgDoc; }
    rasterImage() { return this.m_rasterDoc; }
    imageSize() {
        if (!this.isValid()) {
            return new SizeF();
        }
        if (this.m_imageType === ImageType.RASTER) {
            return new SizeF(this.m_rasterDoc.width(), this.m_rasterDoc.height());
        }
        return this.m_svgDoc.defaultSize();
    }
    isImageFramed() {
        const p = this.explicitParent();
        if (!p) {
            return false;
        }
        return p.isBox();
    }
    imageAspectRatio() {
        return this.m_size.width() / this.m_size.height();
    }
    setSize(s) { this.m_size = s.clone(); }
    size() { return this.m_size; }
    updateImageHeight(height) {
        const aspectRatio = this.imageAspectRatio();
        this.m_size.setHeight(height);
        if (this.m_lockAspectRatio) {
            this.m_size.setWidth(height * aspectRatio);
        }
    }
    updateImageWidth(width) {
        const aspectRatio = this.imageAspectRatio();
        this.m_size.setWidth(width);
        if (this.m_lockAspectRatio) {
            this.m_size.setHeight(width / aspectRatio);
        }
    }
    imageHeight() { return this.m_size.height(); }
    imageWidth() { return this.m_size.width(); }
    lockAspectRatio() { return this.m_lockAspectRatio; }
    setLockAspectRatio(v) { this.m_lockAspectRatio = v; }
    autoScale() { return this.m_autoScale; }
    setAutoScale(v) { this.m_autoScale = v; }
    storeItem() { return this.m_storeItem; }
    sizeIsSpatium() { return this.m_sizeIsSpatium; }
    setSizeIsSpatium(val) { this.m_sizeIsSpatium = val; }
    storePath() { return this.m_storePath; }
    setStorePath(p) { this.m_storePath = p; }
    dirty() { return this.m_dirty; }
    setDirty(val) { this.m_dirty = val; }
    loadFromStore(storePath) {
        this.m_storePath = storePath;
        if (!storePath) {
            return false;
        }
        this.m_storeItem = imageStore.getImage(storePath);
        if (!this.m_storeItem) {
            return false;
        }
        this.m_storeItem.reference(this);
        const sfx = suffix(storePath);
        if (sfx === 'svg' || sfx === 'svgz') {
            this.setImageType(ImageType.SVG);
        }
        else {
            this.setImageType(ImageType.RASTER);
        }
        return true;
    }
    /** load image from data and put into ImageStore; return true on success */
    loadFromData(name, ba) {
        this.m_storeItem = imageStore.add(name, ba);
        this.m_storeItem.reference(this);
        if (name.endsWith('svg') || name.endsWith('svgz')) {
            this.setImageType(ImageType.SVG);
        }
        else {
            this.setImageType(ImageType.RASTER);
        }
        return true;
    }
    /** C++ loadFromFile(path): reading files is not possible here */
    loadFromFile(_path) {
        // TODO(port): no file system access (C++ only used if allowReadingImagesFromOutsideMscz())
        return false;
    }
    needStartEditingAfterSelecting() { return true; }
    gripsCount() { return 2; }
    initialEditModeGrip() { return Grip.END; }
    defaultGrip() { return Grip.END; }
    gripsPositions(_ed) {
        const r = this.pageBoundingRect();
        return [
            new PointF(r.x() + r.width(), r.y() + r.height() * 0.5),
            new PointF(r.x() + r.width() * 0.5, r.y() + r.height()),
        ];
    }
    isEditable() { return true; }
    startDragGrip(data) {
        super.startDragGrip(data);
        const eed = data.getData(this);
        eed.pushProperty(Pid.SIZE);
    }
    dragGrip(ed) {
        if (ed.curGrip === Grip.MIDDLE) {
            this.setOffset(this.offset().plus(ed.evtDelta));
            this.setOffsetChanged(true);
            this.triggerLayout();
            return;
        }
        const ratio = this.m_size.width() / this.m_size.height();
        let dx = ed.delta.x();
        let dy = ed.delta.y();
        if (this.m_sizeIsSpatium) {
            const _spatium = this.spatium();
            dx /= _spatium;
            dy /= _spatium;
        }
        else {
            dx /= DPMM;
            dy /= DPMM;
        }
        if (ed.curGrip === Grip.START) {
            this.m_size.setWidth(this.m_size.width() + dx);
            if (this.m_lockAspectRatio) {
                this.m_size.setHeight(this.m_size.width() / ratio);
            }
        }
        else if (ed.curGrip === Grip.END) {
            this.m_size.setHeight(this.m_size.height() + dy);
            if (this.m_lockAspectRatio) {
                this.m_size.setWidth(this.m_size.height() * ratio);
            }
        }
        this.triggerLayout();
    }
    gripAnchorLines(_grip) { return []; }
    pixel2size(s) {
        const f = this.m_sizeIsSpatium ? this.spatium() : DPMM;
        return new SizeF(s.width() / f, s.height() / f);
    }
    size2pixel(s) {
        const f = this.m_sizeIsSpatium ? this.spatium() : DPMM;
        return new SizeF(s.width() * f, s.height() * f);
    }
    init() {
        if (this.m_imageType === ImageType.SVG && !this.m_svgDoc) {
            if (this.m_storeItem) {
                this.m_svgDoc = new SvgRenderer(this.m_storeItem.buffer(), this.m_storeItem.hashName());
            }
        }
        else if (this.m_imageType === ImageType.RASTER && !this.m_rasterDoc) {
            if (this.m_storeItem) {
                this.m_rasterDoc = ImageProvider.createPixmap(this.m_storeItem.buffer(), this.m_storeItem.hashName());
                if (!this.m_rasterDoc.isNull()) {
                    this.m_dirty = true;
                }
            }
        }
        if (this.m_size.isNull()) {
            this.m_size = this.pixel2size(this.imageSize());
        }
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.AUTOSCALE:
                return this.autoScale();
            case Pid.SIZE:
                return this.size().clone();
            case Pid.IMAGE_HEIGHT:
                return this.imageHeight();
            case Pid.IMAGE_WIDTH:
                return this.imageWidth();
            case Pid.IMAGE_FRAMED:
                return this.isImageFramed();
            case Pid.LOCK_ASPECT_RATIO:
                return this.lockAspectRatio();
            case Pid.SIZE_IS_SPATIUM:
                return this.sizeIsSpatium();
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        let rv = true;
        switch (propertyId) {
            case Pid.AUTOSCALE:
                this.setAutoScale(v);
                break;
            case Pid.SIZE:
                this.setSize(v);
                break;
            case Pid.IMAGE_HEIGHT:
                this.updateImageHeight(v);
                break;
            case Pid.IMAGE_WIDTH:
                this.updateImageWidth(v);
                break;
            case Pid.IMAGE_FRAMED:
                break;
            case Pid.LOCK_ASPECT_RATIO:
                this.setLockAspectRatio(v);
                break;
            case Pid.SIZE_IS_SPATIUM: {
                const s = this.size2pixel(this.m_size);
                this.setSizeIsSpatium(v);
                this.m_size = this.pixel2size(s);
                break;
            }
            default:
                rv = super.setProperty(propertyId, v);
                break;
        }
        this.setGenerated(false);
        this.m_dirty = true;
        this.triggerLayout();
        return rv;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.AUTOSCALE:
                return defaultAutoScale;
            case Pid.SIZE:
                return this.pixel2size(this.imageSize());
            case Pid.IMAGE_HEIGHT:
                return this.pixel2size(this.imageSize()).height();
            case Pid.IMAGE_WIDTH:
                return this.pixel2size(this.imageSize()).width();
            case Pid.IMAGE_FRAMED:
                return this.isImageFramed();
            case Pid.LOCK_ASPECT_RATIO:
                return defaultLockAspectRatio;
            case Pid.SIZE_IS_SPATIUM:
                return defaultSizeIsSpatium;
            default:
                return super.propertyDefault(id);
        }
    }
}

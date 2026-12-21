(function (wp) {
    if (!wp || !wp.blocks || !wp.element || !wp.blockEditor || !wp.components) return;

    const el = wp.element.createElement;
    const Fragment = wp.element.Fragment;
    const registerBlockType = wp.blocks.registerBlockType;
    const InspectorControls = wp.blockEditor.InspectorControls;
    const MediaUpload = wp.blockEditor.MediaUpload;
    const MediaUploadCheck = wp.blockEditor.MediaUploadCheck;
    const useBlockProps = wp.blockEditor.useBlockProps;
    const Button = wp.components.Button;
    const PanelBody = wp.components.PanelBody;
    const RangeControl = wp.components.RangeControl;
    const Placeholder = wp.components.Placeholder;
    const Notice = wp.components.Notice;

    function filenameFromMedia(media) {
        if (media && media.filename) return String(media.filename);
        const url = media && (media.url || media.source_url || media.link);
        if (!url) {
            const title = media && media.title && (media.title.raw || media.title.rendered || media.title);
            if (title && /\.mscz$/i.test(String(title))) return String(title);
            return '';
        }
        try {
            return decodeURIComponent(new URL(url, window.location.href).pathname.split('/').pop() || '');
        } catch (error) {
            return String(url).split('/').pop().split('?')[0];
        }
    }

    function MSCZViewerEdit(props) {
        const attributes = props.attributes;
        const setAttributes = props.setAttributes;
        const [error, setError] = wp.element.useState('');
        const currentAttachmentId = attributes.scoreMedia && attributes.scoreMedia.id
            ? Number(attributes.scoreMedia.id)
            : Number(attributes.attachmentId || 0);
        const selected = Boolean(currentAttachmentId && (attributes.scoreMedia ? attributes.scoreMedia.url : attributes.scoreUrl));
        const volume = typeof attributes.volume === 'number' ? attributes.volume : -4;
        const blockProps = useBlockProps({ className: 'mscz-viewer-block-editor' });

        function selectScore(media) {
            setError('');
            const filename = filenameFromMedia(media);
            if (!/\.mscz$/i.test(filename)) {
                setError('請選擇 MuseScore 壓縮樂譜檔案（.mscz）。');
                return;
            }
            if (!media || !media.id || !(media.url || media.source_url)) {
                setError('無法讀取檔案資料，請重新上載或選取檔案。');
                return;
            }
            const selectedUrl = media.url || media.source_url;
            setAttributes({
                attachmentId: Number(media.id),
                scoreUrl: selectedUrl,
                scoreMedia: { id: Number(media.id), url: selectedUrl },
                fileName: filename,
            });
        }

        function removeScore() {
            setAttributes({ attachmentId: undefined, scoreUrl: '', scoreMedia: undefined, fileName: '' });
            setError('');
        }

        function uploadControl(label, variant) {
            return el(MediaUploadCheck, { fallback: el(Notice, { status: 'warning', isDismissible: false }, '目前帳戶沒有管理媒體檔案的權限。') },
                el(MediaUpload, {
                    value: currentAttachmentId || undefined,
                    // Do not filter by application/zip here: older MSCZ uploads may
                    // be indexed as application/octet-stream or another ZIP MIME.
                    // Show the media library broadly and enforce .mscz in selectScore().
                    multiple: false,
                    onSelect: selectScore,
                    render: function (mediaUpload) {
                        return el(Button, {
                            variant: variant || 'primary',
                            onClick: function () {
                                mediaUpload.open();
                            }
                        }, label);
                    }
                })
            );
        }

        return el(Fragment, null,
            el(InspectorControls, null,
                el(PanelBody, { title: 'MSCZ Viewer 設定', initialOpen: true },
                    el('p', null, selected ? '目前使用：' + (attributes.fileName || 'MuseScore 樂譜') : '請先選擇一份 MuseScore .mscz 樂譜。'),
                    uploadControl(selected ? '更換樂譜' : '上載 MuseScore 樂譜', 'secondary'),
                    selected ? el(Button, { variant: 'tertiary', isDestructive: true, onClick: removeScore, style: { marginLeft: '8px' } }, '移除樂譜') : null,
                    el('hr'),
                    el(RangeControl, {
                        label: '播放音量',
                        help: '預設為 -4 dB；可按網站環境調整。',
                        value: volume,
                        onChange: function (value) { setAttributes({ volume: Number(value) }); },
                        min: -24,
                        max: 3,
                        step: 1
                    })
                )
            ),
            el('div', blockProps,
                selected
                    ? el('div', { className: 'mscz-viewer-block-selected-wrap' },
                        error ? el(Notice, { status: 'error', isDismissible: true, onRemove: function () { setError(''); } }, error) : null,
                        el('div', { className: 'mscz-viewer-block-selected' },
                        el('div', { className: 'mscz-viewer-block-file-icon', 'aria-hidden': 'true' }, '♫'),
                        el('div', { className: 'mscz-viewer-block-file-details' },
                            el('strong', null, attributes.fileName || 'MuseScore 樂譜'),
                            el('span', null, 'MSCZ Viewer · ' + volume + ' dB')
                        ),
                        uploadControl('更換檔案', 'secondary'),
                        el(Button, { variant: 'tertiary', isDestructive: true, onClick: removeScore }, '移除')
                    ))
                    : el(Placeholder, {
                        icon: 'format-audio',
                        label: 'MSCZ Viewer',
                        instructions: '上載一份 MuseScore .mscz 檔案，發佈後即可在網站顯示及播放。'
                    },
                        error ? el(Notice, { status: 'error', isDismissible: true, onRemove: function () { setError(''); } }, error) : null,
                        uploadControl('上載 MuseScore 樂譜 (.mscz)', 'primary')
                    )
            )
        );
    }

    registerBlockType('mscz-viewer/player', {
        title: 'MSCZ Viewer',
        description: '上載一份 MuseScore .mscz 樂譜，並在頁面顯示及播放。',
        icon: 'format-audio',
        category: 'media',
        keywords: ['樂譜', 'MuseScore', 'MSCZ', '音樂'],
        attributes: {
            attachmentId: { type: 'number' },
            scoreUrl: { type: 'string' },
            scoreMedia: { type: 'object' },
            fileName: { type: 'string' },
            volume: { type: 'number', default: -4 }
        },
        supports: { html: false, align: ['wide', 'full'] },
        edit: MSCZViewerEdit,
        save: function () { return null; }
    });
})(window.wp);

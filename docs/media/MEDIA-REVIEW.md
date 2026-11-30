# Original media review - November 13, 2026

Integrated five supplied photos and both supplied videos into the local homepage. The original files in Downloads were read only and remain unchanged. No generated replacement photography was used.

## Photo selections

| Source | Placement and treatment |
| --- | --- |
| IMG_0368.JPEG | Replaces the template hero; square crop keeps the macaroni and cheese, wraps, chicken, and lamb visible. Responsive widths: 640, 768, 960, 1440. |
| IMG_3820.JPEG | Menu introduction; cropped toward the food to reduce the stove background. Responsive widths: 480, 640, 960. |
| IMG_6934.jpeg | Seafood gallery image; removes excess empty counter. Responsive widths: 480, 960. |
| IMG_3819.JPEG | Prepared-meals gallery image; removes excess empty counter. Responsive widths: 480, 960. |
| image002.jpg | Event-service gallery image; includes the team and buffet. Responsive widths: 480, 960. |
| image001.jpg | Reviewed and prepared as an alternative, but held off the homepage because of the strong camera tilt. |

WebP exports use reserved dimensions and responsive source sets. All gallery images and video posters load lazily. Only the hero is prioritized. Resizing/encoding removes photo EXIF metadata. The mobile Lighthouse run selected the 768px hero, 69.3 KB, instead of the 3.84 MB original.

## Video selections

| Source | Web version | Original | Export |
| --- | --- | ---: | ---: |
| 2e4d3a7223594ceb9669d15763658975.MOV | brunch-buffet.mp4 | 24.16 MB | 1.69 MB |
| IMG_0162.MOV | celebration-buffet.mp4 | 19.71 MB | 1.65 MB |

Combined video reduction: 92.4%. The 16-second brunch clip and 10-second celebration clip retain their full visual duration and orientation. Exports are 540x960 H.264 MP4, 24 fps, silent, with faststart for streaming. Original audio and phone metadata are omitted from these explicitly labeled visual previews. Both original MOV files remain available in Downloads.

The video element has preload="none" and no src until a visitor selects a clip. Opening a clip shows a native modal with controls, a close button, scene description, and direct-link fallback. Closing or pressing Escape pauses playback, releases the source, and restores focus. Both clips are smaller than 2 MB.

## Verification

- mobile: performance 100, accessibility 100, best practices 100, SEO 100. Baseline was 100 in all four categories. LCP 1.2 s; layout shift 0.
- desktop: performance 100, accessibility 100, best practices 100, SEO 100. Baseline was 100 in all four categories. LCP 0.5 s; layout shift 0.
- Browser checks cover seven viewport widths, gallery and section navigation, mobile navigation, the inquiry flow, real video decoding, focus return, and Escape dismissal. Network tracking confirmed zero MP4 requests before explicit playback, including after scrolling through the page.
- MP4 atom inspection confirmed moov precedes mdat; encoding inspection confirmed H.264, 540x960 portrait, 24 fps, and no audio stream.
- Desktop and mobile screenshots were visually reviewed. Originals, exports, crop coordinates, and byte sizes are recorded in evidence/sources.json and evidence/exports.json.

Remaining Lighthouse diagnostics concern the small stylesheet request chain and additional possible desktop image compression (about 34 KiB); they did not reduce the final scores. Scores vary with hardware, network, and hosting. These are local frontend measurements; live hosting and PHP email delivery remain outside this media check.

## Review files

- [Desktop gallery](../redesign/evidence/gallery-desktop.png)
- [Mobile gallery](../redesign/evidence/gallery-mobile.png)
- [Mobile video viewer](../redesign/evidence/video-mobile.png)
- [Mobile Lighthouse report](../redesign/evidence/lighthouse/after/mobile.html)
- [Desktop Lighthouse report](../redesign/evidence/lighthouse/after/desktop.html)

Upload the updated index.html, CSS/JS, .htaccess, and assets/media/ alongside the existing site assets. Development files under docs/ are not needed on the public host. CSS/JS URL versions are now 20261113-1.

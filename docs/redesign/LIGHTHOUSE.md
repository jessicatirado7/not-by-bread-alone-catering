# Lighthouse audit - November 13, 2026

Lighthouse 13.6.0, local Chrome, mobile and desktop profiles. Updated after integrating original event photography and optional video previews.

| Device | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| mobile | 100 | 100 | 100 | 100 |
| desktop | 100 | 100 | 100 | 100 |

The current pre-media baseline was 100 in every category on both devices. Final reports measured zero layout shift and zero total blocking time. See [the media review](../media/MEDIA-REVIEW.md) for selection notes, size reductions, detailed checks, and limits.

Remaining diagnostics: the local stylesheet request chain and approximately 34 KiB of potential additional desktop image compression. The local audit mirrors Apache compression and cache headers; deployed server performance, HTTPS, and PHP mail still need verification on the host. Lighthouse scores do not establish complete accessibility compliance.

Reports: [mobile](evidence/lighthouse/after/mobile.html), [desktop](evidence/lighthouse/after/desktop.html).

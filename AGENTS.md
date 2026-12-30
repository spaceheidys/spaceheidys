# Project rules

- Keep the site map as an inset body-portal overlay outside route scenes and keep it mounted during travel; use shared map events for navigation so manual closing never remounts scenes or resets audio, wallpapers, cube or cards, and preserve TARO's completed-spread gate.
- Keep map room descriptions separate from navigation; session-local discoveries come from visible scenes and public overlays. Internal room information and fast travel require a recorded visit and the existing entry gate; unvisited room hover/click shows a denial reaction without recording a visit, while external-link information remains independent; keep that denial glitch at about 0.2 seconds.
- Record WALLPAPERS discovery from the loaded, visible MAIN screen in Index, not map clicks or route entry, so its existing information and travel gate can unlock without exposing other rooms.
- MAP email composition uses the existing contact address and a validated mailto link inside the room information dialog; keep sending in the visitor's mail app rather than implying server-side delivery.
- Keep map controls inside the map overlay header, with the M button beside CLOSE; do not mount a persistent map shortcut on public screens.
- Track denied clicks per exact MAP button within its mounted overlay: the third consecutive click adds map-only interference, and the fourth closes after a short glitch; never record a visit or alter the underlying scene, and respect reduced motion.
- Observe the bottom copyright text to record session-local MAP-button discovery and filter both public menus through the same visibility resolver; discovery never overrides CMS visibility.
- Store MAIN navigation typography in section content as separate name and Japanese name sizes and share their bounded resolvers between the Buttons editor, desktop and mobile navigation so existing labels and ordering remain unchanged.

- Section content saves use one checked upsert and hydrate local state from its returned row; Site Music calls that save once so first-time keys cannot trigger duplicate inserts or reset the library.

- Active background XHR uploads must call the shared image optimization chooser before starting the upload; the storage upload interceptor does not cover XHR.
- Optimize GIF uploads losslessly in an isolated, short-lived browser worker; load gifsicle WASM by URL from public/wasm, never a source import, to keep the binary out of server bundles. Share the chooser across storage and XHR uploads and retain GIF content type so animation is never flattened by canvas or mislabeled as WebP.
- Existing-background optimization scans original JPEG/PNG bytes largest-first, skips converted/animated media, and writes a new asset before conditionally replacing only its row URL; retain source assets and use Blob uploads to avoid duplicate prompts.
- AdminTopNav exposes ExistingImageOptimizer for every image-bearing admin page via adminImageInventory, keeping private secret-door assets in their private bucket and dispatching admin-images-updated on save.

- Mount portfolio lightboxes in a body portal and bound project views to the viewport; scroll only metadata so long content cannot move the preview or its actions off screen.

- Password recovery uses Cloud Auth email links and a public reset page; password updates require a recovery session and never bypass admin role checks.

- Admin Secret Door entry reuses the authenticated `getUser` and `has_role` checks before navigating to the existing secret screen; keep password verification and private asset access unchanged so the admin shortcut does not weaken visitor security.
- Only the secret-door-content function decides Secret Door access (entry toggle on, code pass, or admin) and signs downloads, so browser and database never expose them directly.
- Store the ABOUT mask toggle in section content settings and replace the shared ABOUT body in normal and expanded views; this is presentation-only, not encryption or private-data authorization.
- Keep portfolio dealing in PortfolioCardSpread with pure cardSpread transitions; capture actual visible images so pinned cards do not change when the deck advances, and reset the spread on section exit.
- Store the card-spread presentation toggle in existing section content settings; off renders the original PortfolioCard and its original sizing without drag targets.
- Store the categorized audio library in section content, retaining existing audio keys for playback assignments; organizing tracks must not change the site's active sounds.- TARO screen reuses the LVLUP BgSection/ScreenAudio with section_content keys prefixed taro_bg; it opens only from a full card spread.

- TARO uses one viewport-bounded grid geometry for visible slots and hidden-screen landing columns; pointer-based stationary touch holds mirror mouse idle, and overlays cancel slot timers to avoid unintended navigation.

- Preserve per-image rotation flags when grouping portfolio entries; share RotatableIllustration for inline rotation controls so enabled images remain independently rotatable on both gallery views.

- Keep achievement sector descriptors and CMS keys in the shared achievements registry, with legacy LVLUP keys preserved; this keeps admin settings aligned with entry banners without changing existing content.
- Record achievement discoveries from active, enabled sector banners after content loads, persist them locally, and share update events with the MAP tab; tab switches must not navigate or expose undiscovered titles/images.
- PROJECTS V2 items are single self-contained HTML files in the private project-files bucket (admin-only storage; visitors use project-file links for visible items), packed by projectBundle and run through ProjectFrame without same-origin access; never put project code in the repo or main page, so a broken project cannot affect the site.
- Achievement tree placement (sector, parent) lives in the shared achievements registry and is resolved by achievementTree over enabled zones, so the ACHIEVEMENTS tab never hardcodes layout or reveals locked titles/images.

- Hidden content is withheld by database read rules that follow the item, section, ABOUT and shop switches (not by page filters), so a missing section row means hidden; any new visitor-readable content needs the same rule.
- Images of hidden portfolio works live in the private portfolio-hidden bucket; every admin change to a work's or section's visibility, image or section calls sync-hidden-images and admin previews use AdminImage, because public links bypass database rules.

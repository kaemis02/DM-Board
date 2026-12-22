# ADR-003: Finite board rendering

Status: accepted for the first board implementation, 2026-11-17.

Use a transformed DOM layer for the finite board, with HTML elements for tiles and Pointer Events for pan, drag and resize. The existing application already renders rich Markdown, images and interactive controls in Vue; retaining native DOM elements preserves keyboard focus, semantics and assistive technology support without a canvas accessibility mirror. CSS transforms provide viewport pan and zoom without introducing another rendering library or increasing the bundle for the initial workload.

The initial board is 1920 × 1080 logical pixels, matching the existing database defaults. Additional explicit presets are 2880 × 1620 and 3840 × 2160. A 20-pixel grid is visible and snapping is enabled by default; position and size remain bounded by the selected board dimensions. Viewport state is separate from tile coordinates. Pointer capture and cancellation must be handled, including touch panning; interactive tile controls must retain normal keyboard behavior.

This choice should be revisited if profiling with representative populated boards shows unacceptable interaction latency. Large image rendering should use existing asset thumbnails where appropriate. The decision does not authorize changing the database schema or portable package independently of migration and compatibility tests.

# Build 33 — Handwriting workflow and interactive page swipe

- MSCZ score pages now follow a horizontal finger drag continuously. A quick flick completes the page turn; a short/slow drag returns to the current page.
- Removed the manual Save Handwriting toolbar item. Collapsing the handwriting tools now saves the current page automatically.
- Successful saves show a small “Handwriting Saved” bubble beside the handwriting toggle, fading away automatically. Save failures still show an error alert.
- PDF annotation reveal is faster after PDFKit's page motion and page index settle, while retaining motion checks to avoid showing the previous page's ink during a turn.
- Marketing version remains 1.2.1; build number is 33.

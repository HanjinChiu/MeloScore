# Build 63 — Setlist transition direction fix

- Fixed the first setlist track transition after changing swipe direction. Previously, SwiftUI could apply the previous direction to the outgoing score because the direction and selected track were changed in the same animation transaction.
- Update the transition direction first, render that state while the current score remains mounted, and then animate the track replacement. Both outgoing and incoming score views now use the requested direction.
- Preserved the existing navigation behavior: swiping left advances to the next score; swiping right returns to the previous score. Previous/last-page resume behavior is unchanged.

Version: 1.4.0 (63)

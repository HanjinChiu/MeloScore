# Build 50

## Fixes
- Dismiss the top Trash drop area immediately whenever a drag is released over the browser, whether the drop is accepted, rejected, or routed to a nested folder destination.
- Always clear both the drag presentation state and the root drop-target state during drop completion.
- Keep the existing drag-exit state observer as a fallback when a drag leaves the browser without dropping.

## ADDED Requirements

### Requirement: Contract-driven Writing/Editor workspace [WE-7]
Writing/Editor SHALL use the Editorial Layout Contract v1 responsive width
limits for its article canvas and SHALL NOT simulate an A4 paper sheet with a
page-sized shadow, fixed paper width, rounded sheet edge or page min-height.
The workspace SHALL provide Reading Width, Wide Width, Full Width, Desktop
Preview, Tablet Preview, Mobile Preview, Actual Size, Fit Width, Focus Mode and
a collapsible side panel.

#### Scenario: Switch width or preview mode
- **WHEN** the author switches Reading/Wide/Full width, Desktop/Tablet/Mobile
  preview, Actual Size, Fit Width, Focus Mode or panel visibility
- **THEN** only workspace presentation attributes/styles change; article
  content, saved layout, selection/caret and undo/redo history are preserved

#### Scenario: No A4 sheet
- **WHEN** the editor renders its article canvas at desktop, tablet or mobile
- **THEN** the article surface has no paper shadow/rounded sheet/min-height,
  its width follows the active responsive contract limit capped by available
  canvas width, and the page has no unintended horizontal overflow

#### Scenario: Focus Mode exit
- **WHEN** Focus Mode is active
- **THEN** ribbon, title bar, status bar and side panel are hidden, a visible
  Exit focus mode control is reachable, and Escape restores the workspace

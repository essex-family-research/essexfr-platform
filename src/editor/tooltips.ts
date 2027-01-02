/**
 * Hover tooltips for every editor control (owner request 2027-01-01).
 *
 * Every button, link and select in the editor renders a native `title`
 * attribute explaining what it does, so hovering any control tells the user
 * its function. The map is keyed by `data-act`; `editorTooltip(act, fallback)`
 * returns the dedicated sentence for known actions and the control's visible
 * label or accessible name otherwise (never an empty tooltip).
 *
 * EDITOR_SCRIPT receives the same map as `EDITOR_TOOLTIPS` so buttons created
 * dynamically after load (lists, comment rows, context toolbars) get the same
 * tooltip through `decorateTooltips()`.
 */
export const EDITOR_TOOLTIPS: Record<string, string> = {
  /* Title bar + quick actions */
  undo: "Undo the last change",
  redo: "Redo the last undone change",
  versions: "Open version history",
  export: "Export the article",
  share: "Share the article with readers",
  publish: "Publish the article",
  overflow: "More actions",
  "back-to-research": "Go back to My research",

  /* File */
  "save-now": "Save the article now (Ctrl/Cmd+S)",

  /* Home — clipboard */
  paste: "Paste from the clipboard",
  cut: "Cut the selected text",
  copy: "Copy the selected text",

  /* Home — font */
  "font-family": "Choose the font family",
  "font-size": "Choose the font size",
  bold: "Make the selected text bold",
  italic: "Italicise the selected text",
  underline: "Underline the selected text",
  strike: "Strike through the selected text",
  subscript: "Format the selected text as subscript",
  superscript: "Format the selected text as superscript",
  "font-color": "Open the text colour palette",
  highlight: "Open the highlight palette",

  /* Home — paragraph */
  "align-left": "Align the paragraph to the left",
  "align-center": "Centre the paragraph",
  "align-right": "Align the paragraph to the right",
  "align-justify": "Justify the paragraph",
  "list-bullet": "Turn the selection into a bulleted list",
  "list-number": "Turn the selection into a numbered list",
  outdent: "Decrease the paragraph indent",
  indent: "Increase the paragraph indent",
  "line-spacing": "Choose the line spacing",
  "block-quote": "Format the paragraph as a quote",

  /* Home — styles + editing */
  "block-normal": "Normal paragraph style — body text",
  "block-h1": "Heading 1 — section heading",
  "block-h2": "Heading 2 — subsection heading",
  find: "Find and replace text in the article",
  check: "Open the publish checklist",

  /* Insert */
  pictures: "Insert a picture",
  documents: "Open the Collections Wills documents viewer in a new tab",
  map: "Open the Collections Maps app in a new tab",
  "family-tree": "Insert a family tree block",
  timeline: "Insert a timeline block",
  place: "Insert a place block",
  table: "Insert a table",
  "insert-quote": "Insert a quote block",
  "insert-link": "Insert a link",
  footnote: "Insert a footnote",

  /* Design */
  "theme-editorial": "Apply the Editorial theme — serif with burgundy",
  "theme-modern": "Apply the Modern theme — sans-serif with black",
  "theme-archive": "Apply the Archive theme — classic record",
  "cover-image": "Set the article cover image",
  "card-preview": "Preview the Discover card",
  "colour-burgundy": "Use burgundy as the article accent colour",
  "colour-ink": "Use ink as the article accent colour",
  "colour-green": "Use green as the article accent colour",
  "colour-blue": "Use blue as the article accent colour",
  "colour-ochre": "Use ochre as the article accent colour",

  /* Layout */
  margins: "Page margins — not available yet",
  columns: "Page columns — not available yet",
  "page-size": "Page size — not available yet",
  "wrap-text": "Wrap text around the picture",
  "figure-left": "Place the picture on the left or right",
  "figure-full": "Make the picture full width",
  "reader-view": "Switch reader view on or off",
  accessibility: "Open the publish checklist",

  /* References */
  "insert-citation": "Insert a citation from the source library",
  "find-source": "Find or add a source",
  bibliography: "Show or hide the bibliography",
  "citation-style": "Use EssexFR compact citations",
  "citation-numbering": "Use numbered citations [1] [2] [3]",
  "record-image": "Insert a record image",
  "archive-ref": "Add an archive reference",
  "verify-links": "Verify the source links",

  /* Review */
  spelling: "Turn spell checking on or off",
  readability: "Run the readability check",
  comments: "Open comments",
  suggesting: "Turn suggesting mode on or off",
  "accept-changes": "Review suggested changes",
  compare: "Compare saved versions",

  /* View */
  "width-reading": "Show the article at reading width",
  "width-wide": "Show the article at wide width",
  "width-full": "Show the article at full width",
  "preview-desktop": "Preview at desktop width",
  "preview-tablet": "Preview at tablet width",
  "preview-mobile": "Preview at mobile width",
  "focus-mode": "Turn focus mode on or off",
  "actual-size": "Show the article at actual size",
  "fit-width": "Fit the article to the window width",
  "panel-toggle": "Show or hide the side panel",
  reading: "Switch to the reading layout",
  "print-layout": "Switch to the print layout",
  "web-layout": "Switch to the web layout",
  outline: "Open the article outline",
  "sources-panel": "Open the source library",
  checklist: "Open the publish checklist",
  "zoom-100": "Reset the zoom to 100%",
  "fit-page": "Fit the page to the window",
  "zoom-out": "Zoom out",
  "zoom-in": "Zoom in",

  /* Research */
  person: "Insert a person profile block",
  parish: "Insert a parish block",
  "date-check": "Check the dates",
  "historic-map": "Open the Collections Maps app in a new tab",
  "define-term": "Define a term in the article",
  "duplicate-check": "Run the duplicate check",
  "image-licence": "Add or edit image licence details",
  "discover-card": "Edit the Discover card",
  "share-preview": "Preview how the article shares",
  "seo-check": "Run the SEO check",

  /* Title bar / panel / status */
  "visibility-select": "Choose who can see this article",
  "audience-save": "Save the visibility audience",
  "audience-cancel": "Cancel visibility changes",
  "add-topic": "Add a topic",
  "add-source": "Add a source to the library",
  "add-note": "Add a note",
  "cite-source": "Cite this source in the article",
  "edit-source": "Edit this source",
  "remove-source": "Remove this source from the library",
  "edit-note": "Edit this note",
  "remove-note": "Remove this note",
  "share-remove": "Stop sharing with this recipient",
  "share-add": "Share with this recipient",
  "share-settings": "Open share settings",

  /* Context toolbars */
  "ctx-figure-left": "Place the picture on the left",
  "ctx-figure-right": "Place the picture on the right",
  "ctx-figure-full": "Make the picture full width",
  "ctx-figure-wrap": "Wrap text around the picture",
  "ctx-figure-caption": "Edit the picture caption",
  "ctx-figure-small": "Set picture size Small",
  "ctx-figure-medium": "Set picture size Medium",
  "ctx-figure-large": "Set picture size Large",
  "ctx-table-row-add": "Add a row below",
  "ctx-table-row-delete": "Delete the current row",
  "ctx-table-col-add": "Add a column to the right",
  "ctx-table-col-delete": "Delete the current column",
  "ctx-table-header": "Toggle the header row",
  "ctx-table-caption": "Edit the table caption",
  "ctx-table-align-left": "Align the table left",
  "ctx-table-align-center": "Centre the table",
  "ctx-table-align-full": "Make the table full width",
  "ctx-table-template-standard": "Use the standard table template",
  "ctx-table-template-matrix": "Use the evidence matrix template",
  "ctx-table-template-comparison": "Use the comparison table template",
  "ctx-table-delete": "Delete the table",

  /* Conflict / owner review / preview */
  "conflict-reload": "Reload the newer server copy",
  "conflict-copy": "Copy my local changes",
  "owner-approve": "Approve the pending revision",
  "owner-publish": "Publish the approved article",
  "pv-desktop": "Preview at desktop width",
  "pv-tablet": "Preview at tablet width",
  "pv-mobile": "Preview at mobile width",
  "pv-width-reading": "Preview at reading width",
  "pv-width-wide": "Preview at wide width",
  "pv-width-full": "Preview at full width",
  "pv-print": "Show the print layout",
  "pv-export": "Open export options",
  "pv-refresh": "Refresh the preview",
  "pv-close": "Back to the editor",
  "pv-do-print": "Print or save the article as PDF",

  /* Find and replace */
  "find-next": "Select the next match",
  "find-clear": "Clear the search",
  "find-replace": "Replace the current match",
  "find-replace-all": "Replace every match",

  /* Dialogs */
  "dlg-close": "Close this dialog without saving",
  "link-apply": "Apply the link to the selected text",
  "link-remove": "Remove the link from the selected text",
  "source-save": "Save this source",
  "term-save": "Save this term",
  "image-save": "Save the image details",
  "cite-insert": "Insert the citation at the cursor",
  "cover-set": "Set the selected image as the cover",
  "topics-save": "Save the selected topics",
  "note-save": "Save this note",
  "archive-add": "Add the archive source",
  "verify-run": "Check the source links again",
  "ft-add-person": "Add a person to the family tree",
  "family-tree-save": "Save the family tree",
  "person-save": "Save the person profile",
  "tl-add-event": "Add an event to the timeline",
  "timeline-save": "Save the timeline",
  "caption-save": "Save this caption",
  "seo-run": "Run the SEO check",
  "export-html": "Export a standalone HTML document",
  "export-md": "Export the article as Markdown",
  "export-print-view": "Open the print layout to save as PDF",

  /* Collaboration */
  "comment-add": "Post a new comment",
  "comment-reply-submit": "Post the reply",
  "comment-reply-cancel": "Cancel the reply",
  "suggest-replace": "Suggest replacing the selected text",
  "suggest-delete": "Suggest deleting the selected text",
  "suggest-insert": "Suggest inserting the new text",
  "version-save": "Save a version snapshot",
  "compare-run": "Compare the selected versions",
  "comment-jump": "Jump to the highlighted text",
  "comment-reply": "Reply to this comment",
  "comment-resolve": "Resolve or reopen this comment",
  "comment-delete": "Delete this comment",
  "suggestion-accept": "Accept this suggestion",
  "suggestion-reject": "Reject this suggestion",
  "version-open": "View this version",
  "version-restore": "Restore this version into the working copy",

  /* Research blocks */
  "edit-research": "Edit this research block",
  "remove-research": "Remove this research block from the article",
};

export function editorTooltip(act: string, fallback: string): string {
  return EDITOR_TOOLTIPS[act] ?? fallback;
}

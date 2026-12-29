# PDF viewer

**PDF · selectable** shows PDFs with continuous scrolling. Selecting, searching and highlighting text require a text layer in the document. The viewer uses Mozilla PDF.js under the license in `vendor/LICENSE`.

While the pane is visible, the viewer checks the last 1 KiB of the PDF every two seconds. Typst changes the document ID there on rebuild. Run `typst watch paper.typ paper.pdf` in the project folder for live updates. The viewer keeps the page and scroll offset, not a particular sentence if the text moves.

Agents get `mjrmyr__pdf_viewer__open({ path })`. It opens a PDF from the conversation's machine in a **PDF preview** pane beside the chat, without taking focus, and the pane refreshes like the selectable viewer. Example request: "Start `typst watch paper.typ paper.pdf` and open paper.pdf beside the chat."

With one PDF visible in the focused session, ask Pi to “go to page 7”, “find the next mention of latency”, “highlight all mentions of latency” or “clear highlights”. Highlights are temporary and do not edit the file. The session agent can also list bookmarks, jump to a heading, scroll and zoom with `mjrmyr__pdf_viewer__navigate({ kind, value })`. In a shared session, other people who can message the agent can ask it to do this while the owner has the session focused.

## Install

To open PDFs in this viewer by default, add the local checkout under **Plugins → Add plugin** and enable it. Pi Roam 1.11 lists local folder sources before Files and Git sources after it. With a Git install, choose **PDF · selectable** from the File pane’s viewer menu instead. Install only one copy.

## Development

Use Node 26.15.1 or later.

```sh
npm ci
npm run check
npm test
```

Set `PI_ROAM_BROWSER_TESTS=1` and `CHROMIUM_BIN` to run `npm run test:browser` in Chrome.

Run `npm run build:pdf` after changing PDF.js to rebuild the bundled files.

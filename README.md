# PDF viewer

Choose **PDF · selectable** in the File pane to read a PDF with continuous scrolling. Text selection requires a text layer in the document. The viewer uses Mozilla PDF.js under the license in `vendor/LICENSE`.

While the pane is visible, the viewer checks the last 1 KiB of the PDF every two seconds. Typst changes the document ID there on rebuild. Run `typst watch paper.typ paper.pdf` in the project folder for live updates. The viewer keeps the page and scroll offset, not a particular sentence if the text moves.

Agents get `mjrmyr__pdf_viewer__open({ path })`. It opens a PDF from the conversation's machine in a **PDF preview** pane beside the chat, without taking focus, and the pane refreshes like the selectable viewer. Example request: "Start `typst watch paper.typ paper.pdf` and open paper.pdf beside the chat."

## Install

Add this checkout in Pi Roam under **Plugins → Add plugin**, then enable it. You don't need `npm ci` to use the plugin.

## Development

Use Node 26.15.1 or later.

```sh
npm ci
npm run check
npm test
```

Run `npm run build:pdf` after changing PDF.js to rebuild the bundled files.

# PDF viewer

Choose **PDF · selectable** in the File pane to read a PDF with continuous scrolling. Text selection requires a text layer in the document. The viewer uses Mozilla PDF.js under the license in `vendor/LICENSE`.

While the pane is visible, the viewer checks the last 1 KiB of the PDF every two seconds. Typst changes the document ID there on rebuild. Run `typst watch paper.typ paper.pdf` in the project folder for live updates. The viewer keeps the page and scroll offset, not a particular sentence if the text moves.

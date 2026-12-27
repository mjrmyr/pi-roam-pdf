import { obj, oneOf, type Static, str } from "@earendil-works/pi-roam/v1";
import type { Command } from "@earendil-works/pi-roam/v1/web";
import { destination } from "./destination.ts";
import { messages } from "./messages.ts";
import { pdfViewerPlugin } from "./plugin.ts";
import type { PDFViewer } from "./vendor/viewer.mjs";

const args = obj({ kind: oneOf("heading", "page", "scroll", "zoom", "outline"), value: str({ max: 200 }) });
export type PdfMove = Static<typeof args>;
export const NavigatePdf: Command<PdfMove> = {
	id: pdfViewerPlugin.id("navigate"),
	title: messages.message("navigate"),
	args,
};
export async function navigatePdf(viewer: PDFViewer, container: HTMLElement, move: PdfMove) {
	const pdf = viewer.pdfDocument;
	function active() {
		return container.isConnected && container.clientHeight > 0 && viewer.pdfDocument === pdf;
	}
	if (!pdf || !active()) return "The PDF is not ready.";
	const { kind, value } = move;
	if (kind === "outline")
		return (
			((await pdf.getOutline()) ?? [])
				.slice(0, 40)
				.map((item) => item.title)
				.join("\n") || "This PDF has no bookmarks."
		);
	if (kind === "zoom") {
		if (value === "in") viewer.increaseScale();
		else if (value === "out") viewer.decreaseScale();
		else if (value === "fit") viewer.currentScaleValue = "page-width";
		else return "Choose zoom in, out or fit.";
		return "";
	}
	if (kind === "scroll") {
		const delta = container.clientHeight * 0.85;
		if (value === "down" || value === "up") container.scrollTop += value === "down" ? delta : -delta;
		else if (value === "top" || value === "bottom")
			container.scrollTop = value === "top" ? 0 : container.scrollHeight;
		else return "Choose up, down, top or bottom.";
		return "";
	}
	const target = await destination(pdf, kind, value);
	if (!target) return `I couldn't find a unique ${kind} matching “${value}” in this PDF.`;
	if (!active()) return "The PDF changed before I could jump.";
	viewer.scrollPageIntoView({ ...target, ignoreDestinationZoom: true });
	await new Promise((resolve) => requestAnimationFrame(resolve));
	if (!active()) return "The PDF is no longer visible.";
	const page = viewer.getPageView(target.pageNumber - 1).div.getBoundingClientRect();
	const viewport = container.getBoundingClientRect();
	return page.bottom > viewport.top && page.top < viewport.bottom ? "" : "I could not verify the jump in the PDF.";
}

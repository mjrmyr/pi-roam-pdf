import "./vendor/pdf.mjs";
import type { Command } from "@earendil-works/pi-roam/v1/web";
import { PdfMove } from "./controls.ts";
import { destination } from "./destination.ts";
import { messages } from "./messages.ts";
import { pdfViewerPlugin } from "./plugin.ts";
import { FindState, type PDFViewer } from "./vendor/viewer.mjs";

export const NavigatePdf: Command<PdfMove> = {
	id: pdfViewerPlugin.id("navigate"),
	title: messages.message("navigate"),
	args: PdfMove,
};
export async function navigatePdf(viewer: PDFViewer, container: HTMLElement, move: PdfMove) {
	const pdf = viewer.pdfDocument;
	function active() {
		return container.isConnected && container.clientHeight > 0 && viewer.pdfDocument === pdf;
	}
	if (!pdf || !active()) return "The PDF is not ready.";
	const { kind, value } = move;
	if (kind === "clear") {
		viewer.eventBus.dispatch("findbarclose", { source: viewer });
		return "Cleared highlights.";
	}
	if (kind === "search" || kind === "highlight") {
		if (!value.trim()) return "Specify text to find.";
		const result = await findText(viewer, value.trim(), kind === "highlight");
		return active() ? result : "The PDF changed during the search.";
	}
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

function findText(viewer: PDFViewer, query: string, highlightAll: boolean) {
	const { eventBus, findController } = viewer;
	if (!findController) return "Search is unavailable.";
	return new Promise<string>((resolve) => {
		function finish(result: string) {
			clearTimeout(timeout);
			eventBus.off("updatefindcontrolstate", found);
			resolve(result);
		}
		function found({ state, rawQuery }: { state: number; rawQuery: string }) {
			if (rawQuery !== query || state === FindState.PENDING) return;
			const page = (findController?.selected?.pageIdx ?? -1) + 1;
			finish(
				page
					? `${highlightAll ? "Highlighted matches" : "Found a match"}. Page ${page}.`
					: "No match in the PDF text.",
			);
		}
		const timeout = setTimeout(() => finish("PDF search timed out."), 8000);
		eventBus.on("updatefindcontrolstate", found);
		eventBus.dispatch("find", {
			source: viewer,
			type: "again",
			query,
			highlightAll,
			caseSensitive: false,
			entireWord: false,
			findPrevious: false,
			matchDiacritics: false,
		});
	});
}

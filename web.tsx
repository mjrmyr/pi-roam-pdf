import { defineFacet, Translations, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { useAction } from "@earendil-works/pi-roam/v1/web";
import { type FileViewerProps, fileViewer } from "@earendil-works/pi-roam/v1/web/files";
import { useEffect, useEffectEvent, useRef } from "react";
import { changedPdf, pdfTrailer } from "./pdf-changes.ts";
import { pdfWorkerPath } from "./pdf-worker-path.ts";
import { pdfViewerPlugin } from "./plugin.ts";
import { GlobalWorkerOptions, getDocument, type PDFDocumentLoadingTask } from "./vendor/pdf.mjs";
import css from "./vendor/style.mjs";
import { EventBus, PDFViewer } from "./vendor/viewer.mjs";

const messages = pdfViewerPlugin.messages({ en: { title: "PDF · selectable" } });
export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	fileViewer(self, {
		viewer: "km.pdf-viewer.pdf",
		title: messages.message("title"),
		extensions: ["pdf"],
		holds: "bytes",
		component: PdfViewer,
	});
});

function PdfViewer({ file, onStatus }: FileViewerProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const ask = useEffectEvent(useAction().overlap);
	const report = useEffectEvent(onStatus);
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const frame = container.parentElement;
		const pane = container.closest("[data-files-shown]");
		if (!frame || !pane) return;
		const controller = new AbortController();
		const document = container.ownerDocument;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(css);
		document.adoptedStyleSheets.push(sheet);
		GlobalWorkerOptions.workerSrc = pdfWorkerPath;
		const eventBus = new EventBus();
		const options = { container, eventBus, abortSignal: controller.signal };
		const viewer = new PDFViewer(options);
		function fitWidth() {
			if (viewer.pagesCount && container?.clientWidth) viewer.currentScaleValue = "page-width";
		}
		const resize = new ResizeObserver(() => {
			frame.style.height = `${pane.clientHeight}px`;
			fitWidth();
		});
		resize.observe(pane);
		resize.observe(container);
		let pageNumber = 0;
		let offset = 0;
		eventBus.on("pagesinit", () => {
			fitWidth();
			if (!pageNumber) return;
			const page = viewer.getPageView(Math.min(pageNumber, viewer.pagesCount) - 1).div;
			container.scrollTop = page.offsetTop + offset;
		});
		let task: PDFDocumentLoadingTask | undefined;
		let pending: PDFDocumentLoadingTask | undefined;
		let trailer: Uint8Array | undefined;
		let timer: number;
		let url: string | undefined;
		const { signal } = controller;
		report({ kind: "loading" });
		async function refresh() {
			try {
				if (task && (document.hidden || !container?.clientHeight)) return;
				if (!url) {
					const result = await ask((context) => file.url("hour", withAbortSignal(signal, context)));
					if (signal.aborted) return;
					if (result.kind === "failed") throw new Error(result.error);
					if (result.kind !== "done") return;
					url = result.value;
				}
				const bytes = await changedPdf(url, trailer, signal);
				if (!bytes || signal.aborted) return;
				const nextTrailer = pdfTrailer(bytes);
				pending = getDocument({ data: bytes });
				const pdf = await pending.promise;
				await pdf.getPage(1);
				if (signal.aborted) return;
				if (task && container) {
					pageNumber = viewer.currentPageNumber;
					offset = container.scrollTop - viewer.getPageView(pageNumber - 1).div.offsetTop;
				}
				const previous = task;
				viewer.setDocument(pdf);
				task = pending;
				pending = undefined;
				trailer = nextTrailer;
				if (previous) void previous.destroy();
				else report({ kind: "shown" });
			} catch (error) {
				if (signal.aborted) return;
				url = undefined;
				void pending?.destroy();
				pending = undefined;
				if (!task) report({ kind: "failed", text: String(error) });
			} finally {
				if (!signal.aborted) timer = window.setTimeout(refresh, 2000);
			}
		}
		void refresh();
		return () => {
			controller.abort();
			window.clearTimeout(timer);
			void pending?.destroy();
			resize.disconnect();
			viewer.setDocument(null);
			void task?.destroy();
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet);
		};
	}, [file]);
	return (
		<div data-pdf-file={file.path} style={{ position: "relative" }}>
			<div ref={containerRef} style={{ position: "absolute", inset: 0, overflow: "auto" }}>
				<div className="pdfViewer" />
			</div>
		</div>
	);
}

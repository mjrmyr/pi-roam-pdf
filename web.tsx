import { defineFacet, Translations, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { useAction } from "@earendil-works/pi-roam/v1/web";
import { type FileViewerProps, fileViewer } from "@earendil-works/pi-roam/v1/web/files";
import { useEffect, useEffectEvent, useRef } from "react";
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
		eventBus.on("pagesinit", fitWidth);
		let task: PDFDocumentLoadingTask | undefined;
		report({ kind: "loading" });
		async function load() {
			const result = await ask(async (context) => {
				const ctx = withAbortSignal(controller.signal, context);
				const response = await fetch(await file.url("once", ctx), { signal: ctx.abortSignal });
				if (!response.ok) throw new Error(`PDF download failed (HTTP ${response.status}).`);
				return new Uint8Array(await response.arrayBuffer());
			});
			if (controller.signal.aborted) return;
			if (result.kind === "failed") throw new Error(result.error);
			if (result.kind !== "done") return;
			task = getDocument({ data: result.value });
			const pdf = await task.promise;
			if (controller.signal.aborted) return;
			viewer.setDocument(pdf);
			report({ kind: "shown" });
		}
		void load().catch((error) => {
			if (!controller.signal.aborted) report({ kind: "failed", text: String(error) });
		});
		return () => {
			controller.abort();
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

import { withAbortSignal } from "@earendil-works/pi-roam/v1";
import { CommandScope, plugin, slotOf, useAction, useCommand, useHost } from "@earendil-works/pi-roam/v1/web";
import type { FileViewerProps } from "@earendil-works/pi-roam/v1/web/files";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { NavigatePdf, navigatePdf } from "./navigate.ts";
import { changedPdf, pdfTrailer } from "./pdf-changes.ts";
import { pdfWorkerPath } from "./pdf-worker-path.ts";
import { GlobalWorkerOptions, getDocument, type PDFDocumentLoadingTask } from "./vendor/pdf.mjs";
import css from "./vendor/style.mjs";
import { EventBus, PDFFindController, PDFLinkService, PDFViewer } from "./vendor/viewer.mjs";

type ReadingPosition = { pageNumber: number; offset: number };
const readingPositions = plugin("mjrmyr.pdf-viewer").pageSlot<ReadingPosition | undefined>("reading-position", {
	initial: undefined,
});

export function PdfViewer(props: FileViewerProps) {
	return (
		<CommandScope>
			<Reader {...props} />
		</CommandScope>
	);
}
function Reader({ file, onStatus }: FileViewerProps) {
	const current = useRef<PDFViewer | null>(null);
	const [ready, setReady] = useState(false);
	useCommand(
		NavigatePdf,
		ready
			? async (move) => {
					const viewer = current.current;
					const container = containerRef.current;
					return viewer && container ? navigatePdf(viewer, container, move) : "No PDF is ready.";
				}
			: undefined,
	);
	const host = useHost();
	const containerRef = useRef<HTMLDivElement>(null);
	const ask = useEffectEvent(useAction().overlap);
	const report = useEffectEvent(onStatus);
	useEffect(() => {
		const container = containerRef.current;
		if (!container) return;
		const frame = container.parentElement;
		const pane = container.closest("[data-files-shown], [data-pdf-preview]");
		if (!frame || !pane) return;
		const controller = new AbortController();
		const document = container.ownerDocument;
		const sheet = new CSSStyleSheet();
		sheet.replaceSync(css);
		document.adoptedStyleSheets.push(sheet);
		GlobalWorkerOptions.workerSrc = pdfWorkerPath;
		const eventBus = new EventBus();
		const linkService = new PDFLinkService({ eventBus, ignoreDestinationZoom: true });
		const findController = new PDFFindController({ eventBus, linkService });
		const options = { findController, container, eventBus, linkService, abortSignal: controller.signal };
		const viewer = new PDFViewer(options);
		linkService.setViewer(viewer);
		current.current = viewer;
		const session = container.closest("[data-coding-session]")?.getAttribute("data-coding-session");
		const position = slotOf(host, readingPositions, JSON.stringify([session, file.path]));
		let restore: ReadingPosition | undefined;
		function fitWidth() {
			if (!viewer.pagesCount || !container?.clientWidth || !container.clientHeight) return;
			viewer.currentScaleValue = "page-width";
			if (!restore) return;
			const page = viewer.getPageView(Math.min(restore.pageNumber, viewer.pagesCount) - 1).div;
			container.scrollTop = page.offsetTop + restore.offset;
			restore = undefined;
		}
		const resize = new ResizeObserver(() => {
			frame.style.height = `${pane.clientHeight}px`;
			fitWidth();
		});
		resize.observe(pane);
		resize.observe(container);
		eventBus.on("pagesinit", () => {
			if (controller.signal.aborted) return;
			fitWidth();
			setReady(true);
		});
		eventBus.on("updateviewarea", ({ location }: { location: { pageNumber: number } }) => {
			if (restore || !container.clientHeight) return;
			const pageNumber = location.pageNumber;
			const page = viewer.getPageView(pageNumber - 1).div;
			position.set({ pageNumber, offset: container.scrollTop - page.offsetTop });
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
				restore = container?.dataset.restoring === undefined ? position.read() : undefined;
				const previous = task;
				linkService.setDocument(pdf);
				setReady(false);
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
			current.current = null;
			setReady(false);
			controller.abort();
			window.clearTimeout(timer);
			void pending?.destroy();
			resize.disconnect();
			linkService.setDocument(null);
			viewer.setDocument(null);
			void task?.destroy();
			document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet);
		};
	}, [file, host]);
	return (
		<div data-pdf-file={file.path} style={{ position: "relative" }}>
			<div ref={containerRef} style={{ position: "absolute", inset: 0, overflow: "auto" }}>
				<div className="pdfViewer" />
			</div>
		</div>
	);
}

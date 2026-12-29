import { defineFacet, lastName, type SessionId, Translations } from "@earendil-works/pi-roam/v1";
import { command, DescriptionIcon, plugin, useAction, useEvents, useHeld, useMe } from "@earendil-works/pi-roam/v1/web";
import { useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { fileViewer } from "@earendil-works/pi-roam/v1/web/files";
import { commandsAt } from "@earendil-works/pi-roam/v1/web/kit";
import {
	type ComposerButtonProps,
	composerPart,
	SessionParts,
	sidePart,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { PdfControls, type PdfMove } from "./controls.ts";
import { messages } from "./messages.ts";
import { NavigatePdf } from "./navigate.ts";
import { PdfViewer } from "./pdf-viewer.tsx";
import { PdfPreviewPaneView, previewRoute } from "./preview-pane.tsx";
import { previewTarget } from "./preview-target.ts";

const PdfPreviewPane = plugin("mjrmyr.pdf-viewer").sidePart<string | undefined>("preview");

export default defineFacet((_host, self) => {
	command(self, NavigatePdf);
	composerPart(self, { slot: "controls", part: "mjrmyr.pdf-viewer.control", component: PdfConnection });
	self.contribute(Translations, messages.translations);
	fileViewer(self, {
		viewer: "mjrmyr.pdf-viewer.pdf",
		title: messages.message("title"),
		extensions: ["pdf"],
		holds: "bytes",
		component: PdfViewer,
	});
	self.contribute(SessionParts, [
		sidePart({
			token: PdfPreviewPane,
			title: messages.message("previewTitle"),
			icon: DescriptionIcon,
			component: PdfPreviewPaneView,
			route: previewRoute,
			opens: "open",
			tabs: "each",
			tabTitle: (value) => {
				const target = value === undefined ? undefined : previewTarget(value);
				return target === undefined ? undefined : lastName(target.path);
			},
		}),
	]);
});

function PdfConnection({ where }: ComposerButtonProps) {
	const me = useMe();
	if (me?.kind !== "person" || !me.owner || !where.session) return null;
	return <SessionControls key={where.session} session={where.session} />;
}

function SessionControls({ session }: { session: SessionId }) {
	const tabs = useSessionTabs();
	const held = useHeld(PdfControls, { session }, [] as const);
	const api = held.kind === "ready" ? held.held.can.configure : undefined;
	const calls = useAction(held.kind === "ready" ? held.held : undefined);
	useEvents(api?.request, ({ value: { id, move } }) => {
		const area = tabs?.area.current;
		if (!api || !area || !document.hasFocus() || document.hidden) return;
		void calls.overlap(async (ctx) => {
			if (!(await api.claim({ id }, ctx)).claimed) return;
			let result: string;
			try {
				result = await controlPdf(area, move);
			} catch (error) {
				result = error instanceof Error ? error.message : String(error);
			}
			await api.reply({ id, result }, ctx);
		});
	});
	return null;
}
async function controlPdf(area: HTMLElement, move: PdfMove) {
	if (!area.isConnected || !document.hasFocus() || document.hidden) return "The session is no longer active.";
	const readers = Array.from(area.querySelectorAll<HTMLElement>("[data-pdf-file]")).filter(
		(reader) => reader.clientHeight > 0,
	);
	if (readers.length === 0) return "Show the PDF in this session first.";
	if (readers.length !== 1) return "Show just one PDF to choose which to control.";
	const handler = commandsAt(readers[0]!).find((item) => item.command === NavigatePdf.id)?.handler;
	if (!handler) return "The PDF is not ready.";
	const result = await handler.run(move);
	return typeof result === "string" ? result || "Done." : "The PDF closed.";
}

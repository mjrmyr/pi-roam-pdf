import { defineFacet, lastName, Translations } from "@earendil-works/pi-roam/v1";
import { DescriptionIcon, plugin } from "@earendil-works/pi-roam/v1/web";
import { fileViewer } from "@earendil-works/pi-roam/v1/web/files";
import { SessionParts, sidePart } from "@earendil-works/pi-roam/v1/web/transcript";

import { messages } from "./messages.ts";
import { PdfViewer } from "./pdf-viewer.tsx";
import { PdfPreviewPaneView, previewRoute } from "./preview-pane.tsx";
import { previewTarget } from "./preview-target.ts";

const PdfPreviewPane = plugin("km.pdf-viewer").sidePart<string | undefined>("preview");

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	fileViewer(self, {
		viewer: "km.pdf-viewer.pdf",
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

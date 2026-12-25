import { pdfViewerPlugin } from "./plugin.ts";

export const messages = pdfViewerPlugin.messages({
	en: {
		title: "PDF · selectable",
		previewTitle: "PDF preview",
		noPreview: "No PDF is open.",
		unavailable: "This machine's files are unavailable.",
	},
});

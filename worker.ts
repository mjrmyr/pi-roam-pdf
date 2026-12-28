import { contribute, defineFacet, invalid, obj, resolvedPath, str } from "@earendil-works/pi-roam/v1";
import { conversationKey } from "@earendil-works/pi-roam/v1/harness";
import { chord, defineExtension } from "@earendil-works/pi-roam/v1/worker";
import { answered, defineTool, HarnessPlugins, SessionHarness, Shows } from "@earendil-works/pi-roam/v1/worker/harness";
import { pdfViewerPlugin } from "./plugin.ts";
import { PREVIEW_PART, previewValue } from "./preview-target.ts";

const NAMESPACE = "mjrmyr__pdf_viewer";

export default defineFacet((host) => {
	contribute(host, pdfViewerPlugin.id("agent"), (self) => {
		const harness = self.registry(SessionHarness);
		self.contribute(HarnessPlugins, [
			defineExtension({
				name: pdfViewerPlugin.id("tools"),
				tools: [
					defineTool({
						name: `${NAMESPACE}__open`,
						namespace: {
							name: NAMESPACE,
							description: "PDF preview: open a PDF beside the conversation for the people viewing it.",
						},
						description:
							"Opens a PDF in a pane beside the conversation, without taking the person's focus. The pane reloads the file " +
							"within about two seconds of each change and keeps the reading position, so it shows `typst watch` output live. " +
							"`path` is relative to your working directory, or full. Answers `{ path }`, the full path opened.",
						parameters: obj({ path: str({ min: 1, max: 4096 }) }),
						structuredOutputSchema: obj({ path: str() }),
						execute: async ({ path }, api, context) => {
							const location = await harness.value?.location(conversationKey(api.conversationId), context);
							if (location === undefined)
								throw invalid("args", "pdf viewer: this conversation works on no machine");
							const fullPath = resolvedPath(location.folder, path);
							if (fullPath === undefined || !fullPath.toLowerCase().endsWith(".pdf"))
								throw invalid("args", `pdf viewer: ${path} is not a PDF path`);
							const env = await harness.value?.env(location, context);
							const info = await env?.fileInfo(fullPath, context);
							if (info === undefined || !info.ok || info.value.kind !== "file")
								throw invalid("args", `pdf viewer: ${fullPath} is not a file on the conversation's machine`);
							const value = previewValue({ machine: location.machine, path: fullPath });
							if (value.length > 200) throw invalid("args", `pdf viewer: ${fullPath} is too long to show`);
							await chord(
								async (ctx) => (await ctx.get(Shows, {})).showPart({ part: PREVIEW_PART, value }, ctx),
								context,
							);
							return answered({ path: fullPath });
						},
					}),
				],
			}),
		]);
	});
});

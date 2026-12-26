import { Text } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { type RouteShape, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ViewedFile, ViewerStatus } from "@earendil-works/pi-roam/v1/web/files";
import type { SidePartProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useMemo, useState } from "react";
import { messages } from "./messages.ts";
import { PdfViewer } from "./pdf-viewer.tsx";
import { type PreviewTarget, previewFromSegments, previewSegments, previewTarget } from "./preview-target.ts";

export const previewRoute: RouteShape<string | undefined> = {
	parse: (segments) => {
		if (segments.length === 0) return { value: undefined, inner: [] };
		const value = previewFromSegments(segments);
		return value === undefined ? undefined : { value, inner: [] };
	},
	format: (value) => (value === undefined ? [] : previewSegments(value)),
};

const NO_READ = [] as const;

export function PdfPreviewPaneView({ session, route }: SidePartProps<string | undefined>) {
	const { t } = useMessages(messages);
	const target = route.value === undefined ? undefined : previewTarget(route.value);
	if (target === undefined) return <Text>{t("noPreview")}</Text>;
	return <PreviewedPdf key={`${target.machine}${target.path}`} session={session} target={target} />;
}

function PreviewedPdf({ session, target }: { readonly session: SessionId; readonly target: PreviewTarget }) {
	const { t } = useMessages(messages);
	const hold = useHeld(Files, { workspace: session, machine: target.machine }, NO_READ);
	const files = hold.kind === "ready" ? hold.held.plain : undefined;
	const [status, setStatus] = useState<ViewerStatus>({ kind: "loading" });
	const file = useMemo<ViewedFile | undefined>(
		() =>
			files === undefined
				? undefined
				: {
						name: target.path.slice(target.path.lastIndexOf("/") + 1),
						path: target.path,
						size: 0,
						text: async () => undefined,
						url: async (lasts, ctx) => (await files.download({ path: target.path, lasts }, ctx)).url,
						page: async (ctx) => (await files.page({ path: target.path }, ctx)).url,
					},
		[files, target.path],
	);
	const problem =
		hold.kind === "failed"
			? hold.error
			: hold.kind === "unavailable"
				? (hold.why ?? t("unavailable"))
				: status.kind === "failed"
					? status.text
					: undefined;
	return (
		<div
			data-pdf-preview=""
			style={{ display: "flex", flexDirection: "column", flex: 1, contain: "size", minHeight: 0, minWidth: 0 }}
		>
			{problem === undefined ? null : <Text role="alert">{problem}</Text>}
			{file === undefined ? null : <PdfViewer file={file} onStatus={setStatus} />}
		</div>
	);
}

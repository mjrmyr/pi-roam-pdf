import { pathSegments, segmentsPath } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";

export const PREVIEW_PART = "mjrmyr.pdf-viewer.preview";

export type PreviewTarget = { readonly machine: MachineId; readonly path: string };

export function previewValue(target: PreviewTarget): string {
	return `${target.machine}${target.path}`;
}

export function previewTarget(value: string): PreviewTarget | undefined {
	const separator = value.indexOf("/");
	if (separator <= 0) return undefined;
	return { machine: value.slice(0, separator) as MachineId, path: value.slice(separator) };
}

export function previewSegments(value: string): readonly string[] {
	const target = previewTarget(value);
	return target === undefined ? [] : [target.machine, ...pathSegments(target.path)];
}

export function previewFromSegments(segments: readonly string[]): string | undefined {
	const [machine, ...names] = segments;
	if (machine === undefined) return undefined;
	const path = segmentsPath(names);
	return path === undefined || !path.startsWith("/") ? undefined : `${machine}${path}`;
}

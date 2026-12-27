import type { PDFDocumentProxy } from "./vendor/pdf.mjs";

type Bookmark = { title: string; dest: string | unknown[] | null; items: Bookmark[] };
function flatten(items: Bookmark[]): Bookmark[] {
	return items.flatMap((item) => [item, ...flatten(item.items)]);
}
function normalize(text: string) {
	return text.normalize("NFKC").toLowerCase().trim().replace(/\s+/gu, " ");
}
export function bookmark(items: Bookmark[], query: string) {
	const key = normalize(query)
		.replace(/^(?:chapter|section|kapitel|abschnitt)\s+/, "")
		.replace(/\.$/, "");
	if (!key) return;
	const all = flatten(items);
	const matches = all.filter((item) => {
		const title = normalize(item.title).replace(/^(?:chapter|section|kapitel|abschnitt)\s+/, "");
		return (
			title === key || title.split(/\s/)[0]?.replace(/\.$/, "") === key || (!/^\d/.test(key) && title.includes(key))
		);
	});
	if (matches.length === 1) return matches[0];
}
export async function destination(pdf: PDFDocumentProxy, kind: string, query: string) {
	if (kind === "page") {
		const labels = await pdf.getPageLabels();
		const label = labels?.indexOf(query) ?? -1;
		const pageNumber = label >= 0 ? label + 1 : Number(query);
		if (Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber <= pdf.numPages)
			return { pageNumber, destArray: undefined };
		return;
	}
	const item = bookmark((await pdf.getOutline()) ?? [], query);
	if (!item?.dest) return;
	const destArray = typeof item.dest === "string" ? await pdf.getDestination(item.dest) : item.dest;
	if (!destArray?.length) return;
	const pageNumber = (typeof destArray[0] === "number" ? destArray[0] : await pdf.getPageIndex(destArray[0])) + 1;
	if (pageNumber >= 1 && pageNumber <= pdf.numPages) return { pageNumber, destArray };
}

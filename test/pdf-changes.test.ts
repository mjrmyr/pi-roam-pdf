import assert from "node:assert/strict";
import { it } from "node:test";
import { changedPdf, pdfTrailer } from "../pdf-changes.ts";

it("checks only the trailer until a new PDF is available, even at the same size", async (context) => {
	let contents = "a".repeat(4096);
	const requests: string[] = [];
	context.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
		const range = new Headers(options.headers).get("range");
		requests.push(range ?? "full");
		return range ? new Response(contents.slice(-1024), { status: 206 }) : new Response(contents);
	});
	const signal = new AbortController().signal;
	const first = await changedPdf("/paper.pdf", undefined, signal);
	assert.ok(first);
	const trailer = pdfTrailer(first);
	structuredClone(first, { transfer: [first.buffer] });
	assert.equal(await changedPdf("/paper.pdf", trailer, signal), undefined);
	contents = "b".repeat(4096);
	const next = await changedPdf("/paper.pdf", trailer, signal);
	assert.equal(new TextDecoder().decode(next), contents);
	assert.deepEqual(requests, ["full", "bytes=-1024", "bytes=-1024", "full"]);
});

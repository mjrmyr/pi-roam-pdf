const trailerLength = 1024;

export function pdfTrailer(bytes: Uint8Array): Uint8Array {
	return bytes.slice(-trailerLength);
}

export async function changedPdf(url: string, trailer: Uint8Array | undefined, signal: AbortSignal) {
	const request = { signal, cache: "no-store" } as const;
	let response = await fetch(url, { ...request, headers: trailer ? { Range: `bytes=-${trailerLength}` } : {} });
	if (response.status === 206 && trailer) {
		const latest = new Uint8Array(await response.arrayBuffer());
		if (latest.length === trailer.length && latest.every((byte, index) => byte === trailer[index])) return;
		response = await fetch(url, request);
	}
	if (!response.ok) throw new Error(`PDF download failed (HTTP ${response.status}).`);
	return new Uint8Array(await response.arrayBuffer());
}

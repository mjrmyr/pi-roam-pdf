import { readFile } from "node:fs/promises";
import { pluginFile } from "@earendil-works/chord/plugins";
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Http } from "@earendil-works/pi-roam/v1/server";
import { pdfWorkerPath } from "./pdf-worker-path.ts";

export default defineFacet((_host, self) => {
	self.contribute(Http, {
		scripts: [pdfWorkerPath],
		routes: {
			[`GET ${pdfWorkerPath}`]: {
				public: true,
				handler: async () => {
					const bytes = await readFile(pluginFile("vendor/pdf.worker.min.mjs"));
					return {
						kind: "bytes",
						mime: "text/javascript; charset=utf-8",
						size: bytes.length,
						headers: { "Cache-Control": "no-cache" },
						read: async (offset, length) => bytes.subarray(offset, offset + length),
					};
				},
			},
		},
	});
});

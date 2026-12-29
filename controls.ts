import { bool, method, obj, oneOf, Session, SessionId, type Static, str } from "@earendil-works/pi-roam/v1";

import { pdfViewerPlugin } from "./plugin.ts";

export const PdfMove = obj({
	kind: oneOf("heading", "page", "scroll", "zoom", "outline", "search", "highlight", "clear"),
	value: str({ max: 512 }),
});
export type PdfMove = Static<typeof PdfMove>;
export const PdfRequest = obj({ id: str(), move: PdfMove });
export type PdfRequest = Static<typeof PdfRequest>;

export const PdfControls = pdfViewerPlugin.remote("controls", {
	version: 1,
	params: { session: SessionId },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	state: {},
	events: { request: PdfRequest },
	methods: {
		claim: method(obj({ id: str() }), obj({ claimed: bool() })),
		reply: method(obj({ id: str(), result: str() })),
	},
	ticks: { configure: { gives: ["request", "claim", "reply"] } },
});

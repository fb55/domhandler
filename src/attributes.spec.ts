import { describe, expect, it } from "vitest";

import { Element } from "./node.js";

describe("element attributes", () => {
    it("should preserve null-prototype attribute maps when cloning", () => {
        const element = new Element("div", { id: "a" });
        element["x-attribsNamespace"] = {};
        element["x-attribsPrefix"] = {};
        for (const map of [
            element.attribs,
            element["x-attribsNamespace"],
            element["x-attribsPrefix"],
        ]) {
            Object.setPrototypeOf(map, null);
        }

        const clone = element.cloneNode();

        expect("constructor" in clone.attribs).toBe(false);

        Object.assign(clone.attribs, { constructor: "demo" });

        expect(clone.attributes).toContainEqual({
            name: "constructor",
            value: "demo",
            namespace: undefined,
            prefix: undefined,
        });
        expect("constructor" in element.attribs).toBe(false);
    });
});

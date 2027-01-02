import { describe, expect, it } from "vitest";

import { Element } from "./node.js";

describe("element attributes", () => {
    it("should preserve null-prototype attribute maps when cloning", () => {
        const namespace = "http://www.w3.org/1999/xlink";
        const element = new Element("use", { href: "#icon" });
        element["x-attribsNamespace"] = { href: namespace };
        element["x-attribsPrefix"] = { href: "xlink" };
        for (const map of [
            element.attribs,
            element["x-attribsNamespace"],
            element["x-attribsPrefix"],
        ]) {
            Object.setPrototypeOf(map, null);
        }

        const clone = element.cloneNode();

        expect(clone.attributes).toContainEqual({
            name: "href",
            value: "#icon",
            namespace,
            prefix: "xlink",
        });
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

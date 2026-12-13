import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Parser, type ParserOptions } from "htmlparser2";
import { describe, expect, test } from "vitest";
import Handler, { type DomHandlerOptions, type Node } from "./index.js";

const basePath = resolve(fileURLToPath(import.meta.url), "..", "__fixtures__");

describe("DomHandler", () => {
    const fixtures = readdirSync(basePath)
        .filter((name) => name.endsWith(".json"))
        .map((name) => resolve(basePath, name))
        .map((path) => JSON.parse(readFileSync(path, "utf8")));
    for (const { name, html, options = {}, expected } of fixtures) {
        test(name, () => {
            const result = parse(html, options);

            compare(result, expected);
        });
    }

    test("preserves options when callback is explicitly null", () => {
        const closed: string[] = [];
        const options: DomHandlerOptions = {
            withStartIndices: true,
            withEndIndices: true,
            xmlMode: true,
        };

        const handler = new Handler(null, options, (element) => {
            closed.push(element.name);
        });
        const parser = new Parser(handler, { xmlMode: true });
        parser.parseComplete("<script>x</script>");

        expect(handler.dom).toHaveLength(1);
        const [element] = handler.dom;
        expect(element.type).toBe("tag");
        expect(element.startIndex).toBe(0);
        expect(element.endIndex).toBe(17);
        expect(closed).toEqual(["script"]);

        // Backwards-compatible skipped-argument forms remain supported.
        const recordClosed = (element: { name: string }) => {
            closed.push(element.name);
        };
        const LegacyHandler = Handler as unknown as new (
            ...parameters: unknown[]
        ) => Handler;

        const optionsOnly = new LegacyHandler(options, recordClosed);
        new Parser(optionsOnly, { xmlMode: true }).parseComplete("<a/>");
        expect(optionsOnly.dom[0].startIndex).toBe(0);
        expect(optionsOnly.dom[0].endIndex).toBe(3);
        expect(closed).toEqual(["script", "a"]);

        const nullAndElementCB = new LegacyHandler(null, recordClosed);
        new Parser(nullAndElementCB).parseComplete("<b/>");
        expect(nullAndElementCB.dom[0].startIndex).toBeNull();
        expect(closed).toEqual(["script", "a", "b"]);
    });
});

function parse(
    data: string,
    options: DomHandlerOptions & ParserOptions,
): Node[] {
    const results: Node[][] = [];

    const handler = new Handler((error: Error | null, actual: Node[]) => {
        expect(error).toBeNull();
        results.push(actual);
    }, options);

    const parser = new Parser(handler, options);

    // First, try to run the fixture via chunks
    for (let index = 0; index < data.length; index++) {
        parser.write(data.charAt(index));
    }

    parser.end();

    // Then parse everything
    parser.parseComplete(data);

    // Ensure streaming doesn't change anything.
    expect(results[0]).toEqual(results[1]);

    return results[0];
}

function compare(actual: unknown, expected: unknown) {
    if (
        typeof expected !== "object" ||
        expected === null ||
        typeof actual !== "object" ||
        actual === null
    ) {
        expect(actual).toBe(expected);
    } else {
        for (const property in expected) {
            expect(actual).toHaveProperty([property]);
            compare(actual[property as never], expected[property as never]);
        }
    }
}

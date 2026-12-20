import { ElementType } from "domelementtype";
import { Parser, type ParserOptions } from "htmlparser2";
import { assert, describe, expect, it } from "vitest";

import Handler, {
    type DomHandlerOptions,
    type NodeWithChildren,
} from "./index.js";
import {
    CDATA,
    type ChildNode,
    Document,
    Element,
    hasChildren,
    isCDATA,
    isComment,
    isDirective,
    isDocument,
    isTag,
    isText,
    Node,
    type ParentNode,
    Text,
} from "./node.js";

describe("Nodes", () => {
    it("should serialize to a Jest snapshot", () => {
        const result = parse(
            "<html><!-- A Comment --><title>The Title</title><body>Hello world<input disabled type=text></body></html>",
        );
        expect(result).toMatchInlineSnapshot(`
            Document {
              "children": [
                <html>
                  <!-- A Comment -->
                  <title>
                    The Title
                  </title>
                  <body>
                    Hello world
                    <input
                      disabled=""
                      type="text"
                    />
                  </body>
                </html>,
              ],
              "endIndex": null,
              "next": null,
              "parent": null,
              "prev": null,
              "startIndex": null,
              "type": "root",
            }
        `);
    });

    it("should be cloneable", () => {
        const result = parse(
            `<html><!-- A Comment -->
                <!doctype html>
                <title>The Title</title>
                <body>Hello world<input disabled type=text></body>
                <script><![CDATA[secret script]]></script>
            </html>`,
        );
        expect(result.cloneNode(true)).toStrictEqual(result);
    });

    it("should preserve XML element types when cloning", () => {
        const result = parse("<script>text</script>", { xmlMode: true });
        const element = result.children[0];
        expect(element.type).toBe(ElementType.Tag);
        expect(element.cloneNode().type).toBe(ElementType.Tag);
        expect(result.cloneNode(true)).toStrictEqual(result);
    });

    it("should not clone recursively if not asked to", () => {
        const result = parse("<div foo=bar><div><div>");
        expect(result.cloneNode(true)).toStrictEqual(result);
        expect(result.cloneNode(false)).not.toStrictEqual(result);
        expect(result.cloneNode()).toHaveProperty("children", []);
    });

    it("should clone deeply nested nodes", () => {
        const root = new Element("div", {});
        let leaf = root;
        for (let depth = 0; depth < 100_000; depth++) {
            const child = new Element("div", {});
            child.parent = leaf;
            leaf.children.push(child);
            leaf = child;
        }

        let clone = root.cloneNode(true);
        let depth = 0;
        while (clone.children.length > 0) {
            const [child] = clone.children;
            expect(child.parent).toBe(clone);
            assert.instanceOf(child, Element);
            clone = child;
            depth++;
        }
        expect(depth).toBe(100_000);
    });

    // The first 32 levels are cloned recursively, the levels below them on an explicit stack.
    const paths = [
        { path: "recursively", depth: 0 },
        { path: "on the explicit stack", depth: 32 },
    ];

    it.each(paths)(
        "should read descendants before their parent's attributes, without children added meanwhile, $path",
        ({ depth }) => {
            const text = new Text("original");
            // Reading the title changes the text and adds a child to the outer list.
            const attribs = {
                get title() {
                    text.data = "updated";
                    parent.children.push(new Text("added"));
                    return "label";
                },
            };
            const parent = new Element("div", attribs, [
                new Element("i", {}, [text]),
                new CDATA([new Text("data")]),
                new Element("b", attribs),
            ]);
            const document = new Document([parent]);
            document["x-mode"] = "quirks";

            const clone = descend(nest(document, depth).cloneNode(true), depth);
            assert.instanceOf(clone, Document);
            expect(clone).toHaveProperty("x-mode", "quirks");
            const [element] = clone.children;
            assert.instanceOf(element, Element);
            const { children } = element;
            expect(children).toHaveLength(3);
            const [italic, cdata, bold] = children;
            expect(italic).toHaveProperty(["children", 0, "data"], "original");
            expect(cdata).toBeInstanceOf(CDATA);
            expect(cdata).toHaveProperty(["children", 0, "data"], "data");
            expect(italic.next).toBe(cdata);
            expect(bold.prev).toBe(cdata);
        },
    );

    it.each(paths)(
        "should clone child lists into plain arrays, $path",
        ({ depth }) => {
            class List<T> extends Array<T> {}
            const single = new Element("i", {}, List.from([new Text("a")]));
            const several = new Element(
                "b",
                {},
                List.from([new Text("b"), new Text("c")]),
            );
            const parent = new Element("div", {}, List.from([single, several]));

            const clone = descend(nest(parent, depth).cloneNode(true), depth);
            assert.instanceOf(clone, Element);
            const [italic, bold] = clone.children;
            assert.instanceOf(italic, Element);
            assert.instanceOf(bold, Element);
            for (const list of [
                clone.children,
                italic.children,
                bold.children,
            ]) {
                expect(Object.getPrototypeOf(list)).toBe(Array.prototype);
            }
            expect(italic).toHaveProperty(["children", 0, "data"], "a");
            expect(bold).toHaveProperty(["children", 1, "data"], "c");
            expect(bold.children[1].prev).toBe(bold.children[0]);
        },
    );

    it.each(paths)(
        "should clone sparse child lists, keeping the holes, $path",
        ({ depth }) => {
            const children: ChildNode[] = [];
            children[0] = new Text("a");
            children[2] = new Text("c");
            const parent = new Element("div", {}, children);

            const clone = descend(nest(parent, depth).cloneNode(true), depth);
            assert.instanceOf(clone, Element);
            expect(clone.children).toHaveLength(3);
            expect(1 in clone.children).toBe(false);
            const [first, , last] = clone.children;
            expect(first).toHaveProperty("data", "a");
            expect(last).toHaveProperty("data", "c");
            expect(first.parent).toBe(clone);
            expect(last.parent).toBe(clone);
            expect(first.next).toBe(last);
            expect(last.prev).toBe(first);
        },
    );

    it.each(paths)("should read each child list once, $path", ({ depth }) => {
        const inner = once(new Element("i", {}));
        const root = nest(once(inner), depth);
        expect(descend(root.cloneNode(true), depth)).toHaveProperty(
            ["children", 0, "children", 0, "name"],
            "i",
        );
    });

    it("should clone startIndex and endIndex", () => {
        const result = parse("<div foo=bar><div><div>", {
            withStartIndices: true,
            withEndIndices: true,
        }).children[0];
        const clone = result.cloneNode(true);
        expect(clone.startIndex).toBe(0);
        expect(clone.endIndex).toBe(23);
    });

    it("should throw an error when cloning unsupported types", () => {
        class Doctype extends Node {
            type = ElementType.Doctype;
            nodeType = Number.NaN;
        }
        const element = new Doctype();
        expect(() => element.cloneNode()).toThrow(
            "Not implemented yet: doctype",
        );
    });

    it("should detect tag types", () => {
        const result = parse("<div foo=bar><div><div>").children[0];

        expect(isTag(result)).toBe(true);
        expect(hasChildren(result)).toBe(true);

        expect(isCDATA(result)).toBe(false);
        expect(isText(result)).toBe(false);
        expect(isComment(result)).toBe(false);
        expect(isDirective(result)).toBe(false);
        expect(isDocument(result)).toBe(false);
    });

    it("should support using tagged types", () => {
        // We want to make sure TS is happy about the tagged types.
        const parent: ParentNode = new Document([]);

        setQuirks(parent);

        expect(parent).toHaveProperty("x-mode", "no-quirks");
    });
});

function setQuirks(element: ParentNode): void {
    if (element.type === ElementType.Root) {
        element["x-mode"] = "no-quirks";
    }
}

type Options = DomHandlerOptions & ParserOptions;
function parse(data: string, options: Options = {}): NodeWithChildren {
    const handler = new Handler((error) => {
        if (error) throw error;
    }, options);

    const parser = new Parser(handler, options);

    parser.end(data);

    return handler.root;
}

// Each list holds its child on the first read only.
function once(child: ChildNode): Element {
    const element = new Element("b", {});
    let wasRead = false;
    Object.defineProperty(element, "children", {
        get() {
            if (wasRead) return [];
            wasRead = true;
            return [child];
        },
    });
    return element;
}

function nest(child: ChildNode, depth: number): ChildNode {
    let result = child;
    for (let level = 0; level < depth; level++) {
        result = new Element("div", {}, [result]);
    }
    return result;
}

function descend(clone: Node, depth: number): Node {
    let result = clone;
    for (let level = 0; level < depth; level++) {
        assert.instanceOf(result, Element);
        result = result.children[0];
    }
    return result;
}

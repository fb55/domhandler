/* oxlint-disable max-classes-per-file, max-lines -- The classes of all node types, and the functions that clone them. */
import { ElementType, isTag as isTagRaw } from "domelementtype";

interface SourceCodeLocation {
    /** One-based line index of the first character. */
    startLine: number;
    /** One-based column index of the first character. */
    startCol: number;
    /** Zero-based first character index. */
    startOffset: number;
    /** One-based line index of the last character. */
    endLine: number;
    /** One-based column index of the last character. Points directly *after* the last character. */
    endCol: number;
    /** Zero-based last character index. Points directly *after* the last character. */
    endOffset: number;
}

interface TagSourceCodeLocation extends SourceCodeLocation {
    startTag?: SourceCodeLocation;
    endTag?: SourceCodeLocation;
}

/**
 * A node that can have children.
 */
export type ParentNode = Document | Element | CDATA;

/**
 * A node that can have a parent.
 */
export type ChildNode =
    | Text
    | Comment
    | ProcessingInstruction
    | Element
    | CDATA
    // `Document` is also used for document fragments, and can be a child node.
    | Document;

/**
 * Any node in the DOM tree.
 */
export type AnyNode = ParentNode | ChildNode;

/**
 * This object will be used as the prototype for Nodes when creating a
 * DOM-Level-1-compliant structure.
 */
export abstract class Node {
    /** The type of the node. */
    abstract readonly type: ElementType;

    /** Parent of the node */
    parent: ParentNode | null = null;

    /** Previous sibling */
    prev: ChildNode | null = null;

    /** Next sibling */
    next: ChildNode | null = null;

    /** The start index of the node. Requires `withStartIndices` on the handler to be `true. */
    startIndex: number | null = null;

    /** The end index of the node. Requires `withEndIndices` on the handler to be `true. */
    endIndex: number | null = null;

    /**
     * `parse5` source code location info.
     *
     * Available if parsing with parse5 and location info is enabled.
     */
    declare sourceCodeLocation?: SourceCodeLocation | null;

    // Read-only aliases

    /**
     * [DOM spec](https://dom.spec.whatwg.org/#dom-node-nodetype)-compatible
     * node {@link type}.
     */
    abstract readonly nodeType: number;

    // Read-write aliases for properties

    /**
     * Same as {@link parent}.
     * [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
     */
    get parentNode(): ParentNode | null {
        return this.parent;
    }

    set parentNode(parent: ParentNode | null) {
        this.parent = parent;
    }

    /**
     * Same as {@link prev}.
     * [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
     */
    get previousSibling(): ChildNode | null {
        return this.prev;
    }

    set previousSibling(previous: ChildNode | null) {
        this.prev = previous;
    }

    /**
     * Same as {@link next}.
     * [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
     */
    get nextSibling(): ChildNode | null {
        return this.next;
    }

    set nextSibling(next: ChildNode | null) {
        this.next = next;
    }

    /**
     * Clone this node, and optionally its children.
     * @param shouldRecurse - Clone child nodes as well.
     * @returns A clone of the node.
     */
    cloneNode<T extends Node>(this: T, shouldRecurse = false): T {
        return cloneNode(this, shouldRecurse);
    }
}

/**
 * A node that contains some data.
 */
export abstract class DataNode extends Node {
    data: string;

    /**
     * @param data - The content of the data node
     */
    constructor(data: string) {
        super();
        this.data = data;
    }

    /**
     * Same as {@link data}.
     * [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
     */
    get nodeValue(): string {
        return this.data;
    }

    set nodeValue(data: string) {
        this.data = data;
    }
}

/**
 * Text within the document.
 */
export class Text extends DataNode {
    type: ElementType.Text = ElementType.Text;

    get nodeType(): 3 {
        return 3;
    }
}

/**
 * Comments within the document.
 */
export class Comment extends DataNode {
    type: ElementType.Comment = ElementType.Comment;

    get nodeType(): 8 {
        return 8;
    }
}

/**
 * Processing instructions, including doc types.
 */
export class ProcessingInstruction extends DataNode {
    type: ElementType.Directive = ElementType.Directive;
    name: string;

    /** If this is a doctype, the document type name (parse5 only). */
    "x-name"?: string;
    /** If this is a doctype, the document type public identifier (parse5 only). */
    "x-publicId"?: string;
    /** If this is a doctype, the document type system identifier (parse5 only). */
    "x-systemId"?: string;

    constructor(name: string, data: string) {
        super(data);
        this.name = name;
    }

    override get nodeType(): 1 {
        return 1;
    }
}

/**
 * A node that can have children.
 */
export abstract class NodeWithChildren extends Node {
    children: ChildNode[];

    /**
     * @param children - Children of the node. Only certain node types can have children.
     */
    constructor(children: ChildNode[]) {
        super();
        this.children = children;
    }

    // Aliases
    /** First child of the node. */
    get firstChild(): ChildNode | null {
        return this.children.at(0) ?? null;
    }

    /** Last child of the node. */
    get lastChild(): ChildNode | null {
        return this.children.length > 0
            ? this.children[this.children.length - 1]
            : null;
    }

    /**
     * Same as {@link children}.
     * [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
     */
    get childNodes(): ChildNode[] {
        return this.children;
    }

    set childNodes(children: ChildNode[]) {
        this.children = children;
    }
}

/**
 * CDATA nodes.
 */
export class CDATA extends NodeWithChildren {
    type: ElementType.CDATA = ElementType.CDATA;

    get nodeType(): 4 {
        return 4;
    }
}

/**
 * The root node of the document.
 */
export class Document extends NodeWithChildren {
    type: ElementType.Root = ElementType.Root;

    /** [Document mode](https://dom.spec.whatwg.org/#concept-document-limited-quirks) (parse5 only). */
    declare "x-mode"?: "no-quirks" | "quirks" | "limited-quirks";

    get nodeType(): 9 {
        return 9;
    }
}

/**
 * The description of an individual attribute.
 */
interface Attribute {
    name: string;
    value: string;
    namespace?: string;
    prefix?: string;
}

/**
 * An element within the DOM.
 */
export class Element extends NodeWithChildren {
    name: string;
    attribs: Record<string, string>;
    type: ElementType.Tag | ElementType.Script | ElementType.Style;

    /**
     * `parse5` source code location info, with start & end tags.
     *
     * Available if parsing with parse5 and location info is enabled.
     */
    declare sourceCodeLocation?: TagSourceCodeLocation | null;

    /** Element namespace (parse5 only). */
    namespace?: string;
    /** Element attribute namespaces (parse5 only). */
    "x-attribsNamespace"?: Record<string, string>;
    /** Element attribute namespace-related prefixes (parse5 only). */
    "x-attribsPrefix"?: Record<string, string>;

    /**
     * @param name - Name of the tag, eg. `div`, `span`.
     * @param attribs - Object mapping attribute names to attribute values.
     * @param children - Children of the node.
     * @param type - Node type used for the new node instance.
     */
    // oxlint-disable-next-line max-params -- Callers pass these by position.
    constructor(
        name: string,
        attribs: Record<string, string>,
        children: ChildNode[] = [],
        type:
            | ElementType.Tag
            | ElementType.Script
            // oxlint-disable-next-line no-nested-ternary -- The name decides between three types.
            | ElementType.Style = name === "script"
            ? ElementType.Script
            : name === "style"
              ? ElementType.Style
              : ElementType.Tag,
    ) {
        super(children);
        this.name = name;
        this.attribs = attribs;
        this.type = type;
    }

    get nodeType(): 1 {
        return 1;
    }

    // DOM Level 1 aliases

    /**
     * Same as {@link name}.
     * [DOM spec](https://dom.spec.whatwg.org)-compatible alias.
     */
    get tagName(): string {
        return this.name;
    }

    set tagName(name: string) {
        this.name = name;
    }

    get attributes(): Attribute[] {
        return Object.entries(this.attribs).map(([name, value]) => ({
            name,
            value,
            namespace: this["x-attribsNamespace"]?.[name],
            prefix: this["x-attribsPrefix"]?.[name],
        }));
    }
}

/**
 * Checks if `node` is an element node.
 * @param node - Node to check.
 * @returns `true` if the node is an element node.
 */
export function isTag(node: Node): node is Element {
    return isTagRaw(node);
}

/**
 * Checks if `node` is a CDATA node.
 * @param node - Node to check.
 * @returns `true` if the node is a CDATA node.
 */
export function isCDATA(node: Node): node is CDATA {
    return node.type === ElementType.CDATA;
}

/**
 * Checks if `node` is a text node.
 * @param node - Node to check.
 * @returns `true` if the node is a text node.
 */
export function isText(node: Node): node is Text {
    return node.type === ElementType.Text;
}

/**
 * Checks if `node` is a comment node.
 * @param node - Node to check.
 * @returns `true` if the node is a comment node.
 */
export function isComment(node: Node): node is Comment {
    return node.type === ElementType.Comment;
}

/**
 * Checks if `node` is a directive node.
 * @param node - Node to check.
 * @returns `true` if the node is a directive node.
 */
export function isDirective(node: Node): node is ProcessingInstruction {
    return node.type === ElementType.Directive;
}

/**
 * Checks if `node` is a document node.
 * @param node - Node to check.
 * @returns `true` if the node is a document node.
 */
export function isDocument(node: Node): node is Document {
    return node.type === ElementType.Root;
}

/**
 * Checks if `node` has children.
 * @param node - Node to check.
 * @returns `true` if the node has children.
 */
export function hasChildren(node: Node): node is ParentNode {
    return Object.hasOwn(node, "children");
}

/**
 * Clone a node, and optionally its children.
 *
 * The cloned child lists are plain arrays, also where the original lists
 * are `Array` subclasses.
 * @param node - Node to clone.
 * @param shouldRecurse - Clone child nodes as well.
 * @returns A clone of the node.
 */
export function cloneNode<T extends Node>(node: T, shouldRecurse = false): T {
    // Below the native depth budget, parents wait on the explicit stack.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The public API returns T, but the implementation constructs clones by built-in node kind.
    return copy(node, shouldRecurse ? 32 : 0) as Node as T;
}

// The parse5 adapter uses null-prototype maps so names like "constructor" are absent until set.
function copyAttributes(
    attributes: Record<string, string>,
): Record<string, string> {
    const result = { ...attributes };
    if (Object.getPrototypeOf(attributes) === null) {
        Object.setPrototypeOf(result, null);
    }
    return result;
}

function copy(node: Node, depth: number): ChildNode {
    // oxlint-disable-next-line init-declarations -- The branches below assign the copy.
    let result: ChildNode;

    if (isText(node)) {
        result = new Text(node.data);
    } else if (isComment(node)) {
        result = new Comment(node.data);
    } else if (isTag(node)) {
        const children = depth ? cloneChildren(node.children, depth) : [];
        const clone = new Element(
            node.name,
            copyAttributes(node.attribs),
            children,
            node.type,
        );
        for (const child of children) {
            child.parent = clone;
        }

        if (node.namespace != null) {
            clone.namespace = node.namespace;
        }
        if (node["x-attribsNamespace"]) {
            clone["x-attribsNamespace"] = copyAttributes(
                node["x-attribsNamespace"],
            );
        }
        if (node["x-attribsPrefix"]) {
            clone["x-attribsPrefix"] = copyAttributes(node["x-attribsPrefix"]);
        }

        result = clone;
    } else {
        result = copyOther(node, depth);
    }

    result.startIndex = node.startIndex;
    result.endIndex = node.endIndex;

    if (node.sourceCodeLocation != null) {
        result.sourceCodeLocation = node.sourceCodeLocation;
    }

    return result;
}

// The rarer node types, kept out of `copy` so that it stays small.
function copyOther(node: Node, depth: number): ChildNode {
    if (isCDATA(node)) {
        const children = depth ? cloneChildren(node.children, depth) : [];
        const clone = new CDATA(children);
        for (const child of children) {
            child.parent = clone;
        }
        return clone;
    }
    if (isDocument(node)) {
        const children = depth ? cloneChildren(node.children, depth) : [];
        const clone = new Document(children);
        for (const child of children) {
            child.parent = clone;
        }

        if (node["x-mode"]) {
            clone["x-mode"] = node["x-mode"];
        }

        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Documents share the clone path of child nodes.
        return clone as Node as ChildNode;
    }
    if (isDirective(node)) {
        const instruction = new ProcessingInstruction(node.name, node.data);

        if (node["x-name"] != null) {
            instruction["x-name"] = node["x-name"];
            instruction["x-publicId"] = node["x-publicId"];
            instruction["x-systemId"] = node["x-systemId"];
        }

        return instruction;
    }
    throw new Error(`Not implemented yet: ${node.type}`);
}

interface CloneFrame {
    node: ParentNode;
    children: ChildNode[];
    clones: ChildNode[];
    index: number;
}

// A frame for a parent with children; other nodes are copied right away.
function suspend(node: Node): CloneFrame | ChildNode {
    if (!(isTag(node) || isCDATA(node) || isDocument(node))) {
        return copy(node, 0);
    }
    const { children } = node;
    const { length } = children;
    if (length === 0) return copy(node, 0);
    return {
        node,
        children,
        // oxlint-disable-next-line unicorn/no-new-array -- keep the list length at entry
        clones: new Array<ChildNode>(length),
        index: 0,
    };
}

function cloneOnStack(node: Node): ChildNode {
    const stack: CloneFrame[] = [];
    let current = suspend(node);
    while ("clones" in current || stack.length > 0) {
        if ("clones" in current) {
            stack.push(current);
        } else {
            const frame = stack[stack.length - 1];
            frame.clones[frame.index - 1] = current;
        }
        const frame = stack[stack.length - 1];
        while (
            frame.index < frame.clones.length &&
            !Reflect.has(frame.children, frame.index)
        ) {
            frame.index++;
        }
        if (frame.index < frame.clones.length) {
            current = suspend(frame.children[frame.index++]);
        } else {
            stack.pop();
            linkSiblings(frame.clones);
            // As with recursion, the parent is read after its descendants.
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Frames are created only for parent nodes.
            const clone = copy(frame.node, 0) as ParentNode;
            clone.children = frame.clones;
            for (const child of frame.clones) {
                child.parent = clone;
            }
            current = clone as ChildNode;
        }
    }
    return current;
}

function cloneChildren(children: ChildNode[], depth: number): ChildNode[] {
    const { length } = children;
    if (length === 0) return [];
    if (length === 1) {
        return 0 in children
            ? [cloneChild(children[0], depth)]
            : // oxlint-disable-next-line unicorn/no-new-array -- keep the missing child as a hole
              new Array<ChildNode>(1);
    }
    // oxlint-disable-next-line unicorn/no-new-array -- keep the list length at entry
    const clones = new Array<ChildNode>(length);
    for (let index = 0; index < clones.length; index++) {
        // Like `map`, include inherited indices.
        if (index in children) {
            clones[index] = cloneChild(children[index], depth);
        }
    }
    linkSiblings(clones);
    return clones;
}

function linkSiblings(children: ChildNode[]): void {
    for (let index = 1; index < children.length; index++) {
        children[index].prev = children[index - 1];
        children[index - 1].next = children[index];
    }
}

function cloneChild(node: ChildNode, depth: number): ChildNode {
    return depth === 1 ? cloneOnStack(node) : copy(node, depth - 1);
}

export declare const PACKAGE_NAME: string;
export declare const PACKAGE_VERSION: string;
export declare const TOOL_DEFINITIONS: ReadonlyArray<Record<string, unknown>>;
export declare const MCP_PROMPTS: ReadonlyArray<Record<string, unknown>>;
export declare function handleJsonRpcMessage(msg: Record<string, unknown>): Promise<Record<string, unknown> | null>;
export declare function startMcpStdioServer(): void;

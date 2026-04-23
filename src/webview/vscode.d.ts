/**
 * Global function injected by VS Code into every webview context.
 * Must be called exactly once per webview page load.
 * NOT available in the extension host — webview bundle only.
 */
declare function acquireVsCodeApi(): {
  postMessage(message: unknown): void;
  getState<T = unknown>(): T | undefined;
  setState<T>(state: T): void;
};

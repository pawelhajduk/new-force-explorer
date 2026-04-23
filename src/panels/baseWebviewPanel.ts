import * as vscode from 'vscode';
import { WebviewBridge } from '../webview/webviewBridge';
import { HostMessage, WebviewMessage } from '../webview/protocol';
import { channelService } from '../services/channelService';

/**
 * Abstract base class for all Force Explorer webview panels.
 *
 * Responsibilities (per D-05, D-06):
 * - Singleton registry: at most one panel per subclass type
 * - Panel creation with correct CSP, nonce, localResourceRoots
 * - WebviewBridge wiring (pre-DOM message queue)
 * - Idempotent dispose lifecycle
 *
 * Subclasses implement: getTitle(), getPanelType(), onMessage()
 *
 * Singleton pattern for subclasses:
 *   static open(context: vscode.ExtensionContext): MyPanel {
 *     const existing = BaseWebviewPanel._registry.get(PANEL_TYPE);
 *     if (existing) {
 *       existing._panel.reveal(vscode.ViewColumn.Beside);
 *       return existing as MyPanel;
 *     }
 *     const instance = new MyPanel(context);
 *     BaseWebviewPanel._registry.set(PANEL_TYPE, instance);
 *     return instance;
 *   }
 *
 * IMPORTANT: _initialize() MUST be called in the subclass constructor before
 * any access to _panel or _bridge. Failure to call _initialize() will cause
 * runtime errors on _panel! access.
 */
export abstract class BaseWebviewPanel {
  /**
   * Singleton registry: panelType → instance.
   * Protected so subclass open() methods can check BEFORE constructing.
   * Check registry first — never construct then discard (prevents orphaned panels).
   */
  protected static readonly _registry = new Map<string, BaseWebviewPanel>();

  /**
   * Non-null assertion: _panel is assigned in _initialize().
   * Subclass constructor MUST call _initialize() before _panel is accessed.
   */
  protected _panel!: vscode.WebviewPanel;
  protected _bridge!: WebviewBridge;
  protected readonly _disposables: vscode.Disposable[] = [];

  /** Guard against double-dispose (VSCode fires onDidDispose after panel.dispose()). */
  private _isDisposed = false;

  /**
   * Initialize the webview panel. Called by subclass constructors after
   * setting up their own state, passing the extension context.
   *
   * MUST be called exactly once in the subclass constructor.
   */
  protected _initialize(context: vscode.ExtensionContext): void {
    const nonce = this._getNonce();
    this._panel = vscode.window.createWebviewPanel(
      this.getPanelType(),
      this.getTitle(),
      vscode.ViewColumn.Beside,   // D-07
      {
        enableScripts: true,
        retainContextWhenHidden: false,  // No memory tax; re-send data on reveal
        localResourceRoots: [
          vscode.Uri.joinPath(context.extensionUri, 'dist')  // Only dist/ allowed
        ]
      }
    );

    this._bridge = new WebviewBridge(this._panel, (msg: WebviewMessage) => {
      this.onMessage(msg);
    });

    this._panel.webview.html = this._getWebviewContent(
      this._panel.webview,
      context,
      nonce
    );

    // Remove from registry when panel is closed by user
    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

    channelService.log(`${this.constructor.name}: panel opened`);
  }

  /** Generate a CSP nonce using Node.js crypto (host-side only). */
  private _getNonce(): string {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('crypto').randomBytes(16).toString('base64');
  }

  /**
   * Build the webview HTML with CSP nonce (per Pattern 1 in RESEARCH.md).
   * All colors use var(--vscode-*) CSS variables — no hardcoded hex/rgb (UI-01).
   */
  protected _getWebviewContent(
    webview: vscode.Webview,
    context: vscode.ExtensionContext,
    nonce: string
  ): string {
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(context.extensionUri, 'dist', 'webview.js')
    );

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none';
             script-src 'nonce-${nonce}';
             style-src 'nonce-${nonce}';">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${this.getTitle()}</title>
  <style nonce="${nonce}">
    /* All colors via VSCode CSS variables — no hardcoded values (UI-01) */
    *, *::before, *::after { box-sizing: border-box; }
    body {
      color: var(--vscode-editor-foreground);
      background: var(--vscode-editor-background);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      line-height: 1.5;
      margin: 0;
      padding: 24px 16px 16px;
    }
    input[type="text"] {
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border: 1px solid var(--vscode-input-border);
      padding: 4px 8px;
      width: 100%;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
    }
    input[type="text"]:focus {
      outline: 1px solid var(--vscode-focusBorder);
    }
    table {
      border-collapse: collapse;
      width: 100%;
    }
    th {
      background: var(--vscode-list-activeSelectionBackground);
      color: var(--vscode-list-activeSelectionForeground);
      text-align: left;
      padding: 4px 8px;
      font-weight: 600;
    }
    td {
      padding: 4px 8px;
      border-bottom: 1px solid var(--vscode-list-hoverBackground);
    }
    tr:nth-child(even) td { background: var(--vscode-list-hoverBackground); }
    tr:hover td { background: var(--vscode-list-hoverBackground); }
    .section-block {
      background: var(--vscode-sideBar-background);
      padding: 16px;
      margin-bottom: 16px;
    }
    .text-link {
      color: var(--vscode-textLink-foreground);
      background: none;
      border: none;
      cursor: pointer;
      padding: 0;
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      text-decoration: underline;
    }
    .error-text { color: var(--vscode-errorForeground); }
    .bool-true { color: var(--vscode-charts-green); }
    .bool-false { color: var(--vscode-charts-red); }
    .sort-indicator { color: var(--vscode-textLink-foreground); }
    .state-message { text-align: center; padding: 32px 16px; }
    pre {
      overflow-x: auto;
      padding: 8px;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      font-family: var(--vscode-editor-font-family);
      font-size: var(--vscode-editor-font-size);
    }
  </style>
</head>
<body data-panel="${this.getPanelType()}">
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }

  /** Send a message to the webview via the bridge. */
  protected _send(msg: HostMessage): void {
    this._bridge.send(msg);
  }

  /**
   * Idempotent dispose. Safe to call multiple times.
   * VSCode fires onDidDispose after _panel.dispose() — the _isDisposed guard
   * prevents double-dispose of bridge and disposables.
   */
  dispose(): void {
    if (this._isDisposed) { return; }
    this._isDisposed = true;
    BaseWebviewPanel._registry.delete(this.getPanelType());
    this._bridge.dispose();
    this._panel.dispose();
    this._disposables.forEach(d => d.dispose());
    this._disposables.length = 0;
    channelService.log(`${this.constructor.name}: panel disposed`);
  }

  /** Subclass must return the panel title (used in tab bar). */
  abstract getTitle(): string;

  /**
   * Subclass must return the panel type identifier.
   * Must match the value used in data-panel HTML attribute and webview routing.
   */
  abstract getPanelType(): string;

  /** Subclass handles incoming WebviewMessages. */
  abstract onMessage(msg: WebviewMessage): void;
}

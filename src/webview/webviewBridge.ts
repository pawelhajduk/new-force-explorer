import * as vscode from 'vscode';
import { HostMessage, WebviewMessage } from './protocol';
import { channelService } from '../services/channelService';

/**
 * Manages the message channel between the extension host and a webview.
 *
 * Pre-DOM queue: Messages sent via send() before the webview signals ready
 * are queued and flushed when { type: 'ready' } is received. This prevents
 * silent message drops caused by the 100–500ms webview parse/init delay.
 *
 * Per D-02: Queue is on the HOST side.
 */
export class WebviewBridge {
  private _isReady = false;
  private _queue: HostMessage[] = [];
  private readonly _panel: vscode.WebviewPanel;
  private readonly _disposables: vscode.Disposable[] = [];

  constructor(
    panel: vscode.WebviewPanel,
    onMessage: (msg: WebviewMessage) => void
  ) {
    this._panel = panel;
    this._disposables.push(
      panel.webview.onDidReceiveMessage((raw: WebviewMessage) => {
        if (raw.type === 'ready') {
          this._isReady = true;
          channelService.log(`WebviewBridge: flushing ${this._queue.length} queued message(s)`);
          this._queue.forEach(m => panel.webview.postMessage(m));
          this._queue = [];
        }
        onMessage(raw);
      })
    );
  }

  /**
   * Send a message to the webview.
   * If the webview has not yet sent 'ready', the message is queued.
   */
  send(msg: HostMessage): void {
    if (this._isReady) {
      this._panel.webview.postMessage(msg);
    } else {
      this._queue.push(msg);
    }
  }

  dispose(): void {
    this._disposables.forEach(d => d.dispose());
    this._disposables.length = 0;
  }
}

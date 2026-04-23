import { SObjectDescribeResult } from '../models/schemaModel';

/**
 * Messages sent FROM the extension host TO the webview.
 * Extension host calls bridge.send(msg: HostMessage).
 * Webview receives via window.addEventListener('message', e => e.data as HostMessage).
 */
export type HostMessage =
  | { type: 'setData'; sobjectName: string; describe: SObjectDescribeResult }
  | { type: 'loading'; loading: boolean };

/**
 * Messages sent FROM the webview TO the extension host.
 * Webview calls vscode.postMessage(msg: WebviewMessage).
 * Host receives via panel.webview.onDidReceiveMessage.
 */
export type WebviewMessage =
  | { type: 'ready' };

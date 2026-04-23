import * as vscode from 'vscode';
import { BaseWebviewPanel } from './baseWebviewPanel';
import { WebviewMessage, HostMessage } from '../webview/protocol';
import { SObjectDescribeResult } from '../models/schemaModel';
import { channelService } from '../services/channelService';

const PANEL_TYPE = 'sobjectInspector';

/**
 * Extension-host controller for the SObject Inspector webview panel.
 *
 * Per D-10: Shows object metadata (collapsed by default) and a filterable
 * fields table (API Name, Label, Type, Required).
 * Per D-11: This is the first concrete panel, proving the base infrastructure.
 * Per D-07: Opens in ViewColumn.Beside.
 */
export class SObjectInspectorPanel extends BaseWebviewPanel {
  private _sobjectName: string = '';

  private constructor(private readonly _context: vscode.ExtensionContext) {
    super();
    this._initialize(_context);
  }

  /**
   * Open a new inspector panel or reveal the existing one (D-06).
   *
   * Registry is checked BEFORE constructing to prevent creating a VSCode
   * WebviewPanel resource that would immediately be discarded (orphaned panel).
   *
   * Returns the panel instance so the caller can immediately call setData().
   */
  static open(context: vscode.ExtensionContext): SObjectInspectorPanel {
    const existing = BaseWebviewPanel._registry.get(PANEL_TYPE) as SObjectInspectorPanel | undefined;
    if (existing) {
      existing._panel.reveal(vscode.ViewColumn.Beside);
      return existing;
    }
    const instance = new SObjectInspectorPanel(context);
    BaseWebviewPanel._registry.set(PANEL_TYPE, instance);
    return instance;
  }

  getTitle(): string {
    return this._sobjectName
      ? `${this._sobjectName} — Inspector`
      : 'SObject Inspector';
  }

  getPanelType(): string {
    return PANEL_TYPE;
  }

  onMessage(msg: WebviewMessage): void {
    switch (msg.type) {
      case 'ready':
        // Bridge already handled flush; nothing additional required here.
        break;
    }
  }

  /**
   * Send SObject describe data to the webview.
   * Safe to call immediately after open() — bridge queues if webview not ready yet.
   */
  setData(sobjectName: string, describe: SObjectDescribeResult): void {
    this._sobjectName = sobjectName;
    this._panel.title = this.getTitle();
    this._send({ type: 'loading', loading: true } satisfies HostMessage);
    this._send({ type: 'setData', sobjectName, describe } satisfies HostMessage);
    this._send({ type: 'loading', loading: false } satisfies HostMessage);
    channelService.log(`SObjectInspectorPanel: data set for ${sobjectName}`);
  }
}

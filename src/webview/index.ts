/**
 * Webview bundle entry point.
 *
 * Compiled by webpack (target: 'web') into dist/webview.js.
 * Loaded by the webview HTML via <script nonce="..." src="...webview.js">.
 *
 * Reads document.body.dataset.panel to determine which panel is active,
 * then initializes the appropriate view class.
 *
 * IMPORTANT: This file runs in browser context — no Node.js, no vscode module.
 */
import { SObjectInspectorView } from './panels/sobjectInspectorView';

document.addEventListener('DOMContentLoaded', () => {
  const panelType = document.body.dataset.panel;

  switch (panelType) {
    case 'sobjectInspector':
      new SObjectInspectorView().init();
      break;
    default:
      console.warn(`[Force Explorer Webview] Unknown panel type: ${panelType}`);
  }
});

import * as vscode from 'vscode';
import { BrowserNode } from '../models/treeNodes';
import { FieldDescribe } from '../models/schemaModel';
import { SchemaProvider } from '../providers/schemaProvider';

export function registerSchemaCommands(
  context: vscode.ExtensionContext,
  schemaProvider: SchemaProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('forceExplorer.refreshSchema', () => {
      schemaProvider.refresh();
    }),

    vscode.commands.registerCommand('forceExplorer.copyApiName', async (node: BrowserNode) => {
      if (!node) {
        return;
      }
      let apiName: string;
      if (node.kind === 'field') {
        apiName = (node.data as FieldDescribe).name;
      } else {
        apiName = String(node.label ?? '');
      }
      await vscode.env.clipboard.writeText(apiName);
      vscode.window.showInformationMessage(`Copied: ${apiName}`);
    })
  );
}

import * as vscode from 'vscode';
import { registerDataCommands, registerMetadataCommands, registerOrgCommands, registerSchemaCommands } from './commands';
import { orgService } from './org/orgService';
import { DataProvider } from './providers/dataProvider';
import { MetadataProvider } from './providers/metadataProvider';
import { SchemaProvider } from './providers/schemaProvider';
import { ToolingProvider } from './providers/toolingProvider';
import { channelService } from './services/channelService';

let statusBarItem: vscode.StatusBarItem;

export function activate(context: vscode.ExtensionContext): void {
  orgService.init(context);

  const schemaProvider = new SchemaProvider();
  const metadataProvider = new MetadataProvider();
  const dataProvider = new DataProvider();
  const toolingProvider = new ToolingProvider();

  context.subscriptions.push(
    vscode.window.createTreeView('forceExplorer.schema', {
      treeDataProvider: schemaProvider,
      showCollapseAll: true
    }),
    vscode.window.createTreeView('forceExplorer.metadata', {
      treeDataProvider: metadataProvider,
      showCollapseAll: true
    }),
    vscode.window.createTreeView('forceExplorer.data', {
      treeDataProvider: dataProvider,
      showCollapseAll: true
    }),
    vscode.window.createTreeView('forceExplorer.tooling', {
      treeDataProvider: toolingProvider,
      showCollapseAll: true
    })
  );

  registerOrgCommands(context, schemaProvider, metadataProvider, dataProvider, toolingProvider);
  registerSchemaCommands(context, schemaProvider);
  registerMetadataCommands(context, metadataProvider);
  registerDataCommands(context, dataProvider, toolingProvider);

  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.command = 'forceExplorer.setActiveOrg';
  statusBarItem.tooltip = 'Force Explorer: click to switch org';
  context.subscriptions.push(statusBarItem);
  updateStatusBar();

  // Refresh status bar when active org changes (triggered by setActiveOrg command)
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('forceExplorer.defaultOrg')) {
        updateStatusBar();
      }
    })
  );

  channelService.log('Force Explorer activated');
}

export function deactivate(): void {
  channelService.dispose();
}

function updateStatusBar(): void {
  const org = orgService.getActiveOrg();
  if (org) {
    statusBarItem.text = `$(cloud) ${org}`;
    statusBarItem.show();
  } else {
    statusBarItem.text = '$(cloud) No org';
    statusBarItem.show();
  }
}

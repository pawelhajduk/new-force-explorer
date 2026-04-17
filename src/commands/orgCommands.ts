import * as vscode from 'vscode';
import { orgService } from '../org/orgService';
import { cacheService } from '../services/cacheService';
import { SchemaProvider } from '../providers/schemaProvider';
import { MetadataProvider } from '../providers/metadataProvider';
import { DataProvider } from '../providers/dataProvider';
import { ToolingProvider } from '../providers/toolingProvider';

export function registerOrgCommands(
  context: vscode.ExtensionContext,
  schemaProvider: SchemaProvider,
  metadataProvider: MetadataProvider,
  dataProvider: DataProvider,
  toolingProvider: ToolingProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('forceExplorer.setActiveOrg', async () => {
      const alias = await orgService.promptAndSetActiveOrg();
      if (alias) {
        cacheService.invalidateAll();
        schemaProvider.refresh();
        metadataProvider.refresh();
        dataProvider.refresh();
        toolingProvider.refresh();
        vscode.window.showInformationMessage(`Force Explorer: active org set to "${alias}"`);
      }
    })
  );
}

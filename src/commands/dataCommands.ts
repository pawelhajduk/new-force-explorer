import * as vscode from 'vscode';
import { DataProvider } from '../providers/dataProvider';
import { ToolingProvider } from '../providers/toolingProvider';

export function registerDataCommands(
  context: vscode.ExtensionContext,
  dataProvider: DataProvider,
  toolingProvider: ToolingProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('forceExplorer.refreshData', () => {
      dataProvider.refresh();
    }),

    vscode.commands.registerCommand('forceExplorer.refreshTooling', () => {
      toolingProvider.refresh();
    }),

    vscode.commands.registerCommand('forceExplorer.runSoqlQuery', async () => {
      const soql = await vscode.window.showInputBox({
        prompt: 'Enter SOQL query',
        placeHolder: 'SELECT Id, Name FROM Account LIMIT 10',
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim().toUpperCase().startsWith('SELECT') ? undefined : 'Must be a SELECT statement')
      });
      if (soql) {
        await dataProvider.runQuery(soql.trim());
      }
    }),

    vscode.commands.registerCommand('forceExplorer.runToolingQuery', async () => {
      const soql = await vscode.window.showInputBox({
        prompt: 'Enter Tooling API SOQL query',
        placeHolder: 'SELECT Id, Name FROM ApexClass LIMIT 10',
        ignoreFocusOut: true,
        validateInput: (v) => (v.trim().toUpperCase().startsWith('SELECT') ? undefined : 'Must be a SELECT statement')
      });
      if (soql) {
        await toolingProvider.runQuery(soql.trim());
      }
    }),

    vscode.commands.registerCommand('forceExplorer.runToolingPreset', async (soql: string) => {
      if (soql) {
        await toolingProvider.runQuery(soql);
      }
    })
  );
}

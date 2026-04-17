import * as vscode from 'vscode';
import { SfCommandBuilder } from '../cli/commandBuilder';
import { executeSfCommand } from '../cli/commandExecutor';
import { BrowserNode, errorNode, noOrgNode } from '../models/treeNodes';
import { orgService } from '../org/orgService';
import { channelService } from '../services/channelService';

interface SoqlQueryResult {
  records: Record<string, unknown>[];
  totalSize: number;
  done: boolean;
}

export class DataProvider implements vscode.TreeDataProvider<BrowserNode> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<BrowserNode | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private lastQuery: string | undefined;
  private lastResults: BrowserNode[] = [];

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  async runQuery(soql: string): Promise<void> {
    const org = orgService.getActiveOrg();
    if (!org) {
      vscode.window.showErrorMessage('No active org. Use "Force Explorer: Set Active Org" first.');
      return;
    }

    this.lastQuery = soql;
    this.lastResults = [];
    this._onDidChangeTreeData.fire();

    try {
      const args = new SfCommandBuilder()
        .withArg('data').withArg('query')
        .withFlag('--query', soql)
        .withTargetOrg(org)
        .withJson()
        .build();
      channelService.log(`Running SOQL: ${soql}`);

      await vscode.window.withProgress(
        { location: { viewId: 'forceExplorer.data' }, title: 'Running SOQL query…' },
        async () => {
          const result = await executeSfCommand<SoqlQueryResult>(args);
          this.lastResults = this.buildResultNodes(result);
          this._onDidChangeTreeData.fire();
        }
      );
    } catch (err) {
      channelService.logError('SOQL query failed', err);
      this.lastResults = [errorNode(err instanceof Error ? err.message : String(err))];
      this._onDidChangeTreeData.fire();
    }
  }

  getTreeItem(element: BrowserNode): vscode.TreeItem {
    return element;
  }

  getChildren(element?: BrowserNode): BrowserNode[] {
    if (!element) {
      return this.getRoots();
    }
    if (element.kind === 'dataRoot') {
      return this.lastResults;
    }
    if (element.kind === 'dataRow') {
      return (element.children ?? []);
    }
    return [];
  }

  private getRoots(): BrowserNode[] {
    const org = orgService.getActiveOrg();
    if (!org) {
      return [noOrgNode()];
    }

    const root = new BrowserNode(
      this.lastQuery ? `Results: ${this.lastQuery}` : 'No query yet — click ▶ to run SOQL',
      'dataRoot',
      this.lastResults.length > 0 ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None
    );
    root.iconPath = new vscode.ThemeIcon('database');
    root.command = this.lastQuery
      ? undefined
      : { command: 'forceExplorer.runSoqlQuery', title: 'Run SOQL Query' };
    return [root];
  }

  private buildResultNodes(result: SoqlQueryResult): BrowserNode[] {
    const header = new BrowserNode(
      `${result.totalSize} record${result.totalSize !== 1 ? 's' : ''}${result.done ? '' : ' (truncated)'}`,
      'dataRow',
      vscode.TreeItemCollapsibleState.None
    );
    header.iconPath = new vscode.ThemeIcon('info');

    const rows = result.records.map((record, i) => {
      const id = String(record['Id'] ?? record['id'] ?? `row ${i + 1}`);
      const name = String(record['Name'] ?? record['name'] ?? '');
      const rowNode = new BrowserNode(
        name ? `${id} — ${name}` : id,
        'dataRow',
        vscode.TreeItemCollapsibleState.Collapsed
      );
      rowNode.iconPath = new vscode.ThemeIcon('record');

      rowNode.children = Object.entries(record)
        .filter(([k]) => k !== 'attributes')
        .map(([k, v]) => {
          const cell = new BrowserNode(k, 'dataCell', vscode.TreeItemCollapsibleState.None, v);
          cell.description = String(v ?? '');
          cell.tooltip = `${k}: ${String(v ?? '')}`;
          cell.iconPath = new vscode.ThemeIcon('symbol-key');
          return cell;
        });

      return rowNode;
    });

    return [header, ...rows];
  }
}

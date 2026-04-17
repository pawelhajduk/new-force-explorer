import * as vscode from 'vscode';
import { SfCommandBuilder } from '../cli/commandBuilder';
import { executeSfCommand } from '../cli/commandExecutor';
import { BrowserNode, errorNode, noOrgNode } from '../models/treeNodes';
import { orgService } from '../org/orgService';
import { channelService } from '../services/channelService';

interface ToolingQueryResult {
  records: Record<string, unknown>[];
  totalSize: number;
  done: boolean;
}

const PRESET_QUERIES: { label: string; soql: string; icon: string }[] = [
  {
    label: 'Apex Classes',
    soql: 'SELECT Id, Name, Status, LengthWithoutComments, LastModifiedDate FROM ApexClass ORDER BY Name',
    icon: 'symbol-method'
  },
  {
    label: 'Apex Triggers',
    soql: 'SELECT Id, Name, TableEnumOrId, Status FROM ApexTrigger ORDER BY Name',
    icon: 'zap'
  },
  {
    label: 'Debug Logs',
    soql: 'SELECT Id, LogUser.Name, Operation, Status, LogLength, StartTime FROM ApexLog ORDER BY StartTime DESC LIMIT 50',
    icon: 'output'
  },
  {
    label: 'Code Coverage',
    soql: 'SELECT ApexClassOrTrigger.Name, NumLinesCovered, NumLinesUncovered FROM ApexCodeCoverageAggregate ORDER BY ApexClassOrTrigger.Name',
    icon: 'testing-covered-icon'
  }
];

export class ToolingProvider implements vscode.TreeDataProvider<BrowserNode> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<BrowserNode | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private lastQuery: string | undefined;
  private lastResults: BrowserNode[] = [];

  refresh(): void {
    this.lastQuery = undefined;
    this.lastResults = [];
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
        .withArg('--use-tooling-api')
        .withTargetOrg(org)
        .withJson()
        .build();
      channelService.log(`Running Tooling query: ${soql}`);

      await vscode.window.withProgress(
        { location: { viewId: 'forceExplorer.tooling' }, title: 'Running Tooling query…' },
        async () => {
          const result = await executeSfCommand<ToolingQueryResult>(args);
          this.lastResults = this.buildResultNodes(result);
          this._onDidChangeTreeData.fire();
        }
      );
    } catch (err) {
      channelService.logError('Tooling query failed', err);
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
    if (element.kind === 'toolingRoot') {
      return this.getPresets();
    }
    if (element.kind === 'toolingRow') {
      return element.children ?? [];
    }
    return [];
  }

  private getRoots(): BrowserNode[] {
    const org = orgService.getActiveOrg();
    if (!org) {
      return [noOrgNode()];
    }

    if (this.lastQuery) {
      const resultsRoot = new BrowserNode(
        `Results: ${this.lastQuery}`,
        'toolingRoot',
        vscode.TreeItemCollapsibleState.Expanded
      );
      resultsRoot.iconPath = new vscode.ThemeIcon('database');
      resultsRoot.children = this.lastResults;
      return [resultsRoot];
    }

    const presetsRoot = new BrowserNode(
      `Tooling API (${org})`,
      'toolingRoot',
      vscode.TreeItemCollapsibleState.Expanded
    );
    presetsRoot.iconPath = new vscode.ThemeIcon('tools');
    return [presetsRoot];
  }

  private getPresets(): BrowserNode[] {
    return PRESET_QUERIES.map((q) => {
      const node = new BrowserNode(q.label, 'toolingRow', vscode.TreeItemCollapsibleState.None);
      node.iconPath = new vscode.ThemeIcon(q.icon);
      node.tooltip = q.soql;
      node.command = {
        command: 'forceExplorer.runToolingPreset',
        title: q.label,
        arguments: [q.soql]
      };
      return node;
    });
  }

  private buildResultNodes(result: ToolingQueryResult): BrowserNode[] {
    const header = new BrowserNode(
      `${result.totalSize} record${result.totalSize !== 1 ? 's' : ''}`,
      'toolingRow',
      vscode.TreeItemCollapsibleState.None
    );
    header.iconPath = new vscode.ThemeIcon('info');

    const rows = result.records.map((record, i) => {
      const id = String(record['Id'] ?? record['id'] ?? `row ${i + 1}`);
      const name = String(record['Name'] ?? record['name'] ?? '');
      const rowNode = new BrowserNode(
        name ? `${id} — ${name}` : id,
        'toolingRow',
        vscode.TreeItemCollapsibleState.Collapsed
      );
      rowNode.iconPath = new vscode.ThemeIcon('record');

      rowNode.children = Object.entries(record)
        .filter(([k]) => k !== 'attributes')
        .map(([k, v]) => {
          const val = typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '');
          const cell = new BrowserNode(k, 'toolingCell', vscode.TreeItemCollapsibleState.None);
          cell.description = val;
          cell.tooltip = `${k}: ${val}`;
          cell.iconPath = new vscode.ThemeIcon('symbol-key');
          return cell;
        });

      return rowNode;
    });

    return [header, ...rows];
  }
}

import * as vscode from 'vscode';
import { SfCommandBuilder } from '../cli/commandBuilder';
import { executeSfCommand } from '../cli/commandExecutor';
import { SObjectDescribeResult, SObjectListResult } from '../models/schemaModel';
import { BrowserNode, NodeKind, errorNode, loadingNode, noOrgNode } from '../models/treeNodes';
import { orgService } from '../org/orgService';
import { cacheService } from '../services/cacheService';
import { channelService } from '../services/channelService';

function schemaCacheTtlMs(): number {
  return vscode.workspace.getConfiguration('forceExplorer').get<number>('schemaCacheTtlSeconds', 300) * 1000;
}

export class SchemaProvider implements vscode.TreeDataProvider<BrowserNode> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<BrowserNode | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  refresh(): void {
    const org = orgService.getActiveOrg();
    if (org) {
      cacheService.invalidatePrefix(`schema:${org}`);
    }
    this._onDidChangeTreeData.fire();
  }

  getTreeItem(element: BrowserNode): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: BrowserNode): Promise<BrowserNode[]> {
    if (!element) {
      return this.getRoots();
    }
    switch (element.kind) {
      case 'sobjectRoot': return this.getSObjects();
      case 'sobject': return this.getSObjectGroups(element);
      case 'fieldGroup': return this.getFields(element);
      case 'childRelGroup': return this.getChildRels(element);
      default: return [];
    }
  }

  private getRoots(): BrowserNode[] {
    const org = orgService.getActiveOrg();
    if (!org) {
      return [noOrgNode()];
    }
    const root = new BrowserNode(
      `SObjects (${org})`,
      'sobjectRoot',
      vscode.TreeItemCollapsibleState.Collapsed
    );
    root.iconPath = new vscode.ThemeIcon('database');
    return [root];
  }

  private async getSObjects(): Promise<BrowserNode[]> {
    const org = orgService.getActiveOrg()!;
    const cacheKey = `schema:${org}:sobjects`;
    const cached = cacheService.get<string[]>(cacheKey);

    let names: string[];
    if (cached) {
      names = cached;
    } else {
      try {
        const args = new SfCommandBuilder()
          .withArg('sobject').withArg('list')
          .withTargetOrg(org)
          .withJson()
          .build();
        channelService.log(`Fetching SObject list for ${org}`);
        const result = await executeSfCommand<SObjectListResult>(args);
        names = result.sobjects.sort((a, b) => a.localeCompare(b));
        cacheService.set(cacheKey, names, schemaCacheTtlMs());
      } catch (err) {
        channelService.logError('Failed to fetch SObject list', err);
        return [errorNode(err instanceof Error ? err.message : String(err))];
      }
    }

    return names.map((name) => {
      const node = new BrowserNode(name, 'sobject', vscode.TreeItemCollapsibleState.None, { org, name });
      node.command = {
        command: 'forceExplorer.openObjectInspector',
        title: 'Open Object Inspector',
        arguments: [{ org, name }]
      };
      node.iconPath = new vscode.ThemeIcon('symbol-class');
      node.description = name.endsWith('__c') ? 'custom' : undefined;
      return node;
    });
  }

  private async getSObjectGroups(parent: BrowserNode): Promise<BrowserNode[]> {
    const { org, name } = parent.data as { org: string; name: string };
    const describe = await this.describeSObject(org, name);
    if (!describe) {
      return [errorNode(`Failed to describe ${name}`)];
    }

    const fieldsNode = new BrowserNode(
      `Fields (${describe.fields.length})`,
      'fieldGroup',
      vscode.TreeItemCollapsibleState.Collapsed,
      { org, sobjectName: name, describe }
    );
    fieldsNode.iconPath = new vscode.ThemeIcon('symbol-field');

    const relsNode = new BrowserNode(
      `Child Relationships (${describe.childRelationships.length})`,
      'childRelGroup',
      vscode.TreeItemCollapsibleState.Collapsed,
      { org, sobjectName: name, describe }
    );
    relsNode.iconPath = new vscode.ThemeIcon('references');

    return [fieldsNode, relsNode];
  }

  private getFields(parent: BrowserNode): BrowserNode[] {
    const { describe } = parent.data as { describe: SObjectDescribeResult };
    return describe.fields
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((f) => {
        const node = new BrowserNode(f.name, 'field', vscode.TreeItemCollapsibleState.None, f);
        node.description = f.type + (f.length ? `(${f.length})` : '');
        node.tooltip = new vscode.MarkdownString(
          `**${f.label}**\n\nAPI Name: \`${f.name}\`\nType: \`${f.type}\`${f.referenceTo?.length ? `\nRef: \`${f.referenceTo.join(', ')}\`` : ''}`
        );
        node.iconPath = new vscode.ThemeIcon(f.custom ? 'symbol-property' : 'symbol-variable');
        return node;
      });
  }

  private getChildRels(parent: BrowserNode): BrowserNode[] {
    const { describe } = parent.data as { describe: SObjectDescribeResult };
    return describe.childRelationships
      .filter((r) => r.relationshipName)
      .sort((a, b) => (a.relationshipName ?? '').localeCompare(b.relationshipName ?? ''))
      .map((r) => {
        const node = new BrowserNode(
          r.relationshipName!,
          'childRel' as NodeKind,
          vscode.TreeItemCollapsibleState.None,
          r
        );
        node.description = r.childSObject;
        node.iconPath = new vscode.ThemeIcon('arrow-right');
        return node;
      });
  }

  public async describeSObject(org: string, name: string): Promise<SObjectDescribeResult | undefined> {
    // TODO: move to schemaService in Phase 3
    const cacheKey = `schema:${org}:describe:${name}`;
    const cached = cacheService.get<SObjectDescribeResult>(cacheKey);
    if (cached) {
      return cached;
    }
    try {
      const args = new SfCommandBuilder()
        .withArg('sobject').withArg('describe')
        .withFlag('--sobject', name)
        .withTargetOrg(org)
        .withJson()
        .build();
      channelService.log(`Describing ${name} in ${org}`);
      const result = await executeSfCommand<SObjectDescribeResult>(args);
      cacheService.set(cacheKey, result, schemaCacheTtlMs());
      return result;
    } catch (err) {
      channelService.logError(`Failed to describe ${name}`, err);
      return undefined;
    }
  }
}

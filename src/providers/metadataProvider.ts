import * as vscode from 'vscode';
import { SfCommandBuilder } from '../cli/commandBuilder';
import { executeSfCommand } from '../cli/commandExecutor';
import { MetadataComponent, MetadataDescribeResult, MetadataListResult, MetadataType } from '../models/metadataModel';
import { BrowserNode, errorNode, noOrgNode } from '../models/treeNodes';
import { orgService } from '../org/orgService';
import { cacheService } from '../services/cacheService';
import { channelService } from '../services/channelService';

function metadataCacheTtlMs(): number {
  return vscode.workspace.getConfiguration('forceExplorer').get<number>('metadataCacheTtlSeconds', 120) * 1000;
}

export class MetadataProvider implements vscode.TreeDataProvider<BrowserNode> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<BrowserNode | undefined | void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  refresh(): void {
    const org = orgService.getActiveOrg();
    if (org) {
      cacheService.invalidatePrefix(`metadata:${org}`);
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
      case 'metadataTypeRoot': return this.getMetadataTypes();
      case 'metadataType': return this.getMetadataComponents(element);
      default: return [];
    }
  }

  private getRoots(): BrowserNode[] {
    const org = orgService.getActiveOrg();
    if (!org) {
      return [noOrgNode()];
    }
    const root = new BrowserNode(
      `Metadata (${org})`,
      'metadataTypeRoot',
      vscode.TreeItemCollapsibleState.Collapsed
    );
    root.iconPath = new vscode.ThemeIcon('package');
    return [root];
  }

  private async getMetadataTypes(): Promise<BrowserNode[]> {
    const org = orgService.getActiveOrg()!;
    const cacheKey = `metadata:${org}:types`;
    const cached = cacheService.get<MetadataType[]>(cacheKey);

    let types: MetadataType[];
    if (cached) {
      types = cached;
    } else {
      try {
        const args = new SfCommandBuilder()
          .withArg('mdapi').withArg('describe-metadata')
          .withTargetOrg(org)
          .withJson()
          .build();
        channelService.log(`Fetching metadata types for ${org}`);
        const result = await executeSfCommand<MetadataDescribeResult>(args);
        types = result.metadataObjects.sort((a, b) => a.xmlName.localeCompare(b.xmlName));
        cacheService.set(cacheKey, types, metadataCacheTtlMs());
      } catch (err) {
        channelService.logError('Failed to fetch metadata types', err);
        return [errorNode(err instanceof Error ? err.message : String(err))];
      }
    }

    return types.map((t) => {
      const node = new BrowserNode(t.xmlName, 'metadataType', vscode.TreeItemCollapsibleState.Collapsed, { org, type: t });
      node.iconPath = new vscode.ThemeIcon('symbol-namespace');
      node.tooltip = t.directoryName;
      return node;
    });
  }

  private async getMetadataComponents(parent: BrowserNode): Promise<BrowserNode[]> {
    const { org, type } = parent.data as { org: string; type: MetadataType };
    const cacheKey = `metadata:${org}:components:${type.xmlName}`;
    const cached = cacheService.get<MetadataComponent[]>(cacheKey);

    let components: MetadataComponent[];
    if (cached) {
      components = cached;
    } else {
      try {
        const args = new SfCommandBuilder()
          .withArg('mdapi').withArg('list-metadata')
          .withFlag('-m', type.xmlName)
          .withTargetOrg(org)
          .withJson()
          .build();
        channelService.log(`Fetching ${type.xmlName} components for ${org}`);
        const raw = await executeSfCommand<MetadataListResult | MetadataComponent | MetadataComponent[]>(args);

        // sf returns the list under `result` or directly as array depending on version
        let items: MetadataComponent[];
        if (Array.isArray(raw)) {
          items = raw;
        } else if ((raw as MetadataListResult).result !== undefined) {
          const r = (raw as MetadataListResult).result!;
          items = Array.isArray(r) ? r : [r];
        } else {
          items = [raw as MetadataComponent];
        }

        components = items.sort((a, b) => a.fullName.localeCompare(b.fullName));
        cacheService.set(cacheKey, components, metadataCacheTtlMs());
      } catch (err) {
        channelService.logError(`Failed to fetch ${type.xmlName} components`, err);
        return [errorNode(err instanceof Error ? err.message : String(err))];
      }
    }

    if (components.length === 0) {
      const empty = new BrowserNode('(none)', 'error', vscode.TreeItemCollapsibleState.None);
      empty.iconPath = new vscode.ThemeIcon('dash');
      return [empty];
    }

    return components.map((c) => {
      const node = new BrowserNode(
        c.fullName,
        'metadataComponent',
        vscode.TreeItemCollapsibleState.None,
        { org, component: c }
      );
      node.iconPath = new vscode.ThemeIcon('file-code');
      node.description = c.lastModifiedByName;
      node.tooltip = c.fileName;
      node.contextValue = 'metadataComponent';
      return node;
    });
  }
}

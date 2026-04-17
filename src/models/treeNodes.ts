import * as vscode from 'vscode';

export type NodeKind =
  | 'noOrg'
  | 'org'
  | 'sobjectRoot'
  | 'sobject'
  | 'fieldGroup'
  | 'field'
  | 'childRelGroup'
  | 'childRel'
  | 'metadataTypeRoot'
  | 'metadataType'
  | 'metadataComponent'
  | 'dataRoot'
  | 'dataRow'
  | 'dataCell'
  | 'toolingRoot'
  | 'toolingRow'
  | 'toolingCell'
  | 'loading'
  | 'error';

export class BrowserNode extends vscode.TreeItem {
  public children?: BrowserNode[];

  constructor(
    label: string,
    public readonly kind: NodeKind,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly data?: unknown
  ) {
    super(label, collapsibleState);
    this.contextValue = kind;
  }
}

export function loadingNode(): BrowserNode {
  const node = new BrowserNode('Loading…', 'loading', vscode.TreeItemCollapsibleState.None);
  node.iconPath = new vscode.ThemeIcon('loading~spin');
  return node;
}

export function errorNode(message: string): BrowserNode {
  const node = new BrowserNode(message, 'error', vscode.TreeItemCollapsibleState.None);
  node.iconPath = new vscode.ThemeIcon('error');
  node.tooltip = message;
  return node;
}

export function noOrgNode(): BrowserNode {
  const node = new BrowserNode(
    'No org selected — click to set active org',
    'noOrg',
    vscode.TreeItemCollapsibleState.None
  );
  node.iconPath = new vscode.ThemeIcon('account');
  node.command = { command: 'forceExplorer.setActiveOrg', title: 'Set Active Org' };
  return node;
}

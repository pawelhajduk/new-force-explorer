import * as vscode from 'vscode';
import { SfCommandBuilder } from '../cli/commandBuilder';
import { executeSfCommand } from '../cli/commandExecutor';
import { OrgInfo, OrgListResult, RawOrgEntry } from '../models/orgModel';
import { channelService } from '../services/channelService';

const ACTIVE_ORG_KEY = 'forceExplorer.activeOrg';

class OrgService {
  private context: vscode.ExtensionContext | undefined;

  init(context: vscode.ExtensionContext): void {
    this.context = context;
  }

  getActiveOrg(): string | undefined {
    const configDefault = vscode.workspace
      .getConfiguration('forceExplorer')
      .get<string>('defaultOrg');
    return this.context?.workspaceState.get<string>(ACTIVE_ORG_KEY) ?? configDefault;
  }

  async setActiveOrg(alias: string): Promise<void> {
    await this.context?.workspaceState.update(ACTIVE_ORG_KEY, alias);
    channelService.log(`Active org set to: ${alias}`);
  }

  async listOrgs(): Promise<OrgInfo[]> {
    const args = new SfCommandBuilder().withArg('org').withArg('list').withJson().build();
    const result = await executeSfCommand<OrgListResult>(args);

    const allOrgs: RawOrgEntry[] = [
      ...(result.nonScratchOrgs ?? []),
      ...(result.scratchOrgs ?? []),
      ...(result.sandboxes ?? []),
      ...(result.other ?? [])
    ];

    return allOrgs.map((o) => ({
      alias: o.alias ?? o.username,
      username: o.username,
      orgId: o.orgId,
      instanceUrl: o.instanceUrl,
      isScratchOrg: o.isScratchOrg,
      isSandbox: o.isSandbox,
      isDefaultUsername: o.isDefaultUsername,
      expirationDate: o.expirationDate
    }));
  }

  async promptAndSetActiveOrg(): Promise<string | undefined> {
    let orgs: OrgInfo[];
    try {
      orgs = await this.listOrgs();
    } catch (err) {
      vscode.window.showErrorMessage(`Failed to list orgs: ${err instanceof Error ? err.message : String(err)}`);
      return undefined;
    }

    if (orgs.length === 0) {
      vscode.window.showWarningMessage('No authenticated Salesforce orgs found. Run `sf org login` first.');
      return undefined;
    }

    const items: vscode.QuickPickItem[] = orgs.map((o) => ({
      label: o.alias,
      description: o.username,
      detail: `${o.isScratchOrg ? '$(beaker) Scratch' : o.isSandbox ? '$(server) Sandbox' : '$(globe) Production'} — ${o.instanceUrl}`
    }));

    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: 'Select active Salesforce org',
      title: 'Force Explorer: Set Active Org'
    });

    if (!picked) {
      return undefined;
    }

    await this.setActiveOrg(picked.label);
    return picked.label;
  }
}

export const orgService = new OrgService();

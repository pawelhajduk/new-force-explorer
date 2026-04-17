import * as vscode from 'vscode';
import * as path from 'path';
import { SfCommandBuilder } from '../cli/commandBuilder';
import { executeSfCommand } from '../cli/commandExecutor';
import { MetadataComponent } from '../models/metadataModel';
import { BrowserNode } from '../models/treeNodes';
import { MetadataProvider } from '../providers/metadataProvider';
import { channelService } from '../services/channelService';

interface RetrieveResult {
  files?: { filePath: string }[];
}

export function registerMetadataCommands(
  context: vscode.ExtensionContext,
  metadataProvider: MetadataProvider
): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('forceExplorer.refreshMetadata', () => {
      metadataProvider.refresh();
    }),

    vscode.commands.registerCommand('forceExplorer.retrieveMetadata', async (node: BrowserNode) => {
      if (!node || node.kind !== 'metadataComponent') {
        return;
      }
      const { org, component } = node.data as { org: string; component: MetadataComponent };
      const metadataArg = `${component.type}:${component.fullName}`;

      const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
      if (!workspaceFolder) {
        vscode.window.showErrorMessage('Open a workspace folder before retrieving metadata.');
        return;
      }

      await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: `Retrieving ${metadataArg}…`, cancellable: true },
        async (_, token) => {
          try {
            const args = new SfCommandBuilder()
              .withArg('project').withArg('retrieve').withArg('start')
              .withFlag('--metadata', metadataArg)
              .withTargetOrg(org)
              .withJson()
              .build();
            channelService.log(`Retrieving ${metadataArg} from ${org}`);
            const result = await executeSfCommand<RetrieveResult>(args, token);

            const files = result.files ?? [];
            if (files.length > 0) {
              const firstFile = files[0].filePath;
              const uri = vscode.Uri.file(path.isAbsolute(firstFile) ? firstFile : path.join(workspaceFolder.uri.fsPath, firstFile));
              await vscode.window.showTextDocument(uri);
            }
            vscode.window.showInformationMessage(`Retrieved ${metadataArg}`);
          } catch (err) {
            channelService.logError(`Failed to retrieve ${metadataArg}`, err);
            vscode.window.showErrorMessage(`Retrieve failed: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      );
    }),

    vscode.commands.registerCommand('forceExplorer.openInSalesforce', async (node: BrowserNode) => {
      if (!node) {
        return;
      }
      const { org } = node.data as { org: string };
      if (!org) {
        return;
      }
      const args = new SfCommandBuilder()
        .withArg('org').withArg('open')
        .withTargetOrg(org)
        .withJson()
        .build();
      try {
        await executeSfCommand(args);
      } catch (err) {
        vscode.window.showErrorMessage(`Failed to open org: ${err instanceof Error ? err.message : String(err)}`);
      }
    })
  );
}

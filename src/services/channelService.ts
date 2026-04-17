import * as vscode from 'vscode';

class ChannelService {
  private channel: vscode.OutputChannel | undefined;

  private get outputChannel(): vscode.OutputChannel {
    if (!this.channel) {
      this.channel = vscode.window.createOutputChannel('Force Explorer');
    }
    return this.channel;
  }

  log(message: string): void {
    const ts = new Date().toISOString();
    this.outputChannel.appendLine(`[${ts}] ${message}`);
  }

  logError(message: string, err?: unknown): void {
    const detail = err instanceof Error ? err.message : String(err ?? '');
    this.log(`ERROR: ${message}${detail ? ' — ' + detail : ''}`);
  }

  show(): void {
    this.outputChannel.show(true);
  }

  dispose(): void {
    this.channel?.dispose();
  }
}

export const channelService = new ChannelService();

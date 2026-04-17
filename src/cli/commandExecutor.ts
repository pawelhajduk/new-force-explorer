import * as spawn from 'cross-spawn';
import * as vscode from 'vscode';

export interface SfJsonResponse<T> {
  status: number;
  result: T;
  warnings?: string[];
}

export class SfCliError extends Error {
  constructor(
    message: string,
    public readonly exitCode: number,
    public readonly stderr: string
  ) {
    super(message);
    this.name = 'SfCliError';
  }
}

export async function executeSfCommand<T>(
  args: string[],
  cancellationToken?: vscode.CancellationToken
): Promise<T> {
  return new Promise((resolve, reject) => {
    const child = spawn.default('sf', args, { stdio: ['ignore', 'pipe', 'pipe'] });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
    child.stderr?.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });

    const cancelDisposable = cancellationToken?.onCancellationRequested(() => {
      child.kill();
      reject(new Error('Operation cancelled'));
    });

    child.on('close', (code: number | null) => {
      cancelDisposable?.dispose();

      let parsed: SfJsonResponse<T>;
      try {
        parsed = JSON.parse(stdout) as SfJsonResponse<T>;
      } catch {
        reject(new SfCliError(`Failed to parse sf output: ${stdout}`, code ?? -1, stderr));
        return;
      }

      if (parsed.status !== 0) {
        reject(new SfCliError(`sf command failed (status ${parsed.status})`, parsed.status, stderr));
        return;
      }

      resolve(parsed.result);
    });

    child.on('error', (err: Error) => {
      cancelDisposable?.dispose();
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        reject(new Error('Salesforce CLI (sf) not found. Install it from https://developer.salesforce.com/tools/salesforcecli'));
      } else {
        reject(err);
      }
    });
  });
}

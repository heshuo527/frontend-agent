// src/mcp.ts
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as cp from 'child_process';
import * as path from 'path';

// =============== 新增：读取文件 ===============
export async function readFile(filePath: string): Promise<string> {
  return await fs.promises.readFile(filePath, 'utf8');
}

export async function getEsLintErrors(filePath: string): Promise<any[]> {
  try {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) return [];
    
    const cwd = workspaceFolder.uri.fsPath;
    const eslintPath = path.join(cwd, 'node_modules', '.bin', 'eslint');

    const result = cp.spawnSync(eslintPath, ['--format', 'json', filePath], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });

    // 👇 关键：ESLint 有错误时 status=1，但 stdout 仍有有效数据！
    if (result.status === 0 || result.status === 1) {
      try {
        const report = JSON.parse(result.stdout);
        const messages = report?.[0]?.messages;
        return Array.isArray(messages) ? messages : [];
      } catch (e) {
        console.error('JSON parse error:', e);
        return [];
      }
    } else {
      // status === 2 表示执行失败（如配置错误）
      const stderr = result.stderr || 'Unknown error';
      console.error('ESLint execution failed:', stderr);
      return [];
    }
  } catch (error: any) {
    console.error('ESLint exception:', error);
    return [];
  }
}


// =============== 原有的：安全应用代码修复 ===============
export interface CodeFixResult {
  originalUri: vscode.Uri;
  newContent: string;
  originalContent: string;
}
export async function applyCodeFixSafely(originalUri: vscode.Uri, newContent: string): Promise<boolean> {
  const originalContent = await fs.promises.readFile(originalUri.fsPath, 'utf8');

  if (originalContent === newContent) {
    return true;
  }

  const tempUri = originalUri.with({
    path: originalUri.path,
    scheme: 'ai-fix'
  });

  const contentProvider = new (class implements vscode.TextDocumentContentProvider {
    private _onDidChange = new vscode.EventEmitter<vscode.Uri>();
    readonly onDidChange = this._onDidChange.event;

    provideTextDocumentContent(_uri: vscode.Uri): string {
      return newContent;
    }
  })();

  const registration = vscode.workspace.registerTextDocumentContentProvider('ai-fix', contentProvider);

  try {
    const choice = await vscode.window.showInformationMessage(
      `AI suggests a fix for ${path.basename(originalUri.fsPath)}. Review changes?`,
      'Review & Apply',
      'Cancel'
    );

    if (choice !== 'Review & Apply') {
      return false;
    }

    await vscode.commands.executeCommand(
      'vscode.diff',
      originalUri,
      tempUri,
      `AI Fix Preview: ${path.basename(originalUri.fsPath)}`
    );

    const finalChoice = await vscode.window.showInformationMessage(
      'Apply these changes?',
      'Apply',
      'Cancel'
    );

    if (finalChoice === 'Apply') {
      await fs.promises.writeFile(originalUri.fsPath, newContent);
      vscode.window.showInformationMessage('✅ AI fix applied!');
      return true;
    }

    return false;
  } finally {
    setTimeout(() => registration.dispose(), 5000);
  }
}

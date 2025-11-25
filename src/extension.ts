// src/extension.ts
import * as vscode from 'vscode';
import { fixEsLintWithAgent } from './agent';

export function activate(context: vscode.ExtensionContext) {
  const disposable = vscode.commands.registerCommand('devagent.fixEsLint', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showErrorMessage('No active editor!');
      return; 
    }
    
    // 直接传入 document 对象
    await fixEsLintWithAgent(editor.document);
  });

  context.subscriptions.push(disposable);
}  
// src/agent.ts
import * as vscode from 'vscode';
import { getEsLintErrors, applyCodeFixSafely } from './mcp';
import { callLocalLLM } from './llm';

export async function fixEsLintWithAgent(document: vscode.TextDocument) {
  const filePath = document.uri.fsPath;
  if (!filePath || !filePath.match(/\.(js|ts|jsx|tsx|mjs)$/)) {
    vscode.window.showWarningMessage('Only JS/TS files supported');
    return;
  }

  try {
    let currentCode = document.getText();
    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts) {
      const errors = await getEsLintErrors(filePath);
      // 👇 关键：添加类型检查
    console.log('🔍 收到的 errors:', errors);
    console.log('🔍 errors 类型:', typeof errors, Array.isArray(errors));
    
    if (!Array.isArray(errors)) {
      vscode.window.showErrorMessage('ESLint returned invalid data');
      return;
    }

    if (errors.length === 0) {
      vscode.window.showInformationMessage('✅ No ESLint errors!');
      return;
    }

    // 🎯 如果到这里，说明有错误！
    vscode.window.showInformationMessage(`🔧 Found ${errors.length} ESLint errors, fixing...`);

      const prompt = `
You are a senior frontend engineer. Fix the following ESLint errors in the code below.
Only output the corrected code, no explanation.

ESLint Errors:
${JSON.stringify(errors, null, 2)}

Current Code:
\`\`\`js
${currentCode}
\`\`\`
`;

      const fixedCode = await callLocalLLM(prompt);
      
      // 应用修复（带安全预览）
      const applied = await applyCodeFixSafely(document.uri, fixedCode);
      if (!applied) return;

      // 重新读取文件内容
      currentCode = await vscode.workspace.fs.readFile(document.uri).then(buf => buf.toString());
      attempts++;
    }

    vscode.window.showWarningMessage('⚠️ Failed to fix after 2 attempts.');
  } catch (error: any) {
    vscode.window.showErrorMessage(`DevAgent Error: ${error.message}`);
    console.error('Agent error:', error);
  }
}

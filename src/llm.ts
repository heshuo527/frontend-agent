import axios from 'axios';

export async function callLocalLLM(prompt: string): Promise<string> {
  try {
  
    const response = await axios.post('http://localhost:11434/api/generate', {
      model: 'llama3',
      prompt: prompt,
      stream: false,
      options: { temperature: 0.2, num_predict: 512 }
    }, {timeout: 30000});
    return response.data.response.trim();
  } catch (error: any) {
    // 👇 关键：显示具体错误
    if (error.response) {
      console.error('LLM API Error:', error.response.status, error.response.data);
      throw new Error(`LLM API ${error.response.status}: ${JSON.stringify(error.response.data)}`);
    } else if (error.request) {
      throw new Error('LLM API: No response from Ollama. Is it running?');
    } else {
      throw new Error(`LLM API Error: ${error.message}`);
    }
  }
}

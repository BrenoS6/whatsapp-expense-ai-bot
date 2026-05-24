const { GoogleGenerativeAI } = require('@google/generative-ai');

const GEMINI_KEY = process.env.GEMINI_API_KEY || 'sua-chave-aqui';
const genAI = new GoogleGenerativeAI(GEMINI_KEY);

async function generateTips(categoryTotals, budget) {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    
    const categoryText = Object.entries(categoryTotals)
      .map(([cat, amount]) => `${cat}: R$ ${amount.toFixed(2)}`)
      .join('\n');
    
    const prompt = `Você é um especialista em finanças pessoais. Analise este resumo de gastos e forneça 3 dicas práticas para economizar dinheiro.
    
Resumo de gastos:
${categoryText}

Orçamento: R$ ${budget.toFixed(2)}

Forneça dicas concisas e acionáveis em formato de lista.`;
    
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error('Erro ao gerar dicas:', error);
    return '💡 Não foi possível gerar dicas no momento. Tente novamente depois!';
  }
}

async function categorizarComIA(description) {
  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    
    const prompt = `Categorize esta despesa em uma das seguintes: alimentacao, transporte, moradia, saude, educacao, lazer, compras, utilidades, outro.
    
Despesa: "${description}"
    
Responda APENAS com a palavra da categoria, nada mais.`;
    
    const result = await model.generateContent(prompt);
    const category = result.response.text().toLowerCase().trim();
    return category;
  } catch (error) {
    console.error('Erro ao categorizar:', error);
    return 'outro';
  }
}

module.exports = {
  generateTips,
  categorizarComIA
};

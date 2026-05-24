const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, isJidBroadcast } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const pino = require('pino');
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Importar funções de dados
const { loadUserData, saveUserData, addExpense, getExpenses, deleteExpense } = require('./database');
const { formatMoney, getCurrentMonth, parseExpenseMessage } = require('./utils');
const { generateTips, categorizarComIA } = require('./ai');

const logger = pino({ level: 'debug' });

let sock;
let qrCode = '';

const COMMANDS = {
  '/help': 'Mostra todos os comandos disponíveis',
  '/adicionar': 'Adiciona uma despesa. Use: /adicionar <valor> <categoria> <descrição>',
  '/saldo': 'Mostra o total de despesas do mês',
  '/análise': 'Mostra análise detalhada das despesas',
  '/dicas': 'Recebe dicas de economia com IA',
  '/orçamento': 'Define seu orçamento mensal. Use: /orçamento <valor>',
  '/hoje': 'Mostra despesas de hoje',
  '/categoria': 'Mostra despesas por categoria. Use: /categoria <categoria>',
  '/limpar': 'Limpa todo o histórico de despesas',
  '/status': 'Mostra status do orçamento'
};

const CATEGORIES = ['alimentacao', 'transporte', 'moradia', 'saude', 'educacao', 'lazer', 'compras', 'utilidades', 'outro'];

const CATEGORY_EMOJIS = {
  'alimentacao': '🍔',
  'transporte': '🚗',
  'moradia': '🏠',
  'saude': '⚕️',
  'educacao': '📚',
  'lazer': '🎬',
  'compras': '🛍️',
  'utilidades': '💡',
  'outro': '❓'
};

async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_info');

  sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: true,
    browser: ['Chrome (Linux)', '', '']
  });

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrCode = qr;
      console.log(chalk.yellow('\n📱 Escaneie o QR Code com seu WhatsApp para conectar!\n'));
    }

    if (connection === 'close') {
      if ((lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut) {
        console.log(chalk.yellow('Conexão perdida. Reconectando...'));
        setTimeout(connectToWhatsApp, 3000);
      } else {
        console.log(chalk.red('Bot desconectado'));
        process.exit(1);
      }
    } else if (connection === 'open') {
      console.log(chalk.green('✅ Bot conectado com sucesso!'));
    }
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('messages.upsert', async (m) => {
    const message = m.messages[0];
    if (!message.message) return;
    if (message.key.fromMe) return;
    if (isJidBroadcast(message.key.remoteJid)) return;

    const text = message.message.conversation || message.message.extendedTextMessage?.text || '';
    const sender = message.key.remoteJid;
    const senderNumber = sender.split('@')[0];

    console.log(chalk.blue(`\n📨 Mensagem de ${senderNumber}: ${text}`));

    try {
      await handleMessage(text, sender, senderNumber);
    } catch (error) {
      console.error(chalk.red('Erro ao processar mensagem:'), error);
      await sendMessage(sender, '❌ Desculpe, ocorreu um erro. Tente novamente.');
    }
  });
}

async function handleMessage(text, sender, senderNumber) {
  const userMessage = text.trim().toLowerCase();

  // Carregar dados do usuário
  const userData = loadUserData(senderNumber);

  // HELP
  if (userMessage === '/help' || userMessage === '/start') {
    let helpText = '👋 *Bem-vindo ao Expense AI Bot!*\n\n';
    helpText += '📋 *Comandos disponíveis:*\n\n';
    for (const [cmd, desc] of Object.entries(COMMANDS)) {
      helpText += `${cmd} - ${desc}\n`;
    }
    helpText += '\n💡 *Exemplo:*\nPara adicionar uma despesa, envie:\n/adicionar 50 alimentacao cafe';
    await sendMessage(sender, helpText);
  }

  // ADICIONAR DESPESA
  else if (userMessage.startsWith('/adicionar')) {
    const parts = userMessage.split(' ');
    if (parts.length < 4) {
      await sendMessage(sender, '❌ Formato inválido!\nUse: /adicionar <valor> <categoria> <descrição>\n\nEx: /adicionar 50 alimentacao café');
      return;
    }

    const valor = parseFloat(parts[1]);
    let categoria = parts[2].toLowerCase();
    const descricao = parts.slice(3).join(' ');

    if (isNaN(valor) || valor <= 0) {
      await sendMessage(sender, '❌ Valor inválido! Use um número maior que 0.');
      return;
    }

    if (!CATEGORIES.includes(categoria)) {
      await sendMessage(sender, `❌ Categoria não encontrada!\nCategorias: ${CATEGORIES.join(', ')}`);
      return;
    }

    // Adicionar despesa
    addExpense(senderNumber, {
      amount: valor,
      category: categoria,
      description: descricao,
      date: new Date().toISOString()
    });

    const emoji = CATEGORY_EMOJIS[categoria] || '❓';
    await sendMessage(sender, `✅ Despesa adicionada!\n${emoji} ${categoria.charAt(0).toUpperCase() + categoria.slice(1)}: R$ ${formatMoney(valor)}\n📝 ${descricao}`);
  }

  // SALDO / TOTAL DO MÊS
  else if (userMessage === '/saldo' || userMessage === '/total') {
    const expenses = getExpenses(senderNumber);
    const currentMonth = getCurrentMonth();
    const monthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));
    const total = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const budget = userData.budget || 0;

    let response = `💰 *Saldo de ${new Date().toLocaleString('pt-BR', { month: 'long' })}*\n\n`;
    response += `Total gasto: R$ ${formatMoney(total)}\n`;
    if (budget > 0) {
      const percentage = ((total / budget) * 100).toFixed(1);
      response += `Orçamento: R$ ${formatMoney(budget)}\n`;
      response += `Uso: ${percentage}%\n`;
      if (total > budget) {
        response += `\n🔴 Orçamento excedido em R$ ${formatMoney(total - budget)}`;
      } else if (percentage >= 80) {
        response += `\n🟡 Atenção! Você atingiu ${percentage}% do orçamento`;
      } else {
        response += `\n✅ Você ainda pode gastar: R$ ${formatMoney(budget - total)}`;
      }
    }
    await sendMessage(sender, response);
  }

  // ANÁLISE DETALHADA
  else if (userMessage === '/análise' || userMessage === '/analysis') {
    const expenses = getExpenses(senderNumber);
    const currentMonth = getCurrentMonth();
    const monthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));

    if (monthExpenses.length === 0) {
      await sendMessage(sender, '📊 Nenhuma despesa registrada este mês.');
      return;
    }

    const categoryTotals = {};
    monthExpenses.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });

    const total = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

    let response = `📊 *Análise de Despesas*\n\n`;
    const sortedCategories = Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1]);

    sortedCategories.forEach(([cat, amount]) => {
      const percentage = ((amount / total) * 100).toFixed(1);
      const emoji = CATEGORY_EMOJIS[cat] || '❓';
      const bar = '█'.repeat(Math.round(percentage / 5)) + '░'.repeat(20 - Math.round(percentage / 5));
      response += `${emoji} ${cat.charAt(0).toUpperCase() + cat.slice(1)}\n`;
      response += `${bar} ${percentage}%\n`;
      response += `R$ ${formatMoney(amount)}\n\n`;
    });

    response += `\n💵 Total: R$ ${formatMoney(total)}`;
    await sendMessage(sender, response);
  }

  // DICAS COM IA
  else if (userMessage === '/dicas' || userMessage === '/tips') {
    const expenses = getExpenses(senderNumber);
    const currentMonth = getCurrentMonth();
    const monthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));

    if (monthExpenses.length === 0) {
      await sendMessage(sender, '📊 Adicione despesas primeiro para receber dicas!');
      return;
    }

    await sendMessage(sender, '🤖 Gerando dicas com IA... Aguarde um momento...');

    const categoryTotals = {};
    monthExpenses.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });

    const tips = await generateTips(categoryTotals, userData.budget || 0);
    let response = `💡 *Dicas de Economia*\n\n${tips}`;
    await sendMessage(sender, response);
  }

  // DEFINIR ORÇAMENTO
  else if (userMessage.startsWith('/orçamento') || userMessage.startsWith('/budget')) {
    const parts = userMessage.split(' ');
    if (parts.length < 2) {
      await sendMessage(sender, '❌ Formato inválido!\nUse: /orçamento <valor>');
      return;
    }

    const budget = parseFloat(parts[1]);
    if (isNaN(budget) || budget <= 0) {
      await sendMessage(sender, '❌ Valor inválido!');
      return;
    }

    userData.budget = budget;
    saveUserData(senderNumber, userData);
    await sendMessage(sender, `✅ Orçamento definido para R$ ${formatMoney(budget)}`);
  }

  // DESPESAS DE HOJE
  else if (userMessage === '/hoje' || userMessage === '/today') {
    const expenses = getExpenses(senderNumber);
    const today = new Date().toISOString().split('T')[0];
    const todayExpenses = expenses.filter(e => e.date.startsWith(today));

    if (todayExpenses.length === 0) {
      await sendMessage(sender, '✅ Nenhuma despesa registrada hoje!');
      return;
    }

    const total = todayExpenses.reduce((sum, e) => sum + e.amount, 0);
    let response = `📅 *Despesas de Hoje*\n\n`;
    todayExpenses.forEach((e, i) => {
      const emoji = CATEGORY_EMOJIS[e.category] || '❓';
      response += `${i + 1}. ${emoji} R$ ${formatMoney(e.amount)} - ${e.description}\n`;
    });
    response += `\n💵 Total: R$ ${formatMoney(total)}`;
    await sendMessage(sender, response);
  }

  // DESPESAS POR CATEGORIA
  else if (userMessage.startsWith('/categoria') || userMessage.startsWith('/category')) {
    const parts = userMessage.split(' ');
    if (parts.length < 2) {
      await sendMessage(sender, `❌ Use: /categoria <categoria>\nCategorias: ${CATEGORIES.join(', ')}`);
      return;
    }

    const category = parts[1].toLowerCase();
    if (!CATEGORIES.includes(category)) {
      await sendMessage(sender, `❌ Categoria não encontrada!\nCategorias: ${CATEGORIES.join(', ')}`);
      return;
    }

    const expenses = getExpenses(senderNumber);
    const currentMonth = getCurrentMonth();
    const categoryExpenses = expenses.filter(e => e.date.startsWith(currentMonth) && e.category === category);

    if (categoryExpenses.length === 0) {
      await sendMessage(sender, `📊 Nenhuma despesa em ${category} este mês.`);
      return;
    }

    const total = categoryExpenses.reduce((sum, e) => sum + e.amount, 0);
    const emoji = CATEGORY_EMOJIS[category] || '❓';
    let response = `${emoji} *${category.charAt(0).toUpperCase() + category.slice(1)}*\n\n`;
    categoryExpenses.forEach((e, i) => {
      response += `${i + 1}. R$ ${formatMoney(e.amount)} - ${e.description}\n`;
    });
    response += `\n💵 Total: R$ ${formatMoney(total)}`;
    await sendMessage(sender, response);
  }

  // STATUS DO ORÇAMENTO
  else if (userMessage === '/status') {
    const expenses = getExpenses(senderNumber);
    const currentMonth = getCurrentMonth();
    const monthExpenses = expenses.filter(e => e.date.startsWith(currentMonth));
    const total = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    const budget = userData.budget || 0;

    let response = `📊 *Status do Orçamento*\n\n`;
    if (budget === 0) {
      response += '⚠️ Você ainda não definiu um orçamento!\nUse: /orçamento <valor>';
    } else {
      const percentage = ((total / budget) * 100).toFixed(1);
      const remaining = Math.max(0, budget - total);
      response += `Orçamento: R$ ${formatMoney(budget)}\n`;
      response += `Gasto: R$ ${formatMoney(total)}\n`;
      response += `Disponível: R$ ${formatMoney(remaining)}\n`;
      response += `\nProgresso: ${percentage}%\n`;

      const progress = Math.round(percentage / 5);
      const bar = '█'.repeat(progress) + '░'.repeat(20 - progress);
      response += bar;

      if (total > budget) {
        response += `\n\n🔴 Orçamento excedido!`;
      } else if (percentage >= 80) {
        response += `\n\n🟡 Atenção! ${percentage}% do orçamento utilizado`;
      } else if (percentage >= 50) {
        response += `\n\n🟠 Metade do orçamento utilizado`;
      } else {
        response += `\n\n✅ Tudo sob controle!`;
      }
    }
    await sendMessage(sender, response);
  }

  // LIMPAR HISTÓRICO
  else if (userMessage === '/limpar' || userMessage === '/clear') {
    await sendMessage(sender, '⚠️ Tem certeza que deseja limpar TODO o histórico de despesas?\nResponda com: /confirmar-limpar');
  } else if (userMessage === '/confirmar-limpar') {
    userData.expenses = [];
    saveUserData(senderNumber, userData);
    await sendMessage(sender, '✅ Histórico de despesas removido!');
  }

  // MENSAGEM NÃO RECONHECIDA
  else {
    await sendMessage(sender, `❓ Comando não reconhecido!\nDigite */help* para ver todos os comandos.`);
  }
}

async function sendMessage(jid, message) {
  try {
    await sock.sendMessage(jid, { text: message });
    console.log(chalk.green(`✅ Mensagem enviada para ${jid}`));
  } catch (error) {
    console.error(chalk.red('Erro ao enviar mensagem:'), error);
  }
}

const express = require('express');
const app = express();

app.use(express.json());

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Expense AI Bot</title>
      <style>
        body { font-family: Arial; margin: 20px; background: #f0f0f0; }
        .container { max-width: 600px; margin: 0 auto; background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        h1 { color: #6366f1; }
        .status { padding: 10px; background: #10b981; color: white; border-radius: 5px; text-align: center; margin: 20px 0; }
        .qr { text-align: center; margin: 20px 0; }
        .qr img { max-width: 300px; }
        .commands { background: #f9f9f9; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .commands h3 { color: #6366f1; }
        .commands p { margin: 5px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>💰 Expense AI Bot</h1>
        <div class="status">✅ Bot em execução</div>
        <p>Escaneie o QR Code com seu WhatsApp para conectar!</p>
        <div class="qr" id="qr"></div>
        <div class="commands">
          <h3>Comandos disponíveis:</h3>
          <p>/help - Mostra todos os comandos</p>
          <p>/adicionar - Adiciona uma despesa</p>
          <p>/saldo - Mostra total do mês</p>
          <p>/análise - Análise detalhada</p>
          <p>/dicas - Dicas com IA</p>
        </div>
      </div>
      <script>
        setInterval(async () => {
          try {
            const response = await fetch('/qr');
            const data = await response.json();
            if (data.qr) {
              document.getElementById('qr').innerHTML = '<img src="' + data.qr + '" />';
            } else {
              document.getElementById('qr').innerHTML = '<p style="color: #10b981;">✅ Conectado!</p>';
            }
          } catch (e) {}
        }, 2000);
      </script>
    </body>
    </html>
  `);
});

app.get('/qr', (req, res) => {
  res.json({ qr: qrCode });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(chalk.cyan(`\n🚀 Servidor rodando em http://localhost:${PORT}\n`));
});

connectToWhatsApp();

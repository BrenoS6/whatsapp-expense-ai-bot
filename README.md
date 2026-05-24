# 🤖 WhatsApp Expense AI Bot

Bot inteligente para controlar despesas diretamente no WhatsApp usando Baileys, Node.js e Google Gemini AI.

## ✨ Funcionalidades

✅ **Adicionar Despesas** - Registre gastos por mensagem  
✅ **Análise Automática** - Veja onde o dinheiro está indo  
✅ **IA + Google Gemini** - Categorização automática e dicas personalizadas  
✅ **Alertas** - Notificações quando atinge o orçamento  
✅ **Orçamento Mensal** - Defina limites e controle gastos  
✅ **Sem API Cara** - 100% gratuito com Baileys  
✅ **Funciona em Qualquer WhatsApp** - Apenas escaneie um QR Code  

## 🚀 Como Usar

### 1️⃣ Clonar o Repositório

```bash
git clone https://github.com/BrenoS6/whatsapp-expense-ai-bot.git
cd whatsapp-expense-ai-bot
```

### 2️⃣ Instalar Dependências

```bash
npm install
```

### 3️⃣ Configurar Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto:

```bash
GEMINI_API_KEY=sua_chave_aqui
PORT=3000
```

**Obter Chave Google Gemini (Gratuita):**
- Acesse: https://ai.google.dev/
- Clique em "Get API Key"
- Copie a chave

### 4️⃣ Iniciar o Bot

```bash
npm start
```

Você verá um QR Code no terminal.

### 5️⃣ Conectar ao WhatsApp

1. Abra o WhatsApp no seu celular
2. Acesse: **Configurações → Aparelhos Conectados**
3. Clique em **Conectar Aparelho**
4. **Escaneie o QR Code** que apareceu no terminal
5. ✅ Bot conectado!

## 📱 Comandos

### 📝 `/adicionar <valor> <categoria> <descrição>`
Adiciona uma nova despesa

**Exemplo:**
```
/adicionar 50 alimentacao café da manhã
```

**Categorias:**
- `alimentacao` - 🍔
- `transporte` - 🚗
- `moradia` - 🏠
- `saude` - ⚕️
- `educacao` - 📚
- `lazer` - 🎬
- `compras` - 🛍️
- `utilidades` - 💡
- `outro` - ❓

### 💰 `/saldo`
Mostra o total de despesas do mês e quanto resta do orçamento

### 📊 `/análise`
Mostra análise detalhada de gastos por categoria

### 💡 `/dicas`
Recebe dicas de economia personalizadas com IA

### 💵 `/orçamento <valor>`
Define seu orçamento mensal

**Exemplo:**
```
/orçamento 2000
```

### 📅 `/hoje`
Mostra todas as despesas de hoje

### 🏷️ `/categoria <categoria>`
Mostra todas as despesas de uma categoria

**Exemplo:**
```
/categoria alimentacao
```

### 📈 `/status`
Mostra o status atual do orçamento com barra de progresso

### ❌ `/limpar`
Limpa o histórico de despesas

### ❓ `/help`
Mostra todos os comandos

## 🌐 Hospedagem Gratuita

### Opção 1: Replit (Recomendado)

1. Acesse: https://replit.com
2. Clique em "Create"
3. Escolha "Import from GitHub"
4. Cole a URL do repositório
5. Configure as variáveis de ambiente em "Secrets"
6. Clique em "Run"

### Opção 2: Heroku

```bash
npm install -g heroku-cli
heroku login
heroku create seu-app-name
git push heroku main
```

### Opção 3: Railway

1. Acesse: https://railway.app
2. Conecte seu GitHub
3. Implante o repositório

## 💾 Armazenamento de Dados

Os dados são salvos em arquivos JSON na pasta `user_data/`.

Cada usuário tem seu próprio arquivo:
```
user_data/
├── 5511987654321.json
├── 5521987654321.json
└── ...
```

## 🔒 Segurança

⚠️ **Importante:** Sua chave de API do Google Gemini é armazenada na variável de ambiente `.env`.

- Nunca compartilhe seu arquivo `.env`
- Use `.env.example` para exemplos
- Adicione `.env` ao `.gitignore`

## 📊 Estrutura do Projeto

```
whatsapp-expense-ai-bot/
├── bot.js           # Arquivo principal do bot
├── database.js      # Gerenciamento de dados
├── utils.js         # Funções utilitárias
├── ai.js            # Integração com Google Gemini
├── package.json     # Dependências
├── .env.example     # Exemplo de variáveis de ambiente
└── README.md        # Este arquivo
```

## 🐛 Troubleshooting

### Bot não está respondendo
1. Verifique se está conectado (QR Code escaneado)
2. Reinicie o bot: `Ctrl+C` e `npm start`

### Erro na chave Gemini
1. Verifique se a chave está correta em `.env`
2. Verifique se a chave tem permissões ativas

### Dados não estão sendo salvos
1. Verifique se a pasta `user_data/` existe
2. Verifique permissões de escrita do diretório

## 📞 Suporte

Tem dúvidas? Abra uma issue no repositório!

## 📄 Licença

MIT

---

**Desenvolvido com ❤️ para ajudar você a controlar suas despesas**

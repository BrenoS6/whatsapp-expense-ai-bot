function formatMoney(value) {
  return value.toFixed(2).replace('.', ',');
}

function getCurrentMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function parseExpenseMessage(message) {
  const parts = message.split(' ');
  return {
    amount: parseFloat(parts[0]),
    category: parts[1],
    description: parts.slice(2).join(' ')
  };
}

module.exports = {
  formatMoney,
  getCurrentMonth,
  parseExpenseMessage
};

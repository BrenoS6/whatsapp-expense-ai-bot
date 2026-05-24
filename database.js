const fs = require('fs');
const path = require('path');

const DATA_DIR = 'user_data';

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

function getUserDataPath(phoneNumber) {
  return path.join(DATA_DIR, `${phoneNumber}.json`);
}

function loadUserData(phoneNumber) {
  const filePath = getUserDataPath(phoneNumber);
  if (fs.existsSync(filePath)) {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      return { expenses: [], budget: 0 };
    }
  }
  return { expenses: [], budget: 0 };
}

function saveUserData(phoneNumber, data) {
  const filePath = getUserDataPath(phoneNumber);
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Erro ao salvar dados:', error);
  }
}

function addExpense(phoneNumber, expense) {
  const userData = loadUserData(phoneNumber);
  userData.expenses.push({
    ...expense,
    id: Date.now()
  });
  saveUserData(phoneNumber, userData);
}

function getExpenses(phoneNumber) {
  const userData = loadUserData(phoneNumber);
  return userData.expenses || [];
}

function deleteExpense(phoneNumber, expenseId) {
  const userData = loadUserData(phoneNumber);
  userData.expenses = userData.expenses.filter(e => e.id !== expenseId);
  saveUserData(phoneNumber, userData);
}

module.exports = {
  loadUserData,
  saveUserData,
  addExpense,
  getExpenses,
  deleteExpense
};

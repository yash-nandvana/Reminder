const { PrismaClient } = require('@prisma/client');

const passwords = ['postgres', 'admin', 'root', '123456', 'password', '', '1234', '12345'];
const users = ['postgres', 'root'];

async function testConnection() {
  for (const user of users) {
    for (const password of passwords) {
      const url = `postgresql://${user}:${encodeURIComponent(password)}@localhost:5432/reminderdb?schema=public`;
      const prisma = new PrismaClient({ datasourceUrl: url });
      try {
        await prisma.$connect();
        console.log(`SUCCESS: Connected with user="${user}", password="${password}"`);
        await prisma.$disconnect();
        return { user, password, url };
      } catch (err) {
        await prisma.$disconnect();
      }
    }
  }
  console.log('FAILED: None of the common password defaults worked.');
  return null;
}

testConnection();

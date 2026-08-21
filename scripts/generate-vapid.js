const webpush = require('web-push');
const fs = require('fs');
const path = require('path');

const vapidKeys = webpush.generateVAPIDKeys();

console.log('\n--- Generated VAPID Keys ---');
console.log('Public Key:\n', vapidKeys.publicKey);
console.log('\nPrivate Key:\n', vapidKeys.privateKey);
console.log('----------------------------\n');

const envPath = path.join(__dirname, '..', '.env');
const envExamplePath = path.join(__dirname, '..', '.env.example');

const envContent = `# Database Connection
DATABASE_URL="postgresql://user:password@localhost:5432/reminderdb?schema=public"

# Web Push VAPID Keys
NEXT_PUBLIC_VAPID_PUBLIC_KEY="${vapidKeys.publicKey}"
VAPID_PUBLIC_KEY="${vapidKeys.publicKey}"
VAPID_PRIVATE_KEY="${vapidKeys.privateKey}"
VAPID_SUBJECT="mailto:admin@example.com"

# Cron Endpoint Protection Secret
CRON_SECRET="your-super-secret-cron-token-here"
`;

if (!fs.existsSync(envPath)) {
  fs.writeFileSync(envPath, envContent);
  console.log('Successfully created .env file with generated VAPID keys!');
} else {
  console.log('Note: .env file already exists. Copy the keys above manually if needed.');
}
